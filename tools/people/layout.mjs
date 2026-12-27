import {Scene, PerspectiveCamera, MeshBasicMaterial, Vector3} from 'three/webgpu';
import {createStreet} from '../../src/world/street/index.ts';
import {createBuildings} from '../../src/world/buildings/index.ts';
import {groundAt,inRing,surfaceAt,map} from '../../src/world/street/geo.ts';
import {apron} from '../../src/world/street/placements.ts';

const stand = () => new Proxy(() => stand(), {get: (t, k) => k === Symbol.toPrimitive ? () => 1 : k in t ? t[k] : t[k] = stand()});
const canvas = stand(), material = new MeshBasicMaterial();
const ctx = {scene:new Scene(),camera:new PerspectiveCamera(),params:{rain:true},
  look:{surface:()=>material,sign:(draw,w,h)=>(draw(canvas,w,h),material),glow(){}}};
const {parts,replacesBuildings} = await createStreet(ctx);
const shells = map.buildings.filter(b=>!replacesBuildings.includes(b.buildingId));
parts.push(createBuildings(ctx,shells));
const boxes=parts.flatMap(({object,colliders})=>{
  object.updateMatrixWorld(true);
  return (colliders ?? []).map(({center,half,yaw=0})=>{
    const {x,y,z}=object.localToWorld(new Vector3(...center));
    return {x,y,z,half,yaw:yaw+object.rotation.y};
  }).filter(({y,half})=>y-half[1]<1.65 && y+half[1]>.07);
});
const rings=shells.map(s=>s.rings.map(r=>r.map(({x,z})=>[x,z])));
export function clearLayout(x,z) {
  let min=Infinity;
  for(const b of boxes){
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    min=Math.min(min,Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-b.half[0]),Math.max(0,Math.abs(s*dx+c*dz)-b.half[2])));
  }
  if(min===0)return 0;
  for(const group of rings){
    if(inRing(x,z,group[0])&&!group.slice(1).some(r=>inRing(x,z,r)))return 0;
    for(const ring of group)for(let i=0;i<ring.length;i++){
      const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length],u=c-a,v=d-b;
      const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
      min=Math.min(min,Math.hypot(x-a-t*u,z-b-t*v));
    }
  }
  return min;
}
const paved=parts.find(p=>p.object.name==='ground').object.children.filter(o=>['ground-footpath','ground-concrete'].includes(o.name));
const cells=new Map();
for(const m of paved){
  const p=m.geometry.attributes.position.array;
  for(let i=0;i<p.length;i+=9){
    const t=[p[i],p[i+2],p[i+3],p[i+5],p[i+6],p[i+8],p[i+1]];
    for(let x=Math.floor(Math.min(t[0],t[2],t[4])/4);x<=Math.floor(Math.max(t[0],t[2],t[4])/4);x++)
      for(let z=Math.floor(Math.min(t[1],t[3],t[5])/4);z<=Math.floor(Math.max(t[1],t[3],t[5])/4);z++){
        const key=x+','+z;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(t);
      }
  }
}
// The paint in c07 spans two lanes and the splitter. Extend it only to the curb at each end.
export function crossingAt(x,z){
  const dx=x-18,dz=z-25;
  const across=-.98013*dx+.19834*dz;
  const along=.19834*dx+.98013*dz;
  return Math.abs(along)<=1.35 && across>=-4.8 && across<=8.3 && surfaceAt(x,z)!==null;
}
export function pavementAt(x,z){
  const s=surfaceAt(x,z);
  if(s==='footpath'||s==='kerb')return groundAt(x,z);
  if(s)return undefined;
  if(inRing(x,z,apron))return .16;
  for(const t of cells.get(Math.floor(x/4)+','+Math.floor(z/4))??[]){
    const a=(t[2]-t[0])*(z-t[1])-(t[3]-t[1])*(x-t[0]);
    const b=(t[4]-t[2])*(z-t[3])-(t[5]-t[3])*(x-t[2]);
    const c=(t[0]-t[4])*(z-t[5])-(t[1]-t[5])*(x-t[4]);
    if((a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0))return t[6];
  }
}
