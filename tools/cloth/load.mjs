// The street people and the Milma modules, loaded offline the way the game loads them.
import {readFile, access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
export async function load() {
  const vite = await createServer({root, appType: 'custom', logLevel: 'error', server: {middlewareMode: true, hmr: false, watch: null}, optimizeDeps: {noDiscovery: true}})
  const get = path => vite.ssrLoadModule(path)
  const T = await get('three/webgpu')
  const {createModels, makeLoader} = await get('/src/people/models.ts')
  const local = resolve(root, 'public/assets/people'), main = resolve(root, '../../public/assets/people')
  const folder = await access(local).then(() => local, () => main)
  const loader = makeLoader().register(parser => ({name: 'headless-material',
    loadMaterial: index => new T.MeshStandardMaterial({name: parser.json.materials[index].name})}))
  const models = await createModels(async name => {
    const file = await readFile(resolve(folder, name + '.glb'))
    return loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
  }, false)
  const {createRoutines} = await get('/src/people/routines.ts')
  return {T, models, routines: createRoutines(), get, folder, loader, close: () => vite.close()}
}
