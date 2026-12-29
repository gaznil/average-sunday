from pathlib import Path
p=Path('src/world/traffic/index.ts')
s=p.read_text()
s=s.replace('let scooterBody:InstancedMesh|undefined, scooterFar:InstancedMesh|undefined;','let scooterBody:ReturnType<typeof colourBatch>|undefined, scooterFar:ReturnType<typeof colourBatch>|undefined;')
a=s.index('      const body = mergeGeometries(parts), paints')
b=s.index('      const bike:BufferGeometry[]',a)
s=s[:a]+'''      scooterBody=colourBatch(object,mergeGeometries(parts),coat,list.length,"Scooter near",true);
      const lite=mergeGeometries([...scooterParts(true,true)].map(([surface,g])=>dress(surface,g,surface==="paint"?OWN:1)));
      scooterFar=colourBatch(object,lite,coat,list.length,"Scooter far",true);
'''+s[b:]
s=s.replace('      helmets.setAttribute("own",new InstancedBufferAttribute(paints,3));','''      const paints = new Float32Array(list.length*3);
      for(const [i,v] of list.entries()){
        const tint=scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length];
        paints.set(typeof tint==="number"?[tint,tint,tint]:tint,i*3);
      }
      helmets.setAttribute("own",new InstancedBufferAttribute(paints,3));''')
s=s.replace('      scooterDrive?.begin();','      scooterBody?.begin();\n      scooterFar?.begin();\n      scooterDrive?.begin();')
s=s.replace('        if(bike) bikeDrive?.put(matrix,1,v);\n        else if(v.borrowed) scooterDrive?.put(matrix,scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length],v);','''        if (scooterBody && scooterFar) {
          const tint=scooterTints.get(v)??SCOOTER_COLOURS[i%SCOOTER_COLOURS.length];
          if(bike) bikeDrive?.put(matrix,1,v);
          else if(v.borrowed) scooterDrive?.put(matrix,tint,v);
          else (farScooter?scooterFar:scooterBody).put(matrix,tint);
        }''')
s=s.replace('(mesh===scooterBody&&(v.borrowed||bike||!!farScooter))||\n            (mesh===scooterFar&&(v.borrowed||bike||!farScooter))||','')
s=s.replace('      scooterDrive?.end();','      scooterBody?.end();\n      scooterFar?.end();\n      scooterDrive?.end();')
p.write_text(s)
