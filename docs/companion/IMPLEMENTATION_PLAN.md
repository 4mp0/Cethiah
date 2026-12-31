# Cethiah Companion v2 — Character and Implementation Plan

## Linux desktop review, December 31

- [x] Target only the Hyprland window owned by this desktop process. With two pinned instances, the preview expanded from 132 × 142 to 306 × 164 and returned to 132 × 142 on a character click. The second window remained at 132 × 142 and (1212, 604) throughout.
- [x] Review the installed activity preview. Listening, thinking, working and responding displayed distinct poses. The reply was readable and fully contained.
- [ ] Repeat interruption and rapid replay during model streaming. The local preview does not exercise token arrival or switching live sessions.

## Idle and dismissal follow-up, December 29

- [x] Hold a single eyes-open idle frame after 90 seconds of inactivity. Cancel the blink timer and pending frame preparation. Wake on click, preview, a new task, reopening the window or turning off autonomous idle.
- [x] Track hidden and expired replies by turn ID. A server clock ahead of the desktop can no longer make the same dismissed reply reappear while it streams.
- [x] Check the controller, sprite clock, bounds, Hyprland selection and asset manifest. These checks cover individual components.
- [ ] In the installed desktop, leave the companion idle for 90 seconds in Balanced mode, click to wake it, and confirm motion resumes. Dismiss a streaming reply, wait for more tokens, then click to reveal it. Switch sessions before expiry and verify the previous timer cannot hide a new reply.

## Expression update, December 29

The [second reference sheet](cethiah-expression-keys.png) adds separately generated eyelids, mouth shapes and a side glance. Nine upright keys are registered to one portrait. The remaining seven are reference material because the head angles or expressions differ. The mesh supplies in-between motion. The 1,200 frames are not individually drawn.

- [x] Review the silhouette, tone, hair and ribbon against the original blonde sheet. Inspect blink, speech and glance contact sheets at native size.
- [x] Bake the new keys into idle, blink and both speaking takes. Validate all manifest assets and 60 distinct frames per take.
- [ ] Verify the new playback in the running native app after restart.

## Local playback review

Open **Settings → Companion** or search for **Preview activity**. The visibility switch and `/companion` toggle the same window. The shortcut is **Ctrl + Alt + C** on Linux and Windows and **Command + Option + C** on macOS. This leaves the B shortcut free for the browser.

Choose **Play** for a local walkthrough. Listening, thinking and working each last 1.6 seconds. The sample reply then uses the same eight-second timer as Preview companion. Repeat Play, click the character, close the window or switch sessions during an early pose. The previous preview must never reappear. Repeat with reduced motion to check still poses. Neither preview sends a prompt.

| Character scale | Compact window | With reply |
| --- | --- | --- |
| 75% | 101 × 107 | 274 × 144 |
| 100% | 132 × 142 | 306 × 164 |
| 125% | 163 × 177 | 338 × 199 |

These are requested logical sizes before display constraints. The older 300-pixel reply width below describes previous builds.

On December 30, the native Linux sample workspace on a 1366 × 768 Hyprland display reached the sizes in the table. The main window stayed at 671 × 716. The floating character first appeared centered, then pinned with a 22-pixel bottom and right inset. During a reduced-motion review, interrupting playback twice and closing and reopening the companion kept the cancelled bubble hidden. This review measured window bounds. Sprite quality, character clicks and live model replies still need visual review.

In desktop settings, search for **Preview companion**. Use **Preview** with an empty session. The companion should show a local sample without contacting a model. Let it expire after eight seconds and repeat with a click to dismiss. Verify at 75%, 100% and 125%, then enable reduced motion and confirm that the text still appears while the sprite remains still. Change sessions mid-preview to check cancellation. Use real sessions separately for streaming and terminal reactions.

## Current art direction

- [x] Retain the Kaguya-inspired swept bun, burgundy ribbon, collar and ruby eyes. Use fully blonde hair and a morena complexion.
- [x] Pack 16 aligned portraits for blinks, waving, listening, speaking, focus and emotional reactions. Earlier black-hair notes below describe previous builds.
- [x] Render 60 unique frames for each of 20 sequences from the approved 16-key sheet. Use only one frame per pose for reduced motion.
- [x] Alternate idle, listening, thinking, working and speaking. Vary blink timing and hold the previous pose while decoding.
- [x] Use a still idle pose in Saver and sample every fifth gesture frame at the original duration.
- [ ] Review live playback on the installed desktop and check reduced motion.

## Current Linux behavior

- [x] Keep one floating window while a reply appears or expires. Expand toward the left at the bottom right of the selected monitor.
- [x] Remove idle relocation and its preference. Preserve workspace pinning separately from monitor placement. Ignore stale delayed placement work after a close or newer resize.
- [x] Remove the Notes page, editor and palette command. Existing local data is left in the profile.
- [x] Review the new six-pose idle draft. Its wider highlights and narrower shoulders differ from the original. Keep the original portraits in production.
- [ ] Review the installed window under Hyprland and other compositors. Manual acceptance belongs to the user.

## Workspace and visual stabilization

- [x] Reapply Hyprland workspace pinning after opening or resizing the
  companion. Select only windows with the Cethiah class and companion title.
- [x] Fit the window to the selected character scale and debounce slider
  resizing. Keep the balloon aligned with the character.
- [x] Respect the host’s reduced-motion preference, stop outgoing sprite
  transitions immediately, and avoid redundant idle redraws.
- [x] Derive a seven-frame blink from the existing open and closed eye artwork.
  Regenerate it with `python3 script/generate-cethiah-blink.py` and Pillow.
- [x] On Hyprland 0.57.2, verify the companion is floating and pinned while
  switching from workspace 1 to 2 and back. The main window remained unpinned.
- [x] On Linux, inspect sample reply expansion, expiry, scale changes and interruption by closing and reopening the window.
- [ ] On Windows, verify reply expansion and collapse, rapid switching, and scale changes.
- [x] Obtain and review separately illustrated blink and speech keys. See the December 29 update.

## Research and recommendations

### Findings

- Animation state machines use explicit states, transition conditions, and
  events. Interruptions need an ordering policy so new input can take over
  predictably. See [Unity’s state machine overview](https://docs.unity.com/en-us/engine/6000.6/manual/animation-section/animation-mecanim/animation-animator-controller/animation-state-machines/state-machine-basics)
  and [Unity’s interruption discussion](https://unity.com/blog/engine-platform/state-machine-transition-interruptions).
- Animation engines can preserve continuity across interruptions by carrying
  the current pose or motion into the next transition. Unreal documents
  crossfades and inertialization, including cases where the latter is
  unsuitable. See [Unreal’s transition rules](https://dev.epicgames.com/documentation/unreal-engine/transition-rules-in-unreal-engine).
- W3C recommends allowing users to disable nonessential interaction-driven
  motion. See [WCAG 2.3.3](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions).
  This is web guidance applied here as an accessibility design principle.

### Assessment

Cethiah already has event-driven activities, independent moods, a sprite player,
reduced motion, and fade-free transitions. Its current atlases contain
transform-derived movement. The player previously advanced one frame per timer
callback, so delayed callbacks slowed playback. Native visual quality,
resource use, and compositor placement still need measurement.

### Recommended work

1. **Playback timing** — schedule against elapsed sequence time, skip overdue
   frames, preserve position across pause/resume, and reject stale callbacks.
   - [x] Implement clock-based playback and cover delayed and reentrant callbacks
     in the existing pure-logic checks.
2. **Transition policy** — define priority for user clicks, session events,
   errors, and idle behavior. Keep terminal reactions bounded and session changes
   interruptible.
   - [x] Reject late tool results outside working and late first-token events
     during working or responding. New tool input and steps can interrupt.
   - [x] Cover response/tool interruption and terminal-state precedence in the
     controller checks. Clicks preserve activity and may be superseded by a
     meaningful session transition.
   - [ ] Verify overlapping clicks and transitions in the native window.
3. **Visual polish** — evaluate short, fade-free pose transitions and anchored
   sprite alignment on the native renderer. Review separately drawn facial
   frames with the original character identity preserved.
   - [ ] Capture and review transitions at normal and reduced motion.
   - [ ] Produce and approve consistent facial and gesture frames.
4. **Performance and accessibility** — profile idle and active CPU/GPU use,
   memory, and redraw frequency on Linux and Windows. Keep reduced motion and
   window placement independent of idle motion.
   - [ ] Verify hidden-window work stops and measure frame pacing on both OSes.
   - [ ] Verify reply placement, resizing, keyboard interaction, and reduced
     motion in the native window.

## Response motion update

The response state follows `session.text.started` until the next step or
execution transition. Thinking, working, responding, and celebration now use
24-frame motion atlases derived from the existing portraits. Listening,
greeting, and concern also have motion atlases. Celebration
settles back to idle after a bounded delay. The atlases add subtle movement;
independently drawn facial and mouth animation remains an artwork task.

**Status:** The sprite runtime, mood/activity behavior, window interaction, and supported settings are implemented. The native window is now compact with no activity captions and grows only for a visible reply. Cethiah's original predominantly black hair and blonde highlights are restored. Remaining gates are reviewed multi-frame artwork and live native acceptance of all session transitions.
**Target branch:** `dev`  
**Architecture:** Integrated native desktop companion  
**Animation approach:** Hybrid sprite animation + layered 2D rigging

## Non-negotiable character brief

Cethiah's visual identity must follow this brief in every asset, expression, animation, preview, and future redesign:

- **Primary reference:** Kaguya Shinomiya from *Kaguya-sama: Love Is War*.
- **Character name:** Cethiah.
- **Hair:** fully golden blonde with the swept bun and red ribbon.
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
- [x] Verify asset resolution and visual identity in the packaged native desktop app. The installed Linux app loaded the manifest-backed companion plugin and original source sprites.
- **Exit:** manifest and referenced transparent WebP assets validate locally and in CI; packaged native Linux loading is verified. Other OS packaging still needs its own acceptance run.

### Phase 2 — Sprite animation runtime
- [x] Implement a manifest-driven lazy image loader and reusable sprite player with looping, one-shot playback, interruption, pause/resume, and disposal.
- [x] Integrate frame playback with mood/activity pose selection and suspend playback while the companion window is closed.
- [x] Accept up to 60 animation frames per state and play at 60 fps; focused tests cover a full 60-frame loop and reject 61-frame states.
- [x] Integrate reviewed idle, breathing and expression frames using registered artwork and the offline mesh.
- [ ] Validate pose playback, timed blink, reduced-motion stop, and breathing cadence in the native Linux window. Source checks and CI cover state logic, but this live visual/performance run is still required.
- **Exit:** current state changes and timers are bounded and interruptible; full multi-frame animation remains blocked on artwork.

### Phase 3 — Personality engine
- [x] Implement independent mood/activity, deterministic session reactions, interruptible click reactions, and configurable autonomous idle behavior.
- [x] Expose persistent autonomous-idle settings; remove the obsolete caption toggle because the companion has no activity text.
- [x] Add a reduced-motion control that disables frame loops, blinking, and autonomous idle behavior.
- [x] Add persistent character-scale control (0.75×–1.25×) using the documented native slider API; apply the selected dimensions to both the image node and its layout frame.
- [x] Finish supported controls: animation intensity, show/hide, size, idle behavior, reduced motion, blink interval, and fixed monitor placement. Speech and sound controls remain intentionally absent because no verified companion speech/audio path is available; preview is provided by the live companion window itself.
- **Exit:** behavior is interruptible, configurable, testable, and does not spam reactions.
- Scale-setting implementation and image-node sizing correction are on `dev` at `ac2b88b` and `23db41c`; CI run [#51520617702](https://github.com/4mp0/cethiah/actions/runs/51520617702) passed all four jobs. Native slider interaction and visual sizing still require live desktop acceptance.

### Phase 4 — OpenCode event integration
- [x] Connect verified session execution, step, text, tool, and idle events; deduplicate event IDs and filter by the routed session.
- [ ] Complete interactive native acceptance for session switching, failure reactions, and stale-reply prevention. Source-level event/controller checks pass; these live session scenarios still need to be exercised in the desktop UI.
- **Exit:** correct reactions occur for real app events, including session switching and failures.

### Phase 5 — Rigging experiment
- [x] Review the host/plugin transform API and choose the sprite renderer for production. Defer a layered rig until approved separated art and a verified renderer/runtime are available; no unsupported rig dependency is shipped.
- **Exit:** sprite-only remains the supported renderer; revisit only with layered artwork and compatibility/performance evidence.

### Phase 6 — Settings, optimization, and acceptance
- [x] Keep supported companion settings bounded and stop motion work when hidden or reduced-motion is enabled; compact idle bounds are 132×142 and reply bounds are 300×164.
- [ ] Record live Linux acceptance for reply expansion/shrink, click interaction, display bounds, session switching, and STT non-regression. The latest app was rebuilt and launched, but the complete acceptance matrix has not yet been exercised.
- **Exit:** focused checks and native build pass; the remaining user-facing acceptance matrix is explicitly listed rather than inferred from CI.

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

The current runtime integrates idle, curious, happy, annoyed, shy, sleepy, and blink still-image poses. Mood and activity remain independent. Blink scheduling is tied to the companion window and routed session lifecycle; active work suspends it. Autonomous-idle, reduced-motion, size, blink-frequency, and animation-intensity controls are exposed through native plugin settings. Activity captions are removed.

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

## Compact window and character identity update — 2026-12-25

- The idle transparent window is 132×142; a visible reply expands it to 300×164 and reply expiry returns it to compact bounds. A reply visibility transition forces a native bounds request, then retries the exact target after 120ms, 280ms, and 550ms. A new target and window close cancel the pending retries. Live expansion still needs a visible reply for native acceptance. Activity captions and their obsolete toggle command are removed.
- Runtime assets use the original transparent idle portrait and expression atlas: predominantly black hair with blonde highlights. No recolored variants remain referenced or packaged.
- Installed Linux smoke evidence: the Cethiah companion window reported 132×142 under Hyprland, and a live compositor capture showed the original black hair with blonde highlights and no caption. The desktop was built from `dev` commit `f95bb04` and the plugin files/assets were installed into the active Cethiah release.
- `node script/validate-companion-assets.mjs` passed after the asset change. The focused controller/sprite tests remain the CI gate.
- Still open: live reply expand/shrink and session-event acceptance; reviewed multi-frame artwork cannot be completed until an image-generation tool or approved animation frames are available. Static expression poses are not full animation.

## Saved notes

- The former Notes page and command have been retired. Previously stored notes remain local.

## Workspace pin and user configuration sync

- Rune requests a floating window on first map, then releases the initial size limits so replies can expand. The companion plugin pins the window by class, title and address on Hyprland. No launcher rule is required.
- The active Cethiah profile now has all 23 user agents, including the `orchestrator` default and `researcher`, all 10 user skills, and all 7 local plugins from the OpenCode user configuration. The 9 MCP definitions are copied with each server disabled; local service files, credentials, and runtime databases were left out.
- The installed local preview grew from 132 × 142 to 306 × 164 on Hyprland. It returned to compact size after eight seconds.

## Fade-free reactions and Wayland reply placement — in progress

- [x] Add short scale and directional transitions for character state and reply-bubble changes. Keep transitions fade-free and honor the reduced-motion setting.
- [x] Cycle click reactions through shy, happy, curious, and affectionate, then restore the prior mood unless a newer session event takes control.
- [x] Clamp compact and expanded window bounds to a 22-pixel display inset. Resize and reposition the same floating window on Hyprland.
- [ ] Verify the maximum supported reply text and click dismissal during a live stream on Wayland.
- [ ] Confirm transition behavior during rapid state changes and with reduced motion enabled.

The screenshot clipping issue occurs when the expanded bubble keeps the compact window's old right-edge position. The display-fit helper calculates the new bounds. Hyprland receives a targeted resize and move request for the same floating window. This source change still needs live visual acceptance.

## Playback stability and state review — 2026-12-25

The supplied recording shows a prolonged tilted, eyes-closed portrait. The
autonomous resting state previously selected the sleeping artwork indefinitely.
Rest now uses the eyes-open idle portrait. Blinks remain brief, separate
sequences.

- [x] Remove whole-character scale springs and continuous window redraws for breathing.
- [x] Anchor the torso in derived motion, and retain sprite atlases for inspection.
- [x] Render individual frames instead of positioning an oversized atlas inside a clipped window.
- [x] Wait for decoded frames before playback, retain the last available image during loading, and stop stale preparation on interruption or close.
- [x] Keep click expressions separate from the underlying session activity.
- [x] Verify the controller, sprite player, asset contract and fixed lower-body pixels in the generated motion.
- [ ] Verify rapid tool/response transitions, long idle, click interruption and reply resizing in the installed native application.
- [x] Review the separately generated transitions, eye and mouth keys in the second reference sheet.
- [ ] Measure native frame pacing and memory under prolonged streaming on the user's laptop and on Windows.
