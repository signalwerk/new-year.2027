import type { Lane, Pt, Sim, Split } from './sim.ts'
import * as T from './tuning.ts'

/**
 * Endless playground, laid out one "scene" at a time.
 * Visual grammar: outlined things are toys (push, ride, topple them), solid black kills.
 * Widths are expressed in seconds of marching, so scenes stay fair as the pace rises.
 */
type Holes = Partial<Record<Lane, [number, number][]>>
type Scene = { name: string; from: number; weight: number; /** Mostly wins or mostly costs walkers. */ mood?: 'gain' | 'risk'; build: (l: Level) => void }

/** Height of one of the roads of a divider at x. */
export function roadY(s: Split, lane: Lane, x: number) {
  if (s.flip && lane) return s.y - s.up
  const k = Math.min(1, Math.max(0, Math.min(x - s.from, s.to - x) / s.ramp))
  return s.y + (lane === 1 ? -s.up : lane === 2 ? 0 : s.down + (s.bend?.(x) ?? 0)) * k
}

export class Level {
  /** Where the next piece of ground starts. */
  x = -14
  y = 0
  /** Ideal take-off points. Only used by the playtest bot. */
  cues: { x: number }[] = []
  log: { x: number; name: string }[] = []

  readonly sim: Sim
  private open: Pt[] = [{ x: -14, y: 0 }]
  private capStart = true
  private base: Pt[] = [{ x: -14, y: 0 }]
  private started = false
  private script: string[] = []
  private recent: string[] = []

  constructor(sim: Sim) {
    this.sim = sim
    if (sim.phase === 'play') this.begin()
  }

  begin() {
    this.started = true
    this.script = ['pit', 'grunts', 'cart', 'bubbles', 'thief', 'roller', 'trident', 'traps', 'big', 'tower', 'moon', 'catapult', 'charge', 'gates', 'bomb', 'mirror', 'snapper', 'hoop']
  }

  fill() {
    const until = this.sim.right + (this.started ? 16 : 4)
    while (this.x < until) {
      if (!this.started) this.flat(4)
      else if (this.x < this.sim.lead + 9) this.flat(this.sim.lead + 9 - this.x)
      else this.next()
      this.flush(false)
    }
    while (this.base.length > 2 && this.base[1].x < this.sim.camX - 12) this.base.shift()
  }

  /** Height of the road at x, also across gaps. */
  baseline(x: number) {
    const b = this.base
    if (x <= b[0].x) return b[0].y
    for (let i = 1; i < b.length; i++) {
      if (x <= b[i].x) {
        const t = (x - b[i - 1].x) / (b[i].x - b[i - 1].x || 1)
        return b[i - 1].y + (b[i].y - b[i - 1].y) * t
      }
    }
    return b[b.length - 1].y
  }

  get d() {
    return T.difficulty(this.x - this.sim.startX)
  }
  get p() {
    return T.paceAt(this.x - this.sim.startX)
  }
  r(a: number, b: number) {
    return a + (b - a) * this.sim.rnd()
  }
  n(a: number, b: number) {
    return Math.floor(this.r(a, b + 1))
  }

  private next() {
    let scene: Scene | undefined
    const wanted = this.script.shift()
    if (wanted) scene = SCENES.find((s) => s.name === wanted)
    if (!scene) {
      const pool = SCENES.filter((s) => s.from <= this.d && !this.recent.includes(s.name))
      // A small crowd meets more friends, a big one more trouble.
      const crowd = this.sim.walkers.length
      const lean = { gain: crowd < 6 ? 2.6 : crowd > 24 ? 0.25 : crowd > 16 ? 0.5 : 1, risk: crowd < 6 ? 0.85 : crowd > 16 ? 2.4 : 1 }
      const weigh = (s: Scene) => s.weight * (s.mood ? lean[s.mood] : 1)
      let pick = this.r(0, pool.reduce((sum, s) => sum + weigh(s), 0))
      scene = pool.find((s) => (pick -= weigh(s)) <= 0) ?? pool[0]
    }
    this.recent = [...this.recent, scene.name].slice(-6)
    this.log.push({ x: this.x, name: scene.name })
    const before = this.sim.props.length
    scene.build(this)
    this.flat(this.p * (0.85 - 0.45 * this.d))
    for (const p of this.sim.props.slice(before)) if (LOOSE.has(p.kind)) p.limit ??= this.x - 2.5
  }

  // ---- ground ---------------------------------------------------------------

  to(x: number, y = this.y) {
    this.x = x
    this.y = y
    this.open.push({ x, y })
    this.base.push({ x, y })
  }
  flat(len: number) {
    this.to(this.x + len)
  }
  /** Nothing to stand on for `len`, landing `dy` lower (or higher). */
  gap(len: number, dy = 0) {
    this.flush(true)
    this.x += len
    this.y += dy
    this.open = [{ x: this.x, y: this.y }]
    this.base.push({ x: this.x, y: this.y })
    this.capStart = true
  }
  /**
   * The road splits in two (three with `mid`) and meets again after `len`. Holes are [from, to], measured from the split.
   * With `flip` the high road is a ceiling: those sent there fall up, and back down at the end.
   */
  divide(
    len: number,
    o: { up: number; down: number; ramp: number; flip?: boolean; mid?: boolean; cap?: number; bend?: (x: number) => number; gate?: boolean; roof?: [number, number] },
    holes: Partial<Record<Lane, [number, number][]>>,
  ) {
    this.flush(false)
    const x0 = this.x
    const y = this.y
    const flip = o.flip ?? false
    const at = (lane: Lane) => (holes[lane] ?? []).map(([a, b]): [number, number] => [x0 + a, x0 + b]).sort((a, b) => a[0] - b[0])
    const split: Split = { ...o, from: x0, to: x0 + len, y, next: o.cap || this.sim.rnd() < 0.5 ? 0 : 1, flip, holes: { 0: at(0), 1: at(1), 2: at(2) } }
    for (const lane of (o.mid ? [1, 2, 0] : [1, 0]) as Lane[]) {
      const roof = flip && lane === 1
      let from = roof ? (o.roof?.[0] ?? x0 + this.p * 0.2) : x0
      let start = roof
      const lay = (to: number, end: boolean) => {
        // Straight lines between the corners, small steps where the road is wavy.
        const xs = [from, to]
        if (!roof) for (const c of [x0 + o.ramp, x0 + len - o.ramp]) if (c > from && c < to) xs.push(c)
        if (o.bend && lane === 0) for (let x = from + 0.5; x < to - 0.2; x += 0.5) xs.push(x)
        this.sim.addGround(xs.sort((a, b) => a - b).map((x) => ({ x, y: roadY(split, lane, x) })), start, end, lane, roof)
      }
      for (const [a, b] of split.holes![lane]) {
        lay(a, true)
        from = b
        start = true
      }
      lay(roof ? (o.roof?.[1] ?? x0 + len + 1) : x0 + len, roof)
    }
    this.sim.splits.push(split)
    this.x = x0 + len
    this.base.push({ x: this.x, y })
    this.open = [{ x: this.x, y }]
  }
  wide(from: number, zoom: number) {
    this.sim.wides.push({ from, to: this.x, zoom })
  }
  private flush(end: boolean) {
    if (this.open.length > 1) {
      this.sim.addGround(this.open, this.capStart, end)
      this.capStart = false
    }
    this.open = [{ x: this.x, y: this.y }]
  }

  // ---- decoration -------------------------------------------------------------

  /** Seconds a hop lasts when it lands `up` higher than it started. */
  air(up = 0, power = T.JUMP, weight = 1) {
    const g = T.GRAVITY * weight
    return (power + Math.sqrt(Math.max(0, power * power - 2 * g * up))) / g
  }
  /** Middle of the stretch from which a hop clears something as tall as spikes that starts at x. */
  over(x: number, width = 0.85) {
    return x + width / 2 - (this.p * this.air()) / 2
  }
  /** Dots along the path of a jump that takes off at x. */
  arc(x: number, y: number, count: number, power = T.JUMP, weight = 1, dir = 1) {
    const air = this.air(0, power, weight)
    for (let i = 1; i <= count; i++) {
      const t = (air * i) / (count + 1)
      this.sim.dots.push({ x: x + this.p * t, y: y - dir * (T.RADIUS + power * t - (T.GRAVITY * weight * t * t) / 2), eaten: false })
    }
  }
  /** A hop to take: tells the bot, and shows the way with dots. */
  hop(x: number, y: number, count = 3) {
    this.cue(x)
    if (count) this.arc(x, y, count)
  }
  friends(x: number, y: number, count: number, flip = false) {
    for (let i = 0; i < count; i++) this.sim.strays.push({ x: x + i * 1.05, y, joined: false, flip })
  }
  /** A friend in a bubble, right where a hop peaks. */
  bubble(x: number, y: number) {
    this.sim.strays.push({ x, y: y - 2.9, joined: false, bubble: true })
  }
  row(x: number, y: number, count: number, gap = 1) {
    for (let i = 0; i < count; i++) this.sim.dots.push({ x: x + i * gap, y: y - 0.6, eaten: false })
  }
  /** A black one that reaches x just as the crowd does. */
  grunt(x: number, y: number, speed: number, spiky = false) {
    return this.sim.addGrunt(x + this.lag(speed), y, speed, spiky)
  }
  /** How far something moves between coming into view and meeting the crowd. */
  private lag(speed: number) {
    return (speed * (this.sim.ahead + 1)) / (this.p + speed)
  }
  /** Meets the front-runner at x. The hop has to come early, so that the tail gets over it too. */
  roller(x: number, y: number, speed: number, r = 0.7) {
    this.cue(x - this.p * 0.56)
    return this.sim.addRoller(x + this.lag(speed), y, speed, r)
  }
  /** Something to hop on one of several roads. All of it fits into `span`, so one tap can answer for every road. */
  block(lane: Lane, y: number, x: number, span: number, late: boolean, holes: Holes, x0: number) {
    const pick = this.r(0, 1)
    const n = this.d > 0.35 ? this.n(2, 3) : this.n(1, 2)
    const w = pick < 0.34 ? span * this.r(0.75, 1) : pick > 0.88 ? 1.6 : n * 0.85
    const at = late ? x + span - w : x
    if (pick < 0.34) {
      holes[lane]!.push([at - x0, at - x0 + w])
      // Only on the lowest road: from a higher one it would hang down onto the next.
      if (lane === 0 && this.d > 0.12 && pick < 0.16) this.sim.addSnapper(at + w / 2, y).lane = lane
    } else if (pick < 0.54) this.sim.addSpikes(at, y, n, 0.85, 1).lane = lane
    else if (pick < 0.72) this.sim.addTrap(at, y, n).lane = lane
    else if (pick < 0.88) for (let k = 0; k < 2; k++) this.grunt(x + 0.4 + k * 1.2, y, 0.3).lane = lane
    else this.sim.addSaw(at + 0.8, y, 0.35, 2.4).lane = lane
  }
  /** Road that a bomb can blow holes into, over a pit. */
  slabs(n: number, w = 1.5) {
    for (let i = 0; i < n; i++) this.sim.addBox(this.x + (i + 0.5) * w, this.y + 0.3, w - 0.06, 0.6, 0.6, 'slab').body.setStatic()
    this.gap(n * w)
  }
  cue(x: number) {
    this.cues.push({ x })
  }
}

/** Things that can be shoved along the road. */
const LOOSE = new Set(['box', 'ball', 'bomb', 'cage'])

const SCENES: Scene[] = [
  {
    // Black and heavy. The front-runner gets over it easily, the question is who else does.
    name: 'roller', from: 0, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(1, 1 + Math.round(l.d * 2))
      l.flat(l.p * 0.7)
      for (let i = 0; i < n; i++) {
        l.roller(l.x, l.y, 3.4 + 2.2 * l.d, 0.7 + 0.15 * l.d)
        l.flat(l.p * (1.7 - 0.2 * l.d))
      }
    },
  },
  {
    // The same on two roads at once.
    name: 'rush', from: 0.3, weight: 2.4, mood: 'risk',
    build(l) {
      l.flat(2)
      const o = { up: 2.6, down: 2.6, ramp: 5 }
      const x0 = l.x
      const n = l.n(2, 3)
      const beat = l.p * 1.5
      const first = x0 + o.ramp + l.p * 1.1
      for (let i = 0; i < n; i++) {
        const x = first + i * beat
        const a: Lane = l.r(0, 1) < 0.5 ? 0 : 1
        l.roller(x, l.y + (a ? -o.up : o.down), 2.8 + 1.8 * l.d, 0.65).lane = a
        const b: Lane = a ? 0 : 1
        if (l.r(0, 1) < 0.5) l.sim.addTrap(x - l.p * 0.3, l.y + (b ? -o.up : o.down), l.d > 0.6 ? 4 : 3).lane = b
        else l.bubble(x - l.p * 0.16, l.y + (b ? -o.up : o.down))
      }
      l.divide(first - x0 + (n - 1) * beat + l.p * 0.7 + o.ramp, o, { 0: [], 1: [] })
      l.wide(x0, 0.9)
      l.flat(1)
    },
  },
  {
    // Black ones at a run.
    name: 'charge', from: 0, weight: 2.6, mood: 'risk',
    build(l) {
      l.flat(l.p * 0.7)
      const n = l.n(2, 3)
      const speed = 2.2 + 1.4 * l.d
      l.cue(l.x + (n - 1) * 0.6 - l.p * 0.55)
      for (let i = 0; i < n; i++) l.grunt(l.x + i * 1.2, l.y, speed, l.r(0, 1) < 0.3 + 0.4 * l.d)
      l.flat(l.p * 1.1)
    },
  },
  {
    // Tips in the road. The first ones across set them off for everybody behind.
    name: 'traps', from: 0, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(2, 3 + Math.round(l.d * 2))
      l.flat(l.p * 0.5)
      for (let i = 0; i < n; i++) {
        const w = Math.round((l.p * (0.32 + 0.16 * l.d)) / 0.85)
        l.hop(l.over(l.x, w * 0.85), l.y)
        l.sim.addTrap(l.x, l.y, w)
        l.flat(l.p * (1.3 - 0.2 * l.d))
      }
    },
  },
  {
    // Something lives in the pit. Cross it at the very top of the hop.
    name: 'snapper', from: 0, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(1, 2 + Math.round(l.d))
      l.flat(1)
      for (let i = 0; i < n; i++) {
        const w = l.p * (0.36 + 0.08 * l.d)
        const x = l.x + w / 2
        l.hop(x - (l.p * l.air()) / 2, l.y)
        if (l.d > 0.45) for (const side of [-1, 1]) l.sim.addSnapper(x + side * 0.75, l.y)
        else l.sim.addSnapper(x, l.y)
        l.gap(w)
        l.flat(l.p * (0.95 - 0.15 * l.d))
      }
    },
  },
  {
    // Every other walker goes up, the rest go down, and one button hops both.
    // Beats: the same on both roads, only on one, a little apart, or teeth that forbid hopping at all.
    name: 'divider', from: 0, weight: 2, mood: 'risk',
    build(l) {
      l.flat(2)
      const o = { up: 2.6, down: 2.6, ramp: 5 }
      const beat = l.p * (1.28 - 0.2 * l.d)
      const n = l.n(3, 4 + Math.round(l.d * 2))
      const x0 = l.x
      const roads = [l.y + o.down, l.y - o.up]
      const holes: Holes = { 0: [], 1: [] }
      // Everything one hop has to clear, on both roads together.
      const span = l.p * (0.32 + 0.2 * l.d)
      let hushed = false
      for (let i = 0; i < n; i++) {
        const x = x0 + o.ramp + l.p * 0.5 + i * beat
        const a: Lane = l.r(0, 1) < 0.5 ? 0 : 1
        const b: Lane = a ? 0 : 1
        const kind = l.r(0, 1)
        if (kind < 0.2 && i > 0 && !hushed) {
          hushed = true
          l.sim.addTeeth(x - 0.4, roads[a] - 2.1, 4).lane = a
          if (l.r(0, 1) < 0.5) l.friends(x, roads[b], 2)
          else l.row(x, roads[b], 3)
          continue
        }
        hushed = false
        const take = l.over(x, span)
        l.hop(take, roads[a])
        l.block(a, roads[a], x, span, false, holes, x0)
        if (kind < 0.65) l.block(b, roads[b], x, span, true, holes, x0)
        else if (kind < 0.8) l.bubble(take + l.p * 0.4, roads[b])
        else l.arc(take, roads[b], 3)
      }
      l.divide(o.ramp * 2 + l.p * 0.5 + (n - 1) * beat + l.p * 0.85, o, holes)
      l.wide(x0, 0.92)
      l.row(l.x + 0.5, l.y, 4)
      l.flat(1)
    },
  },
  {
    // Three roads, three front-runners, one button.
    name: 'trident', from: 0, weight: 3.2, mood: 'risk',
    build(l) {
      l.flat(1.5)
      const o = { up: 4.3, down: 4.3, ramp: 7, mid: true }
      const x0 = l.x
      const roads = [l.y + o.down, l.y - o.up, l.y]
      const holes: Holes = { 0: [], 1: [], 2: [] }
      const beat = l.p * (1.4 - 0.2 * l.d)
      const n = l.n(3, 4 + Math.round(l.d * 2))
      const span = l.p * (0.34 + 0.18 * l.d)
      let free = l.n(0, 2)
      for (let i = 0; i < n; i++) {
        const x = x0 + o.ramp + l.p * 0.5 + i * beat
        const take = l.over(x, span)
        l.cue(take)
        // One of the three has friends in the air, the others have trouble under their feet.
        free = (free + l.n(1, 2)) % 3
        for (const lane of [0, 1, 2] as Lane[]) {
          if (lane !== free) l.block(lane, roads[lane], x, span, lane === 0, holes, x0)
          else if (i % 2 === 0) l.bubble(take + l.p * 0.4, roads[lane])
          else if (i > 1 || l.d > 0.3) l.block(lane, roads[lane], x, span, true, holes, x0)
          else l.arc(take, roads[lane], 3)
        }
      }
      l.divide(o.ramp * 2 + l.p * 0.5 + (n - 1) * beat + l.p * 0.85, o, holes)
      l.wide(x0, 0.72)
      l.row(l.x + 0.5, l.y, 4)
      l.flat(1)
    },
  },
  {
    // Six of them take the cart. It hops as one, over the holes in a wavy track, and falls as one.
    name: 'cart', from: 0, weight: 3.2, mood: 'risk',
    build(l) {
      l.flat(2)
      const x0 = l.x
      const ramp = 5
      const from = x0 + ramp + 0.6
      const beat = l.p * (1.42 - 0.2 * l.d)
      const n = l.n(3, 5)
      const span = l.p * (0.4 + 0.14 * l.d)
      const wave = l.r(0.35, 0.65)
      const o = { up: 2.8, down: 3.2, ramp, cap: 6, bend: (x: number) => (x < from ? 0 : wave * Math.sin(((x - from) / beat) * Math.PI)) }
      const high = l.y - o.up
      const low = (x: number) => l.y + o.down + o.bend(x)
      const holes: Holes = { 0: [], 1: [] }
      const first = from + l.p * 1.25
      for (let i = 0; i < n; i++) {
        const x = first + i * beat
        const take = l.over(x, span)
        l.hop(take, low(take), 4)
        holes[0]!.push([x - x0, x + span * l.r(0.8, 1) - x0])
        if (l.r(0, 1) < 0.8) l.block(1, high, x, span, true, holes, x0)
        else l.bubble(take + l.p * 0.4, high)
        // Whoever stands on the rails gets run over.
        if (i && l.r(0, 1) < 0.5) l.sim.addGrunt(x - beat * 0.42, low(x - beat * 0.42), 0, l.r(0, 1) < 0.5).lane = 0
      }
      const to = first + (n - 1) * beat + l.p * 0.95
      l.sim.addRide('cart', from, to, 6)
      l.divide(to - x0 + ramp + 1.5, o, holes)
      l.wide(x0, 0.8)
      l.flat(1)
    },
  },
  {
    // Half of them become one big walker. It flattens everything black, but it cannot walk on air.
    name: 'big', from: 0, weight: 3, mood: 'risk',
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      const o = { up: 3, down: 3.4, ramp: 5.5, cap: 9 }
      const from = x0 + o.ramp + l.p * 0.25
      const beat = l.p * (1.6 - 0.2 * l.d)
      const n = l.n(3, 4)
      const span = l.p * (0.38 + 0.14 * l.d)
      const high = l.y - o.up
      const low = l.y + o.down
      const holes: Holes = { 0: [], 1: [] }
      const first = from + l.p * 1.6
      const prey = (x: number, room: number) => {
        const pick = l.r(0, 1)
        if (pick < 0.4) for (let k = 0; k * 0.85 < room; k++) l.sim.addSpikes(x + k * 0.85, low, 1, 0.85, 1).lane = 0
        else for (let k = 0; k * 1.1 < room; k++) l.sim.addGrunt(x + k * 1.1, low, 0, pick > 0.75).lane = 0
      }
      prey(from + l.p * 0.45, l.p * 0.45)
      for (let i = 0; i < n; i++) {
        const x = first + i * beat
        const take = l.over(x, span)
        l.hop(take, low, 4)
        holes[0]!.push([x - x0, x + span - x0])
        if (l.r(0, 1) < 0.8) l.block(1, high, x, span, false, holes, x0)
        else l.bubble(take + l.p * 0.4, high)
        if (i < n - 1) prey(x + span + l.p * 0.3, beat - span - l.p * 0.75)
      }
      const to = first + (n - 1) * beat + l.p * 1
      l.sim.addRide('big', from, to, 9)
      l.divide(to - x0 + o.ramp + 1.5, o, holes)
      l.wide(x0, 0.8)
      l.flat(1)
    },
  },
  {
    // Hardly any weight on the high road: the same tap is one long flight up there and two short hops down here.
    name: 'moon', from: 0, weight: 3, mood: 'risk',
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      const o = { up: 2.6, down: 3, ramp: 5 }
      const high = l.y - o.up
      const low = l.y + o.down
      const holes: Holes = { 0: [], 1: [] }
      const float = l.air(0, T.JUMP, T.FLOAT)
      const beat = l.p * 1.06
      const n = l.n(2, 3 + Math.round(l.d))
      const span = l.p * (0.32 + 0.16 * l.d)
      const wide = l.p * (0.98 + 0.2 * l.d)
      const first = x0 + o.ramp + l.p * 0.7
      for (let i = 0; i < n; i++) {
        const take = first + i * beat * 2
        const under = take + (l.p * l.air()) / 2 - span / 2
        l.cue(take)
        l.cue(take + beat)
        const mid = take + (l.p * float) / 2
        holes[1]!.push([mid - wide / 2 - x0, mid + wide / 2 - x0])
        l.arc(take, high, 7, T.JUMP, T.FLOAT)
        l.sim.strays.push({ x: mid, y: high - 5.4, joined: false, bubble: true })
        l.block(0, low, under, span, false, holes, x0)
        if (l.r(0, 1) < 0.75) l.block(0, low, under + beat, span, true, holes, x0)
        else l.bubble(take + beat + l.p * 0.4, low)
      }
      const end = first + n * beat * 2 + l.p * 0.1
      l.divide(end - x0 + o.ramp, o, holes)
      l.sim.zones.push({ from: x0 + o.ramp, to: end, y: high, lane: 1 })
      l.wide(x0, 0.7)
      l.flat(l.p * 0.3)
    },
  },
  {
    // A black bird carries some of them off. Three knocks from below and they are free, with two strangers on top.
    name: 'thief', from: 0, weight: 3, mood: 'risk',
    build(l) {
      l.flat(l.p * 0.4)
      const x0 = l.x
      const dips: number[] = []
      let x = x0 + l.p * 2.9
      const n = 4
      for (let i = 0; i < n; i++) {
        dips.push(x)
        l.hop(x - l.p * 0.4, l.y, 3)
        // The same hop often has to clear something as well.
        if (l.r(0, 1) < 0.5 + 0.4 * l.d) {
          const w = l.d > 0.4 ? 3 : 2
          l.sim.addSpikes(x - w * 0.42, l.y, w, 0.85, 1)
        }
        x += l.p * (1.45 - 0.2 * l.d)
      }
      l.sim.addThief(x0, l.y, dips)
      l.flat(x - x0 + l.p * 0.2)
      l.wide(x0, 0.76)
    },
  },
  {
    // The high half runs over a catapult. Land in the spoon and it throws them to a shelf full of friends,
    // but the same tap has to get the low half across its own trouble.
    name: 'catapult', from: 0, weight: 3.4, mood: 'gain',
    build(l) {
      l.flat(2)
      const o = { up: 2.6, down: 2.6, ramp: 4.5 }
      const x0 = l.x
      const high = l.y - o.up
      const low = l.y + o.down
      const shelf = high - 3.7
      const fly = l.air(3.7, T.FLING)
      const trouble = (take: number) => {
        const w = l.d > 0.5 ? 4 : l.d > 0.2 ? 3 : 2
        l.sim.addSpikes(take + l.p * 0.4 - w * 0.42, low, w, 0.85, 1).lane = 0
      }

      const spoon = x0 + o.ramp + l.p * 1.25
      const take = spoon - l.p * l.air()
      l.sim.addCatapult(spoon, high, l.p * (0.24 - 0.06 * l.d), 1)
      l.hop(take, high, 4)
      trouble(take)
      l.arc(spoon, high, 6, T.FLING)

      // First shelf, a gap, and the better half of the treasure behind it.
      const land = spoon + l.p * fly
      const a = land - l.p * 0.45
      const edge = land + l.p * 0.95
      l.sim.addPlatform(a, shelf, edge - a)
      l.friends(land + 0.6, shelf, 3)
      const jump = edge - 0.7
      l.cue(jump)
      l.arc(jump, shelf, 3)
      trouble(jump)
      const b = edge + l.p * 0.36
      const n = 4 + Math.round(l.d * 2)
      const end = Math.max(b + l.p * 0.9, jump + l.p * l.air() + n * 1.05 + 0.6)
      l.sim.addPlatform(b, shelf, end - b)
      l.friends(end - 0.6 - n * 1.05, shelf, n)

      const len = end - x0 + l.p * 0.35 + o.ramp
      // Whoever misses the spoon runs out of road and joins the others below.
      l.divide(len, o, { 0: [], 1: [[spoon + l.p * 0.3 - x0, len - o.ramp]] })
      l.wide(x0, 0.78)
      l.flat(l.p * 0.75)
    },
  },
  {
    // A black gate on one road, its bell above the other. Hop at the right spot and one half frees the other.
    name: 'gates', from: 0, weight: 3, mood: 'risk',
    build(l) {
      l.flat(2)
      const o = { up: 2.8, down: 2.8, ramp: 5 }
      const x0 = l.x
      const roads = { 1: l.y - o.up, 0: l.y + o.down }
      const n = l.n(1, 2 + Math.round(l.d))
      let a: Lane = l.r(0, 1) < 0.5 ? 0 : 1
      let x = x0 + o.ramp + l.p * 0.55
      for (let i = 0; i < n; i++) {
        const b: Lane = a ? 0 : 1
        const take = x - (l.p * l.air()) / 2
        const gate = l.sim.addGate(x + l.p * 0.72, roads[b], b)
        l.sim.addBell(x, roads[a] - 3.85, a, gate)
        l.cue(take)
        l.arc(take, roads[a], 2)
        // The half that waits for the gate has something to hop as well.
        if (l.r(0, 1) < 0.3 + 0.5 * l.d) l.sim.addSpikes(x - 0.85, roads[b], 2, 0.85, 1).lane = b
        l.friends(gate.px + 1.4, roads[b], l.n(1, 3))
        x += l.p * (1.75 - 0.2 * l.d)
        a = b
      }
      l.divide(x - l.p * 0.45 - x0 + o.ramp, o, { 0: [], 1: [] })
      l.wide(x0, 0.88)
      l.flat(1)
    },
  },
  {
    // Hop into the button and gravity turns: up there is a ceiling full of friends. It ends in mid-air, though,
    // and only a hop into the second button brings everybody back down. Whoever misses the first one stays below.
    name: 'mirror', from: 0, weight: 3, mood: 'gain',
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      const up = 6.8
      const roof = l.y - up
      const beat = l.p * (1.5 - 0.2 * l.d)
      const n = l.n(2, 3 + Math.round(l.d))
      const holes: Holes = { 0: [], 1: [] }
      const span = l.p * (0.3 + 0.18 * l.d)

      const first = x0 + l.p * 0.9
      l.sim.switches.push({ x: first, y: l.y - 3.5, up: true, pulse: 0 })
      l.hop(first - l.p * 0.4, l.y, 2)

      let take = first + l.p * 1.15
      l.friends(take - l.p * 0.42, roof, 2, true)
      for (let i = 0; i < n; i++) {
        const x = take + (l.p * l.air()) / 2 - span / 2
        l.cue(take)
        l.arc(take, roof, 3, T.JUMP, 1, -1)
        const size = l.d > 0.35 ? l.n(2, 3) : l.n(1, 2)
        if (l.r(0, 1) < 0.4) holes[1]!.push([x - x0, x + span - x0])
        else {
          const teeth = l.sim.addTeeth(x + span / 2 - size * 0.42, roof + 1, size)
          teeth.lane = 1
          teeth.rooted = true
        }
        // Down here nothing is given away, but it is quieter.
        if (l.r(0, 1) < 0.4 + 0.3 * l.d) l.sim.addSpikes(x + span / 2 - 0.42, l.y, 1, 0.85, 1).lane = 0
        l.friends(take + l.p * l.air() + 0.3, roof, i === n - 1 ? 3 : 2, true)
        take += beat
      }

      const last = take + l.p * 0.5
      l.sim.switches.push({ x: last, y: roof + 3.5, up: false, pulse: 0 })
      l.cue(last - l.p * 0.4)
      l.arc(last - l.p * 0.4, roof, 2, T.JUMP, 1, -1)
      const edge = last - l.p * 0.14
      l.divide(edge + l.p * 1.25 - x0, { up, down: 0, ramp: 0.01, flip: true, gate: true, roof: [first + l.p * 0.05, edge] }, holes)
      l.wide(x0, 0.92)
      l.flat(1)
    },
  },
  {
    // Floor by floor: every hop at the very edge leads one higher, and the best is on top.
    name: 'tower', from: 0, weight: 3, mood: 'gain',
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      const step = 2.4
      const floors = 3
      const reach = l.p * l.air(step)
      let take = x0
      for (let i = 1; i <= floors; i++) {
        const land = take + reach
        const w = l.p * (i === floors ? 1.25 : 0.72 - 0.1 * l.d)
        const start = Math.max(take + l.p * 0.22, land - l.p * 0.32)
        l.hop(take, l.y - step * (i - 1))
        l.sim.addPlatform(start, l.y - step * i, w)
        if (i === floors) {
          const n = Math.min(7, Math.floor((start + w - land - 0.4) / 1.05))
          l.friends(start + w - 0.4 - n * 1.05, l.y - step * i, n)
        } else l.friends(Math.max(start + 0.7, start + w - 0.7 - l.p * 0.38), l.y - step * i, 1)
        take = start + w - 0.7
      }
      const end = take + 0.7
      // Down here it is not empty either.
      for (let at = x0 + l.p * 1.3; at < end - l.p * 0.3; at += l.p * 1.25) {
        if (l.r(0, 1) < 0.5) l.sim.addSpikes(at, l.y, 1, 0.85, 1).lane = 0
        else for (let k = 0; k < 2; k++) l.grunt(at + 0.4 + k * 1.2, l.y, 0.3).lane = 0
      }
      l.flat(end - x0 + l.p * 0.9)
      l.wide(x0, 0.76)
    },
  },
  {
    // Friends in bubbles, one per hop. The road below has its own idea of the rhythm.
    name: 'bubbles', from: 0, weight: 2.6, mood: 'gain',
    build(l) {
      const n = l.n(3, 4 + Math.round(l.d))
      l.flat(l.p * 0.5)
      for (let i = 0; i < n; i++) {
        const mid = l.x + l.p * 0.45
        l.bubble(mid, l.y)
        l.cue(mid - l.p * 0.4)
        if (l.d > 0.08 && i && l.r(0, 1) < 0.35 + 0.4 * l.d) {
          const w = l.d > 0.4 ? 2 : 1
          l.sim.addSpikes(mid + l.p * l.r(-0.08, 0.08) - w * 0.42, l.y, w, 0.85, 1)
        }
        l.flat(l.p * (1.2 - 0.15 * l.d))
      }
    },
  },
  {
    // Hop to the high road with its friends and holes, or stay low between the spikes and the black ones.
    name: 'fork', from: 0, weight: 3, mood: 'gain',
    build(l) {
      const high = l.r(0, 1) < 0.6
      l.flat(1.5)
      const x0 = l.x
      const segs = l.n(2, 3)
      let x = x0 + 1.6
      let up = 2.4
      if (high) l.cue(x0)
      l.arc(x0, l.y, 3)
      for (let i = 0; i < segs; i++) {
        const w = l.p * (i ? 0.95 : 1.25) * (1 - 0.15 * l.d)
        l.sim.addPlatform(x, l.y - up, w)
        x += w
        if (i === segs - 1) l.friends(x - 3.4, l.y - up, 3)
        else {
          l.arc(x - 0.7, l.y - up, 4)
          if (high) l.cue(x - 0.7)
          x += l.p * 0.38
          up = Math.min(3.8, Math.max(2.3, up + l.r(-0.4, 1.2)))
        }
      }
      const end = x
      for (let at = x0 + l.p * 0.9; at < end - 4; at += l.p * 1.2) {
        if (l.r(0, 1) < 0.5) l.sim.addSpikes(at, l.y, l.n(1, 2), 0.85, 1).lane = 0
        else for (let k = 0; k < 2; k++) l.grunt(at + 0.4 + k * 1.2, l.y, 0.3).lane = 0
        if (!high) l.cue(l.over(at, 1.7))
        l.row(at + l.p * 0.55, l.y, 2)
      }
      l.flat(end - x0 + l.p * 0.55 + 1.5)
    },
  },
  {
    // The floor is spikes: from platform to platform, up and down.
    name: 'islands', from: 0.1, weight: 2.8, mood: 'risk',
    build(l) {
      l.flat(1)
      const x0 = l.x
      let take = x0 - 0.6
      let h = 0
      const n = l.n(2, 4 + Math.round(l.d * 2))
      for (let i = 0; i < n; i++) {
        const next = i ? Math.min(3.7, Math.max(1.5, h + l.r(-1.5, 1.2))) : l.r(1.5, 1.8)
        const land = take + l.p * l.air(next - h)
        const w = l.p * (0.62 - 0.14 * l.d)
        const start = Math.max(take + 1.8, land - w * 0.42)
        l.hop(take, l.y - h)
        l.sim.addPlatform(start, l.y - next, w)
        if (i === 1 && l.r(0, 1) < 0.6) l.sim.strays.push({ x: start + w * 0.4, y: l.y - next, joined: false })
        take = start + w - 0.6
        h = next
      }
      l.cue(take)
      const land = take + l.p * l.air(-h)
      const bed = Math.floor((land - 3.2 - x0 - 0.4) / 0.85)
      l.sim.addSpikes(x0 + 0.4, l.y, bed, 0.85, 0.8)
      l.flat(land - x0 + 2)
    },
  },
  {
    // A black procession. Hop over, land on them, or trade one for one.
    name: 'grunts', from: 0, weight: 3.4, mood: 'risk',
    build(l) {
      for (let g = l.d > 0.2 ? l.n(1, 2) : 1; g > 0; g--) {
        const n = Math.min(l.n(2, 3 + Math.round(l.d * 2)), Math.floor((l.p * 0.62 - 0.4) / 1.2))
        l.flat(3)
        const take = l.x - 1.7
        l.hop(take, l.y)
        for (let i = 0; i < n; i++) l.grunt(l.x + 0.4 + i * 1.2, l.y, 0.5, l.d > 0.12 && l.r(0, 1) < 0.25 + 0.4 * l.d)
        l.flat(n * 1.2 + l.p * 0.45)
      }
    },
  },
  {
    // They fly right where a hop would take you. Keep your feet on the ground, then mind the spikes.
    name: 'birds', from: 0, weight: 2.6, mood: 'risk',
    build(l) {
      const n = l.n(3, 4 + Math.round(l.d * 3))
      l.flat(l.p * 0.9)
      const x0 = l.x
      for (let i = 0; i < n; i++) l.sim.addBird(x0 + i * 1.7, l.y - 2.7 - (i % 2) * 0.4, 3.5)
      l.flat((n - 1) * 1.7 + 1)
      l.sim.addSpikes(l.x, l.y, l.d > 0.3 ? 3 : 1, 0.85, 1)
      l.hop(l.over(l.x, 1.7), l.y)
      l.flat(5)
    },
  },
  {
    // Teeth, spikes, teeth, spikes: hop only where there is headroom, and be down again in time.
    name: 'tunnel', from: 0.06, weight: 2.6, mood: 'risk',
    build(l) {
      const n = l.n(2, 3 + Math.round(l.d))
      const beat = l.p * 1.5
      const teeth = (from: number, to: number) => l.sim.addTeeth(from, l.y - 2.1, Math.max(2, Math.floor((to - from) / 0.85)))
      l.flat(2)
      teeth(l.x, l.x + l.p * 0.4)
      l.flat(l.p * 0.9)
      for (let i = 0; i < n; i++) {
        const x = l.x
        const w = l.d > 0.3 ? 3 : 2
        if (l.r(0, 1) < 0.6) {
          l.sim.addSpikes(x - w * 0.42, l.y, w, 0.85, 1)
          l.flat(beat)
        } else {
          const half = l.p * 0.15
          l.flat(-half)
          l.gap(half * 2)
          l.flat(beat - half)
        }
        l.hop(x - l.p * 0.4, l.y)
        teeth(x + l.p * 0.58, x + l.p * 0.98)
      }
    },
  },
  {
    // Bombs from above blow holes into the road just before you get there.
    name: 'airstrike', from: 0, weight: 3, mood: 'risk',
    build(l) {
      const w = 1.5
      const wide = l.d > 0.3
      const n = l.n(2, 3 + Math.round(l.d * 2))
      const step = Math.ceil((l.p * (wide ? 1.35 : 1.15)) / w)
      const x0 = l.x
      l.slabs(n * step + 1, w)
      for (let i = 0; i < n; i++) {
        const x = x0 + (i * step + Math.ceil(step / 2) + (wide ? 0.5 : 0)) * w
        // Two slabs go, later three.
        const half = wide ? 2.25 : 1.5
        const b = l.sim.addBomb(x, l.y - 12)
        b.body.setStatic()
        b.live = true
        b.crater = 1.7
        b.wakeAt = x - l.p * (1.85 - 0.2 * l.d)
        l.cue(x - half - 0.8)
      }
    },
  },
  {
    // Hardly any weight in here: every hop goes on and on.
    name: 'float', from: 0.05, weight: 2,
    build(l) {
      const from = l.x + 1
      l.flat(l.p * 0.6)
      const y = l.y
      for (let i = l.n(1, 2); i > 0; i--) {
        const take = l.x - 0.8
        const land = l.p * l.air(0, T.JUMP, T.FLOAT)
        l.cue(take)
        l.arc(take, y, 9, T.JUMP, T.FLOAT)
        l.gap(land - 0.8 - l.p * 0.4)
        l.flat(l.p * 0.95)
      }
      l.sim.zones.push({ from, to: l.x - 0.5, y })
      l.flat(1)
    },
  },
  {
    // Hop through and split in two. The ripple decides how many of the crowd make it.
    name: 'hoop', from: 0, weight: 3.4, mood: 'gain',
    build(l) {
      const risky = l.d > 0.3 && l.r(0, 1) < 0.5
      l.flat(1.5)
      const take = l.x - 0.5
      const x = take + l.p * 0.4
      l.sim.hoops.push({ x, y: l.y - 3.2, left: l.n(3, 6), pulse: 0 })
      l.hop(take, l.y, 2)
      if (risky) l.gap(l.p * 0.4)
      l.flat(l.p * 0.75)
    },
  },
  {
    // Knock three times and the prisoners join.
    name: 'cage', from: 0, weight: 2.8, mood: 'gain',
    build(l) {
      l.flat(2.5)
      l.sim.addCage(l.x, l.y, l.n(3, 4))
      l.flat(5)
    },
  },
  {
    // Another procession comes the other way and turns around.
    name: 'parade', from: 0, weight: 2.2, mood: 'gain',
    build(l) {
      const n = l.n(3, 6)
      const x0 = l.x
      l.flat(l.p * 1.4)
      for (let i = 0; i < n; i++) l.sim.strays.push({ x: x0 + 4 + i * 1.1, y: l.y, joined: false, vx: -0.5 })
      l.flat(Math.max(0, n * 1.1 + 5 - l.p * 1.4))
    },
  },
  {
    // One touch lights it, and it takes the road with it. Hop over and nothing happens.
    name: 'bomb', from: 0, weight: 2.8, mood: 'risk',
    build(l) {
      const n = l.d > 0.15 ? l.n(2, 3) : 1
      for (let i = 0; i < n; i++) {
        l.flat(1.5)
        const x = l.x + 1.5
        l.slabs(Math.max(5, Math.ceil((l.p * 1.25 - 1.5) / 1.5)))
        l.sim.addBomb(x, l.y)
        l.hop(l.over(x - 0.5, 1), l.y)
      }
      l.flat(l.p * 0.3)
    },
  },
  {
    name: 'saw', from: 0, weight: 2.8, mood: 'risk',
    build(l) {
      const amp = l.r(0.8, 1.2 + 0.7 * l.d)
      l.flat(2)
      l.sim.addSaw(l.x, l.y, amp, l.r(2, 2.6 + l.d))
      const take = l.x - l.p * 0.4
      l.hop(take, l.y, 4)
      l.flat(2.5)
    },
  },
  {
    // The giant eats whoever dawdles, so every stumble in here is expensive.
    name: 'giant', from: 0.14, weight: 2, mood: 'risk',
    build(l) {
      const from = l.x
      l.flat(l.p * 0.6)
      for (const name of ['grunts', l.r(0, 1) < 0.5 ? 'spikes' : 'pit', l.r(0, 1) < 0.5 ? 'steps' : 'bomb']) {
        SCENES.find((s) => s.name === name)?.build(l)
        l.flat(l.p * 0.45)
      }
      l.sim.chases.push({ from, to: l.x })
      l.row(l.x + 1, l.y, 6)
      l.flat(6)
    },
  },
  {
    // Trampolines on tiny islands: hands off the button.
    name: 'bouncechain', from: 0.1, weight: 1.8,
    build(l) {
      l.flat(1.5)
      l.sim.addPad(l.x, l.y)
      l.arc(l.x, l.y, 5, T.PAD_JUMP)
      for (let i = l.n(1, 2); i > 0; i--) {
        const land = l.x + l.p
        l.flat(1.6)
        l.gap(land - 1.6 - l.x)
        l.flat(1)
        l.sim.addPad(l.x, l.y)
        l.arc(l.x, l.y, 5, T.PAD_JUMP)
      }
      l.flat(1.6)
      l.gap(l.p * 0.5)
      l.flat(3)
    },
  },
  {
    name: 'pit', from: 0, weight: 3,
    build(l) {
      const secs = 0.48 + 0.18 * l.d + l.r(0, 0.06)
      l.hop(l.x - 0.7, l.y, 5)
      l.gap(l.p * secs, l.r(-0.4, 0.5))
    },
  },
  {
    name: 'spikes', from: 0, weight: 3,
    build(l) {
      const n = l.n(2, 3) + Math.round(l.d)
      l.flat(1)
      l.sim.addSpikes(l.x, l.y, n, 0.85, 1)
      l.hop(l.over(l.x, n * 0.85), l.y, 4)
      l.flat(n * 0.85 + 1)
    },
  },
  {
    // Spikes and gaps on a steady beat: the ripple of the last hop is still running when the next one starts.
    name: 'gauntlet', from: 0.25, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(3, 3 + Math.round(l.d * 3))
      for (let i = 0; i < n; i++) {
        l.cue(l.over(l.x, 1.7))
        const pick = l.r(0, 1)
        if (pick < 0.25) {
          l.grunt(l.x + 0.7, l.y, 0.2, l.r(0, 1) < 0.5)
          l.flat(l.p * (1.2 - 0.17 * l.d))
        } else if (pick < 0.45) {
          l.sim.addTrap(l.x, l.y, l.n(2, 3))
          l.flat(l.p * (1.2 - 0.17 * l.d))
        } else if (pick < 0.65) {
          l.sim.addSpikes(l.x, l.y, l.d > 0.5 ? l.n(2, 3) : l.n(1, 2), 0.85, 1)
          l.arc(l.over(l.x, 1.7), l.y, 2)
          l.flat(l.p * (1.2 - 0.17 * l.d))
        } else {
          l.gap(l.p * 0.34, l.r(-0.3, 0.3))
          l.flat(l.p * (0.86 - 0.17 * l.d))
        }
      }
    },
  },
  {
    name: 'stray', from: 0, weight: 2.4, mood: 'gain',
    build(l) {
      const w = l.r(4, 5.5)
      const x = l.x + 3
      const y = l.y - 2.4
      l.sim.addPlatform(x, y, w)
      const n = l.n(2, 3)
      l.friends(x + w - 0.3 - n * 1.05, y, n)
      l.hop(l.x + 0.4, l.y)
      l.flat(w + 5)
    },
  },
  {
    name: 'crates', from: 0, weight: 2.6,
    build(l) {
      const cols = l.n(1, 2 + Math.round(l.d))
      const rows = l.n(2, 3)
      l.flat(1.5)
      l.cue(l.x - Math.max(2.4, l.p * 0.33))
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - (c === 0 ? 0 : l.n(0, 1)); r++) {
          l.sim.addBox(l.x + 0.55 + c * 1.04, l.y - 0.5 - r, 1, 1, 0.32)
        }
      }
      // Somebody left a bomb on top.
      if (l.d > 0.15 && rows < 3 && l.r(0, 1) < 0.7) l.sim.addBomb(l.x + 0.55, l.y - rows)
      const past = l.x + cols + l.p * 1.5
      for (const p of l.sim.props) if ((p.kind === 'box' || p.kind === 'bomb') && p.px > l.x) p.limit ??= past - 3.6
      l.sim.addSpikes(past, l.y, 1, 0.85, 1)
      l.cue(l.over(past))
      l.flat(past - l.x + 3)
    },
  },
  {
    name: 'trampoline', from: 0, weight: 2,
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      l.sim.addPad(x0, l.y)
      l.arc(x0, l.y, 7, T.PAD_JUMP)
      l.flat(1.4)
      l.gap(l.p * l.r(0.55, 0.66), l.r(-0.6, 0.4))
      // No time to enjoy the landing.
      l.flat(x0 + l.p * 1.65 - l.x)
      l.sim.addSpikes(l.x, l.y, 2, 0.85, 1)
      l.hop(l.over(l.x, 1.7), l.y)
      l.flat(3)
    },
  },
  {
    name: 'steps', from: 0, weight: 1.8,
    build(l) {
      const up = l.y > -2
      if (up) l.flat(l.p * 0.35)
      for (let i = l.n(1, 2); i >= 0; i--) {
        if (up) {
          const h = l.r(1.5, 1.9)
          l.hop(l.x - l.p * 0.3, l.y)
          l.to(l.x + 0.01, l.y - h)
        } else {
          l.to(l.x + 0.01, l.y + l.r(1.2, 1.8))
        }
        l.flat(l.p * 0.95)
      }
    },
  },
  {
    name: 'hills', from: 0.05, weight: 2,
    build(l) {
      const x0 = l.x
      const y0 = l.y
      const len = Math.max(14, l.p * 2.2) + l.r(0, 3)
      const amp = l.r(0.9, 1.5)
      const waves = 2
      for (let i = 1; i <= 36; i++) {
        const t = i / 36
        l.to(x0 + len * t, y0 - (amp * (1 - Math.cos(t * waves * Math.PI * 2))) / 2)
      }
      // A ball waits on the crest and rolls into the crowd.
      for (const crest of [0.25]) {
        if (l.r(0, 1) < 0.6 + l.d * 0.4) {
          const r = l.r(0.6, 0.95)
          const b = l.sim.addBall(x0 + len * crest - 0.25, y0 - amp - r - 0.1, r)
          b.body.setStatic()
          b.wakeAt = x0 + len * crest - 9
          b.limit = x0 + len / 2 - 2.8
        }
      }
      // And the valley between them is no place to roll through.
      const n = l.d > 0.4 ? 3 : 2
      l.sim.addSpikes(x0 + len / 2 - n * 0.42, y0 + 0.05, n, 0.85, 1)
      l.hop(x0 + len / 2 - Math.max(1.9, l.p * 0.3), y0 - 0.2)
    },
  },
  {
    // Topple the row onto the black ones waiting behind it. Whoever hops through meets them in person.
    name: 'dominoes', from: 0.06, weight: 1.8,
    build(l) {
      const n = l.n(4, 5)
      for (let i = 0; i < n; i++) {
        l.flat(1.15)
        const h = 1.7 + i * 0.28
        l.sim.addBox(l.x, l.y - h / 2, 0.36, h, 0.2)
      }
      const x = l.x
      for (let i = 0; i < 2; i++) l.grunt(x + 1.7 + i * 1.1, l.y, 0)
      for (const p of l.sim.props) if (p.kind === 'box' && p.px > x - 7) p.limit ??= x + 4.4
      l.sim.addSpikes(x + 7.5, l.y, l.d > 0.3 ? 2 : 1, 0.85, 1)
      l.hop(l.over(x + 7.5, 1.2), l.y)
      l.flat(10)
    },
  },
  {
    // It sways, it has planks missing, and somebody is coming the other way.
    name: 'bridge', from: 0.03, weight: 2.4,
    build(l) {
      const long = l.d > 0.3
      const second = 4 + Math.ceil(l.p * 1.1)
      const n = long ? second + 6 : 12
      const holes = long ? [4, 5, second, second + 1] : [5, 6]
      const x0 = l.x
      const y = l.y
      l.gap(n)
      l.sim.addBridge(x0, y, n, holes)
      for (const h of holes.filter((_, i) => i % 2 === 0)) {
        l.hop(x0 + h - 0.9, y, 4)
      }
      if (l.d > 0.15) {
        l.flat(5)
        l.grunt(l.x, y, 0.5)
        l.cue(l.over(l.x - 0.6, 1.2))
        l.flat(2)
      }
    },
  },
  {
    name: 'crumble', from: 0.12, weight: 2.4,
    build(l) {
      const n = l.n(3, 3 + Math.round(l.d * 2))
      const w = 1.7
      const x0 = l.x
      for (let i = 0; i < n; i++) {
        l.sim.addBox(x0 + (i + 0.5) * w, l.y + 0.3, w - 0.08, 0.6, 0.6, 'tile').body.setStatic()
      }
      l.hop(x0 - 0.7, l.y, 4)
      if (n * w > l.p * 0.6) l.cue(x0 - 0.7 + l.p * 0.95)
      l.gap(n * w)
    },
  },
  {
    // It tips once the crowd is past the middle, and the way out is up. Hop off before the end sinks.
    name: 'seesaw', from: 0, weight: 2.2,
    build(l) {
      const len = 7
      l.flat(0.5)
      const x = l.x + 0.25 + len / 2
      const y = l.y + 0.15
      const plank = l.sim.addBox(x, y, len, 0.3, 0.7, 'plank')
      plank.body.setAngularDamping(1.5)
      plank.pivot = { x, y }
      l.sim.pin(null, plank, x, y, -0.3, 0.3)
      // Spikes on the ledge: scrambling up at the last moment is not good enough.
      const take = l.x + len + 0.5 + 0.9 - l.p * 0.38
      l.hop(take, l.y, 4)
      l.gap(len + 0.5, -0.7)
      l.sim.addSpikes(l.x + 0.45, l.y, 1, 0.85, 0.9)
      l.flat(4)
    },
  },
  {
    name: 'drawbridge', from: 0.1, weight: 2,
    build(l) {
      const len = Math.max(5.2, l.p * 0.75)
      const x = l.x - 0.1
      const y = l.y + 0.15
      // A tall board on the edge of a pit. Don't jump: shove it over, flatten the guard, walk across.
      const board = l.sim.addBox(x, y - len / 2, 0.3, len, 0.14, 'plank')
      l.sim.pin(null, board, x, y, 0, Math.PI / 2)
      board.lockAngle = Math.PI / 2
      board.right = x + len
      l.gap(len - 1.1)
      l.grunt(l.x + 0.55, l.y, 0)
      l.flat(4.5)
      l.grunt(l.x, l.y, 0.3, l.d > 0.35)
      l.hop(l.over(l.x - 0.6, 1.2), l.y)
      l.flat(3)
    },
  },
  {
    name: 'ballrain', from: 0.18, weight: 1.8,
    build(l) {
      const n = l.n(3, 4 + Math.round(l.d * 3))
      const x0 = l.x
      for (let i = 0; i < n; i++) {
        const r = l.r(0.5, 1.15)
        const x = x0 + 3 + i * 2 + l.r(-0.5, 0.5)
        const b = l.sim.addBall(x, l.y - l.r(9, 13), r, 0.25)
        b.body.setStatic()
        b.wakeAt = x - l.p * 1.15
      }
      l.row(x0 + 4, l.y, 4, 1.4)
      const past = x0 + n * 2 + 5
      for (const p of l.sim.props) if (p.kind === 'ball' && p.px > x0) p.limit ??= past - 3.2
      l.sim.addSpikes(past, l.y, l.d > 0.35 ? 2 : 1, 0.85, 1)
      l.hop(l.over(past, 1.2), l.y)
      l.flat(past - x0 + 3)
    },
  },
  {
    name: 'wrecker', from: 0.2, weight: 2,
    build(l) {
      l.flat(4)
      // Swings just above head height: marching is safe, hopping is not.
      const pivot = l.y - 7.4
      const r = 0.85
      l.sim.addWrecker(l.x, pivot, 7.4 - 1.95 - r, r, l.r(0.7, 1) * (l.r(0, 1) < 0.5 ? -1 : 1))
      l.row(l.x - 2, l.y, 5)
      l.flat(4.5)
      if (l.d > 0.3) {
        l.flat(l.p * 0.45)
        l.sim.addSpikes(l.x, l.y, 1, 0.85, 1)
        l.cue(l.over(l.x))
        l.flat(2)
      }
    },
  },
  {
    name: 'spinner', from: 0.25, weight: 1.6,
    build(l) {
      l.flat(3)
      l.sim.addSpinner(l.x, l.y - 2.8, 3.5, -l.r(3.9, 4.8))
      l.flat(2 + l.p * 0.4)
      l.sim.addSpikes(l.x, l.y, l.n(1, 2), 0.85, 1)
      l.hop(l.over(l.x, 1.2), l.y)
      l.flat(3.5)
    },
  },
]
