export type Point = { x: number; z: number }
export type XY = [number, number]
export const p = (x: number, z: number): Point => ({ x, z })
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const lerp = (a: Point, b: Point, t: number) => p(mix(a.x, b.x, t), mix(a.z, b.z, t))
export function seed(n: number) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

// Uniform arc length sampling keeps runners at a constant speed through bends.
export class Path {
  pts: Point[] = []
  length: number
  constructor(knots: XY[]) {
    const curve: Point[] = []
    for (let i = 0; i < knots.length - 1; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((j) => knots[Math.max(0, Math.min(knots.length - 1, i + j))])
      for (let j = 0; j < 36; j++) {
        const t = j / 36
        const at = (k: number) =>
          b[k] +
          0.5 *
            t *
            (c[k] -
              a[k] +
              t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * b[k] - a[k] - 3 * c[k] + d[k])))
        curve.push(p(at(0), at(1)))
      }
    }
    curve.push(p(...knots.at(-1)!))
    let s = 0
    for (let i = 1; i < curve.length; i++) {
      const a = curve[i - 1],
        b = curve[i],
        ds = dist(a, b)
      while (this.pts.length / 10 <= s + ds) this.pts.push(lerp(a, b, (this.pts.length / 10 - s) / ds))
      s += ds
    }
    this.length = (this.pts.length - 1) / 10
  }
  at(s: number, offset = 0) {
    const d = Math.max(0, Math.min(s * 10, this.pts.length - 1.001)),
      i = Math.floor(d)
    const a = this.pts[i],
      b = this.pts[i + 1],
      o = lerp(a, b, d - i)
    if (offset) {
      o.x += (a.z - b.z) * 10 * offset
      o.z += (b.x - a.x) * 10 * offset
    }
    return o
  }
}
export const roster = [
  {
    name: 'Tricera',
    full: 'Triceratops',
    price: 65,
    count: 2,
    range: 3.15,
    speed: 2.45,
    hp: 76,
    power: 6,
    delay: 1.12,
    tip: 'Two sturdy guards block up to four ground raiders.',
  },
  {
    name: 'Raptor',
    full: 'Raptor',
    price: 50,
    count: 3,
    range: 3.9,
    speed: 4.7,
    hp: 19,
    power: 5,
    delay: 0.76,
    tip: 'Three quick hunters. Deal extra damage in a pack.',
  },
  {
    name: 'Ankylo',
    full: 'Ankylosaur',
    price: 85,
    count: 1,
    range: 3.25,
    speed: 2.85,
    hp: 64,
    power: 15,
    delay: 2.6,
    tip: 'A heavy tail swing sends groups flying backward.',
  },
  {
    name: 'Ptera',
    full: 'Pterodactyl',
    price: 80,
    count: 2,
    range: 5.3,
    speed: 5.4,
    hp: 24,
    power: 7,
    delay: 1.22,
    tip: 'Two flying scouts dive on enemies from far away.',
  },
  {
    name: 'Seed pod',
    full: 'Seed pod',
    price: 70,
    count: 0,
    range: 4.4,
    speed: 0,
    hp: 0,
    power: 11,
    delay: 0.8,
    tip: 'Fires seeds at the furthest raider in range.',
  },
  {
    name: 'Tar pit',
    full: 'Tar pit',
    price: 45,
    count: 0,
    range: 3.85,
    speed: 0,
    hp: 0,
    power: 0,
    delay: 0,
    tip: 'Coats nearby paths in sticky tar. Slows ground raiders by 45%.',
  },
  {
    name: 'Stego',
    full: 'Stegosaurus',
    price: 0,
    count: 1,
    range: 4.2,
    speed: 3.4,
    hp: 86,
    power: 12,
    delay: 1.32,
    tip: 'Your heatproof guard can hit gliders with its spiked tail.',
  },
  {
    name: 'Para',
    full: 'Parasaurolophus',
    price: 0,
    count: 1,
    range: 4.6,
    speed: 3.9,
    hp: 66,
    power: 7,
    delay: 0.8,
    tip: 'Your singing guard heals nearby teammates every four seconds.',
  },
]
export const skills: Record<number, { name: string; tip: string }> = {
  0: { name: 'Shield', tip: 'Block four raiders per dino without taking damage.' },
  1: { name: 'Frenzy', tip: 'Run and attack twice as fast.' },
  2: { name: 'Quake', tip: 'Launch nearby ground raiders with a huge stomp.' },
  3: { name: 'Air rush', tip: 'Chase the front raider anywhere for double damage.' },
  6: { name: 'Flare', tip: 'Hit nearby raiders, including flyers, with sparks.' },
  7: { name: 'Encore', tip: 'Revive and heal every squad.' },
}
export const shop = roster.slice(0, 6)
export const raiders = {
  digger: { name: 'Digger', hp: 42, speed: 1.55, power: 7, damage: 2, size: 0.76, loot: 3 },
  glider: { name: 'Ash wing', hp: 28, speed: 1.46, power: 0, damage: 2, size: 0.81, loot: 5 },
  healer: { name: 'Bloomback', hp: 54, speed: 1.07, power: 4, damage: 2, size: 0.91, loot: 5 },
  grub: { name: 'Chomper', hp: 30, speed: 1.13, power: 6, damage: 1, size: 0.84, loot: 3 },
  dash: { name: 'Dashling', hp: 23, speed: 2.29, power: 4, damage: 1, size: 0.72, loot: 3 },
  bull: { name: 'Bonehead', hp: 118, speed: 0.91, power: 15, damage: 3, size: 1.17, loot: 6 },
  boss: { name: 'King Chomp', hp: 490, speed: 0.75, power: 25, damage: 10, size: 1.58, loot: 18 },
}
export type Kind = keyof typeof raiders
export type Spawn = { t: number; lane: number; kind: Kind }
export type Wave = { name: string; spawns: Spawn[]; tip: string }
export type Level = {
  name: string
  biome: 'jungle' | 'lava' | 'bay'
  zones: Point[]
  paths: Path[]
  sites: Point[]
  waves: Wave[]
  guards: Point[]
  intro: string
}
function jungleWaves() {
  const counts = [12, 15, 17, 19, 22, 24, 26, 27]
  const titles = [
    'Berry bandits',
    'Double trouble',
    'Sneak attack',
    'Heavy feet',
    'Boulder brigade',
    'Big and little',
    'Rush hour',
    'King Chomp',
  ]
  const tips = [
    'Protect the eggs!',
    'Fast red Dashlings are sneaking in. Catch them with tar!',
    'Diggers pop up halfway down a trail. Watch for a red ring!',
    'Helmets resist bops. Send your dinos after Boneheads!',
    'Tap a squad, then a trail to move it.',
    'Blocked and slowed raiders take 16% more damage.',
    'Rally your pack on a crowd.',
    'Bop the king when he winds up to roar!',
  ]
  return counts.map((count, w) => {
    const spawns: Spawn[] = []
    for (let i = 0; i < count; i++) {
      const j = i % 6
      const lane = w === 0 ? i % 2 : w % 2 === 0 ? Math.floor(i / 3) % 2 : (i + w) % 2
      let kind: Kind = 'grub'
      if (w === 1 && (i === 5 || i === 10 || i === 13)) kind = 'dash'
      if (w >= 2 && (i % 4 === 1 || (w % 2 === 0 && j === 2))) kind = 'dash'
      if (
        w >= 3 &&
        (i % (w === 6 ? 4 : w === 5 || w === 7 ? 5 : w === 4 ? 5 : 7) === 0 ||
          (w >= 5 && w < 7 && i % 12 === 3))
      )
        kind = 'bull'
      if (w === 7 && i === 2) kind = 'boss'
      spawns.push({
        t:
          w === 0
            ? [0, 0, 1.15, 1.15, 2.25, 3.6, 5.6, 6.35, 6.6, 8.2, 9.4, 9.5][i]
            : i * (w === 1 ? 0.89 : w < 4 ? 0.81 : w < 6 ? 0.61 : 0.49) + Math.floor(i / 6) * 0.82,
        lane,
        kind,
      })
    }
    // A second front opens behind the main pack. The warning gives
    // enough time to reposition a squad or save a power for this trail.
    const tunnels = [0, 0, 2, 3, 4, 4, 5, 5][w]
    const start = spawns.at(-1)!.t + 1.6
    for (let j = 0; j < tunnels; j++) spawns.push({ t: start + j * 0.86, lane: w % 2, kind: 'digger' })
    return { name: titles[w], spawns, tip: tips[w] }
  })
}
function campaignWaves(bay: boolean) {
  const waves = jungleWaves()
  const titles = bay
    ? [
        'High tide',
        'Bloombacks',
        'Wing and wave',
        'Coral crush',
        'Deep trouble',
        'Seashell sprint',
        'Big surf',
        'Return of the king',
      ]
    : [
        'Hot feet',
        'Ash wings',
        'Lava dash',
        'Rock and roar',
        'Flying squad',
        'Heat rush',
        'Eruption',
        'King of the crater',
      ]
  const tips = bay
    ? [
        'Para heals nearby friends. Tides push raiders off the bridges.',
        'Pink flowers heal nearby raiders. Focus on them!',
        'Seed pods and Pteras stop flyers.',
        'Ground raiders get swept upstream.',
        'A tar pit buys time for the tide.',
        'Tap Rally, then a raider to focus the whole team.',
        'Save Meteor for a crowd.',
        'Bop the king when he winds up to roar!',
      ]
    : [
        'The vents blast raiders and stun guards. Stego is heatproof!',
        'Use Pteras, Stego or Seed pods to stop flyers.',
        'Pteras soar over the vents.',
        'Boneheads resist seeds.',
        'Try a Ptera nest near the fork.',
        'Stego can stop an Ash wing.',
        'Rally at the last bend.',
        'Bop the king when he winds up to roar!',
      ]
  return waves.map(({ spawns }, w) => {
    for (let i = 0; i < spawns.length; i++) {
      const s = spawns[i]
      if (s.kind === 'digger') continue
      if (w >= 1 && i % (bay ? 9 : 6) === 1 && s.kind !== 'boss') s.kind = bay ? 'healer' : 'glider'
      if (bay && w >= 2 && i % 8 === 5) s.kind = 'glider'
      if (!bay && w === 4 && i % 6 === 3) s.kind = 'glider'
      if (w === 7 && i === 2) s.lane = bay ? 1 : 0
      if (w % 2 === 0 && i > 2) s.lane = (i + Math.floor(i / 7)) % 2
    }
    return { spawns, name: titles[w], tip: tips[w] }
  })
}
const home: XY[] = [
  [0.25, 0.95],
  [2.7, 1.4],
  [4.8, 3.25],
  [7.65, 3.45],
]
export const levels: Level[] = [
  {
    name: 'Fern Hollow',
    biome: 'jungle',
    zones: [],
    paths: [
      new Path([
        [-10.5, -3.5],
        [-8.65, -1.25],
        [-8.05, 1.45],
        [-6.05, 3.15],
        [-3.8, 3.15],
        [-1.55, 1.6],
        ...home,
      ]),
      new Path([
        [4.25, -7.65],
        [3.5, -5.65],
        [1.4, -4.35],
        [-1.65, -4.15],
        [-3.65, -3],
        [-3.6, -1.15],
        [-1.6, 0.45],
        ...home,
      ]),
    ],
    sites: [
      p(-6, 0.05),
      p(-3.5, 5.95),
      p(-1.08, -1.73),
      p(1.18, 4.05),
      p(3.55, -1.64),
      p(6.84, 0.18),
      p(5.63, 6.37),
    ],
    guards: [p(4.8, 3.05), p(0.1, 1.14)],
    waves: jungleWaves(),
    intro: 'Follow the two trails to a nest of speckled eggs.',
  },
  {
    name: 'Cinder Peak',
    biome: 'lava',
    zones: [p(-3.65, 0.53), p(0.3, -3.93)],
    paths: [
      new Path([
        [-10.5, -3.5],
        [-8.23, -2.04],
        [-5.56, -2.14],
        [-3.65, -0.16],
        [-3.66, 2.74],
        [-2.13, 4.35],
        [0.05, 4.12],
        [2.35, 1.05],
        [4.05, 0.86],
        [6.8, 2.9],
        [7.65, 3.45],
      ]),
      new Path([
        [4.25, -7.65],
        [4.98, -5.51],
        [3.55, -3.74],
        [0.17, -3.91],
        [-1.1, -2.48],
        [-0.34, -0.16],
        [2.35, 1.05],
        [4.05, 0.86],
        [6.8, 2.9],
        [7.65, 3.45],
      ]),
    ],
    sites: [
      p(-6.98, 0.53),
      p(-6.06, 3.67),
      p(-1.58, 1.87),
      p(2.51, -1.39),
      p(6.38, -1.76),
      p(4.06, 3.8),
      p(1.99, 5.92),
    ],
    guards: [p(5.19, 1.58), p(-3.61, 0.95)],
    waves: campaignWaves(false),
    intro: 'Meet Stego. Time your defense around erupting vents.',
  },
  {
    name: 'Shell Bay',
    biome: 'bay',
    zones: [p(-5.75, -0.23), p(2.1, -1.94)],
    paths: [
      new Path([
        [-10.5, -3.5],
        [-8.91, -1.52],
        [-7.77, -0.24],
        [-4.19, -0.14],
        [-2.62, 1.68],
        [-2.8, 3.81],
        [-1.4, 5.11],
        [0.56, 5.01],
        [1.97, 3.65],
        [4.55, 3.15],
        [7.65, 3.45],
      ]),
      new Path([
        [4.25, -7.65],
        [2.4, -5.55],
        [-0.73, -5.05],
        [-1.46, -3.42],
        [0.87, -2],
        [3.68, -1.86],
        [5.1, -0.85],
        [4.8, 1.76],
        [4.55, 3.15],
        [7.65, 3.45],
      ]),
    ],
    sites: [
      p(-7, 2.39),
      p(-4.09, -2.56),
      p(-5.3, 4.85),
      p(0.19, 1.17),
      p(2.38, 5.92),
      p(6.92, 0.27),
      p(2.64, 0.57),
    ],
    guards: [p(5.2, 3.11), p(-2.62, 1.55)],
    waves: campaignWaves(true),
    intro: 'Hold two bridges with Para, your singing healer.',
  },
]
export function nearest(level: Level, o: Point) {
  let best = Infinity,
    point = o
  for (const path of level.paths)
    for (const q of path.pts) {
      const d = dist(q, o)
      if (d < best) {
        best = d
        point = q
      }
    }
  return { point, distance: best }
}
