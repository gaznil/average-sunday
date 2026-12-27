# Usage, from the repo root: python tools/fetch_sounds.py   (real recordings, CC0 or CC BY, see CREDITS.md)
# Takes each Freesound public preview (no account), checks the licence on the sound's own page, then cuts, levels and
# saves small mono MP3s with ffmpeg. Sources stay in memory. Without ffmpeg it saves nothing and the game runs silent.
import array,glob,math,os,shutil,subprocess,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'asset-fetch/0.1'}
OUT='public/assets/sound'
RATE=32000
winget=glob.glob(os.path.join(os.environ.get('LOCALAPPDATA',''),'Microsoft/WinGet/Packages/Gyan.FFmpeg*/*/bin/ffmpeg.exe'))
FF=shutil.which('ffmpeg') or (winget[-1] if winget else None)
if not FF: sys.exit('ffmpeg not found: nothing downloaded. Install ffmpeg and run again.')

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=60).read()

# id, user number, licence, loop bed?, then (name, start seconds, length) cuts
CC0,BY='publicdomain/zero/1.0','licenses/by/4.0'
SOURCES=[
 (217236,4054839,CC0,True,[('rain',20,20)]),
 (573334,10869493,CC0,True,[('tin',12,14)]),
 (584272,5487341,CC0,True,[('leaves',6,14)]),
 (452296,612689,CC0,True,[('drips',56,20)]),
 (871593,300738,CC0,True,[('traffic',20,28)]),
 (244765,1461599,CC0,True,[('insects',20,18)]),
 (215174,630202,BY,True,[('frogs',0.2,19.8)]),
 (867051,9616576,CC0,True,[('murmur',1,17)]),
 (121886,1799601,BY,True,[('auto-idle',4.5,5.5)]),
 (261067,2161107,BY,False,[('auto-pass',13,15)]),
 (110130,981397,CC0,False,[('bus-pass',12,16)]),
 (563346,12606404,CC0,False,[('horn1',0.45,1.2)]),
 (886312,989468,CC0,False,[('horn2',57.7,3)]),
 (553150,6838039,CC0,False,[('horn3',0.3,3.2)]),
 (136259,2474372,CC0,False,[('crow1',3.6,0.55),('crow2',6.35,1.75),('crow3',8.95,1.05),('crow4',11.85,1.8)]),
 (848942,9616576,CC0,False,[('clink1',2.05,0.5),('clink2',3.25,0.85),('clink3',11.55,0.85)]),
 (665189,14490715,CC0,False,[('clink4',0.2,2)]),
 (334457,2367065,CC0,False,[(f'step-asphalt{i+1}',t,0.32) for i,t in enumerate((2.08,4.18,8.68,13.08))]),
 (459964,6253486,CC0,False,[(f'step-paving{i+1}',t,0.26) for i,t in enumerate((8.68,14.98,15.93,18.13))]),
 (208102,2943165,CC0,False,[(f'step-soil{i+1}',t,0.34) for i,t in enumerate((8.03,9.43,9.88,10.33))]),
 (854489,7157894,CC0,False,[(f'step-grass{i+1}',t,0.36) for i,t in enumerate((2.28,6.88,7.38,11.83))]),
]

def one(source):
    sid,user,licence,bed,cuts=source
    try:
        page=get(f'https://freesound.org/s/{sid}/').decode()
        if f'creativecommons.org/{licence}/' not in page: return [f'{sid} SKIPPED: the page no longer says {licence}']
        mp3=get(f'https://cdn.freesound.org/previews/{sid//1000}/{sid}_{user}-hq.mp3')
        pcm=array.array('h',subprocess.run([FF,'-v','error','-i','pipe:0','-ac','1','-ar',str(RATE),'-af','highpass=f=60','-f','s16le','pipe:1'],input=mp3,capture_output=True).stdout)
        rows=[]
        for name,start,length in cuts:
            a=pcm[int(start*RATE):int((start+length)*RATE)]
            if len(a)<length*RATE*.9: rows.append(f'{name} FAILED: source too short'); continue
            peak=max(map(abs,a)) or 1
            gain=.7*32767/peak
            if bed: gain=min(gain,.09*32767/math.sqrt(sum(x*x for x in a)/len(a)))
            a=array.array('h',(max(-32767,min(32767,int(x*gain))) for x in a))
            if not bed:
                # Short edges so a cut never clicks.
                up,down=int(.004*RATE),int(min(.08,length*.25)*RATE)
                for i in range(up): a[i]=int(a[i]*i/up)
                for i in range(down): a[-1-i]=int(a[-1-i]*i/down)
            out=f'{OUT}/{name}.mp3'
            subprocess.run([FF,'-v','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0','-b:a','56k',out],input=a.tobytes(),check=True)
            rows.append(f'{name} {os.path.getsize(out)//1024} KB')
        return rows
    except Exception as e: return [f'{sid} ERR {e}']

os.makedirs(OUT,exist_ok=True)
for rows in ThreadPoolExecutor(4).map(one,SOURCES): print(*rows,sep='\n')
total=sum(os.path.getsize(f) for f in glob.glob(OUT+'/*.mp3'))
print(f'total {total/1e6:.2f} MB (limit 3)')
