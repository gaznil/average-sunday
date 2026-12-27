import * as T from 'three/webgpu'
import {move,random} from '../../world/street/kit'
import type {Collider} from '../../core/types'
import {type Kit,type P,iron,steel,brass,seat,tables,top,counter} from './kit'

export function room(k:Kit,rotor:Kit){
  const {box,add,can,pipe,rod,turn,oval,shadow}=k
  const colliders:Collider[]=[]
  function solid(center:P,w:number,h:number,d:number){colliders.push({center,half:[w/2,h/2,d/2]})}
  solid([0,-.09,-3.55],3.65,.18,7.12)
  box([0,-.087,-.033],3.59,.178,.124,'#756e65')
  const wall=1.67, height=2.58
  for(const s of [-1,1]){
    solid([s*1.75,1.3,-3.52],.16,2.6,7.04)
    box([s*1.717,height/2,-3.49],.09,height,6.98,'#948975')
    add(move(new T.PlaneGeometry(6.94,height,45,17),[s*wall,height/2,-3.46],-s*Math.PI/2),'#ffffff','wall')
    box([s*1.659,.048,-3.44],.024,.096,6.9,'#4a342d')
  }
  solid([0,1.3,-6.99],3.65,2.6,.18)
  box([0,1.29,-6.95],3.46,height,.096,'#968768')
  add(new T.PlaneGeometry(3.36,height,28,17).translate(0,height/2,-6.90),'#e8e0ce','wall')
  box([0,height,-3.5],3.55,.06,7,'#b9ad90')
  box([0,2.31,-.04],3.58,.47,.10,'#766957')
  add(new T.PlaneGeometry(6.96,3.45,58,30).rotateX(-Math.PI/2).rotateY(Math.PI/2).translate(0,.006,-3.46),'#ffffff','floor')
  const wood='#d5c6af'
  for(const [x,z] of tables){
    solid([x,top/2,z],1.16,top,.68)
    box([x,top-.026,z],1.16,.052,.68,wood,'wood')
    box([x,top-.042,z],1.17,.016,.69,steel,'metal')
    for(const s of [-1,1]){
      const bz=z+s*.57
      solid([x,seat/2,bz],1.13,seat,.283)
      box([x,seat-.022,bz],1.13,.044,.283,'#c4aa98','wood')
      box([x,.654,z+s*.253],1,.077,.036,iron)
      for(const dx of [-.465,.465]){
        box([x+dx,.36,z+s*.25],.038,.72,.038,iron)
        box([x+dx,.206,bz],.044,.412,.083,iron)
        box([x+dx,.03,bz],.055,.05,.21,iron)
        shadow(x+dx,.006,bz,.34,.38)
        shadow(x+dx,.006,z+s*.25,.29,.29)
      }
    }
    for(const dx of [-.465,.465])box([x+dx,.18,z],.036,.037,1.18,iron)
  }
  solid([0,counter/2,-5.54],3.31,counter,.65)
  box([0,.435,-5.54],3.25,.87,.59,'#705944','wood')
  for(let i=0;i<9;i++){
    const x=(i-4)*.354
    box([x,.47,-5.24],.339,.714,.035,'#bea980','wood')
    box([x,.46,-5.216],.276,.595,.016,'#59301d')
    box([x,.46,-5.206],.253,.57,.013,'#a88b6b','wood')
  }
  box([0,.89,-5.54],3.32,.04,.69,'#aba590')
  box([0,.883,-5.19],3.32,.026,.017,steel,'metal')
  // Old timber window, frosted panes with an iron grille and a deep sill.
  const wz=-2.85
  const pane=new T.PlaneGeometry(1.39,1.045,32,16)
  add(move(pane,[-1.646,1.73,wz],Math.PI/2),'#b9d1c6','lit')
  for(const z of [wz-.71,wz,wz+.71])box([-1.612,1.73,z],.106,1.12,.062,wood,'wood')
  for(const y of [1.19,2.27])box([-1.60,y,wz],.14,.065,1.48,wood,'wood')
  for(let j=-4;j<=4;j++)box([-1.603,1.72,wz+j*.15],.018,1,.018,iron)
  box([-1.601,1.88,wz],.018,.021,1.38,iron)
  box([-1.568,1.139,wz],.213,.05,1.54,'#cdbd9f')
  // Wash corner, tap, drain, speckled looking glass, and soap.
  const basin=-4.31
  solid([-1.46,.435,basin],.44,.87,.58)
  box([-1.64,1.51,basin],.046,.72,.53,'#633524')
  box([-1.612,1.51,basin],.014,.674,.492,'#8baba3','metal')
  box([-1.48,.805,basin],.374,.076,.59,'#eee3c3')
  add(move(new T.LatheGeometry([[0,-.21],[.12,-.19],[.21,-.092],[.232,0],[.219,.018],[.196,.01],[.176,-.074],[.116,-.134],[0,-.152]].map(([x,y])=>new T.Vector2(x,y)),24).scale(.85,1,1.22),[-1.395,.858,basin]),'#ecead5')
  pipe([[-1.4,.68,basin],[-1.4,.41,basin],[-1.61,.41,basin],[-1.61,.011,basin]],.028,'#b7ad98','plain')
  pipe([[-1.67,1,basin],[-1.46,1,basin],[-1.43,.94,basin]],.014)
  box([-1.57,1.06,basin],.028,.026,.112,steel,'metal')
  oval([-1.56,.869,basin+.204],.047,.026,.079,'#e98466')
  // Porcelain switches with conduit and clips.
  box([1.632,1.48,-.79],.065,.24,.35,'#423023')
  for(let j=0;j<4;j++)box([1.588,1.48,-.89+j*.065],.038,.087,.05,'#f3ddad')
  rod([1.62,1.6,-.79],[1.62,2.42,-.79],.021)
  rod([1.62,2.42,-.79],[1.62,2.42,-6.77],.021)
  for(let i=0;i<10;i++)box([1.62,2.42,-.82-i*.63],.06,.045,.027,'#cbb791')
  // Tear-off calendar with a landscape and an unlettered date grid.
  box([1.648,1.62,-2.68],.024,.64,.434,'#ffeacd')
  box([1.631,1.77,-2.68],.02,.251,.406,'#d48353')
  oval([1.617,1.782,-2.748],.008,.07,.07,'#ffde7a')
  for(let j=0;j<5;j++)for(let i=0;i<7;i++)
    box([1.628,1.56-j*.052,-2.844+i*.054],.02,.022,.021,i?'#7f6756':'#cf5034')
  box([1.01,1.982,-6.842],.948,.891,.073,'#ad865c','wood')
  add(new T.PlaneGeometry(.871,.817,7,8).translate(1.01,1.982,-6.795),'#fffde8','board')
  // Tube, pendant lamp, and fan.
  box([.95,2.51,-2.47],.109,.061,1.28,iron)
  pipe([[.95,2.46,-3.07],[.95,2.46,-1.87]],.026,'#e8fff9','lit',2)
  rod([.02,2.55,-5.45],[.02,2.156,-5.45],.012)
  can([.02,2.11,-5.45],.043,.092,iron)
  turn([.02,2.05,-5.45],[[.19,0],[.19,.018],[.076,.092],[.035,.10]],'#35675b','metal')
  oval([.02,2.054,-5.45],.052,.082,.052,'#ffcc78','lit')
  can([0,2.32,-3.27],.018,.23,iron)
  rotor.can([0,-.037,0],.106,.088,'#594b38')
  rotor.rim([0,0,0],.108,.006,brass)
  const rand=random(1976)
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3
    rotor.add(new T.BoxGeometry(.135,.018,.52).rotateZ(.1).translate(0,0,.341).rotateY(a),'#847359')
    for(let j=0;j<42;j++)
      rotor.add(new T.BoxGeometry(rand(.006,.023),.004,rand(.006,.03)).translate(rand(-.06,-.012),-.014,rand(.13,.58)).rotateY(a),'#aa997f')
  }
  return colliders
}
