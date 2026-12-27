# python tools/look-colours.py captures/look/photo-rain-1.png  Average colour of matching areas: approved picture against the game.
import sys
from pathlib import Path
from PIL import Image, ImageStat
root = Path(__file__).resolve().parent.parent
# Areas as fractions (left, top, right, bottom): target, game.
AREAS = {
    "sky, middle": ((.52, .03, .68, .22), (.50, .03, .68, .22)),
    "sky, right": ((.80, .42, .99, .50), (.80, .45, .99, .55)),
    "glow at horizon": ((.90, .44, .99, .56), (.88, .60, .99, .67)),
    "white wall": ((.31, .60, .47, .63), (.28, .555, .33, .60)),
    "road, near": ((.55, .88, .80, .98), (.62, .88, .85, .98)),
    "road, far": ((.68, .81, .85, .84), (.55, .79, .68, .83)),
    "pillar": ((.06, .40, .16, .70), (.05, .42, .17, .70)),
    "grass": ((.03, .82, .30, .85), (.05, .84, .30, .87)),
}
def mean(picture, box):
    w, h = picture.size
    return [round(v) for v in ImageStat.Stat(picture.crop((int(box[0]*w), int(box[1]*h), int(box[2]*w), int(box[3]*h)))).mean]
target = Image.open(root / "refs/target/circle-evening.jpg").convert("RGB")
for name in sys.argv[1:]:
    game = Image.open(root / name).convert("RGB")
    print(name)
    for area, (a, b) in AREAS.items():
        t, g = mean(target, a), mean(game, b)
        print(f"  {area:16} target {t}  game {g}  warmth (red-blue) {t[0]-t[2]:+} vs {g[0]-g[2]:+}")
