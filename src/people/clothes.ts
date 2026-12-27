import * as T from "three/webgpu";
import type {Garment} from "./routines.ts";

export const legNames = ["Bip01_Pelvis","Bip01_L_Thigh","Bip01_R_Thigh","Bip01_L_Calf","Bip01_R_Calf"];
const palette: Record<Garment, readonly [string,string]> = {
  white:["#e4decb","#5e6343"], cream:["#d5c49d","#824d3a"], blue:["#3d4c60","#91a0a6"],
  green:["#385753","#849575"], maroon:["#653c45","#ad7e73"], kameez:["#675c66","#b6a384"], drape:["#865144","#b7915a"],
};
export interface Fit {
  waist: number;
  hem: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  knee: number;
}

export function fitCloth(skeleton: T.Skeleton, garment: Garment, folded: boolean): Fit {
  const p = (name: string) => skeleton.getBoneByName(name)!.getWorldPosition(new T.Vector3());
  const pelvis = p(legNames[0]), hip = p(legNames[1]), calf = p(legNames[3]), ankle = p("Bip01_L_Foot");
  const long = !folded && garment !== "kameez" && garment !== "drape";
  return { waist: pelvis.y+.102, hem: long ? ankle.y+.025 : calf.y+(folded?.032:-.065),
    x: pelvis.x, z: hip.z+.014, width: Math.abs(hip.x-pelvis.x)+.086,
    depth: .143, knee: calf.y };
}

export const clothRings = [0,.10,.27,.43,.57,.70,.84,.91,.948,.978,1,.998];
export const clothSides = (low:boolean) => low ? 24 : 40;

export function fabricGeometry(skeleton: T.Skeleton, fit: Fit, garment: Garment, low: boolean) {
  const ids = legNames.map(n=>skeleton.bones.indexOf(skeleton.getBoneByName(n)!));
  const p:number[]=[], color:number[]=[], weights:number[]=[], skin:number[]=[], indices:number[]=[];
  const [base,trim] = palette[garment].map(c=>new T.Color(c));
  const rgb = new T.Color();
  const check = garment==="blue"||garment==="green"||garment==="maroon";
  const sides = clothSides(low);
  const rings = clothRings;
  const height = fit.waist-fit.hem;
  const add = (u:number,t:number,inside:boolean) => {
    // Seam, woven checks, and hem are continuous around the wrapped cloth.
    const a = (u-.018)*2*Math.PI, sin = Math.sin(a), cos = Math.cos(a);
    const fold = Math.cos(a*7+t*2.7)*(.006+.006*t) + Math.cos(a*13-t*3)*.004;
    const seam = Math.exp(-(((u-.015)/.025)**2))*.012;
    let flare = t * (height>.63 ? .045 : .057);
    if (inside) flare -= .009;
    const y = fit.waist-height*t + Math.sin(a*2+.7)*.008*t;
    p.push(fit.x + sin*(fit.width+flare+fold+seam),y,fit.z + cos*(fit.depth+flare*.58+fold+seam));
    const stripe = (v:number) => 1-T.MathUtils.smoothstep(Math.abs(v-Math.round(v)),.10,.22);
    const pattern = check ? .30*stripe(u*11)+.30*stripe(t*(height>.63 ? 11 : 7)) : t>.928&&t<.978 ? .96 : .035*stripe(u*19);
    rgb.copy(base).lerp(trim,pattern).multiplyScalar((inside?.72:1)*(.95+Math.cos(a*7+t*2.7)*.055));
    color.push(rgb.r,rgb.g,rgb.b);
    const side = .5+.5*T.MathUtils.smoothstep(Math.abs(sin),0,.72)*Math.sign(sin);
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
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setAttribute("skinIndex",new T.Uint16BufferAttribute(skin,4));
  g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  g.computeVertexNormals();
  return g;
}

/** A diagonal dupatta, secured at the shoulder and skinned into the chest and waist. */
export function shoulderDrape(skeleton: T.Skeleton, fit: Fit) {
  const ids = ["Bip01_Pelvis","Bip01_Spine1","Bip01_Spine2","Bip01_L_Clavicle"]
    .map(n=>skeleton.bones.findIndex(b=>b.name===n));
  const p:number[]=[], weights:number[]=[], skin:number[]=[], color:number[]=[], index:number[]=[];
  const base = new T.Color("#a27158"), edge = new T.Color("#c6a178");
  for (let i=0;i<=12;i++) {
    const t=i/12;
    for (let j=0;j<5;j++) {
      const w=j/4-.5, offset=.009*Math.cos(j*2);
      p.push(fit.x+.153*Math.sin((t-.35)*4.3)+w*.156,fit.waist+.35*Math.sin(t*Math.PI)+.06,
        fit.z+.146*Math.cos((t-.16)*4.6)+offset);
      const c=base.clone().lerp(edge,j===0||j===4?.7:.12);
      color.push(c.r,c.g,c.b);
      skin.push(...ids.map(n=>Math.max(0,n)));
      const shoulder=Math.max(0,1-Math.abs(t-.50)*6)*.55;
      const chest=Math.sin(t*Math.PI)*(1-shoulder);
      weights.push(1-chest-shoulder,chest*.27,chest*.73,shoulder);
      if(i&&j) {const n=i*5+j;index.push(n-6,n-1,n-5,n-5,n-1,n);}
    }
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
