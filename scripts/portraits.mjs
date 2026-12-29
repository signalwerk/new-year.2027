// The shop uses the actual rigged heads, photographed in their own light.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { writeFile } from 'node:fs/promises'
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/?verify')
  const photos = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { toy, tower } = await import('/src/toys.ts')
    const { group } = await import('/src/shapes.ts')
    const { lighting } = await import('/src/view.ts')
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(330, 260)
    const scene = new T.Scene()
    lighting(scene, true)
    const images = []
    for (let i = 0; i < 19; i++) {
      let rig
      if (i < 4 || (i > 5 && i !== 11)) {
        const m = toy([0, 1, 2, 3, 0, 0, 11, 12, 4, 5, 8, 0, 6, 7, 9, 10, 13, 14, 15][i])
        rig = m.root
        rig.rotation.y = [
          0.68, 0.75, 0.62, 0.8, 0, 0, 0.79, 0.75, 0.64, -0.67, -0.69, 0, -0.75, -0.68, -0.74, -0.72, -0.72,
          -0.58, -0.57,
        ][i]
        m.head.rotation.x = [
          -0.22, -0.13, -0.188, -0.1, 0, 0, -0.13, -0.13, -0.17, -0.14, -0.12, 0, -0.13, -0.15, -0.11, -0.12,
          -0.14, -0.16, -0.145,
        ][i]
        m.head.rotation.z = i % 2 ? 0.128 : -0.094
        m.leg.forEach((l) => (l.visible = false))
        m.tail.visible = false
        if (i === 3)
          m.wings.forEach((w, j) => {
            w.rotation.z = (j ? 1 : -1) * 0.67
            w.scale.setScalar(0.83)
          })
      } else {
        rig = group()
        tower(rig, i === 11 ? 8 : i)
        rig.rotation.y = 0.59
      }
      scene.add(rig)
      const w = [
          1.19, 1.07, 1.134, 1.245, 1.62, 1.465, 1.311, 1.175, 1.12, 1.07, 1.47, 1.34, 1.07, 1.21, 1.22, 1.18,
          1.15, 1.42, 1.46,
        ][i],
        h = (w * 260) / 330
      const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 50)
      const y = [
        1.283, 1.385, 1.217, 1.32, 1.103, 0.515, 1.264, 1.39, 1.36, 1.36, 1.42, 0.92, 1.39, 1.24, 1.35, 1.43,
        1.38, 1.27, 1.53,
      ][i]
      const look = new T.Vector3(
        [
          0.29, 0.31, 0.313, 0.24, 0, 0, 0.32, 0.23, 0.25, -0.25, -0.25, 0, -0.25, -0.28, -0.27, -0.24, -0.25,
          -0.26, -0.19,
        ][i],
        y,
        0,
      )
      cam.position.copy(look).add(new T.Vector3(0, i === 5 ? 8 : 3.6, 10))
      cam.lookAt(look)
      renderer.render(scene, cam)
      images.push(renderer.domElement.toDataURL().split(',')[1])
      rig.removeFromParent()
    }
    return images
  })
  await Promise.all(
    photos.map((base64, i) => writeFile('src/portraits/' + i + '.png', Buffer.from(base64, 'base64'))),
  )
} finally {
  await browser.close()
  await server.close()
}
