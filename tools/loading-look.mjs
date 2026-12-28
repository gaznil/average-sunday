import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
const html=readFileSync('index.html','utf8').replace(/<script type="module".*?<\/script>/,'')
const b=await chromium.launch({channel:'chrome',headless:true})
await Promise.all([[1920,1080,'desk'],[390,844,'phone'],[844,390,'side']].map(async([width,height,n])=>{
  const p=await b.newPage({viewport:{width,height}})
  await p.route('**/*',r=>{const u=new URL(r.request().url());return u.pathname==='/'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({path:'public'+u.pathname})})
  await p.goto('http://loading.test/');await p.evaluate(()=>window.__INTRO_PROGRESS__(.46));await p.waitForTimeout(1500)
  await p.screenshot({path:`captures/entrance/${n}.png`})
}));await b.close()
