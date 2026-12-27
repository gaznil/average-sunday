# python tools/look-compare.py photo [corner ...]  Puts game pictures under the approved target picture.
import sys
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parent.parent
target = Image.open(root / "refs/target/circle-evening.jpg").convert("RGB").resize((1200, 675))
shots = [Image.open(root / f"captures/look/{name}.png").convert("RGB").resize((1200, 675)) for name in sys.argv[1:]]
sheet = Image.new("RGB", (1200, 675 * (1 + len(shots))))
for i, picture in enumerate([target, *shots]):
    sheet.paste(picture, (0, 675 * i))
sheet.save(root / "captures/look/compare.png")
