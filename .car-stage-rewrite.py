from pathlib import Path
p=Path('.car-stage.mjs')
s=p.read_text()
begin=s.index(' await page.evaluate(async()=>{')
end=s.index('\n for(const model',begin)
body=s[begin:end].splitlines()[5:-1]
Path('.car-stage.ts').write_text("""import * as T from 'three/webgpu';
import {car,CAR_SPECS} from '/src/world/street/car.ts';
import {autoBody,scooterParts} from '/src/world/street/vehicles.ts';
import {privateBus,goods} from '/src/world/street/fleet.ts';
import {dress} from '/src/world/traffic/index.ts';
export async function stage(){
"""+'\n'.join(body)+'\n}\n')
p.write_text(s[:begin]+" await page.evaluate(async()=>{await (await import('/.car-stage.ts')).stage()});"+s[end:])
