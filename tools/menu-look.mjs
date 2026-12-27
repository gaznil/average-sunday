// node tools/menu-look.mjs   Close pictures of clothes, scarf and helmet on the start screen, for judging: captures/wear-0.png and on.
import {run} from './browser.mjs'
await run(async page=>{
  const click=async(...names)=>{for(const n of names){await page.locator(n.startsWith('#')?n:n.includes('-')?`[data-opt="${n}"]`:`[data-cat="${n}"]`).first().click();await page.waitForTimeout(120)}}
  await page.waitForFunction(()=>window.__SUNDAY__.features.menu.introDone,null,{timeout:9000});await page.waitForTimeout(700)
  const looks=[['body','body-0','hair','cap-0','top','top-1'],['body','body-5','hair','hair-2'],['body','body-0','top','top-0','bottom','bottom-2'],['helmet','helmet-1']]
  for(const [i,look] of looks.entries()){await click(...look);await page.waitForTimeout(900);await page.screenshot({path:`captures/wear-${i}.png`})}
},{off:'',scale:'0.8333',time:'evening',rain:'1'})
