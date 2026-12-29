import './style.css'
import { Battle, BOSS_WARNING, CHARGE, EGGS, rankPrice, gifts, type Dino, type Enemy } from './battle'
import { View } from './view'
import { AudioKit } from './audio'
import { levels, nearest, roster, counters, raiders, isBoss, type Point } from './levels'
import { Effects, type Choice } from './fx'
import { icon } from './art'
import { read, write, total, finish, catalog } from './progress'
import {
  portrait,
  tray,
  production,
  lineupPanel,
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
  waveResult,
  giftPanel,
  note,
} from './hud'

const verifying = import.meta.env.DEV && new URLSearchParams(location.search).has('verify')
const save = read(),
  audio = new AudioKit()
audio.muted = save.silent
let b: Battle, view: View, fx: Effects
let pending: number | undefined
let warned = false
let speed = 1,
  clock = 0,
  acc = 0,
  previous = 0
let choice: Choice = {},
  panel = '',
  dismiss = 0,
  selection = '',
  front = '',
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
  pending = undefined
  b = new Battle(idx, total(save), save.opening, catalog(save), save.records[idx].wins)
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
  front = selection = panel = ''
  choice = {}
  result = undefined
  hud(b)
  overlay()
  el('audio').innerHTML = icon(audio.muted ? 'muted' : 'sound')
  el('audio').setAttribute('aria-pressed', String(!audio.muted))
  bind()
  setChoice({})
  refresh()
  if (verifying) Object.assign(window, { game: b, view, fx })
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
    el('hint').innerHTML =
      '<div><strong>Tap a + · ' + production(b, type) + '</strong><p>' + item.tip + '</p></div>' + close
  }
  if (site !== undefined) el('hint').innerHTML = '<strong>Choose a defender below</strong>' + close
  if (power)
    el('hint').innerHTML =
      '<div><strong>Tap a raider or trail to rally</strong><p>All herds converge and attack faster for 6 seconds.</p></div>' +
      close
  for (const button of document.querySelectorAll<HTMLElement>('[data-build]')) {
    const selected = type === Number(button.dataset.build)
    button.classList.toggle('selected', selected)
    button.setAttribute('aria-pressed', String(selected))
  }
  el('rally').classList.toggle('selected', !!power)
  world.style.cursor = power || type !== undefined || squad ? 'crosshair' : 'default'
}
function refreshOrders() {
  const s = choice.squad
  if (!s) return
  if (el('upgrade')) el('upgrade').classList.toggle('poor', rankPrice(s) > b.berries)
  if (s.site >= 0 && roster[s.type].interval) {
    const n = b.count(s)
    const full = s.type !== 8 && n >= roster[s.type].cap
    setText('hatching', full ? n + '/' + roster[s.type].cap : Math.ceil(s.timer) + 's')
  }
}
function refresh() {
  if (clock > dismiss) el('announce').hidden = true
  const boss = b.boss
  const lead = b.leader
  const position = [
    lead?.id,
    Math.round((lead?.left ?? 0) * 6),
    lead?.trapped,
    !!lead?.stun,
    boss?.hp,
    boss && boss.skill <= BOSS_WARNING,
    b.surprise?.announcing,
  ].join('/')
  const id = [
    b.berries,
    b.eggs,
    b.wave,
    b.state,
    Math.ceil(b.wait),
    Math.ceil(b.rally),
    b.size,
    b.charge,
    b.hatched,
    b.drops.length,
    b.collected,
    b.deck.length,
    Math.ceil(choice.squad?.timer ?? 0),
    b.stampedes,
    b.shields,
    b.wave === 0 ? Math.floor(b.clock) : 0,
  ].join('/')
  if (selection !== id || front !== position) {
    coach(b, !Object.keys(choice).length)
    front = position
  }
  if (selection === id) return
  selection = id
  const herd = el('stampede')
  herd.hidden = b.state !== 'fight'
  if (!herd.hidden) {
    const charged = b.charge === CHARGE
    herd.classList.toggle('full', charged)
    herd.querySelector('i')!.style.width = (b.charge / CHARGE) * 100 + '%'
    herd.querySelector('b')!.textContent = charged ? 'GO!' : Math.floor((b.charge / CHARGE) * 100) + '%'
    setText('herd', b.size + ' dinos')
    herd.setAttribute(
      'aria-label',
      'Stampede ' + (charged ? 'ready' : b.charge + ' of ' + CHARGE) + ' · ' + b.size + ' dinos',
    )
  }
  el('shields').hidden = !b.shields
  if (b.shields) setText('shields', '+' + b.shields)
  setText('money', String(b.berries))
  setText('lives', b.eggs + '/' + EGGS)
  setText('wave', 'Wave ' + (b.wave + 1) + '/' + b.level.waves.length)
  el('lives').classList.toggle('danger', b.eggs <= 3)
  const ready = b.state === 'ready',
    rest = b.state === 'break'
  el('powers').hidden = b.done
  el('powers').classList.toggle('planning', ready)
  el('rally').hidden = ready
  el('start').hidden = !ready && !rest
  el('map').hidden = !ready
  el('start').parentElement!.classList.toggle('skip', rest)
  if (rest) el('start').querySelector('span')!.textContent = 'Next wave · ' + Math.ceil(b.wait)
  {
    const name = 'rally'
    const o = el(name) as HTMLButtonElement
    o.disabled = b[name] > 0 || rest
    o.querySelector('b')!.textContent = b[name] > 0 ? String(Math.ceil(b[name])) : ''
  }
  for (const button of document.querySelectorAll<HTMLElement>('[data-build]')) {
    button.classList.toggle('poor', roster[Number(button.dataset.build)].price > b.berries)
  }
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
    toast('Nest ready!', 'It hatches new dinos until full.', 2.6)
}
function shortage(cost: number) {
  audio.play('error')
  toast('Need ' + (cost - b.berries) + ' more berries', 'Sweep up berries from fallen raiders.', 1.7)
}
function card(i: number) {
  if (b.done || panel || !b.deck.includes(i)) return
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
function power(which: 'rally') {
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
    let d = screenDist(q, !s ? 0.33 : s.type === 4 || s.type === 8 ? 1 : 0.49, x, y)
    if (s && fx.hasClock(s, choice.squad)) {
      const point = fx.nestPoint(s)
      d = Math.min(d, Math.hypot(point.x - x, point.y - y) * 1.46)
    }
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
    const height = enemy ? view.raiderLift(a) + (isBoss(a.kind) ? 1.25 : 0.72) : view.dinoLift(a) + 0.72
    const center = screenDist(view.actorPoint(a), height, x, y)
    const radius = Math.max(19, view.scale * (enemy && isBoss(a.kind) ? 1.25 : 0.76))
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
function tap(x: number, y: number) {
  if (panel || b.done) return
  const o = view.point(x, y),
    site = padAt(x, y),
    near = nearest(b.level, o)
  const squad = b.squads.find((s) => s.site === site && site >= 0)
  const { target, ally } = actorAt(x, y)
  const aim = target ?? near.point
  if (choice.power || (choice.squad && roster[choice.squad.type].count && (site === -1 || target))) {
    if (near.distance > 3.6 && !target) {
      setChoice({})
      return
    }
    if (choice.power) b.rallyAt(aim, target)
    else b.move(choice.squad!, aim, target)
    setChoice({})
    refresh()
    return
  }
  if (!Object.keys(choice).length) {
    const preferActor = site < 0
    if (preferActor && target && b.state === 'fight') {
      toast(raiders[target.kind].name, counters[target.kind], 2.1 * speed)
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
      toast('These are the raiders!', 'Your herd will fight them on both trails.')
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
  if (name === 'lineup') lineupPanel(b, save, pending)
  if (name === 'gift') giftPanel(b, save)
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
  if (id === 'lineup') {
    pending = undefined
    setChoice({})
    open('lineup')
  }
  if (id === 'stampede') {
    if (b.stampede()) {
      setChoice({})
      refresh()
      toast('Stampede!', 'Both trails, here we come!', 1.36)
    } else if (b.charge < CHARGE) toast('Charge the herd!', 'Collect berries to fill the bar.', 1.9 * speed)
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
  if (id === 'rally') power(id)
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
    if (btn.dataset.egg) {
      toast('Card pick after wave ' + btn.dataset.egg + '!', 'Choose a new option for this run.')
    } else if (btn.dataset.pick) {
      const i = Number(btn.dataset.pick),
        slot = b.deck.indexOf(i)
      if (slot < 0) pending = pending === i ? undefined : i
      else if (pending !== undefined && b.state === 'ready') {
        b.deck[slot] = pending
        pending = undefined
        save.opening = b.deck.slice()
        write(save)
        tray(b)
        selection = ''
        refresh()
      }
      lineupPanel(b, save, pending)
      audio.play('select')
    } else if (btn.dataset.unlock) {
      const type = Number(btn.dataset.unlock)
      const bonus = b.bonusFor(type)
      if (panel === 'gift' && b.discover(type)) {
        const fresh = !catalog(save).includes(type)
        if (fresh) save.found.push(type)
        const saved = write(save)
        tray(b)
        open('')
        toast(
          roster[type].name + (fresh ? ' unlocked!' : ' joined!'),
          bonus
            ? gifts[bonus].name + ' · ' + gifts[bonus].tip
            : fresh
              ? saved
                ? 'Keep it for your next lineup!'
                : 'Available this session.'
              : 'Build it on any open stump.',
          2.28 * speed,
        )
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
    if (!btn?.dataset.build || panel || b.done) return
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
      el('drag').innerHTML = portrait(drag.type)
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
// Treat an entire pointer stroke as one collection gesture. Testing the
// segment catches fruit even when a phone skips several move events.
function harvest(x: number, y: number, x0 = x, y0 = y) {
  if (b.done || panel || choice.power || choice.type !== undefined || choice.site !== undefined || drag)
    return false
  const dx = x - x0,
    dy = y - y0,
    len = Math.max(1, dx * dx + dy * dy)
  const radius = Math.max(27, view.scale * 0.82)
  let picked = false
  for (const d of b.drops.slice()) {
    const q = fx.lootPoint(d)
    const k = Math.max(0, Math.min(1, ((q.x - x0) * dx + (q.y - y0) * dy) / len))
    if (Math.hypot(x0 + k * dx - q.x, y0 + k * dy - q.y) > radius) continue
    if (b.collect(d)) picked = true
  }
  if (picked) refresh()
  return picked
}
let swipe: { id: number; x: number; y: number; picked: boolean } | undefined
world.addEventListener('pointerdown', (e) => {
  if (panel || b.done || e.button !== 0 || !e.isPrimary || drag) return
  world.setPointerCapture(e.pointerId)
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, picked: harvest(e.clientX, e.clientY) }
})
function sweep(e: PointerEvent) {
  if (!swipe || swipe.id !== e.pointerId) {
    return
  }
  if (harvest(e.clientX, e.clientY, swipe.x, swipe.y)) swipe.picked = true
  swipe.x = e.clientX
  swipe.y = e.clientY
}
world.addEventListener('pointermove', sweep)
world.addEventListener('pointerup', (e) => {
  if (swipe?.id !== e.pointerId) return
  sweep(e)
  if (!swipe.picked) tap(e.clientX, e.clientY)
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
    document.querySelectorAll<HTMLButtonElement>('[data-unlock]')[Number(e.key) - 1]?.click()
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
  if (/^[1-6]$/.test(e.key)) card(b.deck[Number(e.key) - 1])
  if (e.code === 'KeyL') handle('lineup')
  if (e.code === 'KeyB' && b.state === 'fight') handle('stampede')
  if (e.code === 'KeyR') power('rally')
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
        if (b.eggOptions.length) {
          setChoice({})
          open('gift')
        } else toast(waveResult(b) + '  +15 berries', 'Next · ' + b.level.waves[b.wave + 1].name, 3.3)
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
      if (e.type === 'coin') {
        el('money').parentElement!.animate([{ scale: 1.19 }, { scale: 1 }], { duration: 280 })
        view.petUntil = clock + 0.68
      }
      if (e.type === 'save') view.petUntil = clock + 1
      if (e.type === 'charged' && !b.done) {
        el('stampede').animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 400 })
        toast('Stampede ready!', b.stampedes ? '' : 'Tap GO to charge up both trails!', 1.78 * speed)
      }
      if (e.type === 'wave') {
        const tip =
          b.squads.length === 2 && b.wave === 0 ? 'Pick a card, then tap a + to build.' : b.current.tip
        if (b.wave === 0 && b.map === 0 && b.squads.length > 2) {
          el('announce').hidden = true
          dismiss = 0
        } else toast('Wave ' + (b.wave + 1) + ' · ' + b.current.name, tip, 2.72 * speed)
      }
      if (e.type === 'stolen' && !warned && !b.done) {
        warned = true
        if (b.lastThief)
          toast(raiders[b.lastThief].name + ' got through!', counters[b.lastThief], 2.3 * speed)
      }
      if (e.type === 'stolen')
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
  view.draw(clock, verifying || b.done || panel ? 1 : acc * 30)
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
