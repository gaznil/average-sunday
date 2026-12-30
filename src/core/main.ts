// The way in. First only the player and a still picture of the junction, so that nobody waits; the street comes after Play.
// `?off=menu` and `?cam=` go straight into the street, for the tests.
import {actor} from './body'
import {light,note} from './device'
import {DefaultLoadingManager} from 'three/webgpu'
import {phoneUI} from '../features/touch/phone'
// Listens for the first touch from now on: Play opens the sound of the street that comes after it.
import '../audio/context'

import {canvas,openStage,output,params,query,state,step} from './stage'

phoneUI()
if(light) DefaultLoadingManager.setURLModifier(url=>url
  .replace('/assets/people/','/assets/phone/people/')
  .replace('/assets/sky/','/assets/phone/sky/'))

const direct=params.cam!==null||(query.get('off')??'').split(',').includes('menu')
async function start(){
  const stage=await openStage()
  if(direct){
    stage.resize()
    const {openStreet}=await import('./street')
    return openStreet(stage)
  }
  const [{openLobby},person]=await Promise.all([import('../features/menu/lobby'),actor()])
  const lobby=await openLobby(stage,person,canvas)
  await lobby.play
  note.put()
  step(.04)
  const [{openStreet}]=await Promise.all([import('./street'),lobby.files(part=>step(.04+part*.2))])
  lobby.close()
  await openStreet(stage,person)
}
start().catch(e=>{state.error=output.value=String(e);console.error(e)})
