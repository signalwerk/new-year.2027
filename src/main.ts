import './style.css'
import { Band } from './audio.ts'
import { Renderer } from './render.ts'
import { Sim } from './sim.ts'
import type { SimEvent } from './sim.ts'
import { DT } from './tuning.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const muteButton = document.querySelector<HTMLButtonElement>('#mute')!
const news = document.querySelector<HTMLElement>('#news')!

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

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
const view = new Renderer(canvas)
const band = new Band(store.get('single-file.muted') === '1')

let best = Number(store.get('single-file.best')) || 0
let newBest = false
let paused = false
let slowFor = 0
let hops = 0
let leaps = 0
let sim = new Sim('title', view.viewW, onEvent)

function onEvent(e: SimEvent) {
  if (e.type === 'over') {
    const score = Math.floor(sim.steps)
    newBest = score > best
    if (newBest) {
      best = score
      store.set('single-file.best', String(best))
    }
    slowFor = 0.8
    news.textContent = `Game over. ${score} steps. ${newBest ? 'New best.' : `Best ${best}.`} Press space to march again.`
  }
  if (e.type === 'die' && !band.muted) navigator.vibrate?.(e.left ? 25 : 120)
  if (sim.phase !== 'title') band.play(e)
}

// ---- one button ------------------------------------------------------------

let pressedAt = 0

function press() {
  band.unlock()
  if (paused) {
    paused = false
    return
  }
  if (sim.phase === 'over') {
    if (sim.overFor < 0.6) return
    sim = new Sim('play', view.viewW, onEvent)
    news.textContent = ''
    return
  }
  pressedAt = performance.now()
  hops++
  sim.press()
}

function release() {
  if (pressedAt && performance.now() - pressedAt > 170) leaps++
  pressedAt = 0
  sim.release()
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  e.preventDefault()
  press()
})
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
// Stops iOS from zooming on double tap and from showing the magnifier.
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })

const KEYS = new Set(['Space', 'ArrowUp', 'Enter', 'KeyW'])
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.code === 'KeyM' && !e.repeat) return toggleMute()
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return pause(!paused)
  if (!KEYS.has(e.code) || e.target === muteButton) return
  e.preventDefault()
  if (!e.repeat) press()
})
window.addEventListener('keyup', (e) => {
  if (KEYS.has(e.code)) release()
})

function pause(on: boolean) {
  paused = on && sim.phase === 'play'
  if (paused) release()
}
window.addEventListener('blur', () => pause(true))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause(true)
    band.sleep()
  }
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

  // Teach by nudging: only until the player has done it once or twice.
  const hint = sim.phase !== 'play' || sim.distance > 90 ? 0 : hops < 3 ? 1 : leaps < 1 ? 2 : 0
  view.draw(sim, debt / DT, { score: Math.floor(sim.steps), best, newBest, hint, paused, calm: calm.matches, time: now / 1000 })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if (import.meta.env.DEV) Object.assign(window, { game: { get sim() { return sim } } })
