import * as T from 'three/webgpu';
import {car,CAR_SPECS} from '/src/world/street/car.ts';
import {autoBody,scooterParts} from '/src/world/street/vehicles.ts';
import {privateBus,goods} from '/src/world/street/fleet.ts';
import {dress} from '/src/world/traffic/index.ts';
export async function stage(){
  const {dress}=await import('/src/world/traffic/index.ts');
  const renderer=new T.WebGPURenderer({antialias:true});
  await renderer.init();
  renderer.setSize(480,284);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  document.body.append(renderer.domElement);
  const scene=new T.Scene(), model=new T.Group();
  scene.add(model);
  scene.background=new T.Color('#9aafbc');
  scene.add(new T.HemisphereLight('#e6f2ff','#655c52',2.25));
  const sun=new T.DirectionalLight('#fff0e3',2.35);sun.position.set(-3,6,4);scene.add(sun);
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:'#7d807e'}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
  const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:'#494a47'}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-.008;scene.add(shadow);
  const camera=new T.PerspectiveCamera(29,480/284,.1,150);
  window.view=(shape,angle)=>{
   for(const child of [...model.children]){model.remove(child);child.geometry.dispose();child.material.dispose()}
   const tint=shape==='hatch'?[.73,.028,.035]:shape==='mpv'?[.46,.48,.50]:shape==='classic'?[1.17,1.03,.72]:[.92,.94,.97];
   const add=(name,g,t=tint)=>{
    const geom=dress(name,g,t),m=new T.MeshPhysicalMaterial({vertexColors:true,roughness:name==='paint'?.31:.58,clearcoat:name==='paint'?.48:0,side:T.DoubleSide});
    model.add(new T.Mesh(geom,m));
   };
   const glaze=g=>{g.clearGroups();model.add(new T.Mesh(g,new T.MeshBasicMaterial({color:'#607a8a',opacity:.38,transparent:true,depthWrite:false,side:T.DoubleSide})))};
   if(shape==='auto')autoBody(add,false,glaze);
   else if(shape==='scooter')for(const [name,g] of scooterParts())add(name,g,1);
   else if(shape==='bike')motorcycle(add);
   else if(shape==='bus')privateBus(add,false,glaze);
   else if(shape==='carrier')goods(add,false,glaze);
   else car(add,shape,tint,false,glaze);
   const size=CAR_SPECS[shape]?.size??(shape==='bus'?[10.5,2.5,3.1]:shape==='auto'?[2.63,1.3,1.7]:shape==='carrier'?[3.83,1.5,1.845]:[2,.67,1.14]);
   const yaw=[.76,Math.PI/2,2.40][angle];
   const d=Math.max(size[0]*1.52,size[2]*2.85);
   shadow.scale.set(size[1]*.47,size[0]*.46,1);
   camera.position.set(Math.sin(yaw)*d,size[2]*(angle===1?.59:1.34),Math.cos(yaw)*d);
   camera.lookAt(0,size[2]*.48,0);renderer.render(scene,camera);
  };
}
