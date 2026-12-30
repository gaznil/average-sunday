// node tools/phone-build.mjs builds the phone assets and separates the player's clips.
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
const globalRoot=execFileSync('npm root -g',{shell:true,encoding:'utf8'}).trim()
const lib=createRequire(join(globalRoot,'@gltf-transform/cli/package.json'))
const {NodeIO,Logger}=lib('@gltf-transform/core')
const {ALL_EXTENSIONS,EXTMeshoptCompression}=lib('@gltf-transform/extensions')
const {prune}=lib('@gltf-transform/functions')
const {MeshoptDecoder,MeshoptEncoder}=lib('meshoptimizer')

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder
})

execFileSync('python',['tools/phone-assets.py'],{stdio:'inherit'})
const folder=['public/assets/phone/people','../../public/assets/phone/people'].find(p=>existsSync(p))
// If the main asset store is read-only, keep the additional clips with build outputs.
const output=folder.startsWith('..')||existsSync('public/assets/sound')?folder:'build/phone-clips'
mkdirSync(output,{recursive:true})
const solo=new Set(['walk','idle_breathe','idle_look_around','wave','sit_chair_idle'])
for(const sex of ['male','female'])for(const part of ['solo','crowd']){
  const name='rocketbox-anims-'+sex+'.glb'
  const doc=await io.read(join(folder,name))
  doc.setLogger(new Logger(Logger.Verbosity.ERROR))
  for(const clip of doc.getRoot().listAnimations()){
    if(solo.has(clip.getName())===(part==='solo'))continue
    for(const channel of clip.listChannels())channel.dispose()
    for(const sampler of clip.listSamplers())sampler.dispose()
    clip.dispose()
  }
  await doc.transform(prune({keepLeaves:true}))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:'FILTER'})
  const bytes=Buffer.from(await io.writeBinary(doc)),path=join(output,part+'-'+name)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  else if(!readFileSync(path).equals(bytes))throw Error('Different existing file '+path)
  console.log(part,sex,bytes.length)
}
