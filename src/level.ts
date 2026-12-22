import type { Lane, Pt, Sim } from './sim.ts'
import * as T from './tuning.ts'

/**
 * Endless playground, laid out one "scene" at a time.
 * Visual grammar: outlined things are toys (push, ride, topple them), solid black kills.
 * Widths are expressed in seconds of marching, so scenes stay fair as the pace rises.
 */
type Scene = { name: string; from: number; weight: number; /** Mostly wins or mostly costs walkers. */ mood?: 'gain' | 'risk'; build: (l: Level) => void }

export class Level {
  /** Where the next piece of ground starts. */
  x = -14
  y = 0
  /** Ideal take-off points. Only used by the playtest bot. */
  cues: { x: number; hold: number }[] = []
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
    this.script = ['pit', 'grunts', 'cage', 'bomb', 'divider', 'hoop', 'fork', 'birds', 'seesaw', 'parade', 'airstrike']
  }

  fill() {
    const until = this.sim.camX + this.sim.viewW + (this.started ? 16 : 4)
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
      const lean = { gain: crowd < 6 ? 2.6 : crowd > 24 ? 0.35 : crowd > 16 ? 0.6 : 1, risk: crowd < 6 ? 0.6 : crowd > 16 ? 2.2 : 1 }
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
  /** The road splits in two and meets again after `len`. Holes are [from, to], measured from the split. */
  divide(len: number, rise: number, ramp: number, holes: Record<Lane, [number, number][]>) {
    this.flush(false)
    const x0 = this.x
    const y = this.y
    for (const lane of [1, 0] as Lane[]) {
      const level = y + (lane ? -rise : rise)
      let pts: Pt[] = [{ x: x0, y }, { x: x0 + ramp, y: level }]
      let start = false
      for (const [a, b] of holes[lane]) {
        pts.push({ x: x0 + a, y: level })
        this.sim.addGround(pts, start, true, lane)
        pts = [{ x: x0 + b, y: level }]
        start = true
      }
      pts.push({ x: x0 + len - ramp, y: level }, { x: x0 + len, y })
      this.sim.addGround(pts, start, false, lane)
    }
    this.sim.splits.push({ from: x0, to: x0 + len, y, rise, ramp, next: this.sim.rnd() < 0.5 ? 0 : 1 })
    this.x = x0 + len
    this.base.push({ x: this.x, y })
    this.open = [{ x: this.x, y }]
  }
  private flush(end: boolean) {
    if (this.open.length > 1) {
      this.sim.addGround(this.open, this.capStart, end)
      this.capStart = false
    }
    this.open = [{ x: this.x, y: this.y }]
  }

  // ---- decoration -------------------------------------------------------------

  /** Seconds a jump lasts when it lands `up` higher than it started. */
  air(hold: number, up = 0, power = T.JUMP, weight = 1) {
    const g = T.GRAVITY * weight
    const rise = T.GRAVITY * T.HOLD_GRAVITY
    const v1 = power - rise * hold
    const h1 = power * hold - (rise * hold * hold) / 2
    return hold + (v1 + Math.sqrt(Math.max(0, v1 * v1 + 2 * g * (h1 - up)))) / g
  }
  /** Middle of the stretch from which a hop clears spikes that start at x. */
  over(x: number, hold: number, width = 0.85) {
    const latest = x - 0.2 - this.p * 0.1
    const earliest = x + width + 0.3 - this.p * (this.air(hold) - 0.1)
    return Math.max((latest + earliest) / 2, x - 2.4)
  }
  /** Dots along the path of a jump that takes off at x. */
  arc(x: number, y: number, hold: number, count: number, power = T.JUMP, weight = 1) {
    const rise = T.GRAVITY * T.HOLD_GRAVITY
    const v1 = power - rise * hold
    const h1 = power * hold - (rise * hold * hold) / 2
    const air = this.air(hold, 0, power, weight)
    for (let i = 1; i <= count; i++) {
      const t = (air * i) / (count + 1)
      const u = t - hold
      const h = u < 0 ? power * t - (rise * t * t) / 2 : h1 + v1 * u - (T.GRAVITY * weight * u * u) / 2
      this.sim.dots.push({ x: x + this.p * t, y: y - T.RADIUS - h, eaten: false })
    }
  }
  row(x: number, y: number, count: number, gap = 1) {
    for (let i = 0; i < count; i++) this.sim.dots.push({ x: x + i * gap, y: y - 0.6, eaten: false })
  }
  /** A black one that reaches x just as the crowd does. */
  grunt(x: number, y: number, speed: number, spiky = false) {
    return this.sim.addGrunt(x + (speed * 10.6) / this.p, y, speed, spiky)
  }
  /** Road that a bomb can blow holes into, over a pit. */
  slabs(n: number, w = 1.5) {
    for (let i = 0; i < n; i++) this.sim.addBox(this.x + (i + 0.5) * w, this.y + 0.3, w - 0.06, 0.6, 0.6, 'slab').body.setStatic()
    this.gap(n * w)
  }
  cue(x: number, hold = 0) {
    this.cues.push({ x, hold })
  }
}

/** Things that can be shoved along the road. */
const LOOSE = new Set(['box', 'ball', 'bomb', 'cage'])

const SCENES: Scene[] = [
  {
    // Every other walker goes up, the rest go down, and one button hops both.
    // Beats: the same on both roads, only on one, a little apart, or teeth that forbid hopping at all.
    name: 'divider', from: 0, weight: 4.2, mood: 'risk',
    build(l) {
      l.flat(2)
      const rise = 2.4
      const ramp = 5
      const beat = l.p * (1.2 - 0.17 * l.d)
      const n = l.n(3, 4 + Math.round(l.d * 2))
      const x0 = l.x
      const roads = { 1: l.y - rise, 0: l.y + rise }
      const holes: Record<Lane, [number, number][]> = { 0: [], 1: [] }
      const block = (lane: Lane, x: number) => {
        if (l.r(0, 1) < 0.4) holes[lane].push([x - x0, x - x0 + 2.2 + l.p * 0.12 * l.d])
        else l.sim.addSpikes(x, roads[lane], l.d > 0.35 ? 2 : 1, 0.85, 1).lane = lane
      }
      let hushed = false
      for (let i = 0; i < n; i++) {
        const x = x0 + ramp + l.p * 0.45 + i * beat
        const a: Lane = l.r(0, 1) < 0.5 ? 0 : 1
        const b: Lane = a ? 0 : 1
        const kind = l.r(0, 1)
        if (kind < 0.2 && i > 0 && !hushed) {
          hushed = true
          l.sim.addTeeth(x - 0.4, roads[a] - 2.1, 4).lane = a
          l.row(x, roads[b], 3)
          continue
        }
        hushed = false
        block(a, x)
        if (kind < 0.55) block(b, x + l.r(l.p * 0.06 * l.d, l.p * (0.08 + 0.2 * l.d)))
        else if (kind < 0.8) l.row(x - 0.5, roads[b], 3)
        else l.arc(l.over(x, 0.08, 2.6), roads[b], 0.08, 3)
        l.arc(l.over(x, 0.08, 2.6), roads[a], 0.08, 3)
        l.cue(l.over(x, 0.08, 2.6), 0.08)
      }
      l.divide(ramp * 2 + l.p * 0.45 + (n - 1) * beat + l.p * 0.75, rise, ramp, holes)
      l.row(l.x + 0.5, l.y, 4)
      l.flat(1)
    },
  },
  {
    // Leap for the high road with its friends and holes, or stay low between the spikes and the black ones.
    name: 'fork', from: 0, weight: 4, mood: 'gain',
    build(l) {
      const high = l.r(0, 1) < 0.6
      l.flat(1.5)
      const x0 = l.x
      const segs = l.n(2, 3)
      let x = x0 + 1.6
      let up = 3.2
      if (high) l.cue(x0, T.HOLD_MAX)
      l.arc(x0, l.y, T.HOLD_MAX, 3)
      for (let i = 0; i < segs; i++) {
        const w = l.p * (i ? 0.95 : 1.25)
        l.sim.addPlatform(x, l.y - up, w)
        if (i === segs - 1) {
          for (let k = l.n(2, 3); k > 0; k--) l.sim.strays.push({ x: x + w - 0.2 - k * 1.05, y: l.y - up, joined: false })
        } else {
          const rise = l.r(-0.4, 1)
          l.arc(x + w - 0.7, l.y - up, 0.06, 4)
          if (high) l.cue(x + w - 0.7, 0.06)
          x += w + l.p * 0.36
          up = Math.min(4.2, Math.max(3.1, up + rise))
          continue
        }
        x += w
      }
      const end = x
      for (let at = x0 + l.p * 0.9; at < end - 2.5; at += l.p * 1.1) {
        if (l.r(0, 1) < 0.5) l.sim.addSpikes(at, l.y, l.n(1, 2), 0.85, 1).lane = 0
        else for (let k = 0; k < 2; k++) l.grunt(at + 0.4 + k * 1.2, l.y, 0.3).lane = 0
        if (!high) l.cue(l.over(at, 0.06, 1.7), 0.06)
        l.row(at + l.p * 0.5, l.y, 2)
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
        const land = take + l.p * l.air(0.06, next - h)
        const w = l.p * (0.62 - 0.14 * l.d)
        const start = Math.max(take + 1.8, land - w * 0.42)
        l.cue(take, 0.06)
        l.arc(take, l.y - h, 0.06, 3)
        l.sim.addPlatform(start, l.y - next, w)
        if (i === 1 && l.r(0, 1) < 0.6) l.sim.strays.push({ x: start + w * 0.4, y: l.y - next, joined: false })
        take = start + w - 0.6
        h = next
      }
      l.cue(take, 0.06)
      const land = take + l.p * l.air(0.06, -h)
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
        const n = l.n(2, 3 + Math.round(l.d * 2))
        l.flat(3)
        const take = l.x - 1.7
        const hold = n > 3 ? T.HOLD_MAX : 0.08
        l.cue(take, hold)
        l.arc(take, l.y, hold, 3)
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
      l.cue(l.over(l.x, 0.08, 1.7), 0.08)
      l.arc(l.over(l.x, 0.08, 1.7), l.y, 0.08, 3)
      l.flat(5)
    },
  },
  {
    // Low ceiling: tap, don't hold.
    name: 'tunnel', from: 0.06, weight: 2.6, mood: 'risk',
    build(l) {
      const n = l.n(2, 3 + Math.round(l.d))
      l.flat(2)
      const x0 = l.x
      for (let i = 0; i < n; i++) {
        l.flat(l.p * (0.6 - 0.1 * l.d))
        l.cue(l.over(l.x, 0.04, 2.4), 0.04)
        l.arc(l.over(l.x, 0.04, 2.4), l.y, 0.04, 3)
        if (l.r(0, 1) < 0.5) l.sim.addSpikes(l.x, l.y, l.n(1, 2), 0.85, 1)
        else l.gap(2.4)
        l.flat(l.p * 0.45)
      }
      l.sim.addTeeth(x0, l.y - 4.4, Math.floor((l.x - x0) / 0.85))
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
        const x = x0 + (i * step + Math.ceil(step / 2)) * w
        const b = l.sim.addBomb(x, l.y - 12)
        b.body.setStatic()
        b.live = true
        b.crater = wide ? 2.4 : 1.1
        b.wakeAt = x - l.p * (1.85 - 0.2 * l.d)
        const hold = wide ? T.HOLD_MAX : 0.08
        const take = x - (wide ? 3 : 1.5) - 0.8
        l.cue(take, hold)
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
        const land = l.p * l.air(0.05, 0, T.JUMP, T.FLOAT)
        l.cue(take, 0.05)
        l.arc(take, y, 0.05, 9, T.JUMP, T.FLOAT)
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
      const x = take + l.p * 0.39
      l.sim.hoops.push({ x, y: l.y - 3.2, left: l.n(3, 6), pulse: 0 })
      l.arc(take, l.y, 0.06, 2)
      l.cue(take, 0.06)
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
        l.slabs(Math.max(5, Math.ceil((l.p * 1.15 - 1.5) / 1.5)))
        l.sim.addBomb(x, l.y)
        l.arc(x - 1.9, l.y, 0.06, 3)
        l.cue(x - 1.9, 0.06)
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
      l.cue(take, 0.1)
      l.arc(take, l.y, 0.1, 4)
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
      l.arc(l.x, l.y, 0, 5, T.PAD_JUMP)
      for (let i = l.n(1, 2); i > 0; i--) {
        const land = l.x + l.p
        l.flat(1.6)
        l.gap(land - 1.6 - l.x)
        l.flat(1)
        l.sim.addPad(l.x, l.y)
        l.arc(l.x, l.y, 0, 5, T.PAD_JUMP)
      }
      l.flat(1.6)
      l.gap(l.p * 0.5)
      l.flat(3)
    },
  },
  {
    name: 'pit', from: 0, weight: 3,
    build(l) {
      const secs = 0.36 + 0.3 * l.d + l.r(0, 0.08)
      const hold = secs > 0.5 ? T.HOLD_MAX : 0.06
      l.arc(l.x - 0.7, l.y, hold, 5)
      l.cue(l.x - 0.7, hold)
      l.gap(l.p * secs, l.r(-0.4, 0.5))
    },
  },
  {
    name: 'spikes', from: 0, weight: 3,
    build(l) {
      const n = l.n(1, 2) + Math.round(l.d * 2)
      l.flat(1)
      l.sim.addSpikes(l.x, l.y, n, 0.85, 1)
      const take = l.over(l.x, 0.1, n * 0.85)
      l.arc(take, l.y, 0.1, 4)
      l.cue(take, 0.1)
      l.flat(n * 0.85 + 1)
    },
  },
  {
    // Spikes and gaps on a steady beat: the ripple of the last hop is still running when the next one starts.
    name: 'gauntlet', from: 0.25, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(3, 3 + Math.round(l.d * 3))
      for (let i = 0; i < n; i++) {
        l.cue(l.over(l.x, 0.05, 1.7), 0.05)
        const pick = l.r(0, 1)
        if (pick < 0.25) {
          l.grunt(l.x + 0.7, l.y, 0.2, l.r(0, 1) < 0.5)
          l.flat(l.p * (1.12 - 0.17 * l.d))
        } else if (pick < 0.65) {
          l.sim.addSpikes(l.x, l.y, l.d > 0.5 ? l.n(2, 3) : l.n(1, 2), 0.85, 1)
          l.arc(l.over(l.x, 0.05, 1.7), l.y, 0.05, 2)
          l.flat(l.p * (1.12 - 0.2 * l.d))
        } else {
          l.gap(l.p * 0.34, l.r(-0.3, 0.3))
          l.flat(l.p * (0.78 - 0.2 * l.d))
        }
      }
    },
  },
  {
    name: 'stray', from: 0, weight: 2.4, mood: 'gain',
    build(l) {
      const w = l.r(4, 5.5)
      const x = l.x + 3
      const y = l.y - 3
      l.sim.addPlatform(x, y, w)
      for (let i = l.n(2, 3); i > 0; i--) l.sim.strays.push({ x: x + w - 0.3 - i * 1.05, y, joined: false })
      l.arc(l.x + 0.4, l.y, T.HOLD_MAX, 3)
      l.cue(l.x + 0.4, T.HOLD_MAX)
      l.flat(w + 5)
    },
  },
  {
    name: 'crates', from: 0, weight: 2.6,
    build(l) {
      const cols = l.n(1, 2 + Math.round(l.d))
      const rows = l.n(2, 3 + Math.round(l.d))
      l.flat(1.5)
      l.cue(l.x - Math.max(2.4, l.p * 0.33), T.HOLD_MAX)
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - (c === 0 ? 0 : l.n(0, 1)); r++) {
          l.sim.addBox(l.x + 0.55 + c * 1.04, l.y - 0.5 - r, 1, 1, 0.32)
        }
      }
      // Somebody left a bomb on top.
      if (l.d > 0.15 && rows < 3 && l.r(0, 1) < 0.7) l.sim.addBomb(l.x + 0.55, l.y - rows)
      const past = l.x + cols + l.p * 1.2
      for (const p of l.sim.props) if ((p.kind === 'box' || p.kind === 'bomb') && p.px > l.x) p.limit ??= past - 3.6
      l.sim.addSpikes(past, l.y, 1, 0.85, 1)
      l.cue(l.over(past, 0.08), 0.06)
      l.flat(past - l.x + 3)
    },
  },
  {
    name: 'trampoline', from: 0, weight: 2,
    build(l) {
      l.flat(1.5)
      const x0 = l.x
      l.sim.addPad(x0, l.y)
      l.arc(x0, l.y, 0, 7, T.PAD_JUMP)
      l.flat(1.4)
      l.gap(l.p * l.r(0.55, 0.66), l.r(-0.6, 0.4))
      // No time to enjoy the landing.
      l.flat(x0 + l.p * 1.65 - l.x)
      l.sim.addSpikes(l.x, l.y, 2, 0.85, 1)
      l.cue(l.over(l.x, 0.08, 1.7), 0.08)
      l.arc(l.over(l.x, 0.08, 1.7), l.y, 0.08, 3)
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
          l.cue(l.x - l.p * 0.29, 0.08)
          l.arc(l.x - l.p * 0.29, l.y, 0.08, 3)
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
      const n = l.d > 0.4 ? 2 : 1
      l.sim.addSpikes(x0 + len / 2 - n * 0.42, y0 + 0.05, n, 0.85, 1)
      l.arc(x0 + len / 2 - 1.9, y0 - 0.2, 0.08, 3)
      l.cue(x0 + len / 2 - 1.9, 0.08)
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
      l.cue(x + 6.2, 0.08)
      l.arc(x + 6.2, l.y, 0.08, 3)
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
        l.cue(x0 + h - 0.8, 0.08)
        l.arc(x0 + h - 0.8, y, 0.08, 4)
      }
      if (l.d > 0.15) {
        l.flat(5)
        l.grunt(l.x, y, 0.5)
        l.cue(l.x - 2, 0.06)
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
      const hold = n * w > l.p * 0.55 ? T.HOLD_MAX : 0.06
      l.cue(x0 - 0.7, hold)
      l.arc(x0 - 0.7, l.y, hold, 4)
      if (n * w > l.p * 0.85) l.cue(x0 - 0.7 + l.p * 1.0, 0.06)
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
      l.cue(take, 0.12)
      l.arc(take, l.y, 0.12, 4)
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
      l.cue(l.x - 1.8, 0.08)
      l.arc(l.x - 1.8, l.y, 0.08, 3)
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
      l.cue(l.over(past, 0.08), 0.08)
      l.arc(l.over(past, 0.08), l.y, 0.08, 3)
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
        l.sim.addSpikes(l.x, l.y, 1, 0.85, 1)
        l.cue(l.x - 1.3, 0.04)
        l.flat(2)
      }
    },
  },
  {
    name: 'spinner', from: 0.25, weight: 1.6,
    build(l) {
      l.flat(3)
      l.sim.addSpinner(l.x, l.y - 2.58, 3.5, -l.r(3.9, 4.8))
      l.flat(5)
      l.sim.addSpikes(l.x, l.y, l.n(1, 2), 0.85, 1)
      l.cue(l.over(l.x, 0.08), 0.08)
      l.arc(l.over(l.x, 0.08), l.y, 0.08, 3)
      l.flat(3.5)
    },
  },
]
