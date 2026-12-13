import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Parent = T.Object3D
export const sides = [-1, 1]
export function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

const paint = new Map<string, T.Material>()
const forms = new Map<string, T.BufferGeometry>()
function form(id: string, build: () => T.BufferGeometry) {
  if (!forms.has(id)) forms.set(id, build())
  return forms.get(id)!
}
function material(hex: string) {
  if (!paint.has(hex))
    paint.set(
      hex,
      hex.startsWith('!')
        ? new T.MeshBasicMaterial({ color: hex.slice(1) })
        : new T.MeshLambertMaterial({ color: hex, flatShading: true }),
    )
  return paint.get(hex)!
}
export function mesh(
  g: Parent,
  geo: T.BufferGeometry,
  color: string | T.Material,
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  d = 1,
) {
  const m = new T.Mesh(geo, typeof color === 'string' ? material(color) : color)
  g.add(m)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function rock(
  g: Parent,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  detail = 0,
) {
  return mesh(
    g,
    form('ico' + detail, () => new T.IcosahedronGeometry(0.5, detail)),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function tube(
  g: Parent,
  c: string,
  x: number,
  y: number,
  z: number,
  top: number,
  base: number,
  h: number,
  n = 9,
) {
  const size = Math.max(base, top)
  return mesh(
    g,
    form('cyl' + [top / size, base / size, n], () => new T.CylinderGeometry(top / size, base / size, 1, n)),
    c,
    x,
    y,
    z,
    size,
    h,
    size,
  )
}
export function box(g: Parent, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  return mesh(
    g,
    form('box', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function triangles(p: number[]) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.computeVertexNormals()
  return geo
}
// Rounded, faceted forms. The exponent controls how boxy their silhouette is.
export function puff(
  g: Parent,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
  p = 0.76,
  n = 12,
) {
  const geo = form('puff' + [p, n], () => {
    const pow = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), p) * 0.5
    const pt = (i: number, j: number) => {
      const a = ((i + 0.5) * 2 * Math.PI) / n,
        b = ((j * 2) / n - 0.5) * Math.PI
      const r = 2 * pow(Math.cos(b))
      return [r * pow(Math.sin(a)), pow(Math.sin(b)), r * pow(Math.cos(a))]
    }
    const verts: number[] = []
    for (let j = 0; j < n / 2; j++)
      for (let i = 0; i < n; i++) {
        const a = pt(i, j),
          b = pt(i + 1, j),
          c = pt(i + 1, j + 1),
          d = pt(i, j + 1)
        if (j > 0) verts.push(...a, ...b, ...c)
        if (j < n / 2 - 1) verts.push(...a, ...c, ...d)
      }
    return triangles(verts)
  })
  return mesh(g, geo, c, x, y, z, w, h, d)
}
export function beam(g: Parent, c: string, a: number[], b: number[], r1: number, r2: number, n = 8) {
  const v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
  const o = tube(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r2, r1, v.length(), n)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return o
}
const lit = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
const flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
// Bake static props and character parts into a small number of draw calls.
export function bake(g: Parent) {
  const parts: T.BufferGeometry[][] = [[], []]
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert()
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const geo: T.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.deleteAttribute('uv')
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    const pos = geo.getAttribute('position')
    if (!geo.getAttribute('color')) {
      const rgb = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) o.material.color.toArray(rgb, i * 3)
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    parts[Number(!!o.material.isMeshBasicMaterial)].push(geo)
  })
  g.clear()
  parts.forEach((list, i) => {
    if (!list.length) return
    const geo = mergeGeometries(list)!
    geo.userData.baked = true
    mesh(g, geo, i ? flat : lit)
    list.forEach((l) => l.dispose())
  })
  return g
}
export function clearGroup(g: Parent) {
  g.traverse((o) => {
    if (o instanceof T.Mesh && o.geometry.userData.baked) o.geometry.dispose()
  })
  g.clear()
}
let shadowMat: T.MeshBasicMaterial
export function shadow(g: Parent, x: number, z: number, w: number, d: number, y = 0.012) {
  if (!shadowMat) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')!,
      fill = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    fill.addColorStop(0, '#ffffffeb')
    fill.addColorStop(0.48, '#ffffff88')
    fill.addColorStop(1, '#ffffff00')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 128, 128)
    shadowMat = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      color: 0x502534,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
  }
  const m = mesh(
    g,
    form('plane', () => new T.PlaneGeometry()),
    shadowMat,
    x,
    y,
    z,
    w,
    d,
    1,
  )
  m.rotation.x = -Math.PI / 2
  return m
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
