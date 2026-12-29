// Called by phone-assets.py. Use the same codecs as the installed gltf-transform CLI.
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {mkdirSync,readdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
const globalRoot=execFileSync('npm root -g',{shell:true,encoding:'utf8'}).trim()
const lib=createRequire(join(globalRoot,'@gltf-transform/cli/package.json'))
const {NodeIO,Logger}=lib('@gltf-transform/core')
const {ALL_EXTENSIONS,EXTMeshoptCompression}=lib('@gltf-transform/extensions')
const {prune,dedup}=lib('@gltf-transform/functions')
const {MeshoptDecoder,MeshoptEncoder}=lib('meshoptimizer')
const sharp=lib('sharp')
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder
})
const [src,dst]=process.argv.slice(2)
mkdirSync(join(dst,'people'),{recursive:true})
const clips=new Set('idle idle_breathe idle_look_around walk sit_chair_idle wave drink newspaper talk listen phone_talk phone_text'.split(' '))
for(const name of readdirSync(join(src,'people')).filter(f=>f.endsWith('.glb'))){
  const doc=await io.read(join(src,'people',name)),root=doc.getRoot()
  doc.setLogger(new Logger(Logger.Verbosity.ERROR))
  for(const anim of root.listAnimations())if(!clips.has(anim.getName())){
    for(const channel of anim.listChannels())channel.dispose()
    for(const sampler of anim.listSamplers())sampler.dispose()
    anim.dispose()
  }
  // The game's loader already discards morphs and every map except base colour.
  for(const mat of root.listMaterials())mat.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null)
  for(const mesh of root.listMeshes()){
    mesh.setWeights([])
    mesh.setExtras({})
    for(const prim of mesh.listPrimitives())for(const t of prim.listTargets())prim.removeTarget(t)
  }
  await doc.transform(prune({keepAttributes:true,keepLeaves:true}))
  // Keep walk and gestures at source rate. For long idle loops retain endpoints
  // and every third key. The mixer interpolates between them.
  const reduced=new Map()
  function thin(a){
    if(reduced.has(a))return reduced.get(a)
    const data=a.getArray(),n=a.getCount(),size=a.getElementSize(),values=[]
    for(let i=0;i<n;i++)if(i%3===0||i===n-1)values.push(...data.subarray(i*size,(i+1)*size))
    const result=a.clone().setArray(new data.constructor(values))
    reduced.set(a,result)
    return result
  }
  for(const anim of root.listAnimations())for(const sampler of anim.listSamplers()){
    const input=sampler.getInput()
    if(input.getCount()>300){
      sampler.setInput(thin(input))
      sampler.setOutput(thin(sampler.getOutput()))
    }
  }
  if(reduced.size)await doc.transform(prune({keepLeaves:true}),dedup())
  for(const tex of root.listTextures()){
    const size=name.includes('.mid.')?512:256
    tex.setImage(await sharp(tex.getImage()).resize(size,size,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer())
  }
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:root.listAnimations().length?'FILTER':'QUANTIZE'})
  const bytes=Buffer.from(await io.writeBinary(doc)),path=join(dst,'people',name)
  if(!existsSync(path))writeFileSync(path,bytes,{flag:'wx'})
  else if(!readFileSync(path).equals(bytes))throw Error('Different existing file '+name)
  console.log(name,bytes.length)
}
