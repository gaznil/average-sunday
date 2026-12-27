# Usage, from the repo root: python tools/fetch_assets.py   (Poly Haven surfaces and skies, all CC0)
import os; [os.makedirs('public/assets/'+d,exist_ok=True) for d in ('tex','sky')]
import json,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'asset-fetch/0.1'}
g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
tex=['worn_asphalt','asphalt_02','plastered_wall_04','painted_concrete_02','red_brick_03','large_sandstone_blocks','concrete_moss','clay_roof_tiles_02','painted_metal_shutter','red_brick_pavers','bark_willow_02','red_dirt_mud_01']
sky=['belfast_sunset_puresky','evening_road_01_puresky','kloofendal_overcast_puresky']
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
for r in ThreadPoolExecutor(5).map(one,tex+sky): print(*r,sep=' | ')

# Shop lettering (SIL Open Font License 1.1).
font_root = 'https://raw.githubusercontent.com/google/fonts/main/ofl/manjari/'
os.makedirs('public/assets/fonts', exist_ok=True)
for source, target in [('Manjari-Regular.ttf', 'Manjari-Regular.ttf'), ('OFL.txt', 'Manjari-OFL.txt')]:
    with open('public/assets/fonts/' + target, 'wb') as asset:
        asset.write(g(font_root + source))
