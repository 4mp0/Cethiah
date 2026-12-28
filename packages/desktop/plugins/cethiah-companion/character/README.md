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

Run `node script/pack-cethiah-sprites.mjs` at the repository root with ImageMagick 7 to extract the 16 aligned WebP keys from `docs/companion/cethiah-blonde.png`. The manifest reuses keys to hold individual drawings for different durations. The combined sheet is for review. Native rendering loads individual keys lazily.
