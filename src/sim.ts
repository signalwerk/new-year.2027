import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, World } from 'planck'
import type { Body, Contact, Fixture } from 'planck'
import { Level, roadY } from './level.ts'
import * as T from './tuning.ts'

const GROUND = 1
const TOY = 2
const WALKER = 4
const DEADLY = 8

export type Pt = { x: number; y: number }

/** Previous transform of a body, for smooth rendering between physics steps. */
type Tracked = { body: Body; px: number; py: number; pa: number }

/** The three little strokes. Everyone who reaches one hops. */
export type Mark = { id: number; x: number; y: number; pulse: number; pad: boolean; lane: Lane; /** On a ceiling. */ flip: boolean; /** Left by a passed-on hop: only to look at, nobody else hops from it. */ relay?: boolean; /** Made right after the one in front was lost: everybody pays attention, nobody is sloppy. */ exact?: boolean }

/** 1 = on the high road (or on a platform), 2 = on the middle one of three, 0 = everywhere else. Each road has its own front-runner. */
export type Lane = 0 | 1 | 2
/** A divider: every other walker is sent up, the rest down, until the roads meet again. */
export type Split = { from: number; to: number; y: number; up: number; down: number; ramp: number; next: Lane; /** The high road is a ceiling, walked upside down. */ flip: boolean
  /** Nobody is sent anywhere: only a hop into a gravity button leads up, and only another one back down. */
  gate?: boolean
  /** Where the ceiling begins and ends, if that is not the whole stretch. */
  roof?: [number, number]
  /** A third road runs straight on between the two. */
  mid?: boolean
  /** Only this many are sent down, everybody else goes up. */
  cap?: number
  /** Ups and downs of the low road. */
  bend?: (x: number) => number
  /** Where there is no road, per lane. */
  holes?: Record<Lane, [number, number][]> }
/** Part of the crowd travels as one: in a cart, or merged into one big walker. One hop moves them all, one mistake loses them all. */
export type Ride = {
  kind: 'cart' | 'big'; from: number; to: number; seats: number; lane: Lane
  state: 'waiting' | 'on' | 'over'
  members: Walker[]
  /** Front wheel (or soles), and where it was a step ago. */
  x: number; y: number; px: number; py: number; vx: number; vy: number
  grounded: boolean; air: number; jumpT: number; squash: number; grow: number; phase: number
}
/** A black bird that carries part of the crowd off in a cage. It dips wherever the road says so: knock the cage then. */
type Theft = { from: number; dips: number[]; t: number; held: number; hits: number; cool: number; state: 'waiting' | 'swoop' | 'hover' | 'away'; at: number }
/** Stretch that needs a wider view. */
export type Wide = { from: number; to: number; zoom: number }
/** Stretch where everybody floats. */
export type Zone = { from: number; to: number; y: number; /** Only on this road. */ lane?: Lane }
/** Black creatures. They trade one for one; landing on top beats them, unless they wear spikes. */
export type Foe = { speed: number; spiky?: boolean; /** Birds leave once they have caught someone. */ full?: boolean }

export type Walker = Tracked & {
  id: number
  alive: boolean
  grounded: boolean
  air: number
  /** Seconds since take-off, or -1 when not jumping. */
  jumpT: number
  /** Newest strokes already hopped from, per lane. */
  used: [number, number, number]
  ride: Ride | null
  lane: Lane
  split: Split | null
  /** 1 on the ground, -1 on a ceiling. `turn` follows, for drawing. */
  dir: 1 | -1
  turn: number
  usedPad: Mark | null
  /** When a passed-on hop reaches this walker, or -1. */
  relayAt: number
  /** Until then the danger behind the relay cannot catch it. */
  safeTill: number
  /** Last time it hopped straight from a tap. */
  tappedAt: number
  stuck: number
  phase: number
  chomp: number
  squash: number
  deadFor: number
}

export type PropKind = 'box' | 'ball' | 'wrecker' | 'spikes' | 'tile' | 'plank' | 'spinner' | 'platform' | 'cage' | 'bomb' | 'saw' | 'slab' | 'teeth' | 'grunt' | 'bird' | 'catapult' | 'bell' | 'gate' | 'roller' | 'trap' | 'snapper' | 'thief'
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
  /** Only matters to walkers on this road. */
  lane?: Lane
  foe?: Foe
  /** Bombs: goes off on impact, and how far the road breaks. */
  live?: boolean
  crater?: number
  /** Bridges: a missing plank, only the rope is left. */
  rope?: boolean
  bridge?: { b: Bridge; i: number }
  /** Teeth that grow from a ceiling need no threads. */
  rooted?: boolean
  /** Catapults and bells: 1 right after they were used, fading. */
  snap?: number
  /** Rollers: how fast they come. */
  speed?: number
  /** Traps: seconds since somebody stepped on them. Up after TRAP_DELAY. */
  sprung?: number
  /** Snappers: where the road is, and where in its leap it is. */
  leap?: { y: number; phase: number; full: boolean }
  theft?: Theft
  /** Bells: the gate they open. */
  gate?: Prop
}
/** Hanging bridges sag and sway with whoever walks on them. */
type Bridge = { x: number; y: number; n: number; load: number; now: number }

/** Something that goes down the line one by one. While it does, a tap belongs to the next one in its way. */
type Menace = { x: number; speed: number; lane: Lane; till: number }

/** Whoever hops through splits in two, as long as there are splits left. */
/** Hop into it and gravity points the way of its arrow. */
export type Switch = { x: number; y: number; up: boolean; pulse: number }
/** Splinters of whatever just broke. Only to look at. */
export type Shard = { x: number; y: number; vx: number; vy: number; a: number; spin: number; t: number }
export type Hoop = { x: number; y: number; left: number; pulse: number }
/** Stretch of road on which the giant runs behind the crowd. */
export type Chase = { from: number; to: number }

export type Ground = { pts: Pt[]; capStart: boolean; capEnd: boolean; flip: boolean }
export type Dot = { x: number; y: number; eaten: boolean }
export type Stray = { x: number; y: number; joined: boolean; /** Marching towards the crowd. */ vx?: number; /** Floats at hopping height until somebody pops it. */ bubble?: boolean; /** Stands on the ceiling. */ flip?: boolean }
export type Puff = { x: number; y: number; t: number; big: boolean; size?: number }

export type SimEvent =
  | { type: 'jump'; leader: boolean; strength: number }
  | { type: 'relay'; first: boolean }
  | { type: 'ride'; kind: 'cart' | 'big'; on: boolean }
  | { type: 'snatch' }
  | { type: 'knock'; hits: number }
  | { type: 'double' }
  | { type: 'gravity'; up: boolean }
  | { type: 'stolen'; count: number }
  | { type: 'fling' }
  | { type: 'ding' }
  | { type: 'pop' }
  | { type: 'snap' }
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
  | { type: 'stomp' }
  | { type: 'flip'; up: boolean }
  | { type: 'over' }

export type Phase = 'title' | 'play' | 'over'

/** The first few get across a trap before it springs. */
export const TRAP_DELAY = 0.22
/** The same walker is always equally wrong about the same hop. -1 to 1. */
const whim = (a: number, b: number) => {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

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
  switches: Switch[] = []
  shards: Shard[] = []
  chases: Chase[] = []
  splits: Split[] = []
  zones: Zone[] = []
  rides: Ride[] = []
  wides: Wide[] = []
  /** Below 1 the camera has stepped back. */
  zoom = 1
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
  /** Lead without the extra road a long queue takes up. */
  private near = 9
  private grow = 0

  private groundBody: Body
  private buffer = 0
  /** Lanes that already hopped for the current tap. */
  private answered = new Set<Lane>()
  /** Lanes on which it was passed on to the next one in danger. */
  private passed = new Set<Lane>()
  private clashes: { w: Walker; foe: Prop; vy: number }[] = []
  private snatched = new Set<Walker>()
  private lift = 0
  private ids = 1
  private doomed = new Set<Walker>()
  private menaces: Menace[] = []
  private crushed = new Set<Prop>()
  /** Where and when each road last lost somebody. */
  private losses = [{ x: 0, at: -9 }, { x: 0, at: -9 }, { x: 0, at: -9 }]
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
    this.near = clamp(w * 0.47, 8.2, 11)
    this.lead = this.near + this.grow
  }

  get distance() {
    return this.camX + this.grow - this.startX
  }

  /** Right edge of the normal view. What moves by itself starts moving when it gets here. */
  get right() {
    return this.camX + this.viewW + this.grow
  }
  /** Road between the front-runner and that edge. */
  get ahead() {
    return this.viewW - this.near
  }

  /** A long queue needs more road: the camera falls back, the front keeps its pace. */
  private stretch(dt: number) {
    const goal = this.phase === 'over' ? this.grow : clamp((this.walkers.length - T.START_CROWD) * 0.24, 0, T.STRETCH)
    const step = clamp(goal - this.grow, -1.2 * dt, 1.2 * dt)
    this.grow += step
    this.lead = this.near + this.grow
    this.camX -= step
  }

  /** The queue bunches up to fit the screen, and to stay ahead of the giant. */
  private spacing(n: number) {
    const tail = Math.max(1.6, this.giant + 2)
    return Math.min(T.SPACING, (this.lead - tail) / Math.max(1, n - 1))
  }

  // ---- input -------------------------------------------------------------

  press() {
    if (this.phase === 'title') {
      this.phase = 'play'
      this.startX = this.camX
      this.steps = 0
      this.level.begin()
    }
    this.buffer = T.BUFFER
    this.answered.clear()
    this.passed.clear()
  }

  // ---- building blocks used by the level ----------------------------------

  addGround(pts: Pt[], capStart: boolean, capEnd: boolean, lane?: Lane, flip = false) {
    this.groundBody.createFixture({
      userData: lane,
      shape: new Chain(pts.map((p) => new Vec2(p.x, p.y)), false),
      friction: 0.6,
      filterCategoryBits: GROUND,
      filterMaskBits: 0xffff,
    })
    this.grounds.push({ pts, capStart, capEnd, flip })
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

  /** Spikes that hang from above, tips at y. */
  addTeeth(x: number, y: number, n: number, w = 0.85, h = 1) {
    const body = this.world.createBody({ position: new Vec2(x, y) })
    for (let i = 0; i < n; i++) {
      body.createFixture({
        shape: new Polygon([new Vec2(i * w + 0.16, -h), new Vec2((i + 1) * w - 0.16, -h), new Vec2((i + 0.5) * w, -0.14)]),
        isSensor: true,
        filterCategoryBits: DEADLY,
        filterMaskBits: WALKER,
      })
    }
    const p = this.track('teeth', body, w * n, h)
    p.right = x + w * n
    return p
  }

  addGrunt(x: number, y: number, speed = 0.6, spiky = false) {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y - T.RADIUS), fixedRotation: true })
    body.createFixture({ shape: new Circle(T.RADIUS), density: 0.3, friction: 0, filterCategoryBits: DEADLY, filterMaskBits: GROUND | TOY })
    body.createFixture({ shape: new Circle(0.44), density: 0, isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('grunt', body, 1, 1)
    p.foe = { speed, spiky }
    return p
  }

  addBird(x: number, y: number, speed: number) {
    const body = this.world.createBody({ type: 'kinematic', position: new Vec2(x, y) })
    body.createFixture({ shape: new Circle(0.42), isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('bird', body, 1.4, 1)
    p.foe = { speed }
    return p
  }

  /** Rolls towards the crowd and through it. The longer the queue, the earlier the hop has to be. */
  addRoller(x: number, y: number, speed: number, r: number) {
    const body = this.world.createBody({ type: 'dynamic', position: new Vec2(x, y - r), fixedRotation: true })
    body.createFixture({ shape: new Circle(r), density: 1, friction: 0, filterCategoryBits: DEADLY, filterMaskBits: GROUND })
    body.createFixture({ shape: new Circle(r - 0.1), density: 0, isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('roller', body, r * 2, r * 2)
    p.speed = speed
    return p
  }

  /** Spikes that lie in wait: whoever steps on them sets them off for those behind. */
  addTrap(x: number, y: number, n: number) {
    const p = this.track('trap', this.world.createBody({ position: new Vec2(x, y) }), n * 0.85, 1)
    p.right = x + p.w
    return p
  }

  /** Lives in a pit and leaps for whoever crosses too low, one at a time. */
  addSnapper(x: number, y: number) {
    const body = this.world.createBody({ type: 'kinematic', position: new Vec2(x, y + 2) })
    body.createFixture({ shape: new Circle(0.48), isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('snapper', body, 1.2, 1.2)
    p.leap = { y, phase: this.rnd() * 6, full: false }
    return p
  }

  addRide(kind: Ride['kind'], from: number, to: number, seats: number) {
    this.rides.push({
      kind, from, to, seats, lane: 0, state: 'waiting', members: [],
      x: from, y: 0, px: from, py: 0, vx: 0, vy: 0, grounded: true, air: 0, jumpT: -1, squash: 0, grow: 0, phase: 0,
    })
  }

  /** Swoops in once the front passes `from`. Two strangers already sit in its cage. */
  addThief(from: number, y: number, dips: number[]) {
    const p = this.track('thief', this.world.createBody({ type: 'kinematic', position: new Vec2(from + 40, y - 14) }), 2.6, 2)
    p.theft = { from, dips, t: 0, held: 2, hits: 0, cool: 0, state: 'waiting', at: from }
    p.right = dips[dips.length - 1] + 30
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

  /** Land in the spoon and off you go. Marching across does nothing. */
  addCatapult(x: number, y: number, w: number, lane: Lane) {
    const p = this.track('catapult', this.world.createBody({ position: new Vec2(x, y) }), w, 1)
    p.right = x + w + 1
    p.lane = lane
    p.snap = 0
    return p
  }

  /** Solid black and too tall to hop, until its bell rings or enough walkers have run into it. */
  addGate(x: number, y: number, lane: Lane) {
    const body = this.world.createBody({ position: new Vec2(x, y - 1.95) })
    body.createFixture({ shape: new Box(0.3, 1.95), isSensor: true, filterCategoryBits: DEADLY, filterMaskBits: WALKER })
    const p = this.track('gate', body, 0.9, 3.9)
    p.lane = lane
    p.hits = 0
    return p
  }

  addBell(x: number, y: number, lane: Lane, gate: Prop) {
    const body = this.world.createBody({ position: new Vec2(x, y) })
    body.createFixture({ shape: new Circle(0.5), isSensor: true, filterCategoryBits: TOY, filterMaskBits: WALKER })
    const p = this.track('bell', body, 1.1, 1.1)
    p.lane = lane
    p.gate = gate
    p.right = gate.right
    p.snap = 0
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

  addBridge(x: number, y: number, n: number, holes: number[]) {
    const b: Bridge = { x, y: y + 0.12, n, load: 0, now: 0 }
    for (let i = 0; i < n; i++) {
      const p = this.addBox(x + i + 0.5, b.y, 1, 0.24, 1, 'plank')
      p.body.setKinematic()
      p.bridge = { b, i }
      p.rope = holes.includes(i)
      if (p.rope) p.body.getFixtureList()?.setSensor(true)
    }
  }

  /** Scripted rather than jointed: thirty stomping walkers would tear a real rope apart. */
  private sway(p: Prop, dt: number) {
    const { b, i } = p.bridge!
    if (i === 0) {
      b.load += (b.now - b.load) * (1 - Math.exp(-dt * 5))
      b.now = 0
    }
    const at = (k: number) => {
      const hang = Math.sin((Math.PI * k) / b.n)
      return b.y + hang * (0.2 + 0.7 * (1 - Math.exp(-b.load / 7)) + 0.16 * Math.min(1, b.load / 4) * Math.sin(this.time * 7 - k * 0.8))
    }
    const q = p.body.getPosition()
    const angle = Math.atan2(at(i + 1) - at(i), 1)
    p.body.setLinearVelocity(new Vec2(0, (at(i + 0.5) - q.y) / dt))
    p.body.setAngularVelocity((angle - p.body.getAngle()) / dt)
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
    this.marks.push({ id: 0, x, y, pulse: 0, pad: true, lane: 0, flip: false })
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
      alive: true, grounded: false, air: 0, jumpT: -1, used: [0, 0, 0], ride: null, usedPad: null, relayAt: -1, safeTill: -1, tappedAt: -9, lane: 0, split: null, dir: 1, turn: 1,
      stuck: 0, phase: this.rnd() * 6, chomp: 0, squash: 0, deadFor: 0,
    }
    const s = this.splits.find((q) => x >= q.from && x < q.to)
    if (s) {
      w.split = s
      const near = (lane: Lane) => Math.abs(y + T.RADIUS - Sim.roadY(s, lane, x))
      w.lane = near(1) < near(0) ? 1 : 0
      if (s.mid && near(2) < near(w.lane)) w.lane = 2
      w.dir = w.turn = s.flip && w.lane ? -1 : 1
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
      if (!hit) {
        this.knock(c.getFixtureA(), c.getFixtureB())
        this.knock(c.getFixtureB(), c.getFixtureA())
        return
      }
      const prop = hit.other.getBody().getUserData() as Prop | null
      if (!prop || (prop.lane !== undefined && prop.lane !== hit.w.lane)) return
      if (hit.other.getFilterCategoryBits() === DEADLY) {
        if (hit.w.ride?.kind === 'big') {
          this.crushed.add(prop)
          return
        }
        if (prop.foe) this.clashes.push({ w: hit.w, foe: prop, vy: hit.w.body.getLinearVelocity().y })
        else if (prop.kind === 'gate') {
          if (prop.spent || (prop.hits ?? 0) >= 3) return
          prop.hits = (prop.hits ?? 0) + 1
          this.doomed.add(hit.w)
        } else if (prop.leap) {
          if (prop.leap.full) return
          prop.leap.full = true
          this.eaten.add(hit.w)
          this.doomed.add(hit.w)
        } else if (prop.kind === 'roller') {
          if (this.time < hit.w.safeTill) return
          this.threaten(hit.w, prop.body.getPosition().x, prop.speed ?? 0)
          this.doomed.add(hit.w)
        } else if (prop.kind === 'spikes') {
          if (this.time < hit.w.safeTill) return
          this.threaten(hit.w, prop.body.getPosition().x, 0)
          this.doomed.add(hit.w)
        } else this.doomed.add(hit.w)
        return
      }
      if (prop.kind === 'tile' && prop.touched === undefined) {
        prop.touched = 0.15
        this.emit({ type: 'crack' })
      } else if (prop.kind === 'bomb') {
        if (prop.fuse === undefined) {
          prop.fuse = 0.5
          this.emit({ type: 'fuse' })
        }
      } else if (prop.kind === 'bell') {
        if (!prop.gate) return
        prop.gate.hits = 3
        prop.gate = undefined
        prop.snap = 1
        this.emit({ type: 'ding' })
      } else if (prop.kind === 'cage') {
        prop.hits = (prop.hits ?? 0) + 1
        const q = prop.body.getPosition()
        this.shatter(q.x, q.y, 2 + prop.hits * 2, 0.9)
        this.emit({ type: 'knock', hits: prop.hits })
      } else if (prop.kind === 'box' || prop.kind === 'ball' || prop.kind === 'spinner') {
        const v = Vec2.sub(hit.w.body.getLinearVelocity(), prop.body.getLinearVelocity()).length()
        if (v > 4) this.emit({ type: 'bonk', force: Math.min(1, v / 14) })
      }
    })
    // Floating platforms can be jumped through from below, and each half of a divided crowd has its own road.
    this.world.on('pre-solve', (c) => {
      const hit = Sim.pair(c)
      const lane = hit?.other.getUserData() as Lane | null | undefined
      if (hit && typeof lane === 'number' && (hit.w.lane !== lane || (lane === 1 && !hit.w.split))) c.setEnabled(false)
      const prop = hit?.other.getBody().getUserData() as Prop | null | undefined
      if (hit && prop?.kind === 'platform') {
        const feet = hit.w.body.getPosition().y + T.RADIUS
        if (feet > prop.body.getPosition().y + 0.14) c.setEnabled(false)
      }
    })
  }

  /** Toys that hit something other than a walker. */
  private knock(a: Fixture, b: Fixture) {
    const p = a.getBody().getUserData() as Prop | null
    if (!p) return
    if (p.kind === 'bomb' && p.live) p.fuse = 0
    if (p.kind === 'grunt' && !p.spent && b.getFilterCategoryBits() === TOY && b.getBody().getLinearVelocity().length() > 2.5) {
      // Whatever topples onto a black one flattens it.
      p.spent = true
      const q = a.getBody().getPosition()
      this.puffs.push({ x: q.x, y: q.y, t: 0, big: true })
      this.emit({ type: 'stomp' })
    }
  }

  private sense(w: Walker) {
    let platform = false
    let grounded = false
    let blocked = false
    for (let e = w.body.getContactList(); e; e = e.next ?? null) {
      const c = e.contact
      if (!c.isTouching() || !c.isEnabled() || c.getFixtureA().isSensor() || c.getFixtureB().isSensor()) continue
      const m = c.getWorldManifold(null)
      if (!m) continue
      const s = c.getFixtureA().getBody() === w.body ? 1 : -1
      if (m.normal.y * s * w.dir > 0.45) {
        grounded = true
        const other = (s === 1 ? c.getFixtureB() : c.getFixtureA()).getBody().getUserData() as Prop | null
        if (other?.kind === 'platform') platform = true
        if (other?.bridge) other.bridge.b.now++
      }
      else if (m.normal.x * s > 0.5) blocked = true
    }
    return { grounded, blocked, platform }
  }

  // ---- the crowd -------------------------------------------------------------

  /** Front-most walker that can still react; one that was flung into the sky or is dropping into a pit does not count. */
  get leader(): Walker | undefined {
    return this.walkers.find((w) => w.air < 1.15 && !this.lost(w)) ?? this.walkers[0]
  }

  /** Feet below the road and on the way down: still alive for a moment, but no longer able to hop. */
  private lost(w: Walker) {
    if (w.grounded || w.air < T.COYOTE || w.body.getLinearVelocity().y * w.dir <= 0) return false
    const p = w.body.getPosition()
    // Whoever simply walked off the edge is lost at once. In a dense line there is always one of those, and it must not swallow the tap.
    if ((p.y - this.floor(w)) * w.dir < (w.jumpT < 0 ? 0.1 - T.RADIUS : 0)) return false
    // Bridges sag below the road, that is not a fall.
    return !this.props.some((q) => q.kind === 'plank' && !q.rope && Math.abs(q.body.getPosition().x - p.x) < q.w / 2 + 0.5)
  }

  // ---- the passed-on hop ------------------------------------------------------

  /** Somebody right in front of this one was lost a moment ago, or is dropping into a pit just now. */
  private warned(w: Walker) {
    const x = w.body.getPosition().x
    const loss = this.losses[w.lane]
    return (loss.x > x && this.time - loss.at < T.RELAY) || this.walkers.some((q) => q.lane === w.lane && q.body.getPosition().x > x && this.lost(q))
  }

  /** Remember what is going down the line, and how fast. */
  private threaten(w: Walker, x: number, speed: number) {
    this.menaces = this.menaces.filter((m) => m.lane !== w.lane)
    this.menaces.push({ x, speed, lane: w.lane, till: this.time + T.RELAY })
  }

  /**
   * The next one in danger takes the tap and passes it back. Strokes on the ground would be too slow here:
   * the danger comes towards the crowd, so the hop runs down the line faster than it does.
   */
  private relay(m: Menace) {
    const line = this.walkers.filter((w) => w.lane === m.lane && !this.doomed.has(w) && w.body.getPosition().x < m.x)
    const heir = line.find((w) => w.grounded || (w.air < T.COYOTE && w.jumpT < 0))
    if (!heir) return false
    const p = heir.body.getPosition()
    // A trap stays where it is, and whoever still has strokes ahead of it will hop there.
    if (!m.speed && this.marks.some((k) => !k.pad && !k.relay && k.lane === m.lane && k.id > heir.used[k.lane] && k.x > p.x - 0.5 && k.x < m.x)) return false
    // Rollers come closer, so it has to outrun them. Traps wait: hop shortly before they begin.
    const from = m.speed ? p.x : Math.min(p.x, m.x - this.pace * 0.15)
    const run = (this.pace + m.speed) * (m.speed ? T.RELAY_LEAD : 1)
    for (const w of line) w.relayAt = this.time + Math.max(0, from - w.body.getPosition().x) / run
    this.marks.push({ id: 0, x: p.x, y: p.y + T.RADIUS * heir.dir, pulse: 1, pad: false, lane: m.lane, flip: heir.dir < 0, relay: true })
    this.emit({ type: 'relay', first: true })
    return true
  }

  private takeRelay(w: Walker) {
    if (w.relayAt < 0 || this.time < w.relayAt) return
    if (this.time > w.relayAt + 0.3) w.relayAt = -1
    else if (w.grounded || (w.air < T.COYOTE && w.jumpT < 0)) {
      w.relayAt = -1
      w.safeTill = this.time + T.RELAY_SAFE
      this.launch(w, T.JUMP)
      const p = w.body.getPosition()
      this.puffs.push({ x: p.x, y: p.y + T.RADIUS * w.dir, t: 0.12, big: false, size: 0.6 })
      this.emit({ type: 'relay', first: false })
    }
  }

  /** Everyone who answers the button: the leader, plus the first one on the other road. */
  heads(): Walker[] {
    const lead = this.leader
    if (!lead) return []
    const heads = [lead]
    for (const lane of [0, 1, 2] as Lane[]) {
      if (lane === lead.lane) continue
      const other = this.walkers.find((w) => w.lane === lane && w.air < 1.15 && !this.lost(w))
      if (!other || other.split !== lead.split) continue
      // Outside a divider, whoever still has strokes ahead is a follower and waits for them.
      const x = other.body.getPosition().x
      const waits = !lead.split && this.marks.some((m) => !m.pad && !m.relay && m.lane === other.lane && m.id > other.used[m.lane] && m.x > x - 0.5)
      if (!waits) heads.push(other)
    }
    // Those who travel as one answer as one, whoever else is running around on their road.
    return heads.map((h) => this.rides.find((r) => r.state === 'on' && r.lane === h.lane && r.members.length)?.members[0] ?? h)
  }

  /** Height of the road a walker belongs to. */
  floor(w: Walker) {
    const x = w.body.getPosition().x
    return w.split ? Sim.roadY(w.split, w.lane, x) : this.level.baseline(x)
  }
  static roadY = roadY

  private route(w: Walker, x: number, y: number, platform: boolean) {
    if (w.split?.gate && w.dir < 0 && x >= w.split.to) {
      // Still upside down and no ceiling left: gone.
      this.doomed.add(w)
      return
    }
    if (w.split && x >= w.split.to) {
      w.split = null
      w.lane = 0
      w.dir = 1
    }
    if (!w.split) {
      const s = this.splits.find((q) => x >= q.from && x < q.to)
      if (s) {
        w.split = s
        w.lane = s.gate ? 0 : s.next
        if (s.gate) return
        s.next = s.mid ? (s.next === 1 ? 2 : s.next === 2 ? 0 : 1) : s.next ? 0 : 1
        if (s.cap !== undefined && w.lane === 0 && --s.cap <= 0) s.next = 1
        else if (s.cap !== undefined && s.cap <= 0) s.next = 1
        if (s.flip && w.lane) {
          w.dir = -1
          w.grounded = false
        }
        this.emit({ type: 'flip', up: w.lane === 1 })
      } else if (w.grounded) w.lane = platform ? 1 : 0
    }
    // Dropping through a hole in a high road lands you on the next one below.
    if (w.split && !w.split.flip && w.lane && y > this.floor(w) + 1.2) w.lane = w.lane === 1 && w.split.mid ? 2 : 0
  }

  /** Place in the queue. Both halves of a divided crowd line up with the front. */
  private ranks() {
    const next = [0, 0, 0]
    let divided = false
    const list = this.walkers.map((w) => {
      if (w.split) {
        divided = true
        return next[w.lane]++
      }
      const r = divided ? (next[0] + next[1] + next[2]) / 2 : Math.max(...next)
      if (divided) {
        next[0] += 0.5
        next[1] += 0.5
      } else next[0] = next[1] = next[2] = r + 1
      return r
    })
    return { list, length: Math.max(1, ...next) }
  }

  private jump(w: Walker, mark: Mark) {
    this.launch(w, mark.pad ? T.PAD_JUMP : T.JUMP)
    mark.pulse = 1
    if (mark.pad) w.usedPad = mark
    else w.used[mark.lane] = mark.id
  }

  private launch(w: Walker, power: number) {
    if (w.ride) {
      const r = w.ride
      r.vy = -power
      r.jumpT = 0
      r.air = T.COYOTE
      r.grounded = false
      r.squash = -1
      w.grounded = false
      w.jumpT = 0
      return
    }
    w.body.setLinearVelocity(new Vec2(this.pace, -power * w.dir))
    w.jumpT = 0
    w.grounded = false
    w.air = T.COYOTE
    w.squash = -1
  }

  private think(w: Walker, i: number, n: number, rank: number, length: number, dt: number) {
    const pos = w.body.getPosition()
    const vel = w.body.getLinearVelocity()
    if (w.ride) {
      this.sit(w, w.ride)
      this.gather(w)
      return
    }
    const { grounded, blocked, platform } = this.sense(w)
    const wasAir = w.air

    w.grounded = grounded && (w.jumpT < 0 || w.jumpT > 0.08)
    if (w.grounded) {
      if (wasAir > 0.3) {
        w.squash = 1
        if (i < 6) this.emit({ type: 'land' })
      }
      w.air = 0
      w.jumpT = -1
    } else {
      w.air += dt
      if (w.jumpT >= 0) w.jumpT += dt
    }
    this.route(w, pos.x, pos.y, platform)
    // Follow the crest of a ramp instead of sailing off it and past the next stroke.
    if (w.split && !w.split.flip && w.jumpT < 0 && w.air > 0 && w.air < 0.03 && vel.y < 0) w.body.setLinearVelocity(new Vec2(vel.x, 0))

    this.takeRelay(w)
    // Followers hop where their front-runner did.
    if (w.grounded || (w.air < T.COYOTE && w.jumpT < 0)) {
      for (const m of this.marks) {
        if (m.relay) continue
        const off = m.pad || m.exact ? 0 : whim(w.id, m.id) * T.SLOPPY * Math.min(1, i / T.SLOPPY_FROM) * this.pace
        if (pos.x < m.x + off || pos.x > m.x + off + (m.pad ? 1.4 : 0.9)) continue
        if (m.pad ? w.usedPad !== m : m.lane === w.lane && m.id > w.used[m.lane]) {
          this.jump(w, m)
          if (m.pad) this.emit({ type: 'pad' })
          else this.emit({ type: 'jump', leader: false, strength: 1 - i / n })
          break
        }
      }
    }
    const weight = this.zones.some((z) => pos.x > z.from && pos.x < z.to && (z.lane === undefined || z.lane === w.lane)) ? T.FLOAT : 1
    w.body.setGravityScale(weight * w.dir)
    w.turn += (w.dir - w.turn) * (1 - Math.exp(-dt * 9))

    for (const p of this.props) {
      if (p.kind !== 'catapult' || p.lane !== w.lane || w.air < 0.15 || vel.y < 4) continue
      const q = p.body.getPosition()
      if (Math.abs(pos.x - q.x) > p.w / 2 + 0.1 || Math.abs(pos.y + T.RADIUS - q.y) > 0.5) continue
      w.body.setLinearVelocity(new Vec2(this.pace, -T.FLING))
      w.jumpT = 0
      w.air = T.COYOTE
      w.squash = -1.4
      p.snap = 1
      this.emit({ type: 'fling' })
    }

    // Impatient little hops when something is in the way.
    w.stuck = blocked && vel.x < this.pace * 0.35 ? w.stuck + dt : 0
    if (w.stuck > 0.22 && w.grounded) {
      w.body.setLinearVelocity(new Vec2(vel.x, -8 * w.dir))
      w.jumpT = 0
      w.stuck = 0
      w.squash = -0.6
    }

    const slot = this.camX + this.lead - rank * this.spacing(length)
    const want = this.pace + clamp((slot - pos.x) * 2.2, -2.5, 3.6)
    const maxStep = (w.grounded ? 60 : 16) * dt
    const push = clamp(want - vel.x, -maxStep, maxStep) * w.body.getMass()
    w.body.applyLinearImpulse(new Vec2(push, 0), pos, true)

    w.phase += (w.grounded ? Math.max(2, vel.x) : 2) * dt * 2.7
    w.chomp = Math.max(0, w.chomp - dt * 5)
    w.squash *= Math.exp(-dt * 11)

    this.gather(w)

    for (const h of this.hoops) {
      const next = pos.x + vel.x * dt
      if (h.left > 0 && pos.x < h.x && next >= h.x && Math.abs(pos.y - h.y) < 1.3) {
        h.left--
        h.pulse = 1
        // One goes in, two come out: the new one flies a little higher, so both can be seen.
        this.recruit(next + 0.15, pos.y - 0.45, vel.y - 3, w, true)
        this.emit({ type: 'double' })
        if (h.left === 0) {
          this.shatter(h.x, h.y, 9, 1.2)
          this.emit({ type: 'crack' })
        }
      }
    }

    for (const g of this.switches) {
      if (!w.split?.gate || w.lane !== (g.up ? 0 : 1) || w.grounded || Math.abs(pos.x - g.x) > 0.95 || Math.abs(pos.y - g.y) > 1.25) continue
      w.lane = g.up ? 1 : 0
      w.dir = g.up ? -1 : 1
      w.jumpT = 0.1
      w.air = T.COYOTE
      if (g.pulse < 0.5) this.emit({ type: 'gravity', up: g.up })
      g.pulse = 1
    }

    if (this.appetite > 0 && this.giant > -1 && pos.x < this.camX + this.giant) {
      // Once full it drops back: a stumble costs a chunk of the crowd, never all of it.
      if (--this.appetite === 0) this.chases.shift()
      this.eaten.add(w)
      this.doomed.add(w)
    }
    if ((pos.y - this.floor(w)) * w.dir > 2.7 || pos.x < this.camX - 2) this.doomed.add(w)
  }

  /** Dots to eat and friends to pick up along the way. */
  private gather(w: Walker) {
    const pos = w.body.getPosition()
    for (const d of this.dots) {
      if (!d.eaten && Math.abs(d.x - pos.x) < 0.72 && Math.abs(d.y - pos.y) < 0.8) {
        d.eaten = true
        w.chomp = 1
        this.eat(w)
      }
    }
    for (const s of this.strays) {
      if (!s.joined && Math.abs(s.x - pos.x) < 0.95 && Math.abs(s.y + (s.flip ? T.RADIUS : -T.RADIUS) - pos.y) < 1.1) {
        s.joined = true
        const mate = this.recruit(s.x, s.y + (s.flip ? T.RADIUS : -T.RADIUS), w.split?.flip ? -5 * w.dir : -5)
        if (mate && w.split?.flip) {
          // Whoever picks it up decides which way is down.
          mate.lane = w.lane
          mate.dir = w.dir
          mate.turn = w.turn
        }
        if (s.bubble) this.emit({ type: 'pop' })
      }
    }
  }

  // ---- travelling as one ----------------------------------------------------------

  private drive(r: Ride, dt: number) {
    r.px = r.x
    r.py = r.y
    if (r.state === 'over') {
      // Empty: it rolls to a stop, or keeps on falling.
      r.vx *= Math.exp(-dt * 2)
      r.x += r.vx * dt
      if (!r.grounded) r.y += (r.vy += T.GRAVITY * dt) * dt
      return
    }
    const s = this.splits.find((q) => r.from >= q.from && r.from < q.to)
    if (!s) return
    const road = (x: number) => Sim.roadY(s, r.lane, x)
    if (r.state === 'waiting') {
      r.y = r.py = road(r.x)
      const first = this.walkers.find((w) => w.lane === r.lane && w.split === s && w.body.getPosition().x > r.from)
      if (!first) return
      r.state = 'on'
      r.px = r.x = first.body.getPosition().x
      r.vx = this.pace
      this.puffs.push({ x: r.x, y: r.y - 1, t: 0, big: true, size: r.kind === 'big' ? 2 : 1.2 })
      this.emit({ type: 'ride', kind: r.kind, on: true })
    }
    for (const w of this.walkers) {
      if (w.ride || w.split !== s || w.lane !== r.lane || r.members.length >= r.seats || w.body.getPosition().x < r.from - 0.5 || this.lost(w)) continue
      w.ride = r
      r.members.push(w)
    }
    r.vx = this.pace + clamp((this.camX + this.lead - r.x) * 2.2, -2.5, 3.6)
    r.x += r.vx * dt
    r.phase += r.vx * dt
    r.grow += (1 - r.grow) * (1 - Math.exp(-dt * 9))
    r.squash *= Math.exp(-dt * 11)
    if (r.jumpT >= 0) r.jumpT += dt
    const hole = s.holes?.[r.lane].some(([a, b]) => r.x > a && r.x < b)
    const y = road(r.x)
    if (r.grounded && !hole) r.y = y
    else {
      if (r.grounded) {
        r.grounded = false
        r.vy = 0
        r.air = 0
      }
      r.air += dt
      r.vy += T.GRAVITY * dt
      r.y += r.vy * dt
      if (!hole && r.vy > 0 && r.y >= y && r.y < y + 0.6) {
        r.y = y
        r.grounded = true
        r.air = 0
        r.jumpT = -1
        r.squash = 1
        this.emit(r.kind === 'big' ? { type: 'bonk', force: 1 } : { type: 'land' })
        if (r.kind === 'big') this.shake = Math.max(this.shake, 0.45)
      } else if (r.y > y + 2.7) {
        for (const w of r.members) this.doomed.add(w)
        r.state = 'over'
        return
      }
    }
    if (!r.members.length) r.state = 'over'
    else if (r.x > r.to && r.grounded) this.alight(r)
  }

  private alight(r: Ride) {
    r.state = 'over'
    r.members.forEach((w, i) => {
      w.ride = null
      w.jumpT = 0
      w.air = T.COYOTE
      w.used[r.lane] = this.lastMarkId
      if (r.kind === 'big') w.body.setPosition(new Vec2(r.x - i * 0.3, r.y - 1.2))
      w.body.setLinearVelocity(new Vec2(this.pace, -5 - (i % 3) * 1.5))
    })
    r.members = []
    this.puffs.push({ x: r.x, y: r.y - 1, t: 0, big: true, size: r.kind === 'big' ? 2 : 1.2 })
    this.emit({ type: 'ride', kind: r.kind, on: false })
  }

  /** Riders are carried: no feet on the ground, no will of their own. */
  private sit(w: Walker, r: Ride) {
    const i = r.members.indexOf(w)
    const p = w.body.getPosition()
    const x = r.kind === 'cart' ? r.x - 0.35 - i * 0.6 : r.x
    const y = r.y - (r.kind === 'cart' ? 1.2 : 1.1)
    w.grounded = r.grounded
    w.air = r.air
    w.jumpT = r.jumpT
    w.body.setGravityScale(0)
    w.body.setLinearVelocity(new Vec2(r.vx + clamp((x - p.x) * 14, -8, 8), (r.grounded ? 0 : r.vy) + clamp((y - p.y) * 18, -14, 14)))
    w.squash *= Math.exp(-T.DT * 11)
    w.chomp = Math.max(0, w.chomp - T.DT * 5)
  }

  // ---- the thief --------------------------------------------------------------------

  private steal(p: Prop, q: Theft, dt: number) {
    const lead = this.leader?.body.getPosition()
    const front = this.camX + this.lead
    if (q.state === 'waiting') {
      if (front < q.from) return
      q.state = 'swoop'
      q.at = front
      p.body.setPosition(new Vec2(this.right + 3, this.level.baseline(front) - 9))
    }
    q.t += dt
    q.cool -= dt
    q.at += this.pace * dt + ((lead?.x ?? front) - q.at) * (1 - Math.exp(-dt * 8)) * 0.6
    const at = p.body.getPosition()
    const road = this.level.baseline(at.x)
    let x = q.at + 0.25
    // Height of the bottom of the cage above the road.
    let up = 6.2
    if (q.state === 'swoop') {
      x = q.at - Math.min(4.5, this.walkers.length * 0.4)
      up = 1.1
      if (q.t > 1.15) {
        q.state = 'hover'
        this.abduct(q, at.x)
      }
    } else if (q.state === 'hover') {
      const dip = Math.max(...q.dips.map((d) => Math.exp(-(((q.at - d) / (this.pace * 0.24)) ** 4))))
      up -= dip * 2.75
      for (const w of this.walkers) {
        const o = w.body.getPosition()
        if (q.cool > 0 || w.grounded || Math.abs(o.x - at.x) > 1.35 || o.y - T.RADIUS > at.y || o.y < at.y - 2) continue
        q.cool = 0.5
        q.hits++
        p.snap = 1
        w.body.setLinearVelocity(new Vec2(this.pace, 2))
        this.puffs.push({ x: o.x, y: at.y, t: 0, big: true })
        this.shatter(at.x, at.y - 0.6, 3 + q.hits * 3, 1)
        this.shake = Math.min(1, this.shake + 0.3)
        this.emit({ type: 'knock', hits: q.hits })
      }
      if (q.hits >= 3) {
        const n = q.held
        q.held = 0
        q.state = 'away'
        q.t = 0
        this.puffs.push({ x: at.x, y: at.y - 1, t: 0, big: true, size: 1.6 })
        this.emit({ type: 'crack' })
        for (let i = 0; i < n; i++) this.recruit(at.x - i * 0.35, at.y - 0.8, -2 - this.rnd() * 5, undefined, true)
      } else if (q.at > q.dips[q.dips.length - 1] + this.pace * 0.7) {
        q.state = 'away'
        q.t = 0
        this.emit({ type: 'stolen', count: q.held })
      }
    }
    if (q.state === 'away') {
      x = q.at + 9 * q.t
      up = 6 + q.t * 12
      if (q.t > 2) p.spent = true
    }
    const ease = q.state === 'swoop' ? 5 : 9
    p.body.setLinearVelocity(new Vec2(this.pace + (x - at.x) * ease, (road - up - at.y) * ease))
  }

  /** Up to a third of the crowd, never the last ones. */
  private abduct(q: Theft, x: number) {
    const n = Math.min(6, Math.round(this.walkers.length * 0.33), this.walkers.length - 2)
    const near = this.walkers.filter((w) => !w.ride && w !== this.leader).sort((a, b) => Math.abs(a.body.getPosition().x - x) - Math.abs(b.body.getPosition().x - x)).slice(0, Math.max(0, n))
    for (const w of near) {
      const p = w.body.getPosition()
      this.puffs.push({ x: p.x, y: p.y, t: 0, big: false })
      this.walkers.splice(this.walkers.indexOf(w), 1)
      this.doomed.delete(w)
      w.alive = false
      this.world.destroyBody(w.body)
      q.held++
    }
    this.shake = Math.min(1, this.shake + 0.5)
    this.emit({ type: 'snatch' })
  }

  private eat(by: Walker) {
    this.bank++
    this.emit({ type: 'dot', bank: this.bank })
    if (this.bank < T.DOTS_PER_WALKER) return
    this.bank = 0
    const p = by.body.getPosition()
    this.recruit(p.x, p.y, by.grounded ? -5 * by.dir : by.body.getLinearVelocity().y, by)
  }

  /** Split off from a parent, the newcomer finishes the same jump; otherwise it hops in on its own. */
  private recruit(x: number, y: number, vy = -9, parent?: Walker, quiet = false): Walker | undefined {
    if (this.walkers.length >= T.MAX_CROWD) {
      this.steps += 100
      return
    }
    const w = this.addWalker(x, y, vy)
    w.jumpT = 0
    if (parent) {
      w.jumpT = parent.grounded ? 0 : parent.jumpT
      w.dir = parent.dir
      w.turn = parent.turn
      w.used = [...parent.used]
      w.lane = parent.lane
      w.split = parent.split
      w.usedPad = parent.usedPad
      w.air = parent.air
    }
    if (!quiet) this.puffs.push({ x, y, t: 0, big: false })
    this.emit({ type: 'join' })
    return w
  }

  private shatter(x: number, y: number, count: number, spread: number) {
    for (let i = 0; i < count; i++) {
      const a = this.rnd() * Math.PI * 2
      this.shards.push({ x: x + Math.cos(a) * spread, y: y + Math.sin(a) * spread * 0.8, vx: this.pace + Math.cos(a) * 5, vy: Math.sin(a) * 5 - 5, a, spin: (this.rnd() - 0.5) * 18, t: 0 })
    }
  }

  private kill(w: Walker) {
    if (!w.alive) return
    w.alive = false
    this.walkers.splice(this.walkers.indexOf(w), 1)
    if (w.ride) {
      w.ride.members = w.ride.members.filter((m) => m !== w)
      w.ride = null
    }
    if (this.time - w.tappedAt < T.HANDBACK) {
      // It had only just been tapped: the hop is handed back, for the next one.
      this.buffer = T.BUFFER
      this.answered.delete(w.lane)
    }
    this.fallen.push(w)
    const p = w.body.getPosition()
    const v = w.body.getLinearVelocity()
    this.losses[w.lane] = { x: p.x, at: this.time }
    for (let f = w.body.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: WALKER, maskBits: 0 })
    w.body.setGravityScale(1)
    w.body.setFixedRotation(false)
    w.body.setAngularVelocity((this.rnd() - 0.5) * 22)
    const fell = (p.y - this.floor(w)) * w.dir > 1
    w.body.setLinearVelocity(fell ? new Vec2(v.x * 0.5, -9 * w.dir) : new Vec2(this.pace * 0.55 + (this.rnd() - 0.5) * 4, -14))
    if (this.snatched.delete(w)) {
      w.body.setGravityScale(0)
      w.body.setAngularVelocity(1)
      w.body.setLinearVelocity(new Vec2(-1, -7))
    }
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
    this.stretch(dt)
    // Look up a little when the front is on a high platform.
    const front = this.leader
    if (front?.grounded) this.lift = front.split ? 0 : Math.max(0, this.level.baseline(front.body.getPosition().x) - front.body.getPosition().y - 2.6) * 0.6
    this.camY += (this.level.baseline(this.camX + this.lead) - this.lift - this.camY) * (1 - Math.exp(-dt * 2.6))
    if (this.phase === 'play') this.steps += this.pace * dt * this.walkers.length

    const wide = this.wides.reduce((z, q) => (this.camX + this.lead > q.from - 7 && this.camX + this.lead < q.to ? Math.min(z, q.zoom) : z), 1)
    const goal = Math.min(wide, this.viewW / (this.viewW + this.grow))
    this.zoom += (goal - this.zoom) * (1 - Math.exp(-dt * 2.4))

    if (this.phase === 'title') this.attract(dt)
    this.chase(dt)
    this.level.fill()

    this.walkers.sort((a, b) => b.body.getPosition().x - a.body.getPosition().x)
    this.buffer -= dt
    for (const m of this.menaces) m.x -= m.speed * dt
    this.menaces = this.menaces.filter((m) => m.till > this.time)
    if (this.buffer > 0) {
      const heads = this.heads()
      for (const m of this.menaces) {
        if (this.passed.has(m.lane) || !this.relay(m)) continue
        this.passed.add(m.lane)
        // Nobody left in front of the danger: the relay was the whole answer.
        if (heads.some((h) => h.lane === m.lane && h.relayAt >= 0)) this.answered.add(m.lane)
      }
      for (const head of heads) {
        if (this.answered.has(head.lane) || !(head.grounded || (head.air < T.COYOTE && head.jumpT < 0))) continue
        const p = head.body.getPosition()
        // Hopped a moment after the edge: the strokes stay on the road, or the others would step past it too.
        const late = head.grounded ? 0 : head.air
        const mark: Mark = { id: ++this.lastMarkId, x: p.x - (late ? late * this.pace + 0.1 : 0), y: p.y + (T.RADIUS - (T.GRAVITY * late * late) / 2) * head.dir, pulse: 1, pad: false, lane: head.lane, flip: head.dir < 0, exact: this.warned(head) }
        this.marks.push(mark)
        this.answered.add(head.lane)
        this.jump(head, mark)
        head.tappedAt = this.time
        this.emit({ type: 'jump', leader: true, strength: 1 })
      }
      if (heads.every((h) => this.answered.has(h.lane))) this.buffer = 0
    }

    for (const r of this.rides) this.drive(r, dt)
    const n = this.walkers.length
    const { list, length } = this.ranks()
    this.walkers.forEach((w, i) => this.think(w, i, n, list[i], length, dt))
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
    const goal = on ? this.lead * 0.2 + Math.sin(this.time * 2.6) * 0.3 : -5
    this.giant += clamp(goal - this.giant, -7 * dt, 4 * dt)
    this.gulp = Math.max(0, this.gulp - dt * 4)
    this.giantY += (this.level.baseline(this.camX + this.giant) - this.giantY) * (1 - Math.exp(-dt * 12))
  }

  /** Bombs and cages go off after the physics step, when bodies may be created again. */
  private settle(dt: number) {
    for (const { w, foe, vy } of this.clashes) this.clash(w, foe, vy)
    this.clashes = []
    for (const p of this.crushed) {
      // Nothing black stands up to the big one.
      if (p.spent) continue
      const q = p.body.getPosition()
      p.spent = true
      this.puffs.push({ x: q.x + (p.kind === 'spikes' ? p.w / 2 : 0), y: q.y - 0.3, t: 0, big: true })
      this.shake = Math.min(1, this.shake + 0.2)
      this.emit({ type: 'stomp' })
    }
    this.crushed.clear()
    for (const p of this.props) {
      const q = p.body.getPosition()
      const loose = p.kind === 'box' || p.kind === 'ball' || p.kind === 'bomb' || p.kind === 'cage' || p.kind === 'grunt'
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
      } else if (p.kind === 'gate' && (p.hits ?? 0) >= 3) {
        p.spent = true
        for (const dy of [-1.2, 0, 1.2]) this.puffs.push({ x: q.x, y: q.y + dy, t: 0, big: true })
        this.emit({ type: 'crack' })
      } else if (p.kind === 'cage' && ((p.hits ?? 0) >= 3 || (p.limit !== undefined && q.x > p.limit))) {
        this.open(p, q.x, q.y)
      }
    }
  }

  private clash(w: Walker, p: Prop, vy: number) {
    const foe = p.foe
    if (!foe || p.spent || foe.full || !w.alive || this.doomed.has(w)) return
    const at = p.body.getPosition()
    const pos = w.body.getPosition()
    if (w.ride) {
      // A cart does not stop for anybody.
      this.crushed.add(p)
      return
    }
    if (!foe.spiky && vy > 1.5 && pos.y < at.y - 0.15) {
      p.spent = true
      w.body.setLinearVelocity(new Vec2(this.pace, -10))
      w.jumpT = -1
      w.air = T.COYOTE
      w.squash = 1
      this.puffs.push({ x: at.x, y: at.y, t: 0, big: true })
      this.emit({ type: 'stomp' })
      this.eat(w)
      this.eat(w)
      return
    }
    if (foe.speed > 2 && p.kind === 'grunt') {
      if (this.time < w.safeTill) return
      this.threaten(w, at.x, foe.speed)
    }
    this.doomed.add(w)
    if (p.kind === 'bird') {
      foe.full = true
      this.snatched.add(w)
    } else if (!foe.spiky) {
      p.spent = true
      this.puffs.push({ x: at.x, y: at.y, t: 0, big: true })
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
    this.puffs.push({ x, y, t: 0, big: true, size: 2.8 })
    this.emit({ type: 'boom' })
    for (const w of this.walkers) {
      const q = w.body.getPosition()
      const d = Math.hypot(q.x - x, q.y - y)
      if (d < T.BLAST) this.doomed.add(w)
      else if (d < T.BLAST + 1.4) w.body.setLinearVelocity(new Vec2(this.pace, -9))
    }
    for (const o of this.props) {
      if (o === p || o.spent) continue
      const q = o.body.getPosition()
      const d = Math.hypot(q.x - x, q.y - y)
      if (d > 4.5) continue
      if (o.kind === 'bomb') o.fuse = Math.min(o.fuse ?? 1, 0.12)
      else if (o.kind === 'cage') this.open(o, q.x, q.y)
      else if (o.kind === 'tile') o.touched ??= 0.5
      else if (o.kind === 'slab') {
        if (Math.abs(q.x - x) < (p.crater ?? 1.9)) o.touched ??= 0.6
      } else if (o.foe) {
        if (d < T.BLAST + 0.4) o.spent = true
      }
      else if (o.kind === 'box' || o.kind === 'ball') {
        const k = (o.body.getMass() * 15 * (1 - d / 4.6)) / (d || 1)
        o.body.applyLinearImpulse(new Vec2((q.x - x) * k, (q.y - y) * k - o.body.getMass() * 5), new Vec2(q.x, q.y + 0.1), true)
      }
    }
  }

  private spring(p: Prop, dt: number) {
    const at = p.body.getPosition()
    if (p.sprung !== undefined) {
      const before = p.sprung
      p.sprung += dt
      if (before < TRAP_DELAY && p.sprung >= TRAP_DELAY) this.emit({ type: 'snap' })
    }
    const up = p.sprung !== undefined && p.sprung >= TRAP_DELAY
    for (const w of this.walkers) {
      if ((p.lane !== undefined && p.lane !== w.lane) || w.ride?.kind === 'big') continue
      const q = w.body.getPosition()
      if (q.x < at.x - 0.2 || q.x > at.x + p.w + 0.2 || q.y > at.y) continue
      if (up ? q.y + T.RADIUS > at.y - 0.75 : w.grounded && q.y + T.RADIUS > at.y - 0.2) {
        if (up) {
          if (this.time < w.safeTill) continue
          this.threaten(w, at.x, 0)
          this.doomed.add(w)
        }
        else p.sprung ??= 0
      }
    }
  }

  private updateProps(dt: number) {
    for (const s of this.strays) if (s.vx && s.x < this.right + 1) s.x += s.vx * dt
    for (const p of this.props) {
      if (p.bridge) this.sway(p, dt)
      if (p.snap) p.snap *= Math.exp(-dt * 6)
      if (p.sweep) {
        const s = p.sweep
        const v = s.amp * s.speed * Math.cos(this.time * s.speed + s.phase)
        // Steer towards the exact spot, so rounding never lets a saw drift.
        const at = s.x + s.amp * Math.sin(this.time * s.speed + s.phase)
        p.body.setLinearVelocity(new Vec2(v + (at - p.body.getPosition().x) * 10, 0))
        p.body.setAngularVelocity(9)
      }
      if (p.foe) {
        const q = p.body.getPosition()
        if (q.x < this.right + 1) {
          if (p.kind === 'grunt') {
            p.body.setAwake(true)
            p.body.setLinearVelocity(new Vec2(-p.foe.speed, p.body.getLinearVelocity().y))
          } else p.body.setLinearVelocity(p.foe.full ? new Vec2(-1, -7) : new Vec2(-p.foe.speed, Math.sin(this.time * 6 + p.right) * 0.8))
        }
      }
      if (p.speed && p.body.getPosition().x < this.right + 1) {
        p.body.setAwake(true)
        p.body.setLinearVelocity(new Vec2(-p.speed, p.body.getLinearVelocity().y))
      }
      if (p.leap) {
        const k = Math.sin(this.time * 5.2 + p.leap.phase)
        // Back below the road it has swallowed, and is hungry again.
        if (k < -0.6) p.leap.full = false
        const at = p.leap.y + 1.5 - Math.max(-0.4, p.leap.full ? -0.4 : k) * 2.9
        p.body.setLinearVelocity(new Vec2(0, clamp((at - p.body.getPosition().y) / dt, -16, 16)))
      }
      if (p.kind === 'trap') this.spring(p, dt)
      if (p.theft) this.steal(p, p.theft, dt)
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
          p.body.setLinearVelocity(new Vec2(0, 5))
          // Touching nothing any more, or the pieces would wedge each other in place.
          p.body.getFixtureList()?.setFilterData({ groupIndex: 0, categoryBits: TOY, maskBits: 0 })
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
    for (const g of this.switches) g.pulse *= Math.exp(-dt * 6)
    this.switches = this.switches.filter((g) => g.x > edge)
    for (const s of this.shards) {
      s.t += dt
      s.vy += T.GRAVITY * 0.7 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.a += s.spin * dt
    }
    this.shards = this.shards.filter((s) => s.t < 1.3)
    this.hoops = this.hoops.filter((h) => h.x > edge && (h.left > 0 || h.pulse > 0.05))
    this.chases = this.chases.filter((c) => c.to > this.camX)
    this.splits = this.splits.filter((s) => s.to > edge)
    this.zones = this.zones.filter((z) => z.to > edge)
    this.rides = this.rides.filter((r) => r.state === 'on' || (r.x > edge - 4 && r.y < this.camY + 40))
    this.wides = this.wides.filter((z) => z.to > edge)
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
