import type { Save } from './progress.ts'

export type Unit = {
  x: number
  z: number
  kind: number
  hp: number
  max: number
  id: number
  size: number
  speed: number
  slow: number
  hit: number
  crossed: boolean
  drift: number
  enemy: boolean
}
export type Tower = { x: number; z: number; kind: number; rank: number; cool: number; angle: number }
export type Shot = { x: number; z: number; tx: number; tz: number; t: number; kind: number }
export type Effect = {
  x: number
  z: number
  type: 'hit' | 'spawn' | 'poof' | 'heart' | 'power' | 'gate' | 'finish' | 'build' | 'bonus' | 'stampede'
  label?: string
  unit?: Unit
}
export const gateZ = 4.15
export const limit = 4.52
export const towerCost = [4, 5, 7]
export const gateRadius = 1.36
export const lineup = (stage: number) => (stage % 4 === 3 ? 4 : 3)
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export class Battle {
  stage: number
  hero: number
  difficulty: number
  ranks: number[]
  max: number
  hp: number
  waves: number
  wave = 1
  intermission = 0
  time = 0
  waveTime = 0
  berries = 4
  score = 0
  streak = 0
  berryMeter = 0
  treasure = 0
  pickups = 0
  pickup?: { x: number; z: number; life: number; heal: boolean }
  player = 0
  goal = 0
  cooldown = 0
  recharge: number
  active = 0
  hatchTimer = 0
  spawnTimer = 0
  groups = 0
  serial = 0
  ended: 'won' | 'lost' | '' = ''
  friends: Unit[] = []
  foes: Unit[] = []
  shots: Shot[] = []
  gates = [
    { x: -2.43, mult: 3 },
    { x: 2.43, mult: 2 },
  ]
  towers: Tower[] = [-1, 1].flatMap((s) =>
    [-3.88, 1.46].map((z) => ({ x: s * 5.64, z, kind: -1, rank: 0, cool: 0, angle: 0 })),
  )
  effect: (ev: Effect) => void = () => {}
  constructor(save: Save) {
    this.hero = save.selected
    this.stage = save.stage
    this.ranks = save.ranks.slice()
    this.difficulty = save.difficulty
    this.max = this.hp = [15, 10, 8][this.difficulty] + this.ranks[1] * 2
    this.waves = lineup(this.stage)
    this.recharge = 12 - this.ranks[3] * 1.1
    this.updateGates()
    for (let j = -2; j <= 2; j++) this.invade(j * 1.087, 0, -4.76 - 0.538 * Math.abs(j))
    this.spawnTimer = 1.44
  }
  get slowTime() {
    return this.hero === 2 && this.active > 0
  }
  get duration() {
    return 11.5 + this.stage * 0.32
  }
  get finalBoss() {
    return this.stage % 4 === 3 && this.wave === this.waves
  }
  get waveProgress() {
    return this.intermission > 0 ? 0 : Math.min(1, this.waveTime / this.duration)
  }
  get strength() {
    return [0.71, 1, 1.145][this.difficulty]
  }
  updateGates() {
    const a = this.stage
    const t = this.time * (0.72 + 0.062 * a)
    const flip = (this.wave + Math.floor(a / 2)) % 2 === 0
    this.gates.forEach((g, i) => {
      const s = i === 0 ? -1 : 1
      g.x =
        s * (2.485 + (a === 0 ? 0 : Math.sin(t + (a % 3 === 1 ? i * Math.PI : 0)) * (a < 4 ? 0.72 : 1.012)))
      g.mult = i === Number(flip) ? (a % 4 === 2 ? 4 : 3) : 2
    })
  }
  launch(x: number, z: number, hp: number, crossed: boolean, drift = 0) {
    this.friends.push({
      x,
      z,
      hp,
      max: hp,
      id: this.serial++,
      enemy: false,
      kind: this.hero,
      speed: 4.57,
      slow: 0,
      hit: 0,
      crossed,
      size: hp > 1 ? 0.72 : 0.568,
      drift,
    })
  }
  invade(x: number, kind: number, z: number, boss = false) {
    const w = this.wave - 1,
      a = this.stage
    const size = boss ? 1.78 : kind === 1 ? 0.632 : kind === 2 ? 1.055 : 0.767
    const upgraded = this.difficulty === 2
    const grunt =
      1 + Number(a >= 2 && (this.groups % 3 === 0 || a >= 4)) + Number(a >= 6 && this.groups % 2 === 0)
    const hp = boss
      ? 21 + a * 1.31
      : kind === 2
        ? 5 + Math.floor(a / 3)
        : kind === 1
          ? 1 + Number(a >= 5)
          : grunt + Number(upgraded && (a <= 4 || this.groups % 3 === 0))
    this.foes.push({
      x,
      z,
      kind,
      hp,
      max: hp,
      size,
      id: this.serial++,
      enemy: true,
      crossed: false,
      speed:
        (1.42 + 0.057 * a + w * 0.116) *
        (kind === 1 ? 1.41 : kind === 2 ? 0.718 : 1) *
        (this.difficulty === 0 ? 0.83 : upgraded ? 1.09 : 1),
      slow: 0,
      hit: 0,
      drift: 0,
    })
  }
  spawnGroup() {
    const a = this.stage,
      w = this.wave - 1,
      k = this.groups++
    const spots = [-2.61, 2.81, -1, 3.65, -3.74, 0.51, -2.03, 2.26]
    const lane = spots[(k * [1, 3, 5][a % 3] + w + a * 3) % 8]
    const count = 2 + (a >= 2 ? 1 : 0) + Number(k % 3 === 1) + Number(a >= 5 && k % 3 !== 0)
    const speedy = (a > 0 || w > 0) && (k + w) % 4 === 2
    const heavy = (a >= 2 || w === 2) && (k + w + 1) % (a >= 5 ? 3 : 4) === 0
    if (k === 2 || k === 7) {
      const x = this.gates[(this.wave + a + Number(k === 2)) % 2].x
      this.pickup = { x, z: 1.18, life: 4.7, heal: this.hp <= this.max - 2 && k === 7 }
    }
    if (this.finalBoss && k === 2) this.invade(0, 2, -8.12, true)
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 0.924
      const split = a >= 3 && (k + a) % 4 === 0 && i === 0
      this.invade(
        clamp(split ? -lane : lane + offset, -4.55, 4.55),
        heavy && i === 1 ? 2 : speedy ? 1 : 0,
        -8.6 - Math.abs(offset) * 0.78,
      )
    }
    this.spawnTimer += (1.18 - w * 0.094 - 0.021 * a) / this.strength
  }
  build(i: number, kind: number) {
    const tower = this.towers[i]
    const cost = towerCost[tower.rank]
    if (this.ended || !cost || this.berries < cost) return false
    this.berries -= cost
    tower.rank++
    tower.kind = kind
    tower.cool = 0
    this.effect({ x: tower.x, z: tower.z, type: 'build', label: 'Lv. ' + tower.rank })
    return true
  }
  power() {
    if (this.ended || this.cooldown > 0 || this.intermission > 0) return false
    this.cooldown = this.recharge
    this.active = [0.72, 4, 4, 5][this.hero]
    if (this.hero === 0 || this.hero === 2)
      for (const foe of this.foes) {
        if (!this.hero) foe.z = Math.max(-9, foe.z - 2)
        this.hit(foe, this.hero ? 1 : 2)
      }
    this.effect({
      x: this.player,
      z: 6.85,
      type: 'power',
      label: ['ROAAR!', 'CHARGE!', 'Brrr!', 'PARTY!'][this.hero],
    })
    return true
  }
  points(n: number) {
    this.score += Math.round(n * [0.75, 1, 1.5][this.difficulty])
  }
  hit(foe: Unit, damage: number) {
    if (foe.hp <= 0) return
    foe.hp -= damage
    foe.hit = 0.19
    if (foe.hp > 0) {
      this.effect({ ...foe, type: 'hit' })
      return
    }
    this.streak++
    this.points(25 + Math.min(15, Math.floor(this.streak / 4)) + (foe.size > 1.5 ? 350 : 0))
    if (++this.berryMeter >= 8) {
      this.berries++
      this.berryMeter = 0
    }
    this.effect({
      x: foe.x,
      z: foe.z,
      type: 'poof',
      unit: foe,
      label:
        this.streak % 10 === 0
          ? this.streak + ' streak!'
          : this.streak % 4 === 0
            ? ['Boop!', 'Bonk!', 'Oof!', 'Poof!'][foe.id % 4]
            : undefined,
    })
  }
  fire(dt: number) {
    for (const tower of this.towers) {
      if (!tower.rank) continue
      tower.cool -= dt
      if (tower.cool > 0) continue
      let victim: Unit | undefined
      for (const f of this.foes) {
        if (f.hp <= 0 || Math.hypot(f.x - tower.x, f.z - tower.z) > 4.9 + tower.rank * 0.29) continue
        if (!victim || f.z > victim.z) victim = f
      }
      if (!victim) continue
      tower.angle = Math.atan2(victim.x - tower.x, victim.z - tower.z)
      this.shots.push({ x: tower.x, z: tower.z, tx: victim.x, tz: victim.z, t: 0, kind: tower.kind })
      const power = (1 + this.ranks[2] * 0.15) * (1 + (tower.rank - 1) * 0.42)
      if (tower.kind === 1) {
        for (const f of this.foes)
          if (Math.hypot(f.x - victim.x, f.z - victim.z) < 1.8) {
            f.slow = 2.4
            this.hit(f, power * 0.5)
          }
      } else this.hit(victim, power)
      tower.cool = (tower.kind === 1 ? 2.11 : 1.35) - 0.112 * (tower.rank - 1)
    }
    this.shots = this.shots.filter((s) => (s.t += dt * 4.5) < 1)
  }
  step(dt: number) {
    if (this.ended) return
    this.time += dt
    this.player += clamp(this.goal - this.player, -dt * 18, dt * 18)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.active = Math.max(0, this.active - dt)
    this.updateGates()
    if (this.intermission > 0) {
      this.intermission = Math.max(0, this.intermission - dt)
      return
    }
    if (this.pickup && (this.pickup.life -= dt) <= 0) this.pickup = undefined
    this.waveTime += dt
    this.spawnTimer -= dt
    if (this.waveTime < this.duration && this.spawnTimer <= 0) this.spawnGroup()
    this.hatchTimer -= dt
    if (this.hatchTimer <= 0 && this.friends.length < 100) {
      const rush = this.hero === 1 && this.active > 0
      this.launch(this.player, 6.61, rush ? 3 : 1, false)
      this.hatchTimer += (0.558 - this.ranks[0] * 0.034) / (this.hero === 3 && this.active > 0 ? 3 : 1)
      this.effect({ x: this.player, z: 6.61, type: 'spawn' })
    }
    this.fire(dt)
    for (const f of this.foes) {
      f.slow = Math.max(0, f.slow - dt)
      f.hit = Math.max(0, f.hit - dt)
      if (f.hp <= 0) continue
      if (!this.slowTime) {
        f.z += dt * f.speed * (f.slow > 0 ? 0.43 : 1)
        if (this.stage % 4 === 1 || f.kind === 1)
          f.x = clamp(f.x + dt * 0.586 * Math.sin(f.id * 0.41 + this.time * 1.45), -4.55, 4.55)
      }
      if (f.z > 7.62) {
        this.hp = Math.max(0, this.hp - (f.size > 1.5 ? 5 : f.kind === 2 ? 2 : 1))
        f.hp = 0
        this.streak = 0
        this.effect({ x: f.x, z: f.z, type: 'heart', label: 'Oops!' })
        if (this.hp <= 0) {
          this.ended = 'lost'
          return
        }
      }
    }
    for (const d of this.friends) {
      d.z -= d.speed * dt
      if (!d.crossed && d.z <= gateZ) {
        d.crossed = true
        const gate = this.gates.find((g) => Math.abs(d.x - g.x) <= gateRadius)
        if (gate) {
          for (let j = 1; j < gate.mult; j++) {
            this.launch(d.x, gateZ + 0.29 * j, d.hp, true, (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 4.9)
          }
          this.effect({ x: gate.x, z: gateZ, type: 'gate' })
        }
      }
      let target: Unit | undefined
      let best = Infinity
      for (const foe of this.foes) {
        if (foe.hp <= 0 || foe.z < -9.1) continue
        const dx = d.x - foe.x,
          dz = d.z - foe.z
        if (dz < -1.22 || dz > 4.25 || Math.abs(dx) > 1.77) continue
        const distance = dx * dx + dz * dz
        if (distance < best) {
          best = distance
          target = foe
        }
      }
      d.x += dt * d.drift
      d.drift *= Math.exp(-dt * 6.7)
      if (target && Math.abs(d.drift) < 1.2) {
        const reach = (target.size + d.size) * 0.566
        if (best < reach * reach) {
          const damage = Math.min(target.hp, d.hp)
          d.hp -= damage
          this.hit(target, damage)
          if (d.hp <= 0) this.effect({ x: d.x, z: d.z, type: 'hit' })
        } else if (d.crossed || target.z > 3.6) {
          d.x += clamp(target.x - d.x, -dt * 4.7, dt * 4.7)
          if (d.z - target.z < 0.58) d.z += dt * d.speed
        }
      }
      d.x = clamp(d.x, -4.76, 4.76)
      const p = this.pickup
      if (p && Math.hypot(d.x - p.x, d.z - p.z) < 0.856) {
        if (p.heal) this.hp = Math.min(this.hp + 2, this.max)
        else this.treasure += 3
        this.points(80)
        this.effect({ x: p.x, z: p.z, type: 'bonus', label: p.heal ? '+2 hearts' : '+3 coins' })
        this.pickup = undefined
        if (++this.pickups === 2) {
          // A wide formation joins the herd just past the gates.
          for (let j = -4; j <= 4; j++) this.launch(j, 3.1 + Math.abs(j) * 0.16, 1, true)
          this.effect({ x: 0, z: 1.7, type: 'stampede', label: 'Stampede!' })
        }
      }
      if (d.z < -9.1) {
        this.points(5)
        d.hp = 0
        this.effect({ x: d.x, z: d.z, type: 'finish' })
      }
    }
    this.friends = this.friends.filter((d) => d.hp > 0.001)
    this.foes = this.foes.filter((d) => d.hp > 0.001)
    if (!this.foes.length && this.waveTime >= this.duration) {
      this.points(this.hp * 12 + 100)
      if (this.wave === this.waves) {
        this.ended = 'won'
        return
      }
      this.wave++
      this.waveTime = this.spawnTimer = this.groups = this.hatchTimer = 0
      this.berries += 2
      this.pickup = undefined
      this.pickups = 0
      this.intermission = 2.55
      this.friends = []
      this.shots = []
    }
  }
}
