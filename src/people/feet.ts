import * as T from "three/webgpu";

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
