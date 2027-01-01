import './style.css'
import { Band } from './audio.ts'
import { greetings } from './greetings.ts'
import { createLeaderboard } from './leaderboard.ts'
import { Renderer } from './render.ts'
import { Sim } from './sim.ts'
import type { SimEvent } from './sim.ts'
import { DT } from './tuning.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!
const muteButton = document.querySelector<HTMLButtonElement>('#mute')!
const news = document.querySelector<HTMLElement>('#news')!
const greeting = document.querySelector<HTMLDialogElement>('#greeting')!
const recipient = window.location.pathname.toLowerCase().replace(/\/index\.html$/, '/').split('/').filter(Boolean).at(-1)
const build = recipient === 'neo' || recipient === 'luan' ? recipient : 'dev'

const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      // Private mode: the best score simply lasts for this visit.
    }
  },
}

const leaderboard = createLeaderboard(build, restart, store)
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
const view = new Renderer(canvas)
const band = new Band(store.get('single-file.muted') === '1')

const bestKey = `single-file.best.${build}`
const legacyBest = build === 'dev' ? store.get('single-file.best') : null
let best = Number(store.get(bestKey) ?? legacyBest) || 0
let newBest = false
let paused = false
let slowFor = 0
let hops = 0
let sim = new Sim('title', view.viewW, onEvent)

function onEvent(e: SimEvent) {
  if (e.type === 'over') {
    const score = Math.floor(sim.steps)
    newBest = score > best
    if (newBest) {
      best = score
      store.set(bestKey, String(best))
    }
    slowFor = 0.8
    const record = newBest ? 'Neuer Geräterekord!' : `Der Geräterekord liegt bei ${best} ${best === 1 ? 'Schritt' : 'Schritten'}.`
    news.textContent = `Spiel vorbei. ${score} ${score === 1 ? 'Schritt' : 'Schritte'}. ${record}`
    window.setTimeout(() => leaderboard.show(score, best, newBest), 850)
  }
  if (e.type === 'die' && !band.muted) navigator.vibrate?.(e.left ? 25 : 120)
  if (sim.phase !== 'title') band.play(e)
}

// ---- one button ------------------------------------------------------------

function press() {
  if (sim.phase === 'over') return
  band.unlock()
  if (paused) {
    paused = false
    return
  }
  hops++
  sim.press()
}

function restart() {
  band.unlock()
  sim = new Sim('play', view.viewW, onEvent)
  news.textContent = ''
  canvas.focus()
}

if (build !== 'dev') {
  const { title, message, invitation, dates } = greetings[build]
  document.querySelector('#greeting-title')!.textContent = title
  document.querySelector('#greeting-message')!.textContent = message
  document.querySelector('#greeting-invitation')!.textContent = invitation
  const schedule = document.querySelector('#greeting-dates')!
  for (const { date, label } of dates) {
    const item = document.createElement('li')
    const time = document.createElement('time')
    time.dateTime = date
    time.textContent = label
    item.append(time)
    schedule.append(item)
  }
  greeting.addEventListener('cancel', (event) => event.preventDefault())
  document.querySelector('#greeting-start')!.addEventListener('click', () => {
    greeting.close()
    canvas.focus()
    press()
  })
  greeting.showModal()
  greeting.scrollTop = 0
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  e.preventDefault()
  press()
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
// Stops iOS from zooming on double tap and from showing the magnifier.
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })

const KEYS = new Set(['Space', 'ArrowUp', 'Enter', 'KeyW'])
window.addEventListener('keydown', (e) => {
  if (greeting.open || leaderboard.open) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'KeyM' && !e.repeat) return toggleMute()
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return pause(!paused)
  if (!KEYS.has(e.code) || e.target === muteButton || e.target === pauseButton) return
  e.preventDefault()
  if (!e.repeat) press()
})

function pause(on: boolean) {
  paused = on && sim.phase === 'play'
}
window.addEventListener('blur', () => pause(true))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause(true)
    band.sleep()
  }
})

pauseButton.addEventListener('click', () => {
  band.unlock()
  pause(!paused)
  pauseButton.blur()
})

function toggleMute() {
  band.setMuted(!band.muted)
  store.set('single-file.muted', band.muted ? '1' : '0')
  showMute()
}
function showMute() {
  muteButton.setAttribute('aria-pressed', String(band.muted))
}
muteButton.addEventListener('click', () => {
  band.unlock()
  toggleMute()
  muteButton.blur()
})
showMute()

// ---- loop --------------------------------------------------------------------

new ResizeObserver(() => {
  view.resize()
  sim.setView(view.viewW)
}).observe(canvas)

let last = performance.now()
let debt = 0

function frame(now: number) {
  const real = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!paused) {
    slowFor = Math.max(0, slowFor - real)
    debt += real * (slowFor > 0 ? 0.3 : 1)
    while (debt >= DT) {
      sim.step()
      debt -= DT
    }
  }
  band.march(sim.phase === 'play' && !paused, sim.walkers.length, sim.pace)

  // Only there while there is something to pause.
  if (pauseButton.hidden !== (sim.phase !== 'play')) pauseButton.hidden = sim.phase !== 'play'
  const pressed = String(paused)
  if (pauseButton.getAttribute('aria-pressed') !== pressed) {
    pauseButton.setAttribute('aria-pressed', pressed)
    pauseButton.setAttribute('aria-label', paused ? 'Spiel fortsetzen' : 'Spiel pausieren')
  }

  // Teach by nudging: only until the player has done it once or twice.
  const hint = sim.phase === 'play' && sim.distance < 90 && hops < 3
  view.draw(sim, debt / DT, { score: Math.floor(sim.steps), best, newBest, hint, paused, calm: calm.matches, time: now / 1000 })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if (import.meta.env.DEV) Object.assign(window, { game: { get sim() { return sim } } })
