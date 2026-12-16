// Rows are ordered from the enemy entrance to the nest.
export const hatchInterval = (rank:number) => 1.28 - .075*rank
export const lanes = [-3.4, 0, 3.4]
export const rows = [-3.75, -0.88, 1.99]
export const laneNames = ['Left', 'Middle', 'Right']
export const laneOf = (x: number) => (x < -1.7 ? 0 : x > 1.7 ? 2 : 1)
// Optional goals reward experimenting with a different mechanic on each map.
export const challenges = [
  {
    key: 'burst',
    title: 'Trigger 5 bursts',
    goal: 5,
    tip: 'Rotate the multiplier to a busy lane. Your dino sends the hatchlings automatically.',
  },
  {
    key: 'lanes',
    title: 'Burst in all 3 lanes',
    goal: 3,
    tip: 'Put the multiplier in a different lane each wave. Your dino handles the rest.',
  },
  {
    key: 'grow',
    title: 'Grow 5 berries',
    goal: 5,
    tip: 'Plant a Berry bush in the back. A star plot makes it grow faster.',
  },
  {
    key: 'stampede',
    title: 'Call a stampede',
    goal: 1,
    tip: 'Your dino aims for both pickups. Protect the lanes so the runners can get through.',
  },
  {
    key: 'chill',
    title: 'Chill 6 shells',
    goal: 6,
    tip: 'Hit six different armored raiders with an Ice bloom, Frost runner or Ice stomp.',
  },
  {
    key: 'harvest',
    title: 'Harvest 8 berries',
    goal: 8,
    tip: 'Fill the Harvest gate eight times. Rotate it when the lane gets busy.',
  },
  {
    key: 'thorns',
    title: 'Block 8 bites',
    goal: 8,
    tip: 'Use Thorn logs to soak up 8 bites. Upgrade damaged logs to repair them.',
  },
  {
    key: 'variety',
    title: 'Use all 5 defenses',
    goal: 5,
    tip: 'Have all five kinds of defense on the field at the same time during a wave.',
  },
  {
    key: 'glide',
    title: 'Stop 5 gliders early',
    goal: 5,
    tip: 'Knock out five gliders before they leap. Try leaving the front row open.',
  },
  {
    key: 'combo',
    title: 'Land 8 icy Coco hits',
    goal: 8,
    tip: 'Chill a pack and let Coco drop hit it. Each chilled raider counts.',
  },
  {
    key: 'double',
    title: 'Call 2 stampedes',
    goal: 2,
    tip: 'Collect both pickups in two waves. The Stampede bonus makes this easier.',
  },
  {
    key: 'max',
    title: 'Max out 3 defenses',
    goal: 3,
    tip: 'Keep three level 3 defenses on the field at once during a wave. Try an early Berry bush.',
  },
] as const
export const defenses = [
  {
    name: 'Berry popper',
    short: 'Popper',
    icon: 'berry',
    cost: 4,
    life: 5,
    info: 'Rapid hits straight up this lane. Best behind a wall.',
  },
  {
    name: 'Ice bloom',
    short: 'Frost',
    icon: 'ice',
    cost: 5,
    life: 5,
    info: 'Chills a pack in this lane. Frozen shells lose their armor.',
  },
  {
    name: 'Thorn log',
    short: 'Thorns',
    icon: 'wall',
    cost: 3,
    life: 14,
    info: 'Stops raiders and pokes them back. Place up front.',
  },
  {
    name: 'Berry bush',
    short: 'Bush',
    icon: 'bush',
    cost: 4,
    life: 4,
    info: 'Grows a berry every 4.5s. Upgrades speed it up.',
  },
  {
    name: 'Coco drop',
    short: 'Coco',
    icon: 'coco',
    cost: 7,
    life: 5,
    info: 'Slow, big splashes in this lane or the next. Hits chilled targets harder.',
  },
]
export const price = (kind: number, rank: number) =>
  rank === 0 ? defenses[kind].cost : rank === 1 ? 5 : rank === 2 ? 7 : 0
export const gates = [
  { name: 'Herd', icon: 'dinos', info: 'Spend a dot for a burst of four. Dots grow back over time.' },
  { name: 'Harvest', icon: 'berry', info: 'One runner per egg. Fill three dots to grow a berry.' },
  { name: 'Boom', icon: 'boom', info: 'One runner pops a whole pack. Blasts ignore shell armor.' },
  { name: 'Frost', icon: 'ice', info: 'Two icy runners slow packs and soften shells.' },
  { name: 'Tank', icon: 'wall', info: 'One tough runner pushes through three hits and cracks shells.' },
]
export const boostNames=['Two extra per burst','Double berries','Twin blasts','Three icy runners','Twin tanks']
export const perks = [
  { name: 'Full basket', icon: 'berry', info: 'Get 6 extra berries to build with now.' },
  { name: 'Big family', icon: 'dinos', info: 'Burst gates make an extra hatchling each time.' },
  { name: 'Super soil', icon: 'bush', info: 'All towers and bushes work 30% faster.' },
  { name: 'Second wind', icon: 'bolt', info: 'Your power recharges 30% faster.' },
  { name: 'Nest nurse', icon: 'heart', info: 'Heal 4 hearts. Patch up all surviving towers.' },
  { name: 'Iron bark', icon: 'wall', info: 'Towers gain 5 health and reflect more damage.' },
  { name: 'Juicy fruit', icon: 'berry', info: 'The Harvest gate pays after just two eggs.' },
  { name: 'Quick refill', icon: 'upgrades', info: 'Burst gate dots grow back twice as fast.' },
  { name: 'Stampede', icon: 'star', info: 'One pickup per wave calls in the whole herd.' },
]
export const enemyNames = ['Raiders', 'Sprinters', 'Bruisers', 'Shells', 'Gliders', 'Boss']
export const threats = ['Pack', 'Fast', 'Big', 'Shell', 'Air', 'Boss']
export const counters = [
  'A Popper behind a Thorn log keeps a crowd in check.',
  'Ice blooms slow these speedy little feet.',
  'Their bites hit twice as hard. Use a Thorn log to hold them.',
  'Chill their armor, or blast right through it with Coco or Boom.',
  'They vault your first defense. Leave a second row behind it.',
  'At half health, the boss calls backup in both other lanes.',
]
export const enemyHints = [
  'Tap a gate to give it the boost star.',
  'Sprinters dash fast. Slow them with Ice blooms.',
  'Bruisers bite hard. Let a Thorn log hold them.',
  'Shells resist light hits. Freeze them or use Boom.',
  'Gliders fly over the first defense in their lane.',
  'A giant is coming. Put the multiplier in its lane!',
]
// Each word is a pack. R = regular, S = sprinter, B = bruiser, A = armored, G = glider.
// The route lists the lanes to pressure in order. A + sends a simultaneous split attack.
const packs = {
  trail: 'RR RR RRR RR RS RR RRR',
  twins: 'RR RS RR SS RR RS RR',
  sprint: 'RS SS RRS RR SSS RS SS RRS',
  stomp: 'RBR RR RRB SSS BR RR RBR SRR',
  shell: 'ARR RAR AA RRR ASS BRR RAA RRA',
  swarm: 'RRRRR SSS RRRS RRRR BRS RRRRR SSS RRRS',
  air: 'GGR SRG RRR GS GGSR GBR RRG GSS',
  siege: 'BRA RRRR ARB RBS AAR BRR BB SSSA',
  storm: 'SGG ARRR BG RRSR AAA SSG RRB SSS',
  crown: 'BRA RRSS GGR ARR SSSR BG ARB RRRR',
}
type Pack = keyof typeof packs
type Pattern = [Pack, string]
const waves: Pattern[][] = [
  [
    ['trail', '0210120'],
    ['twins', '1+210+1'],
    ['sprint', '2021102'],
  ],
  [
    ['sprint', '002211'],
    ['trail', '021+20'],
    ['sprint', '1100+22'],
  ],
  [
    ['stomp', '011202'],
    ['swarm', '220011'],
    ['stomp', '102+201'],
  ],
  [
    ['swarm', '12012'],
    ['sprint', '2+0+1'],
    ['stomp', '111202'],
    ['stomp', '201012'],
  ],
  [
    ['shell', '020121'],
    ['swarm', '111022'],
    ['shell', '+1210'],
  ],
  [
    ['swarm', '020120'],
    ['shell', '121200'],
    ['swarm', '+1+1+1'],
  ],
  [
    ['stomp', '221001'],
    ['sprint', '+1+2+0'],
    ['siege', '012120'],
  ],
  [
    ['shell', '02+1'],
    ['siege', '110122'],
    ['swarm', '0+21+'],
    ['siege', '120021'],
  ],
  [
    ['air', '112002'],
    ['sprint', '+1102'],
    ['air', '0+2+1'],
  ],
  [
    ['air', '020112'],
    ['siege', '+1210'],
    ['storm', '1+02+'],
  ],
  [
    ['swarm', '12+10'],
    ['storm', '001122'],
    ['siege', '1++02'],
  ],
  [
    ['storm', '+102'],
    ['siege', '021+12'],
    ['air', '+1+2+0'],
    ['crown', '0+211+'],
  ],
]
export const packNames: Record<Pack, string> = {
  trail: 'Scout patrol',
  twins: 'Two-front rush',
  sprint: 'Speed rush',
  stomp: 'Heavy feet',
  shell: 'Shell parade',
  swarm: 'Popcorn swarm',
  air: 'Glider flock',
  siege: 'Armored push',
  storm: 'Mixed stampede',
  crown: 'Royal rumble',
}
export type Spawn = { lane: number; kind: number }
export type Group = { units: Spawn[]; at: number }
export function scoutLanes(raiders: Spawn[]){
  return lanes.map((_, lane) => {
    const units = raiders.filter((u) => u.lane === lane)
    const counts = enemyNames.map(() => 0)
    for (const u of units) counts[u.kind]++
    // Highlight the most frequent specialist, with bosses always taking priority.
    let kind = 0
    for (let k = 1; k < counts.length; k++) {
      if (counts[k] && (kind === 0 || counts[k] >= counts[kind] || k === 5)) kind = k
    }
    return { count: units.length, kind, counts }
  })
}
export const lineup = (stage: number) => waves[stage].length
export function planWave(stage: number, wave: number, difficulty: number, seed: number) {
  const [pack, route] = waves[stage][wave - 1]
  const boss = stage % 4 === 3 && wave === lineup(stage)
  const turn = (seed + Math.floor(seed / 5) * (wave - 1)) % 3
  const mirror = seed % 2 === 1
  const mapLane = (lane: number) => ((mirror ? 2 - lane : lane) + turn) % 3
  const bossLane = mapLane(stage === 3 ? 1 : stage === 7 ? 0 : 2)
  const entries = packs[pack].split(' ')
  const count = entries.length + Math.floor(stage / 3) + (wave === 1 ? 0 : 1) + (difficulty === 2 ? 1 : 0)
  const interval = (2.06 - 0.018 * stage - 0.042 * (wave - 1)) * [1.17, 1, 0.87][difficulty]
  const groups: Group[] = []
  for (let i = 0; i < count; i++) {
    const units: Spawn[] = []
    const lane = route[i % route.length]
    const kinds = entries[i % entries.length]
    const add = (l: number, c: string) => units.push({ lane: mapLane(l), kind: 'RSBAG'.indexOf(c) })
    for (let j = 0; j < kinds.length; j++) add(lane === '+' ? (j % 2) * 2 : Number(lane), kinds[j])
    if (lane === '+') {
      add(0, 'R')
      add(2, 'R')
    }
    if (stage >= 2 && i % 3 === 1) add((Number(lane) || 0) === 2 ? 0 : 2, 'R')
    if (stage >= 5 && i % 2 === 0) add((wave + i) % 3, stage >= 9 ? 'S' : 'R')
    if (stage >= 8 && difficulty > 0 && i % 3 === 0) add((i + 1) % 3, 'R')
    // Later waves hit more than one lane together. Keep the middle lane relevant even in a flank rush.
    const pressure = stage + wave - 1 + (difficulty === 2 ? 1 : difficulty === 0 ? -10 : 0)
    if (pressure >= 1 && i % 2 === 0) add((i + wave) % 3, 'R')
    if (pressure >= 3) add((i + wave) % 3, i % 3 === 0 ? 'S' : 'R')
    if (pressure >= 5 && i % 2 === 1) add((i + wave + 1) % 3, stage >= 4 ? 'A' : 'B')
    if (pressure >= 8 && i % 3 !== 2) add((i + 2) % 3, i % 3 === 1 ? 'B' : 'S')
    if (pressure >= 12 && i % 3 === 0) add((i + wave) % 3, i % 2 ? 'A' : 'R')
    if (pressure >= 14 && i % 3 === 2) add((i + 1) % 3, 'R')
    if (stage >= 2 && stage <= 6 && wave >= 2 && difficulty > 0 && i % 2 === 0) add((i + 1) % 3, 'S')
    if (boss && i === 2) units.unshift({ lane: bossLane, kind: 5 })
    // A lull between the two packs gives players time to spend the first harvest.
    groups.push({ units, at: i * interval + (i>=Math.ceil(count/2)?[3,2.4,1.5][difficulty]:0) })
  }
  const totals = scoutLanes(groups.flatMap(g=>g.units))
  const gate =
    stage < 2 ? 2 : stage === 2 ? 4 : stage === 3 ? 2 : stage === 4 ? 3 : [2, 3, 4][(wave + stage + seed) % 3]
  const hint = boss
    ? 5
    : pack === 'air' || pack === 'storm'
      ? 4
      : pack === 'shell' || pack === 'siege'
        ? 3
        : pack === 'stomp'
          ? 2
          : pack === 'sprint'
            ? 1
            : 0
  return {
    groups,
    totals,
    bossLane,
    gate,
    hint,
    name: boss ? 'Crown challenge' : packNames[pack],
    duration: groups[count - 1].at + interval,
  }
}
