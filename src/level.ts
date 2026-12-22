import type { Pt, Sim } from './sim.ts'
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
    this.script = ['pit', 'cage', 'spikes', 'hoop', 'bomb', 'parade', 'saw', 'trampoline']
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
      const lean = { gain: crowd < 6 ? 2.6 : crowd > 20 ? 0.6 : 1, risk: crowd < 6 ? 0.6 : crowd > 16 ? 1.7 : 1 }
      const weigh = (s: Scene) => s.weight * (s.mood ? lean[s.mood] : 1)
      let pick = this.r(0, pool.reduce((sum, s) => sum + weigh(s), 0))
      scene = pool.find((s) => (pick -= weigh(s)) <= 0) ?? pool[0]
    }
    this.recent = [...this.recent, scene.name].slice(-4)
    this.log.push({ x: this.x, name: scene.name })
    const before = this.sim.props.length
    scene.build(this)
    this.flat(this.p * (1.1 - 0.5 * this.d))
    for (const p of this.sim.props.slice(before)) if (LOOSE.has(p.kind)) p.limit = this.x - 1.5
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
  private flush(end: boolean) {
    if (this.open.length > 1) {
      this.sim.addGround(this.open, this.capStart, end)
      this.capStart = false
    }
    this.open = [{ x: this.x, y: this.y }]
  }

  // ---- decoration -------------------------------------------------------------

  /** Dots along the path of a jump that takes off at x. */
  arc(x: number, y: number, hold: number, count: number, power = T.JUMP) {
    const rise = T.GRAVITY * T.HOLD_GRAVITY
    const v1 = power - rise * hold
    const h1 = power * hold - (rise * hold * hold) / 2
    const air = hold + (v1 + Math.sqrt(v1 * v1 + 2 * T.GRAVITY * h1)) / T.GRAVITY
    for (let i = 1; i <= count; i++) {
      const t = (air * i) / (count + 1)
      const u = t - hold
      const h = u < 0 ? power * t - (rise * t * t) / 2 : h1 + v1 * u - (T.GRAVITY * u * u) / 2
      this.sim.dots.push({ x: x + this.p * t, y: y - T.RADIUS - h, eaten: false })
    }
  }
  row(x: number, y: number, count: number, gap = 1) {
    for (let i = 0; i < count; i++) this.sim.dots.push({ x: x + i * gap, y: y - 0.6, eaten: false })
  }
  cue(x: number, hold = 0) {
    this.cues.push({ x, hold })
  }
}

/** Things that can be shoved along the road. */
const LOOSE = new Set(['box', 'ball', 'bomb', 'cage'])

const SCENES: Scene[] = [
  {
    // Hop through and split in two. The ripple decides how many of the crowd make it.
    name: 'hoop', from: 0, weight: 3.4, mood: 'gain',
    build(l) {
      const risky = l.d > 0.3 && l.r(0, 1) < 0.5
      l.flat(1.5)
      const take = l.x - 0.5
      const x = take + l.p * 0.39
      l.sim.hoops.push({ x, y: l.y - 3.2, left: l.n(3, 5 + Math.round(l.d * 3)), pulse: 0 })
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
      l.sim.addCage(l.x, l.y, l.n(3, 5))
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
    // One touch lights it. Shove it and the front row goes up with it; hop over and nothing happens.
    name: 'bomb', from: 0, weight: 2.8, mood: 'risk',
    build(l) {
      const n = l.d > 0.35 ? l.n(1, 3) : 1
      l.flat(1.5)
      for (let i = 0; i < n; i++) {
        l.sim.addBomb(l.x, l.y)
        l.arc(l.x - 1.9, l.y, 0.06, 3)
        l.cue(l.x - 1.9, 0.06)
        l.flat(l.p * 0.98)
      }
      // Something to blow up, right behind the last one.
      for (let r = 0; r < 3; r++) l.sim.addBox(l.x, l.y - 0.4 - r * 0.8, 0.8, 0.8, 0.2)
      l.flat(5)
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
      for (const name of ['crates', l.r(0, 1) < 0.5 ? 'spikes' : 'pit', l.r(0, 1) < 0.5 ? 'steps' : 'dominoes']) {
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
      const secs = 0.32 + 0.26 * l.d + l.r(0, 0.08)
      const hold = secs > 0.5 ? T.HOLD_MAX : 0.06
      l.arc(l.x - 0.7, l.y, hold, 5)
      l.cue(l.x - 0.7, hold)
      l.gap(l.p * secs, l.r(-0.4, 0.5))
    },
  },
  {
    name: 'spikes', from: 0, weight: 3,
    build(l) {
      const n = l.n(1, l.d > 0.3 ? 3 : 2)
      l.flat(1)
      l.sim.addSpikes(l.x, l.y, n, 0.85, 1)
      l.arc(l.x - 1.3, l.y, 0.1, 4)
      l.cue(l.x - 1.3, 0.1)
      l.flat(n * 0.85 + 1)
    },
  },
  {
    // Spikes and gaps on a steady beat: the ripple of the last hop is still running when the next one starts.
    name: 'gauntlet', from: 0.25, weight: 3, mood: 'risk',
    build(l) {
      const n = l.n(3, 3 + Math.round(l.d * 3))
      for (let i = 0; i < n; i++) {
        l.cue(l.x - 1.2, 0.05)
        if (l.r(0, 1) < 0.6) {
          l.sim.addSpikes(l.x, l.y, l.n(1, 2), 0.85, 1)
          l.arc(l.x - 1.2, l.y, 0.05, 2)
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
      l.cue(l.x - 2.4, T.HOLD_MAX)
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows - (c === 0 ? 0 : l.n(0, 1)); r++) {
          l.sim.addBox(l.x + 0.55 + c * 1.04, l.y - 0.5 - r, 1, 1, 0.32)
        }
      }
      l.flat(cols + 5)
    },
  },
  {
    name: 'trampoline', from: 0, weight: 2,
    build(l) {
      l.flat(1.5)
      l.sim.addPad(l.x, l.y)
      l.arc(l.x, l.y, 0, 7, T.PAD_JUMP)
      l.flat(1.4)
      l.gap(l.p * l.r(0.55, 0.66), l.r(-0.6, 0.4))
      l.flat(2)
    },
  },
  {
    name: 'steps', from: 0, weight: 1.8,
    build(l) {
      const up = l.y > -2
      for (let i = l.n(1, 2); i >= 0; i--) {
        if (up) {
          const h = l.r(1.5, 1.9)
          l.cue(l.x - 1.9, 0.08)
          l.arc(l.x - 1.9, l.y, 0.08, 3)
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
      const len = l.r(12, 18)
      const amp = l.r(0.9, 1.5)
      const waves = 2
      for (let i = 1; i <= 36; i++) {
        const t = i / 36
        l.to(x0 + len * t, y0 - (amp * (1 - Math.cos(t * waves * Math.PI * 2))) / 2)
      }
      // Balls wait on the crests and roll into the crowd.
      for (const crest of [0.25, 0.75]) {
        if (l.r(0, 1) < 0.45 + l.d * 0.5) {
          const r = l.r(0.6, 0.95)
          const b = l.sim.addBall(x0 + len * crest - 0.25, y0 - amp - r - 0.1, r)
          b.body.setStatic()
          b.wakeAt = x0 + len * crest - 9
        }
      }
      l.row(x0 + len / 2 - 1, y0, 3)
    },
  },
  {
    name: 'dominoes', from: 0.06, weight: 1.8,
    build(l) {
      const n = l.n(4, 6)
      for (let i = 0; i < n; i++) {
        l.flat(1.15)
        const h = 1.7 + i * 0.28
        l.sim.addBox(l.x, l.y - h / 2, 0.36, h, 0.2)
      }
      l.flat(4)
      l.row(l.x - 2.5, l.y, 3)
    },
  },
  {
    name: 'bridge', from: 0.08, weight: 2.4,
    build(l) {
      const n = l.n(7, 9)
      const x0 = l.x
      const y = l.y
      l.row(x0 + 2, y, n - 3)
      l.gap(n)
      let prev: ReturnType<Sim['addBox']> | null = null
      for (let i = 0; i < n; i++) {
        const plank = l.sim.addBox(x0 + i + 0.5, y + 0.12, 0.96, 0.24, 1.1, 'plank')
        plank.body.setAngularDamping(2)
        l.sim.pin(prev, plank, x0 + i, y + 0.12)
        prev = plank
      }
      l.sim.pin(prev, null, x0 + n, y + 0.12)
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
    name: 'seesaw', from: 0.12, weight: 2,
    build(l) {
      const len = 7
      const x = l.x + 0.25 + len / 2
      const y = l.y + 0.15
      const plank = l.sim.addBox(x, y, len, 0.3, 0.7, 'plank')
      plank.body.setAngularDamping(1.5)
      plank.pivot = { x, y }
      l.sim.pin(null, plank, x, y, -0.17, 0.17)
      l.row(x - 2, l.y, 5)
      l.gap(len + 0.5, 0.35)
    },
  },
  {
    name: 'drawbridge', from: 0.14, weight: 2,
    build(l) {
      const len = Math.max(5.2, l.p * 0.75)
      const x = l.x - 0.1
      const y = l.y + 0.15
      // A tall board on the edge of a pit. Don't jump: shove it over and walk across.
      const board = l.sim.addBox(x, y - len / 2, 0.3, len, 0.14, 'plank')
      l.sim.pin(null, board, x, y, 0, Math.PI / 2)
      board.lockAngle = Math.PI / 2
      board.right = x + len
      l.gap(len - 0.35)
      l.row(l.x + 0.6, l.y, 3)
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
      l.flat(n * 2 + 5)
      l.row(x0 + 4, l.y, 4, 1.4)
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
      l.flat(4)
      l.row(l.x - 1.5, l.y, 3)
    },
  },
]
