# From the repo root: python tools/fetch_assets.py  (Poly Haven CC0 surfaces, skies and OFL fonts)
# Pass --fonts-only to update shared shop fonts from the main checkout or a worktree.
import os
import json,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'asset-fetch/0.1'}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
tex=['worn_asphalt','asphalt_02','plastered_wall_04','painted_concrete_02','red_brick_03','large_sandstone_blocks','concrete_moss','clay_roof_tiles_02','painted_metal_shutter','red_brick_pavers','bark_willow_02','red_dirt_mud_01']
sky=['kloofendal_48d_partly_cloudy_puresky','belfast_sunset_puresky','evening_road_01_puresky','kloofendal_overcast_puresky']
def one(t):
    try:
        f=json.loads(g('https://api.polyhaven.com/files/'+t)); info=json.loads(g('https://api.polyhaven.com/info/'+t)); n=0
        if t in sky:
            b=g(f['hdri']['1k']['hdr']['url']); open(f'public/assets/sky/{t}.hdr','wb').write(b); n+=len(b)
        else:
            for m,s in (('Diffuse','col'),('nor_gl','nor'),('arm','arm')):
                if m not in f: print(t,'no',m,list(f)); continue
                b=g(f[m]['1k']['jpg']['url']); open(f'public/assets/tex/{t}_{s}.jpg','wb').write(b); n+=len(b)
        return t,', '.join(info['authors']),n,info.get('dimensions')
    except Exception as e: return t,'ERR',str(e),''
if '--fonts-only' not in sys.argv:
    for directory in ('tex', 'sky'):
        os.makedirs('public/assets/' + directory, exist_ok=True)
    for result in ThreadPoolExecutor(5).map(one, tex + sky):
        print(*result, sep=' | ')

# Shop lettering (SIL Open Font License 1.1).
font_root = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
asset_root = 'public/assets' if os.path.isdir('public/assets') else '../../public/assets'
if not os.path.isdir(asset_root):
    asset_root = 'public/assets'
font_dir = os.path.join(asset_root, 'fonts')
os.makedirs(font_dir, exist_ok=True)

for family, filename, local_name, target in [
    ('baloochettan2', 'BalooChettan2%5Bwght%5D.ttf', 'BalooChettan2', 'BalooChettan2.ttf'),
    ('barlowcondensed', 'BarlowCondensed-Bold.ttf', 'BarlowCondensed', 'BarlowCondensed.ttf'),
]:
    for remote, local in [(filename, target),
                          ('OFL.txt', local_name + '-OFL.txt')]:
        path = os.path.join(font_dir, local)
        if not os.path.isfile(path):
            data = g(font_root + family + '/' + remote)
            with open(path, 'wb') as asset:
                asset.write(data)
            print(path, len(data))

# Phones get every surface at a quarter of the size (src/core/device.ts): the full ones alone need 160 MB there.
from PIL import Image
if os.path.isdir('public/assets/tex'):
    os.makedirs('public/assets/tex/small', exist_ok=True)
    for name in os.listdir('public/assets/tex'):
        if name.endswith('.jpg'):
            Image.open('public/assets/tex/' + name).convert('RGB').resize((512, 512), Image.LANCZOS).save('public/assets/tex/small/' + name, quality=82, optimize=True)
