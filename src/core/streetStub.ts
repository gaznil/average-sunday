import { CylinderGeometry, Mesh } from 'three/webgpu'
import type { Context } from './types'

export async function createStreet({look}:Context) {
  const object = new Mesh(new CylinderGeometry(1.3,1.3,6,32),look.surface('laterite'))
  object.position.y=3.65
  object.castShadow=true
  return {parts:[{object}], replacesBuildings:[]}
}
