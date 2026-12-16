import type { Save } from './progress.ts'
import { challenges, hatchInterval, defenses, lanes, laneOf, lineup, planWave, price, rows, scoutLanes } from './tactics.ts'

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
  lane: number
  gift: number
  leap: number
  bite: number
}
export type Tower = {
  x: number
  z: number
  kind: number
  rank: number
  cool: number
  angle: number
  lane: number
  hp: number
  max: number
  spent: number
  fresh: boolean
  recover: number
  gold: boolean
}
export type Shot = { x: number; z: number; tx: number; tz: number; t: number; kind: number }
export type Effect = {
  x: number
  z: number
  type:
    | 'hit'
    | 'spawn'
    | 'poof'
    | 'heart'
    | 'power'
    | 'gate'
    | 'finish'
    | 'build'
    | 'bonus'
    | 'stampede'
    | 'fruit'
    | 'smash'
    | 'break'
    | 'rotate'
    | 'bite'
  label?: string
  unit?: Unit
}
export const gateZ = 4.42
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))

export class Battle {
  stage: number
  hero: number
  difficulty: number
  ranks: number[]
  seed: number
  max: number
  hp: number
  waves: number
  wave = 1
  plan: ReturnType<typeof planWave>
  picks: number[] = []
  perks = new Set<number>()
  time = 0
  waveTime = 0
  berries = 12
  score = 0
  streak = 0
  berryMeter = 0
  treasure = 0
  pickups = 0
  progress = 0
  credited = new Set<number>()
  pickup?: { x: number; z: number; life: number; heal: boolean }
  player = 0
  goal = 0
  private nextDecision = 0
  cooldown = 0
  recharge: number
  active = 0
  hatchTimer = .68
  groups = 0
  serial = 0
  ended: 'won' | 'lost' | '' = ''
  friends: Unit[] = []
  foes: Unit[] = []
  shots: Shot[] = []
  gates = [0, 1, 2]
  charge = 3
  resting = 0
  harvest = 0
  // The star belongs to a gate, so it follows rotations and the changing special.
  boosted = 1
  revision = 0
  towers: Tower[] = lanes.flatMap((x, lane) =>
    rows.map((z) => ({
      x: x - 0.89,
      z,
      kind: -1,
      rank: 0,
      cool: 0,
      angle: Math.PI,
      lane,
      hp: 0,
      max: 0,
      spent: 0,
      fresh: true,
      recover: 0,
      gold: false,
    })),
  )
  effect: (ev: Effect) => void = () => {}
  constructor(save: Save, seed = 0) {
    this.hero = save.selected
    this.stage = save.stage
    this.seed = seed
    this.ranks = save.ranks.slice()
    this.difficulty = save.difficulty
    this.max = this.hp = [20, 14, 9][this.difficulty] + this.ranks[1] * 2
    this.waves = lineup(this.stage)
    this.recharge = 12 - this.ranks[3] * 1.1
    this.plan = planWave(this.stage, this.wave, this.difficulty, seed)
    this.gates[2] = this.plan.gate
    if (this.difficulty === 0) this.berries += 4
    if (this.difficulty === 2) this.berries -= 2
    if (this.stage >= 7) this.berries += 2
    if(this.stage>=10)this.berries+=3
    // Star plots reward a different placement on each replay. One double-strength start.
    if ([2, 5, 7, 9, 11].includes(this.stage)) {
      const spot = (seed + this.stage) % 3
      const row = this.stage === 2 ? 0 : (Math.floor(seed / 3) + this.stage) % 3
      this.towers[spot * 3 + row].gold = true
    }
  }
  get challenge() {
    return challenges[this.stage]
  }
  get completed() {
    return this.progress === this.challenge.goal
  }
  credit(key: (typeof challenges)[number]['key'], unique?: number) {
    if (key !== this.challenge.key || this.completed) return
    if (unique !== undefined) {
      if (this.credited.has(unique)) return
      this.credited.add(unique)
    }
    this.progress++
  }
  checkFormation() {
    const key = this.challenge.key
    if (this.completed || !(key === 'variety' || key === 'max')) return
    const count =
      key === 'max'
        ? this.towers.filter((t) => t.rank === 3).length
        : new Set(this.towers.filter((t) => t.rank).map((t) => t.kind)).size
    this.progress = Math.min(this.challenge.goal, Math.max(this.progress, count))
  }
  get slowTime() {
    return this.hero === 2 && this.active > 0
  }
  private remaining?:ReturnType<typeof scoutLanes>
  get planning(){return !!this.remaining}
  get forecast(){return this.remaining??this.plan.totals}
  togglePlanning(){
    if (this.ended||this.picks.length)return
    this.remaining=this.planning?undefined:scoutLanes([
      ...this.foes.filter(f=>f.hp>0),
      ...this.plan.groups.slice(this.groups).flatMap(g=>g.units)
    ])
  }
  get waveProgress() {
    return Math.min(1, this.waveTime / this.plan.duration)
  }
  get burst() {
    return 4 + Number(this.perks.has(1)) + (this.boosted === 0 ? 2 : 0)
  }
  get harvestGoal() {
    return this.perks.has(6) ? 2 : 3
  }
  get spawnTimer() {
    return (this.plan.groups[this.groups]?.at ?? Infinity) - this.waveTime
  }
  rotate() {
    if (this.ended || this.picks.length) return false
    this.gates.unshift(this.gates.pop()!)
    this.effect({ x: 0, z: gateZ, type: 'rotate' })
    return true
  }
  boost(lane:number) {
    if(this.ended||this.picks.length||this.gates[lane]===undefined)return false
    this.boosted=this.gates[lane]
    this.effect({x:lanes[lane],z:gateZ,type:'gate'})
    return true
  }
  launch(x: number, z: number, hp: number, crossed: boolean, drift = 0, gift = -1) {
    this.friends.push({
      x,
      z,
      hp,
      max: hp,
      id: this.serial++,
      enemy: false,
      kind: this.hero,
      speed: 4.65,
      slow: 0,
      hit: 0,
      crossed,
      size: hp > 1 ? 0.72 : 0.568,
      drift,
      lane: laneOf(x),
      gift,
      leap: 0,
      bite: 0,
    })
  }
  invade(x: number, kind: number, z: number) {
    const a = this.stage
    const size = [0.74, 0.635, 1.08, 0.91, 0.81, 1.68][kind]
    const veteran = a >= 3 && (this.groups % 3 !== 1 || a >= 7)
    const hp =
      [
        1 + Number(veteran) + Number(a >= 8 && this.groups % 3 === 0),
        1 + Number(a >= 4 && this.difficulty !== 0),
        5 + Math.floor(a / 3),
        3 + Math.floor(a / 6),
        2 + Number(a >= 10),
        27 + 1.74 * a,
      ][kind] + Number(this.difficulty === 2 && this.groups % 3 === 1)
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
        (1.49 + 0.053 * a + (this.wave - 1) * 0.089) *
        [1, 1.59, 0.74, 0.89, 1.16, 0.62][kind] *
        [0.68, 0.82, 0.97][this.difficulty],
      slow: 0,
      hit: 0,
      drift: 0,
      lane: laneOf(x),
      gift: -1,
      leap: 0,
      bite: 0,
    })
  }
  spawnGroup() {
    const k = this.groups++
    const spots = [0, 0, 0]
    const pack = this.plan.groups[k]
    for (const { lane, kind } of pack.units) {
      const j = spots[lane]++
      this.invade(lanes[lane] + 0.49 + [0, 0.54, -0.44, 0.1][j % 4], kind, -8.47 - j * 0.696)
    }
    const second = k === this.plan.groups.length - 3
    if (k === 1 || second) {
      const lane = (this.wave + this.stage + this.seed + (second ? 1 : 0)) % 3
      this.pickup = { x: lanes[lane] + 0.43, z: 0.64, life: 4.65, heal: this.hp <= this.max - 2 && second }
    }
  }
  build(i: number, kind: number) {
    const t = this.towers[i]
    if (!t || !defenses[kind] || this.ended || this.picks.length || (t.rank && t.kind !== kind)) return false
    const cost = price(kind, t.rank)
    if (!cost || this.berries < cost) return false
    this.berries -= cost
    t.spent += cost
    t.rank += t.gold && t.rank === 0 ? 2 : 1
    t.recover = 0
    t.kind = kind
    t.max = defenses[kind].life + (t.rank - 1) * (kind === 2 ? 6 : 3) + (this.perks.has(5) ? 5 : 0)
    t.hp = t.max
    t.cool = kind === 3 ? [0, 4.5, 2.8, 1.94][t.rank] : 0
    if (this.waveTime > 0) t.fresh = false
    if (this.waveTime > 0) this.checkFormation()
    this.revision++
    this.effect({ x: t.x, z: t.z, type: 'build', label: 'Lv. ' + t.rank })
    return true
  }
  refund(t: Tower) {
    return t.fresh ? t.spent : Math.floor(t.spent / 2)
  }
  clear(t: Tower) {
    Object.assign(t, { rank: 0, kind: -1, hp: 0, max: 0, spent: 0, fresh: true, angle: Math.PI })
    this.revision++
  }
  sell(i: number) {
    const t = this.towers[i]
    if (!t?.rank || this.ended || this.picks.length) return false
    this.berries += this.refund(t)
    this.clear(t)
    return true
  }
  pick(id: number) {
    if (!this.picks.includes(id)) return false
    this.picks = []
    this.perks.add(id)
    if (id === 0) this.berries += 6
    if (id === 3) this.recharge *= 0.7
    if (id === 4) this.hp = Math.min(this.max, this.hp + 4)
    if (id === 6) this.harvest = Math.min(this.harvest, 1)
    for (const t of this.towers)
      if (t.rank) {
        if (id === 5) {
          t.hp += 5
          t.max += 5
        }
        if (id === 4) t.hp = t.max
      }
    return true
  }
  nextWave() {
    this.wave++
    this.plan = planWave(this.stage, this.wave, this.difficulty, this.seed)
    this.gates = this.gates.map((k) => (k >= 2 ? this.plan.gate : k))
    if(this.boosted>=2)this.boosted=this.plan.gate
    this.waveTime = this.groups = this.nextDecision = this.active = this.cooldown = 0
    this.hatchTimer=.68
    this.charge = 3
    this.resting = 0
    this.berries += 3
    this.pickup = undefined
    this.pickups = 0
    this.friends = []
    this.shots = []
    for (const t of this.towers) t.hp = Math.min(t.max, t.hp + 2)
    // Offer one immediate rescue or cash injection, plus two lasting specializations.
    const options = [1, 2, 3, 5, 6, 7, 8].filter((n) => !this.perks.has(n))
    const index = (this.seed + this.stage * 3 + this.wave * 2) % options.length
    this.picks = [this.hp < this.max ? 4 : 0, options[index], options[(index + 3) % options.length]]
  }
  power() {
    if (this.planning || this.ended || this.cooldown > 0 || this.picks.length) return false
    this.cooldown = this.recharge
    this.active = [0.72, 4, 3.5, 5][this.hero]
    if (this.hero === 1 || this.hero === 3)
      for (const x of lanes) {
        this.launch(x + 0.44, gateZ - 0.12, this.hero === 1 ? 3 : 1, true, 0, this.hero === 1 ? 4 : -1)
        if (this.hero === 3) this.launch(x + 0.64, gateZ - 0.25, 1, true)
      }
    if (this.hero === 0 || this.hero === 2)
      for (const foe of this.foes.slice()) {
        if (!this.hero) foe.z = Math.max(-9, foe.z - 1.6)
        else if (foe.kind === 3) this.credit('chill', foe.id)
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
    const rally = foe.kind === 5 && foe.hp > foe.max / 2
    foe.hp -= damage
    if (rally && foe.hp <= foe.max / 2) {
      for (const [i, x] of lanes.entries())
        if (i !== foe.lane) {
          this.invade(x + 0.43, this.stage === 3 ? 1 : this.stage === 7 ? 3 : 4, -7.42)
        }
      this.effect({ x: foe.x, z: foe.z, type: 'bonus', label: 'Backup!' })
    }
    foe.hit = 0.19
    if (foe.hp > 0) {
      this.effect({ ...foe, type: 'hit' })
      return
    }
    this.streak++
    if (foe.kind === 4 && foe.leap === 0) this.credit('glide')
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
  // Small hits bounce off armor. Ice, blasts and piercing runners work together.
  strike(f: Unit, damage: number, pierce = false) {
    const armor = f.kind === 3 && !pierce && !f.slow && !this.slowTime
    this.hit(f, damage * (armor ? 0.5 : 1))
  }
  fire(dt: number) {
    for (const t of this.towers) {
      if (!t.rank) continue
      t.fresh = false
      t.recover = Math.max(0, t.recover - dt)
      if (t.kind === 2) continue
      t.cool -= dt * (this.perks.has(2) ? 1.3 : 1)
      if (t.cool > 0) continue
      if (t.kind === 3) {
        this.berries++
        this.credit('grow')
        t.cool = [0, 4.5, 2.8, 1.94][t.rank]
        this.effect({ x: t.x, z: t.z, type: 'fruit', label: '+1' })
        continue
      }
      let target: Unit | undefined
      const lob = t.kind === 4
      for (const f of this.foes) {
        if (f.hp <= 0 || f.z < -9.25) continue
        if (
          lob
            ? Math.abs(f.lane - t.lane) > 1 || Math.abs(f.z - t.z) > 6.4
            : f.lane !== t.lane || f.z > t.z + 0.12
        )
          continue
        if (!target || f.z > target.z) target = f
      }
      if (!target) continue
      t.angle = Math.atan2(target.x - t.x, target.z - t.z)
      this.shots.push({ x: t.x, z: t.z, tx: target.x, tz: target.z, t: 0, kind: t.kind })
      const power = (1 + this.ranks[2] * 0.15) * (1 + (t.rank - 1) * 0.48)
      if (t.kind === 0) this.strike(target, power)
      else
        for (const f of this.foes) {
          if (Math.hypot(f.x - target.x, f.z - target.z) > (lob ? 2.07 : 1.78)) continue
          if (f.hp <= 0) continue
          if (lob) {
            const cold = f.slow > 0 || this.slowTime
            if (cold) this.credit('combo')
            this.strike(f, power * (cold ? 2.9 : 1.75), true)
          } else {
            f.slow = 2.75
            if (f.kind === 3) this.credit('chill', f.id)
            this.hit(f, power * 0.58)
          }
        }
      t.cool = (lob ? 2.94 : t.kind === 1 ? 1.68 : 1.22) - 0.088 * (t.rank - 1)
    }
    this.shots = this.shots.filter((s) => (s.t += dt * (s.kind === 4 ? 3 : 5)) < 1)
  }
  advance(f: Unit, dt: number) {
    f.slow = Math.max(0, f.slow - dt)
    f.hit = Math.max(0, f.hit - dt)
    if (this.slowTime || f.hp <= 0) return
    f.bite -= dt
    const blocker = this.towers.find((t) => t.rank && f.lane === t.lane && f.z >= t.z - 0.925 && f.z < t.z)
    if (blocker) {
      if (f.kind === 4 && f.leap === 0) {
        f.leap = 0.6
      } else if (f.leap <= 0) {
        if (f.bite <= 0 && blocker.recover === 0) {
          blocker.recover = [0.62,0.40,0.28][this.difficulty]
          const thorn = blocker.kind === 2
          if (thorn) this.credit('thorns')
          blocker.hp -= f.kind === 5 ? 4 : f.kind === 2 ? 2 : 1
          f.bite = f.slow ? 1.34 : 0.85
          this.effect({ x: blocker.x, z: blocker.z, type: 'bite' })
          if (thorn || this.perks.has(5))
            this.hit(f, (thorn ? 0.85 * blocker.rank : 0) + (this.perks.has(5) ? 0.45 : 0))
          if (blocker.hp <= 0) {
            this.clear(blocker)
            this.effect({ x: blocker.x, z: blocker.z, type: 'break', label: 'Crunch!' })
          }
        }
        return
      }
    }
    // Form a short queue rather than hiding a pack inside the first dino.
    if (
      f.leap <= 0 &&
      this.foes.some(
        (other) =>
          other !== f &&
          other.lane === f.lane &&
          other.hp > 0 &&
          other.leap <= 0 &&
          other.z > f.z &&
          other.z - f.z < 0.52 &&
          Math.abs(other.x - f.x) < 0.38,
      )
    )
      return
    if (f.leap > 0) {
      f.z += dt * 3.48
      f.leap -= dt
      if (f.leap <= 0) f.leap = -1
    } else f.z += dt * f.speed * (f.slow > 0 ? 0.43 : 1)
    if (f.z > 7.62) {
      this.hp = Math.max(0, this.hp - (f.kind === 5 ? 5 : f.kind === 2 ? 2 : 1))
      f.hp = 0
      this.streak = 0
      this.effect({ x: f.x, z: f.z, type: 'heart', label: 'Oops!' })
      if (this.hp <= 0) this.ended = 'lost'
    }
  }
  cross(d: Unit) {
    d.crossed = true
    const gate = this.gates[d.lane]
    d.gift = gate
    if (gate === 0) this.resting = 0.64
    if (gate === 0 && this.charge >= 1) {
      this.charge--
      this.credit('burst')
      this.credit('lanes', d.lane)
      for (let j = 1; j < this.burst; j++)
        this.launch(d.x, gateZ + 0.19 * j, d.hp, true, [0, 3.8, -3.8, 1, -1.7, 3, -3][j], gate)
    } else if (gate === 1) {
      if (++this.harvest >= this.harvestGoal) {
        this.harvest = 0
        const amount=this.boosted===1?2:1
        this.berries+=amount
        this.credit('harvest')
        this.effect({ x: d.x, z: gateZ, type: 'fruit', label: '+'+amount })
      }
    } else if (gate === 3) this.launch(d.x, gateZ + 0.28, d.hp, true, 3.8, gate)
    else if (gate === 4) {
      d.hp += 2
      d.size = 0.81
    }
    if(gate>=2&&this.boosted===gate)this.launch(d.x,gateZ+.46,d.hp,true,-3.6,gate)
    this.effect({ x: lanes[d.lane], z: gateZ, type: 'gate' })
  }
  run(d: Unit, dt: number) {
    d.z -= d.speed * dt
    if (!d.crossed && d.z <= gateZ) this.cross(d)
    d.x += dt * d.drift
    d.drift *= Math.exp(-dt * 6.7)
    let target: Unit | undefined
    let best = Infinity
    for (const f of this.foes) {
      if (f.hp <= 0 || f.lane !== d.lane || f.z < -9.1 || f.z > d.z + 0.91) continue
      const dist = Math.abs(d.z - f.z)
      if (dist < best) {
        best = dist
        target = f
      }
    }
    if (target && best < 2.35) {
      d.x += clamp(target.x - d.x, -dt * 3.16, dt * 3.16)
      if (best < (target.size + d.size) * 0.51) {
        if (d.gift === 2) {
          for (const f of this.foes)
            if (f !== target && f.lane === d.lane && Math.abs(f.z - target.z) < 1.8) this.hit(f, 1.1)
          this.effect({ x: d.x, z: d.z, type: 'smash' })
        }
        if (d.gift === 3) {
          target.slow = 2.33
          if (target.kind === 3) this.credit('chill', target.id)
        }
        const damage = Math.min(target.hp, d.hp)
        d.hp -= damage
        this.strike(target, damage + (d.gift === 2 ? 0.6 : 0), d.gift === 2 || d.gift === 4)
        if (d.hp <= 0) this.effect({ x: d.x, z: d.z, type: 'hit' })
      }
    }
    const p = this.pickup
    if (p && Math.abs(d.x - p.x) < 1.43 && Math.abs(d.z - p.z) < 0.75) {
      if (p.heal) this.hp = Math.min(this.hp + 2, this.max)
      else this.treasure += 3
      this.points(80)
      this.pickups++
      this.effect({ x: p.x, z: p.z, type: 'bonus', label: p.heal ? '+2 hearts' : '+3 coins' })
      this.pickup = undefined
      if (this.pickups === (this.perks.has(8) ? 1 : 2)) {
        this.credit('stampede')
        this.credit('double')
        for (const x of lanes)
          for (let j = 0; j < 3; j++) this.launch(x + 0.19 + j * 0.27, 3.1 + 0.32 * j, 1, true)
        this.effect({ x: 0, z: 1.7, type: 'stampede', label: 'Stampede!' })
      }
    }
    if (d.z < -9.1) {
      this.points(5)
      d.hp = 0
      this.effect({ x: d.x, z: d.z, type: 'finish' })
    }
  }
  // Pick a destination for the next hatchling. Discount help already on its way
  // and keep the same lane on close calls so the hero has time to run there.
  private guard() {
    const current=laneOf(this.goal)
    const attention=[0,0,0], incoming=[0,0,0], support=[0,0,0]
    let danger=false
    for(const f of this.foes){
      if(f.hp<=0)continue
      const distance=7.62-f.z
      const eta=distance/(f.speed*(f.slow>0?.43:1))
      const urgent=eta<2.6
      danger ||= urgent||f.z>2.8||f.kind===5&&f.z> -5
      attention[f.lane]=Math.max(attention[f.lane],(urgent?32:0)+32/(eta+1))
      incoming[f.lane]+=Math.min(f.hp,6)
    }
    if(!this.cooldown&&(danger||this.foes.length>=8))this.power()
    for(const d of this.friends)if(d.z> -4.5)support[d.lane]+=d.hp
    const next=this.plan.groups[this.groups]
    if(next&&this.spawnTimer<1.4)for(const u of next.units)incoming[u.lane]+=.7
    const prize=this.pickup?laneOf(this.pickup.x):-1
    let best=-Infinity
    for(const [lane,x] of lanes.entries()){
      const need=incoming[lane]-support[lane]
      let score=attention[lane]+clamp(need,-4,7)
      if(need<=0&&attention[lane]<30)score*=.25
      if(lane===prize&&support[lane]<1)score+=10
      if(lane===current)score+=.8
      if(this.gates[lane]===1)score+=1.1
      if(score>best){
        best=score
        this.goal=x
      }
    }
  }
  step(dt: number) {
    if (this.planning || this.ended || this.picks.length) return
    this.time += dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.active = Math.max(0, this.active - dt)
    this.resting = Math.max(0, this.resting - dt)
    this.charge = Math.min(
      3,
      this.charge + dt * (this.perks.has(7) ? 2 : 1) * (this.resting > 0 ? 0.21 : 0.788),
    )
    if (this.pickup && (this.pickup.life -= dt) <= 0) this.pickup = undefined
    if (!this.waveTime) this.checkFormation()
    this.waveTime += dt
    if (this.spawnTimer <= 0) this.spawnGroup()
    if(this.waveTime >= this.nextDecision){
      this.guard()
      // Aim early enough to cross both lanes, even with faster hatching.
      const interval=hatchInterval(this.ranks[0])
      this.nextDecision=this.waveTime+Math.max(.67,this.hatchTimer+interval-.68)
    }
    this.player+=clamp(this.goal-this.player,-dt*10.5,dt*10.5)
    this.hatchTimer -= dt
    if (this.hatchTimer <= 0 && this.friends.length < 100) {
      const rush = this.hero === 1 && this.active > 0
      this.launch(lanes[laneOf(this.player)] + 0.43, 6.61, rush ? 3 : 1, false)
      this.hatchTimer += hatchInterval(this.ranks[0]) / (this.hero === 3 && this.active > 0 ? 3 : 1)
      this.effect({ x: this.player, z: 6.61, type: 'spawn' })
    }
    this.fire(dt)
    for (const f of this.foes) {
      this.advance(f, dt)
      if (this.ended) return
    }
    for (const d of this.friends) this.run(d, dt)
    this.friends = this.friends.filter((d) => d.hp > 0.001)
    this.foes = this.foes.filter((d) => d.hp > 0.001)
    if (!this.foes.length && this.waveTime >= this.plan.duration) {
      this.points(this.hp * 12 + 100)
      if (this.wave === this.waves) this.ended = 'won'
      else this.nextWave()
    }
  }
}
