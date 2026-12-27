import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'

export async function run(test,options={}){
  const server=await createServer({server:{host:'127.0.0.1',port:5182,strictPort:true},logLevel:'error'})
  let browser
  try{
    await server.listen()
    browser=await chromium.launch({channel:'chrome',headless:false,args:['--window-size=1920,1080']})
    const page=await browser.newPage({viewport:{width:1920,height:1080}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    const check=()=>{if(errors.length)throw Error(errors.join('\n'))}
    await page.goto('http://127.0.0.1:5182/?'+new URLSearchParams(options))
    await page.waitForFunction(()=>window.__SUNDAY__?.ready||window.__SUNDAY__?.error)
    check()
    await mkdir('captures',{recursive:true})
    await test(page)
    check()
  }finally{await browser?.close();await server.close()}
}
export const read=page=>page.evaluate(()=>JSON.parse(JSON.stringify(window.__SUNDAY__)))
