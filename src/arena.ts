import * as T from 'three'
import { Battle, gateZ, type Unit, type Effect } from './battle.ts'
import { makeDino, hatchling, type Dino } from './dino'
import { group, mesh, shadow, tube, rock, bake, clearGroup } from './shapes'
import { light } from './island'
import { icon } from './icons'
import { lanes, laneOf, gates, laneNames, threats, boostNames } from './tactics'
import { terrain, towerProp } from './terrain'
import type { Save } from './progress'

const paint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
const point = new T.Object3D()
const tint = new T.Color()
const pitch = 0.991
const sin = Math.sin(pitch),
  cos = Math.cos(pitch)
type Batch = T.InstancedMesh
type Pop = Effect & { age: number; el?: HTMLElement }
export class Arena {
  scene = new T.Scene()
  camera = new T.OrthographicCamera()
  hero: Dino
  b: Battle
  field = new T.WebGLRenderTarget(1, 1, { samples: 2, colorSpace: T.SRGBColorSpace })
  props = group(this.scene)
  units: Batch[] = []
  feet: Batch
  gates: T.Group[] = []
  towers: T.Group[] = []
  fx: Pop[] = []
  ball: Batch
  gateEls: HTMLElement[] = []
  towerEls: HTMLElement[] = []
  signs: HTMLButtonElement[] = []
  revision = -1
  pickupEl: HTMLElement
  bossEl: HTMLElement
  fxEl: HTMLElement
  l = 1
  width = 0
  height = 0
  px = 0
  shake = 0
  animationTime = 0
  constructor(b: Battle, save: Save, root: HTMLElement, renderer: T.WebGLRenderer) {
    this.b = b
    this.gateEls = Array.from(root.querySelectorAll('.mult'))
    this.towerEls = Array.from(root.querySelectorAll('.pad'))
    this.signs = Array.from(root.querySelectorAll('.intel'))
    this.bossEl = root.querySelector('.boss')!
    this.pickupEl = root.querySelector('.pickup')!
    this.fxEl = root.querySelector('.fx')!
    this.scene.background = this.field.texture
    light(this.scene)
    this.camera.position.set(0, sin * 35, cos * 35)
    this.camera.lookAt(0, 0, 0)
    this.hero = makeDino(this.scene, b.hero, save.skins[b.hero], save.hats[b.hero], true)
    this.hero.root.rotation.y = Math.PI
    this.hero.root.scale.setScalar(0.563)
    const batch = (geo: T.BufferGeometry, material: T.Material, n: number) => {
      const m = new T.InstancedMesh(geo, material, n)
      m.frustumCulled = false
      m.count = 0
      this.scene.add(m)
      return m
    }
    this.units.push(batch(hatchling(b.hero, save.skins[b.hero], save.hats[b.hero]), paint, 148))
    for (let i = 0; i < 5; i++) this.units.push(batch(hatchling(i, 0, 0, true), paint, 144))
    this.units.push(batch(hatchling(2, 0, 2, true), paint, 8))
    const disc = shadow(this.scene, 0, 0, 1, 1)
    this.feet = batch(disc.geometry, disc.material, 352)
    this.scene.remove(disc)
    this.ball = batch(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 560)
    const transparent = new T.MeshBasicMaterial({
      color: '#2ceaff',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: T.DoubleSide,
    })
    for (let i = 0; i < 3; i++) {
      const gate = group(this.scene)
      const posts = group(gate)
      for (const s of [-1, 1]) {
        tube(posts, '#1689ac', s * 1.39, 0.626, 0, 0.088, 0.133, 1.31, 6)
        tube(posts, '#145982', s * 1.39, 0.146, 0, 0.203, 0.218, 0.26, 6)
        rock(posts, '#fff187', s * 1.39, 1.36, 0, 0.369, 0.481, 0.369)
      }
      bake(posts)
      mesh(gate, new T.PlaneGeometry(2.789, 1.31), transparent, 0, 0.66, 0)
      this.gates.push(gate)
    }
    this.resize(renderer)
    b.effect = (e) => this.event(e)
  }
  resize(renderer: T.WebGLRenderer) {
    this.width = innerWidth
    this.height = innerHeight
    const a = this.width / this.height
    const w = Math.max(13.81, 19.72 * a)
    const h = w / a
    this.px = this.width / w
    this.l = h / 19.72
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    this.camera.updateProjectionMatrix()
    // The camera is fixed over the track. Draw the islands once per viewport,
    // leaving only the herd, towers and effects to animate on each frame.
    const background = new T.Scene()
    background.background = new T.Color(0x5feaef)
    light(background)
    terrain(background, this.b, this.l)
    const scale = Math.min(renderer.getPixelRatio(), 1680 / Math.max(this.width, this.height))
    this.field.setSize(Math.round(this.width * scale), Math.round(this.height * scale))
    this.camera.position.x = 0
    renderer.setRenderTarget(this.field)
    renderer.render(background, this.camera)
    renderer.setRenderTarget(null)
    clearGroup(background)
    this.rebuild()
  }
  rebuild() {
    this.revision = this.b.revision
    clearGroup(this.props)
    this.towers = this.b.towers.map((p, i) => {
      const pad = this.towerEls[i]
      this.locate(pad, p.x, p.z, p.rank ? 0.92 : 0.26)
      const tower = p.rank ? towerProp(this.props, p.kind, p.rank) : group(this.props)
      tower.position.set(p.x, 0.27, p.z * this.l)
      tower.scale.setScalar(p.kind === 2 ? 0.91 : 0.79)
      return tower
    })
  }
  locate(el: HTMLElement, x: number, z: number, y = 0) {
    el.style.left = this.width * 0.5 + x * this.px + 'px'
    el.style.top = this.height * 0.5 + (z * this.l * sin - y * cos) * this.px + 'px'
  }
  event(e: Effect) {
    if (e.type === 'bite') {
      const site = this.b.towers.findIndex((t) => t.x === e.x && t.z === e.z)
      this.towerEls[site]?.animate(
        [{ transform: 'rotate(-7deg) scale(1.13)' }, { transform: 'rotate(0deg)' }],
        { duration: 190 },
      )
    }
    if (e.type === 'gate') {
      const el = this.gateEls[laneOf(e.x)]
      el.getAnimations().forEach((a) => a.cancel())
      el.animate(
        [
          { scale: '1.12', filter: 'brightness(1.29)' },
          { scale: '1', filter: 'brightness(1)' },
        ],
        { duration: 212 },
      )
      return
    }
    if (e.type === 'rotate') {
      this.gateEls.forEach((el, i) =>
        el.animate(
          [
            { transform: 'translateX(' + (i ? '-90%' : '185%') + ') scale(.74)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 230, easing: 'ease-out' },
        ),
      )
      return
    }
    if (e.type === 'spawn' || (e.type === 'build' && !this.b.waveTime)) return
    if (e.type === 'power' || e.type === 'stampede') {
      this.hero.cheer(this.animationTime)
      this.shake = 0.19
    }
    if (e.type === 'heart') this.shake = 0.24
    let el: HTMLElement | undefined
    if (e.label) {
      el = document.createElement('span')
      this.fxEl.append(el)
      el.textContent = e.label
      el.className = 'bounce ' + e.type
      this.locate(
        el,
        e.x,
        e.type === 'bonus' && this.b.pickups === 1 ? e.z + 1.32 : Math.max(e.z, -4.8),
        1.31,
      )
    }
    this.fx.push({ ...e, age: 0, el })
  }
  add(
    batch: Batch,
    x: number,
    y: number,
    z: number,
    size: number,
    ry: number,
    rz: number,
    rx: number,
    color: string,
  ) {
    if (batch.count >= batch.instanceMatrix.count) return
    point.position.set(x, y, z)
    point.rotation.set(rx, ry, rz, 'YXZ')
    point.scale.setScalar(size)
    point.updateMatrix()
    batch.setMatrixAt(batch.count, point.matrix)
    if (batch !== this.feet) batch.setColorAt(batch.count, tint.set(color))
    batch.count++
  }
  drawUnit(u: Unit) {
    const t = this.b.time
    const slow = u.slow > 0 || (u.enemy && this.b.slowTime)
    const pace = Math.sin((slow ? t * 4 : t * 14) + u.id * 27)
    const y =
      0.067 * Math.abs(pace) +
      u.hit * 1.131 +
      0.022 +
      (u.leap > 0 ? Math.sin((u.leap / 0.6) * Math.PI) * 1.72 : 0)
    if (u.gift >= 2) {
      this.add(
        this.ball,
        u.x,
        0.47,
        u.z * this.l + 0.375,
        0.145,
        0,
        0,
        0,
        ['', '', '#ff8027', '#43ecff', '#ffd333'][u.gift],
      )
    }
    if (slow) {
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094 + t
        this.add(
          this.ball,
          u.x + 0.545 * u.size * Math.sin(a),
          (0.966 + Math.sin(4 * t + j) * 0.77) * u.size,
          u.z * this.l + 0.57 * u.size * Math.cos(a),
          0.127,
          0,
          0,
          0,
          j === 0 ? '#ffffff' : '#55e7ff',
        )
      }
    }
    const c = slow ? '#dacbff' : u.hit > 0 ? '#ffaf92' : 'white'
    this.add(this.feet, u.x, 0.043, u.z * this.l, 2 * u.size, 0, 0, -Math.PI / 2, 'white')
    this.add(
      this.units[u.size > 1.5 ? 6 : u.enemy ? u.kind + 1 : 0],
      u.x,
      y,
      u.z * this.l,
      u.size,
      u.enemy ? 0 : Math.PI,
      0.151 * pace,
      -0.053 + u.hit * 2,
      c,
    )
    if (u.size > 1.5) {
      this.bossEl.hidden = false
      this.bossEl.style.setProperty('--hp', (100 * u.hp) / u.max + '%')
      this.locate(this.bossEl, u.x, u.z, 3.51)
    }
  }
  render(dt: number, t: number) {
    const b = this.b
    if (this.revision !== b.revision) this.rebuild()
    this.shake = Math.max(0, this.shake - dt)
    this.camera.position.x = this.shake * Math.sin(t * 90) * 0.539
    this.hero.root.position.set(b.player + 0.31, 0.012, 8.02 * this.l)
    this.animationTime += dt
    this.hero.animate(this.animationTime, b.waveTime && !b.planning && b.goal!==b.player ? 1 : 0.12)
    this.hero.root.rotation.y = Math.PI + (b.goal - b.player) * 0.08
    const batches = [...this.units, this.ball, this.feet]
    for (const batch of batches) batch.count = 0
    const next = b.plan.groups[b.groups]
    for (const [i, kind] of b.gates.entries()) {
      const x = lanes[i]
      this.gates[i].position.set(x, 0, gateZ * this.l)
      const el = this.gateEls[i]
      this.locate(el, x, gateZ, 1.17)
      const dots = kind === 1 ? b.harvestGoal : 3
      const filled = kind === 1 ? b.harvest : Math.floor(b.charge)
      const value = kind === 0 ? '×' + (filled ? b.burst : 1) : gates[kind].name
      const boosted = b.boosted===kind
      const key = kind + '-' + boosted + '-' + value + '-' + (kind < 2 ? filled + '-' + dots : '')
      if (el.dataset.key !== key) {
        el.dataset.key = key
        el.dataset.kind = String(kind)
        el.classList.toggle('empty-gate', kind === 0 && !filled)
        el.setAttribute('aria-pressed',String(boosted))
        el.setAttribute('aria-label',laneNames[i]+' lane, boost '+gates[kind].name+' · '+boostNames[kind])
        el.innerHTML =
          (boosted?icon('star'):'') + '<span>' +
          icon(gates[kind].icon) +
          value +
          '</span>' +
          (kind < 2
            ? '<i>' +
              Array.from({ length: dots }, (_, k) => (k < filled ? '<b class="lit"></b>' : '<b></b>')).join(
                '',
              ) +
              '</i>'
            : '')
      }
      if (kind === 0) el.style.setProperty('--recharge', (b.charge % 1) * 100 + '%')
      el.classList.toggle('aimed', b.waveTime>0 && laneOf(b.goal) === i)
      const sign = this.signs[i]
      const waiting = b.waveTime === 0 || b.planning
      const incoming = next?.units.filter((u) => u.lane === i) ?? []
      const total = waiting ? b.forecast[i].count : incoming.length
      const threat = waiting ? b.forecast[i].kind : Math.max(0, ...incoming.map((u) => u.kind))
      const id = [waiting, total, threat].join('-')
      if (sign.dataset.key !== id) {
        sign.dataset.key = id
        sign.classList.toggle('incoming', !waiting)
        sign.dataset.type = String(threat)
        sign.disabled = !waiting
        sign.setAttribute(
          'aria-label',
          laneNames[i] + ' lane, ' + total + (waiting ? ' enemies. Show wave details' : ' incoming'),
        )
        sign.innerHTML = waiting
          ? (total ? '<b>' + total + '</b> · ' + threats[threat] : 'Clear') + icon('next')
          : '▼ ' + total
      }
      sign.hidden = !waiting && (!total || b.spawnTimer > 1.02)
      this.locate(sign, x, waiting ? -6.02 : -7.39)
    }
    this.pickupEl.hidden = !b.pickup
    if (b.pickup) {
      const item = b.pickup.heal ? 'heart' : 'coin'
      if (this.pickupEl.dataset.item !== item) {
        this.pickupEl.dataset.item = item
        this.pickupEl.innerHTML = icon(item)
      }
      this.pickupEl.classList.toggle('fading', b.pickup.life < 1.1)
      this.locate(this.pickupEl, b.pickup.x, b.pickup.z, 0.25)
    }
    this.bossEl.hidden = true
    b.foes.forEach((u) => this.drawUnit(u))
    b.friends.forEach((u) => this.drawUnit(u))
    this.towers.forEach((tower, i) => {
      const slot = b.towers[i]
      if (!slot.rank) return
      tower.rotation.y = slot.kind === 2 || slot.kind === 3 ? 0 : slot.angle
      tower.position.y = 0.267 + 0.046 * Math.sin(b.time * 3.15 + i)
      const pad = this.towerEls[i]
      pad.style.setProperty('--life', (100 * slot.hp) / slot.max + '%')
      pad.classList.toggle('danger', slot.hp < slot.max * 0.4)
    })
    for (const shot of b.shots) {
      const f = shot.t
      this.add(
        this.ball,
        shot.x * (1 - f) + shot.tx * f,
        1.78 + Math.sin(f * Math.PI) * 1.528 - f,
        (shot.z * (1 - f) + shot.tz * f) * this.l,
        shot.kind === 4 ? 0.36 : 0.226,
        0,
        0,
        0,
        shot.kind === 4 ? '#884237' : shot.kind ? '#94f5ff' : '#ff275a',
      )
    }
    // Dotted trajectory shows precisely which gate the next egg will pass through.
    for (let i = 0; i < 6; i++)
      this.add(
        this.ball,
        b.player + 0.43,
        0.156,
        (7.2 - i * 0.529 - ((t * 1.82) % 0.529)) * this.l,
        0.073,
        0,
        0,
        0,
        'white',
      )
    this.fx = this.fx.filter((e) => {
      const a = (e.age += dt)
      if (a > 0.9) {
        e.el?.remove()
        return false
      }
      if (a < 0.46) {
        const k = a / 0.46
        if (e.unit) {
          const dir = e.unit.id % 2 ? 1 : -1
          this.add(
            this.units[e.unit.size > 1.5 ? 6 : e.unit.kind + 1],
            e.x + k * dir * 1.97,
            k * 4.64 - k * k * 3.21,
            e.z * this.l - k * 1.526,
            e.unit.size * (1 - k),
            k * 4,
            k * dir * 5,
            k * 2,
            'white',
          )
        }
        const count = e.type === 'power' ? 44 : e.unit || e.type === 'smash' ? 9 : 4
        for (let i = 0; i < count; i++) {
          const r = i * 2.3999
          const radius = e.type === 'power' ? k * 12 : k * 1.169
          this.add(
            this.ball,
            e.x + Math.sin(r) * radius,
            0.266 + Math.sin(k * Math.PI) * (0.416 + (i % 4) * 0.226),
            e.z * this.l + Math.cos(r) * radius,
            (1 - k) * (0.107 + (i % 3) * 0.051),
            0,
            0,
            0,
            ['#ffffed', '#fff2a1', '#ffbb14'][i % 3],
          )
        }
      }
      return true
    })
    batches.forEach((batch) => {
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    })
  }
  dispose() {
    this.field.dispose()
    for (const m of [...this.units, this.ball, this.feet]) {
      m.dispose()
      if (m !== this.feet) m.geometry.dispose()
    }
    ;(this.ball.material as T.Material).dispose()
    this.gates.forEach((g) => {
      const pane = g.children[1] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
      pane.material.dispose()
      pane.geometry.dispose()
    })
    clearGroup(this.scene)
  }
}
