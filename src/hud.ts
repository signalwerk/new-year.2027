import { icon, logo } from './art'
import { levels, roster, shop, skills } from './levels'
import { gifts, ROAR_WARNING, MAX_LIFE, rankPrice, refund, type Battle, type Squad } from './battle'
import { gear, unlockAt, total, type Save } from './progress'

export const el = (id: string) => document.getElementById(id)!
const portraits = import.meta.glob<string>('./portraits/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})
export const art = (type: number) =>
  `<img draggable="false" alt="" src="${portraits['./portraits/' + type + '.png']}">`
export const price = (n: number) => '<span class="price">' + icon('berry') + n + '</span>'
const washes = ['#7adfc0', '#ffb54b', '#98cdff', '#dba5ff', '#bbdd61', '#c5a1ed']
export function hud(b: Battle) {
  el('hud').innerHTML =
    logo +
    `
    <div class="stats">
      <span aria-label="Hatchery health">${icon('heart')}<span id="shields" hidden></span><span id="lives">${b.life}/${MAX_LIFE}</span></span>
      <span aria-label="Berries">${icon('berry')}<span id="money">${b.berries}</span></span>
      <span>${icon('wave')}<span id="wave">Wave 1/${b.level.waves.length}</span></span>
    </div>
    <div class="controls">
      <button class="circle" id="help" aria-label="How to play"><span>?</span></button>
      <button class="circle" id="audio" aria-label="Toggle sound">${icon('sound')}</button>
      <button class="wood" id="speed" aria-label="Change speed">${icon('speed')}<span>1x</span></button>
      <button class="circle" id="pause" aria-label="Pause">${icon('pause')}</button>
    </div>
    <button class="atlas" id="map" aria-label="Choose level">${icon('map')}<div><span>LEVEL ${b.map + 1}</span><strong>${b.level.name}</strong></div></button>
    <div class="shop" id="shop">${shop
      .map(
        (s, i) => `
      <button class="card" data-build="${i}" style="--wash:${washes[i]}" aria-label="${s.full}, ${s.price} berries">
        ${art(i)}<span class="name">${s.name}</span>${price(s.price)}
      </button>`,
      )
      .join('')}</div>
    <div class="right"><button id="start" class="green">${icon('play')}<span>Start wave</span></button></div>
  `
}

export function overlay() {
  el('hud').insertAdjacentHTML(
    'beforeend',
    `
    <div class="powers" id="powers" hidden>
      <button id="rally" aria-label="Rally all squads">${icon('rally')}<span>Rally</span><b></b></button>
      <button id="meteor" aria-label="Meteor strike">${icon('meteor')}<span>Meteor</span><b></b></button>
    </div>
    <div id="coach" hidden></div>
    <button id="boss" hidden>${art(10)}<div><span>King Chomp</span><div><i></i></div></div>${icon('foe')}</button>
    <button id="stampede" class="atlas" hidden>
      <div class="ammo"><span>Bops</span>${icon('bop').repeat(3)}</div>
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
export function orders(b: Battle, s: Squad) {
  const r = roster[s.type]
  const about = s.site < 0 ? 'Hatchery guard' : 'Rank ' + s.rank
  const skill = skills[s.type]
  const active = skill && b.state === 'fight'
  const instruction =
    s.type >= 6
      ? r.tip + ' Tap a trail to move.'
      : r.count
        ? 'Tap a trail to move or a raider to focus.'
        : r.tip
  el('orders').classList.toggle('canBoost', !!active)
  el('orders').innerHTML = `${art(s.type)}<div><strong>${r.full}</strong><span>${about}</span>
  <p>${active ? 'Tap a trail to move. ' + skill.tip : instruction}</p></div>
  ${active ? `<button id="skill">${icon('star')}<span>${skill.name}</span></button>` : ''}
  ${s.site < 0 ? '' : s.rank < b.maxRank ? `<button id="upgrade">Upgrade ${price(rankPrice(s))}</button>` : '<span class="max">Max rank</span>'}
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
    <div class="teams">
      <div>${art(1)}<span>${icon('ally')}Your team</span></div>
      <div>${art(8)}<span>${icon('pip')}Protect Pip</span></div>
      <div>${art(9)}<span>${icon('foe')}Raiders</span></div>
    </div>
    <p class="goal">Keep the raiders away from the eggs for 8 waves. Each one that sneaks through costs hearts. At zero, the raiders win!</p>
    <div class="book steps">
      <div>${icon('berry')}<p><b>Build a team.</b> Pick a card, then tap a + to spend berries. Nests hatch dinos that fight on their own. Stop raiders to earn more berries.</p></div>
      <div>${icon('bop')}<p><b>Bop the raiders.</b> Tap a raider or swipe across a pack. Pip fires up to three shots. They refill for free. Hit a crowd for extra points!</p></div>
      <div>${icon('star')}<p><b>Start a stampede.</b> After ${b.chargeGoal} hits, tap Stampede. A herd charges up both trails. Save it for a big wave!</p></div>
      <div>${icon('ally')}<p><b>Lead your dinos.</b> Tap a blue shield, then a trail to move, a raider to chase or the star button for a special move.</p></div>
    </div>
    <details><summary>Dinos, powers &amp; stars</summary>
    <div class="book">${shop.map((r, i) => '<div>' + art(i) + '<p><b>' + r.full + '</b> ' + r.tip + '</p></div>').join('')}</div>
    <p>Tap nests to upgrade your team. Tired dinos hatch again in six seconds. All squads share one special move timer.</p>
    <p><b>Rally</b> calls everyone to one target for a six-second attack boost. <b>Meteor</b> stuns and shoves a crowd. Tap the power and then a trail or raider.</p>
    <p><b>Clutch save!</b> When a raider nears the eggs, a red ring flashes. Finish that raider with a direct bop to earn a shot back and 50 bonus points.</p>
    <p>Helmets protect Diggers and Boneheads from Pip and the stampede. Move a squad to the red ring before Diggers pop up. Bop King Chomp while the ring around him grows to stop his roar.</p>
    <p>Slow or block raiders to deal extra damage. Pick a free power after waves 2 and 5. Powers last until the end of this level.</p>
    <p>Earn a star for winning, another with 10+ hearts and all three with 20 hearts. Start waves early for bonus points.</p></details>
    ${action('back', 'Got it!', 'primary')}`,
  )
}
const giftArt = { ice: 2, herd: 0, spark: 3, splash: 8, rush: 1, rescue: 0 }
export function giftPanel(b: Battle) {
  dialog(
    'Pick a power!',
    `
    <div class="sub">Wave ${b.wave + 1} clear! &nbsp; +18 berries</div>
    <p>Choose one for the rest of this level.</p>
    <div class="gifts">
      ${b.giftOptions
        .map(
          (g) => `<button data-gift="${g}">
        <div class="gift-art">${art(giftArt[g])}${icon(g === 'rescue' ? 'ally' : g === 'splash' || g === 'ice' ? 'bop' : 'star')}</div>
        <div><strong>${gifts[g].name}</strong><p>${gifts[g].tip}</p></div>
      </button>`,
        )
        .join('')}
    </div>`,
    false,
  )
}
export function coach(b: Battle, show: boolean) {
  const boss = b.wave === 7 && !b.done && show && b.enemies.find((e) => e.kind === 'boss' && e.hp > 0)
  const bar = el('boss')
  bar.hidden = !boss
  if (boss) {
    const warning = boss.roar <= ROAR_WARNING
    bar.classList.toggle('warning', warning)
    bar.querySelector('span')!.textContent = warning ? 'Tap to stop his roar!' : 'King Chomp'
    bar.querySelector('i')!.style.width = (100 * boss.hp) / boss.max + '%'
    bar.setAttribute('aria-label', 'Bop King Chomp · ' + Math.ceil((100 * boss.hp) / boss.max) + '% health')
  }
  const c = el('coach')
  let heading = '',
    text = '',
    glyph: 'foe' | 'ally' | 'bop' | 'star' | undefined
  if (show && b.state === 'ready') {
    if (b.squads.length === 2 && b.map === 1) {
      heading = 'Stego can handle the heat!'
      text = 'Keep other dinos out of the lava vents.'
    } else if (b.squads.length === 2 && b.map === 2) {
      heading = 'Para sings to heal nearby dinos!'
      text = 'Slow raiders on the bridges at high tide.'
    } else if (b.squads.length === 2) {
      heading = 'Stop the raiders! Save the eggs!'
      text = 'Pick a dino below, then tap a + to build.'
    } else {
      heading = 'Your team fights on its own!'
      text = 'Start the wave. Keep me safe for 8 waves.'
    }
  } else if (show && b.state === 'fight' && b.wave === 0) {
    if (!b.bopHits && b.clock < 15) {
      heading = 'Tap or swipe the raiders!'
      text = 'I’ll bop them! My shots refill for free.'
      glyph = 'foe'
    } else if (b.stampedes === 0 && b.bopHits > 0 && b.bopHits <= 3 && b.clock < 10) {
      heading = 'Nice! Hit a whole pack!'
      text = 'Each hit charges your Stampede.'
      glyph = 'bop'
    } else if (b.clock > 10 && b.clock < 18 && !b.skillCooldown) {
      heading = 'Tap a blue shield to give orders.'
      text = 'Move your dinos or try their star move!'
      glyph = 'ally'
    }
  }
  if (show && b.state === 'fight' && b.charge === b.chargeGoal && b.stampedes === 0) {
    heading = 'Stampede ready!'
    text = 'Tap Stampede to rush up both trails!'
    glyph = 'star'
  }
  c.hidden = !heading || !!boss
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
    <p>${n >= 2 ? 'Rank 3 unlocked' : '2 stars unlock rank 3'} · ${n >= 4 ? '+20 starting berries' : '4 stars unlock extra berries'}</p>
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
  dialog(
    won ? 'Hatchery safe!' : 'Try another plan!',
    `
    ${won ? stars(b.stars) : ''}
    <div class="sub">${won ? b.life + ' hearts left' : 'Reached wave ' + (b.wave + 1)} · ${b.kills} raiders stopped</div>
    <p>${b.bopHits} bop hits · ${b.stampedes} ${b.stampedes === 1 ? 'stampede' : 'stampedes'}</p>
    ${b.saves ? `<p>${b.saves} clutch ${b.saves === 1 ? 'save' : 'saves'} · +${b.saves * 50} points</p>` : ''}
    <div class="score">${b.score.toLocaleString()} <span>${record.high ? 'New best!' : 'points'}</span></div>
    ${record.unlock.length ? `<p><b>Unlocked ${record.unlock.join(' · ')}</b></p>` : ''}
    ${!record.saved ? '<p>Storage unavailable. Your score lasts for this session.</p>' : ''}
    <p>${won ? (b.stars === 3 ? 'Perfect defense! Call the next wave early to beat your score.' : 'Save all 20 hearts for three stars.') : 'Try blocking the bend with Tricera and sending Raptors to the crowd. Save Meteor for a breakthrough.'}</p>
    <div class="actions">${won && levels[b.map + 1] ? action('next', 'Next level', 'primary') : ''}
    ${action('retry', won ? 'Play again' : 'Try again', !won || !levels[b.map + 1] ? 'primary' : '')}
    ${action('levels', 'Levels & gear')}</div>`,
    false,
  )
}
