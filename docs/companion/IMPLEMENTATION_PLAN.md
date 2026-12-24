# Cethiah Companion v2 — Character and Implementation Plan

**Status:** Phase 0 audit complete. Phase 1 asset contract and baseline assets are implemented and CI-validated; packaged native rendering acceptance is pending. Phase 2 sprite runtime is integrated. PR #16 adds a three-frame blink transition from existing idle/blink assets and a persistent animation-intensity setting; CI and native acceptance are pending. Continuous idle/breathing motion remains outstanding because the repository has only one idle frame. Phase 3 mood/activity, autonomous behavior, reduced-motion, and persistent character-scale controls are implemented; PR #16 adds animation intensity. Phase 4 event adapters are integrated; native event acceptance is pending. Phase 5 rigging is deferred pending layered source artwork. Phase 6 final settings, optimization, and acceptance remain open.  
**Target branch:** `dev`  
**Architecture:** Integrated native desktop companion  
**Animation approach:** Hybrid sprite animation + layered 2D rigging

## Non-negotiable character brief

Cethiah's visual identity must follow this brief in every asset, expression, animation, preview, and future redesign:

- **Primary reference:** Kaguya Shinomiya from *Kaguya-sama: Love Is War*.
- **Character name:** Cethiah.
- **Hair:** predominantly black, with visible but restrained blonde sections/highlights. The overall read must remain black hair with blonde accents, not blonde hair with black accents.
- **Complexion:** morena/tan Filipina skin tone.
- **Style:** elegant, polished anime character design inspired by the reference's visual language and silhouette. Cethiah must remain an original character, not a direct reproduction or a traced copy.
- **Consistency:** preserve face shape, eye design/color, hair arrangement, accessories, outfit palette, proportions, and complexion across all frames and states. Do not silently substitute the earlier purple comet mascot or a generic anime girl.
- The user's supplied character reference remains the visual source of truth. Any unspecified details should be resolved conservatively in favor of that reference, not invented in ways that change her identity.

## Product goal

Evolve the existing `packages/desktop/plugins/cethiah-companion` floating companion into an animated, personality-driven desktop character integrated with OpenCode's existing desktop process, session lifecycle, tray, and event infrastructure. Do not create a separate companion executable or duplicate session manager.

## Existing baseline to preserve

The current plugin already provides a frameless, transparent, always-on-top auxiliary window, click-to-reveal/dismiss behavior, a manga-style reply balloon, an eight-second completed-reply expiry, and active-session timeline integration. Preserve its privacy boundary and reply text handling (including the 700-character limit and keeping user text out of SVG markup). Preserve tray/window lifecycle behavior and ensure STT remains unaffected.

## Architecture

Keep four concerns separate:

1. **Renderer:** image/rig rendering and asset lifetime.
2. **Animation controller:** playback, transitions, interruption, priorities, and reduced-motion behavior.
3. **Personality engine:** independent mood and activity state, deterministic autonomous behavior, and reactions.
4. **OpenCode adapters:** translate supported desktop/session events into normalized companion events.

Mood and activity are orthogonal (e.g. happy + working). User interactions and important application events outrank autonomous idle behavior. Event adapters must deduplicate logical events and distinguish tool completion from assistant-turn completion.

## Hybrid animation strategy

### Sprite layer — first production renderer
Use transparent PNG/WebP frames or supported animated image formats for reliable baseline states: idle/breathing, blink, greeting, happy, annoyed, curious, sleepy, working/thinking, and celebration/concern reactions. Use an explicit manifest with frame order, dimensions, frame timing, loop mode, anchor, and fallback state. Avoid decoding large sheets repeatedly.

### Rig layer — isolated technical spike
Prepare layered artwork (body, hair, eyes, eyelids, mouth, accessories, clothing) for subtle head/eye/hair movement and facial animation. First validate what the existing Rune UI renderer and plugin API can support. Do not assume Live2D Cubism/Spine runtime compatibility or introduce a commercial runtime until licensing, Linux packaging, performance, and API compatibility are verified. Sprite playback must remain a complete fallback.

## Personality model

Initial moods: neutral, happy, curious, annoyed, shy, sleepy, affectionate, concerned.  
Initial activities: idle, listening, thinking, working, celebrating, resting.

Use deterministic rules and bounded timers; no LLM call for routine blinking or idle choices. Autonomous behavior must be low-frequency, interruptible, configurable, and suspended when hidden or reduced-motion is enabled. Never let an idle animation interrupt user interaction or an important application event.

## OpenCode integration

Use only supported plugin services/events discovered in the current contract. Normalize events such as prompt submitted, assistant processing, tool started/finished, assistant turn completed/failed, companion opened, and character clicked. Do not infer tool lifecycle solely from the timeline preview. Maintain active-session routing and prevent stale replies/reactions after session changes.

## Settings and performance

Provide controls for enable/disable, autonomous behavior, animation intensity/quality, character scale/position, reaction sounds (off by default), speech (off by default), speech balloon, reduced motion, and preview. Lazy-load assets, reuse image handles, release unused assets, avoid unnecessary redraws, and stop animation work while hidden. Missing optional states fall back to the required idle portrait. If the required idle asset is missing or corrupt, omit the character rather than substituting an unrelated mascot.

## Phases and exit criteria

### Phase 0 — Source audit and plan
- Inspect existing plugin, plugin contract, image service, timeline service, window lifecycle, tray, and repo instructions.
- Record current behavior and constraints.
- **Exit:** this plan exists on `dev`; `main` remains untouched.

### Phase 1 — Character asset contract and pipeline
- [x] Define machine-readable character/animation manifest and asset naming/validation rules, including image-header dimension/alpha validation.
- [x] Lock visual specification to the non-negotiable character brief above.
- [x] Verify asset resolution and supported image formats from the plugin contract.
- [x] Produce and validate a small baseline set before expanding to all states.
- [ ] Verify asset resolution and visual identity in the packaged native desktop app.
- **Exit:** manifest and assets validate in CI; native packaged rendering acceptance remains pending.

### Phase 2 — Sprite animation runtime
- [x] Implement a manifest-driven lazy image loader and reusable sprite player with looping, one-shot playback, interruption, pause/resume, and disposal.
- [x] Integrate frame playback with mood/activity pose selection and suspend playback while the companion window is closed.
- [ ] Add reviewed multi-frame character artwork for idle, breathing, and expression transitions; current shipped repository states are still single-frame.
- [ ] Validate animation cadence and rendering cost in the native Linux app.
- **Exit:** multi-frame idle and expression transitions work deterministically with no stuck state or excessive redraw.

### Phase 3 — Personality engine
- [x] Implement independent mood/activity, deterministic session reactions, interruptible click reactions, and configurable autonomous idle behavior.
- [x] Expose persistent caption and autonomous-idle settings.
- [x] Add a reduced-motion control that disables frame loops, blinking, and autonomous idle behavior.
- [x] Add persistent character-scale control (0.75×–1.25×) using the documented native slider API; apply the selected dimensions to both the image node and its layout frame.
- [x] Add persistent animation-intensity control (0.5×–1.5×), including rescheduling an active timed blink when intensity changes.
- [ ] Finish enable/disable, position, speech, sound, and preview controls only where supported and justified.
- **Exit:** behavior is interruptible, configurable, testable, and does not spam reactions.
- Scale-setting implementation and image-node sizing correction are on `dev` at `ac2b88b` and `23db41c`; CI run [#51520617702](https://github.com/4mp0/cethiah/actions/runs/51520617702) passed all four jobs. Native slider interaction and visual sizing still require live desktop acceptance.

### Phase 4 — OpenCode event integration
- [x] Connect verified session execution, step, text, tool, and idle events; deduplicate event IDs and filter by the routed session.
- [ ] Verify all reactions in the native desktop app, including session switching, failures, and stale reply prevention.
- **Exit:** correct reactions occur for real app events, including session switching and failures.

### Phase 5 — Rigging experiment
- Prototype layered head/eye/hair/mouth movement behind a renderer interface; benchmark against sprite fallback.
- **Exit:** retain only if compatible, performant, and maintainable; otherwise document a sprite-only production decision.

### Phase 6 — Settings, optimization, and acceptance
- Add settings and quality profiles; test memory, CPU, window/tray lifecycle, missing assets, and STT regression.
- **Exit:** focused checks, desktop build/guardrails, and live Linux acceptance are recorded accurately.

## Repository and workflow rules

- Work only on `dev`; never modify `main`.
- Read `CETHIAH.md` and package-local instructions before code changes.
- Keep commits small and reviewable. Never claim a test/build/live check passed unless actually run.
- Follow desktop testing constraints in `docs/stabilization/README.md`: do not add automated tests, mocks, or test-only code under `packages/desktop`; use supported build, guardrail, fixture, story, and live-app verification. Put pure logic tests in permitted locations where appropriate.
- Update root `README.md` and `progress.md` at each milestone with evidence and remaining gaps.
- Keep STT stabilization status separate; companion work does not imply STT acceptance.
- Do not commit credentials, session logs, or private user data.

## Current first implementation task

Create and validate the character asset manifest and asset contract first. Then implement the smallest safe vertical slice: load a Cethiah idle asset in the existing companion window, preserve the reply balloon and click behavior, and verify the desktop asset path. Do not start broad animation or personality work until that vertical slice is proven.


## Current implementation update — 2026-12-24

The current runtime integrates idle, curious, happy, annoyed, shy, sleepy, and blink still-image poses. Mood and activity remain independent. Blink scheduling is tied to the companion window and routed session lifecycle; active work suspends it. Persistent caption and autonomous-idle controls are exposed through native plugin settings.

These pose changes are not a multi-frame sprite animation system. The host Images service documents GIF/APNG decoding, but no animated character asset has been approved and packaged yet. The next implementation gate is to produce consistent frame sequences at a shared canvas/anchor, validate them against the manifest, then wire playback with pause/resume and close/session cancellation. Native Linux packaging and compositor acceptance remain required before declaring the companion complete.


## Current implementation update — 2026-12-24 (sprite playback)

A manifest-driven lazy image loader and pure sprite player are now integrated. The player supports looping and one-shot sequences, frame timing from the manifest, interruption when a new pose takes priority, pause/resume when the companion window closes or opens, and disposal. The current packaged states still contain single-frame WebP assets, so this is a functioning playback engine awaiting multi-frame artwork—not a claim that breathing or continuous character motion is already visible.


## Scheduler race review — 2026-12-24

The first complete CI run on commit `16365fec` passed all four jobs. A follow-up source review identified and corrected a timer-handle race: a callback from a cancelled animation generation must return before clearing the current generation's handle. Regression coverage now exercises stale callback delivery, current-handle cancellation, empty/single-frame sequences, invalid FPS fallback, and invalid scheduler dependencies. The follow-up is awaiting its own CI run. Multi-frame art and native Linux acceptance remain open.


## Reduced-motion implementation update — 2026-12-24

A persistent native setting now switches the sprite renderer to a single still frame, cancels blink and autonomous-idle timers, and prevents those timers from being rearmed. Both delayed callbacks re-check the current reduced-motion preference when they execute, so an already-queued callback cannot restore motion or sleepy-idle behavior after the setting is enabled. The autonomous callback also re-checks the preference, feature toggle, window visibility, and controller revision. Disabling reduced motion restores normal scheduling. The setting defaults to off and preserves existing stored preferences. CI and native app acceptance are pending.


## Lifecycle follow-up — 2026-12-24

Source review found that opening the companion and changing the routed session reset the controller to idle but did not re-arm autonomous idle scheduling. The plugin now calls the existing guarded scheduler after both transitions, so the persisted preference resumes without waiting for another `session.idle` event. The scheduler still refuses to arm while the window is closed, reduced motion is enabled, the preference is off, or the activity is not idle. CI verification is pending.

## Rigging feasibility spike — 2026-12-24

The current plugin UI contract exposes per-node visual `scale`, `rotate`, `origin`, and `offset` layout properties, so simple layered-image motion is technically plausible with separate transparent layer assets. The inspected contract does not establish a built-in skeletal/Live2D runtime. No rig is being added without approved separated artwork and native performance/packaging evidence; the sprite renderer remains the production path and the rig experiment is deferred rather than introducing an unverified dependency.


## Asset validator hardening — 2026-12-24

The companion asset validator now inspects PNG/WebP headers instead of checking only path existence. It rejects unsupported/corrupt image headers, missing alpha transparency, and inconsistent frame canvas dimensions within a state. A pure regression test covers PNG alpha, WebP VP8X/VP8L dimensions and alpha metadata, opaque WebP, and unsupported formats. This strengthens the CI asset contract; it does not replace visual identity review or packaged native rendering acceptance.


## CI verification checkpoint — 2026-12-24

Commit `b4b18ab4773e06efaeeb705a1b9278c667b4f7c2` passed all four jobs in [Actions run #51516841125](https://github.com/4mp0/cethiah/actions/runs/51516841125): Core preflight (including PNG/WebP metadata parser tests and companion asset validation), TUI companion regression, desktop architecture guardrails, and Desktop Rust build checks (including the native dictation feature check). This verifies the checked-in code and CI gates only. Packaged native companion rendering, real session-event reactions, compositor behavior, resource use, multi-frame artwork, and STT hardware acceptance remain open.


## Acceptance update — 2026-12-24

- PR [#16](https://github.com/4mp0/cethiah/pull/16) adds a real three-frame blink transition by reusing the existing idle portrait as the open-eye frames and the existing blink expression as the closed-eye frame. Manifest FPS and frame count determine the sequence duration; the native animation-intensity setting scales both playback and completion timing.
- The existing character art still does not contain multiple idle/breathing frames. Do not mark continuous idle animation complete or fabricate it by repeating identical images. New frames must be reviewed for identity consistency, alpha, canvas size, anchor, and packaged resolution.
- Current persistent settings: captions, reduced motion, autonomous idle behavior, character scale; animation intensity is proposed in PR #16. Speech, sound, and arbitrary position controls remain deferred until supported native services and UX are verified.
- Native packaged rendering, actual session-event reactions, session switching, close/reopen/tray lifecycle, CPU/memory measurements, and STT non-regression remain unverified. CI cannot replace these live acceptance checks.


## Latest acceptance update — 2026-12-24

The first PR #16 CI run failed asset validation because the existing blink expression is 93×102 while the idle frame is 124×136; the validator correctly requires all frames in a sequence to share a canvas. The proposed three-entry sequence was removed. The manifest now exposes the existing blink art as a single-frame closed-eye pose, and the plugin's timed pose transition restores the idle frame afterward. This uses only committed artwork and does not claim a multi-frame manifest sequence or breathing animation.

The same PR branch also inherited the unresolved offline STT conflict block from dev; it has been replaced with the conflict-free helper already validated on PR #15. The corrected PR revision still requires a fresh CI run. Native packaged rendering, session lifecycle, compositor, and resource acceptance remain open.


## Latest source correction — 2026-12-24

The animation-intensity handler now reschedules the completion timer if the user changes the setting during an active blink. This keeps the closed-eye pose duration aligned with the newly selected intensity rather than allowing the previous timer to end it early. The setting description now accurately covers timed expressions and future sprite animation speed. CI runs #51530038113 and #51530165471 are pending/in progress for the latest source revisions; native packaged rendering remains unverified.


## Animation-intensity implementation update — 2026-12-24

The native plugin settings now expose persistent animation intensity from 0.5× to 1.5×. The value scales sprite playback cadence and timed blink duration; changing it during an active blink cancels and reschedules that blink's completion using the new duration. The current blink artwork remains one still image, not a multi-frame sequence. Latest companion CI run [#51530165471](https://github.com/4mp0/cethiah/actions/runs/51530165471) passed all four jobs, including the native Rust feature check. Packaged native rendering, actual settings interaction, reviewed multi-frame artwork, event reactions, and performance acceptance remain pending.
