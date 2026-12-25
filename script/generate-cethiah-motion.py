"""Generate motion atlases from Cethiah's existing transparent poses.

Requires Pillow with WebP support. These are transform-based animations;
the source artwork remains unchanged.
"""

from math import cos, pi, sin
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "packages/desktop/plugins/cethiah-companion/character/sprites"
SIZE = (124, 136)
COUNT = 12
COLUMNS = 4

for name, source in {
    "responding": "idle/frame-000.webp",
    "thinking": "expressions/curious.webp",
    "working": "expressions/curious.webp",
    "celebrating": "expressions/happy.webp",
}.items():
    portrait = Image.open(ROOT / source).convert("RGBA").resize((122, 134), Image.Resampling.LANCZOS)
    atlas = Image.new("RGBA", (SIZE[0] * COLUMNS, SIZE[1] * (COUNT // COLUMNS)))
    for index in range(COUNT):
        phase = index / COUNT * 2 * pi
        if name == "responding":
            angle, lift = 1.1 * sin(phase), 0.8 * (1 - cos(phase * 2)) / 2
        elif name == "thinking":
            angle, lift = 2.0 * sin(phase), 0
        elif name == "working":
            angle, lift = 1.5 * sin(phase * 2), 0.7 * (1 - cos(phase * 2)) / 2
        else:
            progress = index / (COUNT - 1) * pi
            angle, lift = 2.5 * sin(progress) * cos(progress * 2), 1.4 * sin(progress)
        frame = Image.new("RGBA", SIZE)
        frame.paste(portrait, (1, 1))
        frame = frame.rotate(angle, Image.Resampling.BICUBIC, center=(62, 135))
        if lift > 0:
            shifted = Image.new("RGBA", SIZE)
            shifted.paste(frame, (0, -round(lift)))
            frame = shifted
        atlas.paste(frame, ((index % COLUMNS) * SIZE[0], (index // COLUMNS) * SIZE[1]))
    destination = ROOT / "motion" / f"{name}.webp"
    destination.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(destination, "WEBP", lossless=True, method=6)
