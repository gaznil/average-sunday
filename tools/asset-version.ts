import {createHash} from 'node:crypto'
import {copyFileSync,cpSync,existsSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'
import type {Plugin} from 'vite'

// Keep dynamic file names (outfits, recordings, weather). A change to any public
// file changes the release directory and the Vite chunks referring to it.
export function assetVersion(publicDir:string):Plugin {
  const assets=resolve(publicDir,'assets')
  const local=resolve('public/assets/phone')
  const overlay=local!==join(assets,'phone')&&existsSync(local)
  let out='',version=''
  // The name may end the string: textures.ts puts the slash behind it later.
  const old=/\/assets\/(?=(?:fonts|menu|music|people|phone|sky|sound|tex|voice)(?:\/|["'`]))/g
  const rewrite=(code:string)=>code.replace(old,'/assets/'+version+'/')
  return {
    name:'asset-version',
    configResolved(config){
      out=resolve(config.root,config.build.outDir)
      if(config.command!=='build')return
      const hash=createHash('sha256')
      for(const dir of [assets,...(overlay?[local]:[])]){
        for(const entry of readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>join(e.parentPath,e.name)).sort()){
          hash.update(relative(dir,entry).replaceAll('\\','/')).update(createHash('sha256').update(readFileSync(entry)).digest())
        }
      }
      version=hash.digest('hex').slice(0,16)
    },
    configureServer(server){
      if(overlay)server.middlewares.use((req,_res,next)=>{
        if(req.url?.startsWith('/assets/phone/'))req.url='/public'+req.url
        next()
      })
    },
    transform(code,id){
      if(version&&id.endsWith('.ts')&&code.includes('/assets/'))return rewrite(code)
    },
    transformIndexHtml:{order:'post',handler(html){return version?rewrite(html):html}},
    // After onlyClearedSongs has filtered the build copy.
    closeBundle:{order:'post',sequential:true,handler(){
      const root=join(out,'assets')
      if(!version||!existsSync(root)||root===assets||root===resolve('public/assets'))return
      if(overlay)cpSync(local,join(root,'phone'),{recursive:true})
      const target=join(root,version)
      mkdirSync(target,{recursive:true})
      for(const dir of ['fonts','menu','music','people','phone','sky','sound','tex','voice']){
        if(existsSync(join(root,dir)))renameSync(join(root,dir),join(target,dir))
      }
      copyFileSync('public/_headers',join(out,'_headers'))
      // Styles inside a page come back only after transformIndexHtml.
      for(const page of readdirSync(out).filter(f=>f.endsWith('.html')).map(f=>join(out,f))) writeFileSync(page,rewrite(readFileSync(page,'utf8')))
      // An address that was missed stops the built game at its first picture, and no check on the development server sees it.
      for(const file of [...readdirSync(out).filter(f=>f.endsWith('.html')).map(f=>join(out,f)),...readdirSync(root).filter(f=>f.endsWith('.js')||f.endsWith('.css')).map(f=>join(root,f))]){
        const found=readFileSync(file,'utf8').match(new RegExp(old.source+'.{0,40}'))
        if(found)throw Error(`${file} still asks for ${found[0]}`)
      }
    }},
  }
}
