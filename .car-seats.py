from pathlib import Path
p=Path('src/core/seats.ts')
s=p.read_text().replace("import {relaxArms}", "import {CAR_SPECS} from '../world/street/car'\nimport {relaxArms}")
s=s.replace('auto:[[0,.708,.063],[-.265,.703,-.885],[.267,.705,-.873]]','auto:[[0,.645,.049],[-.252,.641,-.831],[.252,.641,-.831]]')
s=s.replace('carrier:[[-.364,.945,.907],[.364,.945,.907]]','carrier:[[-.364,.869,.847],[.364,.869,.847]]')
s=s.replace('  const seat=SEATS[v.kind]?.[place]','''  const spec=v.kind==='car' && Object.values(CAR_SPECS).find(spec=>spec.size[3]===v.model?.drive.base);
  const seat:Place|undefined=spec ? carSeat(spec.hip,place) : SEATS[v.kind]?.[place];''')
s=s.replace('const at=new T.Vector3()', '''function carSeat([x,y,z]:readonly number[],place:number):Place|undefined{
  if(place<0||place>=4) return;
  return [place===0||place===3?x:-x,y-.045,z-(place>=2?.803:0)];
}

const at=new T.Vector3()''')
s=s.replace('  body.root.quaternion.copy(turn)\n  body.root.position.set(...seat).applyMatrix4(frame).sub(at.copy(body.hips).applyQuaternion(turn))','''  const recline=v.kind==='car'?-.13:v.kind==='auto'?-.052:-.07;
  body.root.quaternion.copy(turn).multiply(localLean.setFromAxisAngle(axis,recline));
  body.root.position.set(...seat).applyMatrix4(frame).sub(at.copy(body.hips).applyQuaternion(body.root.quaternion))''')
s=s.replace('const rim=new T.Vector3()', 'const localLean=new T.Quaternion(),axis=new T.Vector3(1,0,0)\nconst rim=new T.Vector3()')
s=s.replace("const drives=place===0,bar=v.kind==='auto',wide=bar?.22:.185,high=bar?.25:.31,far=bar?.375:.385","""const drives=place===0,bar=v.kind==='auto',wide=bar?.22:spec?.size?.[0] ? .161 : .167
  const high=bar?.31:spec?.size?.[0] ? .39 : v.kind==='carrier'?.267:.31
  const far=bar?.389:spec?.size?.[0] ? .425 : v.kind==='carrier'?.549:.385""".replace("spec?.size?.[0]", "spec"))
p.write_text(s)
