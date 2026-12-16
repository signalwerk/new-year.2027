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
  await act('challenge')
  assert.ok(await p.getByText('Trigger 5 bursts', { exact: true }).count())
  await act('close')
  await act('scout-0')
  await p.locator('.panel [data-act="scout-1"]').tap()
  assert.ok(await p.getByText('Sprinters', { exact: true }).count())
  await act('close')
  await act('tower-2')
  await act('build-0')
  await act('tower-2')
  await act('sell')
  assert.equal(await p.locator('#berries').innerText(), '12')
  await act('tower-2')
  await act('build-0')
  await act('tower-5')
  await act('build-0')
  await act('boost-0')
  await act('speed')
  await act('speed')
  await act('start')
  await p.waitForTimeout(1550)
  await act('plan')
  assert.match(await p.locator('#wave').innerText(),/Planning/)
  const frozen=await p.locator('#progress').getAttribute('style')
  await act('scout-1')
  assert.equal(await p.locator('.panel h1').innerText(),'Still to face')
  await act('close')
  await act('tower-8')
  await act('build-0')
  await act('boost-1')
  await act('rotate')
  await p.waitForTimeout(400)
  assert.equal(await p.locator('#progress').getAttribute('style'),frozen)
  if(process.env.SCREENSHOTS)await p.screenshot({path:'/tmp/rumble-touch-plan.png'})
  await act('plan')
  const t = Date.now()
  let bonuses=0
  for(let wave=0;wave<3;wave++){
    // No swipes, lane taps or power input during the wave.
    await p.locator('.prizes,.results').waitFor({timeout:60000})
    if(await p.locator('.results').count())break
    await p.locator('.perk').first().tap()
    bonuses++
    await act('rotate')
    await act('start')
  }
  if (process.env.SCREENSHOTS) await p.screenshot({ path: '/tmp/rumbleresult.png' })
  console.log(
    'First round in',
    Math.round((Date.now() - t) / 1000),
    'seconds',
    await p.locator('.results').innerText({ timeout: 3000 }),
  )
  assert.ok(await p.getByText('Nest saved!').count())
  assert.equal(bonuses, 2)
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
  assert.equal(save.medals[0], 1)
  if (process.env.SCREENSHOTS) await p.screenshot({ path: '/tmp/rumblecustom.png' })
  await act('map')
  assert.ok(await p.locator('[data-act="level-1"]').isEnabled())
  // An unplanted board still loses in the last world.
  await p.evaluate(data=>localStorage.setItem('dino-rumble.save.v1',JSON.stringify({...data,stage:11,stars:Array(12).fill(1),difficulty:2})),save)
  await p.reload()
  await act('play')
  await act('speed')
  await act('speed')
  await act('start')
  await act('pause')
  await act('resume')
  for (let i = 0; i < 4; i++) {
    await p.locator('.prizes,.results').waitFor({ timeout: 40000 })
    if (await p.locator('.results').count()) break
    await p.locator('.perk').last().tap()
    await act('start')
  }
  assert.ok(await p.getByText('Try again!').count())
  await act('retry')
  assert.ok(await p.getByText('12. Crown Summit').count())
  assert.deepEqual(errors, [])
  console.log('Mobile win, save, purchase, defeat and retry passed.')
} finally {
  await browser.close()
}
