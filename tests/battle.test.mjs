import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, gateZ } from '../src/battle.ts'
import { freshSave, heroes, load, reward, stages, store, unlocked } from '../src/progress.ts'
import { hatchInterval,lanes } from '../src/tactics.ts'
import { simulate, wins } from './balance.mjs'

function arena(options = {}) {
  const b = new Battle({ ...freshSave(), ...options })
  b.foes = []
  b.plan.groups = []
  b.hatchTimer = 100
  return b
}

test('the charged gate makes four hatchlings and does not recursively multiply them', () => {
  const b = arena()
  b.launch(-3.4, gateZ + 0.01, 1, false)
  for (let i = 0; i < 20; i++) b.step(1 / 60)
  assert.equal(b.friends.length, 4)
  assert.ok(b.friends.every((d) => d.crossed))
  b.launch(0, gateZ + 0.01, 1, false)
  b.step(1 / 60)
  assert.equal(b.friends.length, 5)
})

test('building, upgrading, spending limits, range and ice splash', () => {
  const b = arena()
  assert.ok(b.build(0, 1))
  assert.equal(b.berries, 7)
  b.berries=3
  assert.equal(b.build(1, 0), false)
  b.berries = 12
  assert.ok(b.build(0, 1))
  assert.ok(b.build(0, 1))
  assert.equal(b.build(0, 1), false)
  assert.equal(b.berries, 0)
  b.invade(-3.4, 2, -5)
  b.invade(-3.1, 2, -5)
  b.invade(3, 2, -4)
  b.step(1 / 60)
  assert.ok(b.foes[0].slow > 0 && b.foes[1].slow > 0)
  assert.equal(b.foes[2].slow, 0)
})

test('each active power has its own effect and respects cooldown', () => {
  for (let i = 0; i < heroes.length; i++) {
    const b = arena({ selected: i })
    b.invade(2, 2, 0)
    b.hatchTimer = 0
    assert.equal(b.power(), true)
    assert.equal(b.power(), false)
    b.step(1 / 60)
    if (i === 0) assert.ok(b.foes[0].z < -1.5 && b.foes[0].hp === b.foes[0].max - 2)
    if (i === 1) assert.equal(b.friends[0].hp, 3)
    if (i === 2) assert.equal(b.foes[0].z, 0)
    if (i === 3) assert.ok(Math.abs(b.hatchTimer - (hatchInterval(0)/3-1/60))<.001)
    for (let j = 0; j < 200; j++) b.step(1 / 60)
    assert.equal(b.power(), false)
  }
})

test('collecting a pickup once adds coins or heals without exceeding the heart cap', () => {
  const b = arena()
  b.launch(0, 1, 1, true)
  b.pickup = { x: 0, z: 1, life: 2, heal: false }
  b.step(1 / 60)
  b.step(1 / 60)
  assert.equal(b.treasure, 3)
  b.hp--
  b.pickup = { x: 0, z: 1, life: 2, heal: true }
  b.step(1 / 60)
  assert.equal(b.hp, b.max)
  assert.equal(b.pickups, 2)
  assert.equal(b.friends.length, 10)
})

test('progression saves records, grants first-clear rewards once and never loses stars', () => {
  const s = freshSave()
  const values = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k) => values.get(k),
      setItem: (k, v) => values.set(k, v),
    },
    configurable: true,
  })
  assert.equal(unlocked(s), 0)
  const first = reward(s, true, 10, 10, 1100, 6)
  assert.equal(first.coins, 91)
  s.stage = 0
  assert.ok(reward(s, true, 1, 10, 500).coins < first.coins)
  assert.equal(s.stars[0], 3)
  assert.equal(reward(s, true, 10, 10, 400).hero, heroes[1])
  assert.equal(unlocked(s), 2)
  assert.equal(s.best, 1100)
  s.hats[0] = 1
  s.accessories.push(1)
  assert.ok(store(s))
  assert.deepEqual(load(), s)
  const legacy = { ...s }
  delete legacy.medals
  values.set([...values.keys()][0], JSON.stringify(legacy))
  assert.deepEqual(load(), s)
  values.set([...values.keys()][0], '{bad JSON')
  assert.deepEqual(load(), freshSave())
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new Error('denied')
    },
  })
  assert.deepEqual(load(), freshSave())
  assert.equal(store(s), false)
})

test('the dino handles the tutorial alone and needs plants later on', () => {
  assert.equal(simulate(0,1,'idle').result,'won')
  assert.equal(wins(7,1,'idle'),0)
  assert.ok(wins(7,1,'casual')>=7)
})

test('guard runs to a threatened lane and uses each power on an approaching enemy',()=>{
  for (const hero of heroes.keys()){
    for(const lane of [0,2]){
      const b=arena({selected:hero})
      b.hatchTimer=.68
      b.invade(lanes[lane]+.43,2,3.1)
      const events=[]
      b.effect=e=>events.push(e.type)
      for(let i=0;i<47;i++)b.step(1/60)
      assert.equal(b.player,lanes[lane])
      assert.equal(events.filter(e=>e==='power').length,1)
      assert.ok(b.friends.some(d=>d.lane===lane&&!d.crossed))
    }
  }
})

test('planning freezes movement, the forecast, recharge and production but allows building and gate changes',()=>{
  const b=new Battle(freshSave())
  b.build(2,3)
  for(let i=0;i<120;i++)b.step(1/60)
  b.togglePlanning()
  const clock=[b.time,b.waveTime,b.player,b.groups,b.berries,b.charge,b.cooldown,b.foes[0]?.z,b.towers[2].cool]
  assert.ok(b.planning)
  assert.equal(b.forecast.reduce((v,row)=>v+row.count,0),b.foes.length+b.plan.groups.slice(b.groups).flatMap(g=>g.units).length)
  for(let i=0;i<500;i++)b.step(1/60)
  assert.deepEqual([b.time,b.waveTime,b.player,b.groups,b.berries,b.charge,b.cooldown,b.foes[0]?.z,b.towers[2].cool],clock)
  assert.ok(!b.power())
  assert.ok(b.rotate())
  assert.ok(b.boost(1))
  assert.equal(b.boosted,0)
  assert.ok(b.build(3,2))
  b.togglePlanning()
  b.step(1/60)
  assert.ok(b.time>clock[0])
})

test('a single star travels with the gate and only boosts its own effect',()=>{
  const b=arena()
  assert.equal(b.boosted,1)
  assert.ok(b.boost(0))
  assert.equal(b.burst,6)
  b.rotate()
  b.launch(0,gateZ,1,false)
  b.step(1/60)
  assert.equal(b.friends.length,6)
  assert.ok(b.boost(0))
  assert.equal(b.burst,4)
  b.launch(-3.4,gateZ,1,false)
  b.step(1/60)
  assert.equal(b.friends.filter(d=>d.gift===2).length,2)
  const before=b.berries
  for(let i=0;i<3;i++)b.launch(3.4,gateZ,1,false)
  b.step(1/60)
  assert.equal(b.berries,before+1)
  assert.ok(!b.boost(3))
  b.nextWave()
  assert.ok(!b.boost(1))
  assert.equal(b.boosted,b.plan.gate)
})

test('only a win with a new goal earns the extra 25 coins, including on a replay', () => {
  const s = freshSave()
  reward(s, false, 0, 10, 500, 0, true)
  assert.equal(s.medals[0], 0)
  reward(s, true, 10, 10, 1000)
  assert.equal(s.medals[0], 0)
  s.stage = 0
  const first = reward(s, true, 10, 10, 1000, 0, true)
  assert.ok(first.medal)
  assert.equal(s.medals[0], 1)
  s.stage = 0
  const replay = reward(s, true, 10, 10, 1000, 0, true)
  assert.equal(replay.medal, false)
  assert.equal(first.coins - replay.coins, 25)
})

test('every bonus goal is achievable while winning a Classic level with Pip', () => {
  for (const [stage, name] of stages.entries()) {
    const runs = Array.from({ length: 9 }, (_, seed) => simulate(stage, 1, 'goal', 0, undefined, seed))
    assert.ok(runs.filter((r) => r.completed && r.result === 'won').length >= 4, name)
  }
})

test('in the finale, mixed defenses outperform Popper spam at equal rank with no mid-wave inputs', () => {
  const mixed = wins(11, 1, 'mix')
  assert.ok(mixed >= 5)
  assert.ok(mixed > wins(11, 1, 'pop'))
})

test('every stage can be cleared in Chill, Classic and Wild with obtainable upgrades', () => {
  for (const [i, name] of stages.entries()) {
    assert.equal(simulate(i, 0, 'pop', 0, 0).result, 'won', name + ' on Chill')
    assert.equal(simulate(i, 1, 'mix').result, 'won', name + ' on Classic')
    assert.equal(simulate(i, 2, 'mix', i >= 5 ? 2 : 0, 4).result, 'won', name + ' on Wild')
  }
})

test('free rotation keeps earned charges without refilling the meter', () => {
  const b = arena()
  assert.ok(b.rotate())
  assert.deepEqual(b.gates, [2, 0, 1])
  assert.ok(b.rotate())
  assert.ok(b.rotate())
  for (let n = 0; n < 4; n++) b.launch(-3.4, gateZ, 1, false)
  b.step(1 / 60)
  assert.equal(b.friends.length, 13)
  assert.equal(b.charge, 0)
  assert.ok(b.rotate())
  assert.ok(b.rotate())
  assert.equal(b.charge,0)
  for (let n = 0; n < 240; n++) b.step(1 / 60)
  assert.ok(b.charge >= 2)
  assert.ok(b.rotate())
})

test('Harvest and berry bushes pay only during play and defenders can be sold', () => {
  const b = arena()
  assert.ok(b.build(1, 3))
  assert.ok(b.sell(1))
  assert.equal(b.berries, 12)
  assert.ok(b.build(1, 3))
  assert.equal(b.berries, 8)
  for (let n = 0; n < 3; n++) b.launch(0, gateZ, 1, false)
  b.step(1 / 60)
  assert.equal(b.berries, 10)
  for (let n = 0; n < 280; n++) b.step(1 / 60)
  assert.equal(b.berries, 11)
  assert.equal(b.build(1, 0), false)
  assert.ok(b.sell(1))
  assert.equal(b.berries, 13)
  assert.equal(b.sell(1), false)
})

test('armor resists normal runners, while Boom ignores it and hits nearby enemies', () => {
  const b = arena()
  b.invade(3.4, 3, 3.9)
  b.invade(3.4, 0, 3)
  b.strike(b.foes[0], 1)
  assert.equal(b.foes[0].hp, 2.5)
  b.launch(3.4, gateZ, 1, false)
  b.step(1 / 60)
  assert.equal(b.foes.length, 1)
  assert.ok(b.foes[0].hp < 1)
})

test('a chilled pack takes more splash damage than an unchilled pack in the neighboring lane', () => {
  const damage = (chilled) => {
    const b = arena()
    b.invade(-3.4, 2, -2.1)
    b.invade(-3.2, 2, -2.5)
    if (chilled) b.foes[1].slow = 1
    assert.ok(b.build(4, 4))
    b.step(1 / 60)
    return b.foes[1].max - b.foes[1].hp
  }
  assert.ok(damage(true) > damage(false))
})

test('defenders block their lane, take damage and break, but gliders vault the first defense', () => {
  const b = arena()
  b.build(0, 3)
  b.invade(-3.4, 2, -4.6)
  const glider = arena()
  glider.build(0, 2)
  glider.invade(-3.4, 4, -4.6)
  for (let n = 0; n < 45; n++) {
    b.step(1 / 60)
    glider.step(1 / 60)
  }
  assert.equal(b.foes[0].z, -4.6)
  assert.ok(glider.foes[0].z > -3.75)
  assert.equal(glider.towers[0].hp, glider.towers[0].max)
  for (let n = 0; n < 30; n++) b.step(1 / 60)
  assert.equal(b.towers[0].rank, 0)
  assert.ok(b.foes[0].z > -4.6)
})

test('star plots give a free rank and the wave break waits for exactly one bonus pick', () => {
  const b = arena({ stage: 2 })
  const slot = b.towers.findIndex((t) => t.gold)
  assert.ok(b.build(slot, 0))
  assert.equal(b.towers[slot].rank, 2)
  b.waveTime = b.plan.duration
  b.step(1 / 60)
  assert.equal(b.wave, 2)
  assert.equal(new Set(b.picks).size, 3)
  const time = b.time
  b.step(4)
  assert.equal(b.time, time)
  assert.equal(b.power(), false)
  assert.equal(b.pick(300), false)
  const id = b.picks[1]
  assert.equal(b.pick(id), true)
  assert.equal(b.pick(id), false)
  assert.equal(b.perks.size, 1)
})

test('boss support arrives once and the forecast tracks the actual scheduled lane counts', () => {
  const b = new Battle({ ...freshSave(), stage: 11 }, 5)
  const counts = [0, 0, 0]
  for (const g of b.plan.groups) for (const unit of g.units) counts[unit.lane]++
  assert.deepEqual(
    b.plan.totals.map((t) => t.count),
    counts,
  )
  for (const [i, total] of b.plan.totals.entries()) {
    for (const [kind, n] of total.counts.entries())
      assert.equal(
        n,
        b.plan.groups.flatMap((g) => g.units).filter((u) => u.kind === kind && u.lane === i).length,
      )
  }
  b.invade(0.4, 5, -3)
  const boss = b.foes[0]
  b.hit(boss, boss.max * 0.6)
  b.hit(boss, 1)
  assert.equal(b.foes.length, 3)
  assert.equal(b.foes[1].kind, 4)
  assert.notEqual(b.foes[1].lane, b.foes[2].lane)
})
