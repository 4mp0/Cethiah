"""Build anchored motion sprites and atlases from the approved Cethiah portraits.

Requires Pillow with WebP support. Frame files are used by the native plugin;
atlases are retained for inspection and other sprite renderers.
"""
from io import BytesIO
import json
from math import cos, pi, sin
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "packages/desktop/plugins/cethiah-companion/character/sprites"
SIZE = (124, 136)
COUNT = 24
COLUMNS = 6

def anchored_head(image, angle, lift):
    # The torso stays fixed. Blend the rigid head transform through the neck
    # so the portrait does not rock around its feet on every animation tick.
    radians = angle * pi / 180
    mesh = []
    for top in range(0, SIZE[1], 4):
        bottom = min(top + 4, SIZE[1])
        y = (top + bottom) / 2
        t = min(1, max(0, (y - 62) / 39))
        weight = 1 - t * t * (3 - 2 * t)
        a = radians * weight
        def source(x, y):
            dx, dy = x - 62, y - 78
            return (62 + cos(a) * dx - sin(a) * dy, 78 + sin(a) * dx + cos(a) * dy + lift * weight)
        quad = (*source(0, top), *source(0, bottom), *source(SIZE[0], bottom), *source(SIZE[0], top))
        mesh.append(((0, top, SIZE[0], bottom), quad))
    return image.transform(SIZE, Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)

manifest_path = ROOT.parent / "manifest.json"
manifest = json.loads(manifest_path.read_text())

for name, source in {
    "listening": "expressions/curious.webp",
    "responding": "idle/frame-000.webp",
    "thinking": "expressions/curious.webp",
    "working": "expressions/curious.webp",
    "concerned": "expressions/annoyed.webp",
    "greeting": "expressions/happy.webp",
    "celebrating": "expressions/happy.webp",
}.items():
    portrait = Image.open(ROOT / source).convert("RGBA")
    if portrait.size != SIZE:
        portrait = portrait.resize(SIZE, Image.Resampling.LANCZOS)
    atlas = Image.new("RGBA", (SIZE[0] * COLUMNS, SIZE[1] * (COUNT // COLUMNS)))
    directory = ROOT / "motion" / name
    directory.mkdir(parents=True, exist_ok=True)
    encoded_frames = {}
    frame_paths = []
    for index in range(COUNT):
        phase = index / COUNT * 2 * pi
        progress = index / (COUNT - 1) * pi
        if name == "listening":
            angle, lift = 0.45 * sin(phase), 0
        elif name == "responding":
            angle, lift = 0.35 * sin(phase), 0.25 * (1 - cos(phase * 2)) / 2
        elif name == "thinking":
            angle, lift = 0.65 * sin(phase), 0
        elif name == "working":
            angle, lift = 0.4 * sin(phase * 2), 0
        elif name == "concerned":
            angle, lift = -1.2 * sin(progress), 0
        elif name == "greeting":
            angle, lift = 1.8 * sin(progress) * cos(progress * 2), 0
        else:
            angle, lift = 1.5 * sin(progress) * cos(progress * 2), 0
        frame = anchored_head(portrait, angle, lift) if abs(angle) + abs(lift) > 0.0001 else portrait.copy()
        encoded = BytesIO()
        frame.save(encoded, "WEBP", lossless=True, method=6)
        data = encoded.getvalue()
        if data not in encoded_frames:
            destination = directory / f"frame-{index:03}.webp"
            destination.write_bytes(data)
            encoded_frames[data] = destination.relative_to(ROOT.parent).as_posix()
        frame_paths.append(encoded_frames[data])
        atlas.paste(frame, ((index % COLUMNS) * SIZE[0], (index // COLUMNS) * SIZE[1]))
    atlas.save(ROOT / "motion" / f"{name}.webp", "WEBP", lossless=True, method=6)
    for stale in directory.glob("frame-*.webp"):
        if stale.relative_to(ROOT.parent).as_posix() not in frame_paths:
            stale.unlink()
    manifest["states"][name]["frames"] = frame_paths

manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
