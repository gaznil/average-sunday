// The space the cloth is simulated and stored in: metres, origin on the pavement under the final pelvis,
// +Z the way the man faces.
export const variants = {
  sitLong: {patron: 0, length: 'full'},
  sitFolded: {patron: 1, length: -.07},
  standLong: {patron: 4, length: 'full'},
  standFolded: {patron: 3, length: .02},
}
export function frameOf(T, posed) {
  const pelvis = posed.bone('Pelvis').getWorldPosition(new T.Vector3())
  const origin = new T.Vector3(pelvis.x, posed.at.y, pelvis.z)
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), posed.root.rotation.y)
  const back = turn.clone().invert()
  return {
    into: p => p.sub(origin).applyQuaternion(back),
    out: p => p.applyQuaternion(turn).add(origin),
  }
}
