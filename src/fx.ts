import { teams, type Team } from './art'
import {
  LAST_BEND,
  BURROW_DISTANCE,
  ROAR_WARNING,
  RUN_TIME,
  type Dino,
  type Enemy,
  type FX,
  type Squad,
} from './battle'
import { dist, lerp, nearest, raiders, roster, type Point } from './levels'
import { type View } from './view'
import { tau } from './shapes'

export type Choice = { type?: number; site?: number; squad?: Squad; power?: 'meteor' | 'rally' }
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
    this.canvas.id = 'effects'
    document.getElementById('world')!.after(this.canvas)
    this.resize()
  }
  resize() {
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
      e.type === 'coin' || e.type === 'heart' || e.type === 'flag' || e.type === 'save'
        ? 1.05
        : e.type === 'hit'
          ? 0.21
          : e.type === 'win'
            ? 4
            : 0.61
    // Keep the impact ring but leave room for the more important message.
    const special =
      e.type === 'bop' &&
      this.particles.some(
        (p) => (p.type === 'save' || p.type === 'silence') && dist(p.spot, e.spot) < 1.8 && t - p.start < 0.6,
      )
    this.particles.push({ ...e, value: special ? 0 : e.value, life, start: t })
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
      ? raiders[a.kind].size * 1.89 +
        (a.kind === 'glider' ? 1.15 : 0) +
        (a.jump ? Math.sin((Math.PI * a.jump) / 0.48) * 1.54 : 0)
      : (a.squad.site < 0 ? 2.11 : 1.62) + (a.squad.type === 3 ? 1.19 : 0)
    const q = this.view.project(a, height)
    q.y -= this.badgeSize * 0.36
    return q
  }
  get badgeSize() {
    return Math.min(24, Math.max(15, this.view.scale * 0.53))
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
      for (let at = 2.4 + ((t * 1.5) % 3.15); at < path.length - (i ? 12 : 5); at += 3.15) {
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
    this.badge('pip', q, size, labels ? 'Protect Pip!' : '', v.portrait ? 0 : 0.58 * sc)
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
          this.ring(item.count ? nearest(b.level, o).point : o, item.range, cream, t, 0.09, true)
        }
      })
    }
    if (b.state === 'fight' && b.pulse <= 1.7)
      for (const zone of b.level.zones) {
        const c = b.map === 1 ? '#ff602c' : '#21e8ff'
        this.ring(zone, 2.15, c, t, 0.18 + 0.12 * Math.sin(t * 15), true)
        this.label(project(zone, 0.4), b.map === 1 ? 'Hot!' : 'Tide!', cream, Math.max(14, sc * 0.47))
      }
    const s = choice.squad
    if (s) {
      const loc = roster[s.type].count ? s.post : b.level.sites[s.site]
      this.ring(loc, b.range(s), blue, t, 0.115, true)
      if (s.site >= 0) this.ring(b.level.sites[s.site], 1.02, gold, t, 0.14)
      for (const d of b.dinos) if (d.squad === s && !d.down) this.ring(d, 0.728, cream, t, 0.184)
    }
    if (b.order) this.ring(b.order, 1.72 + 0.13 * Math.sin(t * 6), blue, t, 0.11, true)
    if (choice.power && this.aim) {
      const { point, distance } = nearest(b.level, this.aim)
      if (distance < 3.6)
        this.ring(
          point,
          choice.power === 'meteor' ? 3.3 : 1.9,
          choice.power === 'meteor' ? '#ff652c' : blue,
          t,
          0.24,
          true,
        )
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
    if (b.impact) {
      this.ring(b.impact, 3.3, '#ff9c19', t, 0.21)
      const o = project(b.impact),
        a = b.countdown / 0.62
      for (let j = 7; j >= 0; j--) {
        const k = a + 0.026 * j
        this.circle(
          { x: o.x + sc * k * 4, y: o.y - sc * (k * 8 + 0.25) },
          sc * (0.691 - j * 0.074),
          j > 3 ? '#ff822f' : gold,
        )
      }
      this.circle({ x: o.x + sc * a * 4, y: o.y - sc * (a * 8 + 0.25) }, sc * 0.5, '#af4541')
    }
    const red: Pix[] = [],
      shields: Pix[] = []
    // Avoid drawing two almost identical symbols in exactly the same spot.
    const distinct = (q: Pix, group: Pix[]) => {
      if (group.some((p) => Math.hypot(q.x - p.x, q.y - p.y) < this.badgeSize * 0.79)) return false
      group.push(q)
      return true
    }
    for (const e of b.enemies) {
      if (e.hp <= 0) continue
      const h =
        raiders[e.kind].size * 1.94 +
        (e.kind === 'glider' ? 1.12 : 0) +
        (e.jump ? Math.sin((tau * 0.5 * e.jump) / 0.48) * 1.54 : 0)
      const mark = this.marker(e)
      if (e.left <= LAST_BEND && !b.done) {
        const pulse = 0.5 + Math.sin(t * 11) * 0.5
        this.ring(e, 0.89 + pulse * 0.2, '#fe2042', t, 0.126 + pulse * 0.13, true)
        this.circle(mark, this.badgeSize * (0.73 + 0.22 * pulse), '#fff38bc4')
      }
      if (e.frozen) {
        const q = project(e, e.kind === 'glider' ? 1.82 : 0.69)
        this.circle(q, sc * raiders[e.kind].size, '#74eeff80')
        this.ring(e, raiders[e.kind].size * 0.84, '#92fdff', t, 0.17)
      }
      if (e.slow) this.ring(e, 0.54, '#8448c7', t, 0.24)
      if (e.hp < e.max || e.kind === 'boss')
        this.bar(e, h - 0.32, raiders[e.kind].size * 1.235, e.hp / e.max, '#ff5251')
      if (e.kind === 'boss') {
        if (e.roar <= ROAR_WARNING) {
          this.ring(e, 3.3, '#ff2244', t, 0.15 + 0.055 * Math.sin(t * 16), true)
          this.ring(e, 3.3 * (1 - e.roar / ROAR_WARNING), '#ff8665', t, 0.17)
        }
      }
      if (!b.done && (distinct(mark, red) || e.kind === 'boss'))
        this.badge('foe', mark, this.badgeSize * (e.kind === 'boss' ? 1.27 : 1))
      if (e.kind === 'bull' && e.hp < e.max * 0.5 && e.moving) {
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
      const h = (d.squad.site < 0 ? 2.13 : 1.65) + (d.squad.type === 3 ? 1.19 : 0)
      const mark = this.marker(d)
      const show = intro && d === b.dinos[1]
      if (show) mark.y -= this.badgeSize * 0.38
      if (!b.done && distinct(mark, shields))
        this.badge(
          'ally',
          mark,
          show ? Math.min(27, Math.max(17, sc * 0.643)) : this.badgeSize,
          show ? 'Your team' : '',
          view.portrait ? 0 : sc * 0.87,
        )
      if (d.hp < d.max * 0.59 || (d.squad === s && d.hp < d.max))
        this.bar(d, h - 0.32, 0.91, d.hp / d.max, '#31eeff')
      if (d.squad === b.boost) {
        const q = { x: mark.x + this.badgeSize, y: mark.y }
        this.star(q.x, q.y, sc * 0.197, gold, t * 2)
        if (d.squad.type === 0) {
          ctx.globalAlpha = 0.19 + 0.055 * Math.sin(t * 6)
          this.circle(project(d, 0.79), sc * 1.06, blue)
          ctx.globalAlpha = 1
        }
      }
      if (d.stun) {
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
    for (const shot of b.bops) {
      const f = 1 - shot.time / shot.life
      const r = Math.max(8, sc * 0.304)
      for (let i = 11; i >= 0; i--) {
        const u = Math.max(0, f - i * 0.028)
        const q = project(
          lerp(shot.origin, shot.to, u),
          1.92 - (shot.to.kind === 'glider' ? 0 : 1.25) * u + Math.sin(Math.PI * u) * 2.75,
        )
        this.circle(q, r * (1 - i / 12), i ? (i > 6 ? '#fff5bc' : i > 2 ? '#3cf7ff' : '#079fff') : '#103b82')
        if (!i) {
          this.circle(q, r * 0.86, '#24dfff')
          this.circle({ x: q.x - 0.23 * r, y: q.y - 0.27 * r }, r * 0.39, '#fff')
        }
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
    this.particles = this.particles.filter((f) => t - f.start < f.life)
    for (const e of this.particles) this.burst(e, t, sc)
    // Draw the ambush warning last so badges and attacks cannot cover it.
    if (b.state === 'fight') {
      const digger = b.current.spawns.find((spawn) => spawn.kind === 'digger')
      if (digger && digger.t > b.clock && digger.t - b.clock < 3.6) {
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
    if (e.type === 'save') {
      this.label({ x: q.x, y: q.y - sc * (2.31 + Math.sqrt(f)) }, 'Clutch save!', gold, size + 5)
    }
    if (e.type === 'silence') {
      this.label({ x: q.x, y: q.y - sc * (1.95 + Math.sqrt(f)) }, 'Roar stopped!', gold, size + 2)
    }
    if (e.type === 'bop' || e.type === 'rescue') {
      const rad = this.view.game.perks.has('splash') ? 2.5 : 1.55
      this.ring(e.spot, rad * Math.sqrt(f), blue, t, 0.39 * (1 - f))
      if (e.type === 'bop' && e.value === 1 && this.view.game.bopHits <= 2) {
        this.label({ x: q.x, y: q.y - sc * (1.8 + Math.sqrt(f)) }, 'Bop!', blue, size + 5)
      }
      if (e.value > 1 || e.type === 'rescue') {
        this.label(
          { x: q.x, y: q.y - sc * (1.45 + Math.sqrt(f) * 1.16) },
          e.value > 1 ? 'Bop ×' + e.value + '!' : 'Saved!',
          blue,
          (size + 4) * (1 + Math.sin(Math.PI * f) * 0.15),
        )
      }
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
    if (e.type === 'heart' || e.type === 'coin') {
      q.y -= sc * (0.76 + 1.52 * Math.sqrt(f))
      this.label(
        q,
        e.type === 'coin' ? '+' + e.value : '−' + e.value,
        e.type === 'coin' ? gold : '#ff6871',
        size + 5 * Math.sin(Math.PI * f),
      )
    }
    if (
      [
        'coin',
        'dust',
        'hatch',
        'pop',
        'meteor',
        'knock',
        'hit',
        'heart',
        'bop',
        'rescue',
        'gift',
        'dig',
      ].includes(e.type)
    ) {
      const hit = e.type === 'hit'
      if (hit) ctx.globalAlpha *= 0.77
      const r = hit ? 0.682 : e.type === 'meteor' ? 3.6 : 1.24
      for (let i = 0; i < (hit ? 4 : 12); i++) {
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
    if (['roar', 'meteor', 'knock', 'rally', 'flag', 'pop', 'surge'].includes(e.type)) {
      const rad = e.type === 'knock' ? (e.value ? 4.35 : 2) : e.type === 'flag' || e.type === 'pop' ? 1 : 3.3
      this.ring(
        e.spot,
        rad * Math.sqrt(f),
        e.type === 'rally' || e.type === 'flag' ? blue : e.type === 'roar' ? '#ff5168' : gold,
        0,
        0.4 * (1 - f),
      )
    }
    ctx.globalAlpha = 1
  }
}
