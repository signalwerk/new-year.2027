/** Every number that shapes how the game feels. Units: 1 = one walker wide. +y is down. */
export const DT = 1 / 120

export const GRAVITY = 38
/** There is one hop, always the same: 3.1 high, 0.81 s long. Everything in the level is measured against it. */
export const JUMP = 15.4
export const PAD_JUMP = 19
/** What a catapult does to whoever lands in the spoon. */
export const FLING = 21
/** Weight inside a floating zone. */
export const FLOAT = 0.5
/** Whoever stands this close to a bomb is gone. */
export const BLAST = 2.6

/** Forgiveness: a tap slightly before landing, or slightly after an edge, still counts. */
export const BUFFER = 0.14
export const COYOTE = 0.09

/** Seconds after a loss in which a tap still belongs to the next one in danger. */
export const RELAY = 0.7
/** The passed-on hop runs down the line this much faster than the danger does. */
export const RELAY_LEAD = 1.8
/** Whoever has just been passed a hop slips past the thing that got the one in front. */
export const RELAY_SAFE = 0.24
/** Killed this soon after the tap: the hop was a moment late, so the next one gets it. */
export const HANDBACK = 0.35

export const RADIUS = 0.5
export const SPACING = 1.15
export const START_CROWD = 7
export const MAX_CROWD = 36
export const DOTS_PER_WALKER = 10
/** The further back, the less exactly a follower copies the hop: up to this many seconds early or late. */
export const SLOPPY = 0.18
/** Place in the queue from which it does not get any worse. */
export const SLOPPY_FROM = 24
/** A big crowd really is a longer one: this much road more, at most. */
export const STRETCH = 6

const PACE_MIN = 7
const PACE_GAIN = 4.8
/** On top of that the pace never quite stops rising. */
const PACE_CREEP = 1 / 900

const ramp = (distance: number, scale: number) => 1 - Math.exp(-Math.max(0, distance) / scale)
/** 0 at the start, creeping towards 1. The road gets mean long before it gets fast. */
export const difficulty = (distance: number) => ramp(distance, 85)
export const paceAt = (distance: number) => PACE_MIN + PACE_GAIN * ramp(distance, 280) + Math.max(0, distance) * PACE_CREEP
