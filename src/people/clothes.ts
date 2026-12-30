import * as T from "three/webgpu";
import type {Garment} from "./routines.ts";

export const legNames = ["Bip01_Pelvis","Bip01_L_Thigh","Bip01_R_Thigh","Bip01_L_Calf","Bip01_R_Calf"];
const palette: Record<Garment, readonly [string,string]> = {
  white:["#e4decb","#5e6343"], cream:["#d5c49d","#824d3a"], blue:["#24374f","#91a0a6"],
  green:["#1d4a40","#849575"], maroon:["#5a1c29","#ad7e73"], kameez:["#d8d2cc","#f0dcae"], drape:["#d8d2cc","#f3d28c"],
};
/** Centre and half size of a body where the cloth is tied. */
export interface Girth { x: number; z: number; width: number; depth: number }
export interface Fit {
  top: Girth;
  waist: number;
  hem: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  knee: number;
}

export function fitCloth(skeleton: T.Skeleton, garment: Garment, folded: boolean, measure: (y:number)=>Girth): Fit {
  const p = (name: string) => skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3());
  const pelvis = p(legNames[0]), hip = p(legNames[1]), calf = p(legNames[3]), ankle = p("Bip01_L_Foot");
  const long = !folded && garment !== "kameez";
  const top = measure(pelvis.y+.102);
  return { top, waist: pelvis.y+.102, hem: garment==="drape" ? ankle.y+.045 : long ? ankle.y+.025 : calf.y+(folded?.032:-.065),
    x: pelvis.x, z: hip.z+.014, width: Math.abs(hip.x-pelvis.x)+.086,
    depth: Math.max(.143,top.depth-.004), knee: calf.y };
}

export const clothRings = [0,.10,.27,.43,.57,.70,.84,.91,.948,.978,1,.998];
export const clothSides = (low:boolean) => low ? 24 : 40;

export function fabricGeometry(skeleton: T.Skeleton, fit: Fit, garment: Garment, low: boolean, woven=false) {
  const ids = legNames.map(n=>skeleton.bones.indexOf(skeleton.getBoneByName(n)!));
  const p:number[]=[], color:number[]=[], weights:number[]=[], skin:number[]=[], indices:number[]=[], weave:number[]=[];
  const [base,trim] = palette[garment].map(c=>new T.Color(c));
  const rgb = new T.Color();
  const check = garment==="blue"||garment==="green"||garment==="maroon";
  const sides = clothSides(low);
  const rings = clothRings;
  const height = fit.waist-fit.hem;
  const add = (u:number,t:number,inside:boolean) => {
    // Seam, woven checks, and hem are continuous around the wrapped cloth.
    const a = (u-.018)*2*Math.PI, sin = Math.sin(a), cos = Math.cos(a);
    const soft = garment==="drape" ? 1 : .55;
    const fold = (Math.cos(a*7+t*2.7)*(.006+.006*t) + Math.cos(a*13-t*3)*.004)*soft;
    const seam = Math.exp(-(((u-.015)/.025)**2))*.012;
    let flare = t * (garment==="drape" ? .082 : height>.63 ? .031 : .045);
    if (inside) flare -= .009;
    const y = fit.waist-height*t + Math.sin(a*2+.7)*.008*t;
    // Tied close at the waist, then falling to the width of the hips.
    const k = T.MathUtils.smoothstep(t*height,0,.055), {lerp} = T.MathUtils;
    p.push(lerp(fit.top.x,fit.x,k) + sin*(lerp(fit.top.width,fit.width,k)+flare+fold+seam),y,
      lerp(fit.top.z,fit.z,k) + cos*(lerp(fit.top.depth,fit.depth,k)+flare*.58+fold+seam));
    const stripe = (v:number) => 1-T.MathUtils.smoothstep(Math.abs(v-Math.round(v)),.10,.22);
    // Squares of five centimetres. The material draws them, so they stay sharp however the cloth is pulled.
    weave.push(u*(garment==="green"?22:26),t*height/.052,check?1:.16);
    const pattern = check&&woven ? .12 : check ? .30*stripe(u*11)+.30*stripe(t*(height>.63 ? 11 : 7)) : t>.928&&t<.978 ? .96 : .035*stripe(u*19);
    rgb.copy(base).lerp(trim,pattern).multiplyScalar((inside?.72:1)*(.95+Math.cos(a*7+t*2.7)*.055));
    color.push(rgb.r,rgb.g,rgb.b);
    const side = .5+.5*T.MathUtils.smoothstep(Math.abs(sin),0,garment==="drape"?.36:.72)*Math.sign(sin);
    const hips = 1-T.MathUtils.smoothstep(t,.04,.48);
    const calf = T.MathUtils.smoothstep(fit.knee-y,-.075,.10);
    // The blend tapers near the front and back seam where both legs shape the wrap.
    const influence = 1-hips;
    if(hips>.001) {
      skin.push(ids[0],ids[1],ids[2],ids[sin>=0?3:4]);
      weights.push(hips,influence*side*(1-calf),influence*(1-side)*(1-calf),influence*calf);
    } else {
      skin.push(ids[1],ids[2],ids[3],ids[4]);
      weights.push(side*(1-calf),(1-side)*(1-calf),side*calf,(1-side)*calf);
    }
  };
  const stride = sides+2;
  for (const [row,t] of rings.entries()) for (let j=0;j<stride;j++) {
    // Duplicate the front strip with a small overlap to form the loose edge.
    add(j/sides,t,row===rings.length-1);
    if (!row || !j) continue;
    const d=row*stride+j, a=d-stride-1, b=d-stride, c=d-1;
    indices.push(a,c,b,c,d,b);
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  if(woven) g.setAttribute("weave",new T.Float32BufferAttribute(weave,3));
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(skin,4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  g.computeVertexNormals();
  return g;
}

/** The rolled band that holds the cloth up. It closes the gap between the wrap and the shirt. */
export function waistRoll(skeleton: T.Skeleton, fit: Fit, garment: Garment, low: boolean) {
  const pelvis = skeleton.bones.findIndex(b=>b.name===legNames[0]);
  const sides = clothSides(low)/2, thick = garment==="kameez" ? -.004 : .004;
  const profile = [[-.075,.012],[-.012,.024],[thick,.012],[thick+.002,-.016],[.001,-.036]];
  const base = new T.Color(palette[garment][0]), p:number[]=[], color:number[]=[], index:number[]=[];
  for (const [row,[out,up]] of profile.entries()) for (let j=0;j<=sides;j++) {
    const a=j/sides*2*Math.PI, sin=Math.sin(a), cos=Math.cos(a);
    const r=out+Math.cos(a*7)*.006+Math.cos(a*13)*.004+(row>1?Math.sin(a*3+1)*.003:0);
    p.push(fit.top.x+sin*(fit.top.width+r),fit.waist+up+Math.sin(a*2+.4)*.005,fit.top.z+cos*(fit.top.depth+r));
    const shade=row===0?.55:row===4?.7:.98;
    color.push(base.r*shade,base.g*shade,base.b*shade);
    if(row&&j){const d=row*(sides+1)+j,b=d-sides-1;index.push(b-1,d-1,b,d-1,d,b);}
  }
  const n=p.length/3, g=new T.BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(Array.from({length:n},()=>[pelvis,0,0,0]).flat(),4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(Array.from({length:n},()=>[1,0,0,0]).flat(),4));
  g.computeVertexNormals();
  return g;
}

/**
 * The loose end of a sari: from the right of the waist, across the chest, over the left shoulder and
 * down the back. Rays find the torso, so it lies on each body and moves with the skin beneath it.
 */
export function shoulderDrape(skeleton: T.Skeleton, fit: Fit, body: T.BufferGeometry[], low: boolean) {
  const arm = new Set(skeleton.bones.flatMap((b,i)=>/UpperArm|Forearm|Hand|Finger/.test(b.name)?[i]:[]));
  const torso = body.map(g=>{
    const joints=g.getAttribute("skinIndex"), weights=g.getAttribute("skinWeight"), kept:number[]=[], all=g.index!;
    const held=(v:number)=>{let w=0;for(let k=0;k<4;k++)if(arm.has(joints.getComponent(v,k)))w+=weights.getComponent(v,k);return w>.6;};
    for(let i=0;i<all.count;i+=3){
      const f=[all.getX(i),all.getX(i+1),all.getX(i+2)];
      if(!f.some(held)) kept.push(...f);
    }
    const part=new T.BufferGeometry();
    part.setAttribute("position",g.getAttribute("position"));
    part.setIndex(kept);
    return {mesh:new T.Mesh(part,new T.MeshBasicMaterial({side:T.DoubleSide})),joints,weights};
  });
  const at=(name:string)=>skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3());
  const shoulder=at("Bip01_L_UpperArm"), neck=at("Bip01_Neck");
  const top=new T.Vector3(T.MathUtils.lerp(neck.x,shoulder.x,.58),shoulder.y-.07,shoulder.z);
  const rows=low?15:26, columns=low?5:7, turn=.46, land=.62;
  const base=new T.Color(palette.drape[0]), edge=new T.Color(palette.drape[1]);
  const p:number[]=[], weights:number[]=[], skin:number[]=[], color:number[]=[], index:number[]=[];
  const ray=new T.Raycaster(), from=new T.Vector3(), aim=new T.Vector3(), ahead=new T.Vector3();
  for(let i=0;i<=rows;i++) for(let j=0;j<columns;j++) {
    const t=i/rows, w=j/(columns-1)-.5;
    if(t<=turn) {
      // Wide and gathered at the hip, narrower where it is pleated on the shoulder.
      const u=t/turn, wide=T.MathUtils.lerp(.27,.17,u);
      aim.set(T.MathUtils.lerp(fit.x-.125,top.x,u)+w*wide*T.MathUtils.lerp(.35,1,u),T.MathUtils.lerp(fit.waist+.075,top.y,u**1.15)-w*wide*(1-u*u)*.9,fit.z);
      ahead.set(0,0,1);
    } else if(t<land) {
      const a=(t-turn)/(land-turn)*Math.PI;
      aim.set(top.x+w*.17,top.y,top.z);
      ahead.set(0,Math.sin(a),Math.cos(a));
    } else {
      const u=(t-land)/(1-land);
      aim.set(top.x-.02*u+w*(.17+.05*u),T.MathUtils.lerp(top.y,fit.waist-.21,u),fit.z);
      ahead.set(0,0,-1);
    }
    ray.set(from.copy(aim).addScaledVector(ahead,.8),ahead.clone().negate());
    ray.far=.8;
    let best:T.Intersection|undefined, owner=torso[0];
    for(const part of torso) {
      const hit=ray.intersectObject(part.mesh)[0];
      if(hit && (!best||hit.distance<best.distance)) {best=hit;owner=part;}
    }
    const pleat=.013+.005*Math.cos(j*Math.PI)+.004*Math.sin(t*9);
    const point=best ? best.point.clone() : aim.clone().addScaledVector(ahead,fit.depth*.8);
    // The hanging end falls clear of the small of the back and over the wrapped skirt.
    if(t>=land) point.z=Math.min(point.z,fit.z-fit.depth*T.MathUtils.lerp(.62,1.17,(t-land)/(1-land)));
    if(t<=turn) point.z=Math.max(point.z,fit.z+fit.depth*(1-t/turn)*.98);
    point.addScaledVector(ahead,pleat);
    p.push(point.x,point.y,point.z);
    const c=base.clone().lerp(edge,j===0||j===columns-1||i>=rows-1?.95:.04).multiplyScalar(j%2?.84:1);
    color.push(c.r,c.g,c.b);
    const v=best?.face?.a;
    for(let k=0;k<4;k++) {
      skin.push(v===undefined?0:owner.joints.getComponent(v,k));
      weights.push(v===undefined?Number(k===0):owner.weights.getComponent(v,k));
    }
    if(i&&j) {const n=i*columns+j;index.push(n-columns-1,n-1,n-columns,n-columns,n-1,n);}
  }
  // Below the waist it hangs from the hips; soften the joins between rows skinned to different bones.
  const pelvis=skeleton.bones.findIndex(b=>b.name===legNames[0]);
  for(let i=0;i<p.length/3;i++) if(p[i*3+1]<fit.waist+.03) {
    skin.splice(i*4,4,pelvis,0,0,0);
    weights.splice(i*4,4,1,0,0,0);
  }
  const g = new T.BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(skin,4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  g.computeVertexNormals();
  return g;
}
