"""python tools/phone-assets.py   Requires Pillow, opencv-python, fonttools[woff], and npm's gltf-transform CLI."""
from pathlib import Path
from io import BytesIO
import subprocess, json
import cv2
from PIL import Image, ImageDraw
from fontTools.ttLib import TTFont

src = Path('public/assets')
if not (src/'sound').exists():
    src = Path('../../public/assets')
dst = src/'phone'
try:
    dst.mkdir(exist_ok=True)
except PermissionError:
    # A sandboxed worktree may only write here. Vite also reads this overlay.
    dst = Path('public/assets/phone')
    dst.mkdir(parents=True, exist_ok=True)

def save(name, data):
    path = dst/name
    path.parent.mkdir(exist_ok=True)
    if not path.exists():
        with path.open('xb') as f:
            f.write(data)
    elif path.read_bytes() != data:
        raise ValueError(f'{path} already exists with different contents. Use a new phone folder version.')

def webp(name, file, size, quality):
    im = Image.open(file)
    im.thumbnail(size, Image.Resampling.LANCZOS)
    out = BytesIO()
    im.save(out, 'WEBP', quality=quality, method=5)
    save(name, out.getvalue())

for file in (src/'tex/small').glob('*.jpg'):
    webp('tex/'+file.stem+'.webp', file, (512,512), 82 if '_col' in file.stem else 72)
for file in (src/'sky').glob('*.hdr'):
    im = cv2.imread(str(file), cv2.IMREAD_UNCHANGED)
    save('sky/'+file.name, cv2.imencode('.hdr', cv2.resize(im, (512,256), interpolation=cv2.INTER_AREA))[1].tobytes())
for file in (src/'fonts').glob('*.ttf'):
    font = TTFont(file, recalcTimestamp=False)
    font.flavor = 'woff2'
    out = BytesIO()
    font.save(out)
    save('fonts/'+file.stem+'.woff2', out.getvalue())
webp('atlas.webp','src/features/hoardings/atlas.webp',(2048,2048),86)
for side in (180,192,512):
    im = Image.new('RGB',(512,512),'#285369')
    pen = ImageDraw.Draw(im)
    pen.line([(252,315),(286,375),(251,415),(290,465)],'#fff1c0',9)
    pen.polygon([(256,52),(408,177),(256,363),(104,177)],'#ff9227')
    pen.polygon([(256,52),(256,363),(104,177)],'#ffce57')
    pen.line([(104,177),(408,177)],'#fff1c0',7)
    out = BytesIO()
    im.resize((side,side),Image.Resampling.LANCZOS).save(out,'PNG')
    save(f'kite-{side}.png',out.getvalue())
save('game.webmanifest', json.dumps(dict(name='Average Sunday', short_name='Average Sunday',
    start_url='/', scope='/', display='standalone', orientation='landscape',
    background_color='#285369', theme_color='#285369',
    icons=[dict(src=f'kite-{n}.png', sizes=f'{n}x{n}', type='image/png') for n in (192,512)])).encode())
subprocess.run(['node','tools/phone-people.mjs',str(src),str(dst)],check=True)
