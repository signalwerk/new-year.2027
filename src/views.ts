import { icon } from './icons'
import { logo } from './logo'
import { colors } from './dino'
import {
  difficulties,
  heroes,
  hats,
  lands,
  outfitCost,
  stages,
  skins,
  traits,
  unlocked,
  upgradeCost,
  type Save,
  type reward,
} from './progress'
import { towerCost, type Battle } from './battle.ts'

export const btn = (action: string, label: string, cls = 'press', disabled = false, aria = '') =>
  `<button data-act="${action}" ${aria ? 'aria-label="' + aria + '"' : ''} class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`
const circle = (action: string, i: string, label: string) => btn(action, icon(i), 'circle', false, label)
const coins = (n: number) => `${icon('coin')}${n}`
const berries = (n: number) => `${icon('berry')}${n}`
const stars = (n: number) =>
  `<span class="stars">${[1, 2, 3].map((k) => `<span class="${n < k ? 'empty' : ''}">${icon('star')}</span>`).join('')}</span>`
export function homeView(s: Save) {
  return `<section class="screen">
    <div class="topbar"><div class="pill best">${icon('trophy')}<small>Best</small>${s.best.toLocaleString()}</div><div class="pill">${icon('coin')}<span class="num">${s.coins}</span></div>${circle('settings', 'gear', 'Settings')}</div>
    <div class="home-menu">${logo}
      ${btn('play', icon('play') + 'PLAY', 'press lime play-btn')}
      <div class="nav">${['Dinos', 'Upgrades', 'Map'].map((n) => btn(n.toLowerCase(), `<span class="tile">${icon(n.toLowerCase())}</span>${n}`, '')).join('')}</div>
    </div></section>`
}
export function screen(title: string, content: string, extra = '', close = 'close') {
  return `<div class="shade"><section class="panel ${extra}" role="dialog" aria-label="${title}">
    <header><h1>${title}</h1>${close ? circle(close, 'close', 'Close') : ''}</header>
    ${content}
  </section></div>`
}
export function mapView(s: Save) {
  const far = unlocked(s)
  return screen(
    'World map',
    `<div class="maps">${lands
      .map(
        (name, j) => `
    <section class="land land${j}"><h2>${name}</h2><div class="land-steps">${stages
      .slice(j * 4, j * 4 + 4)
      .map((title, k) => {
        const i = j * 4 + k
        return btn(
          'level-' + i,
          `<span class="level-no">${i > far ? icon('lock') : i + 1}</span><span>${title}</span>${stars(s.stars[i])}${s.records[i] ? '<small class="map-best">' + icon('trophy') + s.records[i].toLocaleString() + '</small>' : ''}`,
          'level' + (s.stage === i ? ' current' : ''),
          i > far,
          title + (i > far ? ', locked' : ', best ' + s.records[i]),
        )
      })
      .join('')}</div></section>`,
      )
      .join('')}</div>
    <p>Clear a level to open the next one. Keep every heart for 3 stars!</p>`,
    'wide',
  )
}
function balance(s: Save) {
  return `<div class="balance">${coins(s.coins)}</div>`
}
export function upgradeView(s: Save) {
  return screen(
    'Upgrades',
    `${balance(s)}<div class="upgrade-list">${traits
      .map(([name, desc, i], j) => {
        const r = s.ranks[j],
          cost = upgradeCost(r)
        const values = [
          Math.round(100 * (0.558 / (0.558 - r * 0.034) - 1)) + '%',
          r * 2 + ' hearts',
          r * 15 + '%',
          (12 - r * 1.1).toFixed(1) + ' sec',
        ]
        return `<div class="upgrade">${icon(i)}<div><h3>${name}</h3>
      <p>${r ? (j === 3 ? '' : '+') + values[j] : desc}</p>
      <div class="rank">${[0, 1, 2, 3].map((k) => `<b class="${k < r ? 'filled' : ''}"></b>`).join('')}</div></div>
      ${btn('buy-' + j, r >= 4 ? 'Max' : coins(cost), 'press lime', s.coins < cost || r >= 4, 'Upgrade ' + name)}
    </div>`
      })
      .join('')}</div><p>Upgrades apply to the whole herd.</p>`,
    'shop',
  )
}
export function dinoView(s: Save, k: number, skin: number, hat: number) {
  const hero = heroes[k],
    locked = unlocked(s) < hero.unlock
  const cost = outfitCost(s, skin, hat)
  const equipped = s.selected === k && s.skins[k] === skin && s.hats[k] === hat
  return screen(
    'My dinos',
    `${balance(s)}<div class="closet">
    <div class="profile"><h2>${hero.name}</h2><p>${hero.species}</p>
    <div class="viewer">${circle('prev', 'next', 'Previous dinosaur')}<canvas width="420" height="420" id="portrait" aria-label="${hero.name}"></canvas>${circle('next', 'next', 'Next dinosaur')}</div>
    <div class="dots">${heroes.map((h, i) => btn('hero-' + i, '', i === k ? 'active' : '', false, h.name)).join('')}</div></div>
    <div class="details">
      <div class="skill"><h3>${icon('bolt')}${hero.power}</h3><p>${hero.effect}</p></div>
      <h4>Skin · ${skins[skin]}</h4>
      <div class="swatches">${skins.map((name, i) => btn('skin-' + i, `<i style="background:${colors[i][0]}">${i === skin ? icon('tick') : s.dyes.includes(i) ? '' : icon('lock')}</i>`, 'swatch', false, name)).join('')}</div>
      <h4>Accessory</h4>
      <div class="hats">${hats.map((name, i) => btn('hat-' + i, name, i === hat ? 'active' : '')).join('')}</div>
      ${locked ? `<div class="locked">${icon('lock')}Clear level ${hero.unlock}</div>` : btn('equip', equipped ? 'Equipped' : cost ? 'Equip ' + coins(cost) : 'Equip', 'press lime', s.coins < cost || equipped)}
    </div></div><p>${locked ? 'Unlock this dino to use its power.' : cost > s.coins ? 'Earn more coins by playing levels.' : 'Purchased styles work on every dino.'}</p>`,
    'wide dressing',
  )
}
function toggles(s: Save) {
  return `<div class="options">${(['music', 'sound'] as const).map((n) => btn(n, `${n === 'music' ? 'Music' : 'Sounds'} <b>${s[n] ? 'On' : 'Off'}</b>`, s[n] ? 'active' : '')).join('')}</div>`
}
export function settings(s: Save) {
  return screen(
    'Settings',
    `
    ${toggles(s)}
    <h3>Difficulty</h3>
    <div class="choices">${difficulties.map((name, i) => btn('difficulty-' + i, name, i === s.difficulty ? 'active' : '')).join('')}</div>
    <p>${['Slower waves, extra hearts. Score ×0.75', 'Standard waves and hearts. Score ×1', 'Bigger waves, fewer hearts. Score ×1.5'][s.difficulty]}</p>
    ${btn('guide', 'How to play', 'press blue')}`,
    'settings',
  )
}
export function guide() {
  return screen(
    'How to play',
    `<div class="rules">
    <p>${icon('heart')}<span>Guard your eggs! Keep raiders from crossing the dotted line.</span></p>
    <p>${icon('dinos')}<span>Drag left or right, or use A and D. Hatchlings run automatically. Aim through ×3 to turn one into three!</span></p>
    <p>${icon('berry')}<span>Tap a + pad to build a tower. Tap it again to upgrade. Earn a berry every 8 knockouts. Berries last one level.</span></p>
    <p>${icon('bolt')}<span>Tap the power button or press Space. Save it for a crowd or a boss.</span></p>
    <p>${icon('star')}<span>Finish with half your hearts for 2 stars, or all of them for 3. Collect both pickups in a wave to start a stampede!</span></p></div>`,
  )
}
export function hud(b: Battle) {
  return `<section class="hud">
    <div class="topbar"><div class="pill hearts">${icon('heart')}<span id="health"></span></div>
      <div class="pill score">${icon('trophy')}<span id="score"></span></div>${circle('pause', 'pause', 'Pause')}</div>
    <div class="wave-info"><h2>${b.stage + 1}. ${stages[b.stage]}</h2><div class="wave-bar"><i id="progress"></i><span id="wave"></span></div><div id="stamp" hidden></div></div>
    <div class="mult"></div><div class="mult"></div>
    ${b.towers.map((_, i) => btn('tower-' + i, '', 'pad', false, 'Tower site ' + (i + 1))).join('')}
    <div class="pickup" hidden></div><div class="boss" hidden></div><div class="fx"></div>
    <div class="bottom"><div class="pill fruit">${icon('berry')}<span id="berries"></span></div>
      ${btn('power', icon('bolt') + '<span id="power"></span>', 'press lime ability', false, heroes[b.hero].power)}</div>
    <div class="callout" id="banner" hidden></div>
    <div id="ready"><div class="start-title"><h1>Defend the nest!</h1><p>${heroes[b.hero].name} · ${heroes[b.hero].power}</p></div>
      <div class="hint">${icon('next')}<span><span class="drag">Drag to start</span><small>Aim through the gates</small></span>${icon('next')}</div></div>
    <div class="tutorial" id="tip" hidden></div>
    </section>`
}
export function pauseView(s: Save) {
  return screen(
    'Paused',
    `${toggles(s)}<div class="stack">
    ${btn('resume', icon('play') + 'Resume', 'press lime')}
    ${btn('guide', 'How to play')}${btn('retry', 'Restart')}${btn('home', 'Main menu')}</div>`,
    '',
    'resume',
  )
}
export function towerView(b: Battle, i: number) {
  const tower = b.towers[i],
    cost = towerCost[tower.rank]
  const text = ['Berry popper', 'Ice bloom']
  const cards = text
    .map((n, k) =>
      !tower.rank || k === tower.kind
        ? btn(
            'build-' + k,
            `
    <span class="tower-icon">${k ? '❄' : icon('berry')}</span>
    <span>${n}<small>${k ? 'Slows groups for 2.4 seconds' : 'Fast, single-target hits'}</small></span>
    <span>${cost ? berries(cost) : 'Max'}</span>`,
            'tower-card',
            b.berries < cost || !cost,
          )
        : '',
    )
    .join('')
  return screen(
    tower.rank ? 'Tower · Lv. ' + tower.rank : 'Build a tower',
    `
    <h3 class="balance">${berries(b.berries)}</h3><div class="tower-cards">${cards}</div>
    <p>${!cost ? 'This tower is fully upgraded.' : cost > b.berries ? 'Knock out raiders to earn more berries.' : tower.rank ? 'Upgrade for faster, stronger hits and more range.' : 'Towers attack automatically for the rest of the level.'}</p>`,
    'towers',
    'resume',
  )
}
export function resultView(b: Battle, r: ReturnType<typeof reward>) {
  const won = b.ended === 'won'
  const final = won && b.stage === stages.length - 1
  return screen(
    final ? 'Island champions!' : won ? 'Nest saved!' : 'Try again!',
    `
    <p>Level ${b.stage + 1} · ${stages[b.stage]}</p>
    ${won ? stars(r.stars) : '<h3>Wave ' + b.wave + ' / ' + b.waves + '</h3>'}
    <div class="rewards"><span>${icon('trophy')}${b.score.toLocaleString()}</span><span>${icon('coin')}+${r.coins}</span></div>
    ${r.record ? '<h3 class="record">New high score!</h3>' : ''}
    ${r.hero ? btn('unlock', icon('dinos') + r.hero.name + ' unlocked! ' + icon('next'), 'unlock') : ''}
    ${!won ? '<p>Try a Berry popper near the nest, or choose Chill in Settings.</p>' : ''}
    <div class="stack">${won && !final ? btn('play', 'Next level ' + icon('next'), 'press lime') : btn('retry', 'Play again', 'press lime')}
    <div class="row">${btn('home', 'Main menu')}${btn('upgrades', 'Upgrades')}</div></div>`,
    'results',
    '',
  )
}
