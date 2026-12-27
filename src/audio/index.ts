import type {Camera,Vector3} from 'three/webgpu'
import type {Params,SurfaceName} from '../core/types'

export interface Hearing {
  /** The player's feet. */
  position:Vector3
  /** Metres walked in this frame. */
  moved:number
  /** What is underfoot. */
  ground:SurfaceName
}

export interface Audio { update(dt:number,hearing:Hearing):void }

export function createAudio(_camera:Camera,_params:Params):Audio{
  return {update(){}}
}
