import * as T from 'three/webgpu'
import {spots} from '../../core/cameras'
import {type P} from './kit'

export function cameras(room:T.Group){
  function world(p:P):P{return room.localToWorld(new T.Vector3(...p)).toArray()}
  function spot(name:string,eye:P,target:P,fov=30){
    spots['hotel-'+name]=[world(eye),world(target),fov]
  }
  spot('table',[-.956,1.125,-.60],[-.086,.977,-2.018],31)
  spot('counter',[.30,1.55,-3.12],[.014,1.376,-5.79],31)
  spot('door',[.61,1.51,1.39],[-.11,1.06,-3.11],35)
  spot('street',[1.02,2.12,6.98],[0,1.31,-.46],32)
  spot('far',[0,1.59,37],[0,1.38,0],30)
}
