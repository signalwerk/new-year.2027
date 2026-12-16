import { icon } from './icons'
import { logo } from './logo'
import { colors } from './dino'
import {
  challengeReward,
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
import type { Battle } from './battle.ts'
import { counters, defenses, enemyNames, gates, boostNames, hatchInterval, lanes, laneNames, perks, price } from './tactics'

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
          `<span class="level-no">${i > far ? icon('lock') : i + 1}${s.medals[i] ? icon('tick') : ''}</span><span>${title}</span>${stars(s.stars[i])}${s.records[i] ? '<small class="map-best">' + icon('trophy') + s.records[i].toLocaleString() + '</small>' : ''}`,
          'level' + (s.stage === i ? ' current' : ''),
          i > far,
          title + (i > far ? ', locked' : ', best ' + s.records[i]),
        )
      })
      .join('')}</div></section>`,
      )
      .join('')}</div>
    <p>Keep every heart for 3 stars! Green checks mark completed bonus goals.</p>`,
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
          Math.round(100 * (hatchInterval(0)/hatchInterval(r) - 1)) + '%',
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
      <div class="skill"><h3>${icon('bolt')}${hero.power} · Auto</h3><p>${hero.effect}</p></div>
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
    <p>${['Slower waves, extra hearts. Score ×0.75', 'Relaxed pace, 14 base hearts. Score ×1', 'Bigger waves, fewer hearts. Score ×1.5'][s.difficulty]}</p>
    ${btn('guide', 'How to play', 'press blue')}`,
    'settings',
  )
}
export function guide() {
  return screen(
    'How to play',
    `<div class="rules">
    <p>${icon('dinos')}<span>Your dino guards all three lanes, collects pickups and uses its power automatically.</span></p>
    <p>${icon('wall')}<span>Tap + to plant. Put Thorn logs in front of Poppers. Star plots give one free level.</span></p>
    <p>${icon('pause')}<span>Tap Plan or press Space to freeze the wave. Scout a lane by tapping its count. Build and adjust gates until you’re ready.</span></p>
    <p>${icon('star')}<span>Tap a gate to boost it. Your one free star can move anytime. Rotate the row with R or the Rotate button.</span></p>
    <p>${icon('berry')}<span>Harvest and every 8 knockouts earn berries. Two pickups call a stampede. F changes game speed.</span></p>
  </div>`,
  )
}
export function scout(b: Battle, lane: number) {
  const { counts, kind } = b.forecast[lane]
  const rows = counts.map((count, i) => ({ count, i })).filter((row) => row.count)
  rows.sort((a, c) => Number(c.i === kind) - Number(a.i === kind) || c.count - a.count)
  return screen(
    b.planning?'Still to face':'Scout wave ' + b.wave,
    `
    <div class="choices">${laneNames.map((name, i) => btn('scout-' + i, name + ' ' + b.forecast[i].count, i === lane ? 'active' : '')).join('')}</div>
    <div class="gate-rules">${
      rows
        .map(
          ({ count, i }) => `
      <div class="gate-rule"><b class="intel" data-type="${i}">${count}</b><div><h4>${enemyNames[i]}</h4><p>${counters[i]}</p></div></div>`,
        )
        .join('') || '<p>This lane is clear. A safe spot to grow berries!</p>'
    }</div>
    ${btn('close', 'Back to build', 'press lime')}`,
    'scout',
  )
}
export function gateGuide(b: Battle,interactive=false) {
  return [0, 1, b.plan.gate]
    .map((i) => {
      const g = gates[i]
      const info =
        i === 0
          ? 'One dot sends ' + b.burst + ' runners. Dots refill over time.'
          : i === 1
            ? 'Fill ' + b.harvestGoal + ' dots to grow '+(b.boosted===1?'two berries.':'one berry.')
            : g.info
      const details=i>=2&&b.boosted===i?boostNames[i]+'. '+['','','Blasts ignore shell armor.','Chill packs and soften shells.','Each can take three hits.'][i]:info
      const card=`${icon(g.icon)}<div><h4>${g.name}${b.boosted===i?icon('star'):''}</h4><p>${details}</p></div>`
      const cls='gate-rule'+(b.boosted===i?' favored':'')
      return interactive?btn('favor-'+i,card,cls,false,'Boost '+g.name):`<div class="${cls}">${card}</div>`
    })
    .join('')
}
export function challengeLabel(b: Battle, earned: boolean) {
  return (
    icon('trophy') +
    b.challenge.title +
    ' · ' +
    (earned || b.completed ? icon('tick') : '+' + coins(challengeReward)) +
    icon('next')
  )
}
export function challengeView(b: Battle, earned: boolean) {
  return screen(
    'Bonus goal',
    `
    <h3 class="balance">${icon('trophy')}${b.challenge.title}</h3>
    <p>${b.challenge.tip}</p>
    <h3>Progress · ${b.progress} / ${b.challenge.goal}</h3>
    <p>${earned ? 'You already earned the coins for this goal.' : 'Complete this optional goal and win the level to earn ' + challengeReward + ' extra coins once.'}</p>
    ${btn('close', 'Got it', 'press lime')}`,
  )
}
export function fieldGuide(b: Battle, earned: boolean) {
  return screen(
    'Gate guide',
    `<div class="gate-rules">${gateGuide(b)}</div>
    <p>${b.challenge.title} · ${earned ? 'Completed' : b.progress + ' / ' + b.challenge.goal}<br>${b.challenge.tip}</p>
    <p>Tap a gate or press 1, 2 or 3 to move the free star. It adds two runners per burst, doubles berries or adds a special runner.</p>${btn('guide', 'How to play', 'press blue')}`,
  )
}
export function hud(b: Battle) {
  return `<section class="hud">
    <div class="topbar"><div class="pill hearts">${icon('heart')}<span id="health"></span></div>
      <div class="pill score">${icon('trophy')}<span id="score"></span></div>${circle('field', 'help', 'Gate guide')}${circle('pause', 'pause', 'Pause')}</div>
    <div class="wave-info"><h2>${b.stage + 1}. ${stages[b.stage]}</h2>
    <div class="wave-bar"><i id="progress"></i><span id="wave"></span></div>
    <div id="stamp" hidden></div></div>
    ${btn('speed','1×','circle speed',false,'Change game speed')}
    <div class="guard-label">${icon('bolt')}<span>${heroes[b.hero].name} · Auto</span><i id="charge"></i></div>
    <div class="kit"><h3>Build</h3>${defenses.map((d, i) => btn('kit-' + i, `${icon(d.icon)}<span>${d.short}</span><small>${berries(d.cost)}</small>`, 'kit-card', false, 'Select ' + d.name)).join('')}</div>
    <div class="field-notes"><h3 id="notes-heading">Gate guide</h3><div id="notes"></div></div>
    ${lanes.map((_, i) => btn('scout-' + i, '', 'intel') + btn('boost-'+i,'','mult')).join('')}
    ${b.towers.map((_, i) => btn('tower-' + i, '', 'pad', false, 'Tower site ' + (i + 1))).join('')}
    <div class="pickup" hidden></div><div class="boss" hidden></div><div class="fx"></div>
    <div class="bottom"><div class="pill fruit">${icon('berry')}<span id="berries"></span></div>
      ${btn('rotate', icon('rotate') + 'Rotate', 'press blue flip', false, 'Rotate gates')}
      ${btn('plan',icon('pause')+'Plan','press blue ability')}
      ${btn('start', icon('play') + 'Start wave', 'press lime launch')}
    </div>
    <div id="ready"><div class="brief"><h3 id="pack"></h3><p id="advice"></p></div>
      <div class="hint" id="hint"></div>${btn('challenge', '', 'hint challenge')}</div>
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
  const t = b.towers[i]
  const title = laneNames[t.lane] + ' · ' + ['Front', 'Middle', 'Back'][i % 3]
  const cards = defenses
    .map((d, k) => {
      if (t.rank && k !== t.kind) return ''
      const cost = price(k, t.rank)
      return btn(
        'build-' + k,
        `<span class="tower-icon">${icon(d.icon)}</span>
      <span>${d.name}<small>${k === 3 ? 'Grows 1 berry every ' + [4.5, 2.8, 1.94, 1.94][Math.max(t.rank, Number(t.gold))] + 's. Protect it in the back.' : d.info}</small></span>
      <span>${cost ? berries(cost) : 'Max'}</span>`,
        'tower-card',
        b.berries < cost || !cost,
      )
    })
    .join('')
  return screen(
    title,
    `
    <h3 class="balance">${berries(b.berries)}${t.rank ? ' · Lv. ' + t.rank + ' · ' + icon('heart') + Math.ceil(t.hp) + '/' + t.max : ''}</h3>
    <div class="tower-cards">${cards}</div>
    <p>${t.rank ? (t.rank === 3 ? 'Fully upgraded.' : 'Upgrade for more health and a stronger effect. Upgrading also repairs the tower.') : t.gold ? 'Star soil! Your new defense starts at level 2.' : 'Tap a defense to plant it here. Building pauses the wave.'}</p>
    ${t.rank ? btn('sell', 'Sell for ' + berries(b.refund(t))) : ''}`,
    'towers',
    'resume',
  )
}
export function perkView(b: Battle) {
  return screen(
    'Wave clear!',
    `
    <h3 class="balance">+3 ${icon('berry')} · Pick a bonus</h3>
    <p>Next up · ${b.plan.name}</p>
    <div class="tower-cards">${b.picks
      .map((i) => {
        const d = perks[i]
        return btn(
          'pick-' + i,
          `<span class="tower-icon">${icon(d.icon)}</span><span>${d.name}<small>${d.info}</small></span>${icon('next')}`,
          'tower-card perk',
        )
      })
      .join('')}</div><p>Bonuses last until the end of this level.</p>`,
    'prizes',
    '',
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
    ${r.medal ? '<h3 class="balance">' + icon('tick') + ' Bonus goal · +' + coins(challengeReward) + '</h3>' : ''}
    ${r.record ? '<h3 class="record">New high score!</h3>' : ''}
    ${r.hero ? btn('unlock', icon('dinos') + r.hero.name + ' unlocked! ' + icon('next'), 'unlock') : ''}
    ${!won ? '<p>Try a Thorn log in front of a Popper, or choose Chill in Settings.</p>' : ''}
    <div class="stack">${won && !final ? btn('play', 'Next level ' + icon('next'), 'press lime') : btn('retry', 'Play again', 'press lime')}
    <div class="row">${btn('home', 'Main menu')}${btn('upgrades', 'Upgrades')}</div></div>`,
    'results',
    '',
  )
}
