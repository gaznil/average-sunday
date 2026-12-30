import * as T from "three/webgpu";
import {attribute, float, mix, smoothstep, texture, uniform, vec3, uv,fwidth} from "three/tsl";
import {GLTFLoader, type GLTF} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {type Girth,clothRings,clothSides,fabricGeometry,fitCloth,legNames,shoulderDrape,waistRoll} from "./clothes.ts";
import {fitted,light} from "../core/device.ts";
import {bodies,routines,type Walker} from "./routines.ts";

type LOD = "mid" | "low";
type Person = Walker["routine"];
type Source = (name: string) => Promise<GLTF>;
const recorded=new Map<string,Promise<GLTF>>();
export const makeLoader = (player=false) => {const made=makeGLTFLoader(),load=made.loadAsync.bind(made);
  // The crowd and the player move by the same recordings: one copy for all.
  made.loadAsync=url=>{
    if(!url.includes("-anims-")) return load(url);
    const shared=(name:string)=>{
      const kept=recorded.get(name)??load(name);
      recorded.set(name,kept);
      return kept;
    };
    if(!light)return shared(url);
    const solo=shared('solo-'+url);
    if(player)return solo;
    return Promise.all([solo,shared('crowd-'+url)]).then(([a,b])=>({...a,animations:a.animations.concat(b.animations)}));
  };
  return made;
};
const makeGLTFLoader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(parser=>({
  name:"CrowdAtlasInputs",
  beforeRoot() {
    // The crowd uses diffuse atlases and a shared cloth roughness. Skip maps it never samples.
    for (const material of parser.json.materials??[]) {
      delete material.normalTexture;
      delete material.occlusionTexture;
      if(material.pbrMetallicRoughness) delete material.pbrMetallicRoughness.metallicRoughnessTexture;
    }
    // Shapes for moving faces: 17 MB that nothing in the game uses.
    for (const mesh of parser.json.meshes??[]) {
      delete mesh.weights;
      for (const part of mesh.primitives) delete part.targets;
    }
    return Promise.resolve();
  },
}));
export const fileNames = [...bodies.flatMap(body=>[`${body}.mid`,`${body}.low`]),"rocketbox-anims-male","rocketbox-anims-female"];

const isSkinned = (o:T.Object3D): o is T.SkinnedMesh => (o as T.SkinnedMesh).isSkinnedMesh;
const getMaterial = (o:T.SkinnedMesh) => o.material as T.MeshStandardMaterial;
const count = (g:T.BufferGeometry) => g.index!.count/3;
const neutrals = ["#5b3e30","#74523f","#664636","#846049","#4d352a","#6f4d3b","#7b5743"];
const shirts = ["#697a8b","#6c333d","#546850","#735e50","#3f4d5f","#8e7358","#60727a","#817781","#476565"];
// Sari and kurta colours. The cloth itself is woven near white and dyed per person.
const dyes = ["#2f5a5c","#7a2f3c","#8a6a2c","#4b4a78","#3f6146","#8b4a35","#6d3f63"];
const hair = ["#201b19","#251d1b","#302823","#242022"];

/** One body has light brown hair, too close to skin for the shader to tell apart. Dye it in the picture itself. */
function darkenHair(ctx:CanvasRenderingContext2D,x:number,y:number,size:number) {
  const picture=ctx.getImageData(x,y,size,size), d=picture.data;
  for(let i=0;i<d.length;i+=4) {
    const tone=d[i]*.3+d[i+1]*.59+d[i+2]*.11, keep=.2+.8*T.MathUtils.smoothstep(tone,104,132);
    for(let j=0;j<3;j++) d[i+j]=T.MathUtils.lerp(tone,d[i+j],keep)*keep;
  }
  ctx.putImageData(picture,x,y);
}

function makeAtlas(scenes: T.Object3D[]) {
  const maps = new Map<T.Texture,number>(), light = new Set<T.Texture>();
  for (const scene of scenes) scene.traverse(o=>{
    if (!isSkinned(o)) return;
    const map = getMaterial(o).map;
    if (map && !maps.has(map)) maps.set(map,maps.size+1);
    if (map && /^f018_(head|opacity)/.test(getMaterial(o).name)) light.add(map);
  });
  const columns = 8, tile = 256, rows = Math.max(1,2**Math.ceil(Math.log2(Math.ceil((maps.size+1)/columns))));
  const size = [columns*tile,rows*tile] as const;
  let atlas: T.Texture;
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    [canvas.width,canvas.height] = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,tile,tile);
    for (const [map,i] of maps) {
      const x = i%columns*tile, y = Math.floor(i/columns)*tile;
      const image = map.image as CanvasImageSource;
      ctx.drawImage(image,x+4,y+4,tile-8,tile-8);
      if (light.has(map)) darkenHair(ctx,x,y,tile);
    }
    atlas = new T.CanvasTexture(fitted(canvas));
  } else {
    atlas = new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    atlas.needsUpdate = true;
  }
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.flipY = false;
  atlas.anisotropy = 4;
  return {atlas, uv(map:T.Texture|null, u:number,v:number) {
    const i = map ? maps.get(map)! : 0;
    return [(i%columns*tile+4+u*(tile-8))/size[0],(Math.floor(i/columns)*tile+4+v*(tile-8))/size[1]];
  }};
}

function material(atlas: T.Texture, rain: boolean) {
  const m = new T.MeshStandardNodeMaterial({name:"Rocketbox crowd",roughness:rain?.84:.93,metalness:0,side:T.DoubleSide});
  const white=new T.Color(0xffffff);
  const colour = (name:string) => uniform(white).onObjectUpdate(({object})=>object?.userData[name] as T.Color ?? white);
  const skin = colour("skin"), shirt = colour("shirt"), hair = colour("hair"), detail = colour("detail");
  const sample = texture(atlas,uv());
  const rgb = sample.rgb;
  const role = attribute("role","vec3");
  const tone = rgb.dot(vec3(.29,.57,.14));
  const warm = smoothstep(.018,.09,rgb.r.sub(rgb.b)).mul(smoothstep(.008,.045,rgb.r.sub(rgb.g)))
    .mul(smoothstep(.008,.055,rgb.g)).mul(float(1).sub(smoothstep(.22,.55,rgb.r.sub(rgb.g))).max(float(1).sub(smoothstep(.66,.85,rgb.r.sub(rgb.g).div(rgb.r.max(.05))))));
  const skinMask = warm.mul(role.x);
  const hairMask = float(1).sub(smoothstep(.013,.16,tone)).mul(role.y).mul(float(1).sub(skinMask));
  const fabric = attribute("colour","vec3");
  const shirtMask = role.z.mul(float(1).sub(skinMask));
  let dyed = mix(rgb,shirt.mul(tone.mul(1.1).add(.56)),shirtMask.mul(.9));
  dyed = mix(dyed,skin.mul(tone.mul(1.12).add(.63)),skinMask.mul(.87));
  dyed = mix(dyed,hair.mul(tone.mul(2).add(.67)),hairMask.mul(.8));
  // Generated cloth and accessories use the white atlas tile and baked weave colours.
  const sewn=attribute("sewn","float");
  // Woven checks: a broad dark band and a fine light thread each way. Too small to see, they become their average.
  const threads=(v:typeof role.x)=>{
    const f=fwidth(v).max(.012), d=v.fract().sub(.5).abs(), seen=float(1).sub(smoothstep(.3,.8,f));
    const band=float(1).sub(smoothstep(float(.2).sub(f),f.add(.2),d)), thread=smoothstep(float(.46).sub(f),float(.47),d);
    return mix(float(.87),float(1).sub(band.mul(.36)).add(thread.mul(1.05)),seen);
  };
  const woven=mix(float(1),threads(role.x).add(threads(role.y)).mul(.44),role.z);
  m.colorNode = mix(mix(dyed,fabric.mul(detail).mul(woven),sewn.min(1)),fabric.mul(skin).mul(.80),smoothstep(1,2,sewn));
  m.maskNode = sample.a.greaterThan(.35);
  return m;
}

function withFabricAttributes(g:T.BufferGeometry, atlas:ReturnType<typeof makeAtlas>, skin=false) {
  const n=g.getAttribute("position").count;
  const uv=atlas.uv(null,.5,.5);
  g.setAttribute("uv",new T.Float32BufferAttribute(Array.from({length:n},()=>uv).flat(),2));
  g.setAttribute("role",g.getAttribute("weave")??new T.Float32BufferAttribute(new Float32Array(n*3),3));
  g.deleteAttribute("weave");
  g.setAttribute("sewn",new T.Float32BufferAttribute(new Float32Array(n).fill(skin?2:1),1));
  const colours=g.getAttribute("color") as T.BufferAttribute;
  g.setAttribute("colour",colours);
  g.deleteAttribute("color");
  return g;
}

function bodyPieces(scene:T.Object3D,target:T.Skeleton,atlas:ReturnType<typeof makeAtlas>,fit?:ReturnType<typeof fitCloth>) {
  const pieces:T.BufferGeometry[]=[];
  scene.traverse(o=>{
    if (!isSkinned(o)) return;
    const mat=getMaterial(o), head=mat.name.endsWith("_head"), alpha=mat.name.endsWith("_opacity");
    const g=o.geometry, pos=g.getAttribute("position"), sourceUV=g.getAttribute("uv");
    const index=g.index!;
    const position:number[]=[], normals:number[]=[], vertex=new T.Vector3();
    const rawNormal=g.getAttribute("normal");
    const indices:number[]=[], roles:number[]=[], texcoords:number[]=[], newSkin:number[]=[];
    const indexMap=o.skeleton.bones.map(b=>target.bones.findIndex(bone=>bone.name===b.name));
    const weights=g.getAttribute("skinWeight"), joints=g.getAttribute("skinIndex");
    const newWeights:number[]=[];
    for (let i=0;i<pos.count;i++) {
      o.getVertexPosition(i,vertex);
      position.push(vertex.x,vertex.y,vertex.z);
      normals.push(rawNormal.getX(i),rawNormal.getY(i),rawNormal.getZ(i));
      const x=Math.abs(vertex.x), y=vertex.y;
      let hands=0;
      for (let j=0;j<4;j++) {
        const k=joints.getComponent(i,j);
        const bone=o.skeleton.bones[k]?.name ?? "";
        newSkin.push(Math.max(0,indexMap[k]));
        newWeights.push(weights.getComponent(i,j));
        if (bone.includes("Hand")||bone.includes("Finger")) hands+=weights.getComponent(i,j);
      }
      // Preserve the facial texture and free hands. The rest is classified as fabric in the shader.
      const neck=T.MathUtils.smoothstep(y,1.36,1.47) * Number(x<.115);
      // Shoulders and chest keep the shirt's colour; only the throat itself is left out of the dye.
      const throat=T.MathUtils.smoothstep(y,1.44,1.51) * Number(x<.075);
      roles.push(head?1:alpha?0:Math.max(hands,neck),head||alpha?1:0,head||alpha?0:1-Math.max(hands,throat)*.9);
      texcoords.push(...atlas.uv(mat.map,sourceUV.getX(i),sourceUV.getY(i)));
    }
    const cutoff=fit ? fit.waist-.024 : 0;
    const edges=new Map<number,number>();
    function cut(a:number,b:number) {
      const key=Math.min(a,b)*pos.count+Math.max(a,b);
      const former=edges.get(key);
      if(former!==undefined)return former;
      const t=(cutoff-position[a*3+1])/(position[b*3+1]-position[a*3+1]);
      const next=position.length/3;
      edges.set(key,next);
      const lerp=(array:number[],stride:number)=> {
        for(let j=0;j<stride;j++) array.push(T.MathUtils.lerp(array[a*stride+j],array[b*stride+j],t));
      };
      lerp(position,3); lerp(normals,3); lerp(roles,3); lerp(texcoords,2);
      const influence=new Map<number,number>();
      for(const [i,amount] of [[a,1-t],[b,t]]) for(let j=0;j<4;j++){
        const joint=newSkin[i*4+j], weight=newWeights[i*4+j]*amount;
        influence.set(joint,(influence.get(joint)??0)+weight);
      }
      const best=[...influence].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=best.reduce((n,j)=>n+j[1],0);
      for(let j=0;j<4;j++){newSkin.push(best[j]?.[0]??0);newWeights.push((best[j]?.[1]??0)/sum);}
      return next;
    }
    for (let i=0;i<index.count;i+=3) {
      const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      if(!fit) {
        indices.push(...face);
        continue;
      }
      const clipped:number[]=[];
      for(let j=0;j<3;j++){
        const a=face[j],b=face[(j+1)%3],inside=position[a*3+1]>=cutoff;
        if(inside) clipped.push(a);
        if(inside!==(position[b*3+1]>=cutoff))clipped.push(cut(a,b));
      }
      for(let j=2;j<clipped.length;j++)indices.push(clipped[0],clipped[j-1],clipped[j]);
    }
    const out=new T.BufferGeometry();
    out.setIndex(indices);
    out.setAttribute("position",new T.Float32BufferAttribute(position,3));
    out.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    out.setAttribute("skinWeight",new T.Float32BufferAttribute(newWeights,4));
    out.setAttribute("skinIndex",new T.Uint16BufferAttribute(newSkin,4));
    out.setAttribute("uv",new T.Float32BufferAttribute(texcoords,2));
    out.setAttribute("role",new T.Float32BufferAttribute(roles,3));
    out.setAttribute("colour",new T.Float32BufferAttribute(new Float32Array(position.length),3));
    out.setAttribute("sewn",new T.Float32BufferAttribute(new Float32Array(position.length/3),1));
    pieces.push(out);
  });
  return pieces;
}

function rigid(g:T.BufferGeometry,bone:number,colour:string) {
  const c=new T.Color(colour), n=g.getAttribute("position").count;
  g.setAttribute("color",new T.Float32BufferAttribute(Array.from({length:n},()=>c.toArray()).flat(),3));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(Array.from({length:n},()=>[bone,0,0,0]).flat(),4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(Array.from({length:n},()=>[1,0,0,0]).flat(),4));
  return g;
}

/** Measure a body at one height, without its arms or hair. */
function girth(scene:T.Object3D,y:number):Girth {
  const box=new T.Box3(), point=new T.Vector3();
  scene.traverse(o=>{
    if(!isSkinned(o)||!getMaterial(o).name.endsWith("_body")) return;
    const joints=o.geometry.getAttribute("skinIndex"), weights=o.geometry.getAttribute("skinWeight");
    for(let i=0;i<joints.count;i++) {
      let arm=0;
      for(let j=0;j<4;j++) if(/UpperArm|Forearm|Hand|Finger/.test(o.skeleton.bones[joints.getComponent(i,j)]?.name??"")) arm+=weights.getComponent(i,j);
      o.getVertexPosition(i,point);
      if(arm<.3&&Math.abs(point.y-y)<.035) box.expandByPoint(point);
    }
  });
  const centre=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
  return {x:centre.x,z:centre.z,width:size.x/2+.008,depth:size.z/2+.008};
}

function lowerLegs(skeleton:T.Skeleton,fit:ReturnType<typeof fitCloth>,person:Person,atlas:ReturnType<typeof makeAtlas>) {
  const result:T.BufferGeometry[]=[];
  const leggings=person.body>=7;
  for (const s of ["L","R"]) {
    const knee=skeleton.getBoneByName(`Bip01_${s}_Calf`)!;
    const ankle=skeleton.getBoneByName(`Bip01_${s}_Foot`)!;
    const thigh=knee.parent as T.Bone;
    const a=ankle.getWorldPosition(new T.Vector3()), k=knee.getWorldPosition(new T.Vector3());
    const top=fit.hem+.064;
    const f=T.MathUtils.clamp((top-a.y)/(k.y-a.y),0,1.24);
    const axis=k.clone().sub(a);
    const shave=leggings?"#44404b":"#fff9eb";
    const unskinned=new T.LatheGeometry([
      new T.Vector2(.034,0),new T.Vector2(.037,f*.22),new T.Vector2(.048,f*.64),new T.Vector2(.049,f),
    ],10).scale(1,axis.length(),.91).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())).translate(a.x,a.y,a.z);
    const shin=rigid(unskinned,skeleton.bones.indexOf(knee),shave);
    const p=shin.getAttribute("position"), si=shin.getAttribute("skinIndex"), sw=shin.getAttribute("skinWeight");
    for(let i=0;i<p.count;i++){
      const w=T.MathUtils.smoothstep(p.getY(i),k.y-.1,k.y+.05)*.55;
      si.setY(i,skeleton.bones.indexOf(thigh)); sw.setX(i,1-w); sw.setY(i,w);
    }
    result.push(withFabricAttributes(shin,atlas,!leggings));
    const foot=skeleton.bones.indexOf(ankle);
    const sole=a.y-.083, z=a.z+.075;
    const shape=new T.SphereGeometry(1,10,6).scale(.049,.037,.118).translate(a.x,sole+.047,z);
    result.push(withFabricAttributes(rigid(shape,foot,"#fff9eb"),atlas,true));
    const sandal=new T.BoxGeometry(.098,.016,.23).translate(a.x,sole+.011,z);
    const strap=new T.CylinderGeometry(.054,.054,.026,10,1,true).rotateX(Math.PI/2).scale(.92,.61,1).translate(a.x,sole+.055,z+.035);
    for(const part of [sandal,strap]) result.push(withFabricAttributes(rigid(part,foot,"#312b27"),atlas));
  }
  return result;
}

function accessory(person:Person,skeleton:T.Skeleton,rain:boolean) {
  if (!person.prop || (person.prop==="umbrella"&&!rain)) return [];
  const hand=skeleton.getBoneByName("Bip01_R_Hand")!;
  const at=hand.getWorldPosition(new T.Vector3()).add(new T.Vector3(-.044,.022,.006));
  const right=skeleton.bones.indexOf(hand);
  const head=skeleton.getBoneByName("Bip01_Head")!;
  const top=head.getWorldPosition(new T.Vector3());
  const crown=skeleton.bones.indexOf(head);
  const make=rigid;
  if(person.prop==="tea"){
    return [make(new T.CylinderGeometry(.032,.023,.083,10).rotateZ(Math.PI/2).translate(at.x,at.y,at.z),right,"#765034")];
  }
  if(person.prop==="paper") {
    const page = (g:T.BufferGeometry)=>g.rotateX(.20).translate(at.x,at.y+.04,at.z+.06);
    const paper=[make(page(new T.BoxGeometry(.008,.26,.225)),right,"#b7afa0")];
    for(let i=0;i<7;i++) for(const z of [-.046,.046]) {
      const line=new T.BoxGeometry(.0015,i===0?.009:.0035,.065-(i%3)*.007).translate(-.0045,.085-i*.025,z);
      paper.push(make(page(line),right,"#5e584f"));
    }
    return paper;
  }
  if(person.prop==="phone") return [make(new T.BoxGeometry(.012,.141,.069).translate(at.x,at.y,at.z),right,"#22262a")];
  const ribs=24, profile=[new T.Vector2(.60,0),new T.Vector2(.54,.113),new T.Vector2(.37,.220),new T.Vector2(.16,.276),new T.Vector2(0,.286)];
  const canopy=new T.LatheGeometry(profile,ribs);
  const offset=new T.Vector3(-.24,.22,.23);
  const colour=person.id==="apron walker 5"?"#643746":"#24272a";
  const pos=canopy.getAttribute("position");
  for(let i=0;i<pos.count;i++){
    const column=Math.floor(i/profile.length);
    if(column%3===0) pos.setY(i,pos.getY(i)+.016*(1-pos.getY(i)/.286));
  }
  canopy.translate(top.x+offset.x,top.y+offset.y,top.z+offset.z);
  canopy.computeVertexNormals();
  return [make(canopy,crown,colour),make(new T.CylinderGeometry(.008,.008,.66,6).translate(top.x+offset.x,top.y+.025,top.z+offset.z),crown,"#424545")];
}

function clothProbes(g:T.BufferGeometry,skeleton:T.Skeleton,fit:ReturnType<typeof fitCloth>,sides:number,start:number) {
  const pos=g.getAttribute("position"), joints=g.getAttribute("skinIndex"), weights=g.getAttribute("skinWeight");
  const legs=new Set(legNames.slice(1).map(n=>skeleton.bones.findIndex(b=>b.name===n)));
  const retained=new Set<number>();
  for(let i=0;i<g.index!.count;i++) {
    const v=g.index!.getX(i);
    if(v<start) retained.add(v);
  }
  const probes=[];
  for(const vertex of retained){
    const y=pos.getY(vertex);
    if(y>fit.waist-.037||y<fit.hem+.029) continue;
    let leg=0;
    for(let j=0;j<4;j++) if(legs.has(joints.getComponent(vertex,j))) leg+=weights.getComponent(vertex,j);
    if(leg<.65)continue;
    const x=(pos.getX(vertex)-fit.x)/fit.width;
    const z=(pos.getZ(vertex)-fit.z)/fit.depth;
    const u=(Math.atan2(x,z)/(2*Math.PI)+1.018)%1;
    const row=(fit.waist-y)/(fit.waist-fit.hem);
    const j=clothRings.findIndex(t=>t>=row), column=Math.round(u*sides);
    const near=start+(j-1)*(sides+2)+column, far=near+sides+2;
    const opp=(column+sides/2)%sides;
    const back=start+(j-1)*(sides+2)+opp;
    probes.push({vertex,near,far,back,blend:(row-clothRings[j-1])/(clothRings[j]-clothRings[j-1])});
  }
  return probes;
}

export async function createModels(load:Source,rain:boolean) {
  const files = new Map(await Promise.all((light?fileNames.filter(n=>!n.endsWith(".mid")):fileNames).map(async n=>[n,await load(n)] as const)));
  const atlas = makeAtlas(fileNames.slice(0,-2).flatMap(n=>files.get(n)?.scene??[]));
  const shared = material(atlas.atlas,rain);
  const sources=bodies.map(name=>{
    const low=files.get(name+".low")!.scene, mid=files.get(name+".mid")?.scene??low;
    mid.updateMatrixWorld(true);
    low.updateMatrixWorld(true);
    let rig!:T.SkinnedMesh;
    const size=new T.Box3();
    mid.traverse(o=>{
      if(!isSkinned(o)) return;
      rig??=o;
      const point=new T.Vector3();
      for(let i=0;i<o.geometry.getAttribute("position").count;i++) size.expandByPoint(o.getVertexPosition(i,point));
    });
    return {mid,low,rig,size,geometries:new Map<string,Record<LOD,T.BufferGeometry>>()};
  });
  // Each parsed file holds on to its raw bytes: only what is used is kept.
  const clips = [files.get("rocketbox-anims-male")!.animations,files.get("rocketbox-anims-female")!.animations];
  files.clear();
  function make(p:Walker) {
    const person = p.routine, model = sources[person.body];
    const variant=[person.garment,person.folded,person.prop,person.id==="apron walker 5"].join("/");
    let geometries=model.geometries.get(variant);
    const fit=person.garment && fitCloth(model.rig.skeleton,person.garment,!!person.folded,y=>girth(model.mid,y));
    if (!geometries) {
      const id=model.rig.skeleton;
      const geometry = (lod:LOD) => {
        const pieces=bodyPieces(model[lod],id,atlas,fit||undefined);
        // The head pieces carry role.y = 1; a scarf lies over the sari, not under it.
        const drape=fit && person.garment==="drape" && shoulderDrape(id,fit,pieces.filter(g=>g.getAttribute("role").getY(0)<1),lod==="low");
        if(fit) pieces.push(...lowerLegs(id,fit,person,atlas));
        const clothStart=pieces.reduce((n,g)=>n+g.getAttribute("position").count,0);
        if(fit) pieces.push(withFabricAttributes(fabricGeometry(id,fit,person.garment!,lod==="low",true),atlas));
        if(fit) pieces.push(withFabricAttributes(waistRoll(id,fit,person.garment!,lod==="low"),atlas));
        if(drape) pieces.push(withFabricAttributes(drape,atlas));
        for(const prop of accessory(person,id,rain)) pieces.push(withFabricAttributes(prop,atlas));
        const merged=mergeGeometries(pieces)!;
        if (fit) {
          merged.userData.wrapStart=clothStart;
          merged.userData.clothProbes=clothProbes(merged,id,fit,clothSides(lod==="low"),clothStart);
        }
        return merged;
      };
      const low=geometry("low");
      geometries={mid:model.mid===model.low?low:geometry("mid"),low};
      model.geometries.set(variant,geometries);
    }
    const root=clone(model.mid);
    const originals:T.SkinnedMesh[]=[];
    root.traverse(o=>{if(isSkinned(o)) originals.push(o);});
    const skeleton=originals[0].skeleton;
    root.updateMatrixWorld(true);
    // A cloned skeleton shares this list with its source body; later outfits still need the original.
    skeleton.boneInverses=[];
    skeleton.calculateInverses();
    for(const o of originals) o.removeFromParent();
    const mesh=new T.SkinnedMesh(geometries.mid,shared);
    mesh.bind(skeleton,new T.Matrix4());
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
    mesh.name=person.id;
    const i=p.index;
    const dyed=person.garment==="kameez"||person.garment==="drape";
    const dye=new T.Color(dyes[i*3%dyes.length]);
    mesh.userData={skin:new T.Color(neutrals[i%neutrals.length]),shirt:person.id==="office guard"?new T.Color("#4b626b"):person.body===8?new T.Color(i%2?"#1d1c22":"#25242c"):dyed?dye.clone().multiplyScalar(person.garment==="drape"?.62:.95):new T.Color(shirts[i%shirts.length]),
      hair:new T.Color(hair[i%hair.length]),detail:dyed?dye:new T.Color().setScalar(.89+((i*7)%15)/100)};
    root.add(mesh);
    const umbrella=rain && person.prop==="umbrella";
    const head=skeleton.getBoneByName("Bip01_Head")!;
    const grip=umbrella ? head.worldToLocal(head.getWorldPosition(new T.Vector3()).add(new T.Vector3(-.24,-.265,.23))) : undefined;
    const scale=person.height/(model.size.max.y-model.size.min.y);
    root.scale.setScalar(scale);
    return {root,mesh,skeleton,scale,sole:model.size.min.y*scale,geometries,
      triangles:{mid:count(geometries.mid),low:count(geometries.low)},grip,clips:clips[Number(person.body>=7)],fit};
  }
  return {make,manifest:fileNames,roster:routines.length};
}
