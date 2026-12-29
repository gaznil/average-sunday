import {run} from './tools/browser.mjs';
import {mkdir} from 'node:fs/promises';
const models=process.argv.slice(2);
await mkdir('captures/cars',{recursive:true});
await run(async page=>{
 await page.goto('about:blank');
 await page.goto('http://127.0.0.1:5182/.car-stage.html');
 await page.evaluate(async()=>{await (await import('/.car-render.ts')).stage()});
 for(const model of models) for(const angle of [0,1,2]){
  await page.evaluate(([m,a])=>window.view(m,a),[model,angle]);
  await page.locator('canvas').screenshot({path:`captures/cars/.stage-${model}-${angle}.jpg`,type:'jpeg',quality:88,timeout:4000});
 }
},{online:0,time:'overcast',rain:0,quality:'high'});


