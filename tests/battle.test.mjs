import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, gateZ } from '../src/battle.ts'
import { freshSave, heroes, load, reward, stages, store, unlocked } from '../src/progress.ts'
import { simulate } from './balance.mjs'

function arena(options = {}) {
  const b = new Battle({ ...freshSave(), ...options })
  b.foes = []
  b.spawnTimer = 100
  b.hatchTimer = 100
  return b
}

test('the first gate makes three hatchlings and does not recursively multiply them', () => {
  const b = arena()
  b.launch(b.gates[0].x, gateZ + 0.01, 1, false)
  for (let i = 0; i < 20; i++) b.step(1 / 60)
  assert.equal(b.friends.length, 3)
  assert.ok(b.friends.every((d) => d.crossed))
  b.launch(0, gateZ + 0.01, 1, false)
  b.step(1 / 60)
  assert.equal(b.friends.length, 4)
})

test('building, upgrading, spending limits, range and ice splash', () => {
  const b = arena()
  assert.ok(b.build(0, 1))
  assert.equal(b.berries, 0)
  assert.equal(b.build(1, 0), false)
  b.berries = 12
  assert.ok(b.build(0, 1))
  assert.ok(b.build(0, 1))
  assert.equal(b.build(0, 1), false)
  assert.equal(b.berries, 0)
  b.invade(-2, 2, -4)
  b.invade(-2.4, 2, -4)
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
    if (i === 0) assert.ok(b.foes[0].z < -1.9 && b.foes[0].hp === b.foes[0].max - 2)
    if (i === 1) assert.equal(b.friends[0].hp, 3)
    if (i === 2) assert.equal(b.foes[0].z, 0)
    if (i === 3) assert.ok(b.hatchTimer < 0.2)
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

test('an unattended nest loses and a player steering alone can clear the tutorial', () => {
  assert.equal(simulate(0, 1, 'idle').result, 'lost')
  assert.equal(simulate(0, 1, 'aim').result, 'won')
  assert.equal(simulate(7, 1, 'aim').result, 'lost')
})

test('every stage can be cleared in Chill, Classic and Wild with obtainable upgrades', () => {
  for (const [i, name] of stages.entries()) {
    assert.equal(simulate(i, 0, 'sweep', 0, 0).result, 'won', name + ' on Chill')
    assert.equal(simulate(i, 1, 'track').result, 'won', name + ' on Classic')
    assert.equal(simulate(i, 2, 'track', i >= 5 ? 2 : 0, 4).result, 'won', name + ' on Wild')
  }
})
