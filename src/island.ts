import * as T from 'three'
import { bake, ball, box, cyl, geo, group, hoop, mesh, rod, stone, tau, vec, type Part } from './shapes'
import { dist, nearest, p, seed, type Level, type XY } from './levels'
import { basket } from './toys'
import { coral, crystal, fungus, lagoon, volcano } from './landmarks'

const shore: XY[] = [
  [-12.3, -5.8],
  [-10.6, -7.25],
  [-8.4, -7.35],
  [-6.3, -8.85],
  [-3.1, -9.25],
  [-0.35, -8.74],
  [3.16, -9.56],
  [6.17, -9.13],
  [7.45, -7.88],
  [10.2, -7.4],
  [11.71, -6.15],
  [11.75, -4.2],
  [12.8, -2.32],
  [12.18, -0.38],
  [12.73, 2.48],
  [12.15, 4.45],
  [10.49, 5.78],
  [9.99, 7.15],
  [8.72, 7.96],
  [6.65, 8.59],
  [4.44, 8.22],
  [1.14, 8.75],
  [-0.97, 8.11],
  [-3.55, 8.54],
  [-5.68, 7.84],
  [-6.32, 7.16],
  [-9.11, 6.87],
  [-10.96, 5.76],
  [-11.43, 4.02],
  [-12.84, 2.57],
  [-13, 1.26],
  [-12.44, -1.1],
  [-13.06, -2.91],
]
const rim = new T.CatmullRomCurve3(
  shore.map(([x, z]) => vec(x, 0, z)),
  true,
)
  .getPoints(104)
  .slice(0, -1)
const sand = 0xffcc77
const flat = (root: Part, x: number, z: number, w: number, d: number, c: number, y: number) => {
  const m = cyl(root, c, x, y, z, 1, 1, 0.014, 24)
  m.scale.set(w, 0.014, d)
  return m
}

function ground(world: Part, level: Level) {
  const rng = seed(682)
  const lava = level.biome === 'lava',
    bay = level.biome === 'bay'
  const surface = document.createElement('canvas')
  surface.width = surface.height = 2048
  const ctx = surface.getContext('2d')!
  ctx.scale(64, 64)
  ctx.translate(16, 16)
  const fill = (color: string, x: number, z: number, w: number, h: number, a = 0) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, z, w, h, a, 0, tau)
    ctx.fill()
  }
  ctx.fillStyle = lava ? '#80506a' : bay ? '#f4d983' : '#80ce48'
  ctx.fillRect(-16, -16, 32, 32)
  for (let i = 0; i < 600; i++) {
    const x = rng() * 27 - 13.5,
      z = rng() * 19 - 9.5,
      r = rng() ** 2 * 1.6 + 0.15
    const color = (
      lava
        ? ['#50285060', '#74345f99', '#df56544c', '#f377484c']
        : bay
          ? ['#ffeda888', '#ffe98a99', '#ffc46566', '#ffb5664c']
          : ['#c3ed4845', '#e0f85452', '#4aaf4766', '#3cb7653c']
    )[i % 4]
    for (let j = 0; j < 4; j++) fill(color, x + r * rng(), z + r * rng(), r * 0.75, r * 0.5)
  }
  const shade = (x: number, z: number, r: number, depth = 0.59) => {
    const gr = ctx.createRadialGradient(x, z, 0.05, x, z, r)
    gr.addColorStop(0, 'rgba(9,62,56,' + depth + ')')
    gr.addColorStop(1, 'rgba(9,75,53,0)')
    ctx.fillStyle = gr
    ctx.fillRect(x - r, z - r, r * 2, r * 2)
  }
  for (const { x, z } of rim) shade(x, z, 2.2, 0.32)
  for (let i = 0; i < 2600; i++) {
    const r = 0.021 + rng() * 0.081
    fill(
      i % 2 ? '#fffbc87d' : lava ? '#602a57ab' : bay ? '#f5a95977' : '#11834147',
      rng() * 26 - 13,
      rng() * 18 - 9,
      r,
      r * 0.53,
      rng() - 0.5,
    )
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  const draw = (w: number, c: string, z = 0) => {
    for (const path of level.paths) {
      ctx.beginPath()
      for (const q of path.pts) ctx.lineTo(q.x, q.z + z)
      ctx.lineWidth = w
      ctx.strokeStyle = c
      ctx.stroke()
    }
  }
  draw(2.47, lava ? '#612d4b' : bay ? '#ffedc3' : '#83b636')
  draw(2.29, lava ? '#441835' : '#9d7835')
  draw(2.27, lava ? '#9d3c39' : '#e4a24f', 0.068)
  draw(2.07, lava ? '#d17559' : bay ? '#db924d' : '#f7be6c', 0.084)
  draw(1.78, lava ? '#f0966c' : bay ? '#edaf60' : '#ffd281', 0.06)
  for (const path of level.paths) {
    for (let i = 0; i < 650; i++) {
      const offset = (rng() * 2 - 1) ** 1 * 1.14,
        q = path.at(rng() * path.length, offset)
      const r = 0.013 + rng() ** 3 * 0.096
      fill(i % 3 ? '#ca7d304c' : '#ffeab48c', q.x, q.z, r * 1.3, r * 0.78, rng() * 2)
    }
    for (let i = 0; i < path.length - 0.25; i += 0.17) {
      const q = path.at(i, (rng() > 0.5 ? 1 : -1) * (1.08 + rng() * 0.126))
      fill(
        lava ? '#69314d' : bay ? '#fff0b9' : rng() > 0.4 ? '#9ed83c' : '#68b535',
        q.x,
        q.z,
        0.065 + rng() * 0.113,
        0.044 + rng() * 0.059,
      )
    }
    // Staggered three-toed tracks
    for (let s = 1.6; s < path.length - 2; s += 4.9) {
      for (let j = 0; j < 3; j++) {
        const v = s + j * 0.52,
          a = path.at(v, 0.29 * (j % 2 ? 1 : -1)),
          b = path.at(v + 0.1, 0.29 * (j % 2 ? 1 : -1))
        ctx.save()
        ctx.translate(a.x, a.z)
        ctx.rotate(Math.atan2(b.z - a.z, b.x - a.x))
        fill('#d6954a', 0, 0, 0.093, 0.082)
        for (let k = -1; k < 2; k++)
          fill('#d6954a', 0.105 - Math.abs(k) * 0.05, k * 0.093, 0.079, 0.037, k * 0.61)
        ctx.restore()
      }
    }
  }
  for (const s of level.sites) shade(s.x, s.z, 1.49, 0.78)
  const map = new T.CanvasTexture(surface)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const pts = rim.map((v) => new T.Vector2(v.x, v.z))
  const top = geo(
    rim.flatMap((v) => v.toArray()),
    T.ShapeUtils.triangulateShape(pts, []).flatMap((face) => face.reverse()),
  )
  top.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      rim.flatMap((v) => [0.5 + v.x / 32, 0.5 - v.z / 32]),
      2,
    ),
  )
  const grass = new T.Mesh(top, new T.MeshLambertMaterial({ map, side: T.DoubleSide }))
  grass.receiveShadow = true
  world.add(grass)
  return { shade, fill }
}
function coast(g: Part) {
  const rng = seed(56)
  const band = (top: number, bottom: number, outer: number, inner: number, c: number, wobble = 0) => {
    const v: number[] = []
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length]
      const at = (q: T.Vector3, h: number, f: number) => [
        q.x * f,
        h + Math.sin(q.x * 3 + q.z) * wobble,
        q.z * f,
      ]
      const a1 = at(a, top, outer),
        a2 = at(a, bottom, inner),
        b1 = at(b, top, outer),
        b2 = at(b, bottom, inner)
      v.push(...a1, ...b1, ...a2, ...b1, ...b2, ...a2)
    }
    mesh(g, geo(v), c)
  }
  band(0.001, -0.186, 1, 1.013, 0x74ba35)
  band(-0.18, -0.37, 1.013, 1.01, 0x499442)
  band(-0.36, -0.9, 1.008, 1.01, 0xb66235)
  band(-0.78, -1.16, 1.007, 1.043, 0xea9950)
  band(-1.04, -1.32, 1.027, 1.08, sand)
  band(-1.3, -1.36, 1.07, 1.108, 0xfff6bb)
  band(-1.35, -1.43, 1.1, 1.16, 0x80f5df, 0.024)
  for (const v of rim) {
    if (rng() > 0.48)
      stone(
        g,
        0xd68241,
        v.x * 1.018,
        -0.71,
        v.z * 1.023,
        0.18 + rng() * 0.35,
        0.45,
        rng() * 0.28 + 0.22,
      ).rotation.y = rng() * 6
    if (rng() > 0.36)
      stone(
        g,
        rng() > 0.44 ? 0x8ed542 : 0x62b634,
        v.x,
        -0.09,
        v.z,
        0.44 + rng() * 0.44,
        0.215,
        0.44,
      ).rotation.y = rng() * 6
  }
}
function sea(world: Part, lava: boolean, bay: boolean) {
  const water = new T.Mesh(
    new T.PlaneGeometry(110, 110),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 v;
      void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float time;
      float hash(vec2 a){return fract(sin(dot(a,vec2(45.31,96.33)))*4753.9);}
      void main(){
        vec2 q=v*vec2(.84,1.11);
        float d=length(q)+.43*sin(q.x*1.64+time*.77+sin(q.y))+.29*cos(q.y*2.);
        float t=smoothstep(9.2,18.,d);
        vec3 color=mix(${lava ? 'vec3(1.,.47,.145),vec3(.65,.092,.25)' : bay ? 'vec3(.162,.889,.909),vec3(.055,.486,.805)' : 'vec3(.17,.917,.823),vec3(.057,.639,.817)'},t);
        color+=.014*sin(q.x+q.y*3.+sin(q.x*2.+time))+.019*sin(q.y*5.+sin(q.x*3.5+time*1.51));
        vec2 b=v*vec2(.67,.81);b.x+=.16*sin(time*1.3+b.y*1.4);
        float h=hash(floor(b)),m=.5+.5*sin(time*1.45+38.*h);
        vec2 f=abs(fract(b)-.5+vec2(h-.5,.5-h)*.53);
        float wave=(1.-smoothstep(.023,.038,length(f*vec2(.16,1.))))*smoothstep(.27,.94,m);
        float blink=(1.-smoothstep(.03,.076,sqrt(f.x)+sqrt(f.y)-.392*m))*step(.6,h);
        gl_FragColor=vec4(mix(color,vec3(1.),max(wave*.65,blink)),1.);
      }`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = -1.411
  world.add(water)
  return water.material.uniforms.time
}

const greens = [0x006b4a, 0x008854, 0x0fa943, 0x54c832, 0x8ddb25, 0xb3e735]
const rocks = [0x766765, 0x93807a, 0xb79071, 0x846d68, 0xab9083]
function frond(
  g: Part,
  c: number,
  x: number,
  y: number,
  z: number,
  a: number,
  l: number,
  h: number,
  bend: number,
  width: number,
) {
  const v: number[] = [],
    idx: number[] = []
  for (let k = 0; k <= 5; k++) {
    const t = k / 5,
      r = Math.sin(t * 2.9 + 0.14) ** 0.7 * width * (k === 5 ? 0.084 : 1)
    const level = h * t + Math.sin(t * 3.14) * bend
    v.push(-r, level - r * 0.39, t * l, r * 0.042, level, t * l, r, level - r * 0.48, t * l)
    const i = k * 3
    if (k) idx.push(i - 3, i, i - 2, i - 2, i, i + 1, i - 2, i + 1, i - 1, i - 1, i + 1, i + 2)
  }
  const shape = geo(v, idx).toNonIndexed()
  shape.computeVertexNormals()
  mesh(g, shape, c, x, y, z).rotation.y = a
}
function fern(g: Part, rng: () => number, x: number, z: number, s: number, y = 0) {
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4 + rng() * 0.63
    frond(
      g,
      greens[j < 4 ? j % 3 : 2 + (j % 4)],
      x,
      y,
      z,
      a,
      (0.94 - j * 0.084) * s,
      (rng() * 0.34 + j * 0.088) * s,
      0.34 * s,
      0.174 * s,
    )
  }
}
function palm(g: Part, rng: () => number, x: number, z: number, s: number, y = 0) {
  const lean = (rng() > 0.5 ? 1 : -1) * s * 0.58
  for (let j = 0; j < 7; j++) {
    const at = (t: number) => vec(x + lean * t * t, y + t * s * 2.88, z + 0.19 * t * s)
    rod(
      g,
      j % 2 ? 0x91512b : 0xae6733,
      at(j / 7),
      at((j + 1.17) / 7),
      (0.265 - j * 0.017) * s,
      (0.22 - j * 0.017) * s,
      8,
    )
  }
  const q = x + lean
  for (let i = 0; i < 12; i++) {
    const h = i < 7 ? -0.75 : 0.19
    frond(
      g,
      greens[i < 7 ? 1 + (i % 3) : 3 + (i % 3)],
      q,
      y + 2.88 * s,
      z + 0.19 * s,
      i * 2.4,
      (i < 7 ? 1.72 : 1.29) * s,
      (h + rng() * 0.48) * s,
      0.63 * s,
      s * 0.394,
    )
  }
  for (const i of [-1, 0, 1])
    stone(g, 0x914421, q + i * 0.244 * s, y + (2.82 - Math.abs(i) * 0.14) * s, z + 0.36 * s, 0.21 * s)
  fern(g, rng, x, z, 0.81 * s, y)
}
function flower(g: Part, x: number, z: number, s: number, t: number) {
  const c = [0xff4775, 0xffca09, 0xff7044, 0xfffada][t % 4]
  for (let k = 0; k < 5; k++) {
    const a = (tau * k) / 5
    stone(
      g,
      c,
      x + Math.sin(a) * s * 0.14,
      s * 0.28,
      z + Math.cos(a) * s * 0.14,
      s * 0.113,
      s * 0.087,
      s * 0.15,
    ).rotation.y = a
  }
  stone(g, t === 1 ? 0xff7926 : 0xffdc39, x, s * 0.357, z, s * 0.11)
}
function grass(g: Part, x: number, z: number, s: number) {
  for (const i of [-1, 0, 1])
    rod(
      g,
      i === 0 ? 0xc4ed37 : 0x79bd24,
      vec(x, 0, z),
      vec(x + 0.146 * i * s, s * (0.254 - Math.abs(i) * 0.08), z + i * s * 0.045),
      s * 0.047,
      0,
      4,
    )
}
function pennant(g: Part, x: number, y: number, z: number, c: number, side: number, egg = false) {
  cyl(g, 0x692e18, x, y + 1.47, z, 0.057, 0.083, 3.04)
  ball(g, 0xffdb58, x, y + 3.04, z, 0.109)
  const pole = group(g, x, y + 2.39, z)
  pole.rotation.y = side * 0.28
  const v = [
    0,
    0.48,
    0,
    1.16 * side,
    0.37,
    0.19,
    0.93 * side,
    0,
    0.151,
    1.16 * side,
    -0.44,
    0.19,
    0,
    -0.418,
    0,
  ]
  mesh(pole, geo(v, [0, 1, 2, 2, 4, 0, 2, 3, 4]), c)
  if (egg) ball(pole, 0xffface, side * 0.534, 0.018, 0.094, 0.214, 0.298, 0.057)
  else {
    ball(pole, 0xfff3d1, side * 0.55, 0.06, 0.111, 0.253, 0.246, 0.041)
    box(pole, 0xfff3d1, side * 0.549, -0.135, 0.109, 0.27, 0.189, 0.062)
    for (const i of [-1, 1])
      ball(pole, 0x521c2a, side * 0.56 + i * 0.104, 0.051, 0.154, 0.066, 0.075, 0.037, 8)
  }
}
function cave(g: Part, x: number, z: number, angle: number) {
  const c = group(g, x, 0, z)
  c.rotation.y = angle
  ball(c, 0x291934, 0, 0.59, -0.24, 1.63, 1.57, 0.824, 12)
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.505
    const X = Math.sin(a),
      Y = Math.cos(a)
    stone(c, rocks[(i + 3) % 4], X * 1.52, Y * 1.91 + 0.16, 0.06, 0.78, 0.83, 0.963).rotation.z = -a
    if (Math.abs(i) < 3)
      stone(c, greens[2 + (i % 3)], X * 1.7, Y * 2.16 + 0.5, 0.065, 0.92, 0.38, 0.998).rotation.z = -a * 0.81
    if (i % 2)
      rod(c, 0xffecb6, vec(X * 1.43, Y * 1.83 + 0.18, 0.63), vec(X * 1.256, Y * 1.47 + 0.08, 0.63), 0.152, 0)
  }
  pennant(c, 1.52, 0.78, 0.648, 0xff3745, 1)
}
function hatchery(g: Part, x: number, z: number) {
  const nest = group(g, x, 0, z)
  for (let i = 0; i < 15; i++) {
    const a = (i * tau) / 15
    frond(nest, greens[1 + (i % 5)], 0, 0.12, 0, a, 2.075, 0.11, 0.29, 0.44)
  }
  basket(nest, 1.82)
  pennant(nest, 1.38, 0.04, -1.09, 0x2496fd, 1, true)
}
export function island(world: Part, level: Level) {
  const lava = level.biome === 'lava',
    bay = level.biome === 'bay'
  const rng = seed(lava ? 206 : bay ? 1633 : 1593),
    rand = (n: number) => Math.floor(rng() * n)
  const time = sea(world, lava, bay)
  const { shade, fill } = ground(world, level)
  const land = group(world),
    g = group(world)
  coast(land)
  for (let j = 0; j < 2; j++) {
    const q = level.paths[j].at(0)
    const out = level.paths[j].at(1.94)
    const facing = Math.atan2(out.x - q.x, out.z - q.z)
    cave(g, q.x, q.z, !lava && !bay ? (j ? 0.36 : 0.72) : facing * 0.78)
    shade(q.x, q.z, 3.18, 1)
  }
  const home = level.home
  hatchery(g, home.x, home.z)
  shade(home.x, home.z, 2.84, 0.88)
  for (const path of level.paths)
    for (let j = 0; j < 39; j++) {
      const q = path.at(rng() * (path.length - 1.4) + 1.4, (rng() > 0.5 ? -1 : 1) * (0.896 + rng() * 0.39))
      const r = rng() * 0.123 + 0.042
      stone(land, j % 3 ? 0xf8d091 : 0xe5a657, q.x, 0.015, q.z, r, r * 0.39, r * 0.88).rotation.y =
        rng() * tau
    }
  // The spring and its terrace.
  const X = -5.74,
    Z = -5.58
  let cycle: (t: number) => void
  if (lava) {
    cycle = volcano(world, g, level)
  } else if (bay) {
    cycle = lagoon(world, g, level, fill)
  } else {
    shade(X, Z, 3.39)
    for (const [dx, dz, w, h] of [
      [-1.96, -0.88, 1.06, 2.48],
      [-0.74, -1.62, 1.25, 3.24],
      [0.84, -1.87, 1.39, 3.37],
      [1.91, -1.51, 0.85, 1.84],
      [-1.49, -0.48, 0.73, 1.32],
      [1.28, -0.7, 0.73, 1.59],
    ]) {
      const o = group(g, X + dx, 0, Z + dz)
      o.rotation.y = rng() * 0.73
      cyl(o, rocks[rand(4)], 0, h * 0.44, 0, w * 0.86, w * 1.11, h, 7)
      cyl(o, 0x388949, 0, h * 0.955, 0, w * 0.87, w * 0.916, 0.23, 7)
      cyl(o, 0x86d335, 0, h * 0.955 + 0.15, 0, w * 0.766, w * 0.887, 0.168, 7)
      fern(o, rng, -0.2, 0, 0.75, h + 0.06)
      shade(X + dx, Z + dz, 1.5 * w)
    }
    flat(land, X, Z, 1.82, 1.91, 0x30acb5, 0.019)
    flat(land, X, Z + 0.28, 1.56, 1.51, 0x44dfea, 0.04)
    for (let i = 0; i < 8; i++) {
      const z = Z - 0.885 + 0.012 * i
      box(g, i % 2 ? 0x4acee9 : 0x6be5ef, X - 0.628 + i * 0.181, 1.66, z, 0.193, 3.32, 0.38)
      box(g, 0x8cefed, X - 0.628 + i * 0.181, 3.29, z - 0.36, 0.199, 0.129, 0.95)
    }
    for (let i = 0; i < 18; i++) {
      const a = (i * tau) / 18
      stone(
        g,
        rocks[i % 5],
        X + Math.sin(a) * 1.76,
        0.122,
        Z + Math.cos(a) * 1.86,
        0.28 + rng() * 0.34,
        0.27 + rng() * 0.22,
        0.357,
      )
    }
    for (let i = 0; i < 14; i++) {
      const r = 0.14 + rng() * 0.3
      stone(
        g,
        i % 3 ? 0xceffff : 0x87eff6,
        X + 0.94 * Math.sin(i * 2.4),
        0.22,
        Z - 0.68 + rng() * 0.74,
        r,
        r,
        r,
      )
    }
    const foam = group(world)
    for (let i = 0; i < 9; i++)
      box(foam, 0xbcfaff, X - 0.59 + i * 0.147, 0, Z - 0.575, 0.05 + (i % 2) * 0.05, 0.22, 0.056)
    const ripple = group(world)
    hoop(ripple, 0xc1fffa, 0, 0, 0, 1, 0.035, 22)
    bake(ripple, false)
    const falls = bake(foam, false)
    falls.frustumCulled = false
    const points = falls.geometry.attributes.position
    const original = new Float32Array(points.array)
    cycle = (t: number) => {
      for (let i = 0; i < points.count; i++) {
        const j = Math.round((points.getX(i) - X + 0.59) / 0.147)
        const y = 3.21 - ((t * 3.8 + j * 2.27) % 2.91)
        points.setY(i, y + original[i * 3 + 1] * 1.56)
      }
      points.needsUpdate = true
      ripple.position.set(X, 0.094, Z - 0.07)
      ripple.scale.setScalar(0.723 + ((t * 0.96) % 0.62))
    }
  }
  // Cluster plants along the skyline and in front of the coast.
  const trees = [
    [-11.52, -0.33, 1.15],
    [-11.32, 1.32, 0.73],
    [-9.24, -5.86, 1.16],
    [-7.76, -5.95, 0.73],
    [-2.44, -7.54, 0.89],
    [-0.81, -7.24, 0.64],
    [8.33, -5.21, 1.18],
    [10.13, -5.37, 0.79],
    [10.99, -2.39, 0.98],
    [11.3, 1.05, 0.69],
    [-9.37, 5.02, 1.11],
    [-7.63, 5.85, 0.714],
    [0.16, 7.32, 0.71],
    [8.97, 6.65, 0.668],
  ]
  for (const [x, z, r] of trees) {
    if (dist(home, p(x, z)) < 3.62) continue
    if (
      (lava || bay) &&
      (!free(x, z) ||
        nearest(level, { x, z }).distance < 1.45 + r ||
        level.sites.some((o) => dist(o, { x, z }) < 1.53 + r))
    )
      continue
    if (lava) fungus(g, x, z, r)
    else palm(g, rng, x, z, bay && x < -10 ? r * 0.747 : r)
    shade(x, z, r * 2)
  }
  function free(x: number, z: number) {
    const q = p(x, z)
    return (
      (!bay || !level.zones.some((o) => dist(o, q) < 2.464)) &&
      nearest(level, q).distance > 1.56 &&
      !level.sites.some((o) => dist(o, q) < 1.39) &&
      dist(q, home) > 2.54 &&
      (bay ? dist(q, p(0, -6.76)) > 2.74 : dist(q, p(X, Z)) > 1.96)
    )
  }
  for (let i = 0; i < 270; i++) {
    const j = rand(rim.length),
      v = rim[j],
      u = 0.772 + rng() * 0.213
    const x = v.x * u,
      z = v.z * u
    if (!free(x, z)) continue
    const r = 0.258 + rng() * 0.64
    if (i % 4 === 0) {
      stone(g, rocks[rand(5)], x, r * 0.35, z, r, r * 0.89, r * 0.877).rotation.y = rng() * tau
      if (i % 8 === 0) stone(g, greens[rand(3) + 2], x, r * 0.984, z, r * 0.8, r * 0.358, r * 0.694)
    } else if (i % 3 === 0) {
      stone(g, greens[rand(4)], x, r * 0.26, z, r, r * 0.94, r * 0.878).rotation.y = rng() * tau
    } else if (lava && i % 5 === 1) crystal(g, x, z, r * 1.48)
    else if (bay && i % 5 === 1) coral(g, x, z, r * 1.18)
    else fern(g, rng, x, z, r * 1.26)
    shade(x, z, r * 1.69)
  }
  for (let i = 0; i < 100; i++) {
    const x = rng() * 21.84 - 10.92,
      z = rng() * 14 - 7
    if (!free(x, z)) continue
    if (lava && i % 2 === 0) crystal(g, x, z, 0.57 + rng() * 0.67)
    else if (bay && i % 2 === 0) coral(g, x, z, 0.74)
    else if (i % 2 === 0) fern(g, rng, x, z, 0.39 + rng() * 0.49)
    if (i % 5 === 0) {
      stone(g, rocks[i % 4], x, 0.21, z, 0.52, 0.443, 0.55)
      shade(x, z, 0.93)
    }
    for (let j = 0; j < 3; j++) {
      const a = x + Math.sin(j * 2.4) * 0.406,
        b = z + Math.cos(j * 2.4) * 0.36
      grass(g, a, b, 1.34)
      shade(a, b, 0.436, 0.33)
      if (i % 5 && i % 3) flower(g, a, b, 0.573 + 0.49 * rng(), i)
    }
  }
  for (let j = 0; j < 330; j++) {
    const x = rng() * 23 - 11.5,
      z = rng() * 14 - 7
    if (nearest(level, p(x, z)).distance < 1.18 || bay) continue
    grass(land, x, z, 0.53 + rng() * 0.83)
    fill('#57993188', x, z, 0.146, 0.049)
  }
  // Rib fossils on the little ridge
  if (!bay)
    for (const [x, z, yaw] of [
      [-10.71, 3.18, -0.89],
      [7.63, -3.17, 0.494],
    ]) {
      if (lava && !free(x, z)) continue
      const f = group(g, x, 0, z)
      f.rotation.y = yaw
      for (let i = -2; i <= 2; i++) {
        const r = 0.43 - 0.028 * i * i
        const arch = new T.TorusGeometry(r, 0.083, 6, 8, Math.PI)
        mesh(f, arch, 0xffebbf, 0, 0, 0.34 * i)
        stone(f, 0xfff8d3, 0, r, i * 0.34, 0.141)
      }
    }
  // A few small offshore outcrops frame the play space.
  for (const [x, z, r] of [
    [-16, 4, 1.3],
    [15, -4.32, 1.27],
    [16.72, -1.35, 0.48],
    [-13, 7.87, 0.52],
    [13.14, 8.09, 0.58],
    [-15.89, -5, 0.72],
    [-10, 11, 0.6],
    [8, -12.35, 0.62],
    [1, 12.14, 0.86],
  ]) {
    flat(land, x, z, r * 1.43, r * 1.22, lava ? 0xffbc23 : 0x74f4df, -1.371)
    flat(land, x, z, r * 1.24, r, lava ? 0xff6c21 : 0xfff5bb, -1.352)
    stone(g, rocks[rand(4)], x, -1.17, z, r, r * 0.818, r)
    stone(g, rocks[rand(4)], x + r * 0.8, -1.23, z + r * 0.426, r * 0.466, r * 0.495, r * 0.46)
    if (r > 1) {
      stone(g, 0x68be3b, x, -0.46, z, r * 0.855, 0.457, r * 0.862)
      if (lava) crystal(g, x, z, 1.33)
      else palm(g, rng, x, z, 0.858, -0.21)
    }
  }
  if (lava || bay) {
    const from = [
      ...greens,
      ...rocks,
      0x74ba35,
      0x499442,
      0xb66235,
      0xea9950,
      sand,
      0xfff6bb,
      0x80f5df,
      0xd68241,
      0x8ed542,
      0x62b634,
      0x79bd24,
      0xc4ed37,
      0x68be3b,
    ]
    const to = lava
      ? [
          0x341643, 0x602557, 0xae3063, 0xd94156, 0xff7829, 0xffb52e, 0x433152, 0x6b496c, 0x905369, 0x594065,
          0x645373, 0x9c4d6f, 0x712e48, 0x51345e, 0x41203e, 0x9d3030, 0xff8435, 0xffbe27, 0x572746, 0x965674,
          0xa1325c, 0xc43542, 0xff9f30, 0xa44163,
        ]
      : [
          0x006763,
          0x00a092,
          0x00b867,
          0x50d845,
          0x7be83d,
          0xbee82b,
          0x837e93,
          0x987f91,
          0xd69877,
          0x997471,
          0xdb9d8d,
          0xffd677,
          0xfbbf64,
          0xd5945b,
          0xf0c376,
          sand,
          0xffffd9,
          0x95f8e2,
          0xe8a466,
          0xffdf96,
          0xfbc56c,
          0x79bd24,
          0xc4ed37,
          0x68be3b,
        ]
    for (const layer of [land, g])
      layer.traverse((obj) => {
        const i = from.indexOf(obj.userData.c)
        if (i >= 0) obj.userData.c = to[i]
      })
  }
  // Small butterflies hover by the flowers and bank through a figure eight.
  const butterflies = [
    [-5.72, 1.96],
    [5.97, -3.4],
    [-0.17, 6.24],
  ].map(([x, z], j) => {
    const body = group(world)
    const wings = [-1, 1].map((side) => {
      const pivot = group(body)
      const c = [0xffea33, 0x2acfff, 0xff86c5][j]
      ball(pivot, 0x371944, side * 0.122, 0, 0.026, 0.147, 0.034, 0.199, 7)
      ball(pivot, c, side * 0.103, 0.024, 0.026, 0.111, 0.022, 0.151, 7)
      ball(pivot, c, side * 0.111, 0, -0.104, 0.103, 0.025, 0.112, 7)
      bake(pivot, false, false)
      return pivot
    })
    return { body, wings, x, z }
  })
  bake(land, false)
  bake(g)
  return (t: number) => {
    time.value = t
    cycle(t)
    butterflies.forEach(({ body, wings, x, z }, j) => {
      const a = t * (0.68 + j * 0.122) + j * 2.2
      body.position.set(
        x + Math.sin(a) * 1.51,
        0.71 + 0.386 * Math.cos(t * 1.6 + j),
        z + 0.756 * Math.sin(a * 2),
      )
      body.rotation.y = Math.atan2(Math.cos(a), Math.cos(2 * a))
      const flap = 0.411 + 0.776 * Math.sin(t * 17.3 + j)
      wings[0].rotation.z = -flap
      wings[1].rotation.z = flap
    })
  }
}
