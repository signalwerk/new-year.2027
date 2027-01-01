import { batchLimit, nameLimit, rankingLimit, rankRuns, validRun } from './leaderboard-data.ts'
import type { Build, Rankings, Run } from './leaderboard-data.ts'

type LocalRun = Run & { synced: boolean }

const defaults: Record<Build, string> = { dev: 'Gast', neo: 'Neo', luan: 'Luan' }
const formatSteps = new Intl.NumberFormat('de-CH')
const workerUrl = import.meta.env.VITE_LEADERBOARD_URL?.trim().replace(/\/+$/, '')

export function createLeaderboard(build: Build, restart: () => void, store: {
  get(key: string): string | null
  set(key: string, value: string): void
}) {
  const dialog = document.querySelector<HTMLDialogElement>('#leaderboard')!
  const result = document.querySelector<HTMLElement>('#round-result')!
  const form = document.querySelector<HTMLFormElement>('#score-form')!
  const name = document.querySelector<HTMLInputElement>('#score-name')!
  const status = document.querySelector<HTMLElement>('#leaderboard-status')!
  const best = document.querySelector<HTMLOListElement>('#best-scores')!
  const total = document.querySelector<HTMLOListElement>('#total-steps')!
  const empty = document.querySelector<HTMLElement>('#leaderboard-empty')!
  const playAgain = document.querySelector<HTMLButtonElement>('#play-again')!
  const prefix = `single-file.runs.${build}.`
  const nameKey = `single-file.last-name.${build}`
  const memory = new Map<string, LocalRun>()
  let lastName = defaults[build]
  let current: { id: string; steps: number } | undefined
  let refreshing = false
  let refreshRequested = false

  function remember(run: LocalRun) {
    memory.set(run.id, run)
    try {
      localStorage.setItem(prefix + run.id, JSON.stringify(run))
    } catch {
      // Keep scores available for this visit even when persistence is disabled.
    }
  }

  function readLocal() {
    try {
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        if (!key?.startsWith(prefix)) continue
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as LocalRun | null
        if (saved && validRun(saved) && key === prefix + saved.id) {
          const previous = memory.get(saved.id)
          if (!previous || saved.synced === true) memory.set(saved.id, { ...saved, synced: saved.synced === true })
        }
      }
    } catch {
      // A browser can disable local storage.
    }
    return [...memory.values()]
  }

  function render(rankings: Rankings) {
    for (const [list, standings] of [[best, rankings.best], [total, rankings.total]] as const) {
      list.replaceChildren(...standings.slice(0, rankingLimit).map(({ name, steps }) => {
        const row = document.createElement('li')
        const player = document.createElement('span')
        const score = document.createElement('strong')
        player.textContent = name
        score.textContent = formatSteps.format(steps)
        row.append(player, score)
        return row
      }))
    }
    empty.hidden = rankings.best.length > 0
  }

  async function refresh() {
    refreshRequested = true
    if (refreshing) return
    refreshing = true
    try {
      while (refreshRequested) {
        refreshRequested = false
        const local = readLocal()
        const pending = local.filter(run => !run.synced).slice(0, batchLimit)
        try {
          if (!workerUrl) throw new Error('Offline')
          const response = await fetch(`${workerUrl}/leaderboards/${build}`, {
            method: pending.length ? 'POST' : 'GET',
            headers: pending.length ? { 'Content-Type': 'application/json' } : undefined,
            body: pending.length ? JSON.stringify(pending.map(({ id, name, steps }) => ({ id, name, steps }))) : undefined,
            signal: AbortSignal.timeout(3500),
          })
          if (!response.ok) throw new Error('Leaderboard unavailable')
          const rankings = await response.json() as Rankings
          if (!refreshRequested) render(rankings)
          pending.forEach(run => remember({ ...run, synced: true }))
          status.textContent = 'Online-Rangliste'
          refreshRequested ||= local.some(run => !memory.get(run.id)?.synced)
        } catch {
          render(rankRuns(readLocal()))
          status.textContent = 'Nur auf diesem Gerät gespeichert'
        }
      }
    } finally {
      refreshing = false
    }
  }

  name.maxLength = nameLimit
  name.addEventListener('input', () => name.setCustomValidity(''))
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    if (!current) return
    const run = { ...current, name: name.value.trim() }
    if (!validRun(run)) {
      name.setCustomValidity('Bitte gib einen Namen mit 1 bis 24 Zeichen ein.')
      name.reportValidity()
      return
    }
    remember({ ...run, synced: false })
    lastName = run.name
    store.set(nameKey, lastName)
    current = undefined
    form.hidden = true
    render(rankRuns(readLocal()))
    status.textContent = 'Ergebnis gespeichert'
    status.focus()
    void refresh()
  })

  dialog.addEventListener('cancel', (event) => event.preventDefault())
  playAgain.addEventListener('click', () => {
    current = undefined
    dialog.close()
    restart()
  })
  window.addEventListener('online', () => {
    if (dialog.open || readLocal().some(run => !run.synced)) void refresh()
  })
  if (workerUrl && readLocal().some(run => !run.synced)) void refresh()

  return {
    get open() { return dialog.open },
    show(steps: number, personalBest: number, newBest: boolean) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
      current = { id, steps }
      name.value = store.get(nameKey) ?? lastName
      name.setCustomValidity('')
      form.hidden = false
      result.textContent = `${formatSteps.format(steps)} ${steps === 1 ? 'Schritt' : 'Schritte'}. ${newBest ? 'Neuer Geräterekord!' : `Geräterekord: ${formatSteps.format(personalBest)}`}`
      status.textContent = workerUrl ? 'Rangliste wird geladen …' : 'Nur auf diesem Gerät gespeichert'
      render(rankRuns(readLocal()))
      dialog.showModal()
      void refresh()
    },
  }
}
