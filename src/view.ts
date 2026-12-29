import * as T from 'three'
import { Cast } from './cast'
import { group, bake, vec, release, ball, type Part } from './shapes'
import { pad, animate, toy, tower, speckled, type Toy } from './toys'
import { bosses, isBoss, raiders, dist, mix, type Point } from './levels'
import { hazardProp } from './landmarks'
import { tau } from './shapes'
import { island } from './island'
import {
  TUMBLE,
  BOSS_WARNING,
  BUBBLE,
  LEAP,
  CHEER,
  type Dino,
  DASH,
  WINDUP,
  EGGS,
  RUN_TIME,
  type Battle,
  type Enemy,
  type Squad,
  type Actor,
} from './battle'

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
  magma: 14,
  splash: 15,
  glider: 9,
  healer: 10,
}
const defenderModels = [0, 1, 2, 3, -1, -1, 11, 12]

// Two rows stay countable at both camera angles. Only live eggs are
// submitted. The shared mesh keeps the nursery to a single draw call.
function nursery() {
  const template = group()
  speckled(template, 0, 0, 0, 0.317, 0x00bf9d)
  const egg = bake(template)
  const eggs = new T.InstancedMesh(egg.geometry, egg.material, EGGS)
  eggs.castShadow = eggs.receiveShadow = true
  const pose = new T.Object3D()
  for (let i = 0; i < EGGS; i++) {
    const row = Math.floor(i / 5),
      col = (i % 5) - 2
    pose.position.set(
      col * (row ? 0.596 : 0.671),
      row ? 0.768 : 0.991,
      (row ? 1.142 : 0.539) - (row ? 0.104 : 0.132) * col * col,
    )
    pose.rotation.set(0.17, i * 2.409, -0.081 * col)
    pose.updateMatrix()
    eggs.setMatrixAt(i, pose.matrix)
  }
  return eggs
}

export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-16, 16, 10, -10, 0.1, 135)
  private updateHazard!: ReturnType<typeof hazardProp>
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
  eggs = nursery()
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
    this.eggs.removeFromParent()
    this.lookouts.forEach((m) => m.root.removeFromParent())
    this.world.traverse((o) => {
      if (o instanceof T.Mesh && o.material.map) o.material.map.dispose()
    })
    release(this.world)
    this.world.clear()
    this.pads = []
    this.nests.clear()
    this.updateWorld = island(this.world, game.level)
    this.updateHazard = hazardProp(this.world, game.level.biome)
    for (const o of game.level.sites) {
      const m = group(this.world, o.x, 0, o.z)
      pad(m)
      bake(m)
      this.pads.push(m)
    }
    this.world.add(this.eggs)
    this.eggs.position.set(game.level.home.x, 0, game.level.home.z)
    this.eggs.count = game.eggs
    this.world.add(this.baby.root)

    this.baby.root.rotation.y = -0.489
    this.baby.root.scale.setScalar(1.07)
    this.lookouts.forEach((m, i) => {
      this.world.add(m.root)
      const o = game.level.paths[i].at(1.18)
      m.root.position.set(o.x, 0, o.z)
      const out = game.level.paths[i].at(2.14)
      m.root.rotation.y = game.map ? Math.atan2(out.x - o.x, out.z - o.z) : i ? -0.41 : 0.78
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
    this.eggs.rotation.y = angle
    const home = this.game.level.home
    this.baby.root.position.set(home.x - 0.72 * Math.sin(angle), 0.52, home.z - 0.72 * Math.cos(angle))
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
  // Interpolate resolved poses between simulation ticks, especially when
  // fast Raptors jostle in a pack on a high refresh rate display.
  private blend = 1
  private frameTime = 0
  // The model, the pointer target and the danger ring follow the same hop.
  raiderLift(e: Enemy) {
    if (e.leap && e.skill < LEAP) return Math.sin((Math.PI * e.skill) / LEAP) * 2.22
    if (e.jump) return Math.sin((Math.PI * e.jump) / 0.48) * 1.54
    return e.flying ? 1.11 + 0.127 * Math.sin(this.frameTime * 5 + e.id) : 0
  }
  dinoLift(d: Dino) {
    const t = this.frameTime
    let y = d.flying
      ? 1.28 + Math.sin(t * 4.74 + d.id) * 0.12 - (d.target?.kind === 'glider' ? 0 : d.swing * 2)
      : d.squad.type === 6 && d.target?.kind === 'glider'
        ? Math.sin((d.swing / 0.43) * Math.PI) * 0.871
        : 0
    if (d.born) y += Math.sin((Math.PI * d.born) / 0.4) * 1.18
    if (d.toss) y += Math.sin((Math.PI * d.toss.left) / TUMBLE) * 1.12
    const bubble = d.bubble && this.floating.get(d)
    if (bubble) y = mix(y, bubble.lift, bubble.weight)
    if (d.wet) y += 0.18 + Math.sin(t * 7 + d.id) * 0.071
    if (d.cheer && !d.stun && !d.down) {
      const f = 1 - d.cheer / CHEER
      y += Math.abs(Math.sin(tau * f)) * (f < 0.5 ? 0.57 : 0.29)
    }
    return y
  }
  private reactions(m: Toy, a: Dino | Enemy, t: number) {
    if ('kind' in a) {
      if (a.jump && !a.down && a.kind !== 'digger') {
        m.root.rotation.z += Math.sin((Math.PI * a.jump) / 0.48) * 0.76
        m.eyes.scale.y = 1.28
      }
      if (!isBoss(a.kind)) return
      if (a.skill <= BOSS_WARNING) {
        const f = 1 - a.skill / BOSS_WARNING
        if (a.kind === 'magma') {
          const crouch = Math.min(1, f * 2.1) * Math.min(1, a.skill / LEAP)
          m.body.scale.y *= 1 - crouch * 0.33
          m.head.rotation.x += crouch * 0.41
          if (a.leap && a.skill < LEAP) {
            // Rotate around Max's belly so his horns clear the ground.
            const spin = tau * (1 - a.skill / LEAP)
            const pivot = 0.91 * m.root.scale.y
            m.root.position.y += pivot
            m.root.rotation.x = spin
            m.root.translateY(-pivot)
          }
        } else if (a.kind === 'boss') {
          m.head.rotation.x -= f * 0.73
          m.head.rotation.y += f * Math.sin(t * 30) * 0.21
          m.body.scale.y += f * 0.15
          m.eyes.scale.y = 1 - f * 0.91
        } else {
          m.head.scale.setScalar(1 + 0.23 * f)
          m.head.rotation.z = Math.sin(t * 9) * 0.14
        }
      } else {
        const f = Math.max(0, 1 - (bosses[a.kind].period - a.skill) / 0.6)
        m.body.scale.y *= 1 - f * 0.24
        m.head.rotation.x += f * 0.52
      }
      return
    }
    if (a.down || a.stun) {
      m.head.rotation.z = Math.sin(t * 19) * 0.27
      m.eyes.scale.y = a.down ? 0.08 : 1.31
      if (a.toss) m.root.rotation.z += Math.sin((a.toss.left * Math.PI) / TUMBLE) * 1.19 * (a.id % 2 ? 1 : -1)
      if (a.bubble) {
        m.root.rotation.z += Math.sin(a.bubble * 6) * 0.51
        m.leg.forEach((leg, i) => (leg.rotation.x = (i ? 1 : -1) * Math.sin(t * 25) * 0.9))
      }
    } else if (this.game.state === 'won') {
      // Each species dances in place, keeping the final layout intact.
      const beat = t * 7 + a.squad.site * 0.6 + a.slot * 0.26
      if (a.squad.type === 1) m.root.rotation.y += tau * Math.min(1, (((beat % tau) + tau) % tau) / 3.5)
      else if (a.flying) m.root.rotation.z += 0.66 * Math.sin(beat)
      else if (a.squad.type === 2) m.body.rotation.y += 1.17 * Math.sin(beat)
      else m.head.rotation.z = 0.32 * Math.sin(beat)
      m.tail.rotation.y += Math.sin(beat * 2) * 0.85
    } else if (a.cheer) {
      const f = 1 - a.cheer / CHEER
      const weight = Math.min(1, f * 5, (1 - f) * 4)
      if (a.friend !== undefined) {
        const diff = a.friend - m.root.rotation.y
        m.root.rotation.y += weight * Math.atan2(Math.sin(diff), Math.cos(diff))
        m.body.position.z += 0.15 * weight
      }
      m.head.rotation.x -= 0.38 * weight
      m.head.rotation.z = 0.23 * Math.sin(tau * f)
      m.eyes.scale.y = f > 0.18 && f < 0.46 ? 0.12 : 1
      m.tail.rotation.y += 0.81 * Math.sin(f * tau * 2)
    }
  }
  // The Captain can catch three dinos at the same spot on different
  // planes. Fan them out in screen order and drift back before they pop.
  private readonly floating = new Map<Actor, Point & { weight: number; lift: number }>()
  private bubbleCenter?: Point
  private bubbleAbove = false
  private spreadBubbles() {
    this.floating.clear()
    if (!this.game.dinos.some((d) => d.bubble)) {
      this.bubbleCenter = undefined
      return
    }
    const axis = this.portrait ? 'z' : 'x'
    const depth = this.portrait ? 'x' : 'z'
    const group = this.game.dinos.filter((d) => d.bubble).sort((a, b) => a[axis] - b[axis])
    // Keep the arc steady if the Captain is defeated during the attack.
    const center = this.game.boss ?? this.bubbleCenter ?? group[0]
    if (!this.bubbleCenter)
      this.bubbleAbove = this.project(center).y > this.scale * 5.3 + (this.portrait ? this.h * 0.16 : 0)
    this.bubbleCenter = center
    const limit = this.w / (2 * this.scale) - 3.47
    const base = Math.max(-limit, Math.min(center[axis], limit))
    for (const [i, d] of group.entries()) {
      const t = Math.min(1, d.bubble * 3, (BUBBLE - d.bubble) * 3)
      const weight = t * t * (3 - 2 * t)
      const side = group.length === 1 ? (d[axis] < base ? -1 : 1) : Math.sign(i - (group.length - 1) / 2)
      const lift = (side ? 2.15 : this.bubbleAbove ? 3.74 : 1.65) + Math.sin(d.bubble * 7 + d.id) * 0.14
      const q = { x: d.x, z: d.z, lift, weight }
      q[axis] = mix(d[axis], base + side * 2.35, weight)
      q[depth] = mix(d[depth], center[depth] + (side ? -0.16 : this.bubbleAbove ? -1.86 : 4.1), weight)
      this.floating.set(d, q)
    }
  }
  actorPoint(a: Actor) {
    return this.floating.get(a) ?? { x: mix(a.prevX, a.x, this.blend), z: mix(a.prevZ, a.z, this.blend) }
  }
  draw(t: number, blend = 1) {
    this.frameTime = t
    this.blend = blend
    const b = this.game
    this.spreadBubbles()
    this.updateWorld(t)
    this.updateHazard(b.done ? undefined : b.surprise)
    this.eggs.count = b.eggs
    this.lookouts.forEach((m, i) => {
      m.root.visible = b.state === 'ready'
      if (m.root.visible) animate(m, t, i + 2, 0, false)
    })
    animate(this.baby, t, 1.186, 0, false, 0, b.hit, b.state === 'won' || this.petUntil > t || b.run > 0)
    this.baby.root.rotation.y = (this.portrait ? 0.74 : -0.46) + Math.sin(t * 1.729) * 0.29
    this.baby.root.position.y = 0.52 + Math.max(0, 0.2 * Math.sin(t * 2.46)) ** 2 * 4.21 + b.hit * 0.35
    const lead = b.leader
    if (lead && lead.left < 5.6 && !b.done) {
      const urgency = 1 - lead.left / 5.6
      this.baby.head.rotation.z = 0.22 * Math.sin(t * 13) * urgency
      this.baby.eyes.scale.y = 1 + 0.46 * urgency
      this.baby.body.position.y -= urgency * 0.35
      this.baby.tail.rotation.y += Math.sin(t * 21) * 0.55
    }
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
        m.userData.heads = tower(m, s.type, s.rank)
        if (s.type === 5) {
          const puddles = group(m)
          for (const path of b.level.paths) {
            for (let i = 0; i < path.length; i += 0.35) {
              const q = path.at(i)
              if (dist(q, o) > b.range(s)) continue
              ball(puddles, 0x452451, q.x - o.x, 0.01, q.z - o.z, 0.52, 0.048, 0.752, 8)
              ball(puddles, 0x79477c, q.x - o.x + 0.19, 0.062, q.z - o.z, 0.09, 0.022, 0.073, 7)
            }
          }
          bake(puddles)
        }
        m.userData.rank = s.rank
        m.userData.born = t
        this.nests.set(s, m)
      }
      const k = Math.min(1, (t - m.userData.born) * 2.73)
      const sc = 1 - (1 - k) * Math.cos(k * 6.5)
      m.scale.set(sc, sc * (1 + Math.sin(t * 3 + s.site) * 0.027 - s.swing * 0.47), sc)
      m.rotation.y = this.portrait && s.type !== 5 ? Math.PI / 2 : 0
      for (const head of m.userData.heads as Part[]) {
        head.rotation.y = s.facing - m.rotation.y + head.position.x * 0.34
        head.rotation.x = -0.09 - 0.56 * s.swing
      }
    }
    const actors = [...b.enemies, ...b.dinos]
    this.cast.begin()
    for (const a of actors) {
      const enemy = 'kind' in a
      const type = enemy ? raiderModels[a.kind] : defenderModels[a.squad.type]
      const size = enemy
        ? raiders[a.kind].size * 0.73
        : a.squad.site < 0
          ? 0.766
          : type === 1
            ? 0.412
            : type === 3
              ? 0.427
              : 0.525
      const batch = this.cast.get(type, enemy ? 0 : this.hat)
      const m = batch.rig
      const down = a.down
        ? Math.max(0, enemy ? a.down / 0.62 : a.squad.site < 0 ? (a.down - 5.45) / 0.55 : a.down / 0.54)
        : 1
      const jump = enemy ? this.raiderLift(a) : this.dinoLift(a)
      m.root.rotation.x = 0
      m.root.visible = down > 0
      const pos = this.actorPoint(a)
      m.root.position.set(pos.x, jump + Math.sin(down * Math.PI) * 1.43, pos.z)
      const waiting = b.state === 'ready' && !enemy && a.squad.site < 0 && !a.moving
      m.root.rotation.order = 'YXZ'
      m.root.rotation.y =
        b.state === 'won' && !enemy
          ? (this.portrait ? 1.57 : 0) + Math.sin(t * 4 + a.id) * 0.5
          : waiting
            ? (this.portrait ? 0.93 : type === 1 ? 0.721 : -0.73) + Math.sin(t * 0.9 + a.id) * 0.174
            : mix(a.prevFacing, a.facing, blend)
      m.root.rotation.z = (1 - down) * 6.5 + (a.stun ? Math.sin(t * 23) * 0.17 : 0)
      m.root.scale.setScalar(
        size * (b.state === 'won' ? 1.06 : 1) * Math.min(1, down * 1.68) * (enemy ? 1 : 1 - a.born * 1.89),
      )
      animate(
        m,
        t,
        a.id,
        mix(a.prevWalk, a.walk, blend),
        a.moving,
        a.swing,
        a.hit,
        !enemy && (b.state === 'won' || (b.state === 'break' && b.wait > 3.9)),
      )
      if (enemy && a.charge > 0) {
        const crouch = a.charge > DASH ? 1 - (a.charge - DASH) / WINDUP : 0.56
        m.body.rotation.x += 0.22 * crouch
        m.head.rotation.x += 0.38 * crouch
        m.body.scale.y *= 1 - 0.19 * crouch
        if (a.charge > DASH) m.body.position.z -= (0.32 + Math.sin(t * 36) * 0.07) * crouch
      }
      if (type === 2 && a.swing) m.body.rotation.y = Math.sin((a.swing / 0.43) * Math.PI) * 2.79
      else m.body.rotation.y = 0
      this.reactions(m, a, t)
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
          const size = (i ? 0.57 : 1) * Math.min(1, gap * 1.12, front)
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
