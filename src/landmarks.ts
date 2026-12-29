import { CircleGeometry, Mesh, MeshBasicMaterial } from 'three'
import { crater, EVENT_WARNING, type Surprise } from './surprises'
import { shade, bake, ball, box, cyl, group, hoop, rod, stone, tau, vec, type Part } from './shapes'
import { seed, type Level } from './levels'

export function crystal(g: Part, x: number, z: number, s: number) {
  const o = group(g, x, 0, z)
  o.rotation.y = x + z
  for (const i of [-1, 1, 0]) {
    const cluster = group(o, i * 0.2 * s, 0, 0)
    cluster.rotation.z = -i * 0.55
    const h = s * (i === 0 ? 1.15 : 0.735)
    cyl(cluster, i ? 0xb14fe9 : 0xff609a, 0, h * 0.36, 0, 0.19 * s, 0.235 * s, h * 0.78, 5)
    cyl(cluster, i ? 0xeaa0ff : 0xffb08d, 0, h * 0.92, 0, 0.009, 0.19 * s, h * 0.34, 5)
  }
}
export function fungus(g: Part, x: number, z: number, s: number) {
  for (const i of [0, 1, -1]) {
    const o = group(g, x + s * i * 0.56, 0, z + 0.15 * i * s)
    const h = s * (i === 0 ? 1.73 : 0.928)
    o.rotation.z = i * -0.276
    cyl(o, 0xb87f81, 0, h * 0.476, 0, 0.187 * s, 0.277 * s, h * 0.977, 7)
    hoop(o, 0xffcc64, 0, h * 0.86, 0, 0.196 * s, 0.056 * s, 9)
    const r = i ? 0.486 * s : 0.813 * s
    cyl(o, 0xffc756, 0, h, 0, r, 0.759 * r, 0.184 * s, 9)
    cyl(o, i ? 0xff7e1c : 0xf83747, 0, h + r * 0.353, 0, 0.486 * r, r, r * 0.677, 9)
    stone(o, 0xffdbc6, 0, h + 0.684 * r, 0, r * 0.48, r * 0.087, r * 0.47)
    for (let k = 0; k < 6; k++) {
      const a = (k * tau) / 6
      stone(
        o,
        0xffeda3,
        r * 0.683 * Math.sin(a),
        h + r * 0.396,
        r * 0.683 * Math.cos(a),
        0.118 * s,
        0.13 * s,
        0.11 * s,
      )
    }
  }
}
export function volcano(world: Part, g: Part, level: Level) {
  const rng = seed(382),
    { x, z } = crater
  const cone = group(g, x, 0, z)
  cyl(cone, 0x4a3546, 0, 1.35, 0, 1.32, 2.95, 2.76, 11)
  cyl(cone, 0x704057, 0, 2.74, 0, 1.05, 1.43, 0.69, 11)
  cyl(cone, 0xc92f41, 0, 3.09, 0, 1.14, 1.06, 0.252, 11)
  cyl(cone, 0xff7029, 0, 3.25, 0, 1.098, 1.148, 0.134, 11)
  cyl(cone, 0xffda34, 0, 3.34, 0, 0.923, 1.08, 0.072, 11)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    const at = (h: number, k = 0) =>
      vec(
        (1.094 + h * 0.61 + k) * Math.sin(a + 0.027 * h),
        3.24 - h,
        (1.094 + h * 0.61 + k) * Math.cos(a + 0.027 * h),
      )
    const length = rng() * 2 + 0.84
    rod(cone, 0xff3919, at(0.02), at(length), 0.246, 0.139, 7)
    rod(cone, 0xffb723, at(0, 0.14), at(length, 0.082), 0.118, 0.085, 7)
    stone(cone, 0x514259, 3 * Math.sin(a), 0.448, 2.71 * Math.cos(a), 0.67, 0.909, 0.69)
  }
  for (const { x, z } of level.zones) {
    const v = group(g, x, 0, z)
    for (let i = 0; i < 10; i++)
      stone(
        v,
        i % 2 ? 0x65404f : 0x45334e,
        0.81 * Math.sin((i * tau) / 10),
        0.07,
        0.81 * Math.cos((i * tau) / 10),
        0.298,
        0.22,
        0.314,
      )
    cyl(v, 0xbd232d, 0, 0.052, 0, 0.86, 0.89, 0.104)
    cyl(v, 0xff4a16, 0, 0.11, 0, 0.624, 0.761, 0.048)
    hoop(v, 0xffb31c, 0, 0.146, 0, 0.52, 0.07)
  }
  const smoke = Array.from({ length: 6 }, (_, i) => {
    const m = group(world)
    stone(m, i % 2 ? 0xb88694 : 0x886375, 0, 0, 0, 0.68, 0.79, 0.68)
    bake(m, false, false)
    return m
  })
  const sparks = Array.from({ length: 4 }, (_, i) => {
    const m = group(world)
    for (const q of level.zones)
      stone(m, i % 2 ? 0xffd040 : 0xff7121, q.x + rng() - 0.5, 0.12, q.z + rng() - 0.5, 0.166, 0.19, 0.15)
    bake(m, false)
    return m
  })
  return (t: number) => {
    smoke.forEach((m, i) => {
      const f = (t * 0.34 + i / 6) % 1
      m.scale.setScalar((0.33 + f * 1.43) * Math.min(1, (1 - f) * 6))
      m.position.set(
        x + f * 1.53 + 0.391 * Math.sin(t + i * 2),
        3.44 + f * 3.65,
        z + 0.168 * Math.cos(t + i * 2),
      )
      m.rotation.y = t * 0.46 + i
    })
    sparks.forEach((m, i) => (m.position.y = Math.abs(Math.sin(t * 2 + i * 0.79)) * (0.236 + i * 0.069)))
  }
}
export function coral(g: Part, x: number, z: number, s: number) {
  const o = group(g, x, 0, z)
  o.rotation.y = Math.sin(x) * 1.238
  const c = Math.sin(x + z) > 0.02 ? 0xff715d : 0xff579f
  for (let i = -2; i <= 2; i++) {
    const h = (1.134 - Math.abs(i) * 0.227) * s,
      top = vec(i * s * 0.304, h, (i % 2) * s * 0.27)
    const base = vec(i * s * 0.288, h * 0.556, (i % 2) * s * 0.24)
    rod(o, c, vec(0, 0.041, 0), base, s * 0.135, s * 0.104)
    rod(o, c, base, top, s * 0.111, s * 0.085)
    stone(o, 0xffb79a, top.x, top.y, top.z, 0.107 * s)
  }
}
export function lagoon(
  world: Part,
  g: Part,
  level: Level,
  fill: (color: string, x: number, z: number, w: number, h: number, a?: number) => void,
) {
  const rng = seed(671)
  const surf = group(world)
  for (const { x, z } of level.zones) {
    const o = group(g, x, 0, z)
    fill('#f5b25c', x, z, 2.189, 2.381)
    fill('#fffbd5', x, z, 2.02, 2.281)
    fill('#23d5d4', x, z, 1.945, 2.18)
    fill('#139cc6', x, z, 1.644, 1.84)
    for (let k = 0; k < 12; k++) {
      const left = (k - 5.5) * 0.357
      box(o, k % 2 ? 0xcb6b30 : 0xef9848, left, 0.081, 0, 0.353, 0.15, 2.096 + rng() * 0.12).rotation.y =
        rng() * 0.036
      for (const i of [-1, 1]) cyl(o, 0x754333, left, 0.168, i * 0.817, 0.046, 0.048, 0.04, 7)
    }
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        cyl(o, 0x773f2c, i * 1.89, 0.337, j * 1.024, 0.128, 0.14, 0.685)
        cyl(o, 0xffce78, i * 1.89, 0.655, j * 1.024, 0.135, 0.135, 0.082)
        hoop(o, 0xebba6d, i * 1.89, 0.505, j * 1.024, 0.142, 0.04, 9)
      }
      rod(o, 0xeaba64, vec(i * 1.89, 0.495, -1.024), vec(0, 0.291, -1.024), 0.048)
      rod(o, 0xeaba64, vec(i * 1.89, 0.495, 1.024), vec(0, 0.291, 1.024), 0.048)
      coral(g, x + 1.477 * i, z + 1.517 * i, 0.672)
    }
    for (let i = 0; i < 9; i++)
      box(
        surf,
        0x9efbff,
        x + rng() * 1.88 - 0.945,
        0.063,
        z + (1.13 + rng() * 0.775) * (i % 2 ? 1 : -1),
        0.153 + rng() * 0.346,
        0.018,
        0.054,
      )
  }
  // A small islet with a pearl in its shell.
  const x = 0,
    z = -6.76
  fill('#fffbdd', x, z, 3.014, 2.637)
  fill('#58e8d6', x, z, 2.876, 2.519)
  fill('#19bed6', x, z, 2.53, 2.253)
  const shell = group(g, x, 0, z)
  shell.rotation.y = 0.42
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.33
    const m = ball(
      shell,
      i % 2 ? 0xff879a : 0xffb19b,
      Math.sin(a) * 0.871,
      Math.cos(a) * 0.814 + 0.412,
      -0.612,
      0.367,
      1.067,
      0.29,
      8,
    )
    m.rotation.z = -a
    ball(shell, 0xffb586, Math.sin(a) * 0.815, 0.145, Math.cos(a) * 0.855, 0.46, 0.17, 0.725, 9).rotation.y =
      a
  }
  ball(shell, 0xfff7f2, 0, 0.842, 0.239, 0.717)
  for (const i of [-1, 1]) {
    coral(g, x + i * 1.976, z, 0.861)
    stone(g, 0xffcd98, x + i * 1.67, 0.17, z + 1, 0.523, 0.53, 0.55)
  }
  bake(surf, false)
  return (t: number) => {
    surf.position.x = Math.sin(t * 1.96) * 0.22
  }
}

// Reuse one prop per island. The simulation owns the footprint and the
// clock, so the warning, the toy and any contact agree at both speeds.
export function hazardProp(world: Part, biome: Level['biome']) {
  const prop = group(world)
  prop.visible = false
  if (biome === 'bay') {
    const pool = new Mesh(
      new CircleGeometry(1, 48),
      new MeshBasicMaterial({
        color: 0x13d7ef,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
      }),
    )
    pool.rotation.x = -Math.PI / 2
    prop.add(pool)
    const edge = group(prop)
    for (let i = 0; i < 34; i++) {
      const a = (i * tau) / 34
      const r = 0.96 + 0.021 * Math.sin(a * 7)
      ball(
        edge,
        i % 3 ? 0xb9ffff : 0x5df4ed,
        r * Math.sin(a),
        0,
        r * Math.cos(a),
        0.11,
        0.058,
        0.057,
        7,
      ).rotation.y = a
      if (i % 2)
        ball(
          edge,
          0xeaffff,
          0.81 * Math.sin(a),
          0.016,
          0.81 * Math.cos(a),
          0.079,
          0.018,
          0.024,
          6,
        ).rotation.y = a
    }
    bake(edge, false, false)
    const foam = group(prop)
    for (let i = 0; i < 15; i++) {
      const a = 2.4 * i,
        r = 0.23 + 0.14 * (i % 4)
      ball(foam, 0x93fcff, r * Math.sin(a), 0.012, r * Math.cos(a), 0.096, 0.017, 0.021, 6).rotation.y = a
    }
    bake(foam, false, false)
    return (s?: Surprise) => {
      prop.visible = !!s?.visible && s.age >= 0
      if (!prop.visible || !s) return
      prop.position.set(s.center.x, 0.145 + Math.sin(s.age * 7) * 0.024, s.center.z)
      prop.scale.set(s.radius, 1.8, s.radius)
      edge.rotation.y = -s.age * 0.31
      foam.rotation.y = s.age * 0.79
    }
  }
  const fire = biome === 'lava'
  const rock = group(prop)
  stone(rock, fire ? 0xffab0d : 0x76606b, 0, 0, 0, 0.89, 0.89, 0.89, 1)
  for (let i = 0; i < 15; i++) {
    const y = 1 - (2 * (i + 0.5)) / 15,
      r = Math.sqrt(1 - y * y),
      a = 2.4 * i
    const c = fire ? (i % 3 ? 0xc43325 : 0x672e45) : i % 3 ? 0x948283 : 0xc2a07b
    stone(rock, c, 0.69 * r * Math.cos(a), 0.69 * y, 0.69 * r * Math.sin(a), 0.295, 0.299, 0.271)
  }
  if (!fire) {
    for (let i = 0; i < 8; i++) {
      const x = Math.cos(i * 2.4) * 0.5,
        z = Math.sin(i * 2.4) * 0.5
      stone(rock, i % 2 ? 0x6bb830 : 0x98d744, x, 0.683, z, 0.38, 0.34, 0.36)
    }
    for (const j of [-1, 0, 1])
      ball(rock, 0xa9d82a, j * 0.19, 1, 0, 0.104, 0.273, 0.138, 7).rotation.z = -j * 0.86
  }
  bake(rock, false)
  const shadow = shade(prop, 0, 0, 1.35, 1.19, 0.61, 0.09)
  const flecks = Array.from({ length: fire ? 10 : 6 }, (_, i) => {
    const g = group(prop)
    stone(g, fire ? (i % 3 ? 0xffdd37 : 0xff6419) : i % 2 ? 0xffe6ba : 0xdbac71, 0, 0, 0, 1)
    bake(g, false, false)
    return g
  })
  return (s?: Surprise) => {
    prop.visible = !!s?.visible && (fire ? s.age < 0 : s.age >= 0)
    if (!prop.visible || !s) return
    const f = fire ? 1 + s.age / EVENT_WARNING : s.fraction
    const scale = fire ? 0.75 * Math.min(1, f * 7) : Math.min(1, f * 12, (1 - f) * 10)
    prop.position.set(s.center.x, 0, s.center.z)
    rock.scale.setScalar(scale)
    if (fire) {
      // A low ballistic arc stays in frame above the volcano on phones.
      const offset = (u: number) =>
        vec(
          (crater.x - s.center.x) * (1 - u),
          3.32 - 2.85 * u + 7.3 * u * (1 - u),
          (crater.z - s.center.z) * (1 - u),
        )
      rock.position.copy(offset(f))
      rock.rotation.set(3.2 * f, 5.7 * f, 0)
      shadow.position.x = rock.position.x
      shadow.position.z = rock.position.z
      shadow.material.opacity = 0.12 + 0.45 * f
      flecks.forEach((g, i) => {
        const u = f - 0.017 * (1 + i)
        g.position.copy(offset(Math.max(0, u)))
        g.position.z += Math.cos(i + f * 10) * 0.22
        g.position.x += Math.sin(i + f * 8) * 0.13
        g.scale.setScalar(u < 0 ? 0 : scale * (0.62 - i * 0.049))
      })
    } else {
      const next = s.at(f + 0.01)
      prop.rotation.y = Math.atan2(next.x - s.center.x, next.z - s.center.z)
      rock.rotation.x = (f * (s.level.paths[s.lane].length - 9.4)) / 0.88
      rock.position.y = scale * (0.9 + Math.abs(Math.sin(f * 33)) * 0.16)
      shadow.material.opacity = scale * 0.6
      flecks.forEach((g, i) => {
        const u = (f * 6 + i * 0.38) % 1
        g.position.set(
          (i % 2 ? 1 : -1) * (0.35 + 0.63 * u),
          0.08 + Math.sin(Math.PI * u) * 0.57,
          -0.46 - u * 1.53,
        )
        g.scale.setScalar((1 - u) * 0.34 * scale)
      })
    }
  }
}
