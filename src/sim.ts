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

export type PropKind = 'box' | 'ball' | 'wrecker' | 'spikes' | 'tile' | 'plank' | 'spinner' | 'platform'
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
}

export type Ground = { pts: Pt[]; capStart: boolean; capEnd: boolean }
export type Dot = { x: number; y: number; eaten: boolean }
export type Stray = { x: number; y: number; joined: boolean }
export type Puff = { x: number; y: number; t: number; big: boolean }

export type SimEvent =
  | { type: 'jump'; leader: boolean; strength: number }
  | { type: 'pad' }
  | { type: 'land' }
  | { type: 'dot'; bank: number }
  | { type: 'join' }
  | { type: 'die'; left: number }
  | { type: 'bonk'; force: number }
  | { type: 'crack' }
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

  private spacing(n: number) {
    return Math.min(T.SPACING, (this.lead - 1.6) / Math.max(1, n - 1))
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
      alive: true, grounded: false, air: 0, jumpT: -1, mark: null, usedMark: this.lastMarkId, usedPad: null,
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
        if (pos.x < m.x || pos.x > m.x + 0.9) continue
        if (m.pad ? w.usedPad !== m : m.id > w.usedMark) {
          this.jump(w, m)
          if (m.pad) this.emit({ type: 'pad' })
          else this.emit({ type: 'jump', leader: false, strength: 1 - i / n })
          break
        }
      }
    }
    const floating = w.mark && !w.mark.pad && w.jumpT >= 0 && w.jumpT < Math.min(w.mark.hold, T.HOLD_MAX)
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

    if (pos.y > this.level.baseline(pos.x) + 2.7 || pos.x < this.camX - 2) this.doomed.add(w)
  }

  private eat(by: Walker) {
    this.bank++
    this.emit({ type: 'dot', bank: this.bank })
    if (this.bank < T.DOTS_PER_WALKER) return
    this.bank = 0
    const p = by.body.getPosition()
    this.recruit(p.x - 0.1, p.y - 0.2)
  }

  private recruit(x: number, y: number) {
    if (this.walkers.length >= T.MAX_CROWD) {
      this.steps += 100
      return
    }
    const w = this.addWalker(x, y, -9)
    w.jumpT = 0
    this.puffs.push({ x, y, t: 0, big: false })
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

  private updateProps(dt: number) {
    for (const p of this.props) {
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
      if (p.limit !== undefined && q.x + p.w / 2 > p.limit) {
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
