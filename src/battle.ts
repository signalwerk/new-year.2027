import {
  levelForRun,
  bosses,
  isBoss,
  starter,
  discoveries,
  pickWaves,
  airDefense,
  roster,
  raiders,
  dist,
  lerp,
  nearest,
  type Point,
  type Kind,
  type Level,
} from './levels.ts'
import { EVENT_WARNING, Surprise } from './surprises.ts'

export type State = 'ready' | 'fight' | 'break' | 'won' | 'lost'
export type Effect =
  | 'drop'
  | 'charged'
  | 'stampede'
  | 'gift'
  | 'rescue'
  | 'dig'
  | 'pet'
  | 'pop'
  | 'hit'
  | 'knock'
  | 'bonk'
  | 'save'
  | 'seed'
  | 'coin'
  | 'stolen'
  | 'rally'
  | 'sneeze'
  | 'slam'
  | 'bubbles'
  | 'popBubble'
  | 'inhale'
  | 'pals'
  | 'roll'
  | 'impact'
  | 'flood'
  | 'rumble'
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
  prevX: number
  prevZ: number
  prevFacing: number
  prevWalk: number
  radius: number
  flying: boolean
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
  skill: number
  leap?: { from: number; to: number }
  balance: number
  held: number
  charge: number
  trapped: boolean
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
export type Dino = Actor & {
  squad: Squad
  slot: number
  born: number
  stun: number
  cheer: number
  friend?: number
  toss?: Point & { left: number }
  bubble: number
  wet: boolean
  target?: Enemy
}
export type Shot = { to: Enemy; origin: Point; damage: number; time: number; life: number }
export type Drop = Point & { from?: Point; value: number; id: number; ttl: number; age: number }
export const gifts = {
  warmth: { name: 'Warm eggs', tip: 'All nests hatch 25% sooner.' },
  bite: { name: 'Big bite', tip: 'Your dinos deal 25% more damage.' },
  bounty: { name: 'Berry feast', tip: 'Each defeated raider drops 2 extra berries.' },
  rush: { name: 'Dino disco', tip: 'The whole herd attacks 25% faster.' },
  rescue: { name: 'Egg shield', tip: 'Block the next 3 raiders that reach the eggs, even a boss!' },
  armor: { name: 'Thick scales', tip: 'All dinos take 40% less damage.' },
}
export type Gift = keyof typeof gifts
export const RUN_TIME = 2.65,
  DROP_TTL = 15,
  CHARGE = 100
export const LAST_BEND = 3.8,
  NEAR_EGGS = 7
export const BURROW_DISTANCE = 10.5
export const RAID_LIMIT = 8
export const BOSS_WARNING = 2.25,
  LEAP = 0.91,
  BUBBLE = 2.42,
  TUMBLE = 0.69,
  CHEER = 1.08
export const WINDUP = 1.65,
  DASH = 3.8
export const NEST_POWER = 0.5,
  NEST_HP = 0.35
// Combat movement and wind-ups are slightly faster than the original
// animations. Player-facing timers and ability cooldowns use real seconds.
const TEMPO = 1.27
export const RALLY = 16,
  EGGS = 10
export const rankPrice = (s: Squad) => Math.ceil((roster[s.type].price * (s.rank === 1 ? 0.83 : 1.1)) / 5) * 5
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
  eggs = EGGS
  score = 0
  kills = 0
  waveEggs = EGGS
  closest = Infinity
  lastThief?: Kind
  saves = 0
  time = 0
  clock = 0
  wait = 0
  sent = 0
  rally = 0
  rallied = 0
  order?: Point
  focus?: Enemy
  surprise?: Surprise
  pulse = 6
  song = 4
  hit = 0
  maxRank = 2
  squads: Squad[] = []
  dinos: Dino[] = []
  enemies: Enemy[] = []
  shots: Shot[] = []
  drops: Drop[] = []
  collected = 0
  hatched = 0
  charge = 0
  run = 0
  stampedes = 0
  deck: number[]
  private reserves: number[]
  perks = new Set<Gift>()
  shields = 0
  effects: FX[] = []
  private id = 1
  constructor(
    public map = 0,
    stars = 0,
    opening: readonly number[] = starter,
    available: readonly number[] = [],
    wins = 0,
  ) {
    this.level = levelForRun(map, wins)
    this.deck = [...new Set([...opening, ...starter])].filter((i) => roster[i]).slice(0, starter.length)
    this.reserves = [
      ...new Set([
        ...starter,
        ...discoveries,
        ...(map >= 1 ? [6] : []),
        ...(map >= 2 ? [7] : []),
        ...available,
      ]),
    ]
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
    return this.state === 'won' ? 1 + Number(this.eggs >= EGGS / 2) + Number(this.eggs === EGGS) : 0
  }
  get nextPicks() {
    return pickWaves.slice(this.deck.length - starter.length)
  }
  // Every run grows from three to six cards. A permanent unlock makes
  // that card available for the next opening, never a free extra slot.
  get eggOptions() {
    if (this.state !== 'break' || this.nextPicks[0] !== this.wave + 1) return []
    const choices = this.reserves.filter((i) => !this.deck.includes(i))
    const priority = this.wave === 1 ? [8, 2, 5, 3] : this.wave === 3 ? [3, 2, 5] : [5, 2, 3]
    if (this.map === 1) priority.unshift(6, 3)
    if (this.map === 2) priority.unshift(7, 3)
    if (!this.deck.some((i) => airDefense.includes(i))) priority.unshift(4, 3)
    const options = [...new Set([...priority, ...choices])].filter((i) => choices.includes(i)).slice(0, 3)
    const counter = bosses[this.level.boss].weak
    if (this.wave === 5 && choices.includes(counter) && !options.includes(counter)) options[2] = counter
    return options
  }
  bonusFor(type: number): Gift | undefined {
    const at = this.eggOptions.indexOf(type)
    const perks: Gift[] =
      this.wave === 3 ? ['warmth', 'bite', 'bounty'] : this.wave === 5 ? ['rush', 'rescue', 'armor'] : []
    return perks[at]
  }
  discover(type: number) {
    if (!this.eggOptions.includes(type)) return false
    const perk = this.bonusFor(type)
    this.deck.push(type)
    if (perk) {
      this.perks.add(perk)
      if (perk === 'rescue') this.shields = 3
      if (perk === 'warmth') for (const s of this.squads) if (roster[s.type].count) s.timer *= 0.75
    }
    this.fx('gift', this.level.home, type)
    return true
  }
  // The closest live raider by trail distance, even at a crossing or after a push.
  get leader() {
    let first: Enemy | undefined
    for (const e of this.enemies) if (e.hp > 0 && (!first || e.left < first.left)) first = e
    return first
  }
  get boss() {
    return this.wave === 7 ? this.enemies.find((e) => isBoss(e.kind) && e.hp > 0) : undefined
  }
  get size() {
    return this.dinos.reduce((n, d) => n + Number(!d.down), 0)
  }
  // Land loot off the trail so the pickup doesn't hide the next attacker.
  // Choose once per new pile so a moving herd never moves a tap target.
  private landing(o: Point) {
    let best = o,
      clearance = 0
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const q = { x: o.x + Math.cos(a) * 2.3, z: o.z + Math.sin(a) * 2.3 }
      const space = Math.min(
        nearest(this.level, q).distance,
        dist(this.level.home, q) - 1,
        ...this.level.sites.map((s) => dist(s, q) - 0.3),
        ...this.drops.map((d) => dist(d, q)),
        11.6 - Math.abs(q.x),
        8.6 - Math.abs(q.z),
      )
      if (space > clearance) {
        best = q
        clearance = space
      }
    }
    return best
  }
  private drop(o: Point, value: number, toss = false) {
    const stack = this.drops.find((d) => d.value < 36 && dist(d.from ?? d, o) < 2.55 && !!d.from === toss)
    if (stack) {
      stack.value += value
      stack.ttl = DROP_TTL
      stack.age = Math.max(0.5, stack.age)
    } else
      this.drops.push({
        ...(toss ? this.landing(o) : at(o)),
        from: toss ? at(o) : undefined,
        id: this.id++,
        value,
        ttl: DROP_TTL,
        age: 0,
      })
    this.fx('drop', o, value)
  }
  collect(drop: Drop) {
    const i = this.drops.indexOf(drop)
    if (i < 0 || this.done) return false
    this.drops.splice(i, 1)
    this.berries += drop.value
    this.collected += drop.value
    this.score += drop.value * 2
    this.fx('coin', drop, drop.value)
    if (this.charge < CHARGE) {
      this.charge = Math.min(CHARGE, this.charge + drop.value)
      if (this.charge === CHARGE) this.fx('charged', drop)
    }
    return true
  }
  period(type: number, rank: number) {
    const item = roster[type]
    return (
      Math.round(
        10 * item.interval * (1 - (rank - 1) * 0.18) * (item.count && this.perks.has('warmth') ? 0.75 : 1),
      ) / 10
    )
  }
  count(s: Squad) {
    let n = 0
    for (const d of this.dinos) if (d.squad === s && !d.down) n++
    return n
  }
  private hatch(s: Squad) {
    const o = this.level.sites[s.site]
    const cfg = roster[s.type]
    const used = new Set(this.dinos.filter((d) => d.squad === s && !d.down).map((d) => d.slot))
    let slot = 0
    const count = Math.min(cfg.count, cfg.cap - used.size)
    for (let i = 0; i < count; i++) {
      while (used.has(slot)) slot++
      this.spawn(s, slot++, { x: o.x + 0.68 * (i - (count - 1) * 0.5), z: o.z })
    }
    s.timer = this.period(s.type, s.rank)
    if (count) {
      s.swing = 0.48
      this.hatched += count
      this.fx('hatch', o, count)
    }
  }
  private production(s: Squad, seconds: number) {
    const cfg = roster[s.type]
    if (!cfg.interval || s.site < 0) return
    s.swing = decay(s.swing, seconds)
    if (this.state === 'ready') return
    if (cfg.count && this.count(s) >= cfg.cap) return
    s.timer = decay(s.timer, seconds)
    if (s.timer > 1e-7) return
    if (s.type === 8) {
      this.drop(this.level.sites[s.site], 9 + 3 * (s.rank - 1))
      s.timer = this.period(s.type, s.rank)
      s.swing = 0.51
    } else this.hatch(s)
  }
  stampede() {
    if (this.state !== 'fight' || this.run || this.charge < CHARGE || !this.enemies.some((e) => e.hp > 0))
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
  private herd(dt: number) {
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
  }
  fx(type: Effect, spot: Point, value = 0) {
    this.effects.push({ type, spot: at(spot), value })
  }
  private actor(o: Point, hp: number, radius: number, flying: boolean): Actor {
    return {
      ...at(o),
      id: this.id++,
      hp,
      max: hp,
      prevX: o.x,
      prevZ: o.z,
      prevFacing: -0.94,
      prevWalk: 0,
      facing: -0.94,
      walk: 0,
      moving: false,
      radius,
      flying,
      hit: 0,
      swing: 0,
      timer: 0,
      down: 0,
    }
  }
  private spawn(squad: Squad, slot: number, o: Point) {
    const hp = roster[squad.type].hp * (squad.site < 0 ? 1.4 : 1 + NEST_HP * (squad.rank - 1))
    const radius = squad.site < 0 ? 0.57 : squad.type === 1 ? 0.377 : squad.type === 3 ? 0.52 : 0.477
    this.dinos.push({
      ...this.actor(o, hp, radius, squad.type === 3),
      squad,
      slot,
      born: 0.4,
      cheer: 0,
      bubble: 0,
      wet: false,
      stun: 0,
    })
  }
  build(site: number, type: number) {
    const item = roster[type],
      o = this.level.sites[site]
    if (
      this.done ||
      !this.deck.includes(type) ||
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
    if (item.count) this.hatch(s)
    else if (item.interval) s.timer = this.period(type, 1)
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
        d.max = roster[s.type].hp * (1 + NEST_HP * (s.rank - 1))
        if (!d.down) d.hp = d.max
      }
    if (roster[s.type].count) this.hatch(s)
    else if (s.type === 8) s.timer = Math.min(s.timer, this.period(8, s.rank))
    this.fx('pop', this.level.sites[s.site], s.type)
    return true
  }
  sell(s: Squad) {
    if (this.done || s.site < 0 || !this.squads.includes(s)) return
    const o = this.level.sites[s.site]
    if (this.state === 'ready') this.hatched -= this.count(s)
    this.berries += refund(s, this.state === 'ready')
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
      if (this.eggOptions.length) return
      this.wave++
      this.score += Math.ceil(this.wait) * 10
    } else if (this.state !== 'ready') return
    this.state = 'fight'
    this.surprise = this.current.surprise ? new Surprise(this.level, this.current.surprise) : undefined
    this.waveEggs = this.eggs
    this.closest = Infinity
    this.lastThief = undefined
    this.wait = this.clock = this.sent = 0
    this.fx('wave', this.level.guards[1], this.wave)
  }
  rallyAt(o: Point, enemy?: Enemy) {
    if (this.rally > 0 || this.state !== 'fight') return false
    this.order = at(o)
    this.focus = enemy
    this.rallied = 6
    this.rally = RALLY
    this.fx('rally', o)
    return true
  }
  private enter(lane: number, kind: Kind) {
    const path = this.level.paths[lane]
    // The crater has no shared stretch. Each side can bring fewer nests to bear.
    const strength =
      this.map === 1
        ? 0.94 + this.wave * 0.071
        : this.map === 2
          ? 0.92 + this.wave * 0.089
          : 1 + this.wave * 0.091
    const hp = raiders[kind].hp * strength
    const start =
      kind === 'digger' ? path.length - BURROW_DISTANCE : this.wave === 0 && this.sent <= 2 ? 1.18 : 0
    const e: Enemy = {
      ...this.actor(path.at(start), hp, raiders[kind].size * 0.644, kind === 'glider'),
      kind,
      lane,
      s: start,
      offset: Math.sin(this.sent * 17) * 0.38,
      left: path.length - start,
      stamped: false,
      slow: 0,
      stun: 0,
      push: 0,
      jump: 0,
      skill: kind === 'magma' || kind === 'boss' ? 6.6 : 5,
      balance: 0,
      held: 0,
      charge: 0,
      trapped: false,
    }
    turn(e, e, path.at(start + 0.4), 1)
    this.enemies.push(e)
    if (kind === 'digger') {
      e.jump = 0.48
      this.fx('dig', e)
    }
  }
  private hurt(e: Enemy, power: number, force = 0, attacker?: number) {
    if (e.hp <= 0) return
    const cfg = raiders[e.kind]
    if (isBoss(e.kind) && attacker === bosses[e.kind].weak) power *= 2
    e.hp -= power * (e.trapped || e.slow ? 1.16 : 1)
    e.hit = 0.15
    if (force && !e.leap && (force > 2 || !e.balance)) {
      e.balance = 3.5
      e.push = Math.max(e.push, force / (cfg.size * cfg.size))
      e.stun = isBoss(e.kind) ? 0.36 : 0.9
      e.jump = 0.48
    }
    if (e.hp <= 0) {
      e.down = 0.62
      this.drop(e, cfg.loot + (this.perks.has('bounty') ? 2 : 0), true)
      this.score += cfg.loot * 10
      this.kills++
      this.cheer(e)
      if (e.left > 0 && e.left <= LAST_BEND) {
        this.saves++
        this.fx('save', e)
      }
    } else this.fx('hit', e, force)
  }
  private target(from: Point, range: number, air = true, preferFlyers = false) {
    let best: Enemy | undefined,
      score = Infinity
    for (const e of this.enemies) {
      if (e.hp <= 0 || !this.reachable(e, air)) continue
      const d = dist(e, from)
      const urgency = e.left + d * 0.35 - (preferFlyers && e.kind === 'glider' ? 30 : 0)
      if (d <= range && urgency < score) {
        score = urgency
        best = e
      }
    }
    return best
  }
  private reachable(e: Enemy, air: boolean) {
    return e.down <= 0 && (air || (!e.flying && !(e.leap && e.skill < LEAP)))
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
    d.cheer = decay(d.cheer, dt)
    if (d.bubble) {
      d.bubble = decay(d.bubble, dt)
      if (!d.bubble) this.fx('popBubble', d)
    }
    if (d.toss) {
      const t = d.toss
      const step = Math.min(dt, t.left) / TUMBLE
      d.x += t.x * step
      d.z += t.z * step
      t.left = decay(t.left, dt)
      if (!t.left) d.toss = undefined
    }
    d.moving = false
    if (d.down) {
      d.down = decay(d.down, dt / TEMPO)
      if (!d.down && s.site < 0) {
        const o = this.level.guards[-s.site - 1]
        Object.assign(d, at(o), { prevX: o.x, prevZ: o.z, hp: d.max, born: 0.4 })
        this.fx('hatch', d)
      }
      return
    }
    if (d.stun || d.born > 0.22) return
    const post = this.order || s.post
    const focus = this.order ? this.focus : s.focus
    let e = focus && focus.hp > 0 && this.reachable(focus, air || type === 6) ? focus : undefined
    if (
      !e &&
      d.target &&
      d.target.hp > 0 &&
      this.reachable(d.target, air || type === 6) &&
      dist(post, d.target) < this.range(s) + 0.6 &&
      dist(d, d.target) < 1.85
    )
      e = d.target
    e ??= this.target(post, this.range(s), air || type === 6, air)
    d.target = e
    if (e) d.cheer = 0
    let to = post
    const a = s.site * 2.39 + d.slot * 2.39996 + (air ? this.time * 0.95 : 0)
    if (e) {
      // Approach the closest side of the raider. Only blockers try to get
      // in front of it. A pack can surround a moving target without every
      // member running through its centre to get to an assigned angle.
      const radius = d.radius + e.radius + 0.055
      let angle = Math.atan2(d.x - e.x, d.z - e.z)
      if (type === 0) {
        const ahead = this.level.paths[e.lane].at(e.s + 1.18)
        angle = Math.atan2(ahead.x - e.x, ahead.z - e.z) + 0.69 * Math.sin(a)
      }
      to = { x: e.x + radius * Math.sin(angle), z: e.z + radius * Math.cos(angle) }
    } else if (s.site >= 0 || this.order) {
      const slot = this.order ? d.id % 12 : d.slot
      const r = (air ? 0.807 : 0.57) * Math.sqrt(slot + 0.45)
      to = { x: post.x + Math.sin(a) * r, z: post.z + Math.cos(a) * r }
    }
    const distance = dist(d, to)
    if (distance > 0.04) {
      const step = Math.min(
        distance * Math.min(1, dt * 9),
        dt * cfg.speed * (d.wet ? 0.52 : 1) * (this.rallied ? 1.5 : 1),
      )
      Object.assign(d, lerp(d, to, step / distance))
    }
    if (e) turn(d, d, e, dt)
    else if (distance > 0.38) turn(d, d, to, dt)
    if (!e || dist(d, e) > d.radius + e.radius + (type === 2 ? 0.62 : 0.44) || d.timer > 0) return
    d.swing = 0.43
    const pack =
      type === 1 &&
      this.dinos.some((ally) => ally !== d && ally.squad === s && dist(ally, d) < 1.95 && !ally.down)
    d.timer =
      (cfg.delay * (this.rallied ? 0.72 : 1) * (pack ? 0.82 : 1)) / (this.perks.has('rush') ? 1.25 : 1)
    const power =
      cfg.power * (s.site < 0 ? 1.45 : 1 + (s.rank - 1) * NEST_POWER) * (this.perks.has('bite') ? 1.25 : 1)
    if (type === 2) {
      this.fx('knock', e)
      for (const other of this.enemies)
        if (dist(e, other) < 2.05 && this.reachable(other, false))
          this.hurt(other, power * (armored(other) ? 1.6 : 1), 1.35, type)
    } else {
      this.hurt(e, power * (air && e.kind === 'glider' ? 1.45 : 1), 0, type)
    }
  }
  // Resolve contacts by body size on two separate planes. Raiders keep
  // advancing along their own trail, but yield to one another at bends.
  // Multiple short passes propagate a push through a tightly packed herd.
  private spacePack() {
    const units: Actor[] = []
    for (const e of this.enemies) if (e.hp > 0 && e.jump < 0.19 && !(e.leap && e.skill < LEAP)) units.push(e)
    const front = units.length
    for (const d of this.dinos) if (d.hp > 0 && d.born < 0.17 && !d.bubble) units.push(d)
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < units.length; i++) {
        const a = units[i]
        for (let j = 0; j < i; j++) {
          const other = units[j]
          if (a.flying !== other.flying) continue
          const gap = a.radius + other.radius
          const dx = a.x - other.x,
            dz = a.z - other.z
          if (Math.abs(dx) >= gap || Math.abs(dz) >= gap) continue
          const sq = dx * dx + dz * dz
          if (sq >= gap * gap) continue
          const len = Math.sqrt(sq)
          const force = (gap - len) * 0.95
          const px = force * (len > 1e-5 ? dx / len : Math.sin(a.id * 2.4))
          const pz = force * (len > 1e-5 ? dz / len : Math.cos(a.id * 2.4))
          const share = i >= front && j < front ? 1 : other.radius / gap
          a.x += px * share
          a.z += pz * share
          other.x -= px * (1 - share)
          other.z -= pz * (1 - share)
        }
        if (a.flying) continue
        // Keep the landing space around the eggs and the build pads clear.
        for (const site of this.level.sites) this.avoid(a, site, 0.905)
        this.avoid(a, this.level.home, 1.61)
      }
    }
    for (const d of this.dinos) {
      if (d.down || d.born) continue
      const travel = Math.hypot(d.x - d.prevX, d.z - d.prevZ)
      d.moving = travel > 0.016
      if (d.moving) d.walk += travel
    }
  }
  private avoid(a: Actor, o: Point, radius: number) {
    const dx = a.x - o.x,
      dz = a.z - o.z,
      gap = radius + a.radius
    const sq = dx * dx + dz * dz
    if (sq >= gap * gap) return
    // New hatchlings hop out over the rim, and slowly recover from
    // knockbacks instead of teleporting across an obstacle.
    const len = Math.sqrt(sq)
    const force = Math.min(0.094, (gap - len) * 0.92)
    a.x += force * (len > 1e-5 ? dx / len : 1)
    a.z += force * (len > 1e-5 ? dz / len : 0)
  }
  // A pair that helped win the fight turns to each other for a victory hop.
  // Posing never locks the pack out of a new target.
  private cheer(e: Enemy) {
    const winner = this.dinos.find((d) => d.target === e && !d.down && !d.stun && dist(d, e) < 2.3)
    if (!winner) return
    const buddy = this.dinos.find(
      (d) =>
        d !== winner &&
        d.squad === winner.squad &&
        !d.down &&
        !d.stun &&
        !d.born &&
        dist(d, winner) < 2.4 &&
        (!d.target || d.target.hp <= 0),
    )
    winner.cheer = CHEER
    winner.friend = buddy ? Math.atan2(buddy.x - winner.x, buddy.z - winner.z) : undefined
    if (buddy) {
      buddy.cheer = CHEER
      buddy.friend = winner.friend! + Math.PI
      this.fx('pals', lerp(winner, buddy, 0.5), winner.flying ? 1 : 0)
    }
  }
  private toss(d: Dino, from: Point, distance: number, stun: number) {
    const a = Math.atan2(d.x - from.x, d.z - from.z)
    d.toss = { x: Math.sin(a) * distance, z: Math.cos(a) * distance, left: TUMBLE }
    d.stun = Math.max(d.stun, stun)
    d.cheer = 0
    d.target = undefined
  }
  // Max plants his feet, commits to a landing spot, then follows a short
  // arc. The other bosses can keep walking while their attacks wind up.
  private special(e: Enemy, dt: number) {
    if (!isBoss(e.kind)) return false
    const skill = bosses[e.kind]
    const path = this.level.paths[e.lane]
    const before = e.skill
    e.skill = decay(e.skill, dt)
    if (before > BOSS_WARNING && e.skill <= BOSS_WARNING) this.fx('inhale', e)
    if (e.kind === 'magma' && e.skill <= BOSS_WARNING) {
      const leap = (e.leap ??= { from: e.s, to: e.s + Math.min(2.1, Math.max(0, e.left - 0.8)) })
      const t = Math.max(0, 1 - e.skill / LEAP)
      e.s = leap.from + t * (leap.to - leap.from)
      e.left = path.length - e.s
      this.closest = Math.min(this.closest, e.left)
      e.trapped = false
      const goal = path.at(e.s, e.offset)
      Object.assign(e, lerp(e, goal, Math.min(1, dt * 10 + t)))
      turn(e, e, path.at(leap.to + 0.65, e.offset), dt)
      if (e.skill > 0) return true
      e.leap = undefined
    }
    if (e.skill > 0) return false
    e.skill = skill.period
    e.swing = 0.4
    const nearby = this.dinos.filter((d) => !d.down && !d.born && dist(d, e) <= skill.reach)
    if (e.kind === 'boss') {
      for (const d of nearby) this.toss(d, e, 1.92, 1.12)
      this.fx('sneeze', e, skill.reach)
    } else if (e.kind === 'magma') {
      for (const d of nearby) if (!d.flying && d.squad.type !== 6) this.toss(d, e, 1.18, 1.65)
      this.fx('slam', e, skill.reach)
    } else {
      this.fx('bubbles', e, skill.reach)
      for (const d of nearby.sort((a, b) => dist(a, e) - dist(b, e)).slice(0, 3)) {
        if (d.squad.type === skill.weak) this.fx('popBubble', d)
        else {
          d.bubble = BUBBLE
          d.stun = BUBBLE
          d.cheer = 0
          d.target = undefined
        }
      }
    }
    return false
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
    const path = this.level.paths[e.lane],
      cfg = raiders[e.kind]
    if (!e.stun && this.special(e, dt)) return
    // A Bonehead lowers its head once, then commits to a straight rush.
    // Charge counts down through both phases. A negative value means spent.
    if (e.kind === 'bull' && !e.stun) {
      if (!e.charge && e.s >= 2.7) e.charge = WINDUP + DASH
      if (e.charge > 0) e.charge = decay(e.charge, dt) || -1
      if (e.charge > DASH) {
        e.trapped = false
        turn(e, e, path.at(e.s + 1), dt)
        return
      }
    }
    const charging = e.charge > 0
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
        if (d.squad.type === 0 && e.held < 5 && (blocks.get(d) ?? 0) < 2) {
          blocks.set(d, (blocks.get(d) ?? 0) + 1)
          blocked = true
          prey = d
          break
        }
        prey ??= d
      }
      if (charging && blocked) {
        e.charge = -1
        this.fx('bonk', e)
        this.hurt(e, 32, 3.1)
        for (const other of this.enemies) {
          if (other.lane === e.lane && other.s < e.s && e.s - other.s <= 3.25 && this.reachable(other, false))
            this.hurt(other, 16, 1.25)
        }
        if (e.hp <= 0) return
      } else if (prey && !e.timer) {
        prey.hp -= cfg.power * (this.perks.has('armor') ? 0.6 : 1)
        prey.hit = 0.18
        e.swing = 0.4
        e.timer = 1.18
        turn(e, e, prey, 0.1)
        if (prey.hp <= 0) {
          prey.down = prey.squad.site < 0 ? 6 : 0.54
          prey.target = undefined
          this.fx('dust', prey)
        }
      }
      if (e.kind === 'healer') {
        e.skill -= dt
        if (e.skill <= 0) {
          for (const other of this.enemies)
            if (other !== e && other.hp > 0 && dist(e, other) < 2.85)
              other.hp = Math.min(other.max, other.hp + 10)
          this.fx('heal', e, 1)
          e.skill = 3.55
        }
      }
    }
    e.trapped = blocked
    if (blocked) e.held += dt
    const charge = charging ? 3.1 : 1
    const step =
      e.push > 0 ? -Math.min(e.push, dt * 5) : e.stun || blocked ? 0 : cfg.speed * dt * charge * (1 - e.slow)
    if (step < 0) e.push = Math.max(0, e.push + step)
    let anchor = path.at(e.s, e.offset)
    if (step !== 0) {
      e.s = Math.max(0, e.s + step)
      e.left = path.length - e.s
      e.walk += Math.abs(step)
      e.moving = true
      const pos = path.at(e.s, e.offset)
      if (e.swing < 0.21) turn(e, pos, path.at(e.s + 0.3, e.offset), dt)
      e.x += pos.x - anchor.x
      e.z += pos.z - anchor.z
      anchor = pos
    }
    const spring = Math.min(1, dt * 4.8)
    e.x += (anchor.x - e.x) * spring
    e.z += (anchor.z - e.z) * spring
    this.closest = Math.min(this.closest, Math.max(0, e.left))
    if (e.left <= 0) {
      if (this.shields) {
        this.shields--
        this.fx('rescue', e)
        this.hurt(e, e.hp, 3)
        return
      }
      const eaten = Math.min(this.eggs, cfg.damage)
      this.lastThief = e.kind
      this.eggs -= eaten
      this.hit = 0.5
      e.hp = 0
      this.fx('stolen', this.level.home, eaten)
      if (!this.eggs) {
        e.down = 0.62
        this.state = 'lost'
        this.fx('lose', e)
      }
    }
  }
  private surpriseStep(dt: number) {
    const s = this.surprise
    if (!s) return
    const prior = s.age
    s.tick(dt)
    if (s.age >= s.duration) {
      this.surprise = undefined
      return
    }
    if (!s.visible) return
    if (prior < -EVENT_WARNING) this.fx('rumble', s.center)
    if (s.age < 0) return
    if (prior < 0)
      this.fx(s.kind === 'jungle' ? 'roll' : s.kind === 'lava' ? 'impact' : 'flood', s.center, s.radius)
    if (s.kind === 'lava' && prior >= 0) return
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.flying || dist(e, s.center) > s.radius + e.radius * 0.52) continue
      if (s.kind === 'bay') e.slow = 0.48
      if (s.hit.has(e.id)) continue
      s.hit.add(e.id)
      this.hurt(e, s.kind === 'lava' ? 48 : s.kind === 'jungle' ? 34 : 12, s.kind === 'bay' ? 1.1 : 2.2)
    }
    for (const d of this.dinos) {
      if (d.down || d.born || d.flying || dist(d, s.center) > s.radius + d.radius * 0.52) continue
      if (s.kind === 'lava' && d.squad.type === 6) continue
      if (s.kind === 'bay') d.wet = true
      if (s.hit.has(d.id)) continue
      s.hit.add(d.id)
      this.toss(d, s.center, s.kind === 'bay' ? 0.67 : 1.04, s.kind === 'lava' ? 1.55 : 0.73)
    }
  }
  private environment(dt: number) {
    if (this.state !== 'fight') return
    this.surpriseStep(dt)
    this.song -= dt
    if (this.song <= 0) {
      for (const singer of this.dinos) {
        if (singer.squad.type !== 7 || singer.down || singer.stun) continue
        for (const d of this.dinos) if (!d.down && dist(d, singer) < 3.6) d.hp = Math.min(d.max, d.hp + 8)
        this.fx('heal', singer)
      }
      this.song = 4
    }
    if (!this.map) return
    this.pulse -= dt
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
  private rememberPose(a: Actor) {
    a.prevX = a.x
    a.prevZ = a.z
    a.prevFacing = a.facing
    a.prevWalk = a.walk
  }
  tick(seconds: number) {
    const dt = seconds * TEMPO
    if (this.done || (this.state === 'break' && this.eggOptions.length)) return
    this.time += dt
    this.hit = decay(this.hit, dt)
    for (const d of this.drops) {
      d.ttl -= seconds
      d.age += seconds
    }
    this.drops = this.drops.filter((d) => d.ttl > 0)
    if (this.state === 'break') {
      this.wait = decay(this.wait, seconds)
      if (!this.wait) this.start()
    }
    // Pause just the entrance schedule at capacity. Late arrivals keep
    // their spacing instead of bursting out all at once as the pack clears.
    if (this.state === 'fight' && this.enemies.length < RAID_LIMIT) {
      this.clock += dt
      const wave = this.current.spawns
      while (this.sent < wave.length && wave[this.sent].t <= this.clock && this.enemies.length < RAID_LIMIT) {
        const { lane, kind } = wave[this.sent++]
        this.enter(lane, kind)
      }
    }
    for (const e of this.enemies) this.rememberPose(e)
    for (const d of this.dinos) this.rememberPose(d)
    for (const e of this.enemies) e.slow = 0
    for (const d of this.dinos) d.wet = false
    this.environment(seconds)
    this.rally = decay(this.rally, seconds)
    this.rallied = decay(this.rallied, seconds)
    if (!this.rallied) this.order = this.focus = undefined
    else if (this.focus && this.focus.hp > 0) this.order = at(this.focus)
    for (const s of this.squads) {
      if (s.type === 4 || s.type === 5) this.tower(s, dt)
      else this.production(s, seconds)
    }
    this.herd(seconds)
    for (const shot of this.shots) {
      shot.time -= dt
      if (shot.time <= 0 && shot.to.hp > 0)
        this.hurt(shot.to, shot.damage * (shot.to.kind === 'bull' ? 0.77 : 1), 0, 4)
    }
    this.shots = this.shots.filter((s) => s.to.hp > 0 && s.time > 0)
    for (const d of this.dinos) this.defend(d, dt)
    this.dinos = this.dinos.filter((d) => d.hp > 0 || d.down > 0)
    const blocks = new Map<Dino, number>()
    for (const e of this.enemies) {
      this.advance(e, dt, blocks)
      if (this.done) return
    }
    this.spacePack()
    this.enemies = this.enemies.filter((e) => e.hp > 0 || e.down > 0)
    if (this.state === 'fight' && this.sent === this.current.spawns.length && !this.enemies.length) {
      this.surprise = undefined
      this.order = this.focus = undefined
      this.rallied = 0
      if (this.wave === this.level.waves.length - 1) {
        for (const d of this.dinos) {
          d.down = 0
          d.hp = d.max
          d.stun = d.bubble = d.cheer = 0
          d.toss = undefined
          d.moving = false
          d.swing = 0
          d.hit = 0
        }
        for (const d of this.drops.slice()) this.collect(d)
        this.run = 0
        this.state = 'won'
        this.score += this.eggs * 100 + this.berries * 2
        this.fx('win', this.level.guards[0])
      } else {
        this.state = 'break'
        if (this.wave === 3) this.maxRank = 3
        this.berries += 15
        this.wait = 5
        for (const d of this.dinos) if (!d.down) d.hp = d.max
      }
    }
  }
}
