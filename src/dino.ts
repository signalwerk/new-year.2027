import * as T from 'three'
import { bake, beam, group, puff, rock, sides, tube, shadow, type Parent } from './shapes'

export const colors = [
  ['#55df65', '#24aa58', '#ff9639', '#ffec9a'],
  ['#ffb32f', '#eb702c', '#ff7135', '#fff2b6'],
  ['#a58afa', '#7855d7', '#fd619f', '#ffe4c6'],
  ['#49dcee', '#198eb9', '#ffe24b', '#ffffcc'],
  ['#ff8099', '#d84774', '#88fcd7', '#fff2cd'],
  ['#5393ff', '#465acb', '#ffad33', '#cefaff'],
]
const ivory = '#fffae0'
function hatPart(g: Parent, hat: number, mini: boolean) {
  if (hat === 1) {
    puff(g, '#ff3339', 0, 0, 0, 1.04, 0.61, 1, 0.8, mini ? 8 : 16)
    puff(g, '#cc2545', 0, -0.13, 0.48, 1.09, 0.09, 0.8, 0.7)
    rock(g, '#ffdc42', 0, 0.3, 0, 0.18)
    if (!mini) rock(g, '#ffdd47', 0, 0.09, 0.475, 0.25, 0.24, 0.08, 1)
  } else if (hat === 2) {
    tube(g, '#ffae16', 0, 0.14, 0, 0.52, 0.43, 0.29)
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI * k) / 3
      const x = 0.44 * Math.sin(a),
        z = 0.44 * Math.cos(a)
      tube(g, '#ffdc18', x, 0.37, z, 0.022, 0.24, 0.45, 5)
      if (!mini) rock(g, '#fff991', x, 0.59, z, 0.12)
    }
    rock(g, '#ff3562', 0, 0.19, 0.51, 0.21, 0.27, 0.14)
  } else if (hat === 3) {
    for (const s of sides) {
      const ear = group(g, s * 0.32, 0.3, 0)
      ear.rotation.z = -s * 0.23
      puff(ear, ivory, 0, 0, 0, 0.41, 1.07, 0.28)
      puff(ear, '#ff98ac', 0, 0.05, 0.086, 0.25, 0.82, 0.17)
    }
  }
}
export function makeDino(parent: Parent, kind: number, skin = kind, hat = 0, scarf = kind === 0) {
  const [base, dark, spike, belly] = colors[skin]
  const root = group(parent),
    body = group(root),
    trunk = group(body),
    tail = group(body, 0, 1.16, -0.32)
  const head = group(body, 0, 2.966, 0.21),
    face = group(head),
    jaw = group(head, 0, -0.46, 0.27)
  const legs: T.Group[] = [],
    arms: T.Group[] = [],
    eyes: T.Group[] = [],
    smiles: T.Group[] = []
  shadow(root, 0.16, -0.03, 4.5, 3.4)
  shadow(root, 0, 0.1, 3.2, 2.2)
  puff(trunk, base, 0, 1.36, 0, 1.86, 2.12, 1.68, 0.89, 16)
  puff(trunk, belly, 0, 1.37, 0.366, 1.47, 1.75, 1.1, 0.89, 16)
  beam(tail, base, [0, 0.1, 0.15], [0.23, -0.16, -1], 0.7, 0.44, 10)
  beam(tail, base, [0.23, -0.16, -0.99], [0.56, 0.09, -1.74], 0.45, 0.28)
  beam(tail, base, [0.56, 0.09, -1.72], [0.73, 0.59, -2.37], 0.29, 0.04)
  for (let i = 0; i < 5; i++) {
    const size = kind === 2 ? 0.73 : 0.42
    rock(
      tail,
      spike,
      i * 0.149,
      0.61 - 0.38 * Math.sin(i * 0.7),
      -0.22 - i * 0.42,
      size * 0.7,
      size * (1.9 - i * 0.17),
      size,
    )
  }
  if (scarf) {
    puff(trunk, '#ee2633', 0, 1.864, 0.094, 2.17, 0.52, 2.09, 0.76, 16).rotation.z = 0.08
    puff(trunk, '#ff4332', 0, 2.032, 0.07, 2.17, 0.4, 2.19, 0.76, 16).rotation.z = -0.08
    puff(trunk, '#e51d31', 1, 1.933, 0.14, 0.64, 0.59, 0.59)
    beam(trunk, '#ff2830', [0.94, 1.935, -0.12], [1.34, 1.86, -0.66], 0.24, 0.24, 5)
    beam(trunk, '#ff3434', [1.295, 1.86, -0.66], [1.57, 2.054, -0.78], 0.26, 0.02, 5)
    beam(trunk, '#e21631', [0.99, 1.83, -0.12], [1.37, 1.53, -0.971], 0.24, 0.09, 5)
  }
  for (const s of sides) {
    const leg = group(root, s * 0.53, 0.79, 0)
    legs.push(leg)
    puff(leg, base, 0, -0.06, 0, 0.96, 1.16, 1.01, 0.86)
    puff(leg, base, 0, -0.5, 0.15, 0.94, 0.63, 1.26, 0.64)
    for (let k = -1; k <= 1; k++)
      puff(leg, ivory, k * 0.234, -0.585, 0.697 - 0.055 * Math.abs(k), 0.214, 0.248, 0.32, 0.74, 8)
    shadow(root, s * 0.53, 0.18, 1.7, 1.63)
    bake(leg)
    const arm = group(body, s * 0.81, 1.76, 0.4)
    arms.push(arm)
    puff(arm, base, s * 0.12, -0.244, 0.21, 0.49, 0.8, 0.53, 0.82).rotation.x = -0.6
    for (let k = -1; k < 2; k++) rock(arm, ivory, s * 0.12 + 0.116 * k, -0.478, 0.458, 0.127, 0.205, 0.185, 1)
    bake(arm)
  }
  // Oversized cheeks and forward-facing eyes keep the faces legible at small sizes.
  puff(face, base, 0, 0.18, 0, 2.53, 2.02, 2.02, 0.76, 20)
  if (kind === 1) {
    for (let k = -4; k <= 4; k++) {
      const a = k * 0.396
      const x = Math.sin(a),
        y = Math.cos(a)
      puff(face, dark, x * 1.18, y * 1.15 + 0.29, -0.57, 0.93, 0.89, 0.53, 0.84)
      puff(face, base, x * 1.13, y * 1.08 + 0.29, -0.43, 0.7, 0.75, 0.41)
      rock(face, ivory, x * 1.62, y * 1.55 + 0.29, -0.61, 0.33, 0.44, 0.33).rotation.z = -a
    }
  } else {
    if (kind === 2 && !hat) {
      for (const s of sides) {
        rock(face, spike, s * 0.46, 1.156, -0.19, 0.422, 0.623, 0.456).rotation.z = -s * 0.42
      }
    }
    for (let k = hat ? 2 : 0; k < 5; k++) {
      const a = k * 0.48,
        r = kind === 2 ? 0.72 : 0.47
      rock(
        face,
        spike,
        0,
        0.27 + Math.cos(a) * 1.015,
        -Math.sin(a) * 1.02 + 0.11,
        r * 0.94,
        r * 1.45,
        r * 1.05,
      ).rotation.x = -a
    }
  }
  if (kind === 3)
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        puff(face, spike, s * (1.11 + i * 0.095), 0.7 - i * 0.3, -0.05, 0.42, 0.58, 0.5).rotation.z =
          -s * 0.84
    }
  for (const s of sides) {
    if (kind === 1) beam(face, ivory, [s * 0.65, 0.83, 0.42], [s * 0.75, 1.62, 1.07], 0.235, 0.02, 8)
    const eye = group(head, s * 0.772, 0.419, 0.749)
    eye.rotation.y = s * 0.52
    eye.scale.setScalar(1.17)
    eyes.push(eye)
    puff(eye, '#fffee9', 0, 0, 0.015, 0.526, 0.698, 0.21, 0.92, 20)
    puff(eye, '!#322033', 0, 0, 0.059, 0.46, 0.643, 0.213, 0.92, 20)
    puff(eye, '!#17152a', 0, 0.05, 0.098, 0.422, 0.56, 0.165, 0.94, 16)
    puff(eye, '!#77463c', 0, -0.21, 0.139, 0.219, 0.088, 0.04, 0.98)
    puff(eye, '!#ffffff', -0.075, 0.114, 0.175, 0.16, 0.188, 0.061, 0.96, 16)
    puff(eye, '!#ffffff', 0.076, -0.054, 0.183, 0.071, 0.079, 0.031)
    bake(eye)
    const smile = group(head, s * 0.772, 0.419, 0.768)
    smile.rotation.y = s * 0.52
    for (const sign of sides) {
      beam(smile, '!#29203b', [sign * 0.211, -0.037, 0.094], [0, 0.109, 0.109], 0.049, 0.057)
    }
    bake(smile)
    smiles.push(smile)
    const brow = group(face, s * 0.71, 0.865, 0.615)
    brow.rotation.y = s * 0.65
    puff(brow, dark, 0, 0, 0, 0.357, 0.111, 0.139).rotation.z = -s * 0.18
    const cheek = group(face, s * 1.007, 0.007, 0.694)
    cheek.rotation.y = s * 0.94
    puff(cheek, '#ff8b7b', 0, 0, 0.024, 0.458, 0.237, 0.125, 0.88)
    for (let j = 0; j < 3; j++) {
      const a = 0.11 + j * 0.191
      rock(face, dark, s * 1.23, 0.292 - (j % 2) * 0.146, 0.34 - a, 0.105, 0.12, 0.138, 1)
    }
    rock(face, dark, s * 0.507, 0.906, 0.666, 0.151, 0.095, 0.139, 1)
  }
  // The jaw pivots separately for yelps, chomps and giggles.
  puff(jaw, belly, 0, -0.146, 0.703, 1.84, 0.479, 1.508, 0.64, 16)
  puff(jaw, '#652031', 0, 0.04, 0.739, 1.808, 0.232, 1.48, 0.62, 16)
  puff(jaw, '#ff6472', 0, 0.126, 0.99, 1.24, 0.261, 0.936, 0.81, 16)
  puff(face, '#511b2e', 0, -0.344, 0.754, 1.867, 0.628, 1.564, 0.72, 16)
  puff(face, base, 0, -0.057, 1.076, 1.936, 0.763, 1.356, 0.68, 16)
  for (const s of sides) {
    tube(face, ivory, s * 0.561, -0.457, 1.601, 0.112, 0.02, 0.198, 7)
    if (kind === 0) tube(face, ivory, s * 0.833, -0.459, 1.204, 0.08, 0.012, 0.159, 7)
    puff(
      face,
      kind === 1 ? '#9f5323' : '#235247',
      s * 0.403,
      0.077,
      1.708,
      0.119,
      0.143,
      0.079,
      0.88,
    ).rotation.x = -0.239
    rock(face, '#fff79b', s * 0.683, 0.094, 1.59, 0.087, 0.068, 0.046, 1)
  }
  if (kind === 1) beam(face, ivory, [0, 0.24, 1.418], [0, 0.848, 1.786], 0.225, 0.017, 9)
  if (hat) hatPart(group(face, 0, 1.187, 0.19), hat, false)
  bake(face)
  bake(trunk)
  bake(tail)
  bake(jaw)
  let cheer = -5
  function animate(t: number, run = 0, look = 0) {
    const age = t - cheer
    const hop = Math.max(0, 1.1 - age)
    const wiggle = Math.sin(age * 20) * hop
    const giggle = age >= 0 && age < 0.85
    const happy = hop * Math.abs(Math.sin((t - cheer) * 6.2))
    t += kind * 1.93
    const breath = Math.sin(t * 2.68),
      pace = Math.sin(t * 14)
    const bob = 0.04 * breath + happy * 0.41 + run * 0.13 * Math.abs(pace)
    body.position.y = bob
    body.rotation.z = 0.026 * Math.sin(t * 2.2) + happy * 0.129 + wiggle * (kind === 2 ? 0.17 : 0.052)
    head.rotation.set(
      -0.022 + breath * 0.033 - 0.23 * happy + (kind === 1 ? 0.21 * wiggle : 0),
      0.069 * Math.sin(t * 1.34) + look + wiggle * (kind === 3 ? 0.24 : 0.059),
      0.041 * Math.sin(t * 1.55) + (scarf ? -0.063 : kind * 0.043),
    )
    jaw.rotation.x = 0.161 + 0.042 * Math.sin(t * 2.96) + happy * 0.34 + (kind === 1 ? -0.09 : 0)
    tail.rotation.set(0.12 * breath, 0.31 * Math.sin(t * 3.3), 0)
    const blink = Math.pow(Math.max(0, Math.cos(t * (1.7 + kind * 0.05) + 1)), 300)
    for (let i = 0; i < 2; i++) {
      const s = sides[i]
      eyes[i].visible = !giggle
      eyes[i].scale.y = 1.17 * (1 - 0.948 * blink)
      smiles[i].visible = giggle
      legs[i].position.y = 0.79 + happy * 0.55 + run * 0.185 * Math.max(s * pace, 0)
      legs[i].rotation.x = (scarf ? -0.16 * s : 0.03) + run * s * pace * 0.6
      arms[i].rotation.x = -0.18 + 0.132 * breath - 0.52 * happy + run * s * pace * 0.5
      arms[i].rotation.z = s * ((i === 0 && scarf ? 1.14 + wiggle * 0.45 : 0.165) + happy * 0.8)
    }
  }
  return {
    root,
    animate,
    hat,
    kind,
    cheer: (t: number) => {
      cheer = t
    },
  }
}
export type Dino = ReturnType<typeof makeDino>

// Lower-detail hatchlings are batched as instances in the arena.
export function hatchling(kind: number, skin: number, hat: number, foe = false) {
  const g = new T.Group()
  const [base, dark, spike, belly] = foe
    ? [
        ['#ff5943', '#b9203e', '#932b65', '#ffd477'],
        ['#f83390', '#8c1b68', '#ffbb17', '#ffe576'],
        ['#b954c8', '#711951', '#ff7542', '#ffe8a5'],
        ['#6a77af', '#2c3464', '#dff3ff', '#fff3c6'],
        ['#ffae23', '#ad4134', '#f66a25', '#fff3c6'],
      ][kind]
    : colors[skin]
  puff(g, base, 0, 0.52, -0.08, 0.83, 0.95, 1.06, 0.86, 8)
  beam(g, base, [0, 0.46, -0.34], [0, 0.55, -1.12], 0.32, 0.02, 6)
  puff(g, base, 0, 1.03, 0.26, 1.22, 1.02, 1.1, 0.72, 10)
  puff(g, belly, 0, 0.871, 0.729, 0.94, 0.467, 0.677, 0.7, 8)
  for (const s of sides) {
    puff(g, base, s * 0.301, 0.224, 0, 0.48, 0.432, 0.577, 0.7, 8)
    rock(g, '#20172a', s * 0.441, 1.188, 0.63, 0.226, 0.309, 0.233, 1)
    rock(g, '#ffffff', s * 0.456, 1.263, 0.7, 0.09)
    if (foe) beam(g, dark, [s * 0.31, 1.26, 0.72], [s * 0.523, 1.433, 0.622], 0.046, 0.066, 5)
    if (kind === 1) beam(g, ivory, [s * 0.38, 1.29, 0.46], [s * 0.44, 1.747, 0.777], 0.16, 0.02, 6)
    if (kind === 3) rock(g, spike, s * 0.636, 0.937, 0.015, 0.56, 0.47, 0.876)
  }
  if (foe && kind === 3) {
    puff(g, dark, 0, 1.39, 0.085, 1.44, 0.62, 1.28, 0.71, 8)
    for (let i = -1; i <= 1; i++) puff(g, '#9dc6e9', i * 0.4, 1.56, 0.1, 0.412, 0.4, 1.16, 0.72, 8)
  }
  if (foe && kind === 4)
    for (const s of sides) {
      beam(g, '#ff842a', [s * 0.37, 1.04, 0], [s * 1.422, 1.47, -0.448], 0.31, 0.024, 5)
      beam(g, '#fff0a1', [s * 0.414, 1.033, -0.131], [s * 1.12, 1.32, -0.727], 0.25, 0.021, 5)
    }
  if (kind === 1) puff(g, dark, 0, 1.1, -0.062, 1.58, 1.44, 0.5, 0.94, 9 + 1)
  for (let k = 0; k < 4; k++)
    rock(g, spike, 0, 1.53 - 0.21 * k, 0.182 - 0.354 * k, 0.344, kind === 2 ? 0.776 : 0.406, 0.4)
  if (foe || kind === 0) puff(g, foe ? dark : '#ff3030', 0, 0.677, 0.021, 1.064, 0.229, 1.037, 0.86, 8)
  if (hat) {
    const a = group(g, 0, 1.52, 0.24)
    a.scale.setScalar(0.61)
    hatPart(a, hat, true)
  }
  bake(g)
  return (g.children[0] as T.Mesh).geometry
}
