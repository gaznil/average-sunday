import * as T from 'three/webgpu'
import {bevelBox,move,random} from '../../world/street/kit'
import {type Kit,type P,steel,brass,iron,top,counter,tables} from './kit'

import {tea,foam} from './order'
export function glass(k:Kit,x:number,y:number,z:number,full=false){
  k.turn([x,y,z],[[.026,0],[.03,.01],[.037,.115],[.034,.114],[.027,.011]],steel,'glass',16)
  k.rim([x,y+.115,z],.0357,.00128,'#daffff','metal',24)
  k.rim([x,y+.005,z],.028,.0022,'#b6d7dd','metal',16)
  for(const s of [-1,1]){
    k.rod([x+s*.024,y+.011,z+.017],[x+s*.03,y+.113,z+.02],.0016,'#bbdfef','lit')
  }
  if(!full)return
  k.can([x,y+.01,z],.028,.081,tea,'plain',.034,24)
  k.can([x,y+.091,z],.034,.004,foam,'plain',.034,24)
  k.rim([x,y+.095,z],.031,.0023,'#ffe5b3','plain')
  const rand=random(923)
  for(let i=0;i<16;i++){
    const a=rand(0,Math.PI*2),r=rand(.017,.031),b=rand(.0008,.0023)
    k.can([x+r*Math.sin(a),y+.095,z+r*Math.cos(a)],b,b,i%3?tea:'#fff4d9','plain',b*.7,5)
  }
}
export function mug(k:Kit){
  k.turn([0,0,0],[[0,-.056],[.038,-.056],[.043,-.048],[.048,.052],[.046,.055],[.043,.052],[.038,-.048],[0,-.048]])
  k.rim([0,.053,0],.047,.0026)
  k.can([0,.032,0],.043,.003,tea)
  k.rim([0,.035,0],.038,.003,foam,'plain')
}

export function props(k:Kit){
  const {add,box,can,turn,pipe,oval,rim,shadow}=k,rand=random(763)
  function plate(x:number,y:number,z:number){
    turn([x,y,z],[[.001,0],[.102,.003],[.132,.021],[.133,.025],[.12,.024],[.098,.009],[0,.009]],steel,'metal',32)
    rim([x,y+.025,z],.132,.002)
    shadow(x,y,z,.4,.39)
  }
  function fritter(at:P,angle:number,vada=false){
    const g=vada?new T.TorusGeometry(.037,.016,8,16).rotateX(-Math.PI/2):
      new T.SphereGeometry(1,14,8).scale(.088,.016,.027)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const bump=.0016*Math.sin(x*283+z*739+y*712)
      p.setXYZ(i,x+bump,y+bump+1.1*x*x,z+bump+(vada?0:x*x*1.3))
    }
    g.computeVertexNormals()
    const food=g.toNonIndexed()
    add(move(food,at,angle),vada?'#a46738':rand()<.65?'#c28d4b':'#cea560')
    const c=food.attributes.color
    for(let i=0;i<c.count;i++){
      const j=g.index!.getX(i)
      const brown=(.94+.13*Math.sin(p.getX(j)*363+p.getY(j)*232))*rand(.83,1.04)
      c.setXYZ(i,c.getX(i)*brown,c.getY(i)*brown*brown,c.getZ(i)*brown)
    }
  }
  for(const [x,z] of tables){
    const j=x+.407
    turn([j,top,z+.049],[[0,0],[.071,0],[.083,.016],[.078,.198],[.069,.214],[.078,.239],[.074,.24],[.066,.218]])
    can([j,top+.207,z+.049],.069,.008,'#384143')
    pipe([[j+.068,top+.206,z+.049],[j+.132,top+.196,z+.049],[j+.14,top+.111,z+.049],[j+.074,top+.051,z+.049]],.009)
    rim([j,top+.025,z+.049],.081,.0025)
    shadow(j,top,z+.049,.323,.315)
    for(const dx of [.2,.317]){
      glass(k,x+dx,top,z-.147)
      shadow(x+dx,top,z-.147,.15,.15)
    }
    plate(x-.08,top,z+.025)
    shadow(x-.08,top+.01,z+.025,.215,.174)
    for(let i=0;i<3;i++)fritter([x-.089,top+.024+.007*i,z-.036+i*.042],.27-i*.16)
    fritter([x-.064,top+.046,z+.083],.18,true)
    for(let i=0;i<16;i++)can([x+rand(-.2,.011),top+.011,z+rand(-.065,.11)],.002,.002,'#cd7814','plain',.001,4)
    if(x!==0){
      glass(k,x-.424,top,z+.158,true)
      shadow(x-.424,top,z+.158,.144,.144)
    }
  }
  // Stove rings, dark trivet, riveted copper samovar, brass draw-off and sight tube.
  const bx=-.72,bz=-5.555
  shadow(bx,counter,bz,.71,.68)
  add(bevelBox(.514,.103,.482,[bx,.97,bz],.012),'#656864','metal')
  for(const dx of [-.158,.158]){
    can([bx+dx,counter,bz],.036,.024,iron)
    oval([bx+dx,.976,bz+.251],.033,.034,.021,'#231b16')
    box([bx+dx,.977,bz+.274],.009,.031,.007,'#e7ccc4')
    box([bx+dx,1.057,bz],.03,.075,.374,iron)
  }
  rim([bx,1.044,bz],.114,.018,'#2573a2','lit')
  turn([bx,1.077,bz],[[.11,0],[.176,.007],[.196,.046],[.199,.121],[.19,.176],[.185,.427],[.171,.474],[.128,.502],[.12,.54]],'#b8623b','metal',40)
  for(const y of [1.159,1.237,1.493,1.524])rim([bx,y,bz],y<1.2?.199:.19,.005,brass,'metal',36)
  turn([bx,1.604,bz],[[.137,0],[.139,.017],[.102,.035],[.064,.052],[.056,.057],[0,.06]],brass)
  can([bx,1.66,bz],.014,.046,iron,'plain',.031)
  for(const s of [-1,1]){
    pipe([[bx+s*.174,1.49,bz],[bx+s*.243,1.501,bz],[bx+s*.242,1.391,bz],[bx+s*.19,1.367,bz]],.013,brass)
    can([bx+s*.241,1.414,bz],.02,.066,iron)
  }
  pipe([[bx,1.27,bz+.161],[bx,1.27,bz+.287],[bx,1.209,bz+.298]],.017,brass)
  can([bx,1.271,bz+.268],.009,.063,brass,'metal')
  box([bx,1.335,bz+.268],.101,.021,.022,iron)
  can([bx-.1,1.303,bz+.172],.009,.209,'#ffeabe','metal')
  can([bx-.064,1.602,bz+.134],.013,.053,brass,'metal')
  // Strainer across a deep pot, tea tumblers on the drip tray.
  turn([-1.087,counter,-5.37],[[.07,0],[.093,.015],[.096,.144],[.102,.149],[.09,.15],[.089,.095]])
  oval([-1.087,1.049,-5.37],.072,.031,.071,'#79766e','metal')
  rim([-1.087,1.071,-5.37],.075,.005)
  pipe([[-1.153,1.072,-5.37],[-1.339,1.1,-5.475],[-1.431,1.113,-5.55]],.008)
  box([-.272,.917,-5.346],.364,.013,.242,steel,'metal')
  for(let j=0;j<2;j++)for(let i=0;i<4;i++)
    glass(k,-.405+i*.089,.924,-5.39+j*.099,i===0&&j===1)
  // Teak drawer and biscuit case.
  box([1.073,1.001,-5.526],1.094,.18,.512,'#986947','wood')
  box([1.073,1,-5.264],.94,.124,.027,'#cb925b','wood')
  pipe([[.993,1,-5.25],[1,1,-5.209],[1.145,1,-5.209],[1.153,1,-5.25]],.008,brass)
  for(const x of [.556,1.59])for(const z of [-5.76,-5.296])box([x,1.358,z],.021,.574,.021,brass,'metal')
  box([1.074,1.367,-5.288],1.01,.544,.004,steel,'glass')
  for(const x of [.558,1.589])box([x,1.367,-5.53],.004,.544,.44,steel,'glass')
  for(let j=0;j<3;j++){
    const y=1.108+j*.179
    box([1.073,y,-5.525],1.071,.017,.49,steel,'metal')
    for(let i=0;i<5;i++){
      const x=.672+i*.197
      if(!j){
        for(let l=0;l<3;l++){
          can([x,y+.009+l*.019,-5.481],.091,.019,l===2?'#ecc27b':'#d79345','plain',.089,15)
          rim([x,y+.028+l*.019,-5.481],.074,.003,'#a96936','plain',14)
        }
      }else for(let l=0;l<3;l++)
        fritter([x+rand(-.022,.022),y+.025+.002*l,-5.608+l*.096],rand(-.48,.48),j===1)
    }
  }
  box([1.074,1.644,-5.527],1.105,.036,.518,steel,'metal')
  box([1.074,1.614,-5.307],1.018,.012,.02,'#ffcf7d','lit')
  // Biscuit jars with coloured lids, tea tins and a changing fill line.
  const lids=['#b83420','#d4ac4d','#27776e','#a03d22']
  for(const y of [1.371,1.884]){
    box([-.838,y,-6.716],1.515,.05,.31,'#b78e68','wood')
    for(let i=0;i<7;i++){
      const x=-1.48+i*.211,z=-6.697+rand(-.035,.032),h=rand(.225,.318)
      const lid=lids[(i+(y>1.5?2:0))%4]
      if(i===3||i===6){
        can([x,y+.026,z],.085,h,lid)
        can([x,y+.065,z],.086,h*.52,'#dcc897')
      }else{
        can([x,y+.026,z],.083,h,steel,'glass')
        const count=Math.floor(rand(3,8))
        shadow(x,y+.025,z,.225,.215)
        for(let j=0;j<count;j++)can([x,y+.033+j*.025,z],.068,.02,i%2?'#c68d47':'#e4b568','plain',.073,8)
        rim([x,y+.037,z],.081,.003,steel,'metal',12)
        box([x-.043,y+h*.57,z+.072],.006,h*.72,.002,'#e4f6ed')
      }
      can([x,y+.018+h,z],.084,.039,lid)
      rim([x,y+.016+h,z],.083,.003,brass,'metal',12)
    }
  }
}

// A single soft, translucent plume. The individual eddies fade as they rise.
export function steam(){
  const layers=32,g=new T.PlaneGeometry(.18,.39,8,layers)
  const p=g.attributes.position,rgba=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++){
    const t=1-Math.floor(i/9)/layers,u=i%9/4-1
    rgba.set([1,.94,.84,.31*(1-t)*Math.sin(Math.PI*t)**.45*(1-u*u)**3],i*4)
  }
  g.setAttribute('color',new T.BufferAttribute(rgba,4))
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}))
  mesh.position.set(-.784,1.848,-5.421)
  const update=(time:number)=>{
    for(let j=0;j<=layers;j++){
      const t=1-j/layers,bend=Math.sin(t*9-time*3)*.032*t+.046*t*t
      for(let i=0;i<9;i++)p.setX(j*9+i,bend+(i-4)*(.006+.029*t))
    }
    p.needsUpdate=true
  }
  return {mesh,update}
}
