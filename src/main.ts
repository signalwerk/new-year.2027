import './style.css'
import { Battle, MAX_LIFE, rankPrice, gifts, type Gift, type Dino, type Enemy } from './battle'
import { View } from './view'
import { AudioKit } from './audio'
import { levels, nearest, roster, skills, type Point } from './levels'
import { Effects, type Choice } from './fx'
import { icon } from './art'
import { read, write, total, finish } from './progress'
import {
  art,
  el,
  hud,
  overlay,
  orders,
  pause,
  guide,
  mapPanel,
  confirmReset,
  resultPanel,
  coach,
  giftPanel,
  note,
} from './hud'

const verifying = import.meta.env.DEV && new URLSearchParams(location.search).has('verify')
const save = read(),
  audio = new AudioKit()
audio.muted = save.silent
let b: Battle, view: View, fx: Effects
let warned = false
let speed = 1,
  clock = 0,
  acc = 0,
  previous = 0
let choice: Choice = {},
  panel = '',
  dismiss = 0,
  selection = '',
  nextLevel = 0
let result: ReturnType<typeof finish> | undefined,
  showResult = 0
const world = el('world') as HTMLCanvasElement
const setText = (id: string, text: string) => {
  const o = el(id)
  if (o.textContent !== text) o.textContent = text
}
function setup(idx: number) {
  dismiss = 0
  warned = false
  b = new Battle(idx, total(save))
  if (view) {
    view.reset(b)
    fx.particles = []
    fx.aim = undefined
  } else {
    view = new View(b, world)
    fx = new Effects(view)
  }
  view.hat = save.hat
  save.level = idx
  write(save)
  speed = 1
  acc = clock = 0
  selection = panel = ''
  choice = {}
  result = undefined
  hud(b)
  overlay()
  el('audio').innerHTML = icon(audio.muted ? 'muted' : 'sound')
  el('audio').setAttribute('aria-pressed', String(!audio.muted))
  bind()
  setChoice({})
  refresh()
  if (verifying) Object.assign(window, { game: b, view })
}
function toast(title: string, tip = '', duration = 2.4) {
  note(title, tip)
  dismiss = clock + duration
}
function setChoice(c: Choice) {
  choice = c
  coach(b, !Object.keys(choice).length)
  fx.aim = undefined
  const { type, site, squad, power } = c
  el('orders').hidden = !squad
  if (!squad) el('orders').replaceChildren()
  el('hint').replaceChildren()
  el('shop').hidden = !!squad
  if (squad) {
    orders(b, squad)
    refreshOrders()
  }
  el('hint').hidden = !(type !== undefined || site !== undefined || power)
  const close = '<button id="cancel" aria-label="Cancel">' + icon('x') + '</button>'
  if (type !== undefined) {
    const item = roster[type]
    el('hint').innerHTML = '<div><strong>Tap a + to build</strong><p>' + item.tip + '</p></div>' + close
  }
  if (site !== undefined) el('hint').innerHTML = '<strong>Choose a defender below</strong>' + close
  if (power)
    el('hint').innerHTML =
      '<div><strong>' +
      (power === 'rally' ? 'Tap a raider or trail to rally' : 'Tap the trail to strike') +
      '</strong><p>' +
      (power === 'rally'
        ? 'Everyone attacks faster for 6 seconds.'
        : 'Knocks back and stuns a whole group.') +
      '</p></div>' +
      close
  for (const button of document.querySelectorAll<HTMLElement>('[data-build]')) {
    const selected = type === Number(button.dataset.build)
    button.classList.toggle('selected', selected)
    button.setAttribute('aria-pressed', String(selected))
  }
  for (const k of ['meteor', 'rally']) el(k).classList.toggle('selected', power === k)
  world.style.cursor = power || type !== undefined || squad ? 'crosshair' : 'default'
}
function refreshOrders() {
  const s = choice.squad
  if (!s) return
  if (el('upgrade')) el('upgrade').classList.toggle('poor', rankPrice(s) > b.berries)
  const btn = el('skill') as HTMLButtonElement | null
  if (btn) {
    btn.disabled = b.skillCooldown > 0
    btn.querySelector('span')!.textContent = b.skillCooldown
      ? Math.ceil(b.skillCooldown) + 's'
      : skills[s.type].name
  }
}
function refresh() {
  if (clock > dismiss) el('announce').hidden = true
  const boss = b.wave === 7 ? b.enemies.find((e) => e.kind === 'boss' && e.hp > 0) : undefined
  const id = [
    boss?.hp,
    Math.floor((boss?.roar ?? 0) * 10),
    b.berries,
    b.life,
    b.wave,
    b.state,
    Math.ceil(b.wait),
    Math.ceil(b.rally),
    Math.ceil(b.meteor),
    Math.ceil(b.skillCooldown),
    Math.floor(b.ammo * 12),
    b.charge,
    b.chargeGoal,
    b.bopHits,
    b.stampedes,
    b.shields,
    b.wave === 0 ? Math.floor(b.clock) : 0,
  ].join('/')
  if (selection === id) return
  selection = id
  coach(b, !Object.keys(choice).length)
  const herd = el('stampede')
  herd.hidden = b.state !== 'fight'
  if (!herd.hidden) {
    const charged = b.charge === b.chargeGoal
    herd.classList.toggle('full', charged)
    herd.querySelector('i')!.style.width = (100 * b.charge) / b.chargeGoal + '%'
    herd.querySelector('b')!.textContent = charged ? 'GO!' : b.charge + '/' + b.chargeGoal
    herd.setAttribute(
      'aria-label',
      'Stampede ' +
        (charged ? 'ready' : b.charge + ' of ' + b.chargeGoal) +
        ' · ' +
        Math.floor(b.ammo) +
        ' bops',
    )
    herd.querySelectorAll<SVGElement>('.bop').forEach((el, i) => {
      el.style.opacity = String(Math.min(1, Math.max(0.2, b.ammo - i)))
      el.classList.toggle('empty', i >= Math.floor(b.ammo))
    })
  }
  el('shields').hidden = !b.shields
  if (b.shields) setText('shields', '+' + b.shields)
  setText('money', String(b.berries))
  setText('lives', b.life + '/' + MAX_LIFE)
  setText('wave', 'Wave ' + (b.wave + 1) + '/' + b.level.waves.length)
  el('lives').classList.toggle('danger', b.life <= 6)
  const ready = b.state === 'ready',
    rest = b.state === 'break'
  el('powers').hidden = ready || b.done
  el('start').hidden = !ready && !rest
  el('map').hidden = !ready
  el('start').parentElement!.classList.toggle('skip', rest)
  if (rest) el('start').querySelector('span')!.textContent = 'Next wave · ' + Math.ceil(b.wait)
  for (const name of ['rally', 'meteor'] as const) {
    const o = el(name) as HTMLButtonElement
    o.disabled = b[name] > 0 || rest
    o.querySelector('b')!.textContent = b[name] > 0 ? String(Math.ceil(b[name])) : ''
  }
  for (const button of document.querySelectorAll<HTMLElement>('[data-build]')) {
    button.classList.toggle('poor', roster[Number(button.dataset.build)].price > b.berries)
  }
  if (choice.squad && skills[choice.squad.type] && !!el('skill') !== (b.state === 'fight'))
    orders(b, choice.squad)
  refreshOrders()
}
function buy(i: number, site: number) {
  const squad = b.build(site, i)
  if (!squad) {
    shortage(roster[i].price)
    return
  }
  setChoice({})
  refresh()
  if (b.state === 'fight' && b.squads.length === 3 && i < 4)
    toast('Nest ready!', 'Tap a blue shield to give orders.', 2.6)
}
function shortage(cost: number) {
  audio.play('error')
  toast('Need ' + (cost - b.berries) + ' more berries', 'Defeat raiders to earn more.', 1.7)
}
function card(i: number) {
  if (b.done || panel) return
  if (b.berries < roster[i].price) {
    shortage(roster[i].price)
    return
  }
  if (choice.site !== undefined) {
    buy(i, choice.site)
    return
  }
  audio.play('select')
  setChoice(choice.type === i ? {} : { type: i })
}
function power(which: 'meteor' | 'rally') {
  if (b.state !== 'fight' || b[which] > 0) return
  audio.play('select')
  setChoice(which === choice.power ? {} : { power: which })
}
const screenDist = (o: Point, height: number, x: number, y: number) => {
  const q = view.project(o, height)
  return Math.hypot(q.x - x, q.y - y)
}
function padAt(x: number, y: number) {
  let site = -1,
    best = Math.max(23, view.scale * 1.06)
  b.level.sites.forEach((q, i) => {
    const s = b.squads.find((s) => s.site === i)
    const d = screenDist(q, !s ? 0.33 : s.type === 4 ? 1 : 0.49, x, y)
    if (d < best) {
      site = i
      best = d
    }
  })
  return site
}
function actorAt(x: number, y: number) {
  let target: Enemy | undefined, ally: Dino | undefined
  let best = Infinity
  for (const a of [...b.enemies, ...b.dinos]) {
    if (a.hp <= 0 || a.down) continue
    const enemy = 'kind' in a
    const mark = fx.marker(a)
    const dm = Math.hypot(mark.x - x, mark.y - y)
    const air = enemy ? a.kind === 'glider' : a.squad.type === 3
    const height = air ? 1.97 : enemy && a.kind === 'boss' ? 1.25 : 0.72
    const jump = enemy && a.jump ? Math.sin((Math.PI * a.jump) / 0.48) * 1.54 : 0
    const center = screenDist(a, height + jump, x, y)
    const radius = Math.max(19, view.scale * (enemy && a.kind === 'boss' ? 1.25 : 0.76))
    const distance = Math.min(dm / Math.max(15, fx.badgeSize * 0.83), center / radius)
    if (distance > 1 || distance >= best) continue
    best = distance
    if (enemy) {
      target = a
      ally = undefined
    } else {
      ally = a
      target = undefined
    }
  }
  return { target, ally, distance: best }
}
function bop(target: Enemy) {
  if (b.bop(target)) {
    refresh()
    return
  }
  const o = el('stampede')
  if (!b.run)
    o.animate([{ translate: '-4px 0' }, { translate: '4px 0' }, { translate: '0 0' }], { duration: 160 })
  if (clock > dismiss) {
    toast(
      'Bops refilling!',
      b.charge >= b.chargeGoal ? 'Stampede is ready!' : 'Watch the blue bubbles.',
      1.05 * speed,
    )
    audio.play('error')
  }
}
function tap(x: number, y: number) {
  if (panel || b.done) return
  const o = view.point(x, y),
    site = padAt(x, y),
    near = nearest(b.level, o)
  const squad = b.squads.find((s) => s.site === site && site >= 0)
  const { target, ally, distance } = actorAt(x, y)
  const aim = target ?? near.point
  if (choice.power || (choice.squad && roster[choice.squad.type].count && (site === -1 || target))) {
    if (near.distance > 3.6 && !target) {
      setChoice({})
      return
    }
    if (choice.power) b.use(choice.power, aim, target)
    else b.move(choice.squad!, aim, target)
    setChoice({})
    refresh()
    return
  }
  if (!Object.keys(choice).length) {
    const preferActor =
      site < 0 ||
      (distance < 0.52 && screenDist(b.level.sites[site], squad ? 0.55 : 0.33, x, y) > view.scale * 0.44)
    if (preferActor && target && b.state === 'fight') {
      bop(target)
      return
    }
    if (preferActor && ally) {
      setChoice({ squad: ally.squad })
      audio.play('select')
      return
    }
    if (site < 0 && screenDist(view.baby.root.position, 1.68, x, y) < Math.max(25, 1.32 * view.scale)) {
      if (view.petUntil < clock) {
        b.fx('pet', view.baby.root.position)
        view.petUntil = clock + 1.14
      }
      return
    }
    if (
      b.state === 'ready' &&
      site < 0 &&
      view.lookouts.some((m) => screenDist(m.root.position, 1, x, y) < Math.max(25, view.scale * 1.2))
    ) {
      toast('These are the raiders!', 'Start the wave, then tap them to fight back.')
      return
    }
  }
  if (site >= 0 && !squad) {
    if (choice.type !== undefined) buy(choice.type, site)
    else {
      audio.play('select')
      setChoice(choice.site === site ? {} : { site })
    }
    return
  }
  if (choice.type !== undefined && !squad) {
    setChoice({})
    return
  }
  const s = squad ?? ally?.squad
  if (s) {
    setChoice(choice.squad === s ? {} : { squad: s })
    audio.play('select')
  } else setChoice({})
}
let guideFrom = ''
function open(name: string) {
  if (name === 'guide') guideFrom = panel
  if (b.done && !result) return
  panel = name
  for (const child of el('hud').children)
    if (child.id !== 'modal' && child instanceof HTMLElement) child.inert = !!panel
  if (!panel) {
    el('modal').hidden = true
    return
  }
  if (name === 'pause') pause(b, save)
  if (name === 'guide') guide(b)
  if (name === 'gift') giftPanel(b)
  if (name === 'map') mapPanel(save, b.map)
  if (name === 'confirm') confirmReset(levels[nextLevel].name)
  if (name === 'result' && result) resultPanel(b, result)
  el('modal').firstElementChild!.scrollTop = 0
}
function requestLevel(i: number, restart = false) {
  if (i === b.map && !restart && !b.done) {
    open('')
    return
  }
  if (!b.done && (b.state !== 'ready' || b.squads.length > 2)) {
    nextLevel = i
    open('confirm')
  } else setup(i)
}
function handle(id: string) {
  if (id === 'audio') {
    audio.toggle()
    save.silent = audio.muted
    write(save)
    el(id).innerHTML = icon(audio.muted ? 'muted' : 'sound')
    el(id).setAttribute('aria-pressed', String(!audio.muted))
    return
  }
  if (id === 'pause' && !b.done) open('pause')
  if (id === 'levels' || id === 'map') open('map')
  if (id === 'guide' || id === 'help') open('guide')
  if (id === 'boss') {
    const king = b.enemies.find((e) => e.kind === 'boss' && e.hp > 0)
    if (king) bop(king)
    return
  }
  if (id === 'stampede') {
    if (b.stampede()) {
      setChoice({})
      refresh()
      toast('Stampede!', 'Both trails, here we come!', 1.36)
    } else if (b.charge < b.chargeGoal)
      toast('Charge the herd!', 'Tap or swipe raiders to fill the bar.', 1.9 * speed)
    else toast('Wait for the raiders!', '', 1.2)
    return
  }
  if (id === 'close' || id === 'resume' || id === 'back')
    open(panel === 'guide' ? guideFrom : b.done ? 'result' : '')
  if (id === 'retry') setup(b.map)
  if (id === 'next') setup(b.map + 1)
  if (id === 'restart') requestLevel(b.map, true)
  if (id === 'confirm') setup(nextLevel)
  if (id === 'start') {
    setChoice({})
    b.start()
    refresh()
  }
  if (id === 'speed') {
    speed = speed === 1 ? 2 : 1
    el(id).querySelector('span')!.textContent = speed + 'x'
    el(id).classList.toggle('fast', speed === 2)
  }
  if (id === 'cancel') setChoice({})
  if (id === 'skill' && choice.squad) {
    const skill = skills[choice.squad.type]
    if (b.skill(choice.squad)) {
      setChoice({})
      toast(skill.name + '!', skill.tip, 1.55)
      refresh()
    } else toast('No raiders nearby', 'Move closer to use ' + skill.name + '.', 1.44)
    return
  }
  if (id === 'upgrade' && choice.squad) {
    if (b.upgrade(choice.squad)) {
      setChoice(choice)
      refresh()
    } else shortage(rankPrice(choice.squad))
  }
  if (id === 'sell' && choice.squad) {
    b.sell(choice.squad)
    setChoice({})
    refresh()
  }
  if (id === 'rally' || id === 'meteor') power(id)
  else audio.play('tap')
}
let drag: { x: number; y: number; pointer: number; type: number; active: boolean } | undefined
let dropped = -Infinity
function bind() {
  el('hud').onclick = (event) => {
    const target = event.target as HTMLElement
    if (target === el('modal') && panel !== 'result' && panel !== 'gift') {
      handle('close')
      return
    }
    const btn = target.closest('button')
    if (!btn || btn.disabled || performance.now() - dropped < 160) return
    if (btn.dataset.gift) {
      const key = btn.dataset.gift as Gift
      if (panel === 'gift' && b.choose(key)) {
        open('')
        toast(gifts[key].name + '!', gifts[key].tip, 3.1 * speed)
        refresh()
      }
    } else if (btn.dataset.build) card(Number(btn.dataset.build))
    else if (btn.dataset.level) requestLevel(Number(btn.dataset.level))
    else if (btn.dataset.hat) {
      save.hat = Number(btn.dataset.hat)
      write(save)
      view.hat = save.hat
      open('map')
    } else handle(btn.id)
  }
  el('shop').onpointerdown = (e) => {
    const btn = (e.target as HTMLElement).closest('button')
    if (!btn || panel || b.done) return
    const type = Number(btn.dataset.build)
    if (roster[type].price > b.berries) return
    drag = { x: e.clientX, y: e.clientY, pointer: e.pointerId, type, active: false }
    btn.setPointerCapture(e.pointerId)
  }
}
document.addEventListener('pointerdown', () => audio.unlock(), { capture: true })
window.addEventListener('pointermove', (e) => {
  if (panel || b.done) return
  const x = e.clientX,
    y = e.clientY
  if (drag && drag.pointer === e.pointerId) {
    if (!drag.active && Math.hypot(x - drag.x, y - drag.y) > 8) {
      drag.active = true
      setChoice({ type: drag.type })
      el('drag').innerHTML = art(drag.type)
      el('drag').hidden = false
    }
    if (drag.active) el('drag').style.transform = 'translate(' + x + 'px,' + y + 'px)'
  }
  if (e.target === world || drag?.active) {
    const site = padAt(x, y)
    fx.aim = !choice.power && site >= 0 ? b.level.sites[site] : view.point(x, y)
    if (!choice.squad && !choice.power && choice.type === undefined)
      world.style.cursor =
        site >= 0 || (e.pointerType === 'mouse' && actorAt(x, y).distance <= 1) ? 'pointer' : 'default'
  } else fx.aim = undefined
})
window.addEventListener('pointerup', (e) => {
  if (!drag || drag.pointer !== e.pointerId) return
  if (drag.active) {
    dropped = performance.now()
    el('drag').hidden = true
    const site = padAt(e.clientX, e.clientY)
    if (site >= 0 && !b.squads.some((s) => s.site === site) && !panel && !b.done) buy(drag.type, site)
    else setChoice({})
  }
  drag = undefined
})
window.addEventListener('pointercancel', () => {
  drag = undefined
  el('drag').hidden = true
})
// A swipe can start in empty space. Sample the segment between events so
// even a quick flick on a low frame rate phone can hit several raiders.
let swipe: { id: number; x: number; y: number; seen: Set<number>; active: boolean } | undefined
world.addEventListener('pointerdown', (e) => {
  if (panel || b.done || e.button !== 0 || !e.isPrimary || drag) return
  world.setPointerCapture(e.pointerId)
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, seen: new Set(), active: false }
})
function sweep(e: PointerEvent) {
  if (!swipe || e.pointerId !== swipe.id || panel || b.state !== 'fight' || Object.keys(choice).length) return
  const dx = e.clientX - swipe.x,
    dy = e.clientY - swipe.y
  const length = Math.hypot(dx, dy)
  if (!swipe.active && length < 9) return
  const steps = Math.ceil(length / 9)
  for (let k = 0; k <= steps && b.ammo >= 1; k++) {
    const { target } = actorAt(swipe.x + (dx * k) / steps, swipe.y + (dy * k) / steps)
    if (!target || swipe.seen.has(target.id)) continue
    swipe.active = true
    swipe.seen.add(target.id)
    bop(target)
  }
  swipe.x = e.clientX
  swipe.y = e.clientY
}
world.addEventListener('pointermove', sweep)
world.addEventListener('pointerup', (e) => {
  if (e.pointerId !== swipe?.id) return
  sweep(e)
  if (!swipe.active) tap(e.clientX, e.clientY)
  swipe = undefined
})
world.addEventListener('lostpointercapture', () => {
  swipe = undefined
})

world.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  setChoice({})
})
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  audio.unlock()
  if (panel === 'gift' && /^[1-3]$/.test(e.key)) {
    document.querySelectorAll<HTMLButtonElement>('[data-gift]')[Number(e.key) - 1]?.click()
    return
  }
  if (e.key === 'Escape') {
    if (panel === 'gift') return
    if (panel) handle('close')
    else if (Object.keys(choice).length) setChoice({})
    else if (!b.done) open('pause')
    return
  }
  if (panel || b.done) return
  if (e.code === 'Space') {
    e.preventDefault()
    handle(b.state === 'fight' ? 'pause' : 'start')
  }
  if (/^[1-6]$/.test(e.key)) card(Number(e.key) - 1)
  if (e.code === 'KeyS' && choice.squad && el('skill') && !b.skillCooldown) handle('skill')
  if (e.code === 'KeyB' && b.state === 'fight') handle('stampede')
  if (e.code === 'KeyR') power('rally')
  if (e.code === 'KeyM') power('meteor')
})
window.addEventListener('resize', () => {
  view.resize()
  fx.resize()
  if (panel) draw()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (b.state === 'fight' || b.state === 'break') && !panel) open('pause')
  previous = 0
})
function update(dt: number) {
  if (!panel) {
    const elapsed = dt * (b.done || b.state === 'ready' ? 1 : speed)
    clock += elapsed
    acc += elapsed
    while (acc >= 1 / 30) {
      const state = b.state
      b.tick(1 / 30)
      if (state === 'fight' && b.state === 'break') {
        if (b.giftOptions.length) {
          setChoice({})
          open('gift')
        } else toast('Wave clear!  +18 berries', 'Call the next wave early for bonus points.', 3.3)
        audio.play('clear')
        if (choice.power) setChoice({})
      }
      acc -= 1 / 30
      if (panel) {
        acc = 0
        break
      }
    }
    for (const e of b.effects) {
      audio.play(e.type, e.value)
      fx.add(e, clock)
      if (e.type === 'save') {
        view.petUntil = clock + 1.17
        el('stampede')
          .querySelector('.ammo')!
          .animate(
            [
              { scale: 1.3, filter: 'brightness(1.4)' },
              { scale: 1, filter: 'none' },
            ],
            { duration: 366 },
          )
      }
      if (e.type === 'charged') {
        el('stampede').animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 400 })
        if (b.stampedes > 0) toast('Stampede ready!', '', 1.47 * speed)
      }
      if (e.type === 'wave') {
        const tip =
          b.squads.length === 2 && b.wave === 0 ? 'Pick a card, then tap a + to build.' : b.current.tip
        if (b.wave === 0 && b.map === 0 && b.squads.length > 2) {
          el('announce').hidden = true
          dismiss = 0
        } else toast('Wave ' + (b.wave + 1) + ' · ' + b.current.name, tip, 2.72 * speed)
      }
      if (e.type === 'heart' && !warned && !b.done) {
        warned = true
        toast('They got through!', 'Each raider costs hearts. Guard the last bend!', 2.2 * speed)
      }
      if (e.type === 'heart')
        el('lives').parentElement!.animate([{ scale: 1.36 }, { scale: 1 }], { duration: 360 })
      if (e.type === 'win' || e.type === 'lose') {
        result = finish(b, save)
        showResult = clock + (b.state === 'won' ? 3.25 : 1.22)
        setChoice({})
        toast(b.state === 'won' ? 'You did it!' : 'Oh no!', '', 2.4)
      }
    }
    b.effects.length = 0
    if (result && clock >= showResult) open('result')
    refresh()
  }
}
function draw() {
  view.draw(clock)
  fx.draw(clock, choice)
}
function frame(ms: number) {
  const dt = previous ? Math.min(0.125, (ms - previous) / 1000) : 0
  previous = ms
  if (!panel) {
    view.sample(dt)
    update(dt)
    draw()
  }
  requestAnimationFrame(frame)
}
setup(save.level)
if (verifying) {
  // Let the browser tests sample a real combat beat without racing the frame loop.
  Object.assign(window, {
    advance(seconds: number) {
      const ticks = Math.round(seconds * 30)
      for (let i = 0; i < ticks; i++) update(1 / 30)
      draw()
    },
  })
  draw()
} else requestAnimationFrame(frame)
