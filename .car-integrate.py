from pathlib import Path
p=Path('src/world/traffic/index.ts')
s=p.read_text()
s=s.replace('MeshStandardNodeMaterial, PlaneGeometry','MeshStandardNodeMaterial, MeshPhysicalNodeMaterial, PlaneGeometry')
s=s.replace('mix, normalView,','mix, normalView, normalWorld,')
s=s.replace('import { car }','import { light } from "../../core/device.ts";\nimport { car, CAR_SPECS }')
s=s.replace('import type { Add, Glaze }','import type { Add, CarShape, Glaze }')
s=s.replace('const SEDAN_LAMPS: Lamps = {\n  front: [[-.62,.706,2.026],[.62,.706,2.026]], rear: [[-.684,.857,-2.022],[.684,.857,-2.022]], reach: 9,\n};','')
s=s.replace('type Shape = "auto" | "bus" | "hatch" | "sedan" | "carrier";','export type Shape = "auto" | "bus" | "carrier" | CarShape;')
a=s.index('const SHAPES:')
b=s.index('const HOLD:',a)
s=s[:a]+'''const CAR_SHAPES = Object.keys(CAR_SPECS) as CarShape[];
const SHAPES: Shape[] = ["auto","bus","carrier",...CAR_SHAPES];
const isCar = (shape: Shape): shape is CarShape => Object.hasOwn(CAR_SPECS,shape);
/** Close enough to see the glass and exterior detail. */
const RANGE = {auto:36,bus:48,carrier:32,car:34};
/** Faces and fingers of the people inside are smaller than a pixel beyond this. */
const FACES = 18;

export const MODELS: Record<Shape | "scooter",VehicleModel> = {
  auto: {height:1.7,door:.15,eye:[0,1.30,.15],drive:{half:{x:.65,y:.52,z:1.315},base:2,rear:.916,top:11,gas:3.6,brake:6,reverse:2,lock:.53,grip:4,slide:.42}},
  bus: {height:3.1,door:3.55,eye:[-.74,2.34,4.12],drive:{half:{x:1.25,y:.56,z:5.25},base:6.3,rear:3.1,top:12,gas:2.6,brake:5,reverse:1.7,lock:.49,grip:3,slide:.16}},
  carrier: {height:1.845,door:.95,eye:[-.364,1.53,.73],drive:{half:{x:.75,y:.52,z:1.92},base:2.1,rear:.965,top:12,gas:3.2,brake:6.6,reverse:2.3,lock:.51,grip:3.8,slide:.4}},
  scooter: {height:1.16,door:-.18,eye:[0,1.52,-.27],drive:{half:{x:.36,y:.45,z:.94},base:AXLE.front-AXLE.rear,rear:-AXLE.rear,top:19.5,gas:5.2,brake:8.5,reverse:2.9,lock:.62,grip:5.8,slide:.38}},
  ...Object.fromEntries(CAR_SHAPES.map(shape=>{
    const {size:[length,width,height,base],hip,rear}=CAR_SPECS[shape];
    return [shape,{height,door:hip[2]+.15,eye:[hip[0],hip[1]+.57,hip[2]-.1],
      drive:{half:{x:width/2,y:.52,z:length/2},base,rear,top:15,gas:4.5,brake:8,reverse:2.7,lock:.51,grip:5.4,slide:.72}}];
  })) as Record<CarShape,VehicleModel>,
};

const modelShapes = new Map<VehicleModel,CarShape>(CAR_SHAPES.map(shape=>[MODELS[shape],shape]));
export const carShape = (model?: VehicleModel) => model && modelShapes.get(model);

'''+s[b:]
s=s.replace('at:[-.364,shape === "carrier" ? 1.047 : .724,shape === "carrier" ? .907 : .065],','at:shape === "carrier" ? [-.364,.91,.907] : CAR_SPECS[shape].hip,')
a=s.index('  const radii=');b=s.index('  return [false,true]',a)
s=s[:a]+'''  const [radius,track,width] = isCar(shape)
    ? [CAR_SPECS[shape].radius,CAR_SPECS[shape].track,CAR_SPECS[shape].tyre]
    : {auto:[.231,.574,.12],bus:[.488,1.061,.37],carrier:[.273,.635,.174]}[shape];
'''+s[b:]
s=s.replace('Math.min(widths[shape],half.x)','Math.min(width,half.x)')
s=s.replace('function vehicleGeometry(', 'export function vehicleGeometry(')
s=s.replace('car(add,shape === "sedan",OWN,far,glaze);','car(add,shape,OWN,far,glaze);')
s=s.replace('  const cabinCoat=coat.clone();\n  cabinCoat.side=DoubleSide;','''  const cabinCoat = new MeshPhysicalNodeMaterial({side:DoubleSide});
  const shared = coat as MeshStandardNodeMaterial;
  cabinCoat.colorNode=shared.colorNode;
  cabinCoat.roughnessNode=shared.roughnessNode;
  cabinCoat.metalnessNode=shared.metalnessNode;
  cabinCoat.clearcoatNode=(uv() as Node).y.mul(.42);
  cabinCoat.clearcoatRoughness=.25;''')
s=s.replace('const near = vehicleGeometry(shape,false), far = vehicleGeometry(shape,true);','const near = vehicleGeometry(shape,false), far = vehicleGeometry(shape,true);')
s=s.replace('const threshold=RANGE[shape]+','const threshold=RANGE[isCar(shape)?"car":shape]+')
s=s.replace('sphere.radius=shape==="bus"?5.58:2.38;','sphere.radius=shape==="bus"?5.58:shape==="mpv"?2.65:2.42;')
s=s.replace('entry.close=detail && distSq<threshold*threshold && inView;','entry.close=detail && inView && (entry.vehicle.borrowed || !light && distSq<threshold*threshold);')
s=s.replace('if(detail) {','if(detail) {',1)
s=s.replace('if(inView && distSq < 95*95){','if(inView && distSq < 42*42 && (shape==="auto" || shape==="bus")){')
s=s.replace('  material.opacityNode = pow(float(1).sub(normalView.dot(positionViewDirection).abs()),2).mul(.38).add(.125);','''  const grazing = pow(float(1).sub(normalView.dot(positionViewDirection).abs()),2);
  const sky = smoothstep(-.18,.52,(normalWorld as Node).y);
  material.colorNode=vec4(mix(vec3(.12,.19,.21),vec3(.48,.67,.83),sky.mul(.68).add(grazing.mul(.28))),1);
  material.opacityNode=grazing.mul(.43).add(.22);''')
s=s.replace('shape==="hatch"||shape==="sedan"?"car":shape','isCar(shape)?"car":shape')
s=s.replace('i===0?"sedan":"hatch",p,p.colour==="silver"?SILVER:WHITE','i===0?"classic":"hatch",p,i===0?[1.19,1.02,.71]:SILVER')
s=s.replace('const shape: Shape = name === "car" ? i%2 ? "sedan" : "hatch" : name;','const shape: Shape = name === "car" ? CAR_SHAPES[i] : name;')
s=s.replace('shape,tint:i%3===1?SILVER:WHITE,','shape,tint:isCar(shape)?CAR_COLOURS[shape]:WHITE,')
s=s.replace('const WHITE: Tint = 1.18;','''const WHITE: Tint = 1.18;
const CAR_COLOURS: Record<CarShape,Tint> = {
  hatch:[.69,.026,.037],sedan:[.26,.32,.39],van:WHITE,mpv:[.38,.25,.17],classic:[1.19,1.02,.71],
};''')
s=s.replace('const lamps=make(lights(LAMPS[name]),shine);\n    const sedanLamps=name==="car"?make(lights(SEDAN_LAMPS),shine):null;\n    meshes.push(patch,lamps);\n    if(sedanLamps) meshes.push(sedanLamps);\n    return {list,meshes,patch,lamps,sedanLamps,street,scooterBody,scooterDrive,riderMeshes};','''const lamps = name === "car"
      ? CAR_SHAPES.filter(shape=>street?.some(entry=>entry.shape===shape)).map(shape=>{
          const spec=CAR_SPECS[shape], nose=spec.size[0]/2;
          const [headY,headX,tailY]=spec.lamps;
          return {shape,mesh:make(lights({
            front:[[-headX,headY,nose+.032],[headX,headY,nose+.032]],
            rear:[[-spec.size[1]*.36,tailY,-nose-.027],[spec.size[1]*.36,tailY,-nose-.027]],reach:9,
          }),shine)};
        })
      : [{shape:name,mesh:make(lights(LAMPS[name]),shine)}];
    meshes.push(patch,...lamps.map(lamp=>lamp.mesh));
    return {list,meshes,patch,lamps,street,scooterBody,scooterDrive,riderMeshes};''')
s=s.replace('{list,meshes,lamps,sedanLamps,street,','{list,meshes,lamps,street,')
s=s.replace('const wrongCar=sedanLamps && (mesh===lamps && i%2===1 || mesh===sedanLamps && i%2===0);\n          const isLamp=mesh===lamps||mesh===sedanLamps;','const isLamp=lamps.find(lamp=>lamp.mesh===mesh);\n          const wrongCar=isLamp && v.kind==="car" && street?.[i].shape!==isLamp.shape;')
s=s.replace('reverse:2.9','reverse:2.8')
p.write_text(s)
p=Path('src/world/street/car.ts')
s=p.read_text().replace('(face+.023)','(face+.048)').replace('return [x,y,0];','return [x,y,shell[0].getAttribute("position").getZ(0)*outward*-1];')
s=s.replace('rear ? -1 : 1;\n  const surface = panels(lens, reverse);','rear ? -1 : 1;\n  const surface = panels(lens, reverse);')
s=s.replace('if (glaze) glaze(surface.clone().translate(0,0,outward*.004));','if (glaze) glaze(surface.clone().translate(0,0,outward*.003));')
p.write_text(s)
