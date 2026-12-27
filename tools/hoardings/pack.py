"""Pack the game's hoarding art. Run from any directory with Pillow installed."""
import argparse
from io import BytesIO
import json
from math import exp, sin, tau
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFilter


FEATURE = Path(__file__).resolve().parents[2] / "src/features/hoardings"
NAMES = (
    "bus1", "bus2", "bus3", "coconut",
    "tea", "driving", "umbrella", "pickle",
    "mattress", "maker", "viral", "mundu",
    "gold", "back", "steam", "white",
)
WIDTH, HEIGHT, PAD, COLUMNS = 1008, 567, 8, 4
STRIDE_X, STRIDE_Y = WIDTH + PAD * 2, HEIGHT + PAD * 2
SIZE = (STRIDE_X * COLUMNS, STRIDE_Y * 4)
BUDGET = 2_500_000


def backing():
    rng = Random(18)
    dirt = Image.new("RGB", (336, 189), "#79766c")
    draw = ImageDraw.Draw(dirt)
    for _ in range(135):
        x, y = rng.randrange(336), rng.randrange(189)
        tone = rng.randrange(38, 107)
        draw.ellipse((x, y, x + rng.randrange(1, 6), y + rng.randrange(8, 90)),
                     fill=(tone + 12, tone + 4, tone))
    dirt = dirt.filter(ImageFilter.GaussianBlur(1.1))
    draw = ImageDraw.Draw(dirt)
    for x in range(3, 336, 36):
        draw.line((x, 0, x, 189), fill="#4c4d46")
        draw.line((x + 1, 0, x + 1, 189), fill="#8f8d7c")
        for y in (6, 94, 181):
            draw.ellipse((x + 3, y, x + 5, y + 2), fill="#494236")
    return dirt


def steam():
    # The vertical ends join so the texture can scroll through the rising plume.
    size = 128
    pixels = []
    for y in range(size):
        phase = tau * y / size
        for x in range(size):
            s = x / (size - 1) - 0.5
            a = exp(-((s - 0.13 * sin(phase)) / 0.10) ** 2)
            b = exp(-((s - 0.21 * sin(phase + 1) + 0.04) / 0.057) ** 2)
            pixels.append(round(255 * (0.65 * a + 0.35 * b) * (0.75 + 0.25 * sin(phase * 2))))
    result = Image.new("L", (size, size))
    result.putdata(pixels)
    return result.convert("RGB")


def tile(atlas, picture, x, y):
    atlas.paste(picture, (x, y))
    for left in (True, False):
        sx = 0 if left else WIDTH - 1
        edge = picture.crop((sx, 0, sx + 1, HEIGHT)).resize((PAD, HEIGHT))
        atlas.paste(edge, (x - PAD if left else x + WIDTH, y))
    for top in (True, False):
        sy = y if top else y + HEIGHT - 1
        edge = atlas.crop((x - PAD, sy, x + WIDTH + PAD, sy + 1)).resize((STRIDE_X, PAD))
        atlas.paste(edge, (x - PAD, y - PAD if top else y + HEIGHT))


def pack():
    atlas = Image.new("RGB", SIZE)
    extras = {"back": backing(), "steam": steam(), "white": Image.new("RGB", (1, 1), "white")}
    rects = {}
    for i, name in enumerate(NAMES):
        picture = extras.get(name)
        if picture is None:
            with Image.open(FEATURE / "art" / f"{name}.webp") as source:
                if source.size != (1344, 756):
                    raise ValueError(f"Unexpected dimensions for {name}: {source.size}")
                picture = source.convert("RGB")
        x, y = i % COLUMNS * STRIDE_X + PAD, i // COLUMNS * STRIDE_Y + PAD
        tile(atlas, picture.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS), x, y)
        rects[name] = [x, y, WIDTH, HEIGHT]
    output = BytesIO()
    atlas.save(output, "WEBP", quality=89, method=6)
    image = output.getvalue()
    if len(image) > BUDGET:
        raise ValueError(f"Atlas exceeds {BUDGET:,} bytes: {len(image):,}")
    manifest = json.dumps(dict(width=SIZE[0], height=SIZE[1], rects=rects), separators=(",", ":"))
    return {"atlas.webp": image, "atlas.json": (manifest + "\n").encode()}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check the generated files instead of writing them")
    args = parser.parse_args()
    for name, content in pack().items():
        path = FEATURE / name
        if args.check:
            if not path.exists() or path.read_bytes() != content:
                raise SystemExit(f"{name} differs. Run python tools/hoardings/pack.py")
        else:
            path.write_bytes(content)
        print(f"{name}: {len(content):,} bytes")
