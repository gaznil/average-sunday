# python tools/sheet.py <out.jpg> <columns> <width> <pictures...>   Several pictures side by side on one sheet, with their names.
import sys
from pathlib import Path
from PIL import Image, ImageDraw
out, cols, w, files = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
pics = []
for f in files:
    p = Image.open(f).convert("RGB")
    p = p.resize((w, round(p.height * w / p.width)))
    ImageDraw.Draw(p).text((6, 4), Path(f).stem, fill="white", stroke_width=2, stroke_fill="black")
    pics.append(p)
h = max(p.height for p in pics)
sheet = Image.new("RGB", (cols * w, -(-len(pics) // cols) * h))
for i, p in enumerate(pics):
    sheet.paste(p, (i % cols * w, i // cols * h))
sheet.save(out, quality=82)
