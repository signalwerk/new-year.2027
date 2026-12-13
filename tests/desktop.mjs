import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { freshSave } from '../src/progress.ts'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 650 }, offline: true })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const act = async (n) =>
    p
      .locator('[data-act="' + n + '"]')
      .first()
      .click()
  const shot = async (n) => {
    if (!process.env.SCREENSHOTS) return
    await p.waitForTimeout(440)
    await p.screenshot({ path: '/tmp/rumble' + n + '.png' })
  }
  const url = pathToFileURL(resolve('dist/index.html')).href
  await p.goto(url)
  await p.waitForSelector('.play-btn')
  await p.mouse.click(745, 360)
  await p.waitForTimeout(120)
  await shot('love')
  await act('settings')
  await act('music')
  await act('difficulty-0')
  await act('guide')
  await shot('guide')
  await p.keyboard.press('Escape')
  await act('close')
  await act('play')
  await shot('ready2')
  await p.keyboard.down('KeyA')
  await p.waitForTimeout(540)
  await p.keyboard.up('KeyA')
  await p.keyboard.press('Space')
  await p.keyboard.press('Escape')
  await act('home')
  const s = {
    ...freshSave(),
    coins: 555,
    stars: Array(12).fill(3),
    stage: 6,
    selected: 2,
    hats: [0, 1, 2, 0],
    accessories: [0, 1, 2],
  }
  await p.evaluate((data) => localStorage.setItem('dino-rumble.save.v1', JSON.stringify(data)), s)
  await p.reload()
  await p.waitForSelector('.play-btn')
  await shot('plum')
  await act('play')
  await p.mouse.click(460, 430)
  await p.waitForTimeout(1700)
  await act('power')
  await shot('volcano')
  await act('pause')
  await act('home')
  await act('dinos')
  await act('next')
  await act('hat-3')
  await act('skin-4')
  await shot('fizz')
  await act('equip')
  await act('map')
  await act('level-11')
  await p.mouse.click(614, 434)
  await p.waitForTimeout(1700)
  await act('power')
  await p.waitForTimeout(870)
  await shot('prism')
  await p.setViewportSize({ width: 740, height: 360 })
  await act('pause')
  await act('retry')
  await shot('landscape')
  await act('pause')
  await act('home')
  await p.setViewportSize({ width: 375, height: 667 })
  await shot('pfizz')
  await act('dinos')
  await shot('tinyshop')
  assert.deepEqual(errors, [])
  console.log('Offline desktop controls, settings, cosmetics and late arenas passed.')
} finally {
  await browser.close()
}
