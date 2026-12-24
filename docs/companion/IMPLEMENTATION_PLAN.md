# Cethiah Companion v2 — Character and Implementation Plan

**Status:** Phase 0 complete; Phase 1 in progress  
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

Provide controls for enable/disable, autonomous behavior, animation intensity/quality, character scale/position, reaction sounds (off by default), speech (off by default), speech balloon, reduced motion, and preview. Lazy-load assets, reuse image handles, release unused assets, avoid unnecessary redraws, and stop animation work while hidden. Missing/corrupt assets must fall back safely to a static character/placeholder without crashing the desktop.

## Phases and exit criteria

### Phase 0 — Source audit and plan
- Inspect existing plugin, plugin contract, image service, timeline service, window lifecycle, tray, and repo instructions.
- Record current behavior and constraints.
- **Exit:** this plan exists on `dev`; `main` remains untouched.

### Phase 1 — Character asset contract and pipeline
- Define machine-readable character/animation manifest and asset naming/validation rules.
- Lock visual specification to the non-negotiable character brief above.
- Verify asset resolution/packaging and supported image formats before adding bulk artwork.
- Produce and validate a small baseline set before expanding to all states.
- **Exit:** manifest validates; representative transparent idle/expression assets load in the real plugin; visual identity is consistent.

### Phase 2 — Sprite animation runtime
- Implement manifest loader, sprite player, animation state machine, priorities, interruption, fallback, and hidden-window suspension.
- **Exit:** idle and expression transitions work deterministically with no stuck state or excessive redraw.

### Phase 3 — Personality engine
- Implement independent mood/activity, deterministic reactions, autonomous idle behavior, and settings.
- **Exit:** behavior is interruptible, configurable, testable, and does not spam reactions.

### Phase 4 — OpenCode event integration
- Connect supported session/tool/turn events; deduplicate events; preserve active-session privacy and speech balloon behavior.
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
