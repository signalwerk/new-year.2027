import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'

const folder = '.playtest/browser'
await mkdir(folder, { recursive: true })
const prod = process.argv.includes('--prod')
const options = { host: '127.0.0.1', port: 0 }
const server = prod
  ? await preview({ preview: options, logLevel: 'error' })
  : await createServer({ server: options, logLevel: 'error' })
if (!prod) await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
const errors = []
let browser

async function board(width, height, mobile, verify) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile })
  page.setDefaultTimeout(10000)
  page.on('console', (event) => {
    if (event.type() === 'error') errors.push(event.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  if (mobile)
    await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 }))
  await page.goto(url + (verify ? '?verify' : ''))
  await page.waitForSelector('[data-build="1"]')
  await page.evaluate(() => document.fonts.ready)
  return page
}
const shot = (p, name) => p.screenshot({ path: folder + '/' + name + '.png' })
const step = (page, s) => page.evaluate((seconds) => window.advance(seconds), s)
const pad = (page, i) => page.evaluate((i) => window.view.project(window.game.level.sites[i], 0.4), i)

async function controls(mobile) {
  const page = await board(mobile ? 390 : 1280, mobile ? 844 : 768, mobile, false)
  const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
  const tap = ({ x, y }) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const text = (s) => page.locator(s).innerText()
  const mode = mobile ? 'touch' : 'mouse'
  await page.waitForTimeout(400)
  await shot(page, mode)
  assert.match(await text('#coach'), /Pick a dino/)
  await click('#help')
  assert.match(await text('.teams'), /Your team/)
  assert.match(await text('.teams'), /Raiders/)
  await click('#back')
  assert.ok(await page.locator('#modal').isHidden())
  // Drive the public build with pointer coordinates from the rendered frames.
  const first = mobile ? { x: 193, y: 279 } : { x: 396, y: 361 }
  const second = mobile ? { x: 232, y: 368 } : { x: 596, y: 304 }
  if (mobile) {
    await click('[data-build="1"]')
    await tap(first)
  } else {
    const box = await page.locator('[data-build="1"]').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(first.x, first.y, { steps: 9 })
    await page.mouse.up()
    await page.waitForTimeout(180)
  }
  assert.equal(await text('#money'), '100')
  assert.match(await text('#coach'), /8 waves/)
  await tap(first)
  await click('#upgrade')
  assert.equal(await text('#money'), '55')
  await click('#sell')
  assert.equal(await text('#money'), '150')
  await tap(second)
  await click('[data-build="0"]')
  assert.equal(await text('#money'), '85')
  await click('[data-build="1"]')
  await tap(first)
  assert.equal(await text('#money'), '35')
  await click('#audio')
  assert.ok(await page.locator('#audio .muted').count())
  await click('#start')
  await page.waitForTimeout(350)
  await tap(mobile ? { x: 328, y: 447 } : { x: 257, y: 285 })
  assert.equal(await page.locator('#stampede .empty').count(), 1)
  assert.ok(await page.locator('#rally').isEnabled())
  await click('#speed')
  assert.equal(await text('#speed'), '2x')
  await tap(second)
  await click('#skill')
  await tap(first)
  assert.ok(await page.locator('#skill').isDisabled())
  await click('#cancel')
  await click('#meteor')
  await tap(mobile ? { x: 285, y: 317 } : { x: 564, y: 250 })
  await click('#rally')
  await tap(mobile ? { x: 167, y: 359 } : { x: 589, y: 376 })
  assert.ok(await page.locator('#meteor').isDisabled())
  assert.ok(await page.locator('#rally').isDisabled())
  await page.waitForTimeout(630)
  await shot(page, mode + '-combat')
  await click('#pause')
  await click('#guide')
  await click('#back')
  await click('#restart')
  await click('#confirm')
  assert.equal(await text('#money'), '150')
  await click('#map')
  assert.equal(await page.locator('[data-level]:disabled').count(), 2)
  await shot(page, mode + '-levels')
  await click('#close')
  await page.reload()
  await page.waitForSelector('#audio .muted')
  if (prod) assert.equal(await page.evaluate(() => window.advance), undefined)
  await page.close()
  console.log('Verified ' + mode + ' controls')
}

// Use the same coordinates and pointer events a player would. A sparse
// touch stream deliberately skips over the middle of a pack.
async function playPip(mobile) {
  const page = await board(mobile ? 375 : 1280, mobile ? 667 : 768, mobile, true)
  const input = mobile ? 'tap' : 'click'
  const click = (sel) => page.locator(sel)[input]()
  const tap = ({ x, y }) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  await click('#start')
  await step(page, 2)
  const [a, b] = await page.evaluate(() => [1, 3].map((i) => view.project(game.enemies[i], 0.72)))
  if (mobile) {
    const session = await page.context().newCDPSession(page)
    for (const [type, touchPoints] of [
      ['touchStart', [a]],
      ['touchMove', [b]],
      ['touchEnd', []],
    ])
      await session.send('Input.dispatchTouchEvent', { type, touchPoints })
    await session.detach()
  } else {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(b.x, b.y)
    await page.mouse.up()
  }
  assert.equal(await page.evaluate(() => game.bops.length), 2)
  assert.ok(await page.locator('#rally').isEnabled())
  await step(page, 0.58)
  assert.ok(await page.evaluate(() => game.bopHits >= 2 && game.charge >= 2))
  const guard = await page.evaluate(() => view.project(game.dinos[0], 0.72))
  await tap(guard)
  assert.match(await page.locator('#orders').innerText(), /Triceratops/)
  await click('#cancel')
  // Continue tapping real raiders until the power lights up.
  for (let i = 0; i < 55 && !(await page.locator('#stampede.full').isVisible()); i++) {
    const point = await page.evaluate(() => {
      if (game.ammo < 1) return
      const live = game.enemies.filter((e) => e.hp > 0)
      const count = (t) => live.filter((e) => Math.hypot(t.x - e.x, t.z - e.z) < 1.55).length
      const target = live.sort((a, b) => count(b) - count(a))[0]
      if (target) return view.project(target, 0.72)
    })
    if (point) await tap(point)
    await step(page, 0.65)
  }
  assert.ok(await page.locator('#stampede.full').isVisible())
  await click('#stampede')
  await step(page, 1.23)
  assert.ok(await page.evaluate(() => game.stampedes === 1 && game.run > 0))
  await shot(page, mobile ? 'touch-herd' : 'mouse-herd')
  // Jump to a fresh final wave to test the boss prompt under heavy traffic.
  await page.reload()
  await page.waitForSelector('#start')
  await page.evaluate(() => {
    game.wave = 7
  })
  await click('#start')
  await step(page, 3.5)
  await page.waitForSelector('#boss.warning')
  await shot(page, mobile ? 'touch-king' : 'mouse-king')
  await click('#boss')
  await step(page, 0.65)
  assert.ok(await page.evaluate(() => game.enemies.find((e) => e.kind === 'boss').roar > 5))
  await step(page, 8.9)
  await shot(page, mobile ? 'touch-diggers' : 'mouse-diggers')
  await page.close()
  console.log('Verified ' + (mobile ? 'touch' : 'mouse') + ' swipe, stampede and roar interrupt')
}

async function campaign() {
  const page = await board(1280, 768, false, true)
  await page.click('#audio')
  await page.click('[data-build="1"]')
  let q = await pad(page, 2)
  await page.mouse.click(q.x, q.y)
  await step(page, 2)
  await page.mouse.click(q.x, q.y)
  const post = await page.evaluate(() => view.project(game.level.paths[0].at(8)))
  await page.mouse.click(post.x, post.y)
  await step(page, 4)
  assert.ok(
    await page.evaluate(() =>
      game.dinos
        .filter((d) => d.squad.site === 2)
        .every((d) => Math.hypot(d.x - game.level.paths[0].at(8).x, d.z - game.level.paths[0].at(8).z) < 1.2),
    ),
  )
  await page.mouse.click(q.x, q.y)
  await page.click('#sell')
  await page.click('#start')
  await step(page, 4)
  await page.click('#pause')
  const when = await page.evaluate(() => game.clock)
  await step(page, 2)
  assert.equal(await page.evaluate(() => game.clock), when)
  await page.click('#resume')
  await step(page, 125)
  assert.equal(await page.evaluate(() => game.state), 'lost')
  await page.click('#retry')
  await step(page, 0.4)
  const results = []
  for (let level = 0; level < 3; level++) {
    assert.equal(await page.evaluate(() => game.map), level)
    await shot(page, 'map-' + level)
    await page.click('#start')
    // Advance the same fixed-step game and render real frames throughout every wave.
    const run = await page.evaluate(() => {
      const plan = [
        '00',
        '21',
        '34',
        '43',
        '52',
        '61',
        '11',
        '21',
        '31',
        '51',
        '41',
        '01',
        '11',
        '61',
        '31',
        '21',
      ]
      const seen = new Set()
      const perks = []

      for (let i = 0; i < 1000 && !game.done; i++) {
        if (game.giftOptions.length) {
          const key = game.giftOptions[game.map]
          document.querySelector('[data-gift="' + key + '"]').click()
          if (!game.perks.has(key)) throw Error('Failed to equip ' + key)
          perks.push(key)
        }
        if (plan.length) {
          const [site, type] = plan[0].split('').map(Number)
          const built = game.squads.find((s) => s.site === site)
          if (built ? game.upgrade(built) : game.build(site, type)) plan.shift()
        }
        if (game.state === 'fight') {
          seen.add(game.wave)
          const live = game.enemies.filter((e) => e.hp > 0).sort((a, b) => a.left - b.left)
          const focus = live.find((e) => e.kind === 'boss') ?? live[0]
          const crowd = live.find((e) => live.filter((o) => Math.hypot(o.x - e.x, o.z - e.z) < 3).length >= 4)
          if (focus && i % 10 === 0) game.bop(crowd ?? focus)
          if (live.length >= 7) game.stampede()
          if (focus && (focus.left < 5 || live.length >= 5)) game.use('rally', focus, focus)
          if (crowd || live[0]?.left < 3.7) game.use('meteor', crowd ?? live[0])
        }
        advance(1 / 3)
      }
      advance(0.8)
      return {
        map: game.level.name,
        perks,
        stampedes: game.stampedes,
        hits: game.bopHits,
        waves: seen.size,
        hearts: game.life,
        seconds: Math.round(game.seconds),
        score: game.score,
        stars: game.stars,
      }
    })
    console.log(run)
    results.push(run)
    assert.equal(run.waves, 8)
    assert.equal(run.perks.length, 2)
    assert.ok(run.stampedes > 0 && run.hits > 10)
    assert.ok(run.hearts > 0)
    assert.ok(run.seconds >= 180 && run.seconds <= 300)
    await shot(page, 'party-' + level)
    await step(page, 4)
    if (level < 2) {
      await page.click('#next')
      await step(page, 0.8)
    }
  }
  await page.click('#levels')
  await page.click('[data-hat="2"]')
  await page.reload()
  await page.waitForSelector('#map')
  assert.equal(await page.evaluate(() => view.hat), 2)
  assert.equal(await page.evaluate(() => game.map), 2)
  await page.click('#map')
  assert.equal(await page.locator('[data-level]:disabled').count(), 0)
  for (const [i, r] of results.entries()) {
    assert.equal(await page.locator('[data-level="' + i + '"] .got').count(), r.stars)
    const displayed = await page.locator('[data-level="' + i + '"] small').innerText()
    assert.equal(Number(displayed.replace(/\D/g, '')), r.score)
  }
  await page.close()
}

try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  await controls(false)
  await controls(true)
  if (!prod) {
    await playPip(true)
    await playPip(false)
    await campaign()
  } else {
    const page = await browser.newPage({ viewport: { width: 1280, height: 768 }, offline: true })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Offline request ' + req.url())
    })
    page.setDefaultTimeout(8000)
    await page.goto(new URL('../dist/Dino-Defenders.html', import.meta.url).href)
    await page.click('[data-build="0"]')
    await page.mouse.click(396, 361)
    assert.equal(await page.locator('#money').innerText(), '85')
    assert.ok(await page.evaluate(() => [...document.images].every((img) => img.naturalWidth > 0)))
    await page.click('#start')
    await page.waitForSelector('#rally')
    await page.waitForTimeout(600)
    await shot(page, 'offline')
    await page.close()
    console.log('Verified offline file with networking disabled')
  }
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} finally {
  await browser?.close()
  await server.close()
}
