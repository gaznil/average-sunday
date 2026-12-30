import { fitted } from '../../core/device.ts'
import {MENU_ITEMS} from './order'
import * as T from 'three/webgpu'
import {random} from '../../world/street/kit'

// One 1024 x 512 RGBA canvas, 2.80 MB including the mip chain.
export const textureBytes = 2796204
export function surfaces(){
  const canvas=document.createElement('canvas')
  canvas.width=1024; canvas.height=512
  const g=canvas.getContext('2d')!, rand=random(71029)
  const grain=Float32Array.from({length:65536},()=>rand(-1,1))
  const at=(x:number,y:number)=>grain[(x&255)+((y&255)<<8)]
  function noise(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v
  }
  const im=g.createImageData(1024,512), data=im.data
  for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
    const i=4*(x+y*1024), grit=rand(-1,1)
    const n=noise(x/48,y/45)*.52+noise(x/16,y/17)*.26+noise(x/5,y/6)*.15+noise(x/2,y/2)*.09
    let r,g,b
    if(x>=704){
      const s=noise(x/81,y/2+n*4)*18+noise(x/20,y)*9+n*24+grit*5
      r=111+s;g=82+s*.8;b=67+s*.6
    }else if(y>=256){
      // Iron oxide polish rubbed away under the benches. Long pale smears at the wet threshold.
      const wet=Math.max(0,1-x/153+n*.57)
      const s=grit*7+n*27+wet*(noise(x/32,y/4)*31+22)+noise(x/11,y/1.4)*3
      r=122+s;g=70+s+wet*26;b=61+s+wet*31
      if(x%173<1||Math.abs(y-384)<1){r*=.8;g*=.8;b*=.8}
    }else{
      const drips=noise(x/4,y/37)*.08, oil=y>131
      const damp=Math.max(0,n+drips+grit*.045+.47*Math.exp(-Math.min(y,256-y)/39)-.115)
      const flake=damp+.23*noise(x/2,y/2)+.09*grit
      const s=grit*7+n*15-damp*112
      if(flake>.45){
        const lime=flake<.50?204:139+grit*24-44*damp
        r=lime;g=lime*.92;b=lime*.81
      }else if(oil){r=60+s*.6;g=120+s;b=122+s}
      else{r=214+s;g=209+s;b=191+s}
      if(Math.abs(y-134)<1){r*=.53;g*=.54;b*=.56}
    }
    data[i]=r;data[i+1]=g;data[i+2]=b;data[i+3]=255
  }
  g.putImageData(im,0,0)
  // Nicks and chair scrapes follow the height of the furniture.
  for(let i=0;i<370;i++){
    const x=rand(0,680),y=rand(172,218)
    g.fillStyle=rand()<.5?'#25170455':'#e5d6a355'
    g.fillRect(x,y,rand(1,15),rand(.3,1.4))
  }
  for(let i=0;i<50;i++){
    const x=rand(0,695)
    g.fillStyle='#48311c25'; g.fillRect(x,rand(0,16),rand(.3,1.5),rand(2,54))
  }
  // Chalk dust, a slightly different slant and baseline for each menu line.
  g.fillStyle='#182e28';g.fillRect(704,0,320,346)
  MENU_ITEMS.forEach(({ml:item,price},i)=>{
    g.save()
    g.translate(723,44+54*i+rand(-2,2));g.transform(1,rand(-.018,.018),rand(-.14,.03),1,0,0)
    g.fillStyle=i%3===0?'#ffdb80':'#fff6dc';g.font='29px "Nirmala UI",sans-serif'
    g.fillText(item,0,0,201)
    g.font='italic 31px "Comic Sans MS",cursive';g.textAlign='right'
    g.fillText(String(price),278,0)
    g.fillStyle='#e6deb947';g.fillRect(0,10,277,.9)
    g.restore()
  })
  for(let i=0;i<11500;i++){
    g.fillStyle=rand()<.5?'#faf0cf14':'#111f2144'
    g.fillRect(rand(704,1023),rand(0,344),rand(1,3),1)
  }
  const map=new T.CanvasTexture(fitted(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

export type Finish='wall'|'floor'|'wood'|'board'
const tiles={wall:[3,3,697,249],floor:[3,259,697,249],wood:[709,351,310,156],board:[707,3,314,339]}
export function mapTile(g:T.BufferGeometry,finish:Finish){
  const [x,y,w,h]=tiles[finish],uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+w*uv.getX(i))/1024,1-(y+h*(1-uv.getY(i)))/512)
}
