from pathlib import Path
p=Path('src/world/street/car.ts')
s=p.read_text()
s=s.replace('PlaneGeometry }','PlaneGeometry, Ray, Vector3 }')
s=s.replace('function lamp(add: Add, lens:', '''function fitLamp(shell: BufferGeometry[], lens: Point3[][], outward: number): Point3[][] {
  const ray = new Ray(new Vector3(),new Vector3(0,0,-outward));
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const hit = new Vector3();
  return lens.map(row => row.map(([x,y]): Point3 => {
    for (let attempt=0;attempt<12;attempt++) {
      ray.origin.set(x,y,4*outward);
      let face = -Infinity;
      for (const g of shell) {
        const p=g.getAttribute("position"), index=g.index;
        for (let i=0;i<(index?.count??p.count);i+=3) {
          a.fromBufferAttribute(p,index?.getX(i)??i);
          b.fromBufferAttribute(p,index?.getX(i+1)??i+1);
          c.fromBufferAttribute(p,index?.getX(i+2)??i+2);
          if (ray.intersectTriangle(a,b,c,false,hit)) face=Math.max(face,hit.z*outward);
        }
      }
      if (Number.isFinite(face)) return [x,y,(face+.023)*outward];
      // The outer tip follows the fall of the fender.
      x*=.98;
      y-=.009;
    }
    return [x,y,0];
  }));
}

function lamp(add: Add, lens:''')
s=s.replace('  lowerBody(add, stations, axles, far, tint, [], [back+.11,front-.06]);','''  const shell: BufferGeometry[] = [];
  lowerBody((surface,g,colour)=>{
    shell.push(g);
    add(surface,g,colour);
  }, stations, axles, far, tint, [], [back+.11,front-.06]);''')
s=s.replace('lamp(add,head,s>0,false','lamp(add,fitLamp(shell,head,1),s>0,false')
s=s.replace('lamp(add,rearLamp,s<0,true','lamp(add,fitLamp(shell,rearLamp,-1),s<0,true')
s=s.replace('y,.','y,.')
s=s.replace('    add("wallWhite", box(.109,.025,.009,[s*w*.696,.805,tail-.018]),1.31);','''    const marker = fitLamp(shell,[[[s*w*.65,.817,tail],[s*w*.76,.817,tail]],[[s*w*.65,.836,tail],[s*w*.76,.836,tail]]],-1);
    add("wallWhite",panels(marker.map(row=>row.map(([x,y,z]):Point3=>[x,y,z-.01])),s<0),1.15);''')
s=s.replace('    belt: [.882,.777,.835,-1.788], roof: [1.446,.659,.177,-1.29],','    belt: [.882,.786,.835,-1.766], roof: [1.432,.675,.225,-1.48],')
s=s.replace('.rotateZ(0),1.4);',',1.4);')
s=s.replace('  const glass = far ? glaze : (g: BufferGeometry) => glaze(g);\n  cabin(add, glass,','  cabin(add, glaze,')
s=s.replace('1 + Math.sin(y*66)**2*.65','1.35 + Math.sin(y*66)**2*.65')
p.write_text(s)
