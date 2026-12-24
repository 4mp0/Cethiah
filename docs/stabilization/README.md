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

- Native Linux recording no longer stops at 60 seconds. Capture is user-stopped or cancelled, with a 64 MiB in-memory audio ceiling (approximately 17 minutes of stereo PCM) to prevent unbounded allocation. This is a buffer safety bound, not an elapsed-time budget. Whisper's former recording-scaled 120-second cap is replaced with a configurable watchdog: `CETHIAH_STT_WATCHDOG_SECS` defaults to 600 seconds; set it to `0` to disable the deadline. The UI state machine and worker share this watchdog setting, and Escape cancellation remains independent.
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


## Phase 3 follow-up — 2026-12-24

- Resolved an unresolved merge-conflict block in the native offline transcription helper on branch `fix/stt-merge-conflict`, commit `0bc62e452dc92b89a9a8773ab605978820ffc8f7`; see [PR #15](https://github.com/4mp0/cethiah/pull/15).
- The shared helper now accepts an optional deadline. Full transcription uses the configurable worker watchdog (including the documented zero-to-disable behavior); partial transcription retains its short bounded deadline. Cancellation remains independent.
- CI run [#51526212943](https://github.com/4mp0/cethiah/actions/runs/51526212943): Core preflight, TUI regression, and desktop architecture guardrails passed; the native Rust dictation build was still running when recorded. No build pass is claimed yet.
- Phase 3 exit criteria remain open: verify transcript cleanup and validation, correct editor/draft insertion, caret and selection preservation, no automatic submission, stale editor/session cancellation, silence/noise handling, and cancellation during inference. Live microphone and Whisper acceptance remain pending.


## Latest acceptance update — 2026-12-24

- An earlier PR #15 revision passed all four jobs in CI run #51526212943. The current clean PR #15 head is being checked in run #51530025224; its native Rust feature check remains in progress. Live microphone and transcript-delivery acceptance remain pending.
- The companion PR branch also carried the old conflict block because it was branched from dev; the branch has now been updated with the same conflict-free helper. The first companion CI run failed before that correction; a fresh run is required to verify the corrected branch.
- Do not close Phase 3 until real editor delivery, caret/selection preservation, no automatic submission, silence/noise, stale editor/session cancellation, and cancellation during inference are verified in the native application.


## STT test coverage follow-up — 2026-12-24

An attempted inline Rust test module was removed after the desktop architecture guardrail rejected automated tests in this workspace. No test framework or exception was added. The native build and live microphone/editor acceptance remain the valid verification gates.


## Latest source correction — 2026-12-24

The attempted inline unit-test module was removed because `packages/desktop/AGENTS.md` explicitly prohibits automated tests in this workspace. No exception or test harness was introduced. The clean STT source revision is being checked in run #51530025224; its native Rust feature job is still running. Native microphone/editor behavior remains a live acceptance requirement.


## Clean-source acceptance update — 2026-12-24

- PR #15 clean source revision passed Core preflight, TUI companion regression, and desktop architecture guardrails in CI run [#51530025224](https://github.com/4mp0/cethiah/actions/runs/51530025224). Its native Rust dictation feature check remains in progress; do not claim the build gate complete until that job succeeds.
- PR #17's native Rust check ran against base `dev`, which still contains the unresolved conflict block. The clean transcription helper is isolated on PR #15 and also carried by PR #16; docs CI must be rerun after the base is corrected.
- Desktop workspace tests remain prohibited by `packages/desktop/AGENTS.md`. No inline tests, mocks, or guardrail exceptions were retained.
- Live microphone capture, Whisper inference, editor insertion/caret preservation, stale-editor cancellation, and no-auto-submit acceptance remain pending.
