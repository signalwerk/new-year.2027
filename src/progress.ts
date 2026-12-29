import { levels, roster, starter, discoveries } from './levels'
import type { Battle } from './battle'

export type Save = {
  records: { best: number; stars: number; wins: number }[]
  hat: number
  silent: boolean
  level: number
  found: number[]
  opening: number[]
}
export const gear = ['No gear', 'Red scarf', 'Crown', 'Shades', 'Flower crown']
export const unlockAt = [0, 1, 3, 6, 9]
const key = 'dino-defenders-v1'
export function catalog(s: Save) {
  const owned = [...starter, ...s.found]
  if (s.records[0].stars) owned.push(6)
  if (s.records[1].stars) owned.push(7)
  return [...new Set(owned)]
}
export function read(): Save {
  const save: Save = {
    records: levels.map(() => ({ best: 0, stars: 0, wins: 0 })),
    hat: 0,
    silent: false,
    level: 0,
    opening: starter.slice(),
    found: [],
  }
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.records.forEach((r, i) => {
      const row = data.records?.[i]
      if (row) {
        r.wins = Math.max(0, row.wins | 0)
        r.best = Math.max(0, row.best | 0)
        r.stars = Math.min(Math.max(0, row.stars | 0), 3)
      }
    })
    const legacy = !Array.isArray(data.opening) && (Array.isArray(data.deck) || Array.isArray(data.records))
    const found = Array.isArray(data.found) ? data.found.slice() : []
    // Earlier versions gave away the bush and all discoveries on the first win.
    if (legacy) found.push(8, ...(save.records[0].stars ? discoveries : []))
    save.found = discoveries.filter((i) => found.includes(i))
    const unlocked = catalog(save)
    const chosen = data.opening ?? data.deck
    if (Array.isArray(chosen))
      save.opening = [...new Set([...chosen, ...starter])]
        .filter((i) => unlocked.includes(i))
        .slice(0, starter.length)
    if (Number.isInteger(data.hat) && total(save) >= unlockAt[data.hat]) save.hat = data.hat
    if (
      Number.isInteger(data.level) &&
      levels[data.level] &&
      (data.level === 0 || save.records[data.level - 1]?.stars)
    )
      save.level = data.level
    save.silent = !!data.silent
  } catch {
    /* A private tab can still play. */
  }
  return save
}
export function write(s: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
  } catch {
    return false
  }
  return true
}
export const total = (s: Save) => s.records.reduce((sum, v) => sum + v.stars, 0)
const rewards = [
  'Red scarf',
  'Level 3 nests from the start',
  'Royal crown',
  '20 extra starting berries',
  '',
  'Shades',
  '',
  '',
  'Flower crown',
]
export function finish(b: Battle, s: Save) {
  const before = total(s),
    previously = catalog(s)
  const record = s.records[b.map]
  if (b.state === 'won') record.wins++
  const high = b.score > record.best
  record.best = Math.max(record.best, b.score)
  record.stars = Math.max(record.stars, b.stars)
  const after = total(s)
  if (after > before && before === 0) s.hat = 1
  const additions = catalog(s)
    .filter((i) => !previously.includes(i))
    .map((i) => roster[i].name)
  return { high, unlock: [...additions, ...rewards.slice(before, after).filter(Boolean)], saved: write(s) }
}
