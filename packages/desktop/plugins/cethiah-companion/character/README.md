# Cethiah character asset pipeline

The canonical visual specification is in [IMPLEMENTATION_PLAN.md](../../../../../docs/companion/IMPLEMENTATION_PLAN.md) and the machine-readable contract is [manifest.json](manifest.json).

## Identity lock

Every asset must depict the same original character:

- Visual reference: Kaguya Shinomiya from *Kaguya-sama: Love Is War*.
- Cethiah is an original character inspired by the reference, not a direct copy.
- Morena/tan Filipina complexion.
- Golden blonde hair, swept bun, long side locks and burgundy ribbon.
- Preserve face, hair silhouette/parting, proportions, eye design, outfit and accessories between states.
- Transparent backgrounds; no alternate character redesigns or generic substitutions.

## Packaging

Run `node script/pack-cethiah-sprites.mjs` at the repository root with ImageMagick 7, a C++17 compiler and libwebp development files. The packer extracts 16 aligned keys from `docs/companion/cethiah-blonde.png`. The first nine upright cels in `docs/companion/cethiah-expression-keys.png` supply the registered speech, blink and side glance keys. The offline renderer projects a textured head and torso mesh with separate wrist, eyelid and lip motion. It checks each of the 20 sequences (15 primary and five alternate takes) for 60 distinct WebP frames.

Playback uses the 124×140 frames under `sprites/motion`. Frame count is distinct from playback rate. Idle runs at 15 fps, speech at 30 fps and a blink at 60 fps. The desktop loads individual sequences when needed. Reduced motion selects just the first frame. The combined sheet is for review.
