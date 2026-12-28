import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {tube} from '../../world/street/kit'

// Fit in the common Rocketbox bind pose. Keep the haircut and whiskers in the skin's draw.
export function haircut(body:T.BufferGeometry,bones:T.Bone[]){
  const head=bones.findIndex(b=>b.name==='Bip01_Head')
  const pieces=[body]
  function hair(g:T.BufferGeometry,tint:number){
    const n=g.attributes.position.count,colour=new Float32Array(n*3)
    const ids=new Uint16Array(n*4),weights=new Float32Array(n*4)
    const uv=new Float32Array(n*2)
    for(let i=0;i<n;i++){
      ids[i*4]=head;weights[i*4]=1
      uv[i*2]=uv[i*2+1]=.032 // solid tile of the shared atlas
      const v=tint*(.91+.16*Math.sin(i*3.6))
      colour.set([v,v*.88,v*.89],i*3)
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setAttribute('skinIndex',new T.BufferAttribute(ids,4))
    g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    g.setAttribute('sewn',new T.BufferAttribute(new Float32Array(n).fill(1),1))
    g.setAttribute('role',new T.BufferAttribute(new Float32Array(n*3),3))
    g.setAttribute('colour',new T.BufferAttribute(colour,3))
    pieces.push(g)
  }
  // Trim the original raised forelock under the new swept parting.
  const p=body.attributes.position
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>1.739)p.setY(i,1.739+(p.getY(i)-1.739)*.42)
  }
  const cap=new T.PlaneGeometry(1,1,40,10),v=cap.attributes.position
  for(let i=0;i<v.count;i++){
    const a=(v.getX(i)+.5)*Math.PI*2,f=Math.cos(a),s=Math.sin(a),t=.5-v.getY(i)
    const edge=1.677+.075*f+.009*Math.sin(3*a)-.042*Math.exp(-((Math.abs(f-.28)*10)**2))
    const phi=t*Math.acos((edge-1.694)/.132)
    const x=.092*Math.sin(phi)*s,z=.021+.109*Math.sin(phi)*f
    const comb=x-.033-.085*(z-.06)
    const part=Math.exp(-((comb/.009)**2))*Math.min(1,Math.max(0,(z+.025)*15))
    const wave=.012*Math.exp(-(((x+.033)/.057)**2))*Math.min(1,Math.max(0,(z+.022)*16))
    v.setXYZ(i,x-.017*(1-t),1.694+.107*Math.cos(phi)+wave-.012*part+.0016*Math.sin(365*comb+z*44),z+.002*Math.sin(comb*440)*t)
  }
  cap.computeVertexNormals()
  hair(cap,.012)
  for(const s of [-1,1]){
    hair(tube([[s*-.002,1.627,.137],[s*.013,1.626,.135],[s*.025,1.622,.128],[s*.036,1.613,.117]],.0069,10,7,.52),.008)
    hair(tube([[s*.002,1.624,.137],[s*.015,1.622,.136],[s*.027,1.618,.128],[s*.035,1.612,.118]],.0047,8,5,.32),.014)
  }
  return mergeGeometries(pieces)
}

// Replace the rolled cuff silhouette with a smooth taper from elbow to wrist.
export function shortSleeves(body:T.BufferGeometry,bones:T.Bone[]){
  const {skinIndex,skinWeight,position:p,role}=body.attributes
  const elbow=new T.Vector3(.416,1.23,-.019),line=new T.Vector3(.172,-.184,.100)
  const point=new T.Vector3(),radial=new T.Vector3()
  for(let i=0;i<p.count;i++){
    let arm=0,hand=0
    for(let j=0;j<4;j++){
      const name=bones[skinIndex.getComponent(i,j)].name,w=skinWeight.getComponent(i,j)
      if(/Forearm|UpperArm|Hand|Finger/.test(name))arm+=w
      if(/Hand|Finger/.test(name))hand+=w
    }
    if(arm<.6)continue
    point.fromBufferAttribute(p,i)
    const side=Math.sign(point.x)
    point.x=Math.abs(point.x)
    const t=point.sub(elbow).dot(line)/line.lengthSq()
    if(t<-.35)continue
    role.setX(i,2)
    if(t<-.18||t>1||hand>.6)continue
    radial.copy(point).addScaledVector(line,-t)
    const radius=.046+.007*Math.sin(Math.PI*t)-.016*t
    point.add(elbow).addScaledVector(radial,-1).add(radial.setLength(radius))
    p.setXYZ(i,side*point.x,point.y,point.z)
    radial.normalize()
    body.attributes.normal.setXYZ(i,side*radial.x,radial.y,radial.z)
  }
}
