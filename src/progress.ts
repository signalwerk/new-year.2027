import { levels } from './levels'
import type { Battle } from './battle'

export type Save = { records: { best: number; stars: number }[]; hat: number; silent: boolean; level: number }
export const gear = ['No gear', 'Red scarf', 'Crown', 'Shades', 'Flower crown']
export const unlockAt = [0, 1, 3, 6, 9]
const key = 'dino-defenders-v1'
export function read(): Save {
  const save: Save = { records: levels.map(() => ({ best: 0, stars: 0 })), hat: 0, silent: false, level: 0 }
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.records.forEach((r, i) => {
      const row = data.records?.[i]
      if (row) {
        r.best = Math.max(0, row.best | 0)
        r.stars = Math.min(Math.max(0, row.stars | 0), 3)
      }
    })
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
  'Rank 3 upgrades',
  'Royal crown',
  '20 extra starting berries',
  '',
  'Shades',
  '',
  '',
  'Flower crown',
]
export function finish(b: Battle, s: Save) {
  const before = total(s)
  const record = s.records[b.map]
  const high = b.score > record.best
  record.best = Math.max(record.best, b.score)
  record.stars = Math.max(record.stars, b.stars)
  const after = total(s)
  if (after > before && before === 0) s.hat = 1
  return { high, unlock: rewards.slice(before, after).filter(Boolean), saved: write(s) }
}
