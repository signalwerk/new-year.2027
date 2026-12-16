import * as T from 'three'

// One vertex-colour draw per rigid assembly, with flat faces on cut stone
// and smoothed normals on the little vinyl characters.
export type Color = string | number | T.Color
export type Part = T.Group
export const tau = Math.PI * 2
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const cache = new Map<string, T.BufferGeometry>()
const colors = new Map<Color, T.Color>()
const geom = (key: string, build: () => T.BufferGeometry) => {
  let g = cache.get(key)
  if (!g) {
    g = build()
    cache.set(key, g)
  }
  return g
}
const axis = vec(0, 1, 0)
export function group(parent?: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export function mesh(
  parent: T.Object3D,
  g: T.BufferGeometry,
  c: Color,
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  h = 1,
  d = 1,
) {
  const obj = new T.Mesh(g, solid)
  obj.userData.c = c
  obj.position.set(x, y, z)
  obj.scale.set(w, h, d)
  parent.add(obj)
  return obj
}
export function ball(g: Part, c: Color, x: number, y: number, z: number, w: number, h = w, d = w, n = 12) {
  return mesh(
    g,
    geom('s' + n, () => new T.SphereGeometry(1, n, Math.ceil(n * 0.67))),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function stone(g: Part, c: Color, x: number, y: number, z: number, w: number, h = w, d = w, n = 0) {
  return mesh(
    g,
    geom('r' + n, () => new T.DodecahedronGeometry(1, n)),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function box(g: Part, c: Color, x: number, y: number, z: number, w: number, h: number, d: number) {
  return mesh(
    g,
    geom('b', () => new T.BoxGeometry(1, 1, 1)),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function cyl(
  g: Part,
  c: Color,
  x: number,
  y: number,
  z: number,
  top: number,
  base: number,
  h: number,
  n = 10,
) {
  const r = base ? Math.round((top / base) * 100) / 100 : 1
  return mesh(
    g,
    geom('c' + n + '/' + r, () => new T.CylinderGeometry(r, 1, 1, n)),
    c,
    x,
    y,
    z,
    base,
    h,
    base,
  )
}
export function hoop(g: Part, c: Color, x: number, y: number, z: number, r: number, tube: number, n = 16) {
  const r2 = Math.round((tube / r) * 100) / 100
  const m = mesh(
    g,
    geom('t' + n + '/' + r2, () => new T.TorusGeometry(1, r2, 6, n)),
    c,
    x,
    y,
    z,
    r,
    r,
    r,
  )
  m.rotation.x = Math.PI / 2
  return m
}
export function rod(g: Part, c: Color, a: T.Vector3, b: T.Vector3, r: number, r2 = r, n = 8) {
  const mid = a.clone().lerp(b, 0.5)
  const o = cyl(g, c, mid.x, mid.y, mid.z, r2, r, b.distanceTo(a), n)
  o.quaternion.setFromUnitVectors(axis, b.clone().sub(a).normalize())
  return o
}
export function geo(positions: number[], indices?: number[], col?: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  if (indices) g.setIndex(indices)
  if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
export function bake(root: Part, cast = true, receive = true) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const points: number[] = [],
    normals: number[] = [],
    col: number[] = [],
    ind: number[] = []
  const temp = vec(),
    transform = new T.Matrix4(),
    nm = new T.Matrix3()
  root.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    transform.multiplyMatrices(inv, m.matrixWorld)
    nm.getNormalMatrix(transform)
    const { position, normal, color } = m.geometry.attributes
    const key = m.userData.c ?? 0xffffff
    let c = colors.get(key)
    if (!c) {
      c = new T.Color(key)
      if (typeof key !== 'object') colors.set(key, c)
    }
    const base = points.length / 3
    for (let i = 0; i < position.count; i++) {
      temp.fromBufferAttribute(position, i).applyMatrix4(transform)
      points.push(temp.x, temp.y, temp.z)
      temp.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize()
      normals.push(temp.x, temp.y, temp.z)
      if (color) col.push(color.getX(i), color.getY(i), color.getZ(i))
      else col.push(c.r, c.g, c.b)
    }
    const idx = m.geometry.index
    for (let i = 0; i < (idx?.count ?? position.count); i++) ind.push(base + (idx ? idx.getX(i) : i))
  })
  const g = new T.BufferGeometry()
  for (const [a, data] of Object.entries({ position: points, normal: normals, color: col }))
    g.setAttribute(a, new T.Float32BufferAttribute(data, 3))
  g.setIndex(ind)
  root.clear()
  const out = new T.Mesh(g, solid)
  out.castShadow = cast
  out.receiveShadow = receive
  root.add(out)
  return out
}

let shadeMap: T.CanvasTexture
export function shade(g: Part, x: number, z: number, w: number, d: number, alpha = 0.42, y = 0.05) {
  if (!shadeMap) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!,
      grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.5, '#ffffff94')
    grad.addColorStop(1, '#ffffff00')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    shadeMap = new T.CanvasTexture(c)
  }
  const m = new T.Mesh(
    geom('p', () => new T.PlaneGeometry(2, 2)),
    new T.MeshBasicMaterial({
      map: shadeMap,
      transparent: true,
      color: 0x402433,
      opacity: alpha,
      depthWrite: false,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.scale.set(w, d, 1)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export function release(root: Part) {
  root.traverse((m) => {
    if (m instanceof T.Mesh && !m.userData.shared) {
      if (m.geometry !== cache.get('p')) m.geometry.dispose()
      if (m.material !== solid) m.material.dispose()
    }
  })
}
