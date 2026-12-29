import {vehicleGeometry,dress,OWN} from './src/world/traffic/index.ts';
import {scooterParts,motorcycle} from './src/world/street/vehicles.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const palette={hatch:[.69,.035,.047],sedan:[.65,.69,.73],van:[1.08,1.08,1.08],mpv:[.38,.28,.22],classic:[1.15,1.01,.71]};
function attr(g,n){return Array.from(g.attributes[n].array)}
for(const name of ['hatch','sedan','van','auto','mpv','classic','scooter','bike','bus','carrier']){
 let body,glass;
 if(name==='scooter')body=mergeGeometries([...scooterParts(false,true)].map(([s,g])=>dress(s,g,1)));
 else if(name==='bike'){const pieces=[];motorcycle((s,g,t)=>pieces.push(dress(s,g,t??1)));body=mergeGeometries(pieces);}
 else ({body,glass}=vehicleGeometry(name,false));
 console.log(JSON.stringify({name,tint:palette[name]??[1,1,1],p:attr(body,'position'),n:attr(body,'normal'),c:attr(body,'color'),u:attr(body,'uv'),g:glass?attr(glass,'position'):[]}));
}
