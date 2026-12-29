import { icon, logo } from './art'
import { eventTypes } from './surprises'
import { bosses, levels, roster, raiders, counters, portraits as raiderPortraits, airDefense } from './levels'
import {
  CHARGE,
  gifts,
  BOSS_WARNING,
  NEAR_EGGS,
  LAST_BEND,
  NEST_POWER,
  EGGS,
  rankPrice,
  refund,
  type Battle,
  type Squad,
} from './battle'
import { catalog, gear, unlockAt, total, type Save } from './progress'

export const el = (id: string) => document.getElementById(id)!
const portraits = import.meta.glob<string>('./portraits/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})
export const art = (type: number) =>
  `<img draggable="false" alt="" src="${portraits['./portraits/' + type + '.png']}">`
export const price = (n: number) => '<span class="price">' + icon('berry') + n + '</span>'
const washes = [
  '#7adfc0',
  '#ffb54b',
  '#98cdff',
  '#dba5ff',
  '#bbdd61',
  '#c5a1ed',
  '#d8ed71',
  '#ffacbc',
  '#9def91',
]
export const portrait = (type: number) => art(type === 8 ? 11 : type)
export function tray(b: Battle) {
  const cards = b.deck.map((i) => {
    const r = roster[i]
    return `<button class="card" data-build="${i}" style="--wash:${washes[i]}" aria-label="${r.full}, ${r.price} berries">
      ${portrait(i)}<span class="name">${r.name}</span>${price(r.price)}
    </button>`
  })
  for (const wave of b.nextPicks) {
    cards.push(
      `<button class="card mystery" data-egg="${wave}" aria-label="Pick a card after wave ${wave}">${icon('egg')}<span class="name">Pick</span><span class="after">Wave ${wave}</span></button>`,
    )
  }
  el('shop').innerHTML = cards.join('')
}
export function hud(b: Battle) {
  el('hud').innerHTML =
    logo +
    `
    <div class="stats">
      <span aria-label="Eggs to protect">${icon('nestEgg')}<span id="shields" hidden></span><span id="lives">${b.eggs}/${EGGS}</span></span>
      <span aria-label="Berries">${icon('berry')}<span id="money">${b.berries}</span></span>
      <span>${icon('wave')}<span id="wave">Wave 1/${b.level.waves.length}</span></span>
    </div>
    <div class="controls">
      <button class="circle" id="help" aria-label="How to play"><span>?</span></button>
      <button class="circle" id="audio" aria-label="Toggle sound">${icon('sound')}</button>
      <button class="wood" id="speed" aria-label="Change speed">${icon('speed')}<span>1x</span></button>
      <button class="circle" id="pause" aria-label="Pause">${icon('pause')}</button>
    </div>
    <div class="shop" id="shop"></div>
    <div class="powers" id="powers">
      <button id="map" aria-label="Choose level">${icon('map')}<span>Levels</span></button>
      <button id="rally" hidden aria-label="Rally all herds">${icon('rally')}<span>Rally</span><b></b></button>
      <button id="lineup">${icon('lineup')}<span>Lineup</span></button>
    </div>
    <div class="right"><button id="start" class="green">${icon('play')}<span>Start wave</span></button></div>
  `
  tray(b)
}

export function overlay() {
  el('hud').insertAdjacentHTML(
    'beforeend',
    `
    <div id="coach" hidden></div>
    <div id="watch" hidden>
      <div id="scout"></div>
      <div class="readout"><span id="status"></span><div id="boss" hidden><i id="bossHP"></i></div></div>
      <div class="trail" aria-label="Closest raider"><div id="front">${icon('foe')}</div></div>${icon('nestEgg')}
    </div>
    <button id="stampede" class="atlas" hidden>
      <div class="herd">${icon('ally')}<span id="herd"></span></div>
      <div class="meter"><i></i><span>Stampede</span><b></b></div>
    </button>
    <div class="announce" id="announce" aria-live="polite" hidden></div>
    <div class="hint" id="hint" hidden></div>
    <div class="orders panel" id="orders" hidden></div>
    <div id="drag" hidden></div>
    <div id="modal" hidden><section class="panel dialog" role="dialog" aria-modal="true" aria-labelledby="heading"></section></div>`,
  )
}
export function note(text: string, small = '') {
  el('announce').innerHTML = '<span>' + text + '</span>' + (small ? '<p>' + small + '</p>' : '')
  el('announce').hidden = false
  el('announce').animate(
    [
      { opacity: 0, scale: '.72' },
      { opacity: 1, scale: '1.08', offset: 0.68 },
      { opacity: 1, scale: '1' },
    ],
    { duration: 236 },
  )
}
const cross = (id: string) => `<button class="close" id="${id}" aria-label="Close">${icon('x')}</button>`
export function production(b: Battle, type: number, rank = 1) {
  const r = roster[type]
  if (r.count)
    return (
      (r.count > 1 ? 'Up to ' : '') + r.count + ' every ' + b.period(type, rank) + 's · ' + r.cap + ' max'
    )
  if (type === 8) return 9 + 3 * (rank - 1) + ' berries every ' + b.period(type, rank) + 's'
  if (type === 5)
    return 45 + 12 * (rank - 1) + '% slow · ' + (r.range + (rank - 1) * 0.45).toFixed(1) + ' range'
  return (
    Math.round(10 * (1 + 0.65 * (rank - 1))) +
    ' power · ' +
    (r.range + (rank - 1) * 0.45).toFixed(1) +
    ' range'
  )
}
export function orders(b: Battle, s: Squad) {
  const r = roster[s.type]
  const next = s.rank < b.maxRank && s.site >= 0
  const status = s.site < 0 ? 'Hatchery guard' : 'Lv. ' + s.rank + ' · ' + production(b, s.type, s.rank)
  const upgrade = r.count
    ? 'Heal pack · ' +
      (100 + 100 * NEST_POWER * s.rank) +
      '% power · ' +
      b.period(s.type, s.rank + 1) +
      's hatch'
    : 'Upgrade to ' + production(b, s.type, s.rank + 1)
  el('orders').innerHTML =
    `${portrait(s.type)}<div><strong>${r.name}${r.count && s.site >= 0 ? ' nest' : ''} <em id="hatching"></em></strong>
    <span>${status}</span>
    <p>${next ? upgrade : s.site < 0 ? r.role : r.tip}</p>
    ${r.count ? '<small>Tap a trail to post the herd.</small>' : ''}</div>
    ${next ? `<button id="upgrade">Upgrade ${price(rankPrice(s))}</button>` : s.site >= 0 ? '<span class="max">' + (s.rank === 3 ? 'Max level' : 'Lv. 3 after wave 4') + '</span>' : ''}
    ${s.site >= 0 ? `<button id="sell">Sell ${price(refund(s, b.state === 'ready'))}</button>` : ''}
    ${cross('cancel')}`
}
export const stars = (n: number) =>
  '<div class="stars">' +
  [1, 2, 3].map((i) => '<span class="' + (i <= n ? 'got' : '') + '">' + icon('star') + '</span>').join('') +
  '</div>'
const action = (id: string, text: string, cls = '') =>
  `<button id="${id}" class="action ${cls}">${text}</button>`
export function dialog(heading: string, content: string, canClose = true) {
  el('modal').hidden = false
  el('modal').firstElementChild!.innerHTML =
    `<h1 id="heading">${heading}</h1>${content}${canClose ? cross('close') : ''}`
}
export function pause(b: Battle, s: Save) {
  dialog(
    'Paused',
    `<div class="sub">${b.level.name} · Wave ${b.wave + 1} of ${b.level.waves.length}</div>
    <p>Score &nbsp; ${b.score.toLocaleString()} &nbsp; · &nbsp; Best &nbsp; ${s.records[b.map].best.toLocaleString()}</p>
    ${b.perks.size ? '<p><b>Active powers</b> · ' + [...b.perks].map((g) => gifts[g].name).join(' · ') + '</p>' : ''}
    <div class="actions">${action('resume', 'Resume', 'primary')}${action('guide', 'How to play')}${action('restart', 'Restart level')}${action('levels', 'Levels & gear')}</div>`,
  )
}
export function guide(b: Battle) {
  dialog(
    'How to play',
    `
    <div class="teams"><div>${art(1)}<span>${icon('ally')}Your herd</span></div>
    <div>${art(8)}<span>${icon('pip')}Protect Pip</span></div><div>${art(9)}<span>${icon('foe')}Raiders</span></div></div>
    <p class="goal">Guard the eggs for 8 waves. A raider eats an egg if it gets through. Boneheads eat 2 and bosses eat 4. Save at least one egg to win!</p>
    <div class="book steps">
    <div>${icon('egg')}<p><b>Build hatching nests.</b> Pick a dino card and tap a +. Each nest keeps two dinos fighting, or three Raptors. It replaces tired dinos. Count the eggs in a nest to see its level.</p></div>
    <div>${icon('berry')}<p><b>Sweep up berries.</b> Tap or slide over loot before it fades. A Berry bush grows extra fruit. A green arrow means you can afford an upgrade! Tap that nest for faster hatches and stronger dinos.</p></div>
    <div>${icon('lineup')}<p><b>Plan for the next wave.</b> Check Lineup to scout the trails. Start with 3 cards. Pick another after waves 2, 4 and 6. Each new card joins your collection for future openings.</p></div>
    <div>${icon('rally')}<p><b>Watch the skull.</b> It tracks the raider closest to the eggs. Red means danger! Tap a nest, then a trail to move its pack. Rally brings everyone together for 6 seconds. Collect ${CHARGE} berries to send a Stampede up both trails.</p></div></div>
    <details><summary>Nests, structures &amp; stars</summary><div class="book">${roster.map((r, i) => '<div>' + portrait(i) + '<p><b>' + r.name + '</b> ' + production(b, i) + '. ' + r.tip + '</p></div>').join('')}</div><p>Blocked or slowed raiders take extra damage. Earn a star for winning, another with 5+ eggs and all three with 10 eggs.</p></details>
    ${action('back', 'Got it!', 'primary')}`,
  )
}
export function giftPanel(b: Battle, save: Save) {
  const owned = catalog(save)
  const finalBoss = bosses[b.level.boss]
  const options = b.eggOptions
    .map((i) => {
      const r = roster[i],
        bonus = b.bonusFor(i)
      return `<button data-unlock="${i}"><div class="gift-art">${portrait(i)}${owned.includes(i) ? '' : '<span>New!</span>'}</div>
      <div><strong>${r.name}</strong> ${price(r.price)}<p>${r.tip}</p>
      ${bonus ? '<small class="perk">' + icon('star') + gifts[bonus].tip + '</small>' : '<small>' + production(b, i) + '</small>'}</div></button>`
    })
    .join('')
  dialog(
    'Pick a card!',
    `
    <div class="sub">${waveResult(b)} · +15 berries</div>
    ${b.wave === 5 ? `<div class="boss-tip">${art(raiderPortraits[b.level.boss])}<span>Wave 8 · ${finalBoss.name}<br>${roster[finalBoss.weak].name} deals double damage!</span></div>` : `<p>${b.wave === 1 ? 'Pick for free. Use berries to build it. New cards stay in your collection!' : 'Level 3 upgrades are ready! Each card also brings a bonus for this round.'}</p>`}
    ${forecast(b, b.wave + 1)}
    <div class="gifts">${options}</div>`,
    false,
  )
}
function forecast(b: Battle, i: number, detailed = false) {
  const wave = b.level.waves[i]
  const kinds = [...new Set(wave.spawns.map((s) => s.kind))]
  const fresh = kinds.find((k) => !b.level.waves.slice(0, i).some((w) => w.spawns.some((s) => s.kind === k)))
  const special = fresh ?? kinds.slice().sort((a, b) => raiders[b].damage - raiders[a].damage)[0]
  const enemies = detailed
    ? kinds
        .map((k) => {
          const count = wave.spawns.filter((s) => s.kind === k).length
          return `<li>${art(raiderPortraits[k])}${count} × ${raiders[k].name}</li>`
        })
        .join('')
    : ''
  return `<div class="forecast"><div>${detailed ? '' : art(raiderPortraits[special])}<strong>Wave ${i + 1} · ${wave.name}</strong><span>${wave.spawns.length} raiders</span></div>
   ${enemies ? '<ul>' + enemies + '</ul>' : ''}<p>${wave.tip}</p>${wave.surprise ? '<p class="weather">' + eventTypes[b.level.biome].tip + '</p>' : ''}</div>`
}
export function lineupPanel(b: Battle, save: Save, pending?: number) {
  const owned = catalog(save)
  const prep = b.state === 'ready'
  const upcoming = Math.min(b.level.waves.length - 1, b.wave + Number(!prep))
  const bench = owned.filter((i) => !b.deck.includes(i))
  const airWave = b.level.waves.findIndex((w) => w.spawns.some((s) => s.kind === 'glider'))
  const needAir = prep && airWave >= 0 && !b.deck.some((i) => airDefense.includes(i))
  const empty = b.nextPicks
    .map(
      (wave) =>
        `<div class="pick unfilled">${icon('egg')}<span>Pick</span><small>After wave ${wave}</small></div>`,
    )
    .join('')
  const rule = !prep
    ? b.nextPicks.length
      ? 'Pick another card after wave ' + b.nextPicks[0] + '.'
      : 'Your lineup is full for this round.'
    : pending !== undefined
      ? 'Tap a card in your lineup to swap it for ' + roster[pending].name + '.'
      : bench.length
        ? 'Pick a reserve to swap into your starting three.'
        : 'Start with three. Earn a pick every two waves.'
  const card = (i: number, inDeck: boolean) => {
    const r = roster[i],
      locked = !owned.includes(i),
      built = b.squads.some((s) => s.site >= 0 && s.type === i)
    const canChoose = prep && !locked && (inDeck ? pending !== undefined && !built : true)
    return `<button class="pick ${locked ? 'locked' : ''} ${pending === i ? 'swap' : ''}" data-pick="${i}" ${canChoose ? '' : 'disabled'} style="--wash:${washes[i]}">
      ${portrait(i)}<span>${r.name}</span><small>${locked ? (i === 7 ? 'Win Cinder' : i === 6 ? 'Win Fern' : 'Wave pick') : built && prep ? 'Placed' : r.role}</small>
      ${locked ? icon('lock') : price(r.price)}</button>`
  }
  const reserve = roster.map((_, i) => i).filter((i) => !b.deck.includes(i))
  dialog(
    prep ? 'Starting lineup' : 'Your lineup',
    `
    ${forecast(b, upcoming)}
    <p class="swap-help">${rule}</p>
    <div class="picks">${b.deck.map((i) => card(i, true)).join('')}${empty}</div>
    ${needAir ? `<p class="warning">Flyers arrive in wave ${airWave + 1}! Bring a Ptera, Stego or Seed pod.</p>` : ''}
    <div class="sub">Reserves · ${owned.length} / ${roster.length} unlocked</div>
    <div class="picks reserves">${reserve.map((i) => card(i, false)).join('')}</div>
    ${pending !== undefined ? `<p><b>${roster[pending].name}</b> · ${production(b, pending)}<br>${roster[pending].tip}</p>` : ''}
    <details><summary>Scout all waves</summary>${b.level.waves.map((_, i) => forecast(b, i, true)).join('')}</details>
    ${action('resume', prep ? 'Ready!' : 'Resume', 'primary')}`,
  )
}
// One glance shows the closest live raider. A counterattack moves the
// skull backwards. Use the same strip for the boss health and attack warning.
function watch(b: Battle, show: boolean) {
  const bar = el('watch')
  bar.hidden = !show || b.state !== 'fight'
  if (bar.hidden) return
  const lead = b.leader
  const boss = b.boss
  const warning = boss && boss.skill <= BOSS_WARNING
  const hazard = b.surprise?.announcing
  const danger = lead && lead.left <= LAST_BEND
  const close = lead && lead.left <= NEAR_EGGS
  const portrait = close && !warning ? lead : boss || lead
  const kind = portrait?.kind ?? 'clear'
  const state = danger || warning ? 'danger' : close || hazard ? 'near' : boss ? 'king' : 'safe'
  if (bar.dataset.state !== state) bar.dataset.state = state
  if (bar.dataset.kind !== kind) {
    bar.dataset.kind = kind
    el('scout').innerHTML = art(portrait ? raiderPortraits[portrait.kind] : 8)
  }
  let label = 'Trail clear!'
  if (lead) {
    label = danger
      ? 'At the eggs!'
      : lead.push || lead.stun
        ? 'Pushed back!'
        : lead.trapped
          ? 'Blocked!'
          : close
            ? 'Getting close'
            : 'Closest raider'
  }
  if (hazard && !danger) label = eventTypes[b.level.biome].name + '!'
  else if (warning) label = bosses[b.level.boss].warning
  else if (boss && !close) label = bosses[b.level.boss].name
  if (el('status').textContent !== label) el('status').textContent = label
  el('boss').hidden = !boss || portrait !== boss
  if (boss) el('bossHP').style.width = (100 * boss.hp) / boss.max + '%'
  const marker = el('front')
  marker.hidden = !lead
  if (lead) {
    const length = b.level.paths[lead.lane].length
    if (bar.dataset.lane !== String(lead.lane)) {
      bar.dataset.lane = String(lead.lane)
      bar.style.setProperty('--near', 100 * (1 - NEAR_EGGS / length) + '%')
      bar.style.setProperty('--danger', 100 * (1 - LAST_BEND / length) + '%')
    }
    marker.style.left = (100 * lead.s) / length + '%'
  }
}
export function waveResult(b: Battle) {
  const lost = b.waveEggs - b.eggs
  if (lost) return lost + (lost === 1 ? ' egg lost' : ' eggs lost')
  if (b.closest <= LAST_BEND) return 'Saved at the nest!'
  if (b.closest <= NEAR_EGGS) return 'No eggs lost!'
  return 'Held them back!'
}
export function coach(b: Battle, show: boolean) {
  const c = el('coach')
  let heading = '',
    text = '',
    glyph: 'berry' | 'ally' | 'egg' | 'star' | undefined
  if (show && b.state === 'ready') {
    if (!b.deck.some((i) => roster[i].count)) {
      heading = 'Guard the eggs with your plants!'
      text = 'Try Seed pods near a Tar pit.'
    } else if (b.squads.length === 2) {
      heading = 'Hatch a herd to guard the eggs!'
      text = 'Pick a dino, then tap a + to build its nest.'
    } else if (!b.squads.some((s) => s.site >= 0 && roster[s.type].count)) {
      heading = 'Add a nest to grow your herd!'
      text = 'Each nest keeps hatching until its herd is full.'
    } else {
      heading = 'Your dinos fight on their own!'
      text = 'Start the wave to hatch more dinos.'
    }
  } else if (show && b.state === 'fight' && b.wave < 2) {
    if (b.drops.length && !b.collected) {
      heading = 'Sweep up those berries!'
      text = 'Tap or slide over the fruit before it fades.'
      glyph = 'berry'
    } else if (
      b.collected &&
      !b.squads.some((s) => s.rank > 1) &&
      b.wave === 0 &&
      b.squads.some((s) => s.site >= 0 && roster[s.type].count && rankPrice(s) <= b.berries)
    ) {
      heading = 'Tap a nest with a green arrow!'
      text = 'Upgrade for a full heal and stronger hits.'
      glyph = 'egg'
    } else if (
      !b.collected &&
      b.wave === 0 &&
      b.clock < 8 &&
      b.squads.some((s) => s.site >= 0 && roster[s.type].count)
    ) {
      heading = 'Watch your herd grow!'
      text = 'Each timer counts down to a new hatch.'
      glyph = 'egg'
    }
  }
  if ((b.leader?.left ?? Infinity) <= NEAR_EGGS) heading = ''
  c.hidden = !heading
  watch(b, show && c.hidden)
  if (!heading || c.dataset.tip === heading) return
  c.dataset.tip = heading
  c.innerHTML =
    (glyph ? icon(glyph) : art(8)) + '<div><strong>' + heading + '</strong><p>' + text + '</p></div>'
  c.animate(
    [
      { translate: '0 8px', opacity: 0 },
      { translate: '0 0', opacity: 1 },
    ],
    { duration: 170 },
  )
}
export function mapPanel(s: Save, idx: number) {
  const n = total(s)
  dialog(
    'Choose a level',
    `
    <div class="levels">${levels
      .map((l, i) => {
        const locked = i > 0 && !s.records[i - 1].stars
        return `<button data-level="${i}" class="${i === idx ? 'here' : ''}" ${locked ? 'disabled' : ''}>
      <div><strong>${i + 1}. ${l.name}</strong><p>${locked ? 'Win ' + levels[i - 1].name + ' to unlock' : l.intro}</p></div>
      ${locked ? icon('lock') : '<div>' + stars(s.records[i].stars) + '<small>Best ' + s.records[i].best.toLocaleString() + '</small></div>'}</button>`
      })
      .join('')}</div>
    <div class="sub">${icon('star')} ${n} ${n === 1 ? 'star' : 'stars'} &nbsp; · &nbsp; Team gear</div>
    <div class="hats">${gear
      .map((name, i) => {
        const lock = unlockAt[i]
        return `<button data-hat="${i}" ${n < lock ? 'disabled' : ''} class="${i === s.hat ? 'here' : ''}">${n < lock ? icon('lock') + lock + ' ★ ' : ''}${name}</button>`
      })
      .join('')}</div>
    <p>${n >= 2 ? 'Early level 3 nests unlocked' : '2 stars unlock early level 3 nests'} · ${n >= 4 ? '+20 starting berries' : '4 stars unlock extra berries'}</p>
    ${action('guide', 'How to play')}`,
  )
}
export function confirmReset(name: string) {
  dialog(
    'Leave this round?',
    `<p>Your current defenses and wave progress will be lost.</p>
    <div class="actions">${action('confirm', 'Start ' + name, 'primary')}${action('close', 'Keep playing')}</div>`,
    false,
  )
}
export function resultPanel(b: Battle, record: { high: boolean; unlock: string[]; saved: boolean }) {
  const won = b.state === 'won'
  const advice = b.lastThief
    ? raiders[b.lastThief].name + ' got through! ' + counters[b.lastThief]
    : 'Cover both trails and upgrade your nests.'
  dialog(
    won ? 'Hatchery safe!' : 'Try another plan!',
    `
    ${won ? stars(b.stars) : ''}
    <div class="sub">${won ? b.eggs + (b.eggs === 1 ? ' egg safe' : ' eggs safe') : 'Reached wave ' + (b.wave + 1)} · ${b.kills} raiders stopped</div>
    <p>${b.saves ? b.saves + (b.saves === 1 ? ' close save' : ' close saves') : b.hatched + ' dinos hatched'} · ${b.collected} berries gathered</p>
    <div class="score">${b.score.toLocaleString()} <span>${record.high ? 'New best!' : 'points'}</span></div>
    ${record.unlock.length ? `<p><b>Unlocked ${record.unlock.join(' · ')}</b></p>` : ''}
    ${!record.saved ? '<p>Storage unavailable. Your score lasts for this session.</p>' : ''}
    <p>${won ? (b.stars === 3 ? 'Perfect defense! Play again for a new mix of waves.' : 'Try a new mix of waves. Save all 10 eggs for three stars.') : advice}</p>
    <div class="actions">${won && levels[b.map + 1] ? action('next', 'Next level', 'primary') : ''}
    ${action('retry', won ? 'Play again' : 'Try again', !won || !levels[b.map + 1] ? 'primary' : '')}
    ${action('levels', 'Levels & gear')}</div>`,
    false,
  )
}
