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
// count is the size of each clutch. Only living dinos use a nest's capacity.
export const roster = [
  {
    name: 'Tricera',
    full: 'Triceratops',
    role: 'Blockers',
    price: 65,
    count: 1,
    interval: 4,
    cap: 2,
    range: 3.33,
    speed: 2.6,
    hp: 68,
    power: 6,
    delay: 1.13,
    tip: 'Blocks ground raiders and bounces back charging Boneheads.',
  },
  {
    name: 'Raptor',
    full: 'Raptor',
    role: 'Swarm',
    price: 50,
    count: 2,
    interval: 3,
    cap: 3,
    range: 3.94,
    speed: 4.7,
    hp: 19,
    power: 3.9,
    delay: 0.86,
    tip: 'Hatches up to two at once. Fights faster in a pack.',
  },
  {
    name: 'Ankylo',
    full: 'Ankylosaur',
    role: 'Knockback',
    price: 85,
    count: 1,
    interval: 6,
    cap: 2,
    range: 3.4,
    speed: 2.95,
    hp: 48,
    power: 9,
    delay: 2.65,
    tip: 'Knocks groups back. Deals extra damage to armored raiders.',
  },
  {
    name: 'Ptera',
    full: 'Pterodactyl',
    role: 'Air patrol',
    price: 80,
    count: 1,
    interval: 4,
    cap: 2,
    range: 5.25,
    speed: 5.4,
    hp: 24,
    power: 5.2,
    delay: 1.27,
    tip: 'Flies over hazards and targets enemy flyers first.',
  },
  {
    name: 'Seed pod',
    full: 'Seed pod',
    role: 'Long range',
    price: 65,
    count: 0,
    interval: 0,
    cap: 0,
    range: 4.8,
    speed: 0,
    hp: 0,
    power: 10,
    delay: 0.81,
    tip: 'Fires seeds at ground and flying raiders. Weak against armor.',
  },
  {
    name: 'Tar pit',
    full: 'Tar pit',
    role: 'Slow',
    price: 45,
    count: 0,
    interval: 0,
    cap: 0,
    range: 3.85,
    speed: 0,
    hp: 0,
    power: 0,
    delay: 0,
    tip: 'Sticky tar slows ground raiders. Great beside Seed pods.',
  },
  {
    name: 'Stego',
    full: 'Stegosaurus',
    role: 'Heatproof',
    price: 90,
    count: 1,
    interval: 5,
    cap: 2,
    range: 4.2,
    speed: 3.4,
    hp: 51,
    power: 8,
    delay: 1.29,
    tip: 'Shrugs off lava and smacks flying raiders out of the air.',
  },
  {
    name: 'Para',
    full: 'Parasaurolophus',
    role: 'Healer',
    price: 75,
    count: 1,
    interval: 5,
    cap: 2,
    range: 3.75,
    speed: 3.9,
    hp: 39,
    power: 3.3,
    delay: 0.95,
    tip: 'Sings every 4 seconds to heal nearby friends. Pair with Tricera.',
  },
  {
    name: 'Berry bush',
    full: 'Berry bush',
    role: 'Income',
    price: 45,
    count: 0,
    interval: 12,
    cap: 0,
    range: 0,
    speed: 0,
    hp: 0,
    power: 0,
    delay: 0,
    tip: 'Grow a steady supply of fruit. Sweep to harvest.',
  },
]
export const starter = [0, 1, 4]
export const discoveries = [8, 2, 3, 5]
export const pickWaves = [2, 4, 6]
export const airDefense = [3, 4, 6]
export const bosses = {
  boss: {
    name: 'King Chomp',
    warning: 'Big sneeze!',
    weak: 4,
    reach: 3.5,
    period: 7,
    tip: 'His sneeze blows dinos away. Seed pods stay put and hit him twice as hard!',
  },
  magma: {
    name: 'Magma Max',
    warning: 'Lava slam!',
    weak: 3,
    reach: 2.8,
    period: 8.2,
    tip: 'He jumps and slams the ground. Pteras fly over him and deal double damage!',
  },
  splash: {
    name: 'Captain Splash',
    warning: 'Bubble blast!',
    weak: 2,
    reach: 4.1,
    period: 6.8,
    tip: 'He traps dinos in bubbles. Ankylos pop them and hit him twice as hard!',
  },
}
export type BossKind = keyof typeof bosses
export const isBoss = (kind: Kind): kind is BossKind => Object.hasOwn(bosses, kind)
export const counters: Record<Kind, string> = {
  grub: 'Hold the trail with Tricera and swarm with Raptors.',
  dash: 'Tar or Tricera can stop these speedy runners.',
  digger: 'They dig past the entrance. Cover the middle of both trails.',
  bull: 'Tricera bounce them back mid-charge. Ankylo cracks armor.',
  glider: 'Only Seed pods, Pteras and Stegos can reach them.',
  healer: 'They heal a pack. Focus your herd on the pink flowers.',
  boss: bosses.boss.tip,
  magma: bosses.magma.tip,
  splash: bosses.splash.tip,
}
export const portraits: Record<Kind, number> = {
  grub: 9,
  boss: 10,
  magma: 17,
  splash: 18,
  dash: 12,
  bull: 13,
  glider: 14,
  healer: 15,
  digger: 16,
}
export const raiders = {
  digger: { name: 'Digger', hp: 64, speed: 1.55, power: 14, damage: 1, size: 0.76, loot: 8 },
  glider: { name: 'Ash wing', hp: 45, speed: 1.46, power: 0, damage: 1, size: 0.81, loot: 10 },
  healer: { name: 'Bloomback', hp: 64, speed: 1.07, power: 8, damage: 1, size: 0.91, loot: 11 },
  grub: { name: 'Chomper', hp: 42, speed: 1.13, power: 10, damage: 1, size: 0.84, loot: 8 },
  dash: { name: 'Dashling', hp: 36, speed: 2.29, power: 8, damage: 1, size: 0.72, loot: 7 },
  bull: { name: 'Bonehead', hp: 183, speed: 0.91, power: 24, damage: 2, size: 1.17, loot: 16 },
  boss: { name: bosses.boss.name, hp: 850, speed: 0.79, power: 42, damage: 4, size: 1.6, loot: 38 },
  magma: { name: bosses.magma.name, hp: 735, speed: 0.69, power: 39, damage: 4, size: 1.61, loot: 38 },
  splash: { name: bosses.splash.name, hp: 785, speed: 0.84, power: 34, damage: 4, size: 1.6, loot: 38 },
}
export type Kind = keyof typeof raiders
export type Spawn = { t: number; lane: number; kind: Kind; tunnel?: boolean }
// Position and time are fixed before the fight. A player can plan around
// the warning and a retry always has the same hazards.
export type EventPlan = { time: number; lane: 0 | 1; distance?: number }
export type Wave = { name: string; spawns: Spawn[]; tip: string; surprise?: EventPlan }
export type Level = {
  name: string
  biome: 'jungle' | 'lava' | 'bay'
  boss: BossKind
  home: Point
  zones: Point[]
  paths: Path[]
  sites: Point[]
  waves: Wave[]
  guards: Point[]
  intro: string
}
// Each group gets its own entrance. Spacing is in combat seconds, measured
// from the first raider in the wave. Keep the lanes in sync for pincer attacks.
type Pack = [start: number, lane: 0 | 1, spacing: number, ...members: Kind[]]
function wave(name: string, tip: string, ...packs: Pack[]): Wave {
  const spawns = packs.flatMap(([start, lane, spacing, ...kinds]) =>
    kinds.map((kind, i) => ({
      kind,
      lane,
      t: start + spacing * i,
      tunnel: kind === 'digger' && kinds[i - 1] !== 'digger',
    })),
  )
  return { name, tip, spawns: spawns.sort((a, b) => a.t - b.t) }
}
function eventWave(surprise: EventPlan, ...args: Parameters<typeof wave>): Wave {
  return { ...wave(...args), surprise }
}
function jungleWaves() {
  return [
    wave(
      'Berry bandits',
      'Block Chompers on both trails with Tricera.',
      [0, 0, 2, 'grub', 'grub'],
      [0, 1, 2, 'grub', 'grub'],
      [7, 0, 1.4, 'grub', 'grub', 'grub'],
      [9, 1, 1.6, 'grub', 'grub'],
    ),
    wave(
      'Relay race',
      'Dashlings sprint down one trail, then the other.',
      [0, 1, 1.4, 'grub', 'grub', 'dash', 'dash'],
      [6, 0, 1.5, 'grub', 'dash', 'dash'],
      [13, 1, 1, 'dash', 'dash'],
      [14, 0, 1, 'dash', 'dash'],
    ),
    eventWave(
      { time: 7.4, lane: 0 },
      'Sneak attack',
      'Diggers pop up in the middle. Watch for red rings!',
      [0, 0, 1.8, 'grub', 'grub', 'grub'],
      [3, 1, 1.5, 'dash', 'dash'],
      [8, 1, 1.6, 'digger', 'digger'],
      [11, 0, 1.5, 'grub', 'dash'],
      [16, 0, 1.65, 'digger', 'digger', 'digger'],
    ),
    wave(
      'Headbutt derby',
      'Boneheads charge! A Tricera can bounce them back.',
      [0, 0, 2, 'bull', 'grub', 'grub'],
      [5, 1, 1.25, 'dash', 'dash', 'dash'],
      [10, 1, 2, 'bull', 'bull'],
    ),
    eventWave(
      { time: 8.2, lane: 0 },
      'Air show',
      'Ash wings fly past blockers. Try Pteras or Seed pods.',
      [0, 1, 1.8, 'glider', 'glider', 'glider'],
      [4, 0, 1.5, 'grub', 'grub', 'dash'],
      [9, 0, 1.9, 'glider', 'glider', 'glider'],
      [13, 1, 2, 'bull', 'dash'],
    ),
    wave(
      'The decoy',
      'Watch behind the big guys. Diggers are sneaking in.',
      [0, 1, 2, 'bull', 'bull'],
      [3, 0, 1.7, 'grub', 'grub', 'dash'],
      [6, 0, 1.8, 'digger', 'digger'],
      [11, 0, 1.8, 'bull', 'grub', 'dash'],
      [15, 1, 1.3, 'digger', 'digger', 'digger'],
    ),
    eventWave(
      { time: 7.15, lane: 1 },
      'Photo finish',
      'Save Stampede for the sprint down both trails!',
      [0, 0, 2.2, 'bull', 'glider', 'glider'],
      [0, 1, 2.2, 'bull', 'glider', 'glider'],
      [10, 1, 1.85, 'dash', 'dash', 'dash', 'dash'],
      [13, 0, 1.85, 'dash', 'dash', 'dash', 'dash', 'dash'],
    ),
    wave(
      bosses.boss.name,
      bosses.boss.tip,
      [0, 1, 1.6, 'bull', 'glider', 'glider'],
      [2, 0, 1.3, 'dash', 'dash', 'dash'],
      [9, 0, 0, 'boss'],
      [14, 1, 1.65, 'bull', 'dash', 'dash'],
    ),
  ]
}
function volcanoWaves() {
  return [
    wave(
      'Hot feet',
      'Two separate trails! Guard both sides of the hatchery.',
      [0, 0, 1.9, 'grub', 'grub', 'grub'],
      [0, 1, 2, 'grub', 'grub'],
      [8, 1, 1.4, 'grub', 'grub', 'grub'],
      [11, 0, 1.2, 'grub', 'grub'],
    ),
    wave(
      'Ash wings',
      'Seed pods and Stegos can hit flyers above the lava.',
      [0, 1, 2.2, 'grub', 'glider', 'glider'],
      [3, 0, 1.6, 'grub', 'grub'],
      [10, 0, 2.2, 'glider', 'glider', 'glider'],
      [12, 1, 1.7, 'grub', 'grub'],
    ),
    eventWave(
      { time: 6.1, lane: 0, distance: 4.85 },
      'Hot potato',
      'Tricera can pin runners over the sizzling vents.',
      [0, 0, 1.55, 'dash', 'dash', 'dash', 'dash'],
      [5, 1, 1.5, 'grub', 'dash', 'dash', 'dash'],
      [12, 0, 1.4, 'dash', 'dash', 'dash'],
      [15, 1, 1.4, 'dash', 'dash'],
    ),
    wave(
      'Rock and roll',
      'Tricera can bounce a charging Bonehead back into lava.',
      [0, 1, 2.4, 'bull', 'grub'],
      [3, 0, 1.8, 'glider', 'glider'],
      [9, 0, 1.7, 'bull', 'dash', 'dash'],
      [11, 1, 0, 'bull'],
    ),
    eventWave(
      { time: 8.85, lane: 1, distance: 14.55 },
      'Out of the ground',
      'Diggers dodge the first defenses. Guard the bend!',
      [0, 0, 2, 'bull', 'grub'],
      [1, 1, 1.6, 'grub', 'dash', 'dash'],
      [7, 1, 1.7, 'digger', 'digger', 'digger'],
      [11, 1, 2, 'glider', 'glider'],
      [14, 0, 1.7, 'digger', 'digger', 'digger'],
    ),
    wave(
      'Firebirds',
      'Watch the skies on both sides of the crater.',
      [0, 0, 1.7, 'glider', 'glider', 'glider'],
      [0, 1, 1.9, 'bull', 'bull'],
      [9, 1, 1.7, 'glider', 'glider', 'glider', 'glider'],
      [11, 0, 1.8, 'bull', 'dash', 'dash'],
    ),
    eventWave(
      { time: 12.45, lane: 1, distance: 4.65 },
      'Eruption',
      'Hold your Stampede for the second pair of Boneheads.',
      [0, 0, 1.5, 'bull', 'dash', 'dash'],
      [1, 1, 1.5, 'bull', 'dash', 'dash'],
      [10, 0, 1.6, 'bull', 'glider', 'dash', 'dash'],
      [11, 1, 1.6, 'bull', 'glider', 'dash', 'dash'],
    ),
    wave(
      bosses.magma.name,
      bosses.magma.tip,
      [0, 1, 1.6, 'bull', 'glider', 'glider'],
      [0, 0, 1.6, 'grub', 'dash', 'dash'],
      [9, 0, 0, 'magma'],
      [16, 1, 1.5, 'digger', 'digger', 'digger'],
    ),
  ]
}
function bayWaves() {
  return [
    wave(
      'High tide',
      'Hold the crossing or split your herd between the bridges.',
      [0, 0, 1.9, 'grub', 'grub', 'grub'],
      [3, 1, 1.9, 'grub', 'grub', 'grub'],
      [9, 0, 1.6, 'grub', 'grub'],
      [9, 1, 1.6, 'grub', 'grub'],
    ),
    wave(
      'Flower parade',
      'Pink flowers heal nearby raiders. Catch them at the crossing!',
      [0, 0, 1.45, 'grub', 'healer', 'grub', 'grub'],
      [4, 1, 1.5, 'grub', 'grub'],
      [10, 1, 1.5, 'grub', 'healer', 'grub', 'grub'],
    ),
    eventWave(
      { time: 14.1, lane: 1, distance: 11.6 },
      'Wing and wave',
      'Ash wings skip the tide. Plant Seed pods at the crossing.',
      [0, 1, 1.8, 'glider', 'glider', 'glider'],
      [4, 0, 1.6, 'dash', 'dash', 'dash'],
      [9, 0, 2, 'glider', 'glider'],
      [12, 1, 1.5, 'healer', 'grub', 'dash'],
    ),
    wave(
      'Coral crush',
      'Block charging Boneheads with Tricera. Watch them bounce!',
      [0, 0, 1.8, 'bull', 'healer'],
      [3, 1, 1.65, 'dash', 'dash', 'dash'],
      [10, 0, 0, 'bull'],
      [10, 1, 1.6, 'bull', 'healer'],
    ),
    eventWave(
      { time: 7.7, lane: 1, distance: 21.2 },
      'Under the bridge',
      'Diggers pop out by the bridges. Cover both exits.',
      [0, 1, 1.7, 'grub', 'healer', 'grub'],
      [2, 0, 1.5, 'glider', 'glider'],
      [8, 1, 1.7, 'digger', 'digger', 'digger'],
      [10, 0, 1.6, 'dash', 'dash'],
      [15, 0, 1.65, 'digger', 'digger', 'digger'],
    ),
    wave(
      'Seashell sprint',
      'Slow them down on the bridges to let the tide catch up.',
      [0, 0, 1.6, 'bull', 'healer', 'dash', 'dash'],
      [6, 1, 1.4, 'bull', 'dash', 'dash', 'dash'],
      [13, 0, 1.4, 'dash', 'dash', 'dash'],
      [14, 1, 1.4, 'dash', 'dash', 'dash'],
    ),
    eventWave(
      { time: 5.8, lane: 0, distance: 11.6 },
      'Big surf',
      'A Stampede can split up Boneheads and their healers.',
      [0, 1, 1.6, 'bull', 'healer', 'glider'],
      [1, 0, 1.6, 'bull', 'healer', 'glider'],
      [10, 0, 1.5, 'bull', 'healer', 'glider', 'glider'],
      [12, 1, 1.4, 'dash', 'dash', 'dash', 'dash'],
    ),
    wave(
      bosses.splash.name,
      bosses.splash.tip,
      [0, 0, 1.7, 'bull', 'glider', 'glider'],
      [1, 1, 1.5, 'dash', 'dash', 'dash'],
      [8, 1, 1.6, 'splash', 'healer', 'healer'],
      [14, 0, 1.6, 'glider', 'dash', 'dash'],
    ),
  ]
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
    boss: 'boss',
    home: p(8.95, 3.45),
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
    boss: 'magma',
    home: p(8.92, 0),
    zones: [p(0.7, -4.48), p(-1.2, 4.52)],
    // Two independent fronts, wrapping around the crater from opposite sides.
    paths: [
      new Path([
        [-10.82, -2.66],
        [-8.16, -1.21],
        [-4.59, -1.21],
        [-2.18, -3.62],
        [0.7, -4.48],
        [4.94, -4.55],
        [7.73, -3.53],
        [8.74, -1.27],
      ]),
      new Path([
        [-10.17, 4.6],
        [-7.32, 3.66],
        [-5.1, 2.33],
        [-3.39, 2.67],
        [-1.2, 4.52],
        [1.65, 5.21],
        [5.44, 4.24],
        [7.93, 3.63],
        [8.88, 1.27],
      ]),
    ],
    sites: [
      p(-6.65, 0.77),
      p(-4.93, 4.74),
      p(-2.25, -0.21),
      p(0.67, -1.99),
      p(1.84, 2.53),
      p(5.3, -1.43),
      p(5.47, 1.76),
    ],
    guards: [p(5.77, 4.17), p(0.91, -4.5)],
    waves: volcanoWaves(),
    intro: 'Two lava trails curl around the crater. Guard both sides of the nest.',
  },
  {
    name: 'Shell Bay',
    biome: 'bay',
    boss: 'splash',
    home: p(0, 4.67),
    zones: [p(-4.48, 4.61), p(4.48, 4.61)],
    // Meet at the crossing, then circle out to opposite tidal bridges.
    paths: [-1, 1].map(
      (side) =>
        new Path([
          [10.37 * side, -5.1],
          [8.37 * side, -3.17],
          [5.55 * side, -2.82],
          [0, -0.69],
          [-3.75 * side, 0.98],
          [-7.26 * side, 1.38],
          [-8.16 * side, 3.18],
          [-6.83 * side, 4.52],
          [-4.48 * side, 4.61],
          [-1.33 * side, 4.67],
        ]),
    ),
    sites: [
      p(-5.49, -5.36),
      p(-4.43, -0.69),
      p(0, -3.01),
      p(4.43, -0.69),
      p(5.49, -5.36),
      p(-3.08, 2.79),
      p(3.08, 2.79),
    ],
    guards: [p(5.71, 4.61), p(-5.71, 4.61)],
    waves: bayWaves(),
    intro: 'Trails cross, then split for the two tidal bridges. Hold the crossing!',
  },
]
// Alternate encounters come immediately after the player gets a card pick,
// so they can scout the actual wave and choose a counter before it starts.
const rematches = {
  jungle: [
    eventWave(
      { time: 7, lane: 0 },
      'Tunnel race',
      'The race starts underground. Slow the runners at the fork!',
      [0, 0, 1.3, 'digger', 'digger'],
      [0, 1, 1.4, 'grub', 'grub', 'grub'],
      [6, 0, 1.6, 'grub', 'dash', 'dash'],
      [12, 1, 1.5, 'dash', 'dash', 'dash'],
      [16, 1, 0, 'digger'],
    ),
    eventWave(
      { time: 8.5, lane: 1 },
      'Birds of a feather',
      'A flock on one trail, two Boneheads on the other.',
      [0, 0, 2.1, 'glider', 'glider', 'glider'],
      [3, 1, 2.3, 'bull', 'grub', 'grub'],
      [10, 0, 1.9, 'glider', 'glider', 'glider'],
      [11, 1, 2, 'bull', 'dash'],
    ),
    eventWave(
      { time: 6.7, lane: 0 },
      'Dino bowling',
      'Let Tricera bounce the Boneheads into the runners behind them!',
      [0, 1, 2.3, 'bull', 'dash', 'dash'],
      [2, 0, 2.3, 'bull', 'dash', 'dash'],
      [10, 0, 2, 'bull', 'dash', 'dash'],
      [12, 1, 1.4, 'dash', 'dash', 'dash', 'dash'],
    ),
  ],
  lava: [
    eventWave(
      { time: 6.45, lane: 1, distance: 4.6 },
      'Smoke screen',
      'Dashlings sneak in under the Ash wings.',
      [0, 1, 2.1, 'glider', 'dash', 'dash'],
      [4, 0, 1.4, 'grub', 'dash', 'dash'],
      [10, 0, 1.7, 'glider', 'dash', 'dash'],
      [13, 1, 1.3, 'dash', 'dash', 'dash'],
    ),
    eventWave(
      { time: 9.25, lane: 1, distance: 14.55 },
      'Lava tubes',
      'Both tunnels open together. Guard the exits near the vents.',
      [0, 0, 2.1, 'bull', 'grub'],
      [2, 1, 2, 'bull', 'grub'],
      [9, 0, 1.5, 'digger', 'digger'],
      [9, 1, 1.5, 'digger', 'digger'],
      [15, 0, 1.3, 'dash', 'dash'],
      [15, 1, 1.3, 'dash', 'dash'],
    ),
    eventWave(
      { time: 14.05, lane: 0, distance: 4.4 },
      'Sky high',
      'Ash wings first, then an armored stampede.',
      [0, 0, 2, 'glider', 'glider', 'glider'],
      [1, 1, 2, 'glider', 'glider', 'glider'],
      [9, 1, 1.6, 'bull', 'bull', 'dash'],
      [10, 0, 1.8, 'bull', 'bull', 'dash'],
    ),
  ],
  bay: [
    eventWave(
      { time: 5.75, lane: 1, distance: 9.5 },
      'Island hoppers',
      'Ash wings take turns with the flower patrol.',
      [0, 0, 1.9, 'glider', 'glider'],
      [2, 1, 1.4, 'grub', 'healer', 'grub'],
      [9, 1, 1.9, 'glider', 'glider'],
      [11, 0, 1.5, 'dash', 'healer', 'dash', 'dash'],
    ),
    eventWave(
      { time: 5.2, lane: 0, distance: 21.2 },
      'Buried treasure',
      'Guard both bridges. Diggers race the tide!',
      [0, 1, 1.6, 'bull', 'healer', 'grub'],
      [2, 0, 1.5, 'dash', 'dash'],
      [6, 0, 1.9, 'digger', 'digger'],
      [10, 1, 1.5, 'glider', 'glider'],
      [14, 1, 1.8, 'digger', 'digger', 'digger'],
    ),
    eventWave(
      { time: 6.2, lane: 1, distance: 8.6 },
      'Flower power',
      'Three healers! Separate the flowers from the heavy hitters.',
      [0, 0, 1.6, 'bull', 'healer', 'dash'],
      [3, 1, 1.6, 'bull', 'healer', 'grub'],
      [10, 0, 1.4, 'dash', 'dash', 'dash', 'dash'],
      [12, 1, 1.6, 'bull', 'healer', 'glider', 'glider'],
    ),
  ],
}

export function levelForRun(map: number, wins: number): Level {
  const level = levels[map]
  // Four lineups per island. A loss or restart preserves the exact challenge.
  const picks = [[], [0, 1], [1, 2], [0, 2]][wins % 4]
  if (!picks.length) return level
  const waves = level.waves.slice()
  for (const pick of picks) waves[2 + 2 * pick] = rematches[level.biome][pick]
  return { ...level, waves }
}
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
