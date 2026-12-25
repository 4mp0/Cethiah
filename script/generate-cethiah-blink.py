"""Build a blink atlas by compositing the existing open and closed eye artwork.

Requires Pillow. The source portraits remain unchanged.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "packages/desktop/plugins/cethiah-companion/character/sprites"
SIZE = (124, 136)
opened = Image.open(ROOT / "idle/frame-000.webp").convert("RGBA")
closed_source = Image.open(ROOT / "expressions/blink.webp").convert("RGBA")
closed = Image.new("RGBA", SIZE)
closed.paste(closed_source.resize((126, 139), Image.Resampling.LANCZOS), (-1, 0))
atlas = Image.new("RGBA", (SIZE[0] * 7, SIZE[1]))

for index, amount in enumerate((0, 0.3, 0.65, 1, 0.65, 0.3, 0)):
    mask = Image.new("L", SIZE)
    if amount:
        draw = ImageDraw.Draw(mask)
        for left, right in ((46, 65), (69, 89)):
            top, bottom = 39, 55
            edge = top + (bottom - top) * amount
            # The closing lid follows a shallow curve across each eye.
            draw.polygon(
                [(left, top), (right, top), (right, edge - 1),
                 ((left + right) / 2, edge + 1), (left, edge - 1)],
                fill=255,
            )
        mask = mask.filter(ImageFilter.GaussianBlur(0.7))
    frame = Image.composite(closed, opened, mask)
    atlas.paste(frame, (index * SIZE[0], 0))
    directory = ROOT / "motion/blink"
    directory.mkdir(parents=True, exist_ok=True)
    frame.save(directory / f"frame-{index:03}.webp", "WEBP", lossless=True, method=6)

destination = ROOT / "motion/blink.webp"
destination.parent.mkdir(parents=True, exist_ok=True)
atlas.save(destination, "WEBP", lossless=True, method=6)
