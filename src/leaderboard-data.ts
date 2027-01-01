export const builds = ['dev', 'neo', 'luan'] as const
export type Build = typeof builds[number]
export type Run = { id: string; name: string; steps: number }
type Standing = { name: string; steps: number }
export type Rankings = { best: Standing[]; total: Standing[] }

export const nameLimit = 24
export const batchLimit = 20
export const rankingLimit = 20

export function validRun(value: unknown): value is Run {
  if (typeof value !== 'object' || value === null) return false
  const { id, name, steps } = value as Partial<Run>
  return typeof id === 'string' && /^[a-f0-9]{32}$/.test(id)
    && typeof name === 'string' && name === name.trim() && name.length > 0 && name.length <= nameLimit
    && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name)
    && typeof steps === 'number' && Number.isSafeInteger(steps) && steps >= 0
}

export function rankRuns(runs: Iterable<Run>): Rankings {
  const players = new Map<string, { name: string; best: number; total: number }>()
  for (const { name, steps } of runs) {
    const key = name.normalize('NFC').toLowerCase()
    const player = players.get(key) ?? { name, best: 0, total: 0 }
    player.best = Math.max(player.best, steps)
    player.total = Math.min(Number.MAX_SAFE_INTEGER, player.total + steps)
    players.set(key, player)
  }
  const rank = (field: 'best' | 'total') => Array.from(players.values(), (player) => ({
    name: player.name,
    steps: player[field],
  })).sort((a, b) => b.steps - a.steps || a.name.localeCompare(b.name, 'de')).slice(0, rankingLimit)
  return { best: rank('best'), total: rank('total') }
}
