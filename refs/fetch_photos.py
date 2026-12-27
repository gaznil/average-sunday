import json,re,sys,time,urllib.request,urllib.parse
# Usage, from the repo root: python refs/fetch_photos.py refs/photos
import os
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
UA={'User-Agent':'AverageSundayRefFetcher/0.1 (reference study script)'}
def get(u):
    for i in range(5):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
        except Exception as e:
            print('retry',e); time.sleep(8*(i+1))
    raise SystemExit('fail '+u)
md=open('refs/COMMONS.md',encoding='utf8').read()
titles=[urllib.parse.unquote(m) for m in re.findall(r'wiki/(File:[^\s)]+(?:\([^)]*\))?[^\s)]*)',md)]
titles=[t.replace('_',' ') for t in titles]
titles+=[f'File:Kannur town - vrvbsatara102k23pxl ({n}).jpg' for n in range(140,155)]
titles=list(dict.fromkeys(titles))
rows=[]
for i in range(0,len(titles),20):
    q=urllib.parse.urlencode(dict(action='query',format='json',prop='imageinfo|coordinates',iiprop='url|extmetadata|size',iiurlwidth=1280,titles='|'.join(titles[i:i+20])))
    for p in json.loads(get('https://commons.wikimedia.org/w/api.php?'+q))['query']['pages'].values():
        if 'imageinfo' not in p: print('MISSING',p['title'].encode('ascii','replace')); continue
        ii=p['imageinfo'][0]; m=ii['extmetadata']; g=lambda k:re.sub('<[^>]+>','',m.get(k,{}).get('value','')).strip()
        rows.append(dict(title=p['title'],artist=g('Artist'),lic=g('LicenseShortName'),date=g('DateTimeOriginal'),page=ii['descriptionurl'],url=ii.get('thumburl') or ii['url'],size=[ii['width'],ii['height']],coord=p.get('coordinates')))
for k,r in enumerate(sorted(rows,key=lambda r:r['title'])):
    r['file']=f'c{k:02d}.jpg'
    open(f'{out}/{r["file"]}','wb').write(get(r['url'])); time.sleep(1.5)
json.dump(rows,open(f'{out}/commons.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
for r in rows: print(r['file'],r['title'].encode('ascii','replace').decode(),'|',r['artist'].encode('ascii','replace').decode()[:40],'|',r['lic'],'|',r['date'][:10],r['size'],[ (c['lat'],c['lon']) for c in r['coord'] or []])
