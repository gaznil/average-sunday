import json,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
out=Path('captures/cars-final')
w,h=480,284
def normal(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def raster(tris,colors,z,canvas,alpha=1):
 for t,c in zip(tris,colors):
  lo=np.maximum(np.floor(t[:,:2].min(axis=0)).astype(int),[0,0])
  hi=np.minimum(np.ceil(t[:,:2].max(axis=0)).astype(int),[w-1,h-1])
  x0,y0=lo; x1,y1=hi
  if x0>x1 or y0>y1: continue
  a,b=t[1]-t[0],t[2]-t[0]
  det=a[0]*b[1]-a[1]*b[0]
  if abs(det)<1e-8: continue
  xx,yy=np.meshgrid(np.arange(x0,x1+1)+.5-t[0,0],np.arange(y0,y1+1)+.5-t[0,1])
  u=(b[1]*xx-b[0]*yy)/det
  v=(a[0]*yy-a[1]*xx)/det
  distance=t[0,2]+u*a[2]+v*b[2]
  zde=z[y0:y1+1,x0:x1+1]
  mask=(u>=0)&(v>=0)&(u+v<=1)&(distance<zde)
  if not mask.any(): continue
  dest=canvas[y0:y1+1,x0:x1+1]
  dest[mask]=dest[mask]*(1-alpha)+c*alpha
  zde[mask]=distance[mask]
sun=normal(np.array([-.52,.78,.56]))
for raw in sys.stdin:
 d=json.loads(raw)
 p=np.asarray(d['p']).reshape(-1,3); n=np.asarray(d['n']).reshape(-1,3,3).mean(axis=1)
 c=np.asarray(d['c']).reshape(-1,3)
 uv=np.asarray(d['u']).reshape(-1,2)
 c[uv[:,1]>.5]*=d['tint']
 c=c.reshape(-1,3,3).mean(axis=1)
 g=np.asarray(d['g']).reshape(-1,3,3)
 for i,yaw in enumerate([.76,np.pi/2,2.4]):
  length=np.ptp(p[:,2]); height=p[:,1].max()
  td=max(length*1.50,height*2.45)
  eye=np.array([np.sin(yaw)*td,height*(.61 if i==1 else 1.29),np.cos(yaw)*td])
  fwd=normal(np.array([0,height*.48,0])-eye)
  right=normal(np.cross(fwd,[0,1,0])); up=np.cross(right,fwd)
  basis=np.column_stack((right,-up,fwd))
  focal=h/np.tan(np.deg2rad(14.5))/2
  def proj(a):
   q=(a-eye)@basis
   q[...,:2]*=focal/q[...,2,None]
   q[...,:2]+=[w/2,h/2]
   return q
  backdrop=Image.new('RGB',(w,h),'#a6b7c1')
  draw=ImageDraw.Draw(backdrop)
  draw.rectangle((0,int(h*.35),w,h),fill='#7a7c79')
  r=np.linspace(0,2*np.pi,48)
  floor=proj(np.column_stack((np.sin(r)*np.ptp(p[:,0])*.37,np.zeros(48),np.cos(r)*length*.48)))
  draw.polygon([tuple(xy) for xy in floor[:,:2]],fill='#5a5b56')
  out_rgb=np.asarray(backdrop).copy().astype(float)
  depth=np.full((h,w),1e6)
  brightness=np.maximum(0,n@sun)*.74+.39+np.maximum(0,n[:,1])*.19
  rgb=np.clip(c*brightness[:,None],0,1)**(1/2.2)*255
  raster(proj(p).reshape(-1,3,3),rgb,depth,out_rgb)
  if len(g):
   pane_normal=normal(np.cross(g[:,1]-g[:,0],g[:,2]-g[:,0]))
   glass=np.array([95,132,150])+np.maximum(0,pane_normal[:,1,None])*60
   raster(proj(g),glass,depth,out_rgb,.42)
  Image.fromarray(out_rgb.astype('uint8')).save(out/f".stage-{d['name']}-{i}.jpg",quality=88)
