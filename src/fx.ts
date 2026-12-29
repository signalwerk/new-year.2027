import { EVENT_WARNING } from './surprises'
import { icon, teams, type Team } from './art'
import {
  LAST_BEND,
  NEAR_EGGS,
  WINDUP,
  DASH,
  BURROW_DISTANCE,
  BOSS_WARNING,
  RUN_TIME,
  rankPrice,
  type Drop,
  type Dino,
  type Enemy,
  type FX,
  type Squad,
} from './battle'
import { isBoss, bosses, dist, lerp, nearest, raiders, roster, type Point } from './levels'
import { type View } from './view'
import { tau } from './shapes'

export type Choice = { type?: number; site?: number; squad?: Squad; power?: 'rally' }
type Pix = { x: number; y: number }
type Burst = FX & { start: number; life: number }
const cream = '#fffae0',
  gold = '#ffda35',
  ink = '#422021',
  blue = '#8afaff'
const paths = (team: Team) => ({
  shape: new Path2D(teams[team].shape),
  symbol: new Path2D(teams[team].symbol),
})
const marks = { ally: paths('ally'), foe: paths('foe'), pip: paths('pip') }
export class Effects {
  particles: Burst[] = []
  canvas = document.createElement('canvas')
  ctx = this.canvas.getContext('2d')!
  px = 1
  aim?: Point
  constructor(public view: View) {
    this.berry.src =
      'data:image/svg+xml,' +
      encodeURIComponent(
        icon('berry').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '),
      )
    this.canvas.id = 'effects'
    document.getElementById('world')!.after(this.canvas)
    this.resize()
  }
  resize() {
    this.purse = undefined
    this.px = Math.min(2, devicePixelRatio)
    this.canvas.width = this.view.w * this.px
    this.canvas.height = this.view.h * this.px
    this.ctx.setTransform(this.px, 0, 0, this.px, 0, 0)
    this.ctx.textAlign = 'center'
    this.ctx.lineJoin = 'round'
    this.ctx.lineCap = 'round'
  }
  add(e: FX, t: number) {
    const life =
      e.type === 'coin' || e.type === 'stolen' || e.type === 'flag' || e.type === 'bonk' || e.type === 'save'
        ? 1.05
        : e.type === 'hit'
          ? 0.21
          : e.type === 'win'
            ? 4
            : 0.61
    if (e.type === 'coin') {
      const rect = document.getElementById('money')!.getBoundingClientRect()
      this.purse = { x: rect.left - 12, y: rect.top + rect.height / 2 }
    }
    // Group simultaneous thefts into one readable count above the basket.
    if (e.type === 'stolen') {
      const loss = this.particles.find((p) => p.type === 'stolen' && t - p.start < p.life)
      if (loss) {
        loss.value += e.value
        loss.start = t
        return
      }
    }
    if (e.type === 'save' || e.type === 'bonk') {
      // Keep several last-second stops in the same scrum to a single caption.
      if (this.particles.some((p) => p.type === e.type && t - p.start < 0.8 && dist(e.spot, p.spot) < 3.6))
        return
    }
    this.particles.push({ ...e, life, start: t })
  }
  private circle(o: Pix, r: number, c: string, ry = r) {
    const ctx = this.ctx
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(o.x, o.y, r, ry, 0, 0, tau)
    ctx.fill()
  }
  private label(o: Pix, v: string, c: string, size: number) {
    const ctx = this.ctx
    ctx.font = size + 'px "Lilita One"'
    ctx.lineWidth = size * 0.225
    ctx.strokeStyle = ink
    ctx.strokeText(v, o.x, o.y)
    ctx.fillStyle = c
    ctx.fillText(v, o.x, o.y)
  }
  private star(x: number, y: number, r: number, c: string, rot = 0) {
    const ctx = this.ctx
    ctx.beginPath()
    for (let k = 0; k < 10; k++) {
      const s = r * (k % 2 ? 0.45 : 1),
        a = (k * tau) / 10 + rot
      ctx.lineTo(x + Math.sin(a) * s, y - Math.cos(a) * s)
    }
    ctx.fillStyle = c
    ctx.fill()
  }
  private ring(o: Point, r: number, c: string, t = 0, alpha = 0.12, dashed = false, y = 0.05) {
    const { scale, portrait } = this.view
    const q = this.view.project(o, y),
      ctx = this.ctx
    ctx.beginPath()
    ctx.ellipse(q.x, q.y, r * scale, r * scale * (portrait ? 0.82 : 0.71), 0, 0, tau)
    ctx.fillStyle = c
    ctx.globalAlpha = alpha
    ctx.fill()
    ctx.globalAlpha = Math.min(1, alpha * 7)
    ctx.strokeStyle = c
    ctx.lineWidth = Math.max(2, scale * 0.06)
    if (dashed) ctx.setLineDash([scale * 0.23, scale * 0.14])
    ctx.lineDashOffset = t * scale * 0.55
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }
  private bar(o: Point, y: number, w: number, f: number, color: string) {
    const { scale } = this.view
    const q = this.view.project(o, y),
      ctx = this.ctx
    const width = Math.max(18, w * scale),
      height = Math.max(4, scale * 0.143)
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.roundRect(q.x - width / 2, q.y - height, width, height, height * 0.5)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(q.x - width / 2 + 1, q.y - height + 1, (width - 2) * f, height - 2, height * 0.5)
    ctx.fill()
  }
  marker(a: Dino | Enemy) {
    const enemy = 'kind' in a
    const height = enemy
      ? raiders[a.kind].size * (isBoss(a.kind) ? 2.16 : 1.655) + this.view.raiderLift(a)
      : (a.squad.site < 0 ? 1.8 : 1.13) + this.view.dinoLift(a)
    const q = this.view.project(this.view.actorPoint(a), height)
    q.y -= this.badgeSize * (enemy && isBoss(a.kind) ? 0.72 : enemy && a.hp < a.max ? 0.6 : 0.36)
    return q
  }
  get badgeSize() {
    return Math.min(21, Math.max(13.5, this.view.scale * 0.46))
  }
  private badge(team: Team, q: Pix, size: number, title = '', shift = 0) {
    const ctx = this.ctx,
      { color, edge } = teams[team]
    const path = marks[team]
    ctx.save()
    ctx.translate(q.x, q.y)
    if (title) {
      const fs = size * 0.65
      ctx.font = fs + 'px "Lilita One"'
      const width = ctx.measureText(title).width + size * 1.66
      const x = Math.max(4 - q.x, Math.min(this.view.w - q.x - 4 - width, -width / 2 + shift))
      ctx.beginPath()
      ctx.roundRect(x, -size * 0.55, width, size * 1.1, size * 0.53)
      ctx.moveTo(-size * 0.23, size * 0.5)
      ctx.lineTo(0, size * 0.79)
      ctx.lineTo(size * 0.23, size * 0.5)
      ctx.lineWidth = size * 0.19
      ctx.strokeStyle = edge
      ctx.stroke()
      ctx.fillStyle = color
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.fillText(title, x + width * 0.5 + size * 0.405, size * 0.215)
      ctx.translate(x + size * 0.63, 0)
    }
    ctx.scale(size / 64, size / 64)
    ctx.translate(-32, -32)
    if (!title) {
      ctx.strokeStyle = edge
      ctx.lineWidth = 10
      ctx.stroke(path.shape)
      ctx.fillStyle = color
      ctx.fill(path.shape)
      ctx.lineWidth = 3.2
      ctx.strokeStyle = '#fffcdd'
      ctx.stroke(path.shape)
    }
    ctx.fillStyle = 'white'
    ctx.fill(path.symbol, 'evenodd')
    ctx.restore()
  }
  private ready(t: number, labels: boolean) {
    const v = this.view,
      ctx = this.ctx,
      sc = v.scale
    const size = Math.min(27, Math.max(17, sc * 0.643))
    for (const [i, path] of v.game.level.paths.entries()) {
      for (
        let at = 2.4 + ((t * 1.5) % 3.15);
        at < path.length - (v.game.map ? 1.8 : i ? 12 : 5);
        at += 3.15
      ) {
        if (v.game.dinos.some((d) => dist(path.at(at), d) < 1.36)) continue
        const q = v.project(path.at(at)),
          next = v.project(path.at(at + 0.3))
        ctx.save()
        ctx.translate(q.x, q.y)
        ctx.rotate(Math.atan2(next.y - q.y, next.x - q.x))
        ctx.scale(sc, sc)
        ctx.globalAlpha = 0.77
        for (const n of [-0.13, 0.13]) {
          ctx.beginPath()
          ctx.moveTo(n - 0.08, -0.201)
          ctx.lineTo(n + 0.079, 0)
          ctx.lineTo(n - 0.08, 0.201)
          ctx.lineWidth = 0.21
          ctx.strokeStyle = '#e69136'
          ctx.stroke()
          ctx.lineWidth = 0.126
          ctx.strokeStyle = '#fffbea'
          ctx.stroke()
        }
        ctx.restore()
      }
      const q = v.project(v.lookouts[i].root.position, 1.83)
      q.y -= size * 0.45 + 2 * Math.sin(t * 3 + i)
      this.badge('foe', q, size, labels ? 'Raiders' : '')
    }
    const q = v.project(v.baby.root.position, 3.12)
    q.y -= size * 0.55 + 2 * Math.sin(t * 3)
    // Later maps put pads beside the nursery. Keep those touch targets clear.
    const compact = v.portrait && v.game.map > 0
    this.badge('pip', q, size, labels && !compact ? 'Guard eggs' : '', v.portrait ? 0 : 0.58 * sc)
  }
  private herd(t: number) {
    const v = this.view,
      sc = v.scale
    for (const path of v.game.level.paths) {
      const front = (path.length * v.game.run) / RUN_TIME
      for (let i = 22; i >= 0; i--) {
        const s = front + 0.22 * i
        if (s > path.length || front < 0.01) continue
        const q = v.project(
          path.at(s, Math.sin(i * 97 + t * 7) * (0.47 + 0.046 * i)),
          0.36 + Math.sin(i * 3.4 + t * 6) * 0.38,
        )
        this.ctx.globalAlpha = (1 - i / 23) * Math.min(1, front) * 0.8
        if (i % 3 === 0) this.star(q.x, q.y, sc * 0.24, i % 2 ? gold : cream, t * 7 + i)
        else this.circle(q, sc * (0.07 + 0.024 * i), i % 3 === 1 ? '#ffcd66' : cream)
      }
      this.ctx.globalAlpha = 1
      if (front > 1 && path.length - front > 1) {
        const q = v.project(path.at(front), 2.99)
        this.badge('ally', q, this.badgeSize * 1.25)
      }
    }
  }
  private berry = new Image()
  private purse?: Pix
  lootPoint(d: Drop) {
    const bounce = Math.min(1, d.age / 0.43)
    const q = this.view.project(d.from ? lerp(d.from, d, 1 - (1 - bounce) ** 2) : d, d.from ? 0.43 : 1.35)
    const sc = this.view.scale
    q.y -= Math.sin(bounce * Math.PI) * sc * 0.68 + Math.sin(d.age * 3.2 + d.id) * 2.4 + 7
    return q
  }
  private fruit(q: Pix, r: number) {
    if (this.berry.naturalWidth) this.ctx.drawImage(this.berry, q.x - r, q.y - r, r * 2, r * 2)
    else this.circle(q, r, '#ff2451')
  }
  private drawLoot(d: Drop) {
    const ctx = this.ctx,
      q = this.lootPoint(d)
    const r =
      Math.min(20, Math.max(12, this.view.scale * 0.424)) *
      (1 + 0.164 * Math.sin(Math.min(1, d.age / 0.38) * Math.PI))
    if (d.ttl < 3) ctx.globalAlpha = 0.77 + Math.sin(d.ttl * 10) * 0.23
    this.circle({ x: q.x, y: q.y + 1 }, r + 2.14, '#793128')
    this.circle(q, r + 0.6, '#ffe443')
    this.circle(q, r - 1.84, '#ffffd5')
    this.fruit(q, r * 0.98)
    if (d.value > 4)
      this.label({ x: q.x + r * 0.69, y: q.y + r * 0.95 }, String(d.value), cream, Math.max(12, r * 0.87))
    this.star(q.x - r * 0.77, q.y - r * 0.62, r * (0.24 + 0.13 * Math.cos(d.age * 6)), cream, d.age)
    ctx.globalAlpha = 1
  }
  nestPoint(s: Squad) {
    const q = this.view.project(
      this.view.game.level.sites[s.site],
      (s.type === 8 ? 2.52 : 2.07) + (s.rank === 3 ? 0.28 : 0),
    )
    q.y -= this.view.portrait ? 8 : 5
    return q
  }
  hasClock(s: Squad, selected?: Squad) {
    const b = this.view.game
    const r = roster[s.type]
    return !!r.interval && (b.state !== 'ready' || s === selected) && (!r.count || b.count(s) < r.cap)
  }
  private clock(s: Squad) {
    const b = this.view.game,
      ctx = this.ctx,
      r = Math.max(8, Math.min(13, this.view.scale * 0.29))
    const q = this.nestPoint(s)
    const left = 1 - s.timer / b.period(s.type, s.rank)
    ctx.save()
    ctx.translate(q.x, q.y)
    ctx.scale(r, r)
    ctx.fillStyle = '#133b58'
    ctx.strokeStyle = '#fff8cd'
    ctx.lineWidth = 0.13
    ctx.beginPath()
    ctx.roundRect(-1.82, -0.95, 3.64, 1.9, 0.9)
    ctx.fill()
    ctx.stroke()
    const cx = -0.83
    this.circle({ x: cx, y: 0 }, 0.64, '#386e86')
    ctx.beginPath()
    ctx.lineWidth = 0.28
    ctx.strokeStyle = s.type === 8 ? '#ff78ab' : '#8bfff7'
    ctx.arc(cx, 0, 0.552, -Math.PI * 0.5, tau * left - Math.PI * 0.5)
    ctx.stroke()
    ctx.font = '1.27px "Lilita One"'
    ctx.fillStyle = cream
    ctx.fillText(Math.ceil(s.timer) + 's', 0.64, 0.4, 1.65)
    ctx.restore()
  }
  private upgradeArrow(s: Squad) {
    const q = this.view.project(this.view.game.level.sites[s.site], 0.43)
    const ctx = this.ctx,
      sc = this.view.scale,
      r = Math.max(7.5, sc * 0.275)
    ctx.save()
    ctx.translate(q.x + sc * 0.59, q.y + sc * 0.32)
    ctx.scale(r, r)
    ctx.beginPath()
    ctx.moveTo(0, -0.92)
    ctx.lineTo(0.92, 0.06)
    ctx.lineTo(0.45, 0.06)
    ctx.lineTo(0.45, 0.79)
    ctx.lineTo(-0.45, 0.79)
    ctx.lineTo(-0.45, 0.06)
    ctx.lineTo(-0.92, 0.06)
    ctx.closePath()
    ctx.strokeStyle = '#244521'
    ctx.lineWidth = 0.48
    ctx.stroke()
    ctx.strokeStyle = cream
    ctx.lineWidth = 0.2
    ctx.stroke()
    ctx.fillStyle = '#9bff2e'
    ctx.fill()
    ctx.restore()
  }
  private bubble(q: Pix, r: number, t: number) {
    const ctx = this.ctx
    const glaze = ctx.createRadialGradient(q.x - r * 0.22, q.y - r * 0.22, 0, q.x, q.y, r)
    glaze.addColorStop(0, '#e1ffff08')
    glaze.addColorStop(0.73, '#23cbff33')
    glaze.addColorStop(1, '#73f4ffe6')
    ctx.beginPath()
    ctx.arc(q.x, q.y, r, 0, tau)
    ctx.fillStyle = glaze
    ctx.fill()
    ctx.strokeStyle = '#cefbff'
    ctx.lineWidth = Math.max(1.1, r * 0.075)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(q.x, q.y, r * 0.77, 3.7, 4.44)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = r * 0.128
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(q.x, q.y, r * 0.88, 0.61, 1.51)
    ctx.strokeStyle = '#ffaeef'
    ctx.stroke()
    this.star(q.x + r * 0.68, q.y - r * 0.59, r * 0.22, cream, t * 2)
  }
  private hazard(t: number) {
    const v = this.view,
      s = v.game.surprise
    if (!s?.visible || s.age >= 0) return
    const color = s.kind === 'bay' ? '#2ceafd' : s.kind === 'lava' ? '#ff5a23' : '#ffe075'
    const progress = 1 + s.age / EVENT_WARNING
    this.ring(s.center, s.radius, color, t, 0.13 + progress * 0.09, true)
    if (s.kind === 'jungle') {
      const ctx = this.ctx
      for (let i = 0; i < 6; i++) {
        const f = 0.1 + i * 0.138 + ((progress * 0.18) % 0.138)
        const a = v.project(s.at(f)),
          b = v.project(s.at(f + 0.02))
        ctx.save()
        ctx.translate(a.x, a.y)
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
        ctx.scale(v.scale * 0.38, v.scale * 0.38)
        ctx.beginPath()
        ctx.moveTo(-0.49, -0.83)
        ctx.lineTo(0.49, 0)
        ctx.lineTo(-0.49, 0.83)
        ctx.strokeStyle = '#803f1d'
        ctx.lineWidth = 0.81
        ctx.stroke()
        ctx.strokeStyle = color
        ctx.lineWidth = 0.47
        ctx.stroke()
        ctx.restore()
      }
    } else this.ring(s.center, s.radius * progress, color, t, 0.095)
  }
  draw(t: number, choice: Choice) {
    const view = this.view,
      b = view.game,
      ctx = this.ctx,
      sc = view.scale
    const project = (o: Point, y = 0) => view.project(o, y)
    ctx.clearRect(0, 0, view.w, view.h)
    const intro = b.state === 'ready' && !Object.keys(choice).length && b.squads.length === 2
    if (b.state === 'ready') this.ready(t, intro)
    if (b.run) this.herd(t)
    if (choice.type !== undefined || choice.site !== undefined) {
      b.level.sites.forEach((o, i) => {
        if (b.squads.some((s) => s.site === i)) return
        const on = choice.site === i || (this.aim && dist(this.aim, o) < 1.07)
        if (choice.site === undefined || on)
          this.ring(o, 1 + Math.sin(5 * t) * 0.058, on ? gold : cream, t, on ? 0.23 : 0.12, false, 0.23)
        if (on && choice.type !== undefined) {
          const item = roster[choice.type]
          if (item.range)
            this.ring(item.count ? nearest(b.level, o).point : o, item.range, cream, t, 0.09, true)
        }
      })
    }
    if (b.state === 'fight') this.hazard(t)
    if (b.state === 'fight' && b.pulse <= 1.7)
      for (const zone of b.level.zones) {
        const c = b.map === 1 ? '#ff602c' : '#21e8ff'
        this.ring(zone, 2.15, c, t, 0.18 + 0.12 * Math.sin(t * 15), true)
        this.label(project(zone, 0.4), b.map === 1 ? 'Hot!' : 'Tide!', cream, Math.max(14, sc * 0.47))
      }
    const s = choice.squad
    if (s) {
      const loc = roster[s.type].count ? s.post : b.level.sites[s.site]
      if (s.type !== 8) this.ring(loc, b.range(s), blue, t, 0.115, true)
      if (s.site >= 0) this.ring(b.level.sites[s.site], 1.02, gold, t, 0.14)
      for (const d of b.dinos) if (d.squad === s && !d.down) this.ring(d, 0.728, cream, t, 0.184)
    }
    if (b.order) this.ring(b.order, 1.72 + 0.13 * Math.sin(t * 6), blue, t, 0.11, true)
    if (choice.power && this.aim) {
      const { point, distance } = nearest(b.level, this.aim)
      if (distance < 3.6) this.ring(point, 1.9, blue, t, 0.24, true)
    }
    if (b.hit) {
      const vignette = ctx.createRadialGradient(
        view.w * 0.5,
        view.h * 0.5,
        0,
        view.w * 0.5,
        view.h * 0.5,
        Math.max(view.w, view.h) * 0.54,
      )
      vignette.addColorStop(0.5, '#ff703200')
      vignette.addColorStop(1, '#ff3344')
      ctx.globalAlpha = b.hit * 0.92
      ctx.fillStyle = vignette
      ctx.fillRect(0, 0, view.w, view.h)
      ctx.globalAlpha = 1
    }
    const red: Pix[] = [],
      shields: Pix[] = []
    // Packed allies share a shield so their faces stay visible in a crowd.
    const distinct = (q: Pix, group: Pix[], spacing: number) => {
      if (group.some((p) => Math.hypot(q.x - p.x, q.y - p.y) < this.badgeSize * spacing)) return false
      group.push(q)
      return true
    }
    const lead = b.leader
    for (const e of b.enemies) {
      if (e.hp <= 0) continue
      const lift = view.raiderLift(e)
      const h = raiders[e.kind].size * (isBoss(e.kind) ? 2.16 : 1.68) + lift
      const mark = this.marker(e)
      if (e === lead && e.left <= NEAR_EGGS && !b.done) {
        const danger = e.left <= LAST_BEND
        const pulse = 0.5 + Math.sin(t * 11) * 0.5
        this.ring(
          view.actorPoint(e),
          Math.max(e.radius, 0.73) + 0.15 + pulse * 0.13,
          danger ? '#fe2042' : '#ffae20',
          t,
          0.13 + pulse * 0.06,
          true,
          lift + 0.16,
        )
        this.circle(mark, this.badgeSize * (0.71 + 0.14 * pulse), danger ? '#ffeb67' : '#ffeb6799')
      }
      if (e.slow) this.ring(e, 0.54, '#8448c7', t, 0.24)
      if (e.hp < e.max || isBoss(e.kind))
        this.bar(view.actorPoint(e), h - 0.32, raiders[e.kind].size * 1.235, e.hp / e.max, '#ff5251')
      if (isBoss(e.kind) && e.skill <= BOSS_WARNING) {
        const center = e.leap ? b.level.paths[e.lane].at(e.leap.to, e.offset) : e
        const reach = bosses[e.kind].reach
        const color = e.kind === 'splash' ? '#3eeeff' : e.kind === 'magma' ? '#ff7d19' : '#f53146'
        this.ring(center, reach, color, t, 0.12 + 0.035 * Math.sin(t * 13), true)
        this.ring(center, reach * (1 - e.skill / BOSS_WARNING), color, t, 0.12)
      }
      if (!b.done && (distinct(mark, red, 1.52) || e === lead || isBoss(e.kind)))
        this.badge('foe', mark, this.badgeSize * (isBoss(e.kind) ? 1.27 : 1))
      if (e.charge > DASH) {
        const path = b.level.paths[e.lane]
        const progress = 1 - (e.charge - DASH) / WINDUP
        // Three chalk chevrons show the runner's line before it takes off.
        for (let i = 0; i < 3; i++) {
          const s = e.s + i * 1.04 + 1.33
          const tip = project(path.at(s + 0.38, e.offset))
          const a = project(path.at(s, e.offset - 0.36))
          const c = project(path.at(s, e.offset + 0.36))
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(tip.x, tip.y)
          ctx.lineTo(c.x, c.y)
          ctx.strokeStyle = '#9b2331'
          ctx.lineWidth = Math.max(6, sc * 0.23)
          ctx.stroke()
          ctx.lineWidth *= 0.52
          ctx.strokeStyle = i / 3 <= progress ? '#ffeb5c' : cream
          ctx.stroke()
        }
      } else if (e.charge > 0 && e.moving) {
        const q = project(e, 0.127)
        for (let i = 0; i < 3; i++)
          this.circle(
            { x: q.x + sc * 0.484 * Math.sin(t * 11 + i), y: q.y + sc * 0.15 * Math.cos(t * 11 + i) },
            sc * (0.054 + i * 0.044),
            '#fff5d98c',
          )
      }
      if (e === b.focus && b.rallied) {
        const q = { x: mark.x + this.badgeSize, y: mark.y }
        this.star(q.x, q.y, sc * 0.23, gold, t)
      }
    }
    for (const d of b.dinos) {
      if (d.down) continue
      const h = (d.squad.site < 0 ? 1.88 : 1.41) + view.dinoLift(d)
      const mark = this.marker(d)
      const show = intro && d === b.dinos[1]
      if (show) mark.y -= this.badgeSize * 0.38
      const covered = red.some((p) => Math.hypot(mark.x - p.x, mark.y - p.y) < this.badgeSize * 0.96)
      if (!b.done && !covered && distinct(mark, shields, d.squad.site < 0 ? 1 : 2.85))
        this.badge(
          'ally',
          mark,
          show ? Math.min(27, Math.max(17, sc * 0.643)) : this.badgeSize * (d.squad.site < 0 ? 1 : 0.75),
          show ? 'Your team' : '',
          view.portrait ? 0 : sc * 0.87,
        )
      if (d.squad === s && d.hp < d.max) this.bar(d, h - 0.32, 0.91, d.hp / d.max, '#31eeff')
      if (d.bubble) {
        this.bubble(
          project(view.actorPoint(d), view.dinoLift(d) + 0.62),
          sc * (0.88 + 0.045 * Math.sin(t * 14 + d.id)),
          t,
        )
      } else if (d.stun) {
        const q = project(d, h)
        for (let i = 0; i < 3; i++)
          this.star(
            q.x + sc * Math.cos(5 * t + i * 2.1) * 0.5,
            q.y + sc * Math.sin(5 * t + i * 2.1) * 0.19,
            sc * 0.124,
            gold,
          )
      }
    }
    for (const shot of b.shots) {
      const f = 1 - shot.time / shot.life
      for (let i = 4; i >= 0; i--) {
        const n = Math.max(0, f - i * 0.048)
        const q = project(
          lerp(shot.origin, shot.to, n),
          1.55 + (shot.to.kind === 'glider' ? 0.51 : -0.73) * n + Math.sin(Math.PI * n) * 0.86,
        )
        this.circle(q, sc * (0.194 - i * 0.032), i ? cream : ink)
        if (!i) this.circle(q, sc * 0.139, '#caff41')
      }
    }
    if (!b.done) {
      const planning = b.state !== 'ready' && !Object.keys(choice).length
      for (const nest of b.squads) {
        if (nest.site < 0) continue
        if (this.hasClock(nest, s)) this.clock(nest)
        if (planning && nest.rank < b.maxRank && b.berries >= rankPrice(nest)) this.upgradeArrow(nest)
      }
    }
    this.particles = this.particles.filter((f) => t - f.start < f.life)
    for (const e of this.particles) this.burst(e, t, sc)
    for (const d of b.drops) this.drawLoot(d)
    // Draw the ambush warning last so badges and attacks cannot cover it.
    if (b.state === 'fight') {
      // Signal the first emergence of each pack, including a change of lane.
      for (const digger of b.current.spawns) {
        if (!digger.tunnel || digger.t <= b.clock || digger.t - b.clock >= 3.6) continue
        const path = b.level.paths[digger.lane],
          hole = path.at(path.length - BURROW_DISTANCE)
        this.ring(hole, 1.02 + Math.sin(t * 10) * 0.16, '#ed1639', t, 0.29, true)
        const q = project(hole, 1.69)
        q.y -= 4 + 3 * Math.sin(t * 10)
        this.badge('foe', q, Math.max(17, this.badgeSize), 'Diggers!')
      }
    }
  }
  private burst(e: Burst, t: number, sc: number) {
    const f = Math.max(0, (t - e.start) / e.life),
      q = this.view.project(e.spot, 0.64),
      ctx = this.ctx
    const size = Math.max(15, sc * 0.51)
    ctx.globalAlpha = Math.min(1, (1 - f) * 3)
    if (e.type === 'pals') {
      // One shared sparkle, above the noses as the pair bounce together.
      const spot = this.view.project(e.spot, 1.66 + e.value + 0.8 * f)
      const r = sc * 0.32 * Math.sin(Math.PI * f)
      this.star(spot.x, spot.y, r * 1.35, ink, 0.46)
      this.star(spot.x, spot.y, r, gold, 0.46)
    }
    if (
      e.type === 'sneeze' ||
      e.type === 'slam' ||
      e.type === 'impact' ||
      e.type === 'bubbles' ||
      e.type === 'popBubble'
    ) {
      const wind = e.type === 'sneeze',
        pop = e.type === 'popBubble',
        water = e.type === 'bubbles' || pop
      const color = wind ? '#9afa69' : water ? '#78f6ff' : '#ff922d'
      const radius = pop ? 0.86 : e.value
      const count = pop ? 7 : water ? 9 : 13
      this.ring(e.spot, radius * Math.sqrt(f), color, t, 0.22 * (1 - f), false, pop ? 1.27 : 0.11)
      for (let j = 0; j < count; j++) {
        const a = (j * tau) / count + e.start
        const r = radius * (0.2 + 0.8 * Math.sqrt(f)) * (j % 3 ? 1 : 0.68)
        const spot = this.view.project(
          { x: e.spot.x + r * Math.sin(a), z: e.spot.z + r * Math.cos(a) },
          (pop ? 1.14 : 0.35) + Math.sin(f * Math.PI) * (j % 2 ? 1.11 : 0.57),
        )
        const size = sc * (0.24 - 0.16 * f)
        if (water && !pop) this.bubble(spot, size, t)
        else if (wind && j % 3) {
          ctx.save()
          ctx.translate(spot.x, spot.y)
          ctx.rotate(8 * f + j * 2)
          this.circle({ x: 0, y: 0 }, size * 1.38, j % 2 ? '#73d82f' : '#e0ff83', size * 0.55)
          ctx.restore()
        } else this.circle(spot, size * (pop ? 0.6 : 1), j % 2 ? color : cream)
      }
      if (wind || e.type === 'slam') {
        const spot = this.view.project(e.spot, 5.41 + 0.83 * Math.sqrt(f))
        this.label(spot, wind ? 'ACHOO!' : 'WHUMP!', wind ? '#dcff61' : '#ffdb68', size * 1.23)
      }
    }
    if (e.type === 'bonk' || e.type === 'save') {
      const bonk = e.type === 'bonk'
      const top = { x: q.x, y: q.y - sc * (1.65 + 1.1 * Math.sqrt(f)) }
      this.label(
        top,
        bonk ? 'BONK!' : 'Close save!',
        bonk ? gold : '#8effff',
        size * (1.18 + 0.21 * Math.sin(Math.PI * f)),
      )
    }
    if (e.type === 'hatch' && e.value > 0 && this.view.game.wave === 0) {
      const spot = this.view.project(e.spot, 1.91)
      this.label(
        { x: spot.x + sc * 0.56, y: spot.y - sc * (0.39 + 0.95 * Math.sqrt(f)) },
        '+' + e.value,
        '#81faff',
        size * 1.08,
      )
    }
    if (e.type === 'rescue') {
      this.ring(e.spot, 1.6 * Math.sqrt(f), blue, t, 0.39 * (1 - f))
      this.label({ x: q.x, y: q.y - sc * (1.45 + Math.sqrt(f)) }, 'Saved!', blue, size + 4)
    }
    if (e.type === 'coin' && this.purse && f < 0.62) {
      const k = Math.min(1, f / 0.62),
        u = k * k
      this.fruit(
        {
          x: q.x + (this.purse.x - q.x) * u,
          y: q.y + (this.purse.y - q.y) * u - Math.sin(k * Math.PI) * sc * 2.8,
        },
        Math.max(12, sc * 0.4) * (1 - u * 0.55),
      )
    }
    if (e.type === 'pet') {
      const baby = this.view.project(e.spot, 2.36 + f)
      for (const s of [-1, 0, 1]) {
        ctx.save()
        ctx.translate(baby.x + s * (0.27 + f * 0.5) * sc, baby.y - (1 - Math.abs(s)) * 0.43 * sc)
        const r = sc * (0.16 + 0.08 * Math.sin(f * Math.PI))
        ctx.scale(r, r)
        ctx.beginPath()
        ctx.moveTo(0, 1)
        ctx.bezierCurveTo(-2.16, -0.41, -0.64, -1.66, 0, -0.71)
        ctx.bezierCurveTo(0.64, -1.66, 2.16, -0.41, 0, 1)
        ctx.strokeStyle = '#852446'
        ctx.lineWidth = 0.28
        ctx.stroke()
        ctx.fillStyle = '#ff638b'
        ctx.fill()
        ctx.restore()
      }
    }
    if (e.type === 'stolen') {
      for (let j = 0; j < 9; j++) {
        const a = (j * tau) / 9
        this.circle(
          {
            x: q.x + Math.cos(a) * sc * (0.56 + f),
            y: q.y + Math.sin(a) * sc * 0.66 - sc * Math.sin(Math.PI * f),
          },
          (0.114 - 0.06 * f) * sc,
          j % 3 ? cream : '#11dbc8',
        )
      }
      q.y -= sc * (2.29 + 0.93 * Math.sqrt(f))
      this.badge('foe', q, size * 1.24, '−' + e.value + (e.value === 1 ? ' egg' : ' eggs'))
    }
    if (e.type === 'coin') {
      q.y -= sc * (0.76 + 1.52 * Math.sqrt(f))
      this.label(q, '+' + e.value, gold, size + 5 * Math.sin(Math.PI * f))
    }
    if (
      ['coin', 'dust', 'hatch', 'pop', 'knock', 'hit', 'bonk', 'save', 'rescue', 'gift', 'dig'].includes(
        e.type,
      )
    ) {
      const hit = e.type === 'hit'
      if (hit) ctx.globalAlpha *= 0.63
      const r = hit ? 0.51 : 1.24
      for (let i = 0; i < (hit ? 2 : e.type === 'hatch' ? 5 : 12); i++) {
        const a = e.start * 8 + i * 2.4
        const x = q.x + Math.cos(a) * sc * r * Math.sqrt(f),
          y = q.y + sc * (0.18 + Math.sin(a) * r * f * 0.63 - Math.sin(f * Math.PI) * (i % 2 ? 0.69 : 0.22))
        if (i % 2) this.star(x, y, sc * (1 - f) * 0.247, i % 3 ? gold : cream, f * 4 + i)
        else this.circle({ x, y }, sc * 0.199 * (1 - f), i % 4 ? cream : '#ffe0a2')
      }
    }
    if (e.type === 'heal' || e.type === 'vent' || e.type === 'tide') {
      const healing = e.type === 'heal',
        lava = e.type === 'vent'
      const c = healing ? (e.value ? '#ff72ab' : '#80ff68') : lava ? '#ff7d19' : '#7deaff'
      const r = healing ? (e.value ? 2.85 : 3.6) : 2.15
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12 + f * 2
        const x = q.x + sc * Math.sin(a) * r * f,
          y = q.y + sc * (Math.cos(a) * r * 0.64 * f - Math.sin(Math.PI * f) * (lava ? 1.55 : 0.75))
        if (healing) this.label({ x, y }, '+', c, size)
        else this.circle({ x, y }, sc * 0.178, j % 2 ? c : lava ? gold : cream)
      }
      this.ring(e.spot, r * Math.sqrt(f), c, t, 0.44 * (1 - f))
    }
    if (e.type === 'win') {
      for (let i = 0; i < 124; i++) {
        const { w, h } = this.view
        ctx.save()
        ctx.translate(
          (((i * 7919) % 1009) / 1009) * w + Math.sin(f * 8 + i) * 74,
          h * (((f * 2.2 + i * 0.339) % 1.57) - 0.29),
        )
        ctx.rotate(i + f * 7)
        ctx.fillStyle = [gold, '#ff5079', '#97ec35', blue, cream][i % 5]
        ctx.fillRect(-5, -7, 10, 14 * Math.sin(f * 16 + i))
        ctx.restore()
      }
    }
    if (['knock', 'rally', 'flag', 'pop'].includes(e.type)) {
      const rad = e.type === 'knock' ? (e.value ? 4.35 : 2) : e.type === 'flag' || e.type === 'pop' ? 1 : 3.3
      this.ring(
        e.spot,
        rad * Math.sqrt(f),
        e.type === 'rally' || e.type === 'flag' ? blue : gold,
        0,
        0.4 * (1 - f),
      )
    }
    ctx.globalAlpha = 1
  }
}
