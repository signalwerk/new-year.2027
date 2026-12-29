import { p, type Level, type Point, type EventPlan } from './levels.ts'

// Game seconds, independent of how fast the cave can release raiders.
export const eventTypes = {
  jungle: { name: 'Boulder', tip: 'A boulder bowls over both teams. Flyers sail over it.', duration: 3.25 },
  lava: { name: 'Fireball', tip: 'A fireball hits both teams. Stegos and flyers are safe.', duration: 0.59 },
  bay: {
    name: 'Flood',
    tip: 'Floods slow both teams. Flyers stay dry.',
    duration: 4.35,
  },
}
export const EVENT_WARNING = 2.25
export const crater = p(-5.74, -6.52)

// A single moving footprint drives the toy, warning and hit test. Each actor
// can be tossed only once even if they land back inside the footprint.
export class Surprise {
  readonly hit = new Set<number>()
  readonly lane: number
  readonly kind: Level['biome']
  readonly duration: number
  center: Point
  age: number
  constructor(
    readonly level: Level,
    plan: EventPlan,
  ) {
    this.kind = level.biome
    this.duration = eventTypes[this.kind].duration
    this.lane = plan.lane
    this.age = -plan.time
    this.center = plan.distance === undefined ? this.at(0) : level.paths[this.lane].at(plan.distance)
  }
  get visible() {
    return this.age >= -EVENT_WARNING && this.age < this.duration
  }
  get announcing() {
    return this.visible && this.age < 0.45
  }
  get fraction() {
    return Math.min(1, Math.max(0, this.age / this.duration))
  }
  get radius() {
    if (this.kind === 'jungle') return 0.91
    if (this.kind === 'lava') return 2.1
    return this.age < 0 ? 3.45 : 3.45 * Math.min(1, this.age * 1.8, (this.duration - this.age) * 1.9)
  }
  at(f: number) {
    const path = this.level.paths[this.lane]
    return path.at((path.length - 8.3) * (1 - f) + 1.1 * f)
  }
  tick(seconds: number) {
    this.age += seconds
    if (this.kind === 'jungle' && this.visible && this.age >= 0) this.center = this.at(this.fraction)
  }
}
