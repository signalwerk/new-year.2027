import { ball, bake, box, cyl, geo, group, hoop, mesh, rod, stone, tau, vec, type Part } from './shapes'
import { seed } from './levels'
const ivory = 0xfff1ca,
  ink = 0x26182d,
  dark = 0x593033
export const skins = [
  [0x20d4af, 0x087d87, 0x95f3af], // Triceratops
  [0xff8825, 0xde3924, 0xffce52],
  [0x519dff, 0x344ba7, 0x9aecff],
  [0xca72fe, 0x8339bf, 0xffb5ed],
  [0x82da38, 0x329c44, 0xcdff60],
  [0xa251d5, 0x56257a, 0xf98ff9],
  [0xf84f71, 0xad2348, 0xffac67],
  [0x665799, 0x392b69, 0xaaa2ed],
  [0xe94362, 0x7a2949, 0xff9343],
  [0xf75227, 0x862642, 0xffb14a],
  [0xd82f8d, 0x762054, 0xffb0d3],
  [0xaecb32, 0xef4734, 0xffc43b],
  [0xf774ad, 0x7c238e, 0xffd44a],
  [0x973a95, 0x56205e, 0xffba91],
]
function crown(g: Part, y: number, r: number) {
  const c = group(g, 0.02, y, -0.04)
  c.rotation.z = -0.12
  cyl(c, 0xffa515, 0, 0, 0, r, r * 0.9, 0.2)
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    const x = r * Math.sin(a),
      z = r * Math.cos(a)
    rod(c, 0xffdb28, vec(x * 0.8, 0, z * 0.8), vec(x * 1.2, 0.3, z * 1.2), r * 0.48, 0.025, 5)
    ball(c, 0xfff084, x * 1.2, 0.3, z * 1.2, 0.055)
  }
  stone(c, 0xff3557, 0, 0.02, r, 0.092)
}
function crest(g: Part, x: number, y: number, z: number, r: number, c: number) {
  ball(g, c, x, y, z, r * 0.36, r, r * 0.63, 9).rotation.x = -0.52
}
export type Toy = ReturnType<typeof toy>
export function toy(type: number, hat = 0, small = false) {
  const orb: typeof ball = small
    ? (g, c, x, y, z, w, h = w, d = w, n = 12) =>
        ball(g, c, x, y, z, w, h, d, Math.max(5, Math.round(n * 0.615)))
    : ball
  const [skin, trim, light] = skins[type],
    tri = type === 0,
    ank = type === 2,
    wing = type === 3 || type === 9,
    baby = type === 4,
    bad = (type >= 5 && type <= 10) || type === 13,
    heavy = type === 7
  const quad = tri || ank || heavy || type === 11
  const root = group(),
    body = group(root),
    torso = group(body),
    tail = group(body, 0, 0.65, -0.48)
  const head = group(body, 0, quad ? 1.06 : 1.27, quad ? 0.56 : 0.3)
  const skull = group(head),
    eyes = group(head, 0, 0.127, 0)
  const leg: Part[] = [],
    wings: Part[] = []
  const belly = bad ? 0xffc38f : ivory
  orb(torso, skin, 0, 0.7, 0, 0.53, 0.49, 0.79)
  orb(torso, belly, 0, 0.61, 0.23, 0.474, 0.434, 0.59)
  orb(torso, skin, 0, 0.92, 0.22, 0.42, 0.48, 0.44)
  // Flexing tail and its terminal club
  rod(tail, skin, vec(), vec(0, -0.04, -0.53), 0.34, 0.205)
  rod(tail, skin, vec(0, -0.04, -0.53), vec(0, 0.21, -1.04), 0.21, 0.03)
  if (type === 11) {
    for (const s of [-1, 1]) rod(tail, ivory, vec(0, 0.15, -0.88), vec(0.23 * s, 0.55, -0.99), 0.138, 0)
    for (let i = 0; i < 5; i++) {
      const o = stone(
        torso,
        i % 2 ? light : trim,
        0,
        1.35 - i * 0.106,
        0.16 - i * 0.21,
        0.132,
        0.521 - i * 0.035,
        0.284,
      )
      o.rotation.x = -0.237
    }
  }
  if (ank) {
    stone(tail, trim, 0, 0.18, -1, 0.3, 0.28, 0.32)
    for (const i of [-1, 1]) rod(tail, ivory, vec(i * 0.16, 0.18, -1), vec(i * 0.43, 0.19, -1), 0.13, 0)
  } else {
    crest(tail, 0, 0.17, -0.45, 0.15, trim)
    crest(tail, 0, 0.2, -0.73, 0.1, trim)
  }
  if (ank || heavy) {
    orb(torso, trim, 0, 0.88, -0.05, 0.625, 0.485, 0.83, 10)
    for (const z of [-0.55, -0.18, 0.21])
      for (const x of [-0.4, 0, 0.4]) {
        const y = 1.31 - Math.abs(x) * 0.45 - Math.abs(z) * 0.26
        rod(
          torso,
          ank ? 0xffca3a : ivory,
          vec(x, y - 0.07, z),
          vec(x * 1.48, y + 0.31, z - 0.11),
          0.16,
          0.012,
          6,
        )
      }
  } else for (let j = 0; j < 3; j++) crest(torso, 0, 1.18 - j * 0.09, -0.14 - j * 0.21, 0.16 - j * 0.02, trim)
  for (let i = 0; i < 2; i++) {
    const feet = group(root, 0, 0.61, 0)
    const sign = i ? 1 : -1
    const foot = (side: number, z: number) => {
      orb(feet, skin, side * 0.33, -0.22, z, 0.217, 0.33, 0.22, 9)
      orb(feet, skin, side * 0.33, -0.463, z + 0.08, 0.224, 0.16, 0.28, 9)
      for (let j = -1; j <= 1; j++)
        orb(
          feet,
          belly,
          side * 0.33 + j * 0.103,
          -0.5,
          z + 0.307 - Math.abs(j) * 0.015,
          0.055,
          0.06,
          0.061,
          7,
        )
    }
    foot(sign, quad ? -0.37 : 0)
    if (quad) foot(-sign, 0.44)
    else if (!wing) orb(torso, skin, sign * 0.48, 0.76, 0.37, 0.13, 0.145, 0.27, 9).rotation.x = 0.65
    if (wing) {
      const w = group(body, sign * 0.34, 0.9, 0)
      const v = [
        0, 0.12, 0.37, 0.58, 0.22, 0.28, 1.4, 0.09, -0.33, 0.82, -0.02, -0.31, 0.47, -0.02, -0.58, 0, 0, -0.5,
      ]
      for (let k = 0; k < v.length; k += 3) v[k] *= sign
      mesh(w, geo(v, [0, 1, 3, 1, 2, 3, 0, 3, 4, 0, 4, 5]), light)
      rod(w, trim, vec(0, 0.12, 0.37), vec(sign * 0.58, 0.22, 0.28), 0.105, 0.08)
      rod(w, trim, vec(sign * 0.58, 0.22, 0.28), vec(sign * 1.4, 0.09, -0.33), 0.09, 0.012)
      orb(w, ivory, sign * 0.58, 0.24, 0.29, 0.1)
      wings.push(w)
      bake(w)
    }
    leg.push(feet)
    bake(feet)
  }
  if (tri) {
    const frill = group(skull, 0, 0.16, -0.27)
    frill.rotation.x = -0.28
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.49
      orb(frill, trim, 0.663 * Math.sin(a), 0.68 * Math.cos(a), 0, 0.215, 0.217, 0.132, 10)
      orb(frill, light, 0.643 * Math.sin(a), 0.653 * Math.cos(a), 0.08, 0.129, 0.128, 0.082, 9)
    }
    orb(frill, skin, 0, 0, 0, 0.771, 0.765, 0.17, 16)
    for (const j of [-1, 0, 1]) {
      orb(frill, trim, j * 0.27, 0.59 - Math.abs(j) * 0.06, 0.115, 0.068, 0.084, 0.047, 9)
    }
  }
  if (type === 10) {
    for (let i = 0; i < 7; i++)
      orb(
        skull,
        0xffada1,
        Math.sin((i * tau) / 7) * 0.324,
        0.56,
        Math.cos((i * tau) / 7) * 0.324,
        0.216,
        0.146,
        0.216,
      )
    orb(skull, 0xffcb44, 0, 0.698, 0, 0.265, 0.177, 0.265)
  }
  if (type === 12) {
    orb(skull, trim, 0, 0.656, -0.29, 0.216, 0.19, 0.711).rotation.x = 0.48
    orb(skull, light, 0, 0.902, -0.847, 0.133, 0.145, 0.226).rotation.x = 0.48
  }
  if (type === 1 || baby || type === 6) {
    for (let j = 0; j < 3; j++) crest(skull, 0, 0.62 - j * 0.086, 0.03 - j * 0.235, 0.245 - 0.02 * j, trim)
  }
  if (wing) {
    rod(skull, trim, vec(0, 0.35, -0.17), vec(0, 0.67, -1), 0.3, 0)
    crest(skull, 0, 0.53, -0.19, 0.2, light)
  }
  orb(skull, skin, 0, 0, 0, 0.649, 0.598, 0.605, 16)
  if (ank) {
    orb(skull, trim, 0, 0.307, -0.04, 0.66, 0.38, 0.57, 12)
    for (const j of [-1, 0, 1])
      rod(
        skull,
        0xffd454,
        vec(j * 0.36, 0.51, -0.03),
        vec(j * 0.56, 0.86 - Math.abs(j) * 0.105, -0.14),
        0.14,
        0.014,
      )
  }
  if (heavy) orb(skull, 0xffdfa9, 0, 0.28, 0, 0.67, 0.41, 0.59)
  if (type === 13) {
    orb(skull, 0xffac12, 0, 0.41, -0.07, 0.62, 0.426, 0.619)
    orb(skull, 0xffd424, 0, 0.386, 0.05, 0.72, 0.095, 0.74)
    orb(skull, ink, 0, 0.54, 0.507, 0.202, 0.214, 0.084)
    orb(skull, 0xfffee8, 0, 0.54, 0.57, 0.137, 0.151, 0.061)
  }
  if (wing) {
    rod(skull, 0xff941a, vec(0, -0.18, 0.37), vec(0, -0.28, 1.28), 0.29, 0, 10)
    rod(skull, 0xffcc39, vec(0, -0.102, 0.37), vec(0, -0.22, 1.32), 0.328, 0, 10)
  } else {
    orb(skull, belly, 0, -0.296, 0.386, 0.478, 0.274, 0.434)
    orb(skull, dark, 0, -0.202, 0.483, 0.453, 0.188, 0.409, 24)
    if (!bad) orb(skull, 0xee6876, 0, -0.285, 0.814, 0.239, 0.049, 0.062, 16)
    orb(skull, bad ? light : skin, 0, -0.072, 0.465, 0.498, 0.246, 0.465, 24)
  }
  // The whole raiding party wears the same bandit mask and red knot.
  if (bad) {
    orb(skull, 0x382044, 0, 0.106, 0, 0.69, 0.228, 0.642, 16)
    orb(skull, 0xfe234a, 0.39, 0.23, -0.464, 0.185, 0.174, 0.146)
    for (const i of [0, 1])
      orb(
        skull,
        i ? 0xf72c41 : 0xc41845,
        0.49 + i * 0.17,
        0.33 - i * 0.21,
        -0.65,
        0.108,
        0.092,
        0.296,
      ).rotation.x = i ? 0.09 : 0.49
  }
  for (const s of [-1, 1]) {
    const face = group(eyes, s * (bad ? 0.5 : 0.472), 0, bad ? 0.431 : 0.39)
    face.rotation.y = s * 0.67
    if (bad) orb(face, 0xffdf7a, 0, 0.005, -0.02, 0.172, 0.201, 0.081, 12)
    orb(face, ink, 0, 0, 0, 0.133, 0.176, 0.068, 12)
    orb(face, 0xffffff, -0.035, 0.066, 0.058, 0.045, 0.05, 0.022, 9)
    orb(face, 0xd3c3ff, 0.043, -0.065, 0.061, 0.017, 0.019, 0.01, 7)
    if (bad) {
      const brow = group(skull, s * 0.475, 0.278, 0.461)
      brow.rotation.y = s * 0.71
      brow.rotation.z = s * 0.34
      orb(brow, ink, 0, 0, 0, 0.226, 0.068, 0.086)
      if (!heavy) rod(skull, ivory, vec(s * 0.283, -0.194, 0.81), vec(s * 0.3, -0.345, 0.86), 0.064, 0, 7)
    }
    if (!bad) orb(skull, 0xff9585, s * 0.533, -0.11, 0.333, 0.085, 0.044, 0.065, 9)
    for (let j = 0; j < 3; j++)
      orb(
        skull,
        light,
        s * (0.594 - j * 0.015),
        0.224 - (j % 2) * 0.111,
        -0.024 - j * 0.11,
        0.027,
        0.046 - j * 0.006,
        0.046 - j * 0.006,
        7,
      )
    if (!wing) orb(skull, tri ? trim : dark, s * 0.186, 0.055, 0.792, 0.044, 0.041, 0.047, 8)
    if (tri || heavy) {
      const start = vec(s * 0.34, 0.365, 0.263)
      rod(skull, ivory, start, vec(s * (heavy ? 0.88 : 0.47), 0.952, 0.63), 0.147, 0.008, 10)
    }
    if (ank) rod(skull, ivory, vec(s * 0.53, 0.13, -0.02), vec(s * 0.86, 0.25, -0.11), 0.13, 0)
  }
  if (tri) rod(skull, ivory, vec(0, 0.1, 0.712), vec(0, 0.444, 0.89), 0.127, 0.008)
  if (type === 8 || hat === 2) crown(skull, 0.655, 0.32)
  if (hat === 3) {
    // Wrap the shades round the brow so the side view still reads at toy scale.
    for (const s of [-1, 1]) {
      const lens = group(skull, 0.468 * s, 0.16, 0.423)
      lens.rotation.y = s * 0.719
      orb(lens, 0x201639, 0, 0, 0.056, 0.233, 0.191, 0.091)
      orb(lens, 0x483372, 0, 0.026, 0.088, 0.21, 0.144, 0.074)
      orb(lens, 0x9e76ee, -0.05, 0.074, 0.156, 0.032, 0.077, 0.016).rotation.z = -0.61
    }
    rod(skull, ink, vec(-0.36, 0.218, 0.582), vec(0.36, 0.218, 0.582), 0.038)
  }
  if (hat === 4) {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.5 - 1.5
      const o = group(skull, 0.551 * Math.sin(a), 0.49 + 0.09 * Math.cos(a * 2), 0.312 * Math.cos(a))
      o.rotation.y = a
      o.rotation.x = -0.62
      for (let j = 0; j < 5; j++)
        stone(
          o,
          [0xff5099, 0xffc714, 0xfffaf0][k % 3],
          Math.sin((j * tau) / 5) * 0.093,
          Math.cos((j * tau) / 5) * 0.093,
          0,
          0.082,
          0.085,
          0.045,
        )
      stone(o, 0xff8248, 0, 0, 0.056, 0.07)
    }
  }
  if (hat === 1) {
    hoop(torso, 0xff3151, 0, 0.988, 0.196, 0.491, 0.127)
    for (const s of [-1, 1]) {
      orb(torso, 0xff2548, s * 0.49, 1.024, -0.016, 0.14, 0.123, 0.359).rotation.y = -s * 0.28
      if (s !== (type === 1 ? -1 : 1)) continue
      const scarf = group(torso, s * 0.537, 1.049, -0.044)
      scarf.rotation.y = -s * 0.52
      scarf.rotation.x = 0.263
      mesh(
        scarf,
        geo(
          [
            -0.14, 0, 0.05, 0.14, 0, 0.05, -0.139, 0.085, -0.44, 0.132, 0.097, -0.44, -0.121, -0.024, -0.98,
            0.131, -0.043, -0.94, 0, -0.01, -0.8,
          ],
          [0, 1, 3, 0, 3, 2, 2, 3, 6, 2, 6, 4, 3, 5, 6],
        ),
        0xff152f,
      )
      box(scarf, ivory, 0, 0.047, -0.675, 0.263, 0.027, 0.074).rotation.x = -0.202
      orb(scarf, 0xff2440, 0, 0, 0.041, 0.18, 0.17, 0.16)
    }
    for (const j of [-1, 1])
      orb(torso, 0xff3151, 0.47, 1, j * 0.163, 0.126, 0.14, 0.265).rotation.x = j * 0.48
  }
  bake(tail)
  bake(torso)
  bake(skull)
  bake(eyes)
  return { root, body, head, eyes, tail, leg, wings, torso, skull }
}
export function animate(
  m: Toy,
  time: number,
  phase: number,
  walk: number,
  moving: boolean,
  swing = 0,
  hit = 0,
  joy = false,
) {
  const t = time * 3.15 + phase * 23.4,
    stride = walk * 5.7,
    jump = joy ? Math.abs(Math.sin(t * 1.8)) * 0.63 : 0
  const attack = Math.sin(Math.min(1, swing / 0.43) * Math.PI)
  const flinch = Math.min(hit * 6, 1)
  const breath = Math.sin(t)
  m.body.position.y = 0.032 * breath + (moving ? 0.11 * Math.abs(Math.sin(stride)) : 0) + jump
  m.body.position.z = attack * 0.24 - flinch * 0.11
  m.body.rotation.x = attack * 0.27 - flinch * 0.23 + 0.028 * breath
  m.body.rotation.z =
    (moving ? Math.cos(stride) * 0.066 : Math.sin(t * 0.5) * 0.026) + (joy ? 0.16 * Math.sin(t * 2) : 0)
  m.body.scale.y = 1 + breath * 0.022 - attack * 0.07
  m.head.rotation.x = -0.13 + Math.cos(t) * 0.058 + attack * 0.16
  m.head.rotation.y = Math.sin(t * 0.55) * 0.138
  m.tail.rotation.y = Math.sin(t * 1.37) * 0.29 + attack * 1.4
  m.tail.rotation.x = Math.cos(t) * 0.1
  m.eyes.scale.y = (time + phase * 0.731) % 3.47 < 0.094 ? 0.075 : 1
  m.leg.forEach((o, i) => {
    const dir = i ? 1 : -1
    o.rotation.x = dir * (moving ? Math.sin(stride) * 0.65 : joy ? 0.32 : 0.014)
    o.position.y = 0.61 + (moving ? Math.max(0, Math.cos(stride) * dir) * 0.14 : 0) + jump
  })
  m.wings.forEach((w, i) => (w.rotation.z = Math.sin(t * 4.8) * (i ? 1 : -1) * 0.7))
}

export function speckled(g: Part, x: number, y: number, z: number, r: number, color: number, lean = 0) {
  const egg = group(g, x, y, z)
  egg.rotation.z = lean
  const obj = ball(egg, 0xfff2d2, 0, 0, 0, r, r * 1.31, r, 16)
  const geom = obj.geometry.clone()
  const v = geom.attributes.position
  for (let i = 0; i < v.count; i++) {
    const f = 1 - v.getY(i) * 0.147
    v.setXYZ(i, v.getX(i) * f, v.getY(i), v.getZ(i) * f)
  }
  geom.computeVertexNormals()
  obj.geometry = geom
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      h = (i - 5) / 10,
      w = Math.sqrt(1 - h * h) * (1 - h * 0.147)
    const sz = 0.115 + (i % 4) * 0.048
    const spot = ball(
      egg,
      color,
      r * w * Math.sin(a),
      r * h * 1.31,
      r * w * Math.cos(a),
      sz * r,
      sz * r,
      0.05 * r,
      9,
    )
    spot.rotation.order = 'YXZ'
    spot.rotation.set(-Math.asin(h) * 0.85 - 0.13, a, 0)
  }
}
export function basket(g: Part, r: number) {
  const rng = seed(44)
  cyl(g, 0x864121, 0, 0.21, 0, r, r * 0.83, 0.4, 14)
  cyl(g, 0x593227, 0, 0.4, 0, r * 0.889, r, 0.08, 14)
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12 + j * 0.28
      const at = (angle: number) =>
        vec(
          (0.83 + j * 0.065) * r * Math.sin(angle),
          0.19 + j * 0.164 + rng() * 0.13,
          (0.83 + j * 0.065) * r * Math.cos(angle),
        )
      const A = at(a - 0.32),
        B = at(a + 0.32)
      rod(g, [0xb96934, 0xe39847, 0x9b512d, 0xce7638][(i + j) % 4], A, B, 0.132, 0.148, 7)
      if (i % 3 === 0) rod(g, 0xffd58a, B, B.clone().lerp(A, 0.08), 0.112, 0.112, 7)
    }
}
export function pad(g: Part) {
  cyl(g, 0x82431e, 0, 0.12, 0, 0.89, 0.95, 0.23, 12)
  cyl(g, 0xa95928, 0, 0.25, 0, 0.907, 0.9, 0.15, 12)
  cyl(g, 0xffce76, 0, 0.34, 0, 0.83, 0.908, 0.094, 12)
  cyl(g, 0xe69c48, 0, 0.388, 0, 0.7, 0.735, 0.025, 24)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    box(g, 0x703418, 0.883 * Math.sin(a), 0.17, 0.883 * Math.cos(a), 0.045, 0.28, 0.05).rotation.y = a
  }
  for (let i = 0; i < 2; i++) {
    box(g, 0xa05c2b, 0, 0.435, 0.024, i ? 0.96 : 0.32, 0.08, i ? 0.32 : 0.96)
    box(g, 0xfffee3, 0, 0.493, 0, i ? 0.96 : 0.32, 0.112, i ? 0.32 : 0.96)
  }
}
export function tower(g: Part, type: number, rank = 1) {
  if (type < 4) {
    basket(g, 0.78)
    speckled(g, 0, 0.77, 0, 0.47, skins[type][0], 0.18)
    for (const s of [-1, 1]) speckled(g, s * 0.416, 0.614, 0.18, 0.268, skins[type][0], -0.3 * s)
  } else if (type === 4) {
    cyl(g, 0x8a4126, 0, 0.48, 0, 0.51, 0.794, 0.88, 9)
    for (let j = 0; j < 9; j++) {
      const a = (j * tau) / 9
      rod(
        g,
        j % 2 ? 0xbf6528 : 0xd37c32,
        vec(Math.sin(a) * 0.67, 0.04, Math.cos(a) * 0.67),
        vec(Math.sin(a) * 0.44, 1.05, Math.cos(a) * 0.44),
        0.18,
        0.157,
      )
    }
    for (const y of [0.28, 0.82]) hoop(g, 0xffcc69, 0, y, 0, 0.775 - y * 0.22, 0.077)
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      const leaf = ball(g, 0x62ba28, Math.sin(a) * 0.44, 1.03, Math.cos(a) * 0.44, 0.25, 0.137, 0.46, 8)
      leaf.rotation.order = 'YXZ'
      leaf.rotation.set(-0.33, a, 0)
    }
    ball(g, 0x328a48, 0, 1.38, 0, 0.565, 0.56, 0.594)
    const tip = group(g, 0, 1.4, 0.5)
    tip.rotation.x = Math.PI / 2 - 0.16
    cyl(tip, 0x9dd32a, 0, 0, 0, 0.417, 0.29, 0.67)
    hoop(tip, 0xffd036, 0, 0.35, 0, 0.388, 0.106)
    cyl(tip, ink, 0, 0.35, 0, 0.316, 0.33, 0.02)
    for (const j of [-1, 1]) ball(g, ink, j * 0.355, 1.57, 0.403, 0.063, 0.105, 0.064)
    crest(g, 0, 1.97, 0, 0.225, 0x8cd329)
  } else {
    for (let j = 0; j < 11; j++) {
      const a = (j * tau) / 11
      stone(g, j % 2 ? 0x7d6f88 : 0x544464, 0.82 * Math.sin(a), 0.15, 0.82 * Math.cos(a), 0.3, 0.36, 0.29)
    }
    cyl(g, 0x211635, 0, 0.25, 0, 0.825, 0.88, 0.26, 16)
    hoop(g, 0x684581, 0, 0.384, 0, 0.587, 0.062)
    for (const j of [-1, 1]) ball(g, 0x9c69c7, j * 0.263, 0.384, j * 0.245, 0.157)
    ball(g, 0x602c92, 0, 0.5, 0, 0.295)
  }
  if (rank > 1)
    for (let i = 0; i < rank - 1; i++) stone(g, 0xffd028, (i - (rank - 2) * 0.5) * 0.42, 0.49, 0.915, 0.238)
}
