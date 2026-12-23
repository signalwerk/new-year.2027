/** A tiny stroke alphabet, drawn with the same fat round pen as everything else. Height 6. */
const G: Record<string, [width: number, path: string]> = {
  A: [4, 'M0 6V2a2 2 0 0 1 4 0V6M0 4H4'],
  B: [4, 'M0 0H2.4a1.5 1.5 0 0 1 0 3H0M2.4 3a1.5 1.5 0 0 1 0 3H0V0'],
  C: [4, 'M4 1.8a2 2 0 0 0-4 0v2.4a2 2 0 0 0 4 0'],
  D: [4, 'M0 0H2a2 2 0 0 1 2 2V4a2 2 0 0 1-2 2H0Z'],
  E: [3.6, 'M3.6 0H0V6H3.6M0 3H3'],
  F: [3.6, 'M3.6 0H0V6M0 3H3'],
  G: [4, 'M4 1.6a2 2 0 0 0-4 .4v2a2 2 0 0 0 4 0V3.4H2.4'],
  H: [4, 'M0 0V6M4 0V6M0 3H4'],
  I: [0, 'M0 0V6'],
  K: [3.8, 'M0 0V6M3.8 0L0 3.6M1.5 2.4L3.8 6'],
  L: [3.4, 'M0 0V6H3.4'],
  M: [5, 'M0 6V0L2.5 3.4L5 0V6'],
  N: [4, 'M0 6V0L4 6V0'],
  O: [4, 'M0 2a2 2 0 0 1 4 0v2a2 2 0 0 1-4 0Z'],
  P: [4, 'M0 6V0H2.3a1.7 1.7 0 0 1 0 3.4H0'],
  R: [4, 'M0 6V0H2.3a1.7 1.7 0 0 1 0 3.4H0M2 3.4L4 6'],
  S: [4, 'M3.9 1.4A1.7 1.5 0 0 0 2.2 0H1.7a1.5 1.5 0 0 0 0 3h.7a1.5 1.5 0 0 1 0 3H1.8A1.7 1.5 0 0 1 .1 4.6'],
  T: [4, 'M0 0H4M2 0V6'],
  U: [4, 'M0 0V4a2 2 0 0 0 4 0V0'],
  V: [4, 'M0 0L2 6L4 0'],
  W: [5.6, 'M0 0L1.3 6L2.8 1.6L4.3 6L5.6 0'],
  X: [3.6, 'M0 1.6L3.6 6M3.6 1.6L0 6'],
  Y: [4, 'M0 0L2 3L4 0M2 3V6'],
  '0': [4, 'M0 2a2 2 0 0 1 4 0v2a2 2 0 0 1-4 0Z'],
  '1': [1.6, 'M0 1.3L1.6 0V6'],
  '2': [4, 'M0 1.9a2 1.9 0 0 1 4 0C4 3.4 0 4.4 0 6H4'],
  '3': [4, 'M.2 0H3.8L1.7 2.4H2a1.9 1.8 0 1 1-2 2.3'],
  '4': [4, 'M3 6V0L0 4.3H4'],
  '5': [4, 'M3.7 0H.5L.2 2.7C1 2.2 4 1.9 4 4.1A2 1.9 0 0 1 0 4.6'],
  '6': [4, 'M3.1 0L.4 3.1M0 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
  '7': [4, 'M0 0H4L1.4 6'],
  '8': [4, 'M.3 1.5a1.7 1.5 0 1 0 3.4 0a1.7 1.5 0 1 0-3.4 0M0 4.5a2 1.5 0 1 0 4 0a2 1.5 0 1 0-4 0'],
  '9': [4, 'M.9 6L3.6 2.9M0 2a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
}

const SPACE = 3.6
const TRACK = 2.1
const cache = new Map<string, Path2D>()

/** Calls `each` per letter with its x offset; returns the total width. */
export function layout(text: string, wide: (ch: string) => number | undefined, each?: (ch: string, x: number, path?: Path2D) => void) {
  let x = 0
  for (const ch of text) {
    if (ch === ' ') {
      x += SPACE
      continue
    }
    const own = wide(ch)
    const g = G[ch]
    if (own === undefined && !g) continue
    if (each) {
      if (own === undefined && !cache.has(ch)) cache.set(ch, new Path2D(g[1]))
      each(ch, x, own === undefined ? cache.get(ch) : undefined)
    }
    x += (own ?? g[0]) + TRACK
  }
  return Math.max(0, x - TRACK)
}
