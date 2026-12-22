import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, World } from 'planck'
import type { Body, Contact, Fixture } from 'planck'
import { Level } from './level.ts'
import * as T from './tuning.ts'

const GROUND = 1
const TOY = 2
const WALKER = 4
const DEADLY = 8

export type Pt = { x: number; y: number }

/** Previous transform of a body, for smooth rendering between physics steps. */
type Tracked = { body: Body; px: number; py: number; pa: number }

/** The three little strokes. Everyone who reaches one hops. */
export type Mark = { id: number; x: number; y: number; hold: number; pulse: number; pad: boolean }

export type Walker = Tracked & {
  id: number
  alive: boolean
  grounded: boolean
  air: number
  /** Seconds since take-off, or -1 when not jumping. */
  jumpT: number
  mark: Mark | null
  usedMark: number
  usedPad: Mark | null
  stuck: number
  phase: number
  chomp: number
  squash: number
  deadFor: number
}

export type PropKind = 'box' | 'ball' | 'wrecker' | 'spikes' | 'tile' | 'plank' | 'spinner' | 'platform' | 'cage' | 'bomb' | 'saw'
export type Prop = Tracked & {
  kind: PropKind
  w: number
  h: number
  /** Leftmost and rightmost extent when created, for clean-up. */
  right: number
  pivot?: Pt
  /** Asleep until the crowd gets this close. */
  wakeAt?: number
  touched?: number
  /** Draw bridges lock flat once they have fallen. */
  lockAngle?: number
  /** Loose toys pop here, so they can never be shoved into the next scene and jam it. */
  limit?: number
  /** Cages: how many walkers are inside, and how many knocks they have taken. */
  holds?: number
  hits?: number
  /** Bombs: seconds left once lit. */
  fuse?: number
  /** Saws slide to and fro around x. */
  sweep?: { x: number; amp: number; speed: number; phase: number }
  spent?: boolean
}

/** Whoever hops through splits in two, as long as there are splits left. */
export type Hoop = { x: number; y: number; left: number; pulse: number }
/** Stretch of road on which the giant runs behind the crowd. */
export type Chase = { from: number; to: number }

export type Ground = { pts: Pt[]; capStart: boolean; capEnd: boolean }
export type Dot = { x: number; y: number; eaten: boolean }
export type Stray = { x: number; y: number; joined: boolean; /** Marching towards the crowd. */ vx?: number }
export type Puff = { x: number; y: number; t: number; big: boolean; size?: number }

export type SimEvent =
  | { type: 'jump'; leader: boolean; strength: number }
  | { type: 'pad' }
  | { type: 'land' }
  | { type: 'dot'; bank: number }
  | { type: 'join' }
  | { type: 'die'; left: number }
  | { type: 'bonk'; force: number }
  | { type: 'crack' }
  | { type: 'boom' }
  | { type: 'fuse' }
  | { type: 'roar' }
  | { type: 'gulp' }
  | { type: 'over' }

export type Phase = 'title' | 'play' | 'over'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export class Sim {
  phase: Phase
  time = 0
  camX = 0
  camY = 0
  pcamX = 0
  pcamY = 0
  startX = 0
  pace = 0
  steps = 0
  bank = 0
  overFor = 0
  shake = 0
  peak = T.START_CROWD

  walkers: Walker[] = []
  fallen: Walker[] = []
  props: Prop[] = []
  grounds: Ground[] = []
  marks: Mark[] = []
  dots: Dot[] = []
  strays: Stray[] = []
  puffs: Puff[] = []
  hoops: Hoop[] = []
  chases: Chase[] = []
  /** Snout of the giant, measured from the left edge of the screen. Far negative = not around. */
  giant = -5
  pgiant = -5
  gulp = 0
  giantY = 0
  private appetite = 0

  readonly world: World
  readonly level: Level
  readonly rnd: () => number
  readonly emit: (e: SimEvent) => void

  viewW = 20
  lead = 9

  private groundBody: Body
  private buffer = 0
  private held = false
  private liveMark: Mark | null = null
  private ids = 1
  private doomed = new Set<Walker>()
  private eaten = new Set<Walker>()
  private autoTap = 1.6

  constructor(phase: Phase, viewW: number, emit: (e: SimEvent) => void, rnd: () => number = Math.random) {
    this.phase = phase
    this.emit = emit
    this.rnd = rnd
    this.world = new World({ gravity: new Vec2(0, T.GRAVITY) })
    this.groundBody = this.world.createBody()
    this.setView(viewW)
    this.level = new Level(this)
    this.listen()

    const lead = this.lead
    for (let i = 0; i < T.START_CROWD; i++) this.addWalker(lead - i * this.spacing(T.START_CROWD), -T.RADIUS)
    this.level.fill()
  }

  /** The visible width decides how much of the queue and of the road ahead fits. */
  setView(w: number) {
    this.viewW = w
    this.lead = clamp(w * 0.47, 8.2, 11)
  }

  get distance() {
    return this.camX - this.startX
  }

  /** The queue bunches up to fit the screen, and to stay ahead of the giant. */
  private spacing(n: number) {
    const tail = Math.max(1.6, this.giant + 1.5)
    return Math.min(T.SPACING, (this.lead - tail) / Math.max(1, n - 1))
  }

  // ---- input -------------------------------------------------------------

  press() {
    this.held = true
    if (this.phase === 'title') {
      this.phase = 'play'
      this.startX = this.camX
      this.steps = 0
      this.level.begin()
    }
    this.buffer = T.BUFFER
  }

  release() {
    this.held = false
    this.liveMark = null
  }

  // ---- building blocks used by the level ----------------------------------

  addGround(pts: Pt[], capStart: boolean, capEnd: boolean) {
    this.groundBody.createFixture({
      shape: new Chain(pts.map((p) => new Vec2(p.x, p.y)), false),
      friction: 0.6,
      filterCategoryBits: GROUND,
      filterMaskBits: 0xffff,
    })
    this.grounds.push({ pts, capStart, capEnd })
  }

  addPlatform(x: number, y: number, w: number) {
    const body = this.world.createBody({ position: new Vec2(x + w / 2, y) })
    body.createFixture({
      shape: new Chain([new Vec2(-w / 2, 0), new Vec2(w / 2, 0)], false),
      filterCategoryBits: GROUND,
      filterMaskBits: 0xffff,
    })
    return this.track('platform', body, w, 0)
  }

  addBox(x: number, y: number, w: number, h: number, density: number, kind: PropKind = 'box') {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y) })
    body.createFixture({
      shape: new Box(w / 2, h / 2),
      density,
      friction: 0.45,
      restitution: 0.05,
      filterCategoryBits: TOY,
      filterMaskBits: 0xffff,
    })
    return this.track(kind, body, w, h)
  }

  addBall(x: number, y: number, r: number, density = 0.12) {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y), angularDamping: 0.2 })
    body.createFixture({
      shape: new Circle(r),
      density,
      friction: 0.5,
      restitution: 0.72,
      filterCategoryBits: TOY,
      filterMaskBits: 0xffff,
    })
    return this.track('ball', body, r * 2, r * 2)
  }

  addWrecker(x: number, y: number, rope: number, r: number, angle: number) {
    const body = this.world.createBody({
      type: 'dynamic',
      position: new Vec2(x + Math.sin(angle) * rope, y + Math.cos(angle) * rope),
      linearDamping: 0,
      angularDamping: 0,
      allowSleep: false,
    })
    body.createFixture({
      shape: new Circle(r),
      density: 3,
      filterCategoryBits: DEADLY,
      filterMaskBits: WALKER | TOY,
    })
    this.world.createJoint(new RevoluteJoint({}, this.groundBody, body, new Vec2(x, y)))
    const p = this.track('wrecker', body, r * 2, r * 2)
    p.pivot = { x, y }
    p.right = x + rope
    return p
  }

  addSpikes(x: number, y: number, n: number, w: number, h: number) {
    const body = this.world.createBody({ position: new Vec2(x, y) })
    for (let i = 0; i < n; i++) {
      // Slightly smaller than drawn: a near miss should be a miss.
      body.createFixture({
        shape: new Polygon([new Vec2(i * w + 0.16, 0), new Vec2((i + 1) * w - 0.16, 0), new Vec2((i + 0.5) * w, -h + 0.14)]),
        isSensor: true,
        filterCategoryBits: DEADLY,
        filterMaskBits: WALKER,
      })
    }
    const p = this.track('spikes', body, w * n, h)
    p.right = x + w * n
    return p
  }

  addCage(x: number, y: number, holds: number) {
    const p = this.addBox(x, y - 0.95, 2.1, 1.9, 0.5, 'cage')
    p.holds = holds
    p.hits = 0
    return p
  }

  addBomb(x: number, y: number) {
    const p = this.addBall(x, y - 0.5, 0.5, 0.5)
    p.kind = 'bomb'
    p.body.getFixtureList()?.setRestitution(0.1)
    return p
  }

  addSaw(x: number, y: number, amp: number, speed: number) {
    const body = this.world.createBody({ type: 'kinematic', position: new Vec2(x, y - 0.4) })
    body.createFixture({ shape: new Circle(0.62), isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('saw', body, 1.6, 1.6)
    p.sweep = { x, amp, speed, phase: this.rnd() * 6 }
    body.setPosition(new Vec2(x + amp * Math.sin(p.sweep.phase), y - 0.4))
    p.right = x + amp + 1
    return p
  }

  addSpinner(x: number, y: number, length: number, speed: number) {
    const p = this.addBox(x, y, length, 0.34, 0.6, 'spinner')
    p.body.createFixture({
      shape: new Box(0.17, length / 2),
      density: 0.6,
      filterCategoryBits: TOY,
      filterMaskBits: WALKER | TOY,
    })
    p.body.setSleepingAllowed(false)
    this.world.createJoint(
      new RevoluteJoint({ enableMotor: true, motorSpeed: speed, maxMotorTorque: 24 }, this.groundBody, p.body, new Vec2(x, y)),
    )
    p.pivot = { x, y }
    return p
  }

  pin(a: Prop | null, b: Prop | null, x: number, y: number, lower?: number, upper?: number) {
    this.world.createJoint(
      new RevoluteJoint(
        lower === undefined ? {} : { enableLimit: true, lowerAngle: lower, upperAngle: upper },
        a?.body ?? this.groundBody,
        b?.body ?? this.groundBody,
        new Vec2(x, y),
      ),
    )
  }

  addPad(x: number, y: number) {
    this.marks.push({ id: 0, x, y, hold: 0, pulse: 0, pad: true })
  }

  private track(kind: PropKind, body: Body, w: number, h: number): Prop {
    const p = body.getPosition()
    const prop: Prop = { kind, body, w, h, right: p.x + Math.max(w, h) / 2, px: p.x, py: p.y, pa: body.getAngle() }
    body.setUserData(prop)
    this.props.push(prop)
    return prop
  }

  addWalker(x: number, y: number, vy = 0) {
    const body = this.world.createBody({
      type: 'dynamic',
      position: new Vec2(x, y),
      fixedRotation: true,
      allowSleep: false,
      linearVelocity: new Vec2(this.pace, vy),
    })
    body.createFixture({
      shape: new Circle(T.RADIUS),
      density: 1,
      friction: 0,
      restitution: 0,
      filterCategoryBits: WALKER,
      filterMaskBits: GROUND | TOY | DEADLY,
    })
    const w: Walker = {
      id: this.ids++, body, px: x, py: y, pa: 0,
      alive: true, grounded: false, air: 0, jumpT: -1, mark: null, usedMark: 0, usedPad: null,
      stuck: 0, phase: this.rnd() * 6, chomp: 0, squash: 0, deadFor: 0,
    }
    body.setUserData(w)
    this.walkers.push(w)
    this.peak = Math.max(this.peak, this.walkers.length)
    return w
  }

  private lastMarkId = 0

  // ---- contacts ------------------------------------------------------------

  private static pair(c: Contact): { w: Walker; other: Fixture } | null {
    const a = c.getFixtureA()
    const b = c.getFixtureB()
    if (a.getFilterCategoryBits() === WALKER) return { w: a.getBody().getUserData() as Walker, other: b }
    if (b.getFilterCategoryBits() === WALKER) return { w: b.getBody().getUserData() as Walker, other: a }
    return null
  }

  private listen() {
    this.world.on('begin-contact', (c) => {
      const hit = Sim.pair(c)
      if (!hit) return
      if (hit.other.getFilterCategoryBits() === DEADLY) {
        this.doomed.add(hit.w)
        return
      }
      const prop = hit.other.getBody().getUserData() as Prop | null
      if (!prop) return
      if (prop.kind === 'tile' && prop.touched === undefined) {
        prop.touched = 0
        this.emit({ type: 'crack' })
      } else if (prop.kind === 'bomb') {
        if (prop.fuse === undefined) {
          prop.fuse = 0.75
          this.emit({ type: 'fuse' })
        }
      } else if (prop.kind === 'cage') {
        prop.hits = (prop.hits ?? 0) + 1
        this.emit({ type: 'bonk', force: 0.8 })
      } else if (prop.kind === 'box' || prop.kind === 'ball' || prop.kind === 'spinner') {
        const v = Vec2.sub(hit.w.body.getLinearVelocity(), prop.body.getLinearVelocity()).length()
        if (v > 4) this.emit({ type: 'bonk', force: Math.min(1, v / 14) })
      }
    })
    // Floating platforms can be jumped through from below.
    this.world.on('pre-solve', (c) => {
      const hit = Sim.pair(c)
      const prop = hit?.other.getBody().getUserData() as Prop | null | undefined
      if (hit && prop?.kind === 'platform') {
        const feet = hit.w.body.getPosition().y + T.RADIUS
        if (feet > prop.body.getPosition().y + 0.14) c.setEnabled(false)
      }
    })
  }

  private sense(w: Walker) {
    let grounded = false
    let blocked = false
    for (let e = w.body.getContactList(); e; e = e.next ?? null) {
      const c = e.contact
      if (!c.isTouching() || !c.isEnabled() || c.getFixtureA().isSensor() || c.getFixtureB().isSensor()) continue
      const m = c.getWorldManifold(null)
      if (!m) continue
      const s = c.getFixtureA().getBody() === w.body ? 1 : -1
      if (m.normal.y * s > 0.45) grounded = true
      else if (m.normal.x * s > 0.5) blocked = true
    }
    return { grounded, blocked }
  }

  // ---- the crowd -------------------------------------------------------------

  /** Front-most walker that can still react; one that was flung into the sky does not count. */
  get leader(): Walker | undefined {
    return this.walkers.find((w) => w.air < 1.15) ?? this.walkers[0]
  }

  private jump(w: Walker, mark: Mark) {
    const power = mark.pad ? T.PAD_JUMP : T.JUMP
    w.body.setLinearVelocity(new Vec2(this.pace, -power))
    w.jumpT = 0
    w.mark = mark
    w.grounded = false
    w.air = T.COYOTE
    w.squash = -1
    mark.pulse = 1
    if (mark.pad) w.usedPad = mark
    else w.usedMark = mark.id
  }

  private think(w: Walker, i: number, n: number, dt: number) {
    const pos = w.body.getPosition()
    const vel = w.body.getLinearVelocity()
    const { grounded, blocked } = this.sense(w)
    const wasAir = w.air

    w.grounded = grounded && (w.jumpT < 0 || w.jumpT > 0.08)
    if (w.grounded) {
      if (wasAir > 0.3) {
        w.squash = 1
        if (i < 6) this.emit({ type: 'land' })
      }
      w.air = 0
      w.jumpT = -1
      w.mark = null
    } else {
      w.air += dt
      if (w.jumpT >= 0) w.jumpT += dt
    }

    // Followers copy the leader's jump, including how long the button was held.
    if (w.grounded) {
      for (const m of this.marks) {
        if (pos.x < m.x || pos.x > m.x + (m.pad ? 1.4 : 0.9)) continue
        if (m.pad ? w.usedPad !== m : m.id > w.usedMark) {
          this.jump(w, m)
          if (m.pad) this.emit({ type: 'pad' })
          else this.emit({ type: 'jump', leader: false, strength: 1 - i / n })
          break
        }
      }
    }
    // While the button is still down the jump is open-ended; afterwards its length is known.
    // (The leader's clock is one tick ahead of everyone else's, because the button is read before this.)
    const live = w.mark !== null && w.mark === this.liveMark
    const hold = live ? T.HOLD_MAX + dt : Math.min(w.mark?.hold ?? 0, T.HOLD_MAX)
    const floating = w.mark && !w.mark.pad && w.jumpT >= 0 && w.jumpT < hold
    w.body.setGravityScale(floating ? T.HOLD_GRAVITY : 1)

    // Impatient little hops when something is in the way.
    w.stuck = blocked && vel.x < this.pace * 0.35 ? w.stuck + dt : 0
    if (w.stuck > 0.22 && w.grounded) {
      w.body.setLinearVelocity(new Vec2(vel.x, -8))
      w.jumpT = 0
      w.stuck = 0
      w.squash = -0.6
    }

    const slot = this.camX + this.lead - i * this.spacing(n)
    const want = this.pace + clamp((slot - pos.x) * 2.2, -2.5, 3.6)
    const maxStep = (w.grounded ? 60 : 16) * dt
    const push = clamp(want - vel.x, -maxStep, maxStep) * w.body.getMass()
    w.body.applyLinearImpulse(new Vec2(push, 0), pos, true)

    w.phase += (w.grounded ? Math.max(2, vel.x) : 2) * dt * 2.7
    w.chomp = Math.max(0, w.chomp - dt * 5)
    w.squash *= Math.exp(-dt * 11)

    for (const d of this.dots) {
      if (!d.eaten && Math.abs(d.x - pos.x) < 0.72 && Math.abs(d.y - pos.y) < 0.8) {
        d.eaten = true
        w.chomp = 1
        this.eat(w)
      }
    }
    for (const s of this.strays) {
      if (!s.joined && Math.abs(s.x - pos.x) < 0.95 && Math.abs(s.y - T.RADIUS - pos.y) < 1.1) {
        s.joined = true
        this.recruit(s.x, s.y - T.RADIUS)
      }
    }

    for (const h of this.hoops) {
      const next = pos.x + vel.x * dt
      if (h.left > 0 && pos.x < h.x && next >= h.x && Math.abs(pos.y - h.y) < 1.3) {
        h.left--
        h.pulse = 1
        this.recruit(next + 0.15, pos.y, vel.y - 1.5, w)
      }
    }

    if (this.appetite > 0 && this.giant > -1 && pos.x < this.camX + this.giant) {
      // Once full it drops back: a stumble costs a chunk of the crowd, never all of it.
      if (--this.appetite === 0) this.chases.shift()
      this.eaten.add(w)
      this.doomed.add(w)
    }
    if (pos.y > this.level.baseline(pos.x) + 2.7 || pos.x < this.camX - 2) this.doomed.add(w)
  }

  private eat(by: Walker) {
    this.bank++
    this.emit({ type: 'dot', bank: this.bank })
    if (this.bank < T.DOTS_PER_WALKER) return
    this.bank = 0
    const p = by.body.getPosition()
    this.recruit(p.x, p.y, by.grounded ? -5 : by.body.getLinearVelocity().y, by)
  }

  /** Split off from a parent, the newcomer finishes the same jump; otherwise it hops in on its own. */
  private recruit(x: number, y: number, vy = -9, parent?: Walker, quiet = false) {
    if (this.walkers.length >= T.MAX_CROWD) {
      this.steps += 100
      return
    }
    const w = this.addWalker(x, y, vy)
    w.jumpT = 0
    if (parent) {
      w.jumpT = parent.grounded ? 0 : parent.jumpT
      w.mark = parent.grounded ? null : parent.mark
      w.usedMark = parent.usedMark
      w.usedPad = parent.usedPad
      w.air = parent.air
    }
    if (!quiet) this.puffs.push({ x, y, t: 0, big: false })
    this.emit({ type: 'join' })
  }

  private kill(w: Walker) {
    if (!w.alive) return
    w.alive = false
    this.walkers.splice(this.walkers.indexOf(w), 1)
    this.fallen.push(w)
    const p = w.body.getPosition()
    const v = w.body.getLinearVelocity()
    for (let f = w.body.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: WALKER, maskBits: 0 })
    w.body.setGravityScale(1)
    w.body.setFixedRotation(false)
    w.body.setAngularVelocity((this.rnd() - 0.5) * 22)
    const fell = p.y > this.level.baseline(p.x) + 1
    w.body.setLinearVelocity(fell ? new Vec2(v.x * 0.5, -9) : new Vec2(this.pace * 0.55 + (this.rnd() - 0.5) * 4, -14))
    if (this.eaten.delete(w)) {
      // Straight down the hatch: nothing left to peel off the wall.
      w.deadFor = 99
      this.gulp = 1
      this.emit({ type: 'gulp' })
    }
    this.puffs.push({ x: Math.max(p.x, this.camX + 0.3), y: p.y, t: 0, big: true })
    this.shake = Math.min(1, this.shake + 0.45)
    this.emit({ type: 'die', left: this.walkers.length })
    if (this.walkers.length === 0) {
      this.phase = 'over'
      this.emit({ type: 'over' })
    }
  }

  // ---- one tick -----------------------------------------------------------------

  step() {
    const dt = T.DT
    this.time += dt
    for (const list of [this.walkers, this.fallen, this.props]) {
      for (const t of list) {
        const p = t.body.getPosition()
        t.px = p.x
        t.py = p.y
        t.pa = t.body.getAngle()
      }
    }
    this.pcamX = this.camX
    this.pcamY = this.camY
    this.pgiant = this.giant

    if (this.phase === 'over') {
      this.overFor += dt
      this.pace *= Math.exp(-dt * 2.5)
    } else {
      this.pace = this.phase === 'title' ? 5 : Math.min(T.paceAt(this.distance), this.pace + dt * 2)
    }
    this.camX += this.pace * dt
    this.camY += (this.level.baseline(this.camX + this.lead) - this.camY) * (1 - Math.exp(-dt * 2.6))
    if (this.phase === 'play') this.steps += this.pace * dt * this.walkers.length

    if (this.phase === 'title') this.attract(dt)
    this.chase(dt)
    this.level.fill()

    this.walkers.sort((a, b) => b.body.getPosition().x - a.body.getPosition().x)
    this.buffer -= dt
    const lead = this.leader
    if (this.buffer > 0 && lead && (lead.grounded || (lead.air < T.COYOTE && lead.jumpT < 0))) {
      const p = lead.body.getPosition()
      const mark: Mark = { id: ++this.lastMarkId, x: p.x, y: p.y + T.RADIUS, hold: 0, pulse: 1, pad: false }
      this.marks.push(mark)
      this.liveMark = this.held ? mark : null
      this.buffer = 0
      this.jump(lead, mark)
      this.emit({ type: 'jump', leader: true, strength: 1 })
    }
    if (this.liveMark && this.held) this.liveMark.hold += dt

    const n = this.walkers.length
    this.walkers.forEach((w, i) => this.think(w, i, n, dt))
    this.updateProps(dt)
    this.world.step(dt, 8, 4)
    this.settle(dt)
    for (const w of this.doomed) this.kill(w)
    this.doomed.clear()
    this.tidy(dt)
  }

  /** On the title screen the procession hops by itself. */
  private attract(dt: number) {
    this.autoTap -= dt
    if (this.autoTap < 0) {
      this.autoTap = 2.4
      this.buffer = T.BUFFER
    }
  }

  private chase(dt: number) {
    const front = this.camX + this.lead
    const on = this.phase === 'play' && this.chases.some((c) => front > c.from && front < c.to)
    if (on && this.giant <= -4.5) {
      this.appetite = Math.max(3, Math.round(this.walkers.length * 0.4))
      this.emit({ type: 'roar' })
      this.shake = 1
    }
    const goal = on ? this.lead * 0.27 + Math.sin(this.time * 2.6) * 0.35 : -5
    this.giant += clamp(goal - this.giant, -7 * dt, 4 * dt)
    this.gulp = Math.max(0, this.gulp - dt * 4)
    this.giantY += (this.level.baseline(this.camX + this.giant) - this.giantY) * (1 - Math.exp(-dt * 12))
  }

  /** Bombs and cages go off after the physics step, when bodies may be created again. */
  private settle(dt: number) {
    for (const p of this.props) {
      const q = p.body.getPosition()
      const loose = p.kind === 'box' || p.kind === 'ball' || p.kind === 'bomb' || p.kind === 'cage'
      if (loose && !p.spent && this.giant > -1 && q.x < this.camX + this.giant - 0.6) {
        // The giant tramples whatever the crowd left standing.
        p.spent = true
        this.puffs.push({ x: q.x, y: q.y, t: 0, big: true })
        this.emit({ type: 'crack' })
        continue
      }
      if (p.kind === 'bomb') {
        if (p.limit !== undefined && q.x > p.limit) p.fuse ??= 0
        if (p.fuse !== undefined && (p.fuse -= dt) <= 0) this.explode(p, q.x, q.y)
      } else if (p.kind === 'cage' && ((p.hits ?? 0) >= 3 || (p.limit !== undefined && q.x > p.limit))) {
        this.open(p, q.x, q.y)
      }
    }
  }

  private open(p: Prop, x: number, y: number) {
    if (p.spent) return
    p.spent = true
    this.puffs.push({ x, y, t: 0, big: true, size: 1.6 })
    this.emit({ type: 'crack' })
    const n = p.holds ?? 0
    for (let i = 0; i < n; i++) this.recruit(x + (i / Math.max(1, n - 1) - 0.5) * 1.6, y, -7 - this.rnd() * 6, undefined, true)
  }

  private explode(p: Prop, x: number, y: number) {
    if (p.spent) return
    p.spent = true
    this.shake = 1
    this.puffs.push({ x, y, t: 0, big: true, size: 2.1 })
    this.emit({ type: 'boom' })
    for (const w of this.walkers) {
      const q = w.body.getPosition()
      const d = Math.hypot(q.x - x, q.y - y)
      if (d < 1.9) this.doomed.add(w)
      else if (d < 3.4) w.body.setLinearVelocity(new Vec2(this.pace, -9))
    }
    for (const o of this.props) {
      if (o === p || o.spent) continue
      const q = o.body.getPosition()
      const d = Math.hypot(q.x - x, q.y - y)
      if (d > 4.5) continue
      if (o.kind === 'bomb') o.fuse = Math.min(o.fuse ?? 1, 0.12)
      else if (o.kind === 'cage') this.open(o, q.x, q.y)
      else if (o.kind === 'tile') o.touched ??= 0.5
      else if (o.kind === 'box' || o.kind === 'ball') {
        const k = (o.body.getMass() * 15 * (1 - d / 4.6)) / (d || 1)
        o.body.applyLinearImpulse(new Vec2((q.x - x) * k, (q.y - y) * k - o.body.getMass() * 5), new Vec2(q.x, q.y + 0.1), true)
      }
    }
  }

  private updateProps(dt: number) {
    for (const s of this.strays) if (s.vx && s.x < this.camX + this.viewW + 1) s.x += s.vx * dt
    for (const p of this.props) {
      if (p.sweep) {
        const s = p.sweep
        const v = s.amp * s.speed * Math.cos(this.time * s.speed + s.phase)
        // Steer towards the exact spot, so rounding never lets a saw drift.
        const at = s.x + s.amp * Math.sin(this.time * s.speed + s.phase)
        p.body.setLinearVelocity(new Vec2(v + (at - p.body.getPosition().x) * 10, 0))
        p.body.setAngularVelocity(9)
      }
      if (p.wakeAt !== undefined && this.camX + this.lead > p.wakeAt) {
        p.wakeAt = undefined
        p.body.setDynamic()
        p.body.setAwake(true)
      }
      if (p.touched !== undefined) {
        const before = p.touched
        p.touched += dt
        if (before < 0.7 && p.touched >= 0.7) {
          p.body.setDynamic()
          p.body.setAngularVelocity((this.rnd() - 0.5) * 3)
        }
      }
      if (p.lockAngle !== undefined && p.body.getAngle() >= p.lockAngle - 0.02) {
        p.body.setStatic()
        p.lockAngle = undefined
        this.shake = Math.min(1, this.shake + 0.25)
        this.emit({ type: 'bonk', force: 1 })
      }
    }
  }

  private tidy(dt: number) {
    const edge = this.camX - 4
    const gone = (t: Tracked) => {
      this.world.destroyBody(t.body)
      return false
    }
    this.shake = Math.max(0, this.shake - dt * 2.2)
    this.props = this.props.filter((p) => {
      const q = p.body.getPosition()
      if (p.spent) return gone(p)
      if ((p.kind === 'box' || p.kind === 'ball') && p.limit !== undefined && q.x + p.w / 2 > p.limit) {
        this.puffs.push({ x: q.x, y: q.y, t: 0, big: p.w > 0.6 })
        this.emit({ type: 'crack' })
        return gone(p)
      }
      return (Math.max(q.x + p.w, p.right) > edge && q.y < this.camY + 40) || gone(p)
    })
    for (const w of this.fallen) w.deadFor += dt
    this.fallen = this.fallen.filter((w) => w.deadFor < 2.6 || gone(w))
    for (const m of this.marks) m.pulse *= Math.exp(-dt * 7)
    this.marks = this.marks.filter((m) => m.x > edge)
    this.dots = this.dots.filter((d) => !d.eaten && d.x > edge)
    this.strays = this.strays.filter((s) => !s.joined && s.x > edge)
    for (const h of this.hoops) h.pulse *= Math.exp(-dt * 7)
    this.hoops = this.hoops.filter((h) => h.x > edge && (h.left > 0 || h.pulse > 0.05))
    this.chases = this.chases.filter((c) => c.to > this.camX)
    for (const p of this.puffs) p.t += dt
    this.puffs = this.puffs.filter((p) => p.t < 0.4)

    const first = this.grounds[0]
    if (first && first.pts[first.pts.length - 1].x < edge - 4) {
      this.grounds.shift()
      let last: Fixture | null = null
      for (let f = this.groundBody.getFixtureList(); f; f = f.getNext()) last = f
      if (last) this.groundBody.destroyFixture(last)
    }
  }
}
