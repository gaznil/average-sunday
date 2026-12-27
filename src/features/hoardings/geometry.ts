import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DynamicDrawUsage, Frustum, Group, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, Sphere, Vector3 } from 'three/webgpu'
import type { PerspectiveCamera, Texture } from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bar, box, matrix, random, tube } from '../../world/street/kit.ts'
import { groundAt } from '../../world/street/geo.ts'
import type { Point3 } from '../../world/street/kit.ts'
import { NOT_MIRRORED } from '../../look/light.ts'
import type { Collider } from '../../core/types.ts'
import { boards, BUS_HOLD, flipAngle, flipPictures, FLIP_STEP, SLATS } from './boards.ts'
import { pictures, tile } from './pictures.ts'
import type { Tile } from './pictures.ts'

function mapUV(g: BufferGeometry, name: Tile, start = 0, end = 1) {
  const local = g.getAttribute('uv')
  const [x, y, w, h] = tile(name)
  const mapped = new Float32Array(local.count * 2)
  for (let i = 0; i < local.count; i++) {
    mapped[i * 2] = x + (start + (end - start) * local.getX(i)) * w
    mapped[i * 2 + 1] = y + local.getY(i) * h
  }
  g.setAttribute('uv', new BufferAttribute(mapped, 2))
}

function photo(g: BufferGeometry, name: Tile, kind = 0, start = 0, end = 1, cloth = false) {
  const uv = g.getAttribute('uv'), position = g.getAttribute('position')
  const shade = new Float32Array(uv.count)
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    const edge = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2)
    const ripple = Math.sin(u * 47 + v * 9) * edge ** 5 + Math.cos(v * 17 - u * 12) * 0.27
    if (cloth) position.setZ(i, position.getZ(i) + 0.043 * ripple)
    shade[i] = cloth ? 0.98 + 0.10 * ripple - 0.08 * edge ** 8 : 1
  }
  const pictureUV = uv.clone()
  for (let i = 0; i < uv.count; i++) pictureUV.setX(i, start + uv.getX(i) * (end - start))
  g.setAttribute('pictureUV', pictureUV)
  g.setAttribute('pictureShade', new BufferAttribute(shade, 1))
  g.setAttribute('pictureKind', new BufferAttribute(new Float32Array(uv.count).fill(kind), 1))
  g.deleteAttribute('normal')
  mapUV(g, name, start, end)
  return g
}

export function makeHoardings(texture: Texture, evening: boolean) {
  const structure: BufferGeometry[] = [], fronts: BufferGeometry[] = [], slats: BufferGeometry[] = []
  const colliders: Collider[] = []
  const rand = random(731)
  const { material, ledFrame, scanPhase, teaTime } = pictures(texture, evening)
  const object = new Group()
  object.name = 'hoardings'
  const moving = boards.filter(b => b.art === 'bus1' || b.art === 'mundu' || b.art === 'tea').map(b => ({
    art: b.art, visible: false, sphere: new Sphere(new Vector3(b.x, b.y, b.z), b.w * 0.59),
    normal: new Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)),
  }))
  let flipAt = new Matrix4(), pitch = 0

  for (const b of boards) {
    const w = b.w, h = w * 9 / 16, x = w / 2, y = h / 2
    const at = matrix([b.x, b.y, b.z], b.yaw)
    const led = b.art === 'bus1', flip = b.art === 'mundu', cloth = !led && !flip
    const backZ = flip ? -0.41 : -0.29
    const colour = new Color()
    const solid = (source: BufferGeometry, tint: string, art: Tile = 'white', contact = false) => {
      const g = source.index ? source.toNonIndexed() : source
      if (!g.hasAttribute('uv')) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 2).fill(0.5), 2))
      const local = g.getAttribute('uv')
      mapUV(g, art)
      colour.set(tint)
      const vertices = g.getAttribute('position')
      const data = new Float32Array(vertices.count * 4)
      for (let i = 0; i < vertices.count; i++) {
        colour.toArray(data, i * 4)
        const radius = contact ? Math.hypot(local.getX(i) - 0.5, local.getY(i) - 0.5) * 2 : 0
        data[i * 4 + 3] = contact ? 0.46 * Math.max(0, 1 - radius) : 1
      }
      g.setAttribute('color', new BufferAttribute(data, 4))
      structure.push(g.applyMatrix4(at))
    }
    const steel = (a: Point3, end: Point3, width = 0.078) =>
      solid(bar(a, end, width), rand() < 0.28 ? '#654334' : '#494943')
    const block = (width: number, height: number, depth: number, centre: Point3, tint = '#44433d') =>
      solid(box(width, height, depth, centre), tint)
    for (const s of [-1, 1]) {
      block(w + 0.24, 0.096, 0.36, [0, s * (y + 0.055), -0.07])
      block(w + 0.24, 0.17, 0.061, [0, s * (y + 0.021), 0.112], '#554a3f')
      block(0.096, h, 0.36, [s * (x + 0.054), 0, -0.07])
      block(0.15, h, 0.061, [s * (x + 0.024), 0, 0.112], '#554a3f')
    }
    solid(new PlaneGeometry(w, h).rotateY(Math.PI).translate(0, 0, backZ), '#d0c9bb', 'back')
    for (const s of [-1, 1]) {
      block(w, 0.11, 0.14, [0, s * (y - 0.45), backZ - 0.06])
      steel([-x, s * y * 0.9, backZ - 0.10], [0, -s * y * 0.8, backZ - 0.10])
      steel([0, -s * y * 0.8, backZ - 0.10], [x, s * y * 0.9, backZ - 0.10])
    }
    for (const offset of [-0.36, 0.36]) {
      const px = offset * w, bottom = b.foot - b.y, legTop = y * 0.85
      steel([px, bottom, backZ - 0.30], [px, legTop, backZ - 0.30], 0.19)
      steel([px, bottom, backZ - 1.32], [px, legTop - 0.23, backZ - 0.30], 0.13)
      steel([px, bottom + 0.35, backZ - 0.30], [px, bottom + 0.35, backZ - 1.32], 0.10)
      for (const z of [backZ - 0.30, backZ - 1.32]) {
        block(0.48, 0.19, 0.46, [px, bottom + 0.08, z], '#797064')
        block(0.26, 0.035, 0.24, [px, bottom + 0.19, z], '#6c3e28')
        if (b.foot < 1) {
          const base = new Vector3(px, bottom + 0.40, z).applyMatrix4(at)
          solid(new CircleGeometry(0.47, 12).rotateX(-Math.PI / 2)
            .translate(px, groundAt(base.x, base.z) - b.y + 0.006, z), '#23190f', 'white', true)
          colliders.push({ center: base.toArray(), half: [0.22, 0.40, 0.22], yaw: b.yaw })
        }
      }
    }
    for (const offset of [-0.23, 0.23]) {
      const px = offset * w
      steel([px, -y - 0.09, -0.23], [px, -y - 0.39, 0.78], 0.065)
      block(0.48, 0.17, 0.27, [px, -y - 0.28, 0.75], '#353535')
      block(0.39, 0.035, 0.14, [px, -y - 0.18, 0.73], evening ? '#ffd291' : '#c9c6af')
    }
    if (cloth) {
      for (const side of [-1, 1]) {
        for (let u = -x + 0.29; u < x; u += 1.1) {
          const py = side * (y - 0.12)
          solid(tube([[u - 0.09, py, 0.061], [u + 0.03, side * (y + 0.10), 0.17],
            [u + 0.12, py, 0.07]], 0.014, 4, 4), '#aa8e67')
        }
        for (let v = -y + 0.24; v < y; v += 1.05) {
          solid(tube([[side * (x - 0.10), v - 0.08, 0.061], [side * (x + 0.08), v, 0.17],
            [side * (x - 0.10), v + 0.09, 0.07]], 0.014, 4, 4), '#aa8e67')
        }
        for (let i = 0; i < 13; i++) {
          const u = rand(-x, x)
          block(rand(0.03, 0.17), rand(0.009, 0.034), 0.009, [u, side * (y + rand(0, 0.074)), 0.145], '#79472d')
        }
      }
    }
    if (flip) {
      pitch = w / SLATS
      const faceWidth = pitch * 0.93, radius = faceWidth / (2 * Math.sqrt(3))
      flipAt = at.clone().multiply(matrix([0, 0, -radius]))
      for (let i = 0; i < SLATS; i++) {
        const half = faceWidth / w / 2, u = (i + 0.5) / SLATS
        for (let face = 0; face < 3; face++) {
          slats.push(photo(new PlaneGeometry(faceWidth, h).toNonIndexed().translate(0, 0, radius)
            .rotateY(-face * FLIP_STEP), flipPictures[face], 0, u - half, u + half))
        }
        for (const side of [-1, 1]) {
          const g = new BufferGeometry()
          g.setAttribute('position', new BufferAttribute(new Float32Array([
            -side * faceWidth / 2, side * y, radius, side * faceWidth / 2, side * y, radius,
            0, side * y, -2 * radius,
          ]), 3))
          g.setAttribute('uv', new BufferAttribute(new Float32Array(6).fill(0.5), 2))
          slats.push(photo(g, 'back'))
        }
      }
    } else {
      fronts.push(photo(new PlaneGeometry(w - 0.025, h - 0.025, cloth ? 20 : 1, cloth ? 10 : 1)
        .toNonIndexed().translate(0, 0, 0.045), b.art, led ? 1 : b.art === 'tea' ? 2 : 0, 0, 1, cloth).applyMatrix4(at))
    }
  }
  const metal = new Mesh(mergeGeometries(structure), new MeshStandardMaterial({ map: texture, vertexColors: true, alphaHash: true, roughness: 0.88 }))
  metal.name = 'Hoarding frames, ropes and backs'
  const prints = new Mesh(mergeGeometries(fronts), material)
  prints.name = 'Hoarding prints, LED and tea'
  const flip = new Mesh(mergeGeometries(slats), material)
  flip.name = 'Hoarding triangular slats'
  flip.applyMatrix4(flipAt)
  const position = flip.geometry.getAttribute('position') as BufferAttribute
  position.setUsage(DynamicDrawUsage)
  const original = position.array.slice()
  const perSlat = position.count / SLATS
  const angles = new Float32Array(SLATS).fill(NaN)

  function turn(time: number) {
    let changed = false
    for (let i = 0; i < SLATS; i++) {
      const angle = Math.fround(flipAngle(time, i))
      if (angle === angles[i]) continue
      angles[i] = angle
      changed = true
      const c = Math.cos(angle), s = Math.sin(angle), p = (i - (SLATS - 1) / 2) * pitch
      for (let j = i * perSlat; j < (i + 1) * perSlat; j++) {
        const x = original[j * 3], z = original[j * 3 + 2]
        position.setXYZ(j, p + x * c + z * s, original[j * 3 + 1], z * c - x * s)
      }
    }
    if (changed) position.needsUpdate = true
  }

  turn(0)
  flip.geometry.computeBoundingSphere()
  flip.geometry.boundingSphere!.radius += pitch
  for (const mesh of [metal, prints, flip]) {
    mesh.layers.set(NOT_MIRRORED)
    object.add(mesh)
  }
  const frustum = new Frustum(), projection = new Matrix4(), delta = new Vector3()
  function update(camera: PerspectiveCamera, time: number, reduced = false) {
    camera.updateMatrixWorld()
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
    for (const sign of moving) {
      const inFrame = frustum.intersectsSphere(sign.sphere)
      sign.visible = inFrame && delta.subVectors(camera.position, sign.sphere.center).dot(sign.normal) > 0
      if (!sign.visible) continue
      const t = reduced ? 0 : time
      if (sign.art === 'mundu') turn(t)
      else if (sign.art === 'tea') teaTime.value = t % 100
      else {
        ledFrame.value = Math.floor(t / BUS_HOLD + 1e-9) % 3
        scanPhase.value = t * 0.13 % 1
      }
    }
    flip.visible = moving[1].visible
  }

  return { object, colliders, update, read: () => ({
    count: boards.length, meshes: object.children.length,
    led: 'bus' + (1 + ledFrame.value), scan: scanPhase.value,
    tea: teaTime.value, angles: Array.from(angles),
    visible: Object.fromEntries(moving.map(b => [b.art, b.visible])),
  }) }
}




