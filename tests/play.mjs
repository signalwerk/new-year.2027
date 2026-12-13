import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    offline: true,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const act = async (n) =>
    p
      .locator('[data-act="' + n + '"]')
      .first()
      .tap()
  await p.goto(pathToFileURL(resolve('dist/index.html')).href)
  await act('play')
  await act('tower-1')
  await act('build-0')
  await p.touchscreen.tap(125, 630)
  const t = Date.now()
  let gate = 1
  while (Date.now() - t < 110000) {
    await p.waitForTimeout(1140)
    if (await p.locator('.results').count()) break
    if ((await p.locator('[data-act="power"]:enabled').count()) && Date.now() - t > 3700) await act('power')
    if (await p.locator('[data-act="tower-3"]:not(.poor,.built)').count()) {
      await act('tower-3')
      await act('build-1')
    }
    if (!(await p.locator('.results').count())) await p.touchscreen.tap(gate++ % 2 ? 264 : 125, 633)
    if (errors.length) throw new Error(errors.join(' '))
  }
  if (process.env.SCREENSHOTS) await p.screenshot({ path: '/tmp/rumbleresult.png' })
  console.log('First round in', Math.round((Date.now()-t)/1000), 'seconds', await p.locator('.results').innerText({ timeout: 3000 }))
  assert.ok(await p.getByText('Nest saved!').count())
  await act('home')
  const best = await p.locator('.best').innerText()
  await act('upgrades')
  await act('buy-0')
  await act('close')
  await act('dinos')
  await act('hat-1')
  await act('equip')
  await p.reload()
  assert.equal(await p.locator('.best').innerText(), best)
  const save = await p.evaluate(() => JSON.parse(localStorage.getItem('dino-rumble.save.v1')))
  assert.ok(save.best > 0)
  assert.equal(save.hats[0], 1)
  assert.equal(save.ranks[0], 1)
  if (process.env.SCREENSHOTS) await p.screenshot({ path: '/tmp/rumblecustom.png' })
  await act('map')
  assert.ok(await p.locator('[data-act="level-1"]').isEnabled())
  await act('level-1')
  await p.touchscreen.tap(195, 500)
  await act('pause')
  await act('resume')
  await p.locator('.results').waitFor({ timeout: 48000 })
  assert.ok(await p.getByText('Try again!').count())
  await act('retry')
  assert.ok(await p.getByText('2. Mango Bend').count())
  assert.deepEqual(errors, [])
  console.log('Mobile win, save, purchase, defeat and retry passed.')
} finally {
  await browser.close()
}
