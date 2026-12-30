# Usage, from the repo root: python tools/fetch_sounds.py   (real recordings, CC0 or CC BY, see CREDITS.md)
# Takes each Freesound public preview (no account), checks the licence on the sound's own page, then cuts, levels and
# saves small mono MP3s with ffmpeg. Sources stay in memory. Without ffmpeg it saves nothing and the game runs silent.
import array,glob,math,os,shutil,subprocess,sys,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'asset-fetch/0.1'}
# In a worktree the game reads the main folder's files: SOUND_OUT=../../public/assets/sound
OUT=os.environ.get('SOUND_OUT','public/assets/sound')
RATE=32000
winget=glob.glob(os.path.join(os.environ.get('LOCALAPPDATA',''),'Microsoft/WinGet/Packages/Gyan.FFmpeg*/*/bin/ffmpeg.exe'))
FF=shutil.which('ffmpeg') or (winget[-1] if winget else None)
if not FF: sys.exit('ffmpeg not found: nothing downloaded. Install ffmpeg and run again.')

def get(url):
    for wait in (10,30,60,0):
        try: return urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=60).read()
        except urllib.error.HTTPError as e:
            # Too many requests: wait and ask again.
            if e.code!=429 or not wait: raise
            time.sleep(wait)

# id, user number, licence, loop bed?, then (name, start seconds, length) cuts
CC0,BY,BY3='publicdomain/zero/1.0','licenses/by/4.0','licenses/by/3.0'
SOURCES=[
 (217236,4054839,CC0,True,[('rain',20,20)]),
 (573334,10869493,CC0,True,[('tin',12,14)]),
 (584272,5487341,CC0,True,[('leaves',6,14)]),
 (452296,612689,CC0,True,[('drips',56,20)]),
 (871593,300738,CC0,True,[('traffic',20,28)]),
 (244765,1461599,CC0,True,[('insects',20,18)]),
 (215174,630202,BY,True,[('frogs',0.2,19.8)]),
 (867051,9616576,CC0,True,[('murmur',1,17)]),
 (261067,2161107,BY,False,[('auto-pass',13,15)]),
 (110130,981397,CC0,False,[('bus-pass',12,16)]),
 (136259,2474372,CC0,False,[('crow1',3.6,0.55),('crow2',6.35,1.75),('crow3',8.95,1.05),('crow4',11.85,1.8)]),
 (848942,9616576,CC0,False,[('clink1',2.05,0.5),('clink2',3.25,0.85),('clink3',11.55,0.85)]),
 (665189,14490715,CC0,False,[('clink4',0.2,2)]),
 (334457,2367065,CC0,False,[(f'step-asphalt{i+1}',t,0.32) for i,t in enumerate((2.08,4.18,8.68,13.08))]),
 (459964,6253486,CC0,False,[(f'step-paving{i+1}',t,0.26) for i,t in enumerate((8.68,14.98,15.93,18.13))]),
 (208102,2943165,CC0,False,[(f'step-soil{i+1}',t,0.34) for i,t in enumerate((8.03,9.43,9.88,10.33))]),
 (854489,7157894,CC0,False,[(f'step-grass{i+1}',t,0.36) for i,t in enumerate((2.28,6.88,7.38,11.83))]),
 # The scooter somebody rides, other traffic and the single sounds of brief 14.
 (591372,13278369,CC0,False,[('start',0,1.45)]),
 (127592,2321845,CC0,False,[('stop',53.7,1.7)]),
 (497971,10813207,CC0,False,[('brake',1.4,1.15)]),
 (614199,1030167,CC0,False,[('helmet',8.8,1.0)]),
 (244953,4424054,CC0,False,[('kick-down',2.9,1.2),('kick-up',12.35,1.1)]),
 (439587,8769399,CC0,False,[('pour',1.85,1.7)]),
 # Vehicles (src/audio/vehicles.ts): an idle and a pulling loop of each kind, air brakes and horns.
 (261055,2161107,BY,True,[('v-auto-idle',20,4.6)]),
 (121886,1799601,BY,True,[('v-auto-run',4.6,4.8)]),
 (676835,10094482,CC0,True,[('v-scooter-idle',43,4.6),('v-scooter-run',130,4.6)]),
 (158738,2474372,BY,True,[('v-moto-idle',8,4.6)]),
 (274962,2251150,CC0,True,[('v-moto-run',2.4,4.2)]),
 (577503,97550,CC0,True,[('v-car-idle',6,4.4)]),
 (141459,2527354,CC0,True,[('v-car-run',36,4.6)]),
 (451667,612689,CC0,True,[('v-bus-idle',8,4.8)]),
 (468438,9034501,BY,True,[('v-bus-run',22.4,4.8)]),
 (453415,612689,CC0,True,[('v-ksrtc-idle',3,4.6)]),
 (275694,2273696,BY3,True,[('v-ksrtc-run',20,4.8)]),
 (451700,612689,CC0,True,[('v-truck-idle',30,4.4),('v-truck-run',110,4.6)]),
 (454420,612689,CC0,False,[('v-air-brake',4.35,1.3)]),
 (723808,15504679,CC0,False,[('v-horn-auto1',16.14,.55)]),
 (508975,3662372,CC0,False,[('v-horn-auto2',14.05,1.9)]),
 (378351,7020243,CC0,False,[('v-horn-scooter',0.4,0.75)]),
 (414264,5810358,BY,False,[('v-horn-moto',0.2,0.9)]),
 (571348,12894507,CC0,False,[('v-horn-car',0.0,0.88)]),
 (508540,3662372,CC0,False,[('v-horn-bus1',3.18,2.6)]),
 (371450,6165769,CC0,False,[('v-horn-bus2',1.45,2.2)]),
 (22721,58,BY,False,[('v-horn-bus3',8.95,2.25)]),
 (504565,9634739,BY,False,[('v-horn-truck',3.86,1.5)]),
 # Tyres sliding over the road (handbrake).
 (614627,5790048,CC0,True,[('skid',27.5,3.5)]),
]
# Horns lose the street under them: the cut-off in Hz of an extra high-pass.
CLEAR={'v-horn-auto1':900,'v-horn-auto2':600,'v-horn-bus1':450,'v-horn-bus3':300,'v-horn-car':200}
# Engine loops are levelled from moment to moment too, so that the repeat is not heard as a swell.
FLAT={'v-auto-idle','v-auto-run','v-scooter-idle','v-scooter-run','v-moto-idle','v-moto-run','v-car-idle','v-car-run',
      'v-bus-idle','v-bus-run','v-ksrtc-idle','v-ksrtc-run','v-truck-idle','v-truck-run','skid'}

def flatten(a):
    # Half a second: long enough that the single thumps of a big one-cylinder engine are left alone.
    n=int(.5*RATE)
    levels=[math.sqrt(sum(x*x for x in a[i:i+n])/len(a[i:i+n]))+1 for i in range(0,len(a),n)]
    mean=sum(levels)/len(levels)
    def gain(i):
        p=min(max(i/n-.5,0),len(levels)-1);k=int(p);f=p-k
        return mean/(levels[k]*(1-f)+levels[min(k+1,len(levels)-1)]*f)
    return array.array('h',(max(-32767,min(32767,int(x*gain(i)))) for i,x in enumerate(a)))

def one(source):
    sid,user,licence,bed,cuts=source
    # What is already there is left as it is; delete a file (or pass --force) to make it again.
    if '--force' not in sys.argv and all(os.path.exists(f'{OUT}/{name}.mp3') for name,*_ in cuts): return [f'{name} kept' for name,*_ in cuts]
    try:
        page=get(f'https://freesound.org/s/{sid}/').decode()
        if f'creativecommons.org/{licence}/' not in page: return [f'{sid} SKIPPED: the page no longer says {licence}']
        mp3=get(f'https://cdn.freesound.org/previews/{sid//1000}/{sid}_{user}-hq.mp3')
        pcm=array.array('h',subprocess.run([FF,'-v','error','-i','pipe:0','-ac','1','-ar',str(RATE),'-af','highpass=f=60','-f','s16le','pipe:1'],input=mp3,capture_output=True).stdout)
        rows=[]
        for name,start,length in cuts:
            a=pcm[int(start*RATE):int((start+length)*RATE)]
            if len(a)<length*RATE*.9: rows.append(f'{name} FAILED: source too short'); continue
            if name in CLEAR:
                a=array.array('h',subprocess.run([FF,'-v','error','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0','-af',f'highpass=f={CLEAR[name]},highpass=f={CLEAR[name]}','-f','s16le','pipe:1'],input=a.tobytes(),capture_output=True,check=True).stdout)
            if name in FLAT: a=flatten(a)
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
names=[name for *_,cuts in SOURCES for name,*_ in cuts]
used=sum(os.path.getsize(f'{OUT}/{n}.mp3') for n in names if os.path.exists(f'{OUT}/{n}.mp3'))
print(f'in this list {used/1e6:.2f} MB (limit 4), folder {total/1e6:.2f} MB')
