from pathlib import Path
p=Path('src/world/traffic/index.ts')
s=p.read_text().replace('autoBody, scooterParts','autoBody, motorcycle, motorcycleWheel, scooterParts')
s=s.replace('  const scooterTints=new Map<Vehicle,Tint>();','  const scooterTints=new Map<Vehicle,Tint>();\n  let parkedBike: Vehicle | undefined;')
s=s.replace('    scooterTints.set(park("scooter",{...p,x,z,yaw},MODELS.scooter,false),cornerTints[i]);','''    const parked=park("scooter",{...p,x,z,yaw},MODELS.scooter,false);
    if (i===scooters.length-1) parkedBike=parked;
    scooterTints.set(parked,cornerTints[i]);''')
s=s.replace('    let scooterBody:InstancedMesh|undefined, scooterDrive:ReturnType<typeof animatedBody>|undefined;','''    let scooterBody:InstancedMesh|undefined, scooterFar:InstancedMesh|undefined;
    let scooterDrive:ReturnType<typeof animatedBody>|undefined, bikeDrive:ReturnType<typeof animatedBody>|undefined;''')
s=s.replace('      meshes.push(scooterBody);','''      meshes.push(scooterBody);
      const lite=mergeGeometries([...scooterParts(true)].map(([surface,g])=>dress(surface,g,surface==="paint"?OWN:1)));
      lite.setAttribute("own",new InstancedBufferAttribute(paints,3));
      scooterFar=make(lite,coat,true);
      meshes.push(scooterFar);
      const bike:BufferGeometry[]=[];
      motorcycle((surface,g,tint)=>void bike.push(dress(surface,g,tint)),!!light,false);
      const bikeWheels=[false,true].map(front=>{
        const parts:BufferGeometry[]=[];
        motorcycleWheel((surface,g,tint)=>void parts.push(dress(surface,g,tint)),0,.309,!!light);
        return {at:[0,.309,front?.617:-.619] as Point3,radius:.309,front,geometry:mergeGeometries(parts)};
      });
      bikeDrive=animatedBody(object,coat,"Commuter motorcycle",1,mergeGeometries(bike),bikeWheels);''')
s=s.replace('shell("parked",add,add);','shell(light?"far":"parked",add,add);')
s=s.replace('scooterWheel("parked",(surface','scooterWheel(light?"far":"parked",(surface')
s=s.replace('scooterBody,scooterDrive,riderMeshes','scooterBody,scooterFar,scooterDrive,bikeDrive,riderMeshes')
s=s.replace('      scooterDrive?.begin();','      scooterDrive?.begin();\n      bikeDrive?.begin();')
s=s.replace('        if(v.borrowed) scooterDrive?.put(matrix,scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length],v);','''        const bike=v===parkedBike;
        const farScooter=light || Math.hypot(v.x-ctx.camera.position.x,v.z-ctx.camera.position.z)>27;
        if(bike) bikeDrive?.put(matrix,1,v);
        else if(v.borrowed) scooterDrive?.put(matrix,scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length],v);''')
s=s.replace('mesh===scooterBody&&v.borrowed||','(mesh===scooterBody&&(v.borrowed||bike||!!farScooter))||\n            (mesh===scooterFar&&(v.borrowed||bike||!farScooter))||')
s=s.replace('      scooterDrive?.end();','      scooterDrive?.end();\n      bikeDrive?.end();')
# Restore first fit computation without an arbitrary fallback position.
p.write_text(s)
p=Path('.car-stage.ts')
s=p.read_text().replace('{autoBody,scooterParts}', '{autoBody,scooterParts,motorcycle}').replace("  const {dress}=await import('/src/world/traffic/index.ts');\n","")
p.write_text(s)
