# Cethiah stabilization

This is the active stabilization plan for the private downstream. Work lands on
`dev`; `main` is not changed. Each phase must update the root README and
`progress.md` with its current milestone, evidence, and remaining gaps.

## Operating rules

- Work in small, reviewable commits directly on `dev`.
- Read `CETHIAH.md` and package-local instructions before editing.
- Preserve the upstream-derived architecture and existing downstream behavior.
- Do not claim hardware validation from source inspection or CI.
- Never add automated tests, mocks, or test-only code under
  `packages/desktop`; its architecture requires build, guardrail, fixture,
  story, and live-app verification instead.
- Keep the native Linux Whisper path distinct from the browser Web Speech API.
- Never submit offline dictation automatically. The transcript must land in the
  user's existing draft for review.
- At each milestone, update root `README.md` and `progress.md`, run the
  available focused checks, and record exact results.

## Phases

### Phase 0 — Branch and baseline control

**Goal:** Establish a safe, reproducible working baseline on `dev`.

- Confirm `dev` head and keep `main` untouched.
- Inspect project instructions, current README, progress notes, and existing CI.
- Record the phase plan and the current verified/unverified state.

**Exit criteria:** A documented phase plan exists; changes are committed only to
`dev`; baseline SHA and outstanding validation gaps are recorded.

### Phase 1 — Speech companion lifecycle (Core/TUI)

**Goal:** Make the browser Web Speech API wrapper and TUI dialog report their
actual lifecycle rather than optimistic UI state.

- Replace untyped browser API access with narrow local interfaces.
- Surface unsupported, permission, start, runtime, and stop failures.
- Reset listening state when recognition ends naturally or is stopped.
- Prevent stale callbacks from mutating a closed/restarted dialog.
- Add focused Core tests for support detection, transcripts, errors, and
  lifecycle transitions; run TUI typecheck/tests.

**Exit criteria:** Focused tests pass and the TUI cannot remain visually stuck
in a listening state after recognition has ended or failed.

### Phase 2 — Native Linux capture and process lifecycle

**Goal:** Make microphone capture and local Whisper process handling reliable.

- Audit PipeWire startup, device selection, EOF, stop, cancel, watchdog, and
  child-process cleanup.
- Do not impose a wall-clock recording cutoff. Bound in-memory capture by a
  documented byte ceiling and keep cancellation responsive.
- Give local Whisper a generous configurable watchdog; `CETHIAH_STT_WATCHDOG_SECS`
  defaults to 600 seconds and `0` disables the deadline.
- Verify WAV header/sample format, bounded buffering, and cancellation while
  capture or inference is active.
- Improve actionable errors without leaking audio or transcript content.
- Build the desktop and run the existing desktop architecture guardrails.

**Exit criteria:** Rust build and guardrails pass; each failure path has a clear
state transition. Hardware capture remains explicitly pending until tested on a
real Linux session.

### Phase 3 — Transcript quality and safe delivery

**Goal:** Deliver intelligible text into the correct editor without accidental
submission or stale-editor writes.

- Audit silence/noise handling, channel selection, transcript cleanup, and
  Whisper output validation.
- Verify draft insertion, caret behavior, existing text preservation, and
  cancellation semantics.
- Preserve the rule that offline STT is review-first and never auto-sends.
- Run focused existing tests and desktop build/guardrails.

**Exit criteria:** Delivery behavior is covered by existing supported fixtures
or manual acceptance evidence; no automatic send path is introduced.

### Phase 4 — Floating companion lifecycle

**Goal:** Stabilize the native floating companion window and reply presentation.

- Audit window open/close/reopen, tray handoff, workspace behavior, image
  loading, active-session routing, streaming replies, hide/reveal, and expiry.
- Handle missing or stale timeline data safely.
- Keep reply text out of SVG markup and preserve text limits.
- Use existing fixture/story mechanisms and desktop guardrails.

**Exit criteria:** Companion lifecycle and reply state are deterministic in
fixtures; compositor-specific live behavior is clearly documented.

### Phase 5 — End-to-end acceptance and release readiness

**Goal:** Validate the complete voice/companion workflow and document limits.

- Run Core/TUI focused tests, desktop build, architecture guardrails, and CI.
- On Linux, validate real microphone capture, Whisper transcription, draft
  insertion, cancellation, and a live assistant reply in the companion.
- Record OS, compositor, input device, model, and exact observed results.
- Update README and progress notes with verified outcomes only.

**Exit criteria:** Automated checks pass and live acceptance results are recorded.
Any unavailable hardware or provider dependency remains an explicit blocker,
not a claimed pass.

## Current milestone

**Phase 3 in progress — transcript quality and safe delivery. The STT recording/time-budget redesign is implemented on `dev`; build and live microphone acceptance are pending.**

The last verified `dev` head before this plan was
`8f9f8cc16b9cb5a146f81ff7aa24c640e53cac39`. The separate
`cethiah-repair` branch contains nine additional commits and is not being
merged wholesale. Relevant fixes will be reviewed and ported deliberately.

### Completed milestone: Phase 1

- Core browser speech adapter now uses typed Web Speech interfaces, rejects unsupported or duplicate starts, surfaces start/runtime/stop errors, and resets on natural recognition end.
- Core regression tests cover unsupported browsers, transcript forwarding, configuration, start failures, runtime errors, stop failures, and restart after end.
- TUI companion now derives listening state from accepted start and the recognition end callback; it does not offer a premature restart while a failed recognition session is still ending.
- TUI fixture tests cover unsupported browser behavior, natural end, and permission/runtime error feedback.
- CI passed all three jobs: Core preflight, TUI companion regression (4 tests / 21 assertions), and desktop architecture guardrails. [Run #51494419681](https://github.com/4mp0/cethiah/actions/runs/51494419681).
- Phase 1 exit criteria are met. This does not certify native Linux microphone capture or Whisper transcription.

### Completed milestone: Phase 2

- Native Linux recording no longer stops at 60 seconds. Capture is user-stopped or cancelled, with a 64 MiB in-memory audio ceiling (approximately 17 minutes of stereo PCM) to prevent unbounded allocation. At the ceiling, capture ends and the recorded audio is transcribed into the draft. Start another recording to continue. Stopping before the microphone opens leaves the draft unchanged. Whisper's former recording-scaled 120-second cap is replaced with a configurable watchdog: `CETHIAH_STT_WATCHDOG_SECS` defaults to 600 seconds; set it to `0` to disable the deadline. The UI state machine and worker share this watchdog setting, and Escape cancellation remains independent.
- Added a Linux CI job that runs `cargo check --locked -p opencode-feature-dictation` using the pinned Rust toolchain and desktop system dependencies.
- CI run #51494896972 passed all four jobs: Core preflight, TUI companion regression, native dictation Rust build, and desktop architecture guardrails.
- This is code/build verification only. Real PipeWire capture, real Whisper transcription, and live desktop acceptance remain pending.

### Phase 3 initial source review

- Offline dictation consumes Send/Return as Stop while the Linux Offline backend is active. The offline path therefore cannot latch a send mode during capture, transcription, or delayed delivery.
- Draft delivery is gated by the original editor target. Route changes or vanished editors cancel stale attempts; a completed transcript waits until its owning editor can accept it.
- Escape sends cancellation to the active worker. Worker events are tagged by attempt so late output from a cancelled take cannot be delivered into a later one.
- The transcript is inserted at the caret/selection with surrounding whitespace preserved. The offline path never calls the prompt submission path.
- Live acceptance checklist remains pending: stop-to-draft, Enter-to-stop-without-send, Escape cancellation, existing-text/caret preservation, silent input, and editor/session changes during transcription.

### Baseline evidence

- Desktop offline STT: synthetic audio, silence, cancellation, and inverted
  stereo behavior were previously verified in the native fixture.
- Live microphone capture and live Whisper transcription: not verified.
- Desktop companion: fixture reply, hide/reveal, Hyprland workspace pinning,
  and tray handoff were previously verified.
- Live spoken exchange and non-Hyprland compositor behavior: not verified.
- Prior documented test baseline: 368 Core tests and 56 TUI tests passed; the
  full monorepo check was not run.
- A prior CI run on the repair branch passed Core preflight, TUI regression, and
  desktop architecture guardrails. That does not validate the current `dev`
  head.

## Live dictation in the composer

The desktop records the draft and selection when dictation starts. Changing either before the first recognized word protects the draft from replacement and automatic submission. Otherwise, interim recognition goes directly into the owning editor.
Later hypotheses replace the provisional range, and the final transcript
reconciles that range. Escape restores the original selection when the draft
has not been edited. If the user edits the draft during dictation, subsequent
hypotheses leave it alone and the app does not automatically send it.

Linux captures continuously while a bounded background worker transcribes
preview windows. Speech detection skips quiet windows and advances the stable
preview after pauses or at the window limit. The final pass detects speech
regions in the complete recording and transcribes them in bounded groups to
reduce repetition across silence. Preview workers are canceled when capture
ends, before the final recording is processed. Offline dictation remains a
draft for review. For continuous sound longer than 24 seconds, Cethiah
divides the region into similar-sized windows and checks each for speech.
Earlier speech can no longer send a later window of steady noise to the
decoder on its own.

The detector checks for pitch in overlapping 40 ms windows. Two adjacent
matches and a change in energy are required before sending audio to Whisper.
A fan can produce isolated matches. Real voices in the background can still
pass the detector. If PipeWire stops delivering samples for five seconds,
the mic reports an error. Quiet audio still delivers samples and does not
trigger that timeout. The worker waits for the decoder's input pipe to become
writable and checks cancellation at least once per 25 ms wait.

In the December 31 Linux review, five seconds of synthetic low-pass brown
noise previously produced “You” in preview and “I” in the draft. Replaying
the same clip through an isolated PipeWire server left the draft empty.
Fast mode transcribed the two-sentence technical clip once, substituting
“and” for “then”. Physical microphones and competing voices still need review.

A local decoder can produce repeated text within one result. The speech worker
collapses consecutive runs of three or more matching words or phrases up to
twelve words long, ignoring ASCII case and trailing sentence punctuation.
It preserves technical distinctions such as `C`, `C++`, `C#`, `-1` and `+1`.
Numbers followed by commas are excluded from repetition matching to protect
lists such as `0, 0, 0, 1`. A decoder that omits the commas can still shorten
intentional repetitions. A failed preview after a pause advances the preview
cursor so later speech can appear. The final pass retains the original audio.

Linux preview and final decoding remove recognized sound annotations such as
`[BLANK_AUDIO]` and `(keyboard clicking)`. Grouped text such as `f(x)`,
`array[i]` and `(x + y) * 4` survives cleanup. Unrecognized annotations can
still appear, and background speech can pass the acoustic filter.

The Linux installer uses Whisper tiny.en for previews and defaults to quantized small.en
for final recognition. Settings → Performance → Offline dictation offers Fast,
which uses tiny.en for final text too. The Linux launcher reads the preference
before each decode. Change it between recordings to keep one model across all
segments. The machine-local setting is stored outside the synced profile in
`config/cethiah-dictation-mode` under the Cethiah data directory.

On the ThinkPad, a single synthetic 5.46-second English clip decoded in
2.13 seconds with Fast and 16.98 seconds with Accurate. Fast omitted “a”
and heard “Man” for “Then”. Accurate returned the supplied words. These
are individual local final-decoder timings with the same 400-position audio
context, excluding capture, the speech gate and editor delivery. They do
not measure microphone accuracy or predict speed on other machines.

The larger model uses more disk space and can take longer. The launcher sets `CETHIAH_WHISPER_PREVIEW_MODEL` to the bundled tiny model. Without that variable the worker uses the final model for both passes. Set `CETHIAH_WHISPER_MODEL` to an absolute path
to use another compatible model for final recognition. Recognition can still mishear fast speech,
unusual words, and tongue twisters.

The design follows the interim/final distinction documented by
[Microsoft Speech](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/get-speech-recognition-results)
and [Google Cloud Speech-to-Text](https://docs.cloud.google.com/speech-to-text/docs/v1/speech-to-text-requests).
Local recognition uses the existing Whisper runtime and does not require a
cloud speech service.

Native visual and microphone-device acceptance should be checked on each
supported platform. Synthetic speech can verify the local engine independently
of microphone access.
