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
async function shot(p, name) {
  await p.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
  await p.screenshot({ path: folder + '/' + name + '.png', animations: 'disabled' })
}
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
  assert.match(await text('.teams'), /Your herd/)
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
  assert.match(await text('#coach'), /hatch more/)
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
  await click('#speed')
  assert.equal(await text('#speed'), '2x')
  await tap(second)
  assert.match(await text('#orders'), /Tricera nest/)
  await click('#cancel')
  await click('#rally')
  await tap(mobile ? { x: 167, y: 359 } : { x: 589, y: 376 })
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

// Exercise the economy through real pointer events. The gesture must
// cross the loot, preserve the build selection and never order a herd.
async function playHerd(mobile) {
  const page = await board(mobile ? 375 : 1280, mobile ? 667 : 768, mobile, true)
  const click = (sel) => page.locator(sel)[mobile ? 'tap' : 'click']()
  const tap = ({ x, y }) => (mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  const mode = mobile ? 'touch' : 'mouse'
  await click('#lineup')
  assert.equal(await page.locator('.pick.locked').count(), 6)
  assert.equal(await page.locator('.pick.unfilled').count(), 3)
  await shot(page, mode + '-lineup')
  await click('summary')
  assert.equal(await page.locator('details .forecast').count(), 8)
  assert.match(await page.locator('details .forecast').nth(4).innerText(), /Ash wing/)
  await click('summary')
  await click('#resume')
  await click('[data-build="1"]')
  await tap(await pad(page, 0))
  await click('[data-build="0"]')
  await tap(await pad(page, 2))
  await step(page, 1)
  const opening = await page.evaluate(() => game.size)
  await click('#start')
  await step(page, 12)
  await shot(page, mode + '-loot')
  assert.ok(await page.evaluate(() => game.hatched > game.size && game.size <= 7 && game.berries === 35))
  const points = await page.evaluate(() => game.drops.map((d) => fx.lootPoint(d)))
  assert.ok(points.length >= 2)
  if (mobile) {
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]] })
    for (const point of points.slice(1))
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
  } else {
    await page.mouse.move(points[0].x, points[0].y)
    await page.mouse.down()
    for (const q of points.slice(1)) await page.mouse.move(q.x, q.y)
    await page.mouse.up()
  }
  assert.ok(await page.locator('#orders').isHidden())
  const loot = await page.evaluate(() => ({
    collected: game.collected,
    drops: game.drops.length,
    charge: game.charge,
  }))
  assert.equal(loot.drops, 0)
  assert.ok(loot.collected >= 10)
  assert.equal(loot.collected, loot.charge)
  await step(page, 0.6)
  await tap(await pad(page, 0))
  assert.match(await page.locator('#orders').innerText(), /150% power/)
  assert.ok(await page.locator('#watch').isHidden())
  await shot(page, mode + '-upgrade')
  await click('#upgrade')
  assert.equal(await page.evaluate(() => game.squads[2].rank), 2)
  await click('#cancel')
  await step(page, 1)
  assert.ok(await page.locator('#watch').isVisible())
  assert.ok(
    await page.evaluate(() => {
      const lead = game.leader
      const front = parseFloat(document.getElementById('front').style.left)
      return lead && Math.abs(front - (lead.s * 100) / game.level.paths[lead.lane].length) < 1
    }),
  )
  await shot(page, mode + '-watch')
  await step(page, 14)
  assert.ok(await page.locator('#modal').isHidden())
  await step(page, 40)
  await page.waitForSelector('[data-unlock="2"]')
  assert.match(await page.locator('.forecast').innerText(), /Diggers/)
  await shot(page, mode + '-unlock')
  const stopped = await page.evaluate(() => game.seconds)
  await step(page, 5)
  assert.equal(await page.evaluate(() => game.seconds), stopped)
  const herd = await page.evaluate(() => ({ size: game.size, hatched: game.hatched }))
  assert.ok(herd.hatched > opening * 2 && herd.size <= 7)
  await click('[data-unlock="2"]')
  assert.equal(await page.locator('[data-egg="4"]').count(), 1)
  assert.equal(await page.locator('[data-build]').count(), 4)
  await page.reload()
  await page.waitForSelector('[data-build="1"]')
  assert.equal(await page.locator('[data-build]').count(), 3)
  assert.equal(await page.locator('[data-egg="2"]').count(), 1)
  await click('#lineup')
  await click('[data-pick="2"]')
  await click('[data-pick="0"]')
  await click('#resume')
  await page.waitForSelector('[data-build="2"]')
  await page.reload()
  await page.waitForSelector('[data-build="2"]')
  await page.close()
  console.log('Verified ' + mode + ' harvest, upgrade, hatch timing and permanent unlock')
}

async function campaign() {
  const page = await board(1280, 768, false, true)
  await page.click('#audio')
  await page.click('[data-build="1"]')
  const q = await pad(page, 2)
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
  assert.equal(await page.evaluate(() => view.eggs.count), 10)
  for (let i = 0; i < 25 && (await page.evaluate(() => game.eggs === 10)); i++) await step(page, 1)
  const fewer = await page.evaluate(() => view.eggs.count)
  assert.ok(fewer < 10 && fewer > 0)
  assert.equal(await page.locator('#lives').innerText(), fewer + '/10')
  await shot(page, 'stolen')
  await step(page, 70)
  assert.equal(await page.evaluate(() => view.eggs.count), 0)
  assert.equal(await page.evaluate(() => game.state), 'lost')
  await page.click('#retry')
  await step(page, 0.4)
  const results = []
  for (let level = 0; level < 3; level++) {
    assert.equal(await page.evaluate(() => game.map), level)
    assert.equal(await page.locator('[data-build]').count(), 3)
    await shot(page, 'map-' + level)
    const run = await page.evaluate(() => {
      const plan = '00 21 34 43 52 61 11 21 31 51 41 01 11 61 21 31 41 51 01 61 11'.split(' ')
      let peak = 0,
        raiders = 0
      const seen = new Set(),
        hazards = new Set(),
        picks = []
      let counter = '',
        attack = '',
        highFive = false
      for (let i = 0; i < 980 && !game.done; i++) {
        const offers = game.eggOptions
        if (offers.length) {
          if (game.wave === 5) counter = document.querySelector('.boss-tip').innerText
          const next = [2, 3, 5].find((type) => offers.includes(type)) ?? offers[0]
          document.querySelector('[data-unlock="' + next + '"]').click()
          picks.push([game.wave + 1, game.deck.length])
        }
        if (i % 9 === 0) for (const d of [...game.drops]) game.collect(d)
        if (i % 3 === 0) {
          const j = plan.findIndex(
            (a) => game.deck.includes(+a[1]) || game.squads.some((s) => s.site === +a[0]),
          )
          if (j >= 0) {
            const [site, type] = plan[j].split('').map(Number)
            const s = game.squads.find((s) => s.site === site)
            if (s ? game.upgrade(s) || s.rank === 3 : game.build(site, type)) plan.splice(j, 1)
          }
        }
        if (i === 3) document.getElementById('start').click()
        if (game.state === 'fight') {
          seen.add(game.wave)
          if (game.surprise?.visible && game.surprise.age >= 0) hazards.add(game.wave + 1)
          if (game.boss && !document.getElementById('boss').hidden && game.boss.skill < 1.5)
            attack = document.getElementById('status').textContent
          if (game.dinos.some((d) => d.cheer > 0 && d.friend !== undefined)) highFive = true
          if (game.charge >= 100 && game.enemies.length > 6) document.getElementById('stampede').click()
        }
        peak = Math.max(peak, game.size)
        raiders = Math.max(raiders, game.enemies.length)
        advance(1 / 3)
      }
      advance(0.8)
      return {
        map: game.level.name,
        waves: seen.size,
        eggs: game.eggs,
        picks,
        hazards: [...hazards],
        counter,
        attack,
        highFive,
        seconds: Math.round(game.seconds),
        score: game.score,
        stars: game.stars,
        peak,
        raiders,
        hatched: game.hatched,
        berries: game.collected,
        stampedes: game.stampedes,
      }
    })
    results.push(run)
    console.log(run)
    assert.equal(run.waves, 8)
    assert.ok(run.seconds >= 180 && run.seconds <= 300)
    assert.ok(
      run.peak >= 12 &&
        run.peak <= 18 &&
        run.hatched > 2 * run.peak &&
        run.stampedes > 0 &&
        run.berries > 400,
    )
    assert.ok(run.eggs > 0)
    assert.ok(run.raiders <= 8)
    assert.deepEqual(run.hazards, [3, 5, 7])
    assert.match(
      run.counter,
      [/King Chomp.*Seed pod/s, /Magma Max.*Ptera/s, /Captain Splash.*Ankylo/s][level],
    )
    assert.equal(run.attack, ['Big sneeze!', 'Lava slam!', 'Bubble blast!'][level])
    assert.ok(run.highFive)
    assert.deepEqual(run.picks, [
      [2, 4],
      [4, 5],
      [6, 6],
    ])
    assert.equal(await page.evaluate(() => view.eggs.count), run.eggs)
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
  assert.equal(await page.evaluate(() => game.level.waves[2].name), 'Island hoppers')
  await page.click('#lineup')
  await page.click('summary')
  assert.match(await page.locator('details .forecast').nth(2).innerText(), /Island hoppers/)
  await page.click('summary')
  await page.click('[data-pick="5"]')
  await page.click('[data-pick="4"]')
  assert.match(await page.locator('.dialog .warning').innerText(), /Flyers/)
  await page.click('[data-pick="4"]')
  await page.click('[data-pick="5"]')
  assert.equal(await page.locator('.dialog .warning').count(), 0)
  await page.click('[data-pick="7"]')
  await page.click('[data-pick="0"]')
  await page.click('#resume')
  assert.equal(await page.locator('[data-build="0"]').count(), 0)
  await page.reload()
  await page.waitForSelector('[data-build="7"]')
  assert.equal(await page.locator('[data-build]').count(), 3)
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
    await playHerd(true)
    await playHerd(false)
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
