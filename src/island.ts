import * as T from 'three'
import {
  group,
  mesh,
  tube,
  rock,
  puff,
  beam,
  triangles,
  random,
  bake,
  clearGroup,
  shadow,
  type Parent,
} from './shapes'
import { makeDino, type Dino } from './dino'

const leafGeometry = (() => {
  const p: number[] = []
  const path = (j: number, edge: number) => {
    const t = j / 5
    return [
      t,
      4 * 0.38 * t * (1 - t) - t * 0.19 - 0.094 * Math.abs(edge) * Math.sin(t * Math.PI),
      Math.sin(t * Math.PI) * 0.208 * edge,
    ]
  }
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const a = path(i, 0),
        b = path(i, s),
        c = path(i + 1, s),
        d = path(i + 1, 0)
      p.push(...a, ...b, ...c, ...a, ...c, ...d)
    }
  return triangles(p)
})()
export const greens = ['#149952', '#0bb667', '#7ada28', '#3ec432', '#bbe52a']
export function bush(
  g: Parent,
  x: number,
  y: number,
  z: number,
  size: number,
  rng: () => number,
  cs = greens,
  n = 9,
) {
  const b = group(g, x, y, z)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.46
    const o = group(b)
    o.rotation.y = a
    const l = size * (0.52 + rng() * 0.6)
    const leaf = mesh(o, leafGeometry, cs[Math.floor(rng() * cs.length)], 0, 0, 0, l, l, l)
    leaf.rotation.z = rng() * 0.92 + 0.19
  }
  return b
}
export function palm(
  g: Parent,
  x: number,
  y: number,
  z: number,
  h: number,
  lean: number,
  rng: () => number,
  cs = greens,
) {
  const a = group(g, x, y, z)
  a.scale.setScalar(h)
  const at = (t: number) => [t * t * lean, t, 0]
  for (let i = 0; i < 8; i++)
    beam(
      a,
      i % 2 ? '#a55932' : '#bf6d3f',
      at(i / 8),
      at((i + 1) / 8),
      0.079 - i * 0.004,
      0.065 - i * 0.004,
      8,
    )
  for (let i = 0; i < 12; i++) {
    const b = group(a, lean, 1, 0)
    b.rotation.y = i * 2.403
    const l = (i < 7 ? 0.67 : 0.5) + rng() * 0.14
    const leaf = mesh(b, leafGeometry, cs[(i % 4) + (i >= 7 ? 1 : 0)], 0, 0, 0, l, l, l)
    leaf.rotation.z = (i < 7 ? -0.26 : 0.26) + rng() * 0.29
  }
  for (let i = 0; i < 3; i++)
    rock(
      a,
      '#915330',
      lean + (i - 1) * 0.079,
      0.938 + rng() * 0.056,
      0.037 + rng() * 0.062,
      0.154,
      0.18,
      0.16,
      1,
    )
}
function flower(g: Parent, x: number, y: number, z: number, r: number, c: string) {
  const a = group(g, x, y, z)
  a.rotation.x = -0.74
  for (let i = 0; i < 5; i++) {
    const b = i * Math.PI * 0.4
    rock(a, c, r * Math.sin(b), r * Math.cos(b), 0, r * 1.36, r * 1.75, r * 0.84, 1).rotation.z = -b
  }
  rock(a, '#ffbe19', 0, 0, r * 0.36, r * 1.37, r * 1.37, r * 0.86, 1)
}
export function light(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfffaff, 0xf3cee1, 1.96))
  const sun = new T.DirectionalLight(0xfff3d3, 2.21)
  sun.position.set(-6, 9, 4)
  scene.add(sun)
  sun.name = 'sun'
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -7, near: 0.5, far: 30 })
  sun.shadow.normalBias = 0.029
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 2.5
  const back = new T.DirectionalLight(0xfff7c1, 1.7)
  back.position.set(3, 4, -6)
  scene.add(back)
}
export function sky(scene: T.Scene) {
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `varying vec2 v;
      void main(){
        vec3 c=mix(vec3(1.,.99,.71),vec3(.41,.883,1.),smoothstep(.46,.82,v.y));
        c=mix(c,vec3(.06,.672,1.),smoothstep(.78,1.04,v.y));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  quad.frustumCulled = false
  quad.renderOrder = -1000
  scene.add(quad)
}
export class Island {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(36, 1, 0.1, 140)
  landscape = group(this.scene)
  cast = group(this.scene)
  dinos: Dino[] = []
  particles = group(this.scene)
  positions: number[] = []
  constructor() {
    light(this.scene)
    sky(this.scene)
    this.scene.getObjectByName('sun')!.castShadow = true
    this.scene.fog = new T.FogExp2(0xb5f6ff, 0.012)
  }
  dress(id: number, skins: number[], hats: number[]) {
    clearGroup(this.cast)
    const ids = [id, ...[0, 1, 2].filter((i) => i !== id).slice(0, 2)]
    this.dinos = ids.map((k, i) => makeDino(this.cast, k, skins[k], hats[k], !i))
    this.cast.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    this.place()
  }
  place() {
    const a = this.camera.aspect
    const narrow = a < 0.94
    const w = 2 * Math.tan(Math.PI / 10) * this.camera.position.z * a
    const x = (narrow ? 0.505 : 0.698) * w - w / 2
    const h = w / a
    const tall = this.dinos[0]?.hat === 3
    const f = Math.min(
      narrow ? w / 7.65 : w / 13.28,
      narrow ? h / (tall ? 15.5 : 13.68) : tall ? 0.966 : 1.04,
    )
    this.positions = [x + 0.047 * f, x - (narrow ? 2.492 : 2.415) * f, x + (narrow ? 2.585 : 2.51) * f]
    for (const [i, d] of this.dinos.entries()) {
      d.root.position.set(this.positions[i], 0, (i === 0 ? 0.56 : i === 1 ? -0.368 : -0.32) * f)
      d.root.rotation.y = [-0.38, 0.202, -0.338][i]
      d.root.scale.setScalar([1.02, 0.71, 0.762][i] * f)
    }
  }
  resize(a: number) {
    this.camera.aspect = a
    const narrow = a < 0.94
    const h = narrow ? Math.max(10.2, 7.2 / a) : Math.max(7.55, 11.87 / a)
    const w = h * a
    const rng = random(272)
    const cam = this.camera
    const dist = h / (2 * Math.tan(Math.PI / 10))
    cam.position.set(0, h * (narrow ? 0.338 : 0.484), dist)
    cam.rotation.x = narrow ? -0.114 : -0.145
    cam.updateProjectionMatrix()
    this.scene.fog = new T.Fog(0xa4ebff, dist + 1, dist + 51)
    clearGroup(this.landscape)
    this.particles.clear()
    const g = group(this.landscape)
    const sx = (x: number, z: number) => (x - 0.5) * w * (1 - z / dist)
    // Clouds, a smoking caldera and layers of limestone islands.
    for (let i = 0; i < 18; i++) {
      const z = -40 + rng() * 7,
        x = sx(rng() * 1.2 - 0.1, z),
        y = h * (0.55 + rng() * 0.29)
      const r = ((0.62 + rng() * 1.19) * h) / 7
      for (let j = -2; j <= 2; j++)
        puff(g, '!#ffffff', x + j * r * 0.82, y, z, r * 2.48, (1.75 - Math.abs(j) * 0.58) * r, r, 0.88)
    }
    const vx = sx(narrow ? 0.92 : 0.517, -23)
    const vh = h * (narrow ? 0.686 : 0.714)
    tube(g, '#647699', vx, vh * 0.42, -23, 1.84, 9.8, vh * 1.17, 10)
    tube(g, '#be8068', vx, vh * 0.931, -23, 1.852, 2.624, vh * 0.152, 10)
    tube(g, '#ff8a39', vx, vh, -23, 1.801, 2.038, 0.38, 10)
    for (let i = 0; i < 6; i++)
      rock(
        g,
        '!#fffde6',
        vx + 0.167 * i * i,
        vh + 0.6 + i * 0.84,
        -23,
        1.39 + i * 0.54,
        1.49 + i * 0.32,
        1.7,
        1,
      )
    for (let i = 0; i < 22; i++) {
      const z = -24 + rng() * 12,
        x = sx(rng() * 1.25 - 0.12, z)
      const r = (0.12 + rng() * 0.211) * h
      rock(g, i % 2 ? '#258f94' : '#32aca2', x, -0.1, z, 3 + r, 2.6 * r, 5, 1)
      rock(g, '#7fd849', x, r * 0.88, z, r + 1, r * 0.83, r * 1.28, 1)
    }
    mesh(g, new T.PlaneGeometry(190, 100), '!#3ad9da', 0, -0.49, -28).rotation.x = -Math.PI / 2
    for (let i = 0; i < 110; i++)
      rock(
        g,
        '!#83fff0',
        (rng() - 0.5) * w * 2,
        -0.473,
        -4 - rng() * 11,
        0.37 + rng() * 1.9,
        0.016,
        0.08 + rng() * 0.19,
      )
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const z = -11 + rng() * 3,
          x = sx(0.5 + s * (0.253 + i * 0.049), z),
          r = h * (0.059 + i * 0.023 + rng() * 0.153)
        tube(g, '#669387', x, r * 0.5 - 1, z, 1.34, 1.93, r + 1.3, 7)
        rock(g, '#65cb46', x, r - 0.27, z, 3.22, 1.45, 2.83, 1)
        bush(g, x, r - 0.16, z, 1.51, rng)
        if (i === 2 || i === 5) palm(g, x, r, z, 2.53 + rng(), -0.22 * s, rng)
      }
      const x = sx(0.5 + s * 0.415, -8)
      for (let i = 0; i < 3; i++)
        puff(g, i === 1 ? '!#84f2ff' : '!#d1ffff', x + 0.34 * i, h * 0.12, -6.89, 0.49, h * 0.43, 0.55, 0.66)
      for (let i = 0; i < 8; i++)
        rock(g, '!#dbfffb', x + rng() * 1.65, -0.16, -6.33 + rng() * 0.37, 0.66, 0.98, 0.66, 1)
    }
    // The clearing. Layered pebble shapes avoid a regular grid.
    mesh(g, new T.PlaneGeometry(w * 2, h * 1.3), '#8acc32', 0, -0.092, h * 0.31).rotation.x = -Math.PI / 2
    puff(g, '#95d735', 0, -0.31, 0.54, 1.89 * w, 0.572, h * 0.937, 0.84, 32)
    puff(g, '#ffcf79', w * 0.093, -0.081, 0.16, w * 0.74, 0.158, h * 0.636, 0.87, 36)
    for (let i = 0; i < 218; i++) {
      const x = (rng() - 0.5) * w * 1.12,
        z = (rng() - 0.5) * h * 0.8
      const onSand = ((x - w * 0.093) / (0.356 * w)) ** 2 + ((z - 0.16) / (0.29 * h)) ** 2 < 0.969
      const c = onSand ? (i % 3 ? '#ffdf88' : '#e9ac54') : i % 2 ? '#cfed45' : '#88c536'
      rock(g, c, x, onSand ? -0.009 : -0.026, z, 0.054 + rng() * 0.29, 0.023, 0.043 + rng() * 0.14)
    }
    for (const s of [-1, 1]) {
      const k = narrow ? Math.min(h / 10, w / 7.8) : h / 7.5
      palm(g, sx(0.5 + s * (narrow ? 0.72 : 0.597), -2), -0.09, -2, 5.47 * k, -s * 0.338, rng)
      palm(g, sx(0.5 + s * (narrow ? 0.663 : 0.562), -3.71), -0.11, -3.71, 3.33 * k, -s * 0.42, rng)
      for (let i = 0; i < 20; i++) {
        const z = -h * 0.422 + rng() * h * 0.179
        const x = sx(0.5 + s * (0.23 + rng() * 0.43), z)
        const r = (0.62 + rng() * 0.68) * k
        rock(g, i % 2 ? '#4fb83d' : '#4caa36', x, 0.11, z, r * 1.34, r * 0.95, r, 1)
        bush(g, x, 0.17, z, r, rng)
        if (i % 3 === 1) flower(g, x + 0.16, 0.64 * r, z + 0.44, r * 0.127, '#ff704a')
      }
      for (let i = 0; i < 12; i++) {
        const z = h * (0.344 + rng() * 0.107)
        const x = sx(0.5 + s * (0.292 + rng() * 0.31), z)
        const r = (0.677 + rng() * 0.859) * k
        bush(g, x, 0, z, r, rng, ['#097358', '#129954', '#59c02c', '#19af58'])
        if (i % 3 === 0) flower(g, x, 0.387 * r, z + 0.25, r * 0.183, i === 3 ? '#ffcd12' : '#ff5734')
      }
      for (let i = 0; i < 16; i++) {
        const z = h * (rng() * 0.43 - 0.226),
          x = sx(0.5 + s * (0.426 + rng() * 0.17), z)
        if (i % 3 === 0) rock(g, i % 2 ? '#87a796' : '#c1bb88', x, 0.057, z, 0.65, 0.53, 0.61)
        else bush(g, x, 0, z, 0.29 + rng() * 0.41, rng)
      }
    }
    for (let i = 0; i < 39; i++) {
      const z = rng() * 4 - 3
      const x = (rng() - 0.5) * w
      if (z < -1.8 || Math.abs(x) > w * 0.36) bush(g, x, -0.091, z, 0.189 + rng() * 0.16, rng, greens, 4)
    }
    if (narrow)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 16; i++) {
          const z = h * (0.513 + rng() * 0.168)
          const x = sx(0.5 + s * (0.342 + rng() * 0.24), z)
          const r = h * (0.038 + rng() * 0.053)
          bush(g, x, 0, z, r, rng, ['#0b805d', '#30b555', '#6ac522', '#21ac4c'])
          if (i === 7 || i === 4) flower(g, x, 0.367 * r, z + 0.22, r * 0.175, '#ffcb30')
        }
      }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const z = h * (0.476 + rng() * 0.045),
          x = sx(0.5 + s * (0.13 + rng() * 0.49), z)
        const r = ((0.485 + rng() * 0.91) * h) / 7.8
        bush(g, x, 0, z, r, rng, ['#086951', '#11844a', '#33aa40', '#069b55'])
        if (i === 7 || i === 4) flower(g, x, 0.565 * r, z + 0.22, r * 0.162, '#ff8342')
      }
    }
    bake(g)
    g.children[0].receiveShadow = true
    for (let i = 0; i < 34; i++) {
      const x = (rng() - 0.5) * w * 1.05
      rock(this.particles, i % 3 ? '!#ffffaa' : '!#ffffff', x, rng() * h, -rng() * 5, 0.057)
    }
    shadow(this.landscape, -0.4, -2, 5, 1.5)
    this.place()
  }
  animate(t: number) {
    this.dinos.forEach((d) => d.animate(t))
    this.particles.children.forEach((o, i) => {
      o.position.y = (o.userData.initial ??= o.position.y) + Math.sin(t + i) * 0.084
      o.scale.setScalar(0.05 * Math.max(0, Math.sin(t * 1.6 + i * 123)))
    })
  }
}
