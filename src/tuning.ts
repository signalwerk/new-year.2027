/** Every number that shapes how the game feels. Units: 1 = one walker wide. +y is down. */
export const DT = 1 / 120

export const GRAVITY = 38
export const JUMP = 13
/** Holding the button floats the jump for up to this long (seconds). */
export const HOLD_MAX = 0.24
export const HOLD_GRAVITY = 0.15
export const PAD_JUMP = 19

/** Forgiveness: a tap slightly before landing, or slightly after an edge, still counts. */
export const BUFFER = 0.14
export const COYOTE = 0.09

export const RADIUS = 0.5
export const SPACING = 1.15
export const START_CROWD = 7
export const MAX_CROWD = 26
export const DOTS_PER_WALKER = 12

const PACE_MIN = 6
const PACE_GAIN = 4.6
/** On top of that the pace never quite stops rising. */
const PACE_CREEP = 1 / 900

/** 0 at the start, creeping towards 1. */
export const difficulty = (distance: number) => 1 - Math.exp(-Math.max(0, distance) / 420)
export const paceAt = (distance: number) => PACE_MIN + PACE_GAIN * difficulty(distance) + Math.max(0, distance) * PACE_CREEP
