import * as T from 'three/webgpu'
import {fitted} from '../../core/device'
import {random} from '../../world/street/kit'

const tiles={
  sign:[0,0,1024,136],sale:[0,136,384,80],paper:[384,136,148,114],screen:[532,136,160,114],
  plain:[700,140,100,80],wood:[0,256,512,256],stone:[512,256,512,256],
  floor:[0,512,512,512],silk:[512,512,512,256],fold:[512,768,512,96],label:[512,864,256,160],
}
export type Tile=keyof typeof tiles
export function atlas(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const g=canvas.getContext('2d')!,rand=random(532877799)
  function fill(c:string,x:number,y:number,w:number,h:number){
    g.fillStyle=c;g.fillRect(x,y,w,h)
  }
  function text(s:string,x:number,y:number,w:number,h:number,c:string){
    g.fillStyle=c;g.font='bold '+h+'px Arial';g.textAlign='center';g.fillText(s,x,y,w)
  }
  fill('#fff',0,0,1024,1024)
  fill('#514f4d',0,0,1024,136)
  text('ഖാദി ഗ്രാമ സൗഭാഗ്യ',512,66,930,64,'#fff2ce')
  text('ഖാദി ഗ്രാമ സൗഭാഗ്യ',512,64,930,64,'#d91625')
  text('K H A D I   G R A M A   S O U B H A G Y A',512,118,956,43,'white')
  fill('#ffce23',0,136,384,80)
  text('KHADI   SALE',192,193,350,45,'#b22226')
  fill('#734924',389,141,138,104)
  fill('#ffeed2',392,144,132,98)
  text('Certificate',458,170,114,19,'#572417')
  for(let i=0;i<6;i++)fill('#816550',406,180+6*i,i%2?101:88,2)
  text('✹',491,236,30,24,'#a9311a')
  for(let i=0;i<4;i++){
    const x=535+i%2*78,y=139+(i>>1)*55
    fill('#39474b',x,y,76,53)
    for(let j=0;j<8;j++)fill('#8ba7a8',x+rand(2,61),y+rand(2,37),12,11)
    text('CAM '+(i+1),x+20,y+12,34,9,'white')
  }
  for(let i=0;i<512;i++){
    fill('rgba(105,46,10,'+rand(.03,.29)+')',i,256,1,256)
    fill('rgba(72,28,65,'+rand(0,.14)+')',512+i,512,1,352)
  }
  for(let i=0;i<23000;i++){
    const k=rand(1,4)
    fill(i%3?'#29252280':'#ffffffac',rand(512,1020),rand(256,508),k,k*.8)
    fill('#88411113',rand(0,493),rand(256,511),rand(3,19),1)
  }
  fill('#dcd6cb',0,512,512,512)
  for(let i=0;i<512;i+=64){
    fill('#afa797',i,512,1,512);fill('#afa797',0,512+i,512,1)
  }
  for(const y of [521,724,778,843]){
    fill('#ffffff',512,y,512,5)
    fill('#5a284879',512,y+6,512,2)
    for(let x=520;x<1020;x+=16)text('◆',x,y+19,14,14,'#ffefba')
  }
  for(let x=526;x<1018;x+=32)for(let y=561;y<720;y+=32){
    text('✦',x+y%64/3,y,12,13,'#fff3acbd')
  }
  fill('#f9fdff',512,864,256,160)
  fill('#683681',512,909,256,81)
  text('KHADI',640,966,207,54,'white')
  const map=new T.CanvasTexture(fitted(canvas))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,vertexColors:true,fog:false})
}

export function finish(g:T.BufferGeometry,colour:string,tile:Tile){
  const [u,v,w,h]=tiles[tile],c=new T.Color(colour)
  const {uv,position:p,normal:n}=g.attributes,rgb=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    uv.setXY(i,(u+3+(w-6)*uv.getX(i))/1024,1-(v+3+(h-6)*(1-uv.getY(i)))/1024)
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const edge=Math.min(4-Math.abs(x),12+z)
    const light=.9+.19*n.getY(i)+.1*n.getZ(i)-.12*n.getX(i)+.29*Math.exp(Math.min(0,z*.6))
    const ao=tile==='floor'?1-.49*Math.exp(-Math.max(edge,0)*3)-.28*Math.exp(-((z+9.8)**2)*2):
      1-.32*Math.exp(-Math.max(0,y)*5)
    const shade=y<.03&&tile==='floor'?1-.52*Math.exp(-((Math.abs(x)-2.83)**2)*1.8-((z+4.4)**4)*.04):1
    const k=light*ao*shade
    rgb.set([k*c.r,k*c.g,k*c.b],i*3)
  }
  return g.setAttribute('color',new T.BufferAttribute(rgb,3))
}
