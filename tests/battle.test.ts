import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, rankPrice } from '../src/battle'
import { finish, type Save } from '../src/progress'
import { levels, dist, p, nearest, roster } from '../src/levels'

const tick = (b: Battle, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) b.tick(1 / 30)
}

test('both trails reach the hatchery and each stump has a useful target', () => {
  for (const level of levels) {
    assert.equal(level.waves.length, 8)
    assert.ok(dist(level.paths[0].pts.at(-1)!, level.paths[1].pts.at(-1)!) < 0.11)
    for (const o of level.sites) {
      const d = nearest(level, o).distance
      assert.ok(d >= 1.51 && d + 0.38 < roster[5].range, level.name + ' ' + JSON.stringify(o) + ' at ' + d)
    }
    for (const wave of level.waves) {
      assert.equal(new Set(wave.spawns.map((s) => s.lane)).size, 2)
      assert.ok(wave.spawns.every((s, i) => !i || s.t >= wave.spawns[i - 1].t))
    }
  }
})

test('transactions are atomic, stumps exclusive, and setup reversible', () => {
  const b = new Battle()
  const s = b.build(0, 1)!
  assert.equal(b.berries, 100)
  assert.equal(b.dinos.filter((d) => d.squad === s).length, 3)
  assert.equal(b.build(0, 3), undefined)
  assert.equal(b.build(3, 6), undefined)
  const cost = rankPrice(s)
  assert.ok(b.upgrade(s))
  assert.equal(b.berries, 100 - cost)
  assert.ok(!b.upgrade(s))
  assert.equal(b.build(3, 3), undefined)
  b.sell(s)
  b.sell(s)
  assert.equal(b.berries, 150)
  assert.equal(b.dinos.length, 2)
  b.start()
  b.sell(b.build(0, 1)!)
  assert.equal(b.berries, 132)
  assert.ok(!b.upgrade(s))
})

test('a squad accepts move orders, focuses a raider and returns from a rally', () => {
  const b = new Battle()
  const s = b.build(1, 1)!
  const dest = b.level.paths[1].at(8)
  b.move(s, dest)
  tick(b, 4)
  const members = b.dinos.filter((d) => d.squad === s)
  assert.ok(members.every((d) => dist(dest, d) < 1.05))
  b.start()
  tick(b, 1.2)
  const target = b.enemies[1]
  assert.ok(b.use('rally', target, target))
  assert.equal(b.use('rally', p(0, 0)), false)
  tick(b, 0.2)
  assert.ok(members.every((d) => d.target === target))
  tick(b, 6)
  assert.equal(b.order, undefined)
  assert.deepEqual(s.post, dest)
  assert.ok(b.rally > 0)
})

test('meteor is targeted, delayed and cannot be spammed', () => {
  const b = new Battle()
  assert.ok(!b.use('meteor', p(0, 0)))
  b.start()
  tick(b, 2)
  const target = b.enemies[0]
  assert.ok(b.use('meteor', target))
  assert.ok(!b.use('meteor', target))
  tick(b, 0.4)
  assert.equal(target.hp, target.max)
  tick(b, 0.35)
  assert.ok(target.hp <= 0)
  assert.ok(b.berries > 150)
  assert.ok(b.effects.some((f) => f.type === 'meteor'))
})

test('the star action is shared and expires on the gameplay clock', () => {
  const b = new Battle()
  const squad = b.build(0, 0)!
  b.start()
  assert.ok(b.skill(squad))
  assert.equal(b.boost, squad)
  assert.ok(!b.skill(b.squads[1]))
  tick(b, 5.1)
  assert.equal(b.boost, undefined)
  assert.ok(!b.skill(squad))
  tick(b, 13)
  assert.equal(b.skillCooldown, 0)
})

test('level-specific hazards, heroes and enemy kinds are active', () => {
  const lava = new Battle(1)
  const bay = new Battle(2)
  lava.start()
  bay.start()
  tick(lava, 6.1)
  tick(bay, 6.1)
  assert.ok(lava.effects.some((e) => e.type === 'vent'))
  assert.ok(bay.effects.some((e) => e.type === 'tide'))
  assert.ok(bay.effects.some((e) => e.type === 'heal'))
  assert.ok(lava.level.waves[1].spawns.some((e) => e.kind === 'glider'))
  assert.ok(bay.level.waves[1].spawns.some((e) => e.kind === 'healer'))
  const trike = bay.dinos[0]
  trike.hp = 1
  assert.ok(bay.skill(bay.squads[1]))
  assert.equal(trike.hp, trike.max)
})

test('the wave timer advances automatically and calling early pays a bonus', () => {
  const b = new Battle()
  b.build(0, 1)
  b.build(2, 0)
  b.start()
  for (let i = 0; i < 1600 && b.state === 'fight'; i++) b.tick(1 / 30)
  assert.equal(b.state, 'break')
  const score = b.score
  b.start()
  assert.equal(b.score, score + 50)
  assert.equal(b.wave, 1)
  tick(b, 50)
  assert.ok(b.wave >= 2)
})

// Run the same shopping order and spawn scripts with and without commands.
function round(map: number, active: boolean, build = true) {
  const b = new Battle(map, map * 2)
  const plan = [
    '00',
    '21',
    '34',
    '43',
    '52',
    '61',
    '11',
    '21',
    '31',
    '51',
    '41',
    '01',
    '11',
    '61',
    '31',
    '21',
  ]
  let ticks = 0
  b.start()
  for (; !b.done && ticks < 30 * 330; ticks++) {
    if (ticks % 10 === 0) {
      if (build && plan.length) {
        const [site, type] = plan[0].split('').map(Number)
        const s = b.squads.find((s) => s.site === site)
        if (s ? b.upgrade(s) : b.build(site, type)) plan.shift()
      }
      if (active && b.state === 'fight') {
        const live = b.enemies.filter((e) => e.hp > 0).sort((a, b) => a.left - b.left)
        const target = live.find((e) => e.kind === 'boss') ?? live[0]
        const pack = live.find((e) => live.filter((o) => dist(o, e) < 3).length >= 4)
        if (target && (target.left < 5 || live.length >= 5)) b.use('rally', target, target)
        if (pack || live[0]?.left < 3.7) b.use('meteor', pack ?? live[0])
      }
    }
    b.tick(1 / 30)
    b.effects.length = 0
  }
  return { b, seconds: ticks / 30 }
}
test('the opening guards alone cannot win, and active commands matter', () => {
  const empty = round(0, false, false)
  const idle = round(0, false)
  const active = round(0, true)
  assert.equal(empty.b.state, 'lost')
  assert.ok(idle.b.wave > empty.b.wave)
  assert.ok(active.b.life > idle.b.life)
  assert.equal(active.b.state, 'won')
})
for (const [i, level] of levels.entries())
  test(level.name + ' is winnable in 3–5 minutes without skipping breaks', () => {
    const { b, seconds } = round(i, true)
    assert.equal(b.state, 'won')
    assert.equal(b.wave, 7)
    assert.ok(seconds >= 180 && seconds <= 300, 'duration ' + seconds)
    assert.ok(b.stars >= 1)
    const save: Save = { records: levels.map(() => ({ best: 0, stars: 0 })), silent: false, level: 0, hat: 0 }
    assert.ok(finish(b, save).high)
    const score = b.score
    finish(new Battle(i), save)
    assert.equal(save.records[i].best, score)
    assert.equal(save.records[i].stars, b.stars)
    assert.equal(save.hat, 1)
  })

test('Pip can bop a crowd, cannot spend berries or fire a fourth shot, and recharges during play', () => {
  const b = new Battle()
  b.start()
  tick(b, 2)
  const target = b.enemies[2]
  const near = b.enemies[4]
  const other = b.enemies[1]
  assert.ok(dist(target, near) < 1.55)
  assert.ok(b.bop(target))
  assert.equal(b.charge, 0)
  tick(b, 0.42)
  assert.equal(target.hp, 13)
  assert.ok(near.hp > 13 && near.hp < near.max)
  assert.equal(other.hp, other.max)
  assert.equal(b.charge, 2)
  assert.equal(b.bopHits, 2)
  assert.ok(b.effects.some((e) => e.type === 'bop' && e.value === 2))
  assert.equal(b.berries, 150)
  assert.ok(b.bop(target))
  assert.ok(b.bop(other))
  assert.ok(!b.bop(near))
  assert.ok(!b.stampede())
  tick(b, 2.15)
  assert.ok(b.ammo >= 1 && b.ammo < 2)
  assert.ok(!b.bop(target))
  assert.ok(b.bop(other))
  assert.equal(b.rally, 0)
})

test('a stampede hits both lanes, spends a full meter, and only hits each raider once', () => {
  const b = new Battle()
  b.start()
  tick(b, 3)
  const leads = [b.enemies[0], b.enemies[1]]
  for (const e of leads) e.hp = e.max = 100
  b.charge = b.chargeGoal
  assert.ok(b.stampede())
  assert.equal(b.charge, 0)
  assert.ok(!b.stampede())
  tick(b, 0.5)
  for (const e of leads) assert.equal(e.hp, 100)
  tick(b, 2.35)
  assert.equal(b.run, 0)
  for (const e of leads) {
    assert.ok(e.stamped)
    assert.equal(e.hp, 69)
  }
  assert.equal(b.stampedes, 1)
})

test('wave rewards are exclusive and last for one round', () => {
  const b = new Battle()
  assert.ok(!b.choose('herd'))
  b.state = 'break'
  b.wave = 1
  b.charge = 9
  assert.ok(!b.choose('rescue'))
  assert.ok(b.choose('herd'))
  assert.equal(b.charge, 6)
  assert.equal(b.chargeGoal, 6)
  assert.ok(!b.choose('ice'))
  b.wave = 4
  assert.ok(b.choose('rescue'))
  assert.equal(b.shields, 3)
  b.start()
  tick(b, 0.1)
  const raider = b.enemies[0]
  raider.s = b.level.paths[raider.lane].length - 0.005
  tick(b, 0.1)
  assert.ok(raider.hp <= 0)
  assert.equal(b.shields, 2)
  assert.equal(b.life, 20)
  assert.equal(new Battle().perks.size, 0)
})

test('Diggers pop out behind the pack and a timed bop cancels the king’s roar', () => {
  const b = new Battle()
  b.wave = 7
  b.start()
  tick(b, 3.5)
  const boss = b.enemies.find((e) => e.kind === 'boss')!
  assert.ok(boss.roar < 2.5)
  assert.ok(b.bop(boss))
  tick(b, 0.9)
  assert.ok(boss.stun > 0)
  assert.ok(b.effects.some((e) => e.type === 'silence'))
  assert.ok(!b.effects.some((e) => e.type === 'roar'))
  for (let i = 0; i < 600 && !b.enemies.some((e) => e.kind === 'digger'); i++) b.tick(1 / 30)
  assert.ok(b.effects.some((e) => e.type === 'dig'))
  const mole = b.enemies.find((e) => e.kind === 'digger')!
  assert.ok(mole.left <= 10.5 && mole.s > 8)
})

test('a direct last-second save refunds a bop and awards bonus points', () => {
  const b = new Battle()
  b.start()
  tick(b, 0.1)
  const e = b.enemies[0]
  const path = b.level.paths[e.lane]
  e.s = path.length - 1.32
  e.left = 1.32
  e.hp = 12
  Object.assign(e, path.at(e.s))
  b.dinos.forEach((d) => (d.stun = 1))
  b.ammo = 1
  assert.ok(b.bop(e))
  tick(b, 0.33)
  assert.ok(e.hp <= 0)
  assert.equal(b.saves, 1)
  assert.ok(b.ammo >= 1)
  assert.equal(b.life, 20)
  assert.equal(b.score, 30 + 5 + 50)
})
