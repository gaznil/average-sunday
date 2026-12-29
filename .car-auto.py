from pathlib import Path
p=Path('src/world/street/vehicles.ts')
s=p.read_text().replace('lowerBody, panels, roadWheel','lowerBody, numberPlate, panels, roadWheel')
s=s.replace('  return new Map([...parts]', '''  numberPlate(add,.536,-.922,-1,'5831',lite,.205);
  return new Map([...parts]''',1)
s=s.replace('add("metalYellow", box(.244, .099, .014, [0, .427, -1.31]), [1.36, .86, .08]);','numberPlate(add,.427,-1.315,-1,"7908",far,.245,true);')
s=s.replace('add("metalYellow", box(.21, .072, .014, [0, .575, 1.055]), [1.36, .86, .08]);','numberPlate(add,.575,1.067,1,"7908",false,.21,true);')
s=s.replace('    if (name === "wallGrey") {','    if (name === "wallGrey") {',1)
p.write_text(s)
