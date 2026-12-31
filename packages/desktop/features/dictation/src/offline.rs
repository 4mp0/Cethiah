//! Linux-only local dictation. Capture and transcription run sequentially on the
//! recording's worker. Neither audio nor transcripts need a file or a shell.

mod voice;

use std::io::{self, PipeReader, Read, Write};
use std::ops::Range;
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::OnceLock;
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender, TryRecvError};
use std::time::{Duration, Instant};

use hex_client::{Cmd, Heard, Problem};

const SAMPLE_RATE: u32 = 16_000;
const BYTES_PER_SECOND: u32 = SAMPLE_RATE * 2;
const HEADER: usize = 44;
// Bound in-memory audio by bytes, not elapsed recording time. This is a resource/RIFF
// safety ceiling (about 17 minutes of stereo PCM), not a dictation timer.
const AUDIO_LIMIT: usize = 64 * 1024 * 1024;
const TEXT_LIMIT: usize = 64 * 1024;
const POLL: Duration = Duration::from_millis(25);
const PARTIAL_EVERY: Duration = Duration::from_millis(750);
const PARTIAL_WINDOW_BYTES: usize = 8 * BYTES_PER_SECOND as usize * 2;
const PARTIAL_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Default)]
pub(crate) struct Meter(AtomicU8);

impl Meter {
    pub(crate) fn level(&self) -> u8 {
        self.0.load(Ordering::Relaxed)
    }

    // One 75 ms RMS sample, mapped from -65 to -5 dBFS. Coalesce updates
    // instead of queuing audio or partial transcript events on the UI thread.
    fn update(&self, pcm: &[u8], wake: &OnceLock<rune::Waker>) {
        let energy = pcm
            .chunks_exact(2)
            .map(|pair| {
                let x = f32::from(i16::from_le_bytes([pair[0], pair[1]])) / 32768.0;
                x * x
            })
            .sum::<f32>();
        let db = 10.0 * (energy / (pcm.len() / 2).max(1) as f32).log10();
        let bars = ((db + 65.0) / 5.0).ceil().clamp(0.0, 12.0) as u8;
        let next = bars.max(self.level().saturating_sub(4));
        if self.0.swap(next, Ordering::Relaxed) != next
            && let Some(wake) = wake.get()
        {
            wake();
        }
    }
}

struct PreviewJob {
    result: Receiver<Result<String, Failure>>,
    // Dropping the sender cancels inference when recording ends.
    _cancel: Sender<Cmd>,
    end: usize,
    commit: bool,
}

#[derive(Clone)]
pub(crate) struct Config {
    bin: PathBuf,
    model: PathBuf,
    preview_model: PathBuf,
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
            let preview_model = std::env::var_os("CETHIAH_WHISPER_PREVIEW_MODEL")
                .map(PathBuf::from)
                .filter(|path| path.is_absolute() && path.is_file())
                .unwrap_or_else(|| model.clone());
            let meta = bin.metadata().ok()?;
            (meta.is_file() && meta.permissions().mode() & 0o111 != 0).then_some(Config {
                bin,
                model,
                preview_model,
            })
        })
        .as_ref()
}

enum Failure {
    Cancelled,
    NoSpeech,
    Message(&'static str),
}

const MIC: Failure =
    Failure::Message("Could not record audio. Check pw-record and your microphone.");
const WHISPER: Failure =
    Failure::Message("Offline transcription failed. Check whisper-cli and its model.");

pub(super) fn dictate(
    config: &Config,
    cmds: &Receiver<Cmd>,
    emit: &mut dyn FnMut(Heard),
    meter: &Meter,
    wake: &OnceLock<rune::Waker>,
) {
    match capture(config, cmds, emit, meter, wake).and_then(|wav| transcribe(config, cmds, wav)) {
        Ok(words) => emit(Heard::Words(words)),
        Err(Failure::NoSpeech) => emit(Heard::Words(String::new())),
        Err(Failure::Message(message)) => emit(Heard::Failed(Problem::of(message))),
        Err(Failure::Cancelled) => {}
    }
}

fn capture(
    config: &Config,
    cmds: &Receiver<Cmd>,
    emit: &mut dyn FnMut(Heard),
    meter: &Meter,
    wake: &OnceLock<rune::Waker>,
) -> Result<Vec<u8>, Failure> {
    // A release, Escape or closing the window can beat the worker to its first instruction.
    match cmds.try_recv() {
        Ok(Cmd::Stop) => return Err(Failure::NoSpeech),
        Ok(Cmd::Cancel) | Err(TryRecvError::Disconnected) => return Err(Failure::Cancelled),
        Err(TryRecvError::Empty) => {}
    }
    let start = Instant::now();
    let mut command = Command::new("pw-record");
    command.args([
        "--rate",
        "16000",
        "--channels",
        "2",
        "--format",
        "s16",
        "--raw",
        "-",
    ]);
    command.stdin(Stdio::null());
    let mut mic = Process::spawn(command).map_err(|_| {
        Failure::Message("Cannot start pw-record. Check your PipeWire installation.")
    })?;
    let mut wav = vec![0; HEADER];
    let mut last_audio = start;
    let mut last = start;
    let mut offset = HEADER;
    let mut last_partial = start;
    let mut last_words = String::new();
    let mut stable = String::new();
    let mut segment_start = HEADER;
    let mut partial: Option<PreviewJob> = None;
    loop {
        let before = wav.len();
        let eof = mic.read(&mut wav, AUDIO_LIMIT).map_err(|_| MIC)?;
        // A bounded read reports EOF at its own limit, even with a live mic.
        if wav.len() >= AUDIO_LIMIT {
            emit(Heard::CaptureEnded);
            break;
        }
        // A disconnected source can leave an open pipe without delivering samples.
        if wav.len() > before {
            last_audio = Instant::now();
        }
        if eof || last_audio.elapsed() >= Duration::from_secs(5) {
            return Err(MIC);
        }
        if before == HEADER && wav.len() > HEADER {
            emit(Heard::Ready);
        }
        if last.elapsed() >= Duration::from_millis(75) {
            let end = wav.len() & !1;
            meter.update(&wav[offset..end], wake);
            offset = end;
            last = Instant::now();
        }
        // Capture must never wait for inference. Keep at most one partial
        // worker in flight and commit a segment only at a pause or window limit.
        if let Some(job) = &partial {
            match job.result.try_recv() {
                Ok(Ok(words)) => {
                    let words = words.trim();
                    if !words.is_empty() {
                        if job.commit {
                            append_transcript(&mut stable, words);
                            segment_start = job.end;
                        }
                        let tentative = if job.commit {
                            String::new()
                        } else {
                            without_overlap(&stable, words).to_owned()
                        };
                        let combined = format!("{stable}{tentative}");
                        if combined != last_words {
                            last_words = combined;
                            emit(Heard::Partial {
                                stable: stable.clone(),
                                tentative,
                            });
                        }
                    }
                    partial = None;
                }
                Ok(Err(_)) | Err(TryRecvError::Disconnected) => {
                    // A finished silent or timed-out region must not block subsequent speech.
                    // The final pass still has the full recording.
                    if job.commit {
                        segment_start = job.end;
                    }
                    partial = None;
                }
                Err(TryRecvError::Empty) => {}
            }
        }
        if partial.is_none() && last_partial.elapsed() >= PARTIAL_EVERY {
            let end = (wav.len() & !3).min(segment_start + PARTIAL_WINDOW_BYTES);
            let pcm = &wav[segment_start..end];
            if pcm.len() >= BYTES_PER_SECOND as usize {
                let regions = speech_regions(pcm, 2);
                if let Some(region) = regions.first() {
                    let commit = region.end + BYTES_PER_SECOND as usize / 2 <= pcm.len()
                        || pcm.len() == PARTIAL_WINDOW_BYTES;
                    let mut snapshot = vec![0; HEADER];
                    snapshot.extend_from_slice(&pcm[region.clone()]);
                    let next = segment_start + region.end;
                    let config = config.clone();
                    let (send, receive) = mpsc::channel();
                    let (cancel, cancelled) = mpsc::channel();
                    if std::thread::Builder::new()
                        .name("dictation-preview".into())
                        .spawn(move || {
                            let result = if encode(&mut snapshot)
                                && voice::contains_voice(&snapshot[HEADER..])
                            {
                                transcribe_audio(
                                    &config,
                                    Some(&cancelled),
                                    snapshot,
                                    Some(Instant::now() + PARTIAL_TIMEOUT),
                                    true,
                                )
                            } else {
                                Err(Failure::NoSpeech)
                            };
                            drop(send.send(result));
                        })
                        .is_ok()
                    {
                        partial = Some(PreviewJob {
                            result: receive,
                            _cancel: cancel,
                            end: next,
                            commit,
                        });
                    }
                } else {
                    // Discard silence while retaining a little pre-roll for the next onset.
                    segment_start = end.saturating_sub(BYTES_PER_SECOND as usize * 2 / 3) & !3;
                }
                last_partial = Instant::now();
            }
        }
        match cmds.recv_timeout(POLL) {
            Ok(Cmd::Stop) => {
                // Drain the audio already queued when Stop was pressed.
                mic.read(&mut wav, AUDIO_LIMIT).map_err(|_| MIC)?;
                break;
            }
            Ok(Cmd::Cancel) | Err(RecvTimeoutError::Disconnected) => {
                return Err(Failure::Cancelled);
            }
            Err(RecvTimeoutError::Timeout) => {}
        }
    }
    // Stop the mic before building the header or starting the model. Keep only whole samples.
    drop(mic);
    // A preview still decoding cannot contribute once capture stops.
    drop(partial);
    wav.truncate(AUDIO_LIMIT);
    // Tiny English can hallucinate a word even for a completely silent stream.
    if !wav[HEADER..]
        .chunks_exact(2)
        .any(|pair| i16::from_le_bytes([pair[0], pair[1]]).unsigned_abs() > 32)
    {
        return Err(Failure::NoSpeech);
    }
    encode(&mut wav).then_some(wav).ok_or(MIC)
}

/// Convert raw stereo capture in place into a mono, noise-suppressed WAV.
fn encode(wav: &mut Vec<u8>) -> bool {
    // Some stereo laptop arrays are wired with opposite polarity. A mono
    // downmix can completely cancel a voice. Pick one channel for the entire
    // take, then compact it in place (the UI meter saw both channels).
    if wav.len() <= HEADER {
        return false;
    }
    let pcm = &mut wav[HEADER..];
    let mut energy = [0u64; 2];
    for frame in pcm.chunks_exact(4) {
        for (i, pair) in frame.chunks_exact(2).enumerate() {
            let value = i64::from(i16::from_le_bytes([pair[0], pair[1]]));
            energy[i] += (value * value) as u64;
        }
    }
    let channel = if energy[1] > energy[0] { 2 } else { 0 };
    let samples = pcm.len() / 4;
    for index in 0..samples {
        let start = index * 4 + channel;
        pcm.copy_within(start..start + 2, index * 2);
    }
    wav.truncate(HEADER + samples * 2);
    suppress_noise(&mut wav[HEADER..]);
    let size = (wav.len() - HEADER) as u32;
    wav[..4].copy_from_slice(b"RIFF");
    wav[4..8].copy_from_slice(&(size + 36).to_le_bytes());
    wav[8..24].copy_from_slice(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
    wav[24..28].copy_from_slice(&SAMPLE_RATE.to_le_bytes());
    wav[28..32].copy_from_slice(&BYTES_PER_SECOND.to_le_bytes());
    wav[32..40].copy_from_slice(b"\x02\0\x10\0data");
    wav[40..44].copy_from_slice(&size.to_le_bytes());
    true
}

// Find speech in 20 ms frames. A noise-relative threshold detects voiced
// frames; a short lower-threshold extension retains trailing consonants.
// Ranges include pre/post-roll and merge across short pauses.
fn speech_regions(pcm: &[u8], channels: usize) -> Vec<Range<usize>> {
    let frame = (SAMPLE_RATE as usize / 50) * channels * 2;
    let levels: Vec<f64> = pcm
        .chunks_exact(frame)
        .map(|chunk| {
            let samples = chunk.chunks_exact(2);
            let count = samples.len() as f64;
            let energy = samples
                .map(|pair| {
                    let sample = f64::from(i16::from_le_bytes([pair[0], pair[1]]));
                    sample * sample
                })
                .sum::<f64>();
            (energy / count).sqrt()
        })
        .collect();
    if levels.is_empty() {
        return Vec::new();
    }
    let mut sorted = levels.clone();
    sorted.sort_by(f64::total_cmp);
    let high = (sorted[sorted.len() / 5] * 2.0).clamp(100.0, 450.0);
    let low = high * 0.5;
    let mut ranges: Vec<Range<usize>> = Vec::new();
    let mut start = None;
    let mut last = 0;
    let mut last_high = 0;
    let mut voiced = 0;
    let mut finish = |start: usize, last: usize, voiced: usize| {
        if voiced < 6 {
            return;
        }
        let range = start.saturating_sub(8) * frame..((last + 11) * frame).min(pcm.len());
        if let Some(previous) = ranges.last_mut()
            && previous.end >= range.start
        {
            previous.end = previous.end.max(range.end);
        } else {
            ranges.push(range);
        }
    };
    for (index, level) in levels.iter().copied().enumerate() {
        if let Some(begin) = start
            && index > last_high + 22
        {
            finish(begin, last, voiced);
            start = None;
            voiced = 0;
        }
        if level >= high {
            start.get_or_insert(index);
            last = index;
            last_high = index;
            voiced += 1;
        } else if start.is_some() && level >= low && index <= last_high + 5 {
            last = index;
        }
    }
    if let Some(begin) = start {
        finish(begin, last, voiced);
    }
    ranges
}

// Split the high-passed signal into four complementary bands. Estimate
// stationary noise per band so a fan can be attenuated even during speech.
// Both preview snapshots and the final recording pass through encode().
fn suppress_noise(pcm: &mut [u8]) {
    if pcm.is_empty() || std::env::var("CETHIAH_NOISE_SUPPRESSION").as_deref() == Ok("0") {
        return;
    }
    const FRAME: usize = SAMPLE_RATE as usize / 100;
    let poles = [90.0, 350.0, 1500.0, 4200.0].map(|hz| {
        1.0 - (-std::f32::consts::TAU * hz / SAMPLE_RATE as f32).exp()
    });
    let mut low = [0.0; 4];
    let mut split = |sample: f32| {
        low[0] += poles[0] * (sample - low[0]);
        let high = sample - low[0];
        for i in 1..4 {
            low[i] += poles[i] * (high - low[i]);
        }
        [low[1], low[2] - low[1], low[3] - low[2], high - low[3]]
    };
    // A bounded frame buffer avoids allocating another full recording.
    let mut bands = [[0.0; 4]; FRAME];
    let mut gain = [1.0f32; 4];
    let mut floor = [0.0f32; 4];
    let mut hold = [0u8; 4];
    for (index, chunk) in pcm.chunks_mut(FRAME * 2).enumerate() {
        let count = chunk.len() / 2;
        let mut power = [0.0f32; 4];
        for (out, pair) in bands.iter_mut().zip(chunk.chunks_exact(2)) {
            *out = split(f32::from(i16::from_le_bytes([pair[0], pair[1]])) / 32768.0);
            for i in 0..4 {
                power[i] += out[i] * out[i];
            }
        }
        let mut delta = [0.0; 4];
        for i in 0..4 {
            let rms = (power[i] / count as f32).sqrt();
            // Track falling noise quickly. Limit upward adaptation so sustained
            // vowels and immediate speech at record start are not learned as noise.
            let level = rms.clamp(0.00035, 0.009);
            if index == 0 {
                floor[i] = level.min(0.002);
            }
            let rate = if level < floor[i] { 0.3 } else { 0.012 };
            floor[i] += (level - floor[i]) * rate;
            let ratio = rms / floor[i];
            hold[i] = if ratio >= 2.5 { 7 } else { hold[i].saturating_sub(1) };
            let target = if hold[i] > 0 { 1.0 } else { (0.12 + (ratio - 1.0) * 0.65).clamp(0.12, 1.0) };
            let speed = if target > gain[i] { 1.0 } else { 0.16 };
            delta[i] = (target - gain[i]) * speed / count as f32;
        }
        for (band, pair) in bands.iter().zip(chunk.chunks_exact_mut(2)) {
            let mut sample = 0.0;
            for i in 0..4 {
                gain[i] += delta[i];
                sample += band[i] * gain[i];
            }
            pair.copy_from_slice(&((sample * 32768.0).round() as i16).to_le_bytes());
        }
    }
}

/// Local Whisper watchdog. Set CETHIAH_STT_WATCHDOG_SECS to a larger number of seconds,
/// or 0 to disable the deadline. Cancellation remains available either way.
pub(crate) fn finish_limit() -> f64 {
    std::env::var("CETHIAH_STT_WATCHDOG_SECS")
        .ok()
        .and_then(|value| value.parse::<u64>().ok())
        .map(|seconds| {
            if seconds == 0 {
                f64::INFINITY
            } else {
                seconds as f64
            }
        })
        .unwrap_or(600.0)
}

fn transcribe(config: &Config, cmds: &Receiver<Cmd>, wav: Vec<u8>) -> Result<String, Failure> {
    // Keep a worker-side watchdog too: a hidden window may stop ticking. It is deliberately
    // generous and configurable; set it to 0 to disable it. Cancellation is independent.
    let watchdog = finish_limit();
    let deadline = watchdog
        .is_finite()
        .then(|| Instant::now() + Duration::from_secs_f64(watchdog));
    // Pack short phrases together, keeping the detector's pre/post-roll.
    // This avoids launching a fresh model for every pause. Keep each phrase
    // intact unless it exceeds the decoder window by itself.
    let mut transcript = String::new();
    let max_bytes = 24 * BYTES_PER_SECOND as usize;
    let mut segment = vec![0; HEADER];
    let mut decode = |mut segment: Vec<u8>| -> Result<(), Failure> {
        let size = (segment.len() - HEADER) as u32;
        segment[..HEADER].copy_from_slice(&wav[..HEADER]);
        segment[4..8].copy_from_slice(&(size + 36).to_le_bytes());
        segment[40..44].copy_from_slice(&size.to_le_bytes());
        match transcribe_audio(config, Some(cmds), segment, deadline, false) {
            Ok(words) => append_transcript(&mut transcript, &words),
            Err(Failure::NoSpeech) => {}
            Err(error) => return Err(error),
        }
        Ok(())
    };
    let pcm = &wav[HEADER..];
    for region in speech_regions(pcm, 1) {
        let audio = &pcm[region];
        // A steady hum may keep a region open long after the last word.
        // Gate each decoder window and balance whole samples so a tiny
        // remainder never has to pass the speech detector by itself.
        let windows = audio.len().div_ceil(max_bytes);
        let samples = (audio.len() / 2).div_ceil(windows);
        for phrase in audio.chunks(samples * 2) {
            if !voice::contains_voice(phrase) {
                continue;
            }
            if segment.len() + phrase.len() > HEADER + max_bytes {
                decode(std::mem::replace(&mut segment, vec![0; HEADER]))?;
            }
            segment.extend_from_slice(phrase);
        }
    }
    if segment.len() > HEADER {
        decode(segment)?;
    }
    if transcript.trim().is_empty() {
        return Err(Failure::NoSpeech);
    }
    Ok(transcript.trim().to_owned())
}

fn append_transcript(stable: &mut String, words: &str) {
    let words = without_overlap(stable, words);
    if !words.is_empty() {
        stable.push_str(words);
        stable.push(' ');
    }
}

fn same_word(left: &str, right: &str) -> bool {
    // Keep signs and language suffixes distinct (e.g. -1, +1, C++, C#).
    let punctuation = ['.', ',', '!', '?', ';', ':'];
    // Repeated entries in a dictated vector such as 0, 0, 0, 1 carry meaning.
    if let Some(number) = left.strip_suffix(',')
        && number.parse::<f64>().is_ok()
    {
        return false;
    }
    let left = left.trim_end_matches(punctuation);
    left.chars().any(char::is_alphanumeric) && left.eq_ignore_ascii_case(right.trim_end_matches(punctuation))
}

fn without_overlap<'a>(stable: &str, words: &'a str) -> &'a str {
    // Only compare the seam, even for long takes. Preserve isolated words
    // unless the same word already appeared twice at the end of the draft.
    let tail: Vec<_> = stable.split_whitespace().rev().take(16).collect();
    let head: Vec<_> = words.split_whitespace().take(16).collect();
    let count = (1..=tail.len().min(head.len())).rev().find(|&n| {
        (n > 1 || (tail.len() > 1 && same_word(tail[0], tail[1])))
            && tail[..n].iter().rev().zip(&head).all(|(a, b)| same_word(a, b))
    }).unwrap_or(0);
    // clean_transcript normalizes whitespace to one space.
    words.splitn(count + 1, ' ').nth(count).unwrap_or("")
}

// Whisper may emit a loop inside a single decode, before any chunk merge.
// Preserve ordinary emphasis and the words following a run.
fn suppress_loops(spoken: &str) -> String {
    let words: Vec<_> = spoken.split_whitespace().collect();
    let mut kept = Vec::new();
    let mut i = 0;
    while i < words.len() {
        let mut advance = 1;
        for width in 1..=12.min((words.len() - i) / 3) {
            let phrase = &words[i..i + width];
            let repeats = words[i + width..].chunks_exact(width)
                .take_while(|chunk| phrase.iter().zip(*chunk).all(|(a, b)| same_word(a, b)))
                .count() + 1;
            if repeats >= 3 {
                advance = width * repeats;
                kept.extend_from_slice(&words[i + advance - width..i + advance]);
                break;
            }
        }
        if advance == 1 {
            kept.push(words[i]);
        }
        i += advance;
    }
    kept.join(" ")
}

fn transcribe_audio(
    config: &Config,
    cmds: Option<&Receiver<Cmd>>,
    wav: Vec<u8>,
    deadline: Option<Instant>,
    preview: bool,
) -> Result<String, Failure> {
    let check = |delay| {
        if deadline.is_some_and(|deadline| Instant::now() >= deadline) {
            return Err(Failure::Message(
                "Offline transcription exceeded CETHIAH_STT_WATCHDOG_SECS. Increase that setting or set it to 0 to disable the watchdog.",
            ));
        }
        match cmds {
            Some(cmds) => match cmds.recv_timeout(delay) {
                Ok(Cmd::Cancel) | Err(RecvTimeoutError::Disconnected) => Err(Failure::Cancelled),
                Ok(Cmd::Stop) | Err(RecvTimeoutError::Timeout) => Ok(()),
            },
            None => {
                if !delay.is_zero() {
                    std::thread::sleep(delay);
                }
                Ok(())
            }
        }
    };
    check(Duration::ZERO)?;
    let (stdin, mut input) = io::pipe().map_err(|_| WHISPER)?;
    rustix::io::ioctl_fionbio(&input, true).map_err(|_| WHISPER)?;
    let mut command = Command::new(&config.bin);
    // With stdin input whisper-cli needs an explicit text output directed to stdout.
    // Avoid encoding 30 seconds of silence for a short utterance. Whisper
    // uses 50 encoder positions/sec; include two seconds of padding and
    // retain full context for long recordings.
    let seconds = (wav.len() - HEADER).div_ceil(BYTES_PER_SECOND as usize);
    // A short greedy pass keeps the live hypothesis responsive. The final
    // pass keeps a wider search for technical terminology.
    let context = if preview {
        (seconds * 50 + 40).clamp(128, 480)
    } else {
        ((seconds + 2) * 50).clamp(192, 1500)
    };
    if preview {
        command.args(["-bs", "1", "-bo", "1", "-nf"]);
    } else {
        command.args(["-bs", "2", "-bo", "2"]);
    }
    let model = if preview {
        &config.preview_model
    } else {
        &config.model
    };
    command.arg("-m").arg(model).args([
        "-f",
        "-",
        "-l",
        "en",
        "-t",
        "4",
        "-ac",
        &context.to_string(),
        "-mc",
        "0",
        "-nt",
        "-np",
        "-sns",
        "-nth",
        "0.45",
        "-otxt",
        "-of",
        "-",
    ]);
    command.stdin(stdin);
    let mut engine = Process::spawn(command).map_err(|_| WHISPER)?;
    let mut remaining = wav.as_slice();
    while !remaining.is_empty() {
        check(Duration::ZERO)?;
        match input.write(remaining) {
            Ok(0) => return Err(WHISPER),
            Ok(n) => remaining = &remaining[n..],
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => {
                use rustix::event::{PollFd, PollFlags, Timespec, poll};

                // Wake as soon as Whisper drains the pipe. Bound the wait for cancellation.
                let timeout = Timespec::try_from(POLL).map_err(|_| WHISPER)?;
                let mut writers = [PollFd::new(&input, PollFlags::OUT)];
                match poll(&mut writers, Some(&timeout)) {
                    Ok(_) | Err(rustix::io::Errno::INTR) => {}
                    Err(_) => return Err(WHISPER),
                }
            }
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
            let words = clean_transcript(std::str::from_utf8(&text).map_err(|_| WHISPER)?);
            if words.is_empty() {
                return Err(Failure::NoSpeech);
            }
            return Ok(words);
        }
        check(POLL)?;
    }
}

// Whisper can emit stage directions. Preserve technical content such as
// f(x), array[i], (x + y) and 2 * 3 * 4 in both drafts and final results.
fn clean_transcript(mut text: &str) -> String {
    let mut spoken = String::with_capacity(text.len());
    while let Some(ch) = text.chars().next() {
        text = &text[ch.len_utf8()..];
        let close = match ch {
            '(' => ')',
            '[' => ']',
            '{' => '}',
            '*' => '*',
            '♪' | '♫' | '♬' | '🔊' | '🎵' => {
                spoken.push(' ');
                continue;
            }
            _ => {
                spoken.push(ch);
                continue;
            }
        };
        // Bound the scan even when a decoder emits repeated unmatched openers.
        if !spoken.ends_with(|c: char| c.is_alphanumeric() || c == '_')
            && let Some(end) = text[..text.floor_char_boundary(64)].find(close)
            && sound_label(&text[..end])
        {
            text = &text[end + 1..];
            spoken.push(' ');
            continue;
        }
        spoken.push(ch);
    }
    if !spoken.chars().any(char::is_alphanumeric) {
        return String::new();
    }
    suppress_loops(&spoken)
}

fn sound_label(text: &str) -> bool {
    let label = text.trim().trim_end_matches(['.', '!', '?']);
    [
        "blank_audio", "blank audio", "no speech", "silence", "inaudible",
        "unintelligible", "background noise", "noise", "static", "wind blowing",
        "buzzing", "humming", "fan noise", "keyboard clicking", "typing",
        "clicking", "click", "beep", "beeping", "ringing", "rustling",
        "music", "background music", "music playing", "upbeat music",
        "soft music", "instrumental music", "singing", "applause", "clapping",
        "laughter", "laughs", "laughing", "chuckles", "chuckling", "cheering",
        "sigh", "sighs", "sighing", "cough", "coughs", "coughing", "breathing",
        "clears throat", "sniffles", "chatter", "indistinct chatter", "mumbling",
    ]
    .iter()
    .any(|name| label.eq_ignore_ascii_case(name))
}

struct Process {
    child: Child,
    output: PipeReader,
}

impl Process {
    fn spawn(mut command: Command) -> io::Result<Self> {
        // whisper-cli's text writer reopens stdout. With a Unix socket it exits
        // successfully but returns no transcript. Only our end may be nonblocking
        // so Escape and deadlines still work during capture and inference.
        let (output, stdout) = io::pipe()?;
        rustix::io::ioctl_fionbio(&output, true)?;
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
