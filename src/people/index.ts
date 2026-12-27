import {Group,type Vector3} from 'three/webgpu'
import type {Context,Part} from '../core/types'

/** Everybody on the street except the player. `player` is the live position of the player's feet. */
export async function createPeople(_ctx:Context,_player:Vector3):Promise<Part>{
  return {object:new Group()}
}
