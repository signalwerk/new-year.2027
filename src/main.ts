import './style.css'
import * as T from 'three'
import { Island, light } from './island'
import { clearGroup } from './shapes'
import { makeDino } from './dino'
import { Arena } from './arena'
import { Audio } from './audio'
import { Battle, clamp, limit, towerCost } from './battle.ts'
import { heroes, load, outfitCost, reward, store, unlocked, upgradeCost } from './progress'
import { icon } from './icons'
import * as view from './views'

const canvas = document.querySelector('canvas')!
const get = (id: string) => document.getElementById(id)!
const ui = get('ui')
const overlay = document.createElement('div')
get('game').append(overlay)
const save = load()
const audio = new Audio(save)
function createRenderer() {
  try {
    return new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch (error) {
    overlay.innerHTML = view.screen(
      'Dino Rumble',
      '<p>This game needs WebGL 2. Open it in a browser with hardware acceleration enabled.</p>',
      '',
      '',
    )
    throw error
  }
}
const renderer = createRenderer()
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const island = new Island()
let arena: Arena | undefined
let mode: 'home' | 'ready' | 'playing' | 'ended' = 'home'
let dialog = ''
let appearance = { id: 0, skin: 0, hat: 0 }
let site = 0
let previous = -1,
  clock = 0,
  leftover = 0,
  time = 0,
  pointer = -1
let tips = true
let guideBack = ''
let cache = ''
const keys = new Set<string>()
const saveNow = () => {
  if (!store(save) && !get('storage-note')) {
    const n = document.createElement('div')
    n.id = 'storage-note'
    n.textContent = 'Browser storage unavailable. Progress lasts until you close the game.'
    document.body.append(n)
  }
}
function home() {
  dialog = ''
  ui.inert = false
  pointer = -1
  mode = 'home'
  overlay.replaceChildren()
  arena?.dispose()
  arena = undefined
  ui.innerHTML = view.homeView(save)
  island.dress(save.selected, save.skins, save.hats)
}
function resize() {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, 2024 / Math.max(innerWidth, innerHeight)))
  renderer.setSize(innerWidth, innerHeight, false)
  island.resize(innerWidth / innerHeight)
  arena?.resize(renderer)
  if (dialog) {
    if (arena) {
      arena.render(0, time)
      renderer.render(arena.scene, arena.camera)
    } else {
      renderer.render(island.scene, island.camera)
    }
  }
}
function portrait() {
  const target = get('portrait') as HTMLCanvasElement
  const { id, skin, hat } = appearance
  const scene = new T.Scene()
  light(scene)
  const cam = new T.OrthographicCamera(-3.05, 3.05, 3.05, -3.05, 0.01, 25)
  cam.position.set(0, 3.8, 10)
  cam.lookAt(0, 2.334, 0)
  const preview = makeDino(scene, id, skin, hat, true)
  preview.root.rotation.y = -0.49
  preview.animate(0.2)
  const w = Math.min(420, canvas.width, canvas.height)
  const out = new T.WebGLRenderTarget(w, w, { samples: 4 })
  out.texture.colorSpace = T.SRGBColorSpace
  renderer.setRenderTarget(out)
  renderer.render(scene, cam)
  const data = new Uint8Array(4 * w * w)
  renderer.readRenderTargetPixels(out, 0, 0, w, w, data)
  renderer.setRenderTarget(null)
  target.width = target.height = w
  const ctx = target.getContext('2d')!
  const picture = ctx.createImageData(w, w)
  for (let i = 0; i < w; i++) picture.data.set(data.subarray((w - 1 - i) * w * 4, (w - i) * w * 4), i * w * 4)
  ctx.putImageData(picture, 0, 0)
  out.dispose()
  clearGroup(scene)
  target.onclick = () => {
    audio.effect('poof')
    target.animate([{ scale: 1 }, { scale: 1.14, rotate: '6deg' }, { scale: 1 }], { duration: 310 })
  }
}
function modal(name: string) {
  if (name === 'guide') guideBack = dialog
  dialog = name
  pointer = -1
  keys.clear()
  const b = arena?.b
  switch (name) {
    case 'dinos':
      overlay.innerHTML = view.dinoView(save, appearance.id, appearance.skin, appearance.hat)
      portrait()
      break
    case 'upgrades':
      overlay.innerHTML = view.upgradeView(save)
      break
    case 'map':
      overlay.innerHTML = view.mapView(save)
      break
    case 'guide':
      overlay.innerHTML = view.guide()
      break
    case 'settings':
      overlay.innerHTML = view.settings(save)
      break
    case 'pause':
      overlay.innerHTML = view.pauseView(save)
      break
    case 'tower':
      overlay.innerHTML = view.towerView(b!, site)
      break
    default:
      overlay.replaceChildren()
  }
  ui.inert = Boolean(name)
}
function lookAt(k: number) {
  appearance = { id: k, skin: save.skins[k], hat: save.hats[k] }
  modal('dinos')
}
function play() {
  modal('')
  arena?.dispose()
  const b = new Battle(save)
  leftover = 0
  mode = 'ready'
  ui.innerHTML = view.hud(b)
  arena = new Arena(b, save, ui, renderer)
  const a = arena
  b.effect = (e) => {
    a.event(e)
    audio.effect(e.type)
  }
  previous = 1
  cache = ''
  tips = b.stage === 0 && unlocked(save) === 0
  refresh(b)
}
function start() {
  if (mode !== 'ready') return
  mode = 'playing'
  get('ready').hidden = true
  audio.effect('wave')
}
function finish(b: Battle) {
  mode = 'ended'
  pointer = -1
  keys.clear()
  const r = reward(save, b.ended === 'won', b.hp, b.max, b.score, b.treasure)
  saveNow()
  audio.effect(b.ended)
  ui.inert = true
  dialog = 'results'
  overlay.innerHTML = view.resultView(b, r)
  if (b.ended === 'won') confetti()
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const paper = ['#ffcd14', '#ffe882', '#93eb29', '#ff5c68', '#a279ff', '#36d9ff']
  for (let i = 0; i < 48; i++) {
    const shape = document.createElement('i')
    shape.className = 'confetti'
    shape.style.background = paper[i % paper.length]
    shape.style.left = Math.random() * 100 + '%'
    overlay.append(shape)
    const drop = shape.animate(
      [
        { transform: 'translateY(-8vh) rotate(0deg)' },
        {
          transform: 'translate(' + (Math.random() - 0.5) * 27 + 'vw, 107vh) rotate(790deg) rotateX(720deg)',
        },
      ],
      { delay: Math.random() * 620, duration: 1511 + Math.random() * 1920, easing: 'ease-in' },
    )
    drop.onfinish = () => shape.remove()
  }
}
function refresh(b: Battle) {
  const status = [
    b.pickups,
    b.score,
    b.hp,
    b.wave,
    b.berries,
    b.towers.map((t) => t.rank),
    Math.ceil(b.cooldown * 10),
    b.intermission > 0,
    mode,
  ].join('-')
  if (status !== cache) {
    cache = status
    get('health').textContent = b.hp + '/' + b.max
    const stamp = get('stamp')
    stamp.hidden = b.pickups !== 1
    stamp.textContent = 'Stampede 1 / 2'
    get('berries').textContent = String(b.berries)
    get('wave').textContent = 'Wave ' + b.wave + ' / ' + b.waves
    get('score').textContent = b.score.toLocaleString()
    const p = get('power')
    p.textContent = b.cooldown > 0 ? Math.ceil(b.cooldown) + 's' : heroes[b.hero].power
    const power = p.parentElement as HTMLButtonElement
    power.disabled = b.cooldown > 0 || b.intermission > 0 || mode === 'ready'
    power.style.setProperty('--charge', 100 * (1 - b.cooldown / b.recharge) + '%')
    for (const [i, t] of b.towers.entries()) {
      const cost = towerCost[t.rank],
        el = arena!.towerEls[i]
      const cls = 'pad' + (cost > b.berries ? ' poor' : '') + (t.rank ? ' built' : '')
      if (el.className !== cls || el.dataset.rank !== String(t.rank)) {
        el.className = cls
        el.dataset.rank = String(t.rank)
        el.setAttribute(
          'aria-label',
          t.rank ? 'Upgrade level ' + t.rank + ' tower' : 'Build tower ' + (i + 1),
        )
        el.innerHTML =
          (t.rank ? '' : '<span class="plus">+</span>') +
          '<span class="cost">' +
          (cost ? icon('berry') + cost : 'Max') +
          '</span>'
      }
    }
  }
  if (previous !== b.wave) {
    previous = b.wave
    audio.effect('wave')
    arena!.hero.cheer(b.time)
  }
  const banner = get('banner')
  banner.hidden = b.intermission <= 0
  if (!banner.hidden)
    banner.textContent =
      b.intermission > 1.38 ? 'Wave clear! +2 berries' : b.finalBoss ? 'Boss wave!' : 'Wave ' + b.wave
  get('progress').style.width = 100 * b.waveProgress + '%'
  const hint = get('tip')
  let message = ''
  if (tips && b.wave === 1 && mode === 'playing') {
    if (b.time >= 2.5 && b.time < 6 && !b.towers.some((t) => t.rank)) message = 'Tap a + to build a tower!'
    else if (b.time >= 7 && b.time < 10.5 && b.cooldown === 0) message = 'Tap Mega roar or press Space!'
  }
  hint.hidden = !message
  if (hint.textContent !== message) hint.textContent = message
}
function close() {
  if (dialog === 'results' || dialog === '') return
  if (dialog === 'guide') return modal(guideBack)
  modal('')
}
function act(action: string) {
  audio.unlock()
  audio.effect('tap')
  const [cmd, arg] = action.split('-'),
    i = Number(arg)
  const b = arena?.b
  switch (cmd) {
    case 'home':
      home()
      break
    case 'play':
      play()
      break
    case 'retry':
      if (b) {
        save.stage = b.stage
        saveNow()
        play()
      }
      break
    case 'resume':
    case 'close':
      close()
      break
    case 'level':
      if (i <= unlocked(save)) {
        save.stage = i
        saveNow()
        play()
      }
      break
    case 'unlock':
      home()
      lookAt(heroes.findIndex((h) => h.unlock === unlocked(save)))
      break
    case 'dinos':
      lookAt(save.selected)
      break
    case 'next':
    case 'prev':
      lookAt((appearance.id + heroes.length + (cmd === 'next' ? 1 : -1)) % heroes.length)
      break
    case 'hero':
      lookAt(i)
      break
    case 'skin':
    case 'hat':
      appearance[cmd] = i
      modal('dinos')
      break
    case 'equip': {
      const { id, skin, hat } = appearance
      const cost = outfitCost(save, skin, hat)
      if (cost > save.coins || unlocked(save) < heroes[id].unlock) break
      save.coins -= cost
      if (!save.dyes.includes(skin)) save.dyes.push(skin)
      if (!save.accessories.includes(hat)) save.accessories.push(hat)
      save.selected = id
      save.hats[id] = hat
      save.skins[id] = skin
      saveNow()
      audio.effect('build')
      modal('')
      home()
      island.dinos[0].cheer(time)
      break
    }
    case 'upgrades':
    case 'settings':
    case 'guide':
    case 'pause':
    case 'map':
      if (mode === 'ended') {
        home()
      }
      modal(cmd)
      break
    case 'music':
    case 'sound':
      save[cmd] = !save[cmd]
      saveNow()
      modal(dialog)
      break
    case 'difficulty':
      save.difficulty = i
      saveNow()
      modal(dialog)
      break
    case 'buy': {
      const r = save.ranks[i],
        cost = upgradeCost(r)
      if (save.coins >= cost && r < 4) {
        save.coins -= cost
        save.ranks[i]++
        saveNow()
        audio.effect('build')
        ui.innerHTML = view.homeView(save)
        modal('upgrades')
      }
      break
    }
    case 'tower':
      site = i
      modal('tower')
      break
    case 'build':
      if (b && b.build(site, i)) {
        arena!.rebuild()
        modal('')
        refresh(b)
      }
      break
    case 'power':
      if (b && mode === 'playing') b.power()
      break
  }
}
document.addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
  if (button && !button.disabled) act(button.dataset.act!)
})
function aim(x: number) {
  if (arena) arena.b.goal = clamp(arena.toLane(x), -limit, limit)
}
canvas.addEventListener('pointerdown', (e) => {
  if (dialog || e.button !== 0) return
  audio.unlock()
  if (mode === 'home') {
    const pt = new T.Vector3()
    for (const d of island.dinos) {
      pt.copy(d.root.position)
      pt.y += d.root.scale.x * 2.1
      pt.project(island.camera)
      if (
        Math.abs(pt.x - ((2 * e.clientX) / innerWidth - 1)) < 0.24 &&
        Math.abs(pt.y - (1 - (2 * e.clientY) / innerHeight)) < 0.53
      ) {
        d.cheer(time)
        if (save.sound) {
          const f = [440, 330, 523, 659][d.kind]
          audio.tone(f, f * 1.5, 0.187, 0.1, 'triangle')
          audio.tone(f * 1.5, f * 1.32, 0.133, 0.1, 'triangle', 0.139)
        }
        const heart = document.createElement('div')
        heart.className = 'reaction'
        heart.style.left = (1 + pt.x) * 50 + '%'
        heart.style.top = (1 - pt.y) * 50 - 13 + '%'
        heart.innerHTML = icon('heart')
        ui.prepend(heart)
        heart.onanimationend = () => heart.remove()
        return
      }
    }
  } else if (arena && pointer === -1) {
    start()
    pointer = e.pointerId
    canvas.setPointerCapture(e.pointerId)
    aim(e.clientX)
  }
})
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === pointer) aim(e.clientX)
})
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === pointer) pointer = -1
})
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const key = e.key.toLowerCase()
  if (key === 'escape' || key === 'p') {
    if (e.repeat) return
    if (dialog) close()
    else if (arena) modal('pause')
    return
  }
  if (dialog || e.repeat) return
  if (key === 'enter' && mode === 'home' && document.activeElement === document.body) {
    act('play')
    return
  }
  if (!arena) return
  audio.unlock()
  if (['arrowleft', 'arrowright', 'a', 'd', ' ', 'enter'].includes(key)) {
    if (key === 'enter' && document.activeElement instanceof HTMLButtonElement) return
    e.preventDefault()
    if (key === ' ' && mode === 'playing') arena.b.power()
    start()
    keys.add(key)
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
function pause() {
  keys.clear()
  pointer = -1
  if (mode === 'playing' && !dialog) modal('pause')
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', resize)
function frame(ms: number) {
  const dt = Math.min((ms - clock) * 0.001, 0.1)
  time += dt
  clock = ms
  if (dialog) return
  if (!arena) {
    island.animate(time)
    renderer.render(island.scene, island.camera)
    return
  }
  const b = arena.b
  if (mode === 'playing') {
    audio.music()
    const dx =
      Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'))
    leftover += dt
    while (leftover >= 1 / 60) {
      if (dx) b.goal = clamp(b.goal + dx * 0.163, -limit, limit)
      b.step(1 / 60)
      leftover -= 1 / 60
    }
    refresh(b)
  }
  arena.render(mode === 'ready' ? 0 : dt, time)
  renderer.render(arena.scene, arena.camera)
  if (b.ended) finish(b)
}
resize()
home()
renderer.setAnimationLoop(frame)
