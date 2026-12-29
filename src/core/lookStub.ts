import * as T from 'three/webgpu'
import type {Context,Look,SurfaceName} from './types'

export async function createLook({scene,camera,renderer,params}:Omit<Context,'look'>):Promise<Look>{
  const evening=params.time==='evening'
  scene.background=new T.Color(evening?0xffdfbb:0xdde4ec)
  scene.fog=new T.FogExp2(scene.background,.009)
  const sun=new T.DirectionalLight(evening?0xffdab0:0xffffff,2)
  sun.position.set(-50,evening?30:70,15)
  scene.add(sun,new T.HemisphereLight(0xffffff,0xbab6ae,1.65))
  const colors:Partial<Record<SurfaceName,number>>={
    asphalt:params.rain?0x34373a:0x56585a, marking:0xffffff,kerb:0xccc9bf,
    soil:0x93684a,footpath:0xab9080,wallWhite:0xecebe1,wallGrey:0xb1b4b3,
    concrete:0x898580,laterite:0x8a4830
  }
  const materials=new Map<SurfaceName,T.Material>()
  return {
    surface(name){
      if(!materials.has(name)) materials.set(name,new T.MeshStandardMaterial({color:colors[name]??0x888888}))
      return materials.get(name)!
    },
    motion:{bike:null,blur:0,visor:0,velocity:new T.Vector3()},
    glow(){},
    async late(){},
    async prepare(){},
    sign(draw,w,h){
      const c=document.createElement('canvas')
      c.width=w; c.height=h
      draw(c.getContext('2d')!,w,h)
      const map=new T.CanvasTexture(c)
      map.colorSpace=T.SRGBColorSpace
      return new T.MeshStandardMaterial({map})
    },
    update(){},resize(){},render(){renderer.render(scene,camera)}
  }
}
