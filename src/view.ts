import * as T from 'three'
import { Cast } from './cast'
import { group, bake, vec, release, ball, type Part } from './shapes'
import { pad, animate, toy, tower } from './toys'
import { raiders, dist, type Point } from './levels'
import { island } from './island'
import { RUN_TIME, type Battle, type Enemy, type Squad } from './battle'

export function lighting(scene: T.Scene, icons = false) {
  scene.add(new T.HemisphereLight(0xfffbfb, 0xd2d5ed, 1.76))
  const sun = new T.DirectionalLight(0xffedcd, 2.26)
  sun.position.set(-9, 17, 7)
  sun.castShadow = !icons
  Object.assign(sun.shadow.camera, { left: -18, right: 18, bottom: -16, top: 16, near: 0.1, far: 49 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.024
  sun.shadow.bias = -0.00022
  sun.shadow.radius = 2.4
  scene.add(sun)
  const rim = new T.DirectionalLight(0xfff6df, 1.08)
  rim.position.set(2, 4, -8)
  scene.add(rim)
}
const raiderModels: Record<Enemy['kind'], number> = {
  digger: 13,
  grub: 5,
  dash: 6,
  bull: 7,
  boss: 8,
  glider: 9,
  healer: 10,
}
const defenderModels = [0, 1, 2, 3, -1, -1, 11, 12]

export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-16, 16, 10, -10, 0.1, 135)
  updateWorld!: (t: number) => void
  world = group(this.scene)
  pads: Part[] = []
  nests = new Map<Squad, Part>()
  cast = new Cast(this.scene)
  petUntil = 0
  hat = 0
  private lightFrames = 0
  private lean = navigator.hardwareConcurrency <= 4
  sample(dt: number) {
    if (this.lean || dt <= 0) return
    this.lightFrames = Math.max(0, this.lightFrames + (dt > 0.033 ? 1 : -0.5))
    if (this.lightFrames > 25) {
      this.lean = true
      this.resize()
    }
  }
  baby = toy(4)
  lookouts = [toy(5), toy(5)]
  scale = 1
  w = 0
  h = 0
  portrait = false
  constructor(
    public game: Battle,
    canvas: HTMLCanvasElement,
  ) {
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    }))
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0x30c5d9)
    lighting(this.scene)
    this.reset(game)
  }
  reset(game: Battle) {
    this.petUntil = 0
    this.game = game
    this.baby.root.removeFromParent()
    this.lookouts.forEach((m) => m.root.removeFromParent())
    this.world.traverse((o) => {
      if (o instanceof T.Mesh && o.material.map) o.material.map.dispose()
    })
    release(this.world)
    this.world.clear()
    this.pads = []
    this.nests.clear()
    this.updateWorld = island(this.world, game.level)
    for (const o of game.level.sites) {
      const m = group(this.world, o.x, 0, o.z)
      pad(m)
      bake(m)
      this.pads.push(m)
    }
    const end = game.level.paths[0].pts.at(-1)!
    this.world.add(this.baby.root)
    this.baby.root.position.set(end.x + 1.29, 0.52, end.z - 0.091)
    this.baby.root.rotation.y = -0.489
    this.baby.root.scale.setScalar(1.07)
    this.lookouts.forEach((m, i) => {
      this.world.add(m.root)
      const o = game.level.paths[i].at(1.18)
      m.root.position.set(o.x, 0, o.z)
      m.root.rotation.y = i ? -0.41 : 0.78
      m.root.scale.setScalar(0.673)
    })
    this.resize()
  }
  resize() {
    const w = (this.w = innerWidth),
      h = (this.h = innerHeight)
    this.portrait = w / h < 0.88
    const r = this.renderer
    r.setPixelRatio(
      Math.min(
        devicePixelRatio,
        this.lean ? 1.15 : this.portrait ? 2 : 1.5,
        Math.sqrt((this.lean ? 1250000 : 3100000) / (w * h)),
      ),
    )
    r.shadowMap.autoUpdate = !this.lean
    r.shadowMap.needsUpdate = true
    r.setSize(w, h, false)
    const cam = this.camera,
      angle = this.portrait ? 1.57 : 0
    const elev = this.portrait ? 0.963 : 0.79
    const compact = this.portrait && w / h > 0.51
    const scale = (this.scale = this.portrait
      ? Math.min(w / 17.9, h / (compact ? 37 : 36.1))
      : Math.min(w / 27.2, h / (h < 551 ? 20.85 : 18.85)))
    const shift = (h * (compact ? 0.062 : this.portrait ? 0.045 : 0.029)) / scale
    const target = vec(Math.sin(angle) * shift, 0, Math.cos(angle) * shift)
    cam.position
      .copy(target)
      .addScaledVector(
        vec(Math.sin(angle) * Math.cos(elev), Math.sin(elev), Math.cos(angle) * Math.cos(elev)),
        53,
      )
    Object.assign(cam, {
      top: h / scale / 2,
      bottom: -h / scale / 2,
      left: -w / scale / 2,
      right: w / scale / 2,
    })
    cam.lookAt(target)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  project(o: Point, y = 0) {
    const v = vec(o.x, y, o.z).project(this.camera)
    return { x: ((v.x + 1) * this.w) / 2, y: ((1 - v.y) * this.h) / 2 }
  }
  point(x: number, y: number) {
    const v = vec((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0).unproject(this.camera)
    const dir = this.camera.getWorldDirection(vec())
    v.addScaledVector(dir, -v.y / dir.y)
    return { x: v.x, z: v.z }
  }
  draw(t: number) {
    const b = this.game
    this.updateWorld(t)
    this.lookouts.forEach((m, i) => {
      m.root.visible = b.state === 'ready'
      if (m.root.visible) animate(m, t, i + 2, 0, false)
    })
    animate(
      this.baby,
      t,
      1.186,
      0,
      false,
      b.launched,
      b.hit,
      b.state === 'won' || this.petUntil > t || b.run > 0,
    )
    const hop = Math.sin((Math.PI * b.launched) / 0.34)
    this.baby.root.rotation.y = (this.portrait ? 0.74 : -0.46) + Math.sin(t * 1.729) * 0.29 - hop * 0.8
    this.baby.root.position.y =
      0.52 + Math.max(0, 0.2 * Math.sin(t * 2.46)) ** 2 * 4.21 + b.hit * 0.35 + hop * 0.71
    this.pads.forEach((m, i) => (m.visible = !b.squads.some((s) => s.site === i)))
    for (const [s, m] of this.nests)
      if (!b.squads.includes(s) || s.rank !== m.userData.rank) {
        m.removeFromParent()
        release(m)
        this.nests.delete(s)
      }
    for (const s of b.squads) {
      if (s.site < 0) continue
      let m = this.nests.get(s)
      if (!m) {
        const o = b.level.sites[s.site]
        m = group(this.world, o.x, 0, o.z)
        tower(m, s.type, s.rank)
        if (s.type === 5)
          for (const path of b.level.paths) {
            for (let i = 0; i < path.length; i += 0.35) {
              const q = path.at(i)
              if (dist(q, o) > b.range(s)) continue
              ball(m, 0x452451, q.x - o.x, 0.01, q.z - o.z, 0.52, 0.048, 0.752, 8)
              ball(m, 0x79477c, q.x - o.x + 0.19, 0.062, q.z - o.z, 0.09, 0.022, 0.073, 7)
            }
          }
        bake(m)
        m.userData.rank = s.rank
        m.userData.born = t
        this.nests.set(s, m)
      }
      const k = Math.min(1, (t - m.userData.born) * 2.73)
      const sc = 1 - (1 - k) * Math.cos(k * 6.5)
      m.scale.set(sc, sc * (1 + Math.sin(t * 3 + s.site) * 0.027 - s.swing * 0.47), sc)
      if (s.type === 4) m.rotation.y = s.facing
    }
    const actors = [...b.enemies, ...b.dinos]
    this.cast.begin()
    for (const a of actors) {
      const enemy = 'kind' in a
      const type = enemy ? raiderModels[a.kind] : defenderModels[a.squad.type]
      const size = enemy
        ? raiders[a.kind].size * 0.853
        : a.squad.site < 0
          ? 0.929
          : type === 1
            ? 0.647
            : type === 3
              ? 0.608
              : 0.81
      const batch = this.cast.get(type, enemy ? 0 : this.hat)
      const m = batch.rig
      const down = a.down ? Math.max(0, enemy ? a.down / 0.62 : (a.down - 5.45) / 0.55) : 1
      let jump = 0
      if (enemy && a.jump) jump = Math.sin((Math.PI * a.jump) / 0.48) * 1.54
      else if (type === 9) jump = 1.11 + 0.127 * Math.sin(t * 5 + a.id)
      else if (!enemy && type === 3)
        jump = 1.28 + Math.sin(t * 4.74 + a.id) * 0.12 - (a.target?.kind === 'glider' ? 0 : a.swing * 2)
      else if (!enemy && type === 11 && a.target?.kind === 'glider')
        jump = Math.sin((a.swing / 0.43) * Math.PI) * 0.871
      m.root.visible = down > 0
      m.root.position.set(a.x, jump + Math.sin(down * Math.PI) * 1.43, a.z)
      const waiting = b.state === 'ready' && !enemy && a.squad.site < 0 && !a.moving
      m.root.rotation.order = 'YXZ'
      m.root.rotation.y =
        b.state === 'won' && !enemy
          ? (this.portrait ? 1.57 : 0) + Math.sin(t * 4 + a.id) * 0.5
          : waiting
            ? (this.portrait ? 0.93 : type === 1 ? 0.721 : -0.73) + Math.sin(t * 0.9 + a.id) * 0.174
            : a.facing
      m.root.rotation.z = (1 - down) * 6.5 + (a.stun ? Math.sin(t * 23) * 0.17 : 0)
      m.root.scale.setScalar(
        size * (b.state === 'won' ? 1.13 : 1) * Math.min(1, down * 1.68) * (enemy ? 1 : 1 - a.born * 1.89),
      )
      animate(
        m,
        t,
        a.id,
        a.walk,
        a.moving,
        a.swing,
        a.hit,
        !enemy && (b.state === 'won' || (b.state === 'break' && b.wait > 3.9)),
      )
      if (type === 2 && a.swing) m.body.rotation.y = Math.sin((a.swing / 0.43) * Math.PI) * 2.79
      else m.body.rotation.y = 0
      this.cast.submit(batch, Math.min(1, a.hit * 5.77), down > 0.59 ? size : 0)
    }
    if (b.run) {
      for (const [lane, path] of b.level.paths.entries()) {
        const front = (path.length * b.run) / RUN_TIME
        // A crowned leader and two little runners on each trail.
        for (let i = 0; i < 3; i++) {
          const s = front + (i ? 1.66 : 0)
          if (s >= path.length) continue
          const gap = path.length - s
          const offset =
            (i === 1 ? -0.54 : i === 2 ? 0.54 : 0) + (lane ? 1 : -1) * Math.max(0, 1 - gap / 10) * 0.84
          const o = path.at(s, offset),
            next = path.at(s - 0.4, offset)
          const batch = this.cast.get(i ? 1 : 0, 2)
          const m = batch.rig
          const size = (i ? 0.72 : 1.2) * Math.min(1, gap * 1.12, front)
          m.root.visible = true
          m.root.position.set(o.x, Math.abs(Math.sin(gap * 2.4 + i)) * 0.21, o.z)
          m.root.rotation.set(0, Math.atan2(next.x - o.x, next.z - o.z), Math.sin(t * 36 + i) * 0.08, 'YXZ')
          m.root.scale.setScalar(size)
          m.body.rotation.y = 0
          animate(m, t, 9 + i + lane, gap, true)
          this.cast.submit(batch, 0.22, size)
        }
      }
    }
    this.cast.end()
    if (this.lean && this.renderer.shadowMap.needsUpdate) {
      // Cache just the stationary landscape. Dynamic characters keep their
      // soft contact shadows, so an old silhouette never sticks to the path.
      this.scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.castShadow = false
      })
      for (const root of [
        this.baby.root,
        ...this.lookouts.map((m) => m.root),
        ...this.pads,
        ...this.nests.values(),
      ]) {
        root.traverse((o) => {
          if (o instanceof T.Mesh) o.castShadow = false
        })
      }
    }
    this.renderer.render(this.scene, this.camera)
  }
}
