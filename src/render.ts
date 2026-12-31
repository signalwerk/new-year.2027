import { roadY } from './level.ts'
import type { Hoop, Switch, Mark, Prop, Ride, Sim, Split, Stray, Walker, Zone } from './sim.ts'
import { TRAP_DELAY } from './sim.ts'
import { DOTS_PER_WALKER, RADIUS } from './tuning.ts'

const INK = '#1c1b19'
const PAPER = '#fcd116'
const WALL = '#74391f'
const WALL_DARK = '#5b2a16'
const WALL_LIGHT = '#8a4a2b'
const BAND = '#2b1a16'
const PLASTER = '#d9cfb4'

/** Fat pen, and how far the yellow die-cut reaches beyond it. */
const PEN = 0.165
const HALO = 0.25

// At 96px Allo's capitals are 70px tall, extending 5px above and below the 60px box.
const TEXT_SIZE = 60
const BASELINE = 65
const TEXT_OUTLINE = 28
const WORD_SPACE = 36
const WALKER_WIDTH = 68
const TITLE = document.title.toUpperCase()
const HOP_HINT = 'ZUM HÜPFEN TIPPEN'

/**
 * Everything is drawn three times: a cut edge, the yellow sticker, the black ink.
 * Because all the yellow goes down before any ink, neighbours fuse into one die-cut
 * outline that bulges around whoever is jumping.
 */
const EDGE = 0
const STICKER = 1
const PRINT = 2
type Pass = 0 | 1 | 2
const PASSES: Pass[] = [EDGE, STICKER, PRINT]

export type Ui = { score: number; best: number; newBest: boolean; hint: boolean; paused: boolean; calm: boolean; time: number }

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

type Pose = { phase: number; air: boolean; mouth: number; squash: number; flail?: boolean; solid?: boolean; halo?: number }

export class Renderer {
  viewW = 20
  viewH = 13
  private ctx: CanvasRenderingContext2D
  private canvas: HTMLCanvasElement
  private w = 1
  private h = 1
  private dpr = 1
  private scale = 40
  private horizon = 8
  /** What fits on the screen right now, with the camera's distance taken into account. */
  private seen = 20
  private above = 8
  private safeTop = 0
  private safeLeft = 0
  private count = 0
  /** Where the divider's arrow points right now, -1 up to 1 down. */
  private arrows = new WeakMap<Split, number>()
  private countAt = 0

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.resize()
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    this.w = this.canvas.clientWidth
    this.h = this.canvas.clientHeight
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.ctx.font = '700 96px "Allo Round", sans-serif'
    this.scale = Math.max(1, Math.min(this.w / 16, this.h / 13))
    this.viewW = this.w / this.scale
    this.viewH = this.h / this.scale
    this.horizon = this.viewH * (this.h > this.w ? 0.62 : 0.7)
    const style = getComputedStyle(document.documentElement)
    this.safeTop = parseFloat(style.getPropertyValue('--safe-top')) || 0
    this.safeLeft = parseFloat(style.getPropertyValue('--safe-left')) || 0
  }

  draw(sim: Sim, alpha: number, ui: Ui) {
    const c = this.ctx
    const camX = mix(sim.pcamX, sim.camX, alpha)
    const camY = mix(sim.pcamY, sim.camY, alpha)
    this.wall(camX, camY)

    const jolt = ui.calm ? 0 : sim.shake * sim.shake * 0.35
    this.seen = this.viewW / sim.zoom
    this.above = this.horizon / sim.zoom
    const ox = -camX + (Math.random() - 0.5) * jolt
    const oy = this.above - camY + (Math.random() - 0.5) * jolt
    const s = this.scale * this.dpr * sim.zoom

    for (const pass of PASSES) {
      const cut = pass === EDGE ? 0.07 : 0
      c.setTransform(s, 0, 0, s, (ox + cut) * s, (oy + cut) * s)
      c.lineCap = 'round'
      c.lineJoin = 'round'
      this.scene(sim, alpha, pass, camX, camY)
    }
    // Those who drop out peel off in front of everything.
    for (const pass of PASSES) for (const w of sim.fallen) this.walkerAt(w, alpha, pass)

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    for (const pass of PASSES) this.hud(sim, ui, pass)
  }

  // ---- backdrop -----------------------------------------------------------

  private wall(camX: number, camY: number) {
    const c = this.ctx
    const s = this.scale
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    c.fillStyle = WALL
    c.fillRect(0, 0, this.w, this.h)
    const shift = camX * 0.35
    c.lineCap = 'round'
    const cell = 5
    for (let i = Math.floor(shift / cell) - 1; i * cell < shift + this.viewW + 1; i++) {
      const x = (i * cell - shift) * s
      // Welded seams, like the panel in the photo.
      if (i % 3 === 0) {
        c.fillStyle = WALL_DARK
        c.fillRect(x, 0, 0.13 * s, this.h)
        c.fillStyle = WALL_LIGHT
        c.fillRect(x + 0.13 * s, 0, 0.05 * s, this.h)
      }
      // A few scuffs.
      for (let k = 0; k < 2; k++) {
        const a = hash(i * 7 + k)
        const y = hash(i * 13 + k * 5 + 2) * this.h * 0.86
        c.strokeStyle = a > 0.5 ? WALL_LIGHT : WALL_DARK
        c.lineWidth = 0.05 * s
        c.beginPath()
        c.moveTo(x + a * 4 * s, y)
        c.lineTo(x + (a * 4 + 0.3 + a) * s, y + (a - 0.5) * 0.7 * s)
        c.stroke()
      }
    }
    const band = this.h * 0.915 - camY * 0.12 * s
    c.fillStyle = PLASTER
    c.fillRect(0, band, this.w, this.h)
    c.fillStyle = BAND
    c.fillRect(0, band, this.w, 0.34 * s)
    c.fillStyle = WALL_LIGHT
    c.fillRect(0, band - 0.07 * s, this.w, 0.07 * s)
  }

  // ---- pen ------------------------------------------------------------------

  /** Stroke (and optionally fill) the current path in the right way for this pass. */
  private pen(pass: Pass, width = PEN, fill?: 'paper' | 'ink', halo = HALO) {
    const c = this.ctx
    if (pass === PRINT) {
      if (fill) {
        c.fillStyle = fill === 'ink' ? INK : PAPER
        c.fill()
      }
      c.strokeStyle = INK
      c.lineWidth = width
    } else {
      c.strokeStyle = c.fillStyle = pass === EDGE ? WALL_DARK : PAPER
      c.lineWidth = width + halo * 2
      if (fill) c.fill()
    }
    c.stroke()
  }

  // ---- world ------------------------------------------------------------------

  private scene(sim: Sim, alpha: number, pass: Pass, camX: number, camY: number) {
    const c = this.ctx
    const x0 = camX - 2
    const x1 = camX + this.seen + 2

    if (pass !== PRINT) {
      c.strokeStyle = pass === EDGE ? WALL_DARK : PAPER
      c.lineWidth = 0.95
      for (const g of sim.grounds) {
        const n = g.pts.length - 1
        if (g.pts[n].x < x0 || g.pts[0].x > x1) continue
        c.beginPath()
        g.pts.forEach((p, i) => {
          // Pull the round ends in, so the tape stops where the footing stops.
          const inset = i === 0 && g.capStart ? 0.36 : i === n && g.capEnd ? -0.36 : 0
          c.lineTo(p.x + inset, p.y + (g.flip ? -0.3 : 0.3))
        })
        c.stroke()
      }
    }

    for (const z of sim.zones) if (z.from < x1 && z.to > x0) this.zone(z, pass, sim.time)
    for (const s of sim.splits) if (s.from < x1 && !s.gate) this.divider(s, pass)
    for (const p of sim.props) if (p.right > x0 - 4 && p.px - p.w < x1 + 4) this.prop(p, alpha, pass, camY, sim.time)
    for (const r of sim.rides) if (r.kind === 'cart' && r.from < x1) this.rails(sim, r, pass, x0, x1)
    for (const m of sim.marks) if (m.x > x0 && m.x < x1) this.mark(m, pass)

    for (const h of sim.hoops) if (h.x < x1) this.hoop(h, pass, false)

    for (const d of sim.dots) {
      if (d.x < x0 || d.x > x1) continue
      c.beginPath()
      c.arc(d.x, d.y, 0.055, 0, 7)
      this.pen(pass, 0.16, 'ink', 0.15)
    }

    for (const s of sim.strays) {
      if (s.x > x1) continue
      if (s.bubble) {
        this.bubble(s, pass, sim.time)
        continue
      }
      const hop = s.vx ? 0 : Math.max(0, Math.sin(sim.time * 7 + s.x))
      c.save()
      const way = s.flip ? -1 : 1
      c.translate(s.x, s.y - (RADIUS + hop * 0.45) * way)
      c.scale(-1, way)
      this.walker(pass, { phase: s.vx ? sim.time * 12 + s.x : Math.PI / 2, air: hop > 0, mouth: 0.25 + hop * 0.35, squash: 0 })
      c.restore()
    }

    for (const g of sim.switches) if (g.x < x1) this.gravity(g, pass, sim.time)

    // Tail first, so the leader ends up on top when the queue gets tight.
    for (let i = sim.walkers.length - 1; i >= 0; i--) if (sim.walkers[i].ride?.kind !== 'big') this.walkerAt(sim.walkers[i], alpha, pass)
    for (const r of sim.rides) if (r.x < x1) this.ride(r, alpha, pass)

    for (const h of sim.hoops) if (h.x < x1) this.hoop(h, pass, true)
    this.giant(sim, alpha, pass, camX)

    for (const s of sim.shards) {
      const r = 0.32 * Math.min(1, (1.3 - s.t) * 3)
      c.beginPath()
      c.moveTo(s.x - Math.cos(s.a) * r, s.y - Math.sin(s.a) * r)
      c.lineTo(s.x + Math.cos(s.a) * r, s.y + Math.sin(s.a) * r)
      this.pen(pass, 0.13, undefined, 0.1)
    }
    for (const p of sim.puffs) {
      const k = p.t / 0.4
      const r = ((p.big ? 0.9 : 0.7) + k * (p.big ? 1.1 : 0.7)) * (p.size ?? 1)
      c.beginPath()
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 - 1.57
        c.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)
        c.lineTo(p.x + Math.cos(a) * (r + 0.4 * (1 - k)), p.y + Math.sin(a) * (r + 0.4 * (1 - k)))
      }
      this.pen(pass, PEN * (1.1 - k), undefined, HALO * (1 - k))
    }
  }

  private bubble(s: Stray, pass: Pass, time: number) {
    const c = this.ctx
    const wobble = Math.sin(time * 3 + s.x) * 0.04
    c.save()
    c.translate(s.x, s.y - RADIUS + Math.sin(time * 2 + s.x) * 0.1)
    c.beginPath()
    c.ellipse(0, 0, 0.88 + wobble, 0.88 - wobble, 0, 0, 7)
    this.pen(pass, 0.12, 'paper')
    c.beginPath()
    c.arc(0, 0, 0.66, -2.7, -2)
    this.pen(pass, 0.1, undefined, 0.02)
    c.scale(-0.82, 0.82)
    this.walker(pass, { phase: 1.57, air: true, mouth: 0.4 + 0.2 * Math.sin(time * 5 + s.x), squash: 0, halo: 0.05 })
    c.restore()
  }

  /** Half a hoop at a time, so the crowd passes through the middle of it. */
  private hoop(h: Hoop, pass: Pass, front: boolean) {
    const c = this.ctx
    const k = 1 + h.pulse * 0.15
    c.beginPath()
    c.ellipse(h.x, h.y, 0.5 * k, 1.45 * k, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : Math.PI * 1.5)
    this.pen(pass, h.left > 0 ? 0.22 : 0.08, undefined, h.left > 0 ? HALO : 0.12)
    if (!front || h.left <= 0) return
    // Times two, as often as there are pips left.
    this.text(pass, '×2', h.x, h.y - 3.2 - h.pulse * 0.15, 0.85 * k, 0.5, -1, 0.07)
    for (let i = 0; i < h.left; i++) {
      c.beginPath()
      c.arc(h.x + (i - (h.left - 1) / 2) * 0.42, h.y - 1.95, 0.1, 0, 7)
      this.pen(pass, 0.06, 'ink', 0.12)
    }
  }

  /** A floating button. The arrow says which way is down from now on. */
  private gravity(g: Switch, pass: Pass, time: number) {
    const c = this.ctx
    const beat = 1 + 0.05 * Math.sin(time * 6) + g.pulse * 0.25
    c.save()
    c.translate(g.x, g.y)
    c.scale(beat, beat * (g.up ? -1 : 1))
    c.beginPath()
    c.arc(0, 0, 0.86, 0, 7)
    this.pen(pass, 0.16, 'paper')
    c.beginPath()
    c.moveTo(0, -0.46)
    c.lineTo(0, 0.44)
    c.moveTo(-0.38, 0.08)
    c.lineTo(0, 0.46)
    c.lineTo(0.38, 0.08)
    this.pen(pass, 0.22, undefined, 0.02)
    c.restore()
  }

  /**
   * A cage with somebody in it, origin in the middle, 2.6 x 2. The first knock snaps a bar and bites a corner off,
   * the second tears one side away: they already lean out. The third one breaks it.
   */
  private cell(pass: Pass, held: number, hits: number, time: number, hangs = true) {
    const c = this.ctx
    const flap = hangs ? [0, 0.16, 0.5 + Math.sin(time * 16) * 0.08][Math.min(2, hits)] : 0
    const floor = (x: number) => 1 + Math.max(0, x + 1.3) * Math.tan(flap) * 0.5
    // What is left of the right hand side, from the top down.
    const side: [number, number][] = hits > 1 ? [[0.35, -1], [0.05, -0.55], [0.5, -0.2], [0.1, 0.2]] : hits ? [[0.45, -1], [0.6, -0.5], [0.95, -0.62], [1.3, -0.25]] : [[1.3, -1]]
    const right = hits > 1 ? 0.75 : 1.3
    const outline = () => {
      c.beginPath()
      c.moveTo(right, floor(right))
      c.lineTo(-1.3, 1)
      c.lineTo(-1.3, -1)
      for (const [x, y] of side) c.lineTo(x, y)
    }
    outline()
    if (hits < 2) c.lineTo(right, floor(right))
    if (pass !== PRINT) this.pen(pass, PEN, 'paper')
    else {
      c.fillStyle = PAPER
      c.fill()
      c.strokeStyle = INK
      c.lineWidth = PEN
      c.stroke()
    }
    const n = Math.min(4, held)
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.55
      c.save()
      c.translate(x, floor(x) - 0.64 - (hits ? Math.abs(Math.sin(time * 9 + i * 2)) * 0.12 * hits : 0))
      c.scale(0.8, 0.8)
      this.walker(pass, { phase: time * (14 + hits * 5) + i * 2, air: false, mouth: 0.4 + 0.3 * Math.sin(time * 11 + i), squash: 0, halo: hits > 1 ? 0.16 : 0.03 })
      c.restore()
    }
    // Whole bars, and the bent stumps of the snapped ones.
    c.beginPath()
    for (const [x, whole] of [[-0.65, true], [0, hits === 0], [0.65, hits === 0]] as [number, boolean][]) {
      if (whole) {
        c.moveTo(x, -1)
        c.lineTo(x, floor(x))
      } else if (x === 0) {
        c.moveTo(x, -1)
        c.lineTo(x - 0.1, -0.7)
        c.lineTo(x - 0.34, -0.5)
        c.moveTo(x, floor(x))
        c.lineTo(x + 0.22, floor(x) - 0.3)
      } else if (hits < 2) {
        c.moveTo(x, -0.5)
        c.lineTo(x, floor(x))
      }
    }
    this.pen(pass, 0.12, undefined, 0.02)
  }

  /** Same creature, forty times the appetite. Solid black, like everything that kills. */
  private giant(sim: Sim, alpha: number, pass: Pass, camX: number) {
    const at = mix(sim.pgiant, sim.giant, alpha)
    if (at < -4.4) return
    const c = this.ctx
    const x = camX + at
    const k = 4.4
    c.save()
    c.translate(x - 0.36 * k, sim.giantY - RADIUS * k)
    c.scale(k, k)
    const snap = Math.abs(Math.sin(sim.time * 5))
    this.walker(pass, { phase: sim.time * 8, air: false, mouth: sim.gulp > 0 ? 0.06 : 0.15 + snap * 0.55, squash: sim.gulp * 0.4, solid: true })
    c.restore()
  }

  /** Sleepers, so it is clear from afar that this road is for wheels. */
  private rails(sim: Sim, r: Ride, pass: Pass, x0: number, x1: number) {
    if (pass !== PRINT) return
    const s = sim.splits.find((q) => r.from >= q.from && r.from < q.to)
    if (!s) return
    const c = this.ctx
    c.beginPath()
    for (let x = Math.max(r.from, Math.ceil(x0 / 0.8) * 0.8); x < Math.min(r.to + 2, x1); x += 0.8) {
      if (s.holes?.[r.lane].some(([a, b]) => x > a - 0.3 && x < b + 0.3)) continue
      const y = roadY(s, r.lane, x)
      c.moveTo(x, y + 0.18)
      c.lineTo(x - 0.12, y + 0.44)
    }
    c.strokeStyle = INK
    c.lineWidth = 0.11
    c.stroke()
  }

  private ride(r: Ride, alpha: number, pass: Pass) {
    const c = this.ctx
    const x = mix(r.px, r.x, alpha)
    const y = mix(r.py, r.y, alpha)
    if (r.kind === 'big') {
      if (r.state !== 'on') return
      const k = 2.5 * r.grow
      c.save()
      c.translate(x, y - RADIUS * k)
      c.scale(k, k)
      c.rotate(r.grounded ? 0 : Math.max(-0.2, Math.min(0.25, r.vy * 0.012)))
      this.walker(pass, { phase: r.phase * 1.25, air: !r.grounded, mouth: r.grounded ? 0.3 + 0.16 * Math.sin(r.phase * 2.5) : 0.55, squash: r.squash * 0.7, halo: HALO / 1.7 })
      c.restore()
      return
    }
    // A plain tub on two wheels; the heads look out over the rim.
    const len = 3.9
    c.save()
    c.translate(x, y)
    c.rotate(r.grounded ? 0 : Math.max(-0.2, Math.min(0.22, r.vy * 0.012)))
    c.scale(1 - r.squash * 0.03, 1 - r.squash * 0.08)
    c.beginPath()
    c.moveTo(-len + 0.05, -1.12)
    c.lineTo(0.3, -1.12)
    c.lineTo(-0.02, -0.36)
    c.lineTo(-len + 0.37, -0.36)
    c.closePath()
    this.pen(pass, PEN, 'paper')
    for (const wx of [-len + 0.95, -0.6]) {
      c.save()
      c.translate(wx, -0.3)
      c.rotate(r.phase / 0.3 + (r.state === 'over' ? x / 0.3 : 0))
      c.beginPath()
      c.arc(0, 0, 0.26, 0, 7)
      this.pen(pass, 0.13, 'paper', 0.12)
      c.beginPath()
      c.moveTo(-0.24, 0)
      c.lineTo(0.24, 0)
      this.pen(pass, 0.1, undefined, 0)
      c.restore()
    }
    c.restore()
  }

  /** Two black wings and a cage on a thread. The origin is the bottom of the cage. */
  private thief(p: Prop, x: number, y: number, pass: Pass, time: number) {
    const q = p.theft
    if (!q || q.state === 'waiting') return
    const c = this.ctx
    const kick = p.snap ?? 0
    c.save()
    c.translate(x, y)
    // The bird, high above.
    const flap = Math.sin(time * 13)
    c.save()
    c.translate(0, -4.3 + flap * 0.12)
    c.beginPath()
    c.moveTo(0, 0.5)
    c.lineTo(0, 1.9)
    this.pen(pass, 0.1, undefined, 0.14)
    const tip = -0.5 - flap * 1.1
    c.beginPath()
    for (const side of [-1, 1]) {
      c.moveTo(side * 0.1, 0.35)
      c.quadraticCurveTo(side * 0.9, tip * 0.8 - 0.6, side * 2.5, tip)
      c.quadraticCurveTo(side * 1.9, tip * 0.45 + 0.35, side * 1.35, tip * 0.4 + 0.3)
      c.quadraticCurveTo(side * 0.9, tip * 0.1 + 0.5, side * 0.1, 0.6)
      c.closePath()
    }
    this.pen(pass, 0.13, 'ink')
    c.beginPath()
    c.ellipse(0.1, 0.25, 0.85, 0.48, 0.06, 0, 7)
    c.moveTo(0.8, 0)
    c.lineTo(1.5, 0.3)
    c.lineTo(0.8, 0.5)
    c.closePath()
    this.pen(pass, 0.13, 'ink')
    if (pass === PRINT) {
      c.beginPath()
      c.arc(0.55, 0.14, 0.09, 0, 7)
      c.fillStyle = PAPER
      c.fill()
    }
    c.restore()

    c.translate(0, -2.35)
    // Each knock leaves it hanging more crooked, and shaking harder.
    c.rotate(Math.sin(time * (3 + q.hits * 3)) * (0.05 + q.hits * 0.03) + [0, 0.2, -0.26, 0][q.hits] + kick * Math.sin(time * 40) * 0.25)
    if (q.held) {
      c.translate(0, 1.3)
      this.cell(pass, q.held, q.hits, time)
    }
    c.restore()
  }

  /** The knob between the roads points at the way the next walker will go. */
  private divider(s: Split, pass: Pass) {
    const c = this.ctx
    let a = this.arrows.get(s) ?? 0
    if (pass === EDGE) {
      a += ((s.next === 1 ? -1 : s.next === 2 ? 0 : 1) - a) * 0.45
      this.arrows.set(s, a)
    }
    c.save()
    c.translate(s.from + (s.flip ? 1 : 3.7), s.y - (s.flip ? s.up / 2 : 0.1))
    c.beginPath()
    c.arc(0, 0, 0.42, 0, 7)
    this.pen(pass, 0.12, 'paper')
    c.rotate(a * 0.75)
    c.beginPath()
    c.moveTo(-0.24, 0)
    c.lineTo(0.22, 0)
    c.moveTo(0.04, -0.17)
    c.lineTo(0.22, 0)
    c.lineTo(0.04, 0.17)
    this.pen(pass, 0.11, undefined, 0.02)
    c.restore()
  }

  /** Little rings drift upwards where nobody weighs much. */
  private zone(z: Zone, pass: Pass, time: number) {
    const c = this.ctx
    for (let i = 0; i * 1.7 < z.to - z.from; i++) {
      const k = (time * (0.12 + hash(i) * 0.1) + hash(i + 9)) % 1
      const r = (0.1 + hash(i + 4) * 0.14) * Math.min(1, (1 - k) * 4, k * 6)
      if (r < 0.02) continue
      c.beginPath()
      c.arc(z.from + i * 1.7 + Math.sin(time + i) * 0.25, z.y + 1.5 - k * 9, r, 0, 7)
      this.pen(pass, 0.09, undefined, 0.12)
    }
  }

  private prop(p: Prop, alpha: number, pass: Pass, camY: number, time: number) {
    const c = this.ctx
    const q = p.body.getPosition()
    const x = mix(p.px, q.x, alpha)
    const y = mix(p.py, q.y, alpha)
    const a = mix(p.pa, p.body.getAngle(), alpha)

    if (p.kind === 'platform') {
      if (pass === PRINT) return
      c.beginPath()
      c.moveTo(x - p.w / 2 + 0.36, y + 0.3)
      c.lineTo(x + p.w / 2 - 0.36, y + 0.3)
      c.strokeStyle = pass === EDGE ? WALL_DARK : PAPER
      c.lineWidth = 0.95
      c.stroke()
      return
    }
    if (p.kind === 'spikes') {
      const n = Math.round(p.w / 0.85)
      c.beginPath()
      c.moveTo(x + 0.08, y - 0.08)
      for (let i = 0; i < n; i++) {
        c.lineTo(x + (i + 0.5) * 0.85, y - p.h + 0.08)
        c.lineTo(x + (i + 1) * 0.85 - (i === n - 1 ? 0.08 : 0), y - 0.08)
      }
      c.closePath()
      this.pen(pass, PEN, 'ink')
      return
    }

    if (p.kind === 'teeth') {
      const n = Math.round(p.w / 0.85)
      // Two threads hold it up; the teeth all share one gum.
      c.beginPath()
      for (const tx of [x + 0.7, x + p.w - 0.7]) {
        c.moveTo(tx, y - p.h)
        c.lineTo(tx, p.lane === 0 || p.lane === 2 ? y - p.h - 0.9 : camY - this.above - 2)
      }
      if (!p.rooted) this.pen(pass, 0.09, undefined, 0.12)
      c.beginPath()
      c.moveTo(x + 0.08, y - p.h)
      for (let i = 0; i < n; i++) {
        c.lineTo(x + (i + 0.5) * 0.85, y - 0.08)
        c.lineTo(x + (i + 1) * 0.85 - (i === n - 1 ? 0.08 : 0), y - p.h)
      }
      c.closePath()
      this.pen(pass, PEN, 'ink')
      return
    }
    if (p.kind === 'grunt') {
      c.save()
      c.translate(x, y)
      c.scale(-1, 1)
      if (p.foe?.spiky) {
        c.beginPath()
        for (const t of [-2.75, -2.1, -1.45]) {
          c.moveTo(Math.cos(t - 0.26) * 0.42, -0.3 + Math.sin(t - 0.26) * 0.42)
          c.lineTo(Math.cos(t) * 0.86, -0.3 + Math.sin(t) * 0.86)
          c.lineTo(Math.cos(t + 0.26) * 0.42, -0.3 + Math.sin(t + 0.26) * 0.42)
        }
        this.pen(pass, 0.1, 'ink')
      }
      const mouth = 0.2 + 0.25 * Math.abs(Math.sin(time * 6 + p.right))
      this.walker(pass, { phase: time * (p.foe?.speed ? 8 : 0) + p.right, air: false, mouth, squash: 0, solid: true, halo: HALO })
      c.restore()
      return
    }
    if (p.kind === 'bird') {
      const flap = Math.sin(time * (p.foe?.full ? 26 : 15) + p.right)
      c.save()
      c.translate(x, y)
      // Beak and forked tail.
      c.beginPath()
      c.moveTo(-0.62, 0.1)
      c.lineTo(-0.28, -0.12)
      c.lineTo(-0.24, 0.14)
      c.closePath()
      c.moveTo(0.2, 0)
      c.lineTo(0.72, 0.02)
      c.lineTo(0.56, 0.12)
      c.lineTo(0.68, 0.26)
      c.closePath()
      this.pen(pass, 0.08, 'ink')
      c.beginPath()
      c.ellipse(0, 0.04, 0.32, 0.2, 0.12, 0, 7)
      this.pen(pass, 0.1, 'ink')
      // Two long wings, always spread: that is what makes it a bird.
      const tip = -0.42 - flap * 0.5
      c.beginPath()
      c.moveTo(-0.12, 0)
      c.quadraticCurveTo(-0.3, tip * 0.9 - 0.25, -0.72, tip)
      c.quadraticCurveTo(-0.2, tip * 0.5, 0.1, 0.02)
      c.closePath()
      c.moveTo(-0.06, 0)
      c.quadraticCurveTo(0.3, tip * 0.9 - 0.3, 0.86, tip)
      c.quadraticCurveTo(0.42, tip * 0.4, 0.26, 0.04)
      c.closePath()
      this.pen(pass, 0.08, 'ink')
      if (pass === PRINT) {
        c.beginPath()
        c.arc(-0.19, 0, 0.05, 0, 7)
        c.fillStyle = PAPER
        c.fill()
      }
      c.restore()
      return
    }

    if (p.kind === 'roller') {
      const r = p.w / 2 - PEN / 2
      c.save()
      c.translate(x, y)
      c.rotate(x / (p.w / 2))
      c.beginPath()
      c.arc(0, 0, r, 0, 7)
      this.pen(pass, PEN, 'ink')
      if (pass === PRINT) {
        // Paper scratches, so it visibly rolls.
        c.beginPath()
        for (const t of [0, 2.1, 4.2]) {
          c.moveTo(Math.cos(t) * r * 0.75, Math.sin(t) * r * 0.75)
          c.lineTo(Math.cos(t + 0.7) * r * 0.62, Math.sin(t + 0.7) * r * 0.62)
        }
        c.strokeStyle = PAPER
        c.lineWidth = 0.09
        c.stroke()
      }
      c.restore()
      return
    }
    if (p.kind === 'trap') {
      const n = Math.round(p.w / 0.85)
      const k = p.sprung === undefined ? 0 : Math.min(1, Math.max(0, p.sprung - TRAP_DELAY) * 14)
      const tall = 0.36 + 0.64 * k
      const shake = p.sprung !== undefined && k < 1 ? Math.sin(time * 90) * 0.05 : 0
      c.beginPath()
      for (let i = 0; i < n; i++) {
        c.moveTo(x + i * 0.85 + 0.18 + shake, y - 0.06)
        c.lineTo(x + (i + 0.5) * 0.85 + shake, y - tall + 0.06)
        c.lineTo(x + (i + 1) * 0.85 - 0.18 + shake, y - 0.06)
        c.closePath()
      }
      this.pen(pass, 0.12, 'ink', HALO * (0.4 + 0.6 * k))
      return
    }
    if (p.kind === 'snapper' && p.leap) {
      // All mouth, on a long neck.
      const open = p.leap.full ? 0.05 : 0.35 + 0.3 * Math.abs(Math.sin(time * 9 + p.leap.phase))
      c.beginPath()
      c.moveTo(x, y + 0.4)
      c.quadraticCurveTo(x + Math.sin(time * 4) * 0.4, y + 1.6, x, p.leap.y + 4)
      this.pen(pass, 0.26, undefined, 0.16)
      c.save()
      c.translate(x, y)
      c.rotate(-Math.PI / 2)
      c.beginPath()
      c.arc(0, 0, 0.5, open, -open)
      c.lineTo(-0.1, 0)
      c.closePath()
      this.pen(pass, PEN, 'ink')
      if (pass === PRINT) {
        c.beginPath()
        c.arc(-0.05, -0.3, 0.06, 0, 7)
        c.fillStyle = PAPER
        c.fill()
      }
      c.restore()
      return
    }
    if (p.kind === 'thief') return this.thief(p, x, y, pass, time)
    if (p.kind === 'catapult') return this.catapult(p, x, y, pass)
    if (p.kind === 'bell') return this.bell(p, x, y, pass, time)
    if (p.kind === 'gate') {
      // Portcullis: black bars with points, bending a little for everyone who ran into it.
      const lean = (p.hits ?? 0) * 0.09
      c.beginPath()
      for (const dx of [-0.32, 0.32]) {
        c.moveTo(x + dx, y - 1.75)
        c.quadraticCurveTo(x + dx + lean * 2, y, x + dx, y + 1.85)
      }
      for (const dy of [-1.2, -0.2, 0.8]) {
        c.moveTo(x - 0.55 + lean, y + dy)
        c.lineTo(x + 0.55 + lean, y + dy)
      }
      this.pen(pass, 0.27)
      return
    }

    if (p.kind === 'wrecker' && p.pivot) {
      c.beginPath()
      c.moveTo(p.pivot.x, p.pivot.y)
      c.lineTo(x, y)
      this.pen(pass, 0.1, undefined, 0.14)
      c.beginPath()
      c.arc(p.pivot.x, p.pivot.y, 0.12, 0, 7)
      this.pen(pass, PEN, 'ink')
    }
    // Balls that have not dropped yet hang on a string from above.
    if ((p.kind === 'ball' || p.kind === 'bomb') && p.wakeAt !== undefined && y < camY - 7) {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x, camY - this.above - 2)
      this.pen(pass, 0.09, undefined, 0.12)
    }
    if (p.kind === 'plank' && p.pivot) {
      c.beginPath()
      c.moveTo(p.pivot.x, p.pivot.y + 0.35)
      c.lineTo(p.pivot.x - 0.7, p.pivot.y + 1.5)
      c.lineTo(p.pivot.x + 0.7, p.pivot.y + 1.5)
      c.closePath()
      this.pen(pass, PEN, 'paper')
    }

    c.save()
    c.translate(x, y)
    if (p.touched !== undefined && p.touched < 0.7) c.translate(Math.sin(p.touched * 70) * 0.05, 0)
    c.rotate(a)
    if (p.kind === 'saw' && p.sweep) {
      // The slot it runs in shows how far it can reach.
      c.save()
      c.rotate(-a)
      c.beginPath()
      c.moveTo(p.sweep.x - p.sweep.amp - x, 0.44)
      c.lineTo(p.sweep.x + p.sweep.amp - x, 0.44)
      this.pen(pass, 0.12)
      c.restore()
    }
    const w = p.w / 2 - PEN / 2
    const h = p.h / 2 - PEN / 2
    c.beginPath()
    switch (p.kind) {
      case 'ball':
        c.arc(0, 0, w, 0, 7)
        this.pen(pass, PEN, 'paper')
        c.beginPath()
        c.arc(0, 0, w * 0.5, -0.9, 0.7)
        this.pen(pass)
        break
      case 'saw':
        for (let i = 0; i < 20; i++) {
          const r = i % 2 ? 0.52 : 0.76
          c.lineTo(Math.cos((i / 10) * Math.PI) * r, Math.sin((i / 10) * Math.PI) * r)
        }
        c.closePath()
        this.pen(pass, 0.08, 'ink')
        if (pass === PRINT) {
          c.beginPath()
          c.arc(0, 0, 0.17, 0, 7)
          c.fillStyle = PAPER
          c.fill()
        }
        break
      case 'bomb': {
        const lit = p.fuse !== undefined
        const flash = lit && Math.sin((p.fuse ?? 0) * 45) > 0
        c.scale(lit ? 1.12 : 1, lit ? 1.12 : 1)
        c.arc(0, 0, w, 0, 7)
        this.pen(pass, PEN, flash ? 'paper' : 'ink')
        c.rotate(-a)
        c.beginPath()
        c.moveTo(0, -w)
        c.quadraticCurveTo(0.02, -w - 0.32, 0.3, -w - 0.3)
        this.pen(pass, 0.1)
        if (lit) {
          c.beginPath()
          for (let i = 0; i < 5; i++) {
            const t = i * 1.257 + (p.fuse ?? 0) * 20
            c.moveTo(0.38 + Math.cos(t) * 0.12, -w - 0.32 + Math.sin(t) * 0.12)
            c.lineTo(0.38 + Math.cos(t) * 0.3, -w - 0.32 + Math.sin(t) * 0.3)
          }
          this.pen(pass, 0.08)
        }
        break
      }
      case 'cage': {
        c.scale(w / 1.3, h)
        this.cell(pass, p.holds ?? 0, p.hits ?? 0, time, false)
        break
      }
      case 'wrecker':
        c.arc(0, 0, w, 0, 7)
        this.pen(pass, PEN, 'ink')
        break
      case 'plank': {
        const long = Math.max(w, h) - 0.06
        if (p.rope) {
          c.moveTo(-0.5, 0)
          c.lineTo(0.5, 0)
          this.pen(pass, 0.06, undefined, 0.09)
          break
        }
        if (w > h) {
          c.moveTo(-long, 0)
          c.lineTo(long, 0)
        } else {
          c.moveTo(0, -long)
          c.lineTo(0, long)
        }
        this.pen(pass, 0.22)
        break
      }
      case 'spinner': {
        const l = p.w / 2 - 0.17
        c.moveTo(-l, 0)
        c.lineTo(l, 0)
        c.moveTo(0, -l)
        c.lineTo(0, l)
        this.pen(pass, 0.34)
        if (pass === PRINT) {
          c.strokeStyle = PAPER
          c.lineWidth = 0.08
          c.stroke()
        }
        break
      }
      case 'slab':
        c.rect(-w, -h, w * 2, h * 2)
        this.pen(pass, PEN, 'paper')
        c.beginPath()
        for (const side of [-1, 1]) {
          c.moveTo(side * (w - 0.24), 0)
          c.lineTo(side * (w - 0.24), 0.01)
        }
        this.pen(pass, 0.13)
        break
      case 'tile':
        c.rect(-w, -h, w * 2, h * 2)
        this.pen(pass, PEN, 'paper')
        c.beginPath()
        c.moveTo(-0.2, -h)
        c.lineTo(0.08, -0.02)
        c.lineTo(-0.1, 0.04)
        c.lineTo(0.16, h)
        this.pen(pass, 0.09)
        break
      default:
        c.rect(-w, -h, w * 2, h * 2)
        this.pen(pass, PEN, 'paper')
        if (p.w > 0.6) {
          c.beginPath()
          c.moveTo(-w, -h)
          c.lineTo(w, h)
          this.pen(pass, 0.11)
        }
    }
    c.restore()
  }

  /** The spoon lies across the road, the arm swings up and over whenever it throws somebody. */
  private catapult(p: Prop, x: number, y: number, pass: Pass) {
    const c = this.ctx
    const half = p.w / 2
    const axle = half + 0.75
    c.save()
    c.translate(x + axle, y - 0.3)
    c.beginPath()
    c.moveTo(-0.5, 0.25)
    c.lineTo(0, -0.35)
    c.lineTo(0.5, 0.25)
    c.closePath()
    this.pen(pass, PEN, 'paper')
    c.rotate((p.snap ?? 0) * 1.15)
    c.beginPath()
    c.moveTo(0.35, -0.42)
    c.lineTo(-axle + half, 0.02)
    // The spoon.
    c.moveTo(-axle - half, -0.35)
    c.quadraticCurveTo(-axle - half + 0.15, 0.16, -axle, 0.16)
    c.quadraticCurveTo(-axle + half - 0.15, 0.16, -axle + half, -0.3)
    this.pen(pass, 0.2)
    c.beginPath()
    c.arc(0, -0.35, 0.16, 0, 7)
    this.pen(pass, 0.1, 'ink', 0.1)
    c.restore()
  }

  /** A thread runs from the bell to the gate it opens. */
  private bell(p: Prop, x: number, y: number, pass: Pass, time: number) {
    const c = this.ctx
    const swing = (p.snap ?? 0) * Math.sin(time * 26) * 0.7 + Math.sin(time * 2.5 + x) * 0.07
    if (p.gate && !p.gate.spent) {
      const g = p.gate.body.getPosition()
      const down = g.y > y
      c.beginPath()
      c.moveTo(x, y - 0.55)
      c.quadraticCurveTo((x + g.x) / 2, down ? y - 0.75 : y - 1.1, g.x, down ? g.y - 1.9 : g.y + 1.9)
      this.pen(pass, 0.08, undefined, 0.11)
    }
    c.save()
    c.translate(x, y - 0.55)
    c.rotate(swing)
    c.beginPath()
    c.arc(0, 1.02, 0.14, 0, 7)
    this.pen(pass, 0.1, 'ink')
    c.beginPath()
    c.moveTo(-0.58, 0.92)
    c.quadraticCurveTo(-0.36, 0.72, -0.35, 0.4)
    c.quadraticCurveTo(-0.33, 0.02, 0, 0)
    c.quadraticCurveTo(0.33, 0.02, 0.35, 0.4)
    c.quadraticCurveTo(0.36, 0.72, 0.58, 0.92)
    c.closePath()
    this.pen(pass, PEN, 'paper')
    c.restore()
  }

  /** Left, middle and right stroke, traced from the sticker. */
  private mark(m: Mark, pass: Pass) {
    const c = this.ctx
    const size = m.pad ? 1.55 : 0.9
    c.save()
    c.translate(m.x + 0.1, m.y - 0.02)
    if (m.flip) c.scale(1, -1)
    c.scale(size * (1 + m.pulse * 0.12), size * (1 - m.pulse * 0.35))
    c.beginPath()
    c.moveTo(-0.42, -0.5)
    c.quadraticCurveTo(-0.24, -0.34, -0.22, 0)
    c.moveTo(0.05, -0.5)
    c.lineTo(-0.02, 0)
    c.moveTo(0.46, -0.52)
    c.quadraticCurveTo(0.24, -0.36, 0.2, 0)
    this.pen(pass, PEN / (m.pad ? 1.3 : 0.9))
    c.restore()
  }

  // ---- the little ones -----------------------------------------------------------

  private walkerAt(w: Walker, alpha: number, pass: Pass) {
    const c = this.ctx
    const q = w.body.getPosition()
    const v = w.body.getLinearVelocity()
    c.save()
    c.translate(mix(w.px, q.x, alpha), mix(w.py, q.y, alpha))
    c.rotate(w.alive ? (w.grounded ? 0 : Math.max(-0.3, Math.min(0.35, v.y * 0.018 * w.dir)) * w.dir) : mix(w.pa, w.body.getAngle(), alpha))
    if (w.turn < 0.99) c.scale(1, Math.abs(w.turn) < 0.12 ? 0.12 : w.turn)
    const chewing = 0.3 + 0.13 * Math.sin(w.phase * 2)
    const mouth = w.alive ? (w.chomp > 0 ? 0.05 + 0.6 * Math.abs(Math.cos(w.chomp * 6)) : w.grounded ? chewing : 0.5) : 0.75
    this.walker(pass, { phase: w.alive ? w.phase : w.deadFor * 34, air: !w.grounded && w.alive, mouth, squash: w.squash, flail: !w.alive })
    c.restore()
  }

  /** Origin is the body centre; the soles are at +RADIUS. */
  private walker(pass: Pass, o: Pose) {
    const c = this.ctx
    if (o.squash) {
      c.translate(0, RADIUS)
      c.scale(1 + o.squash * 0.2, 1 - o.squash * 0.2)
      c.translate(0, -RADIUS)
    }
    const bob = o.air ? 0 : Math.abs(Math.cos(o.phase)) * 0.045
    c.translate(0, -bob)

    const r = 0.39
    const head = -0.3
    const face = () => {
      c.beginPath()
      c.arc(0, head, r, -o.mouth, o.mouth * 1.1, true)
      c.lineTo(-0.1, head + 0.04)
      c.closePath()
    }
    if (pass === PRINT && !o.solid) {
      // Hairline of paper keeps heads readable when the crowd bunches up.
      face()
      c.strokeStyle = PAPER
      c.lineWidth = PEN + 0.1
      c.stroke()
    }

    c.beginPath()
    for (const side of [0, Math.PI]) {
      const s = o.air ? (side ? -1 : 1) : Math.sin(o.phase + side)
      const lift = o.air ? 0 : Math.max(0, Math.cos(o.phase + side)) * 0.15
      const heelX = s > 0 ? 0.27 * s : 0.36 * s
      const heelY = 0.42 - lift - Math.max(0, -s) * 0.11 + bob
      const toe = s > 0 ? -0.42 * s : -0.6 * s
      c.moveTo(0.17 * s, 0.08)
      c.lineTo(heelX, heelY)
      c.lineTo(heelX + Math.cos(toe) * 0.18, heelY + Math.sin(toe) * 0.18)
    }
    const halo = o.halo ?? (o.solid ? HALO / 3 : HALO)
    this.pen(pass, PEN, undefined, halo)

    face()
    this.pen(pass, PEN, o.solid ? 'ink' : 'paper', halo)
    if (o.solid) {
      c.beginPath()
      c.arc(0.02, head - 0.2, 0.05, 0, 7)
      c.fillStyle = PAPER
      if (pass === PRINT) c.fill()
    }
  }

  // ---- lettering --------------------------------------------------------------------

  /** Keep native kerning within each word. A walker plays the final E of each title word. */
  private layout(str: string, cast: boolean) {
    let width = 0
    const walkers: number[] = []
    const runs = str.split(' ').map((word, i) => {
      if (i) width += WORD_SPACE
      const x = width
      const walker = cast && word.endsWith('E')
      const text = walker ? word.slice(0, -1) : word
      width += this.ctx.measureText(text).width
      if (walker) {
        walkers.push(width + WALKER_WIDTH / 2)
        width += WALKER_WIDTH
      }
      return { text, x }
    })
    return { width, runs, walkers }
  }

  private text(pass: Pass, str: string, x: number, y: number, size: number, align: 0 | 0.5 | 1 = 0.5, cast = -1, cut = 2) {
    const c = this.ctx
    const k = size / TEXT_SIZE
    const { width, runs, walkers } = this.layout(str, cast >= 0)
    c.save()
    c.translate(x - width * k * align, y)
    if (pass === EDGE) c.translate(cut, cut)
    c.scale(k, k)
    c.fillStyle = c.strokeStyle = pass === PRINT ? INK : pass === EDGE ? WALL_DARK : PAPER
    c.lineWidth = TEXT_OUTLINE
    for (const run of runs) {
      if (pass !== PRINT) c.strokeText(run.text, run.x, BASELINE)
      c.fillText(run.text, run.x, BASELINE)
    }
    for (const gx of walkers) {
      const phase = gx / 10
      const hop = Math.max(0, Math.sin(cast * 3 + phase)) * 9
      c.save()
      c.translate(gx, BASELINE - RADIUS * TEXT_SIZE - hop)
      c.scale(TEXT_SIZE, TEXT_SIZE)
      this.walker(pass, { phase: cast * 11 + phase, air: hop > 0, mouth: 0.32, squash: 0 })
      c.restore()
    }
    c.restore()
  }

  /** Largest size that keeps the text inside the screen. */
  private fit(str: string, max: number, room = 0.86, cast = false) {
    const units = this.layout(str, cast).width + TEXT_OUTLINE
    return Math.min(max, ((this.w * room) / units) * TEXT_SIZE)
  }

  private hud(sim: Sim, ui: Ui, pass: Pass) {
    const mid = this.w / 2
    const unit = Math.min(this.w, this.h)

    if (sim.phase === 'title') {
      const tall = this.h > this.w
      const lines = tall ? TITLE.split(' ') : [TITLE]
      const max = tall ? Math.min(this.h * 0.11, 150) : this.h * 0.17
      const size = Math.min(...lines.map(line => this.fit(line, max, 0.8, true)))
      const y = tall ? this.h * 0.17 : this.h * 0.11
      lines.forEach((line, i) => this.text(pass, line, mid, y + i * size * 1.62, size, 0.5, ui.time))
      const small = this.fit(HOP_HINT, unit * 0.045, 0.8)
      // Move the prompt below the tape when it would overlap the walkers.
      const belowTitle = y + size * (1.62 * lines.length + 0.36)
      const fits = tall && belowTitle + small * 1.5 < (this.horizon - 1.6) * this.scale
      this.text(pass, HOP_HINT, mid, fits ? belowTitle : (this.horizon + 1.35) * this.scale, small)
      return
    }

    if (sim.phase === 'over') {
      const t = Math.min(1, Math.max(0, sim.overFor - 0.15) * 4)
      if (t === 0) return
      const size = this.fit(String(ui.score), Math.min(this.h * 0.17, this.w * 0.24)) * (0.7 + 0.3 * t)
      const y = this.h * 0.22
      const restart = 'ZUM NEUSTART TIPPEN'
      const small = this.fit(restart, unit * 0.05, 0.8)
      const label = ui.newBest ? 'NEUER REKORD!' : ui.score === 1 ? 'SCHRITT' : 'SCHRITTE'
      this.text(pass, label, mid, y - size * 0.33 - small * 1.7, small)
      this.text(pass, String(ui.score), mid, y, size)
      if (!ui.newBest) this.text(pass, `REKORD ${ui.best}`, mid, y + size * 1.33 + small * 0.7, small)
      if (sim.overFor > 0.9) this.text(pass, restart, mid, y + size * 1.33 + small * (ui.newBest ? 0.7 : 2.9), small)
      return
    }

    const c = this.ctx
    const size = Math.max(24, unit * 0.062)
    // Leave room for the sticker outlines and the crowd counter's growth pulse.
    const top = this.safeTop + 16 + size * 0.55
    const left = this.safeLeft + 16
    // Keep long scores clear of the pause button on narrow screens.
    const score = String(ui.score)
    const scoreSize = this.fit(score, size, Math.max(0.25, 1 - 232 / this.w))
    this.text(pass, score, mid, top + (size - scoreSize) / 2, scoreSize)

    // Crowd counter, with a pip for every dot on the way to the next recruit.
    const small = size * 0.72
    const icon = small * 1.15
    c.save()
    c.translate(left + icon * 0.73, top + small * 0.56)
    if (pass === EDGE) c.translate(2, 2)
    c.scale(icon, icon)
    this.walker(pass, { phase: 1.57, air: true, mouth: 0.32, squash: 0 })
    c.restore()
    if (sim.walkers.length !== this.count) {
      this.count = sim.walkers.length
      this.countAt = ui.time
    }
    const pop = small * (1 + 0.45 * Math.max(0, 1 - (ui.time - this.countAt) * 5))
    this.text(pass, String(sim.walkers.length), left + icon * 1.68, top - (pop - small) / 2, pop, 0)
    const r = small * 0.14
    for (let i = 0; i < DOTS_PER_WALKER; i++) {
      c.beginPath()
      c.arc(left + r * (2.75 + i * 3.4) + (pass === EDGE ? 2 : 0), top + small * 1.95 + (pass === EDGE ? 2 : 0), r * 0.7, 0, 7)
      this.pen(pass, r * 0.7, i < sim.bank ? 'ink' : 'paper', r * 1.7)
    }

    if (ui.paused) {
      const big = this.fit('PAUSE', this.h * 0.12)
      const resume = 'ZUM FORTSETZEN TIPPEN'
      this.text(pass, 'PAUSE', mid, this.h * 0.28, big)
      this.text(pass, resume, mid, this.h * 0.28 + big * 1.6, this.fit(resume, big * 0.4))
    } else if (ui.hint) {
      this.text(pass, HOP_HINT, mid, this.h * 0.25, this.fit(HOP_HINT, unit * 0.055, 0.8))
    }
  }
}
