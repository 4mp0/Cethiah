//! Linux-only local dictation. Capture and transcription run sequentially on the
//! recording's worker. Neither audio nor transcripts need a file or a shell.

use std::io::{self, Read, Write};
use std::os::fd::OwnedFd;
use std::os::unix::fs::PermissionsExt;
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::OnceLock;
use std::sync::mpsc::{Receiver, RecvTimeoutError, TryRecvError};
use std::time::{Duration, Instant};

use hex_client::{Cmd, Heard, Problem};

const SAMPLE_RATE: u32 = 16_000;
const BYTES_PER_SECOND: u32 = SAMPLE_RATE * 2;
const HEADER: usize = 44;
const CAPTURE_LIMIT: Duration = Duration::from_secs(60);
const AUDIO_LIMIT: usize = HEADER + BYTES_PER_SECOND as usize * CAPTURE_LIMIT.as_secs() as usize;
const TEXT_LIMIT: usize = 64 * 1024;
const POLL: Duration = Duration::from_millis(25);

pub(crate) struct Config {
    bin: PathBuf,
    model: PathBuf,
}

pub(super) fn config() -> Option<&'static Config> {
    static CONFIG: OnceLock<Option<Config>> = OnceLock::new();
    CONFIG
        .get_or_init(|| {
            let bin = PathBuf::from(std::env::var_os("CETHIAH_WHISPER_BIN")?);
            let model = PathBuf::from(std::env::var_os("CETHIAH_WHISPER_MODEL")?);
            if !bin.is_absolute() || !model.is_absolute() || !model.is_file() {
                return None;
            }
            let meta = bin.metadata().ok()?;
            (meta.is_file() && meta.permissions().mode() & 0o111 != 0).then_some(Config { bin, model })
        })
        .as_ref()
}

enum Failure {
    Cancelled,
    Message(&'static str),
}

const MIC: Failure = Failure::Message("Could not record audio. Check pw-record and your microphone.");
const WHISPER: Failure = Failure::Message("Offline transcription failed. Check whisper-cli and its model.");

pub(super) fn dictate(config: &Config, cmds: &Receiver<Cmd>, emit: &mut dyn FnMut(Heard)) {
    match capture(cmds, emit).and_then(|wav| transcribe(config, cmds, wav)) {
        Ok(words) => emit(Heard::Words(words)),
        Err(Failure::Message(message)) => emit(Heard::Failed(Problem::of(message))),
        Err(Failure::Cancelled) => {}
    }
}

fn capture(cmds: &Receiver<Cmd>, emit: &mut dyn FnMut(Heard)) -> Result<Vec<u8>, Failure> {
    // A release, Escape or closing the window can beat the worker to its first instruction.
    match cmds.try_recv() {
        Ok(Cmd::Stop) => return Err(MIC),
        Ok(Cmd::Cancel) | Err(TryRecvError::Disconnected) => return Err(Failure::Cancelled),
        Err(TryRecvError::Empty) => {}
    }
    let start = Instant::now();
    let mut command = Command::new("pw-record");
    command.args(["--rate", "16000", "--channels", "1", "--format", "s16", "--raw", "-"]);
    command.stdin(Stdio::null());
    let mut mic = Process::spawn(command).map_err(|_| MIC)?;
    let mut wav = vec![0; HEADER];
    loop {
        let first = wav.len() == HEADER;
        let eof = mic.read(&mut wav, AUDIO_LIMIT).map_err(|_| MIC)?;
        if start.elapsed() >= CAPTURE_LIMIT || wav.len() >= AUDIO_LIMIT {
            return Err(Failure::Message(
                "Recording reached the one-minute limit. Try a shorter dictation.",
            ));
        }
        if eof || (wav.len() == HEADER && start.elapsed() >= Duration::from_secs(5)) {
            return Err(MIC);
        }
        if first && wav.len() > HEADER {
            emit(Heard::Ready);
        }
        match cmds.recv_timeout(POLL) {
            Ok(Cmd::Stop) => break,
            Ok(Cmd::Cancel) | Err(RecvTimeoutError::Disconnected) => return Err(Failure::Cancelled),
            Err(RecvTimeoutError::Timeout) => {}
        }
    }
    // Stop the mic before building the header or starting the model. Keep only whole samples.
    drop(mic);
    wav.truncate(wav.len() & !1);
    // Tiny English can hallucinate a word even for a completely silent stream.
    if !wav[HEADER..].chunks_exact(2).any(|pair| i16::from_le_bytes([pair[0], pair[1]]).unsigned_abs() > 32) {
        return Err(Failure::Message("No speech detected. Check your microphone and try again."));
    }
    let size = (wav.len() - HEADER) as u32;
    wav[..4].copy_from_slice(b"RIFF");
    wav[4..8].copy_from_slice(&(size + 36).to_le_bytes());
    wav[8..24].copy_from_slice(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
    wav[24..28].copy_from_slice(&SAMPLE_RATE.to_le_bytes());
    wav[28..32].copy_from_slice(&BYTES_PER_SECOND.to_le_bytes());
    wav[32..40].copy_from_slice(b"\x02\0\x10\0data");
    wav[40..44].copy_from_slice(&size.to_le_bytes());
    Ok(wav)
}

fn transcribe(config: &Config, cmds: &Receiver<Cmd>, wav: Vec<u8>) -> Result<String, Failure> {
    // Keep a worker-side deadline too: a hidden window may stop ticking.
    let deadline = Instant::now() + Duration::from_secs_f64(crate::FINISH_LIMIT);
    let check = |delay| {
        if Instant::now() >= deadline {
            return Err(Failure::Message(
                "Offline transcription timed out. Try a shorter dictation.",
            ));
        }
        match cmds.recv_timeout(delay) {
            Ok(Cmd::Cancel) | Err(RecvTimeoutError::Disconnected) => Err(Failure::Cancelled),
            Ok(Cmd::Stop) | Err(RecvTimeoutError::Timeout) => Ok(()),
        }
    };
    check(Duration::ZERO)?;
    let (mut input, stdin) = pipe().map_err(|_| WHISPER)?;
    let mut command = Command::new(&config.bin);
    // With stdin input whisper-cli needs an explicit text output directed to stdout.
    command
        .arg("-m")
        .arg(&config.model)
        .args(["-f", "-", "-l", "en", "-t", "2", "-nt", "-np", "-otxt", "-of", "-"]);
    command.stdin(stdin);
    let mut engine = Process::spawn(command).map_err(|_| WHISPER)?;
    let mut remaining = wav.as_slice();
    while !remaining.is_empty() {
        check(Duration::ZERO)?;
        match input.write(remaining) {
            Ok(0) => return Err(WHISPER),
            Ok(n) => remaining = &remaining[n..],
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => check(POLL)?,
            Err(_) => return Err(WHISPER),
        }
    }
    drop(input); // EOF tells whisper-cli to decode the WAV.
    drop(wav);
    let mut text = Vec::new();
    loop {
        let eof = engine.read(&mut text, TEXT_LIMIT).map_err(|_| WHISPER)?;
        if text.len() > TEXT_LIMIT {
            return Err(WHISPER);
        }
        if eof && let Some(status) = engine.child.try_wait().map_err(|_| WHISPER)? {
            if !status.success() {
                return Err(WHISPER);
            }
            let words = std::str::from_utf8(&text).map_err(|_| WHISPER)?.trim();
            if words.is_empty() {
                return Err(Failure::Message("No speech detected. Try again."));
            }
            return Ok(words.to_owned());
        }
        check(POLL)?;
    }
}

// Only the worker end is nonblocking. A stuck child cannot block Escape or a deadline,
// even while the model is loading and hasn't started reading its stdin.
fn pipe() -> io::Result<(UnixStream, Stdio)> {
    let (worker, child) = UnixStream::pair()?;
    worker.set_nonblocking(true)?;
    Ok((worker, Stdio::from(OwnedFd::from(child))))
}

struct Process {
    child: Child,
    output: UnixStream,
}

impl Process {
    fn spawn(mut command: Command) -> io::Result<Self> {
        let (output, stdout) = pipe()?;
        let child = command.stdout(stdout).stderr(Stdio::null()).spawn()?;
        Ok(Self { child, output })
    }

    /// Drain at most one byte past the limit so the caller can reject overflow.
    fn read(&mut self, bytes: &mut Vec<u8>, limit: usize) -> io::Result<bool> {
        let mut stream = (&self.output).take((limit + 1 - bytes.len()) as u64);
        match stream.read_to_end(bytes) {
            Ok(_) => Ok(true),
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => Ok(false),
            Err(e) => Err(e),
        }
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        drop(self.child.kill());
        drop(self.child.wait());
    }
}
