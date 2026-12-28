// The visible legs of one patron in the cloth's space, and the test that they stay inside it.
import {frameOf} from './frame.mjs'

/** Leg vertices with the point on their own bone they stick out from. */
export async function standIn(w, i) {
  const {T} = w
  const tailoring = await w.get('/src/features/milma/tailoring.ts')
  const {actor} = w.patron(i)
  const posed = w.pose.posePatron(actor, i, () => undefined)
  const frame = frameOf(T, posed)
  const straight = w.pose.straightBones(actor)
  const geometry = tailoring.legs(straight)
  const matrices = posed.bones.map((b, k) => b.matrixWorld.clone().multiply(actor.skeleton.boneInverses[k]))
  const where = name => frame.into(posed.bone(name).getWorldPosition(new T.Vector3()))
  const p = geometry.attributes.position, ids = geometry.attributes.skinIndex, sewn = geometry.attributes.sewn
  const probes = []
  for (let v = 0; v < p.count; v++) {
    const bone = posed.bones[ids.getX(v)].name
    const [, side, part] = /Bip01_([LR])_(Thigh|Calf)$/.exec(bone) ?? []
    if (!part || sewn.getX(v) !== 2) continue
    const point = frame.into(new T.Vector3().fromBufferAttribute(p, v).applyMatrix4(matrices[ids.getX(v)]))
    const a = where(`${side}_${part}`), b = where(`${side}_${part === 'Thigh' ? 'Calf' : 'Foot'}`)
    const axis = new T.Line3(a, b).closestPointToPoint(point, true, new T.Vector3())
    probes.push({point, axis, part})
  }
  const ray = new T.Ray(), hit = new T.Vector3()
  /** How far outside each probe is: the cloth is crossed on the way from the bone to the skin. */
  function crossings(points, faces, margin, found) {
    for (const probe of probes) {
      ray.origin.copy(probe.axis)
      ray.direction.copy(probe.point).sub(probe.axis)
      const reach = ray.direction.length()
      if (!reach) continue
      ray.direction.divideScalar(reach)
      for (const f of faces) {
        if (!ray.intersectTriangle(points[f[0]], points[f[1]], points[f[2]], false, hit)) continue
        const short = reach + margin - hit.distanceTo(probe.axis)
        if (short > 0) found(f, short, ray.direction, hit, probe)
      }
    }
  }
  const gridFaces = (cols, rows) => {
    const faces = [], n = cols + 1
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = r * n + c, b = a + n
      faces.push([a, b, a + 1], [b, b + 1, a + 1])
    }
    return faces
  }
  /** Push a coarse grid off the legs wherever resampling cut across them. */
  function cover(points, cols, rows) {
    const faces = gridFaces(cols, rows)
    const moved = new Set()
    let most = 0
    for (let pass = 0; pass < 12; pass++) {
      const push = new Map()
      crossings(points, faces, .006, (f, short, direction) => {
        for (const v of f) {
          const old = push.get(v)
          if (!old || old.length() < short) push.set(v, direction.clone().multiplyScalar(short))
        }
      })
      if (!push.size) break
      for (const [v, d] of push) {
        points[v].add(d)
        moved.add(v)
        most = Math.max(most, d.length())
      }
    }
    return {count: moved.size, most}
  }
  return {probes, crossings, cover, posed, actor, matrices, frame}
}
