# Cethiah character asset pipeline

The canonical visual specification is in [IMPLEMENTATION_PLAN.md](../../../../../docs/companion/IMPLEMENTATION_PLAN.md) and the machine-readable contract is [manifest.json](manifest.json).

## Identity lock

Every asset must depict the same original character:

- Visual reference: Kaguya Shinomiya from *Kaguya-sama: Love Is War*.
- Cethiah is an original character inspired by the reference, not a direct copy.
- Morena/tan Filipina complexion.
- Predominantly black hair with restrained but visible blonde highlights.
- Preserve face, hair silhouette/parting, proportions, eye design, outfit and accessories between states.
- Transparent backgrounds; no alternate character redesigns or generic substitutions.

## Directory convention

```
character/
  manifest.json
  sprites/
    idle/
    blink/
    greeting/
    happy/
    annoyed/
    curious/
    sleepy/
    thinking/
    working/
    concerned/
    celebrating/
  rig/
    body/
    hair-back/
    clothing/
    face/
    eyes/
    eyelids/
    mouth/
    hair-front/
    accessories/
```

## Sprite requirements

- Prefer lossless PNG for source frames and WebP for optimized runtime delivery where supported by the current host.
- Keep consistent canvas dimensions, character scale, baseline, anchor and padding across a state set.
- Use transparent alpha; inspect edges for matte halos.
- Name frames with zero-padded sequence numbers (for example `frame-000.png`).
- Do not use contact sheets as runtime animation assets.
- Record frame rate, loop mode, frame order and state fallback in the manifest.
- A state may use either `frames` (one file per frame) or `sheet` (a row-major atlas). Sheet metadata uses `image`, `frameWidth`, `frameHeight`, `columns`, and `count`; optional `sheetWidth` and `sheetHeight` describe padded sheets.
- Keep source artwork separate from derived/optimized runtime files.
- Do not add placeholder filenames to a manifest as if the files exist. Empty frame arrays mean the state is not yet shipped.

## Rig source requirements

Separate layers only after the final character design is approved. Keep the rig optional and sprite fallback mandatory. Do not commit a proprietary runtime or model format until licensing, renderer compatibility, Linux packaging and resource use are reviewed.

## Validation checklist

- [ ] All frames depict the same Cethiah identity.
- [ ] Hair reads primarily black, with blonde highlights clearly visible.
- [ ] Complexion reads morena/tan Filipina.
- [ ] Canvas dimensions and anchors match within each animation.
- [ ] Alpha channel is valid and edges have no unwanted matte.
- [ ] Every frame decodes as PNG/WebP with valid dimensions; frames within one sequence share a canvas size.
- [ ] Frame sequence and timing match the manifest.
- [ ] Asset paths resolve in the packaged desktop plugin, not only in a development checkout.
- [ ] Missing optional states fall back safely to idle/static art.

## First shipped asset

The first Cethiah idle portrait is an AI-generated original concept based on the locked brief. It uses predominantly black hair with blonde face-framing highlights, a morena/tan complexion, crimson eyes, and a black uniform with white collar and red ribbon. The 124×136 WebP has a real alpha channel. Expression variants are separate static poses; distinct multi-frame animation art still requires image generation access.


## Expression poses

- `sprites/expressions/curious.webp` — curious mood.
- `sprites/expressions/happy.webp` — happy mood and celebration activity.

These are individual transparent pose assets, not a multi-frame animation. The runtime selects them from the independent mood/activity state; missing or failed expression assets fall back to the required idle portrait.

## Sprite sheet states

The runtime accepts a sheet in place of a `frames` list. Frames are read left to right, then top to bottom, and each cell is clipped to its own viewport. For example:

```json
"thinking": {
  "kind": "sprite",
  "loop": true,
  "fps": 8,
  "sheet": {
    "image": "sprites/thinking.webp",
    "frameWidth": 124,
    "frameHeight": 136,
    "columns": 4,
    "count": 12
  },
  "required": false
}
```

This plays 12 cells at 8 frames per second and loops. The sheet image must be in the plugin's `character/` directory; all cells should use the same canvas and baseline. Existing one-file-per-frame states remain supported. A sheet may include `startFrame` to select a cell range for a named state.

The shipped `sprites/states/expressions.webp` is a lossless six-cell atlas of the original blink, curious, happy, annoyed, shy, and sleepy images, in that order. The manifest selects one cell per expression with `startFrame`; these are static poses, not six-frame animation clips. The required idle state remains the original 124×136 sprite. The atlas preserves every source expression's decoded pixel exactly; it does not fabricate new animation frames.

- `sprites/expressions/annoyed.webp` — annoyed mood.

- `sprites/expressions/shy.webp` — shy mood.
- `sprites/expressions/sleepy.webp` — sleepy mood.

- `sprites/expressions/blink.webp` — short eye-close pose used by the timed idle blink scheduler.
