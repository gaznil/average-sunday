import * as T from 'three/webgpu'
import {fitted} from '../../core/device'
import {random} from '../../world/street/kit'

// One repeat of the wall, the floor and a slab of polished granite.
export function paint(){
  const c=document.createElement('canvas')
  c.width=1024;c.height=512
  const g=c.getContext('2d')!,rand=random(88426)
  const pixels=g.createImageData(1024,512)
  const boards=Array.from({length:32},()=>rand(-9,9))
  for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
    const grit=rand(-1,1),i=4*(y*1024+x)
    let rgb:number[],tone:number
    if(x<512&&y<256){
      const grain=x+.9*Math.sin(y*.041+x*.2)+.5*Math.sin(y*.084)
      rgb=[74,46,34]
      tone=boards[x>>4]+grit*5+Math.sin(grain*4)*4+Math.sin(grain)*3
      if(x%16===0)tone-=27
      if(x%16===1)tone+=18
    }else if(x>=512&&y<256){
      rgb=[90,74,69]
      tone=grit*14+rand(-7,7)+(rand()<.065?rand(-43,78):0)
    }else{
      const floor=x>=512
      const vein=Math.sin(.031*x+.019*y+Math.sin(x*.04-y*.03)+.18*Math.sin(.16*x+.13*y)+.05*grit)
      rgb=floor?[177,158,138]:[196,165,138]
      tone=grit*5+vein*8+Math.pow(Math.abs(vein),80)*17
      const joint=Math.min(x%64,y%64)
      if(joint<2)tone-=joint?13:52
      if(joint===2)tone+=9
    }
    for(let j=0;j<3;j++)pixels.data[i+j]=rgb[j]+tone
    pixels.data[i+3]=255
  }
  g.putImageData(pixels,0,0)
  for(let i=0;i<1200;i++){
    g.fillStyle=i%3?'#251b1944':'#ffddbb55'
    g.fillRect(rand(512,1021),rand(1,253),rand(1,4),rand(1,3))
  }
  g.fillStyle='#ffffff'
  g.fillRect(0,0,16,16)
  const map=new T.CanvasTexture(fitted(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,vertexColors:true})
}

export function finish(g:T.BufferGeometry,tile:'wood'|'marble'|'stone'|'floor'){
  const {uv,position:p,normal:n}=g.attributes
  const right=tile==='stone'||tile==='floor',bottom=tile==='marble'||tile==='floor'
  const colours=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    uv.setXY(i,(+right+.006+.988*uv.getX(i))/2,(1-Number(bottom)+.012+.976*uv.getY(i))/2)
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const day=1.6*Math.exp(-.18*x*x+.61*z)
    const lamp=.48*Math.exp(-.4*(y-2.65)**2)*(.64+.36*Math.cos((z+2)*1.65))
    const edge=Math.max(0,Math.min(x+1.5,4.7-x,-z,z+9.9))
    const ao=tile==='floor'?1-.56*Math.exp(-edge*4):1-.45*Math.exp(-y*6)-.38*Math.exp((y-3.15)*6)
    const k=ao*(.83+.15*n.getY(i)-.12*n.getX(i)+.08*n.getZ(i))*(.75+lamp+day)
    colours.set([k*1.1,k,k*(.91+.11*day)],3*i)
  }
  return g.setAttribute('color',new T.BufferAttribute(colours,3))
}

// Send the timber and plain pieces through the same atlas as the walls.
export function furniture(g:T.BufferGeometry){
  const {uv,position:p,normal:n,color:c}=g.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const timber=c.getX(i)>c.getY(i)*2.4&&c.getX(i)<.34
    const side=Math.abs(n.getX(i))>.5
    const day=.45*Math.exp(z*.42-.2*x*x)
    const edge=1-.44*Math.exp(-y*5)
    const shade=edge*(.78-.22*n.getX(i)+.15*n.getZ(i)+day)*(z< -9?.76+.2*Math.sin((y-.74)*13.2):1)
    if(timber){
      const horizontal=Math.abs(n.getY(i))>.5
      uv.setXY(i,horizontal?.27+.024*z:.21+.065*(side?z*.28:x),horizontal?.72+.036*x:.59+.1*y)
    }else uv.setXY(i,8/1024,1-8/512)
    c.setXYZ(i,c.getX(i)*shade*(timber?8:1),c.getY(i)*shade*(timber?16:1),c.getZ(i)*shade*(timber?26:1))
  }
  return g
}
