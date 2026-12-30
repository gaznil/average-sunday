import * as T from "three/webgpu";
import {fallTime,type Gesture} from './social.ts';

const point=new T.Vector3(), knee=new T.Vector3(), hip=new T.Vector3(), ankle=new T.Vector3();
const axis=new T.Vector3(), old=new T.Vector3(), bend=new T.Vector3(), goal=new T.Vector3();
const parent=new T.Quaternion(), delta=new T.Quaternion(), orientation=new T.Quaternion();

function aim(bone:T.Bone,joint:T.Vector3,from:T.Vector3,to:T.Vector3) {
  bone.parent!.getWorldQuaternion(parent).invert();
  from.sub(joint).normalize().applyQuaternion(parent);
  to.sub(joint).normalize().applyQuaternion(parent);
  bone.quaternion.premultiply(delta.setFromUnitVectors(from,to));
}

/** Move the end of an animated two-bone chain while preserving its bend plane. */
export function solveLimb(foot:T.Bone,lock:T.Vector3,weight:number) {
  const calf=foot.parent as T.Bone, thigh=calf.parent as T.Bone;
  foot.getWorldQuaternion(orientation);
  thigh.getWorldPosition(hip);
  calf.getWorldPosition(knee);
  foot.getWorldPosition(ankle);
  goal.copy(ankle).lerp(lock,weight);
  const upper=hip.distanceTo(knee), lower=knee.distanceTo(ankle);
  axis.subVectors(goal,hip);
  const reach=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.001,upper+lower-.0003);
  axis.normalize();
  const along=(reach*reach+upper*upper-lower*lower)/(2*reach);
  bend.subVectors(knee,hip).addScaledVector(axis,-bend.dot(axis)).normalize();
  point.copy(hip).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
  aim(thigh,hip,old.copy(knee),point);
  calf.getWorldPosition(knee);
  foot.getWorldPosition(ankle);
  point.copy(hip).addScaledVector(axis,reach);
  aim(calf,knee,old.copy(ankle),point);
  foot.quaternion.multiplyQuaternions(calf.getWorldQuaternion(parent).invert(),orientation);
}

const smooth=T.MathUtils.smoothstep;
export function bodyMotion(root:T.Object3D,bone:(name:string)=>T.Bone) {
  const hips=bone('Pelvis'),spine=bone('Spine'),chest=bone('Spine1'),head=bone('Head');
  const feet=['L','R'].map(s=>bone(`${s}_Foot`));
  const hands=['L','R'].map(s=>bone(`${s}_Hand`));
  const anchors=feet.map(()=>new T.Vector3());
  const toe=['L','R'].map(s=>bone(`${s}_Toe0`));
  const start=new T.Vector3(),basis=new T.Quaternion(),jointAxes=new T.Quaternion();
  const rotation=new T.Quaternion(),axis=new T.Vector3(),at=new T.Vector3(),joint=new T.Vector3(),base=new T.Vector3();
  let lastFall=0,held=false;
  const touched=[hips,spine,chest,head,...feet,...hands,...toe,...[...feet,...hands].flatMap(b=>[b.parent as T.Bone,b.parent!.parent as T.Bone])];
  const clean=touched.map(()=>new T.Quaternion()),cleanHips=new T.Vector3();
  const idle=(g:Gesture)=>!g.fall&&!g.recoil&&!g.guard&&!g.swing;
  function bend(b:T.Bone,x:number,y:number,z:number,radians:number){
    b.parent!.getWorldQuaternion(jointAxes).invert();
    axis.set(x,y,z).applyQuaternion(basis).applyQuaternion(jointAxes);
    b.quaternion.premultiply(rotation.setFromAxisAngle(axis,radians));
  }
  function moveHip(x:number,y:number,z:number){
    const p=hips.parent!;
    at.set(x,y,z).applyQuaternion(basis).add(start);
    hips.position.copy(p.worldToLocal(at));
  }
  return {
  /** The mixer leaves a bone alone whose track stands still, so our own turns must be undone before it runs, */
  restore(){
    if(!held) return;
    held=false;
    touched.forEach((b,i)=>b.quaternion.copy(clean[i]));
    hips.position.copy(cleanHips);
  },
  /** and what it made must be remembered before we touch it. */
  keep(g:Gesture){
    if(idle(g)) return;
    held=true;
    touched.forEach((b,i)=>clean[i].copy(b.quaternion));
    cleanHips.copy(hips.position);
  },
  apply(g:Gesture,floor:number,terrain?:(x:number,z:number)=>number){
    if(!g.fall) lastFall=0;
    if(idle(g)) return;
    root.getWorldQuaternion(basis);
    hips.getWorldPosition(start);
    root.getWorldPosition(base);
    const height=start.y-floor;
    const land=(v:T.Vector3)=>Math.max(floor-.18,terrain?.(v.x,v.z)??floor);
    if(g.fall){
      const t=g.fall,room=g.room;
      if(!lastFall||lastFall>t) feet.forEach((f,i)=>f.getWorldPosition(anchors[i]));
      lastFall=t;
      const buckle=smooth(t,0,.19),air=Math.max(0,t-.16);
      // Gravity drops the pelvis until it lands. The upper body keeps rotating after hip contact.
      const drop=Math.min(height-.15,buckle*.13+.7*air+4.9*air*air);
      // Getting up: first the chest comes forward over the knees, then the legs push.
      const rise=smooth(t,1.28,fallTime-.03),down=1-rise;
      const roll=smooth(t,.11,.66)*(1-smooth(t,.93,1.24)),lean=smooth(t,1.02,1.34)*(1-smooth(t,1.5,fallTime));
      const back=-.39*smooth(t,.02,.55)*room*(1-smooth(t,1.2,1.75));
      moveHip(-Math.sin(g.side)*back,-drop*down,Math.cos(g.side)*back);
      bend(hips,1,0,0,(-.45*roll-.32*buckle*(1-smooth(t,.93,1.24)))*room+.2*lean);
      bend(hips,0,0,1,-g.side*.62*roll*room);
      const curl=lean;
      const lying=smooth(t,.42,.66)*(1-smooth(t,.92,1.18))*room;
      bend(spine,1,0,0,-.66*roll*room*(1-.75*lying)+.36*curl+.44*roll*(1-room));
      bend(chest,1,0,0,-.19*roll*room*(1-lying)+.14*curl);
      // Lying, the shoulders reach the ground however long the back is.
      bend(head,1,0,0,.44*roll-.3*curl);
      if(lying){
        hips.getWorldPosition(joint);
        let turn=.8;
        for(const [b,radius] of [[chest,.15],[head,.13]] as const){
          b.getWorldPosition(at);
          turn=Math.min(turn,Math.asin(T.MathUtils.clamp((at.y-land(at)-radius)/at.distanceTo(joint),-1,1)));
        }
        bend(hips,Math.cos(g.side),0,Math.sin(g.side),-turn*lying);
      }
      feet.forEach((f,i)=>{
        at.copy(anchors[i]);
        const lift=Math.sin(Math.PI*smooth(t,.31,.84))*(i?.2:.1)*room*Math.cos(g.side);
        at.y=Math.max(land(at)+.073,at.y)+lift;
        solveLimb(f,at,buckle*down);
        toe[i].getWorldPosition(at);
        const depth=land(at)+.043-at.y;
        if(depth>0){f.getWorldPosition(at);at.y+=depth;solveLimb(f,at,1);}
      });
      hands.forEach((h,i)=>{
        const s=i?-1:1,brace=smooth(t,.17,.57)*(1-smooth(t,1.2,1.42)),knee=smooth(t,1.24,1.42)*(1-smooth(t,1.62,fallTime));
        at.set(s*(.33+.18*roll),0,-.08-.48*roll*room).applyQuaternion(basis).add(base);
        at.y=land(at)+.078;
        solveLimb(h,at,brace);
        h.getWorldPosition(at);
        if(at.y<land(at)+.078){at.y=land(at)+.078;solveLimb(h,at,1);}
        // A hand on each knee to push himself up.
        if(knee){(feet[i].parent as T.Bone).getWorldPosition(at);at.y+=.07;solveLimb(h,at,knee);}
      });
      head.getWorldPosition(at);
      const clearance=land(at)+.14-at.y;
      if(clearance>0){
        hips.getWorldPosition(start);
        moveHip(0,clearance,0);
      }
      return;
    }
    const recoil=Math.sin(Math.PI*g.recoil);
    const strike=smooth(g.swing,.12,.32)*(1-smooth(g.swing,.36,.57));
    const draw=smooth(g.swing,0,.16)*(1-smooth(g.swing,.17,.32));
    bend(spine,1,0,0,-.37*recoil+.16*strike+.11*g.guard);
    bend(chest,0,1,0,(g.shove?0:-.37*strike+.29*draw));
    bend(head,1,0,0,.16*recoil-.1*strike);
    hands.forEach((h,i)=>{
      const power=i||g.shove?strike:0,s=i?-1:1;
      at.set(s*(.23+.17*recoil-.08*power),.34+.13*g.guard+.05*recoil,.27+.30*power-.18*draw);
      at.applyQuaternion(basis).add(start);
      solveLimb(h,at,Math.max(g.guard*.9,strike,recoil*.72));
    });
  }};
}
