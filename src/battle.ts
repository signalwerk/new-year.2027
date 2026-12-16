import { levels, roster, raiders, dist, lerp, nearest, type Point, type Kind, type Level } from './levels.ts'

export type State = 'ready' | 'fight' | 'break' | 'won' | 'lost'
export type Effect =
  | 'launch'
  | 'bop'
  | 'charged'
  | 'stampede'
  | 'gift'
  | 'rescue'
  | 'dig'
  | 'silence'
  | 'save'
  | 'pet'
  | 'pop'
  | 'hit'
  | 'surge'
  | 'knock'
  | 'seed'
  | 'coin'
  | 'heart'
  | 'rally'
  | 'meteor'
  | 'roar'
  | 'wave'
  | 'win'
  | 'lose'
  | 'flag'
  | 'hatch'
  | 'dust'
  | 'heal'
  | 'tide'
  | 'vent'
export type FX = { type: Effect; spot: Point; value: number }
export type Actor = Point & {
  id: number
  hp: number
  max: number
  facing: number
  walk: number
  moving: boolean
  hit: number
  swing: number
  timer: number
  down: number
}
export type Enemy = Actor & {
  kind: Kind
  lane: number
  s: number
  offset: number
  left: number
  slow: number
  stun: number
  push: number
  jump: number
  roar: number
  balance: number
  held: number
  trapped: boolean
  frozen: number
  stamped: boolean
}
export type Squad = {
  type: number
  site: number
  post: Point
  rank: number
  spent: number
  timer: number
  facing: number
  swing: number
  focus?: Enemy
}
export type Dino = Actor & { squad: Squad; slot: number; born: number; stun: number; target?: Enemy }
export type Shot = { to: Enemy; origin: Point; damage: number; time: number; life: number }
export const gifts = {
  ice: { name: 'Frost pop', tip: 'Freeze groups for 2 seconds. The king resists ice.' },
  herd: { name: 'Herd call', tip: 'Charge Stampede in just 6 hits instead of 10.' },
  spark: { name: 'Super stars', tip: 'Use squad specials twice as often.' },
  splash: { name: 'Mega bop', tip: 'Pip’s shots hit a wider area and deal double damage.' },
  rush: { name: 'Dino disco', tip: 'Every dino attacks 30% faster.' },
  rescue: { name: 'Egg shield', tip: 'Stop the next 3 raiders that sneak past, even the king!' },
}
export type Gift = keyof typeof gifts
export const offers: Partial<Record<number, Gift[]>> = {
  1: ['ice', 'herd', 'spark'],
  4: ['splash', 'rush', 'rescue'],
}
export const BOP_REFILL = 2.4,
  RUN_TIME = 2.65
export const LAST_BEND = 2.28
export const BURROW_DISTANCE = 10.5
export const ROAR_WARNING = 2.5
// Combat movement and wind-ups are slightly faster than the original
// animations. Player-facing timers and ability cooldowns use real seconds.
const TEMPO = 1.22
export const RALLY = 16,
  METEOR = 28,
  MAX_LIFE = 20
export const rankPrice = (s: Squad) => Math.ceil((roster[s.type].price * (s.rank === 1 ? 0.9 : 1.2)) / 5) * 5
export const refund = (s: Squad, full: boolean) => (full ? s.spent : Math.floor(s.spent * 0.65))
const decay = (v: number, dt: number) => Math.max(0, v - dt)
const armored = (e: Enemy) => e.kind === 'bull' || e.kind === 'digger'
const at = (o: Point) => ({ x: o.x, z: o.z })
function turn(a: Actor | Squad, from: Point, to: Point, dt: number) {
  const delta = Math.atan2(to.x - from.x, to.z - from.z) - a.facing
  a.facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 12)
}
export class Battle {
  level: Level
  state: State = 'ready'
  wave = 0
  berries = 150
  life = MAX_LIFE
  score = 0
  kills = 0
  time = 0
  clock = 0
  wait = 0
  sent = 0
  rally = 0
  meteor = 0
  rallied = 0
  skillCooldown = 0
  boost?: Squad
  boostTime = 0
  order?: Point
  focus?: Enemy
  pulse = 6
  song = 4
  impact?: Point
  countdown = 0
  hit = 0
  maxRank = 2
  squads: Squad[] = []
  dinos: Dino[] = []
  enemies: Enemy[] = []
  shots: Shot[] = []
  bops: Shot[] = []
  ammo = 3
  charge = 0
  run = 0
  launched = 0
  bopHits = 0
  stampedes = 0
  saves = 0
  perks = new Set<Gift>()
  shields = 0
  effects: FX[] = []
  private id = 1
  constructor(
    public map = 0,
    stars = 0,
  ) {
    this.level = levels[map]
    if (stars >= 2) this.maxRank = 3
    if (stars >= 4) this.berries += 20
    this.level.guards.forEach((o, i) => {
      const s: Squad = {
        site: -1 - i,
        type: i === 1 && map ? map + 5 : i,
        post: { ...o },
        rank: 1,
        spent: 0,
        timer: 0,
        facing: 0,
        swing: 0,
      }
      this.squads.push(s)
      this.spawn(s, 0, o)
      this.dinos.at(-1)!.born = 0
    })
  }
  get seconds() {
    return this.time / TEMPO
  }
  get done() {
    return this.state === 'won' || this.state === 'lost'
  }
  get current() {
    return this.level.waves[this.wave]
  }
  get stars() {
    return this.state === 'won' ? 1 + Number(this.life >= 10) + Number(this.life === MAX_LIFE) : 0
  }
  get chargeGoal() {
    return this.perks.has('herd') ? 6 : 10
  }
  get giftOptions() {
    const options = offers[this.wave]
    return this.state === 'break' && options && !options.some((g) => this.perks.has(g)) ? options : []
  }
  choose(g: Gift) {
    if (!this.giftOptions.includes(g)) return false
    this.perks.add(g)
    if (g === 'rescue') this.shields = 3
    if (g === 'spark') this.skillCooldown *= 0.5
    this.charge = Math.min(this.chargeGoal, this.charge)
    this.fx('gift', this.level.paths[0].pts.at(-1)!)
    return true
  }
  bop(to: Enemy) {
    if (this.state !== 'fight' || to.hp <= 0 || !this.enemies.includes(to) || this.ammo < 1) return false
    this.ammo--
    this.launched = 0.34
    const home = this.level.paths[0].pts.at(-1)!
    const origin = { x: home.x + 1.2, z: home.z }
    const life = 0.12 + dist(origin, to) * 0.011
    this.bops.push({ origin, to, life, time: life, damage: this.perks.has('splash') ? 34 : 17 })
    this.fx('launch', origin)
    return true
  }
  stampede() {
    if (
      this.state !== 'fight' ||
      this.run ||
      this.charge < this.chargeGoal ||
      !this.enemies.some((e) => e.hp > 0)
    )
      return false
    this.run = RUN_TIME
    this.stampedes++
    this.charge = 0
    for (const e of this.enemies) e.stamped = false
    this.fx('stampede', this.level.paths[0].pts.at(-1)!)
    return true
  }
  // The herd runs from the eggs back to each cave. Test swept distances
  // along each path so a bend or a knockback cannot count as a second hit.
  private pip(dt: number) {
    this.ammo = Math.min(3, this.ammo + dt / BOP_REFILL)
    if (Math.abs(this.ammo - Math.round(this.ammo)) < 1e-8) this.ammo = Math.round(this.ammo)
    this.launched = decay(this.launched, dt)
    if (this.run) {
      this.run = decay(this.run, dt)
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.stamped) continue
        const ahead = e.s - (this.level.paths[e.lane].length * this.run) / RUN_TIME
        if (ahead < -0.62 || ahead > 1.5) continue
        e.stamped = true
        this.hurt(e, armored(e) ? 18 : 31, 2.24)
      }
    }
    if (!this.bops.length) return
    for (const shot of this.bops) {
      shot.time -= dt
      if (shot.time > 0) continue
      const radius = this.perks.has('splash') ? 2.5 : 1.55
      let hits = 0
      for (const e of this.enemies) {
        if (e.hp <= 0 || dist(shot.to, e) > radius) continue
        ++hits
        this.hurt(
          e,
          shot.damage * (e === shot.to ? 1 : 0.4) * (armored(e) ? 0.54 : 1),
          e === shot.to ? 0.55 : 0,
        )
        if (e === shot.to && e.hp <= 0 && e.left <= LAST_BEND) {
          this.ammo = Math.min(3, this.ammo + 1)
          this.score += 50
          this.saves++
          this.fx('save', e)
        }
        if (e.kind === 'boss' && e === shot.to && e.roar <= ROAR_WARNING && e.hp > 0) {
          e.roar = 7
          e.stun = 1.45
          this.fx('silence', e)
          this.score += 75
        }
        if (this.perks.has('ice') && e.kind !== 'boss') e.frozen = 2
      }
      this.fx('bop', shot.to, hits)
      this.bopHits += hits
      this.score += hits * hits * 5
      if (this.charge < this.chargeGoal) {
        this.charge = Math.min(this.chargeGoal, this.charge + hits)
        if (this.charge === this.chargeGoal) this.fx('charged', shot.origin)
      }
    }
    this.bops = this.bops.filter((shot) => shot.time > 0)
  }
  fx(type: Effect, spot: Point, value = 0) {
    this.effects.push({ type, spot: at(spot), value })
  }
  private actor(o: Point, hp: number): Actor {
    return {
      ...at(o),
      id: this.id++,
      hp,
      max: hp,
      facing: -0.94,
      walk: 0,
      moving: false,
      hit: 0,
      swing: 0,
      timer: 0,
      down: 0,
    }
  }
  private spawn(squad: Squad, slot: number, o: Point) {
    const hp = roster[squad.type].hp * (1 + 0.55 * (squad.rank - 1))
    this.dinos.push({ ...this.actor(o, hp), squad, slot, born: 0.4, stun: 0 })
  }
  build(site: number, type: number) {
    const item = roster[type],
      o = this.level.sites[site]
    if (
      this.done ||
      type > 5 ||
      !o ||
      !item ||
      this.berries < item.price ||
      this.squads.some((s) => s.site === site)
    )
      return
    const post = at(nearest(this.level, o).point)
    const s: Squad = { site, type, post, spent: item.price, rank: 1, timer: 0, facing: 0, swing: 0 }
    this.squads.push(s)
    this.berries -= item.price
    for (let i = 0; i < item.count; i++) this.spawn(s, i, o)
    this.fx('pop', o, type)
    return s
  }
  upgrade(s: Squad) {
    if (
      this.done ||
      !this.squads.includes(s) ||
      s.site < 0 ||
      s.rank >= this.maxRank ||
      this.berries < rankPrice(s)
    )
      return false
    this.berries -= rankPrice(s)
    s.spent += rankPrice(s)
    s.rank++
    for (const d of this.dinos)
      if (d.squad === s) {
        d.max += roster[s.type].hp * 0.55
        if (!d.down) d.hp = d.max
      }
    this.fx('pop', this.level.sites[s.site], s.type)
    return true
  }
  sell(s: Squad) {
    if (this.done || s.site < 0 || !this.squads.includes(s)) return
    const o = this.level.sites[s.site]
    this.berries += refund(s, this.state === 'ready')
    if (this.boost === s) this.boost = undefined
    this.squads = this.squads.filter((t) => s !== t)
    this.dinos = this.dinos.filter((d) => d.squad !== s)
    this.fx('dust', o)
  }
  move(s: Squad, o: Point, enemy?: Enemy) {
    if (this.done || !roster[s.type].count || !this.squads.includes(s)) return
    s.post = at(o)
    s.focus = enemy
    this.fx('flag', o)
  }
  start() {
    if (this.state === 'break') {
      this.wave++
      this.score += Math.ceil(this.wait) * 10
    } else if (this.state !== 'ready') return
    this.state = 'fight'
    this.wait = this.clock = this.sent = 0
    this.fx('wave', this.level.guards[1], this.wave)
  }
  use(power: 'rally' | 'meteor', o: Point, enemy?: Enemy) {
    if (this[power] > 0 || this.state !== 'fight') return false
    if (power === 'rally') {
      this.order = at(o)
      this.focus = enemy
      this.rallied = 6
      this.rally = RALLY
      this.fx('rally', o)
    } else {
      this.impact = at(o)
      this.countdown = 0.62
      this.meteor = METEOR
    }
    return true
  }
  // One shared cooldown makes the choice of which squad to boost matter.
  skill(s: Squad) {
    if (this.state !== 'fight' || this.skillCooldown || !roster[s.type].count || !this.squads.includes(s))
      return false
    const type = s.type
    const units = this.dinos.filter((d) => d.squad === s)
    const origin = units.find((d) => !d.down) ?? s.post
    if (type === 2 || type === 6) {
      const inReach = this.enemies.filter(
        (e) => e.hp > 0 && this.reachable(e, type === 6) && dist(origin, e) < 4.35,
      )
      if (!inReach.length) return false
      for (const e of inReach) this.hurt(e, type === 2 ? 26 : 42, type === 2 ? 2.5 : 0)
      this.fx('knock', origin, 1)
    }
    for (const d of this.dinos) {
      if (d.squad !== s && type !== 7) continue
      if (d.down) {
        Object.assign(d, at(d.squad.post), { down: 0, born: 0.21, hp: d.max })
        this.fx('hatch', d)
      }
      if (type === 7) {
        d.hp = d.max
        this.fx('heal', d)
      }
      d.stun = d.timer = 0
    }
    this.boost = s
    this.boostTime = 5
    this.skillCooldown = this.perks.has('spark') ? 9 : 18
    this.fx('surge', origin, type)
    return true
  }
  private enter(lane: number, kind: Kind) {
    const path = this.level.paths[lane]
    const hp = raiders[kind].hp * (1 + this.wave * 0.085 + (this.map === 1 ? 0.202 : this.map * 0.068))
    const start =
      kind === 'digger' ? path.length - BURROW_DISTANCE : this.wave === 0 && this.sent <= 2 ? 1.18 : 0
    const e: Enemy = {
      ...this.actor(path.at(start), hp),
      kind,
      lane,
      s: start,
      offset: Math.sin(this.sent * 17) * 0.38,
      left: path.length - start,
      stamped: false,
      frozen: 0,
      slow: 0,
      stun: 0,
      push: 0,
      jump: 0,
      roar: 5,
      balance: 0,
      held: 0,
      trapped: false,
    }
    turn(e, e, path.at(start + 0.4), 1)
    this.enemies.push(e)
    if (kind === 'digger') {
      e.jump = 0.48
      this.fx('dig', e)
    }
  }
  private hurt(e: Enemy, power: number, force = 0) {
    if (e.hp <= 0) return
    const cfg = raiders[e.kind]
    e.hp -= power * (e.trapped || e.slow ? 1.16 : 1)
    e.hit = 0.15
    if (force && (force > 2 || !e.balance)) {
      e.balance = 3.5
      e.push = Math.max(e.push, force / (cfg.size * cfg.size))
      e.stun = e.kind === 'boss' ? 0.36 : 0.9
      e.jump = 0.48
    }
    if (e.hp <= 0) {
      e.down = 0.62
      this.berries += cfg.loot
      this.score += cfg.loot * 10
      this.kills++
      this.fx('coin', e, cfg.loot)
    } else this.fx('hit', e, force)
  }
  private target(from: Point, range: number, air = true) {
    let best: Enemy | undefined,
      score = Infinity
    for (const e of this.enemies) {
      if (e.hp <= 0 || !this.reachable(e, air)) continue
      const d = dist(e, from)
      const urgency = e.left + d * 0.35
      if (d <= range && urgency < score) {
        score = urgency
        best = e
      }
    }
    return best
  }
  private reachable(e: Enemy, air: boolean) {
    return e.down <= 0 && (air || e.kind !== 'glider')
  }
  range(s: Squad) {
    return roster[s.type].range + 0.45 * (s.rank - 1)
  }
  private tower(s: Squad, dt: number) {
    const o = this.level.sites[s.site]
    s.timer = decay(s.timer, dt)
    s.swing = decay(s.swing, dt)
    if (s.type === 5) {
      for (const e of this.enemies)
        if (dist(o, e) <= this.range(s) && this.reachable(e, false))
          e.slow = Math.max(e.slow, 0.45 + (s.rank - 1) * 0.12)
    } else if (s.type === 4) {
      const e = this.target(o, this.range(s))
      if (!e) return
      turn(s, o, e, dt)
      if (s.timer) return
      const life = 0.09 + dist(o, e) * 0.046
      this.shots.push({
        origin: o,
        to: e,
        damage: roster[4].power * (1 + 0.65 * (s.rank - 1)),
        life,
        time: life,
      })
      this.fx('seed', o)
      s.timer = roster[4].delay
      s.swing = 0.36
    }
  }
  private defend(d: Dino, dt: number) {
    const s = d.squad,
      type = s.type,
      cfg = roster[type],
      air = type === 3
    d.hit = decay(d.hit, dt)
    d.born = decay(d.born, dt)
    d.timer = decay(d.timer, dt)
    d.swing = decay(d.swing, dt)
    d.stun = decay(d.stun, dt)
    d.moving = false
    if (d.down) {
      d.down = decay(d.down, dt / TEMPO)
      if (!d.down) {
        const o = this.level.sites[s.site] ?? this.level.guards[-s.site - 1]
        Object.assign(d, at(o), { hp: d.max, born: 0.4 })
        this.fx('hatch', d)
      }
      return
    }
    if (d.stun || d.born > 0.22) return
    const boosted = this.boost === s
    const frenzy = boosted && type === 1
    const post = this.order || s.post
    const focus = this.order ? this.focus : s.focus
    let e = focus && focus.hp > 0 && this.reachable(focus, air || type === 6) ? focus : undefined
    if (
      !e &&
      d.target &&
      d.target.hp > 0 &&
      dist(post, d.target) < this.range(s) + 0.6 &&
      dist(d, d.target) < 1.85
    )
      e = d.target
    e ??= this.target(post, this.range(s), air || type === 6)
    if (boosted && air) e = this.target(this.level.paths[0].pts.at(-1)!, 100)
    d.target = e
    let to = post
    const a = s.site * 2.39 + (d.slot * 6.28) / cfg.count + (air ? this.time * 0.95 : 0)
    if (e) {
      const radius = raiders[e.kind].size * 0.45 + (type === 0 ? 0.47 : 0.29)
      const ahead = this.level.paths[e.lane].at(e.s + 0.8)
      const ang = type === 0 ? Math.atan2(ahead.x - e.x, ahead.z - e.z) + 0.32 * Math.cos(a) : a
      to = { x: e.x + radius * Math.sin(ang), z: e.z + radius * Math.cos(ang) }
    } else if (s.site >= 0 || this.order) {
      const r = this.order ? 1.25 : air ? 0.9 : cfg.count === 1 ? 0 : 0.52
      to = { x: post.x + Math.sin(a) * r, z: post.z + Math.cos(a) * r }
    }
    const distance = dist(d, to)
    if (distance > 0.055) {
      const step = Math.min(
        distance,
        dt * cfg.speed * (this.rallied ? 1.5 : 1) * (frenzy || (boosted && air) ? 2 : 1),
      )
      Object.assign(d, lerp(d, to, step / distance))
      d.walk += step
      d.moving = true
    }
    turn(d, d, e && distance < 1 ? e : to, distance > 0.055 || e ? dt : 0)
    if (!e || dist(d, e) > raiders[e.kind].size * 0.45 + (type === 2 ? 1 : 0.74) || d.timer > 0) return
    d.swing = 0.43
    d.timer =
      (cfg.delay * (this.rallied ? 0.72 : 1) * (frenzy ? 0.5 : 1)) / (this.perks.has('rush') ? 1.3 : 1)
    const power = cfg.power * (1 + (s.rank - 1) * 0.68) * (boosted && air ? 2 : 1)
    if (type === 2) {
      this.fx('knock', e)
      for (const other of this.enemies)
        if (dist(e, other) < 2.05 && this.reachable(other, false)) this.hurt(other, power, 1.35)
    } else {
      const pack =
        type === 1 &&
        this.dinos.some((ally) => ally !== d && ally.squad === s && dist(ally, d) < 1.85 && !ally.down)
      this.hurt(e, power * (pack ? 1.2 : 1))
    }
  }
  // Make space around a focus target. A soft separation force keeps a
  // formation legible without pushing a fighter off its assigned trail.
  private spacePack(dt: number) {
    for (let i = 0; i < this.dinos.length; i++) {
      const a = this.dinos[i]
      if (a.down || a.born) continue
      for (let j = 0; j < i; j++) {
        const b = this.dinos[j]
        if (b.down || b.born || (a.squad.type === 3) !== (b.squad.type === 3)) continue
        const gap = dist(a, b),
          width = a.squad.type === 1 && b.squad.type === 1 ? 0.775 : 0.99
        if (gap >= width) continue
        const angle = gap < 0.001 ? i * 2.4 : Math.atan2(a.z - b.z, a.x - b.x)
        const push = Math.min(0.42, dt * 8) * (width - gap)
        a.x += Math.cos(angle) * push
        a.z += Math.sin(angle) * push
        b.x -= Math.cos(angle) * push
        b.z -= Math.sin(angle) * push
      }
    }
  }
  private advance(e: Enemy, dt: number, blocks: Map<Dino, number>) {
    e.hit = decay(e.hit, dt)
    e.swing = decay(e.swing, dt)
    e.timer = decay(e.timer, dt)
    e.stun = decay(e.stun, dt)
    e.balance = decay(e.balance, dt)
    e.jump = decay(e.jump, dt)
    e.moving = false
    if (e.down) {
      e.down = decay(e.down, dt)
      return
    }
    if (e.frozen) {
      e.frozen = decay(e.frozen, dt / TEMPO)
      if (!e.push) return
    }
    const path = this.level.paths[e.lane],
      cfg = raiders[e.kind]
    let blocked = false
    if (!e.stun) {
      let prey: Dino | undefined
      for (const d of this.dinos) {
        if (
          d.down ||
          d.stun ||
          d.born ||
          d.squad.type === 3 ||
          !this.reachable(e, false) ||
          dist(d, e) > cfg.size * 0.45 + 0.86
        )
          continue
        if (
          d.squad.type === 0 &&
          (e.held < 5 || this.boost === d.squad) &&
          (blocks.get(d) ?? 0) < (this.boost === d.squad ? 4 : 2)
        ) {
          blocks.set(d, (blocks.get(d) ?? 0) + 1)
          blocked = true
          prey = d
          break
        }
        prey ??= d
      }
      if (prey && !e.timer) {
        if (prey.squad.type !== 0 || prey.squad !== this.boost) prey.hp -= cfg.power
        prey.hit = 0.18
        e.swing = 0.4
        e.timer = 1.18
        turn(e, e, prey, 0.1)
        if (prey.hp <= 0) {
          prey.down = 6
          prey.target = undefined
          this.fx('dust', prey)
        }
      }
      if (e.kind === 'healer') {
        e.roar -= dt
        if (e.roar <= 0) {
          for (const other of this.enemies)
            if (other !== e && other.hp > 0 && dist(e, other) < 2.85)
              other.hp = Math.min(other.max, other.hp + 13)
          this.fx('heal', e, 1)
          e.roar = 3.55
        }
      }
      if (e.kind === 'boss') {
        e.roar -= dt
        if (e.roar <= 0) {
          for (const d of this.dinos) if (dist(d, e) < 3.3 && !d.down) d.stun = 1.75
          e.roar = 6
          this.fx('roar', e)
        }
      }
    }
    e.trapped = blocked
    if (blocked) e.held += dt
    const charge = e.kind === 'bull' && e.hp < e.max * 0.5 ? 1.7 : 1
    const step =
      e.push > 0 ? -Math.min(e.push, dt * 5) : e.stun || blocked ? 0 : cfg.speed * dt * charge * (1 - e.slow)
    if (step < 0) e.push = Math.max(0, e.push + step)
    if (step !== 0) {
      e.s = Math.max(0, e.s + step)
      e.left = path.length - e.s
      e.walk += Math.abs(step)
      e.moving = true
      const pos = path.at(e.s, e.offset)
      if (e.swing < 0.21) turn(e, pos, path.at(e.s + 0.3, e.offset), dt)
      Object.assign(e, pos)
    }
    if (e.left <= 0) {
      if (this.shields) {
        this.shields--
        this.fx('rescue', e)
        this.hurt(e, e.hp, 3)
        return
      }
      this.life = Math.max(0, this.life - cfg.damage)
      this.hit = 0.5
      e.hp = 0
      this.fx('heart', e, cfg.damage)
      if (!this.life) {
        e.down = 0.62
        this.state = 'lost'
        this.fx('lose', e)
      }
    }
  }
  private environment(dt: number) {
    if (!this.map || this.state !== 'fight') return
    this.pulse -= dt
    if (this.map === 2) {
      this.song -= dt
      if (this.song <= 0) {
        const singer = this.dinos.find((d) => d.squad.type === 7)
        if (singer && !singer.down && !singer.stun) {
          for (const d of this.dinos) if (!d.down && dist(d, singer) < 3.6) d.hp = Math.min(d.max, d.hp + 16)
          this.fx('heal', singer)
        }
        this.song = 4
      }
    }
    if (this.pulse > 0) return
    this.pulse = 8
    for (const zone of this.level.zones) {
      const lava = this.map === 1
      this.fx(lava ? 'vent' : 'tide', zone)
      for (const e of this.enemies)
        if (dist(e, zone) < 2.15 && this.reachable(e, false)) this.hurt(e, lava ? 32 : 14, lava ? 0.3 : 2.58)
      if (lava)
        for (const d of this.dinos)
          if (!d.down && dist(d, zone) < 2.15 && ![3, 6].includes(d.squad.type)) d.stun = 1.8
    }
  }
  tick(seconds: number) {
    const dt = seconds * TEMPO
    if (this.done) return
    const before = this.time
    this.time += dt
    this.hit = decay(this.hit, dt)
    if (this.state !== 'ready' && Math.floor(before / 4) !== Math.floor(this.time / 4)) this.berries++
    if (this.state === 'break') {
      this.wait = decay(this.wait, seconds)
      if (!this.wait) this.start()
    }
    if (this.state === 'fight') {
      this.clock += dt
      const wave = this.current.spawns
      while (this.sent < wave.length && wave[this.sent].t <= this.clock) {
        const { lane, kind } = wave[this.sent++]
        this.enter(lane, kind)
      }
    }
    this.environment(seconds)
    this.skillCooldown = decay(this.skillCooldown, seconds)
    this.boostTime = decay(this.boostTime, seconds)
    if (!this.boostTime) this.boost = undefined
    this.rally = decay(this.rally, seconds)
    this.meteor = decay(this.meteor, seconds)
    this.rallied = decay(this.rallied, seconds)
    if (!this.rallied) this.order = this.focus = undefined
    else if (this.focus && this.focus.hp > 0) this.order = at(this.focus)
    if (this.impact) {
      this.countdown = decay(this.countdown, seconds)
      if (!this.countdown) {
        this.fx('meteor', this.impact)
        for (const e of this.enemies) if (dist(this.impact, e) < 3.3) this.hurt(e, 67, 2.15)
        this.impact = undefined
      }
    }
    for (const e of this.enemies) e.slow = 0
    for (const s of this.squads) if (!roster[s.type].count) this.tower(s, dt)
    this.pip(seconds)
    for (const shot of this.shots) {
      shot.time -= dt
      if (shot.time <= 0 && shot.to.hp > 0)
        this.hurt(shot.to, shot.damage * (shot.to.kind === 'bull' ? 0.77 : 1))
    }
    this.shots = this.shots.filter((s) => s.to.hp > 0 && s.time > 0)
    for (const d of this.dinos) this.defend(d, dt)
    this.spacePack(dt)
    const blocks = new Map<Dino, number>()
    for (const e of this.enemies) {
      this.advance(e, dt, blocks)
      if (this.done) return
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0 || e.down > 0)
    if (this.state === 'fight' && this.sent === this.current.spawns.length && !this.enemies.length) {
      this.bops.length = 0
      this.order = this.focus = undefined
      this.rallied = 0
      if (this.wave === this.level.waves.length - 1) {
        for (const d of this.dinos) {
          d.down = 0
          d.hp = d.max
          d.stun = 0
          d.moving = false
          d.swing = 0
          d.hit = 0
        }
        this.run = 0
        this.state = 'won'
        this.score += this.life * 100 + this.berries * 2
        this.fx('win', this.level.guards[0])
      } else {
        this.state = 'break'
        this.berries += 18
        this.wait = 5
        for (const d of this.dinos) if (!d.down) d.hp = d.max
      }
    }
  }
}
