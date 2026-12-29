import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Battle,
  BOSS_WARNING,
  rankPrice,
  CHARGE,
  EGGS,
  NEST_HP,
  DASH,
  LAST_BEND,
  RAID_LIMIT,
} from '../src/battle'
import { finish, read, write, catalog } from '../src/progress'
import { EVENT_WARNING } from '../src/surprises'
import { bosses, isBoss, levels, levelForRun, dist, p, nearest, roster, starter } from '../src/levels'

const tick = (b: Battle, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) b.tick(1 / 30)
}

test('both trails reach the hatchery and each stump has a useful target', () => {
  for (const level of levels) {
    assert.equal(level.waves.length, 8)
    for (const path of level.paths) assert.ok(dist(path.pts.at(-1)!, level.home) < 1.55)
    for (const zone of level.zones) assert.ok(nearest(level, zone).distance < 0.13)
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

test('only the jungle trails merge, the volcano has separate lanes and the bay crosses once', () => {
  const close = (map: number) => {
    const [a, b] = levels[map].paths
    return a.pts.filter((p) => b.pts.some((q) => dist(p, q) < 0.14))
  }
  assert.ok(close(0).length > 55)
  assert.equal(close(1).length, 0)
  const overlap = close(2)
  assert.ok(overlap.length > 0 && overlap.every((p) => dist(p, { x: 0, z: -0.69 }) < 0.35))
  assert.ok(levels[2].paths.every((path) => path.at(0).x * path.pts.at(-1)!.x < 0))
})

test('stolen eggs match the breach size, respect shields and never go below zero', () => {
  const b = new Battle()
  assert.equal(b.eggs, EGGS)
  b.start()
  tick(b, 0.12)
  const breach = (kind: 'grub' | 'bull' | 'boss') => {
    const e = b.enemies[0]
    e.kind = kind
    e.charge = -1 // A Bonehead has already used its charge by the end of the trail.
    e.s = b.level.paths[e.lane].length - 0.01
    b.tick(1 / 30)
  }
  b.shields = 1
  breach('grub')
  assert.equal(b.eggs, EGGS)
  tick(b, 0.7)
  breach('grub')
  assert.equal(b.eggs, EGGS - 1)
  tick(b, 1)
  breach('bull')
  assert.equal(b.eggs, EGGS - 3)
  assert.equal(b.lastThief, 'bull')
  b.eggs = 2
  breach('boss')
  assert.equal(b.eggs, 0)
  assert.equal(b.state, 'lost')
  assert.deepEqual(
    b.effects.filter((f) => f.type === 'stolen').map((f) => f.value),
    [1, 2, 2],
  )
})

test('a Tricera intercepts a telegraphed charge and bowls over the trailing raider once', () => {
  const b = new Battle()
  b.level = {
    ...b.level,
    waves: [
      {
        ...b.current,
        spawns: [
          { kind: 'bull', lane: 0, t: 0 },
          { kind: 'grub', lane: 0, t: 2.9 },
        ],
      },
    ],
  }
  b.start()
  tick(b, 1.65)
  const bull = b.enemies[0]
  assert.ok(bull.charge > DASH)
  const start = bull.s
  tick(b, 0.6)
  assert.equal(bull.s, start)
  tick(b, 1.1)
  assert.ok(bull.charge > 0 && bull.charge < DASH && bull.s > start)
  const grunt = b.enemies[1]
  assert.ok(grunt.s < bull.s && bull.s - grunt.s <= 3.25)
  const guard = b.dinos[0]
  const ahead = b.level.paths[0].at(bull.s + 0.92)
  guard.squad.post = ahead
  Object.assign(guard, ahead, { timer: 10 })
  const contact = bull.s
  tick(b, 0.2)
  assert.ok(bull.s < contact && bull.stun > 0 && grunt.stun > 0)
  assert.ok(guard.hp === guard.max && grunt.hp < grunt.max)
  tick(b, 4)
  assert.equal(b.effects.filter((e) => e.type === 'bonk').length, 1)
})

test('the tracker ignores a defeated raider and a last-bend stop counts once', () => {
  const b = new Battle(1)
  b.start()
  tick(b, 0.2)
  const [a, c] = b.enemies
  const path = b.level.paths[c.lane]
  c.left = LAST_BEND / 2
  c.s = path.length - c.left
  Object.assign(c, path.at(c.s))
  assert.equal(b.leader, c)
  b.shots.push({ to: c, origin: c, damage: c.hp, time: 0, life: 1 })
  tick(b, 0.1)
  assert.equal(b.leader, a)
  assert.equal(b.eggs, EGGS)
  assert.equal(b.saves, 1)
  assert.equal(b.effects.filter((f) => f.type === 'save').length, 1)
  assert.ok(b.drops[0].from && dist(b.drops[0], c) > 1)
})

test('crowded entrances wait without skipping or bunching the rest of the wave', () => {
  const b = new Battle()
  b.dinos = []
  b.level = {
    ...b.level,
    waves: [
      { ...b.current, spawns: Array.from({ length: 10 }, (_, i) => ({ lane: i % 2, t: i, kind: 'grub' })) },
    ],
  }
  b.start()
  tick(b, 10)
  assert.equal(b.enemies.length, RAID_LIMIT)
  const paused = b.clock
  tick(b, 0.5)
  assert.equal(b.clock, paused)
  b.enemies.splice(0, 3)
  for (let i = 0; i < 60 && b.sent === RAID_LIMIT; i++) b.tick(1 / 30)
  assert.equal(b.sent, 9)
  tick(b, 0.5)
  assert.equal(b.sent, 9)
  tick(b, 0.5)
  assert.equal(b.sent, 10)
})

test('a full herd shares a rally point without piling into a single body', () => {
  const b = new Battle()
  b.berries = 2000
  b.level = { ...b.level, waves: [{ ...b.current, spawns: [{ lane: 0, t: 90, kind: 'grub' }] }] }
  for (let i = 0; i < 7; i++) b.build(i, 1)
  b.start()
  tick(b, 14)
  b.rallyAt(b.level.guards[1])
  tick(b, 5)
  assert.equal(b.size, 23)
  let contacts = 0,
    deep = 0
  for (const d of b.dinos)
    for (const other of b.dinos) {
      if (d.id >= other.id) continue
      const ratio = dist(d, other) / (d.radius + other.radius)
      if (ratio < 1.2) contacts++
      if (ratio < 0.65) deep++
    }
  assert.ok(contacts >= b.size)
  assert.ok(deep / contacts < 0.05, deep + ' deep overlaps in ' + contacts + ' contacts')
})

test('transactions are atomic, stumps exclusive, and setup reversible', () => {
  const b = new Battle()
  const s = b.build(0, 1)!
  assert.equal(b.berries, 100)
  assert.equal(b.dinos.filter((d) => d.squad === s).length, 2)
  assert.equal(b.build(0, 0), undefined)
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
  assert.equal(b.hatched, 0)
  b.start()
  b.sell(b.build(0, 1)!)
  assert.equal(b.berries, 132)
  assert.equal(b.hatched, 2)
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
  assert.ok(b.rallyAt(target, target))
  assert.equal(b.rallyAt(p(0, 0)), false)
  tick(b, 0.2)
  assert.ok(members.every((d) => d.target === target))
  tick(b, 6)
  assert.equal(b.order, undefined)
  assert.deepEqual(s.post, dest)
  assert.ok(b.rally > 0)
})

test('each nest grows on its own schedule, pauses at capacity and replaces tired dinos', () => {
  const b = new Battle(),
    s = b.build(0, 1)!
  // Isolate the nursery clock from combat losses by delaying the first arrival.
  b.level = { ...b.level, waves: [{ ...b.current, spawns: [{ lane: 0, t: 45, kind: 'grub' }] }] }
  assert.equal(b.count(s), 2)
  tick(b, 7)
  assert.equal(b.count(s), 2)
  b.start()
  tick(b, 2.95)
  assert.equal(b.count(s), 2)
  tick(b, 0.1)
  assert.equal(b.count(s), 3)
  tick(b, 6)
  assert.equal(b.count(s), 3)
  const unit = b.dinos.find((d) => d.squad === s)!
  unit.hp = 0
  unit.down = 0.54
  tick(b, 1.25)
  assert.equal(b.count(s), 2)
  assert.ok(!b.dinos.includes(unit))
  tick(b, 1.9)
  assert.equal(b.count(s), 3)
  const last = b.period(s.type, 1)
  const survivor = b.dinos.find((d) => d.squad === s)!
  survivor.hp = 1
  assert.ok(b.upgrade(s))
  assert.ok(b.period(s.type, s.rank) < last)
  assert.equal(b.count(s), 3)
  assert.equal(survivor.hp, survivor.max)
  assert.equal(survivor.max, roster[s.type].hp * (1 + NEST_HP))
  b.sell(s)
  tick(b, 4)
  assert.equal(b.count(s), 0)
})
test('berries have to be picked up, cannot be double-spent and can pay for nest upgrades', () => {
  const b = new Battle()
  const s = b.build(0, 1)!
  b.build(2, 0)
  b.start()
  tick(b, 10)
  assert.ok(b.kills > 0 && b.drops.length > 0)
  assert.equal(b.berries, 35)
  assert.equal(b.upgrade(s), false)
  for (const drop of [...b.drops]) {
    const before: number = b.berries
    assert.ok(b.collect(drop))
    assert.ok(!b.collect(drop))
    assert.equal(b.berries, before + drop.value)
  }
  assert.equal(b.collected, b.charge)
  assert.ok(b.upgrade(s))
  assert.equal(s.rank, 2)
})
test('a Berry bush sacrifices a build spot to grow fruit, which can expire', () => {
  const b = new Battle(0, 0, [0, 1, 8])
  const s = b.build(5, 8)!
  b.start()
  tick(b, 11.94)
  assert.equal(b.drops.length, 0)
  tick(b, 0.13)
  const fruit = b.drops.find((d) => dist(d, b.level.sites[5]) < 0.1)!
  assert.equal(fruit.value, 9)
  b.sell(s)
  tick(b, 15.25)
  assert.ok(!b.collect(fruit))
})
test('late-game nests respect individual capacities, perks and the third upgrade tier', () => {
  const b = new Battle(2, 4, [0, 1, 6])
  b.berries = 2000
  b.state = 'break'
  b.wave = 1
  assert.ok(b.discover(7))
  b.wave = 3
  assert.ok(b.discover(2))
  b.wave = 5
  assert.ok(b.discover(3))
  assert.ok(b.perks.has('bite'))
  const nests = b.deck.map((type, i) => b.build(i, type)!)
  b.wait = 45
  for (const s of nests) {
    assert.equal(roster[s.type].cap, s.type === 1 ? 3 : 2)
    assert.ok(b.upgrade(s))
    assert.ok(b.upgrade(s))
    assert.ok(!b.upgrade(s))
    assert.ok(b.period(s.type, 3) < b.period(s.type, 2))
  }
  tick(b, 30)
  for (const s of nests) assert.equal(b.count(s), roster[s.type].cap)
})
test('each run starts with three and pauses for a single new card every two waves', () => {
  const b = new Battle()
  assert.deepEqual(b.deck, starter)
  assert.deepEqual(b.nextPicks, [2, 4, 6])
  assert.ok(!b.build(0, 3))
  assert.ok(!b.discover(3))
  b.state = 'break'
  for (let i = 0; i < 7; i++) {
    b.wave = i
    if (i % 2 === 0) {
      assert.deepEqual(b.eggOptions, [])
      continue
    }
    const offers = b.eggOptions
    assert.ok(offers.length >= 2 && offers.every((type) => !b.deck.includes(type)))
    const before = b.seconds
    tick(b, 20)
    b.start()
    assert.equal(b.seconds, before)
    assert.equal(b.state, 'break')
    assert.ok(b.discover(offers[i === 5 ? 1 : 0]))
    assert.ok(!b.discover(offers[1]))
    assert.equal(b.eggOptions.length, 0)
  }
  assert.equal(b.shields, 3)
  assert.equal(b.deck.length, 6)
  assert.equal(new Set(b.deck).size, 6)
  const replay = new Battle(0, 3, b.deck, b.deck)
  assert.equal(replay.deck.length, 3)
  assert.equal(replay.perks.size, 0)
})
test('the lineup and new discoveries survive reload and migrate older campaign progress', () => {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k),
      setItem: (k: string, v: string) => data.set(k, v),
    },
  })
  try {
    const save = read()
    save.found.push(3)
    save.records[0].wins = 3
    save.opening = [0, 3, 4]
    assert.ok(write(save))
    assert.deepEqual(read().opening, [0, 3, 4])
    assert.ok(catalog(read()).includes(3))
    assert.equal(read().records[0].wins, 3)
    data.set(
      'dino-defenders-v1',
      JSON.stringify({ records: [{ stars: 2, best: 300 }], deck: [1, 1, 7, 70, 5] }),
    )
    const migrated = read()
    assert.ok(catalog(migrated).includes(6))
    assert.ok(!catalog(migrated).includes(7))
    assert.deepEqual(migrated.opening, [1, 5, 0])
    assert.equal(catalog(migrated).length, 8)
    assert.equal(migrated.records[0].best, 300)
    assert.equal(migrated.records[0].wins, 0)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
test('species upgrades, both hazards, healers and flyers stay distinct', () => {
  const lava = new Battle(1),
    bay = new Battle(2)
  lava.start()
  bay.start()
  const guard = bay.dinos[1]
  guard.hp = 1
  tick(lava, 6.1)
  tick(bay, 4.1)
  assert.ok(guard.hp > 1)
  tick(bay, 2.0)
  assert.ok(lava.effects.some((f) => f.type === 'vent'))
  assert.ok(bay.effects.some((f) => f.type === 'tide'))
  assert.ok(bay.effects.some((f) => f.type === 'heal'))
  assert.ok(lava.level.waves[1].spawns.some((s) => s.kind === 'glider'))
  assert.ok(bay.level.waves[1].spawns.some((s) => s.kind === 'healer'))
})
test('each island previews its own boss and offers the missing counter by wave six', () => {
  assert.equal(new Set(levels.map((l) => l.boss)).size, 3)
  for (const [map, level] of levels.entries()) {
    const { name, weak } = bosses[level.boss]
    const b = new Battle(map, 0, [0, 1, 8])
    assert.equal(b.level.waves[7].name, name)
    const arrivals = b.level.waves.flatMap((w) => w.spawns.filter((s) => isBoss(s.kind)))
    assert.equal(arrivals.length, 1)
    assert.equal(arrivals[0].kind, level.boss)
    b.state = 'break'
    for (const wave of [1, 3]) {
      b.wave = wave
      assert.ok(b.discover(b.eggOptions.find((i) => i !== weak)!))
    }
    b.wave = 5
    assert.ok(!b.deck.includes(weak))
    assert.ok(b.eggOptions.includes(weak))
    assert.ok(b.discover(weak))
  }
})

// Stage just the final visitor on a quiet piece of trail. Keep the actual
// attack, movement, collision, damage and animation clocks running.
function encounter(map: number) {
  const b = new Battle(map, 0, [0, 3, 2])
  b.wave = 7
  b.level = {
    ...b.level,
    waves: b.level.waves.map((w, i) =>
      i === 7 ? { ...w, spawns: [{ lane: 0, t: 0, kind: b.level.boss }] } : w,
    ),
  }
  b.start()
  tick(b, 1 / 30)
  const e = b.boss!
  const path = b.level.paths[0]
  Object.assign(e, path.at(5), { s: 5, left: path.length - 5, offset: 0, timer: 12 })
  return { b, e, path }
}

test('weaknesses double only the matching hits from Seed pods, Pteras and Ankylos', () => {
  for (const map of [0, 1, 2]) {
    const { b, e, path } = encounter(map)
    b.shots.push({ origin: e, to: e, damage: 10, time: 0, life: 1 })
    tick(b, 1 / 30)
    assert.equal(e.max - e.hp, map === 0 ? 20 : 10)
    const type = map === 2 ? 2 : 3
    const squad = b.build(0, type)!
    const d = b.dinos.find((d) => d.squad === squad)!
    squad.post = path.at(e.s)
    Object.assign(d, squad.post, { timer: 0, born: 0 })
    const before = e.hp
    tick(b, 1 / 30)
    assert.ok(Math.abs(before - e.hp - roster[type].power * (map === 0 ? 1 : 2)) < 0.001)
  }
})

test('King Chomp warns, sneezes and sends nearby defenders tumbling away', () => {
  const { b, e, path } = encounter(0)
  e.skill = BOSS_WARNING + 0.01
  const [guard, far] = b.dinos
  guard.squad.post = path.at(6)
  Object.assign(guard, guard.squad.post, { timer: 8 })
  tick(b, 1 / 30)
  assert.ok(b.effects.some((f) => f.type === 'inhale'))
  assert.ok(!guard.stun)
  tick(b, 1.8)
  const gap = dist(guard, e)
  assert.ok(guard.toss && guard.stun)
  assert.ok(!far.toss)
  tick(b, 0.53)
  assert.ok(dist(guard, e) > gap + 1)
  assert.equal(b.effects.filter((f) => f.type === 'sneeze').length, 1)
})

test('Magma Max lands inside his warning ring and spares flyers and Stegos', () => {
  const { b, e, path } = encounter(1)
  const ptera = b.build(0, 3)!
  const landing = path.at(e.s + 2.1)
  for (const d of b.dinos) {
    d.squad.post = landing
    Object.assign(d, landing, { born: 0, timer: 12 })
  }
  e.skill = BOSS_WARNING
  tick(b, 1.3)
  assert.ok(e.leap && e.s > e.leap.from && e.s < e.leap.to)
  assert.ok(b.dinos.every((d) => !d.stun))
  tick(b, 0.5)
  assert.equal(e.leap, undefined)
  assert.ok(dist(e, landing) < 0.22)
  assert.ok(b.dinos[0].toss)
  assert.equal(b.dinos[1].squad.type, 6)
  assert.ok(!b.dinos[1].stun && !b.dinos.find((d) => d.squad === ptera)!.stun)
  assert.equal(b.effects.filter((f) => f.type === 'slam').length, 1)
})

test('Captain Splash traps nearby dinos, an Ankylo pops its bubble immediately and the others recover', () => {
  const { b, e, path } = encounter(2)
  b.build(0, 2)
  for (const d of b.dinos) {
    d.squad.post = path.at(e.s + 1)
    Object.assign(d, d.squad.post, { born: 0, timer: 12 })
  }
  e.skill = 0.03
  tick(b, 1 / 30)
  const [a, buddy, ankylo] = b.dinos
  assert.ok(a.bubble && buddy.bubble && a.stun && buddy.stun)
  assert.ok(!ankylo.bubble && !ankylo.stun)
  const pops = () => b.effects.filter((f) => f.type === 'popBubble').length
  assert.equal(pops(), 1)
  tick(b, 2)
  assert.ok(b.dinos.every((d) => !d.bubble && !d.stun))
  assert.equal(pops(), 3)
})

test('island surprises warn before contact, affect both teams once and leave flyers alone', () => {
  for (const [map, level] of levels.entries()) {
    const b = new Battle(map, 0, [0, 1, 3])
    for (let wins = 0; wins < 4; wins++) {
      const lineup = levelForRun(map, wins)
      assert.deepEqual(
        lineup.waves.flatMap((w, i) => (w.surprise ? [i + 1] : [])),
        [3, 5, 7],
      )
    }
    b.wave = 2
    b.level = {
      ...level,
      waves: level.waves.map((w, i) =>
        i === 2
          ? {
              ...w,
              spawns: [
                { lane: 0, kind: 'bull', t: 0 },
                { lane: 1, kind: 'glider', t: 0 },
              ],
            }
          : w,
      ),
    }
    b.start()
    const event = b.surprise!
    assert.ok(!event.visible)
    event.age = -EVENT_WARNING - 0.01
    tick(b, 1 / 30)
    assert.ok(b.effects.some((f) => f.type === 'rumble'))
    assert.ok(event.announcing && event.hit.size === 0)
    const [ground, flyer] = b.enemies
    const [guard, other] = b.dinos
    Object.assign(other, map === 1 ? event.center : b.level.home)
    const ptera = b.build(0, 3)!
    const airborne = b.dinos.find((d) => d.squad === ptera)!
    for (const a of [ground, flyer, guard, airborne]) Object.assign(a, event.center, { born: 0, timer: 10 })
    event.age = -0.01
    tick(b, 1 / 30)
    assert.deepEqual(event.hit, new Set([ground.id, guard.id]))
    assert.ok(ground.hp < ground.max && guard.toss)
    assert.equal(guard.wet, map === 2)
    assert.equal(ground.slow > 0, map === 2)
    assert.ok(flyer.hp === flyer.max && !airborne.stun && !airborne.wet)
    const hp = ground.hp
    for (const a of [ground, guard]) Object.assign(a, event.center)
    tick(b, 1 / 30)
    assert.equal(ground.hp, hp)
    tick(b, event.duration + 0.1)
    assert.equal(b.surprise, undefined)
    assert.ok(!guard.wet)
  }
})

test('two Raptors share a victory hop and can immediately attack the next raider', () => {
  const b = new Battle()
  const nest = b.build(0, 1)!
  const pack = b.dinos.filter((d) => d.squad === nest)
  b.start()
  tick(b, 1.1)
  const [first, next] = b.enemies
  nest.post = p(first.x, first.z)
  for (const d of pack) Object.assign(d, nest.post, { target: first, timer: 0 })
  first.hp = 1
  tick(b, 1 / 30)
  assert.ok(pack.every((d) => d.cheer && d.friend !== undefined))
  assert.equal(b.effects.filter((f) => f.type === 'pals').length, 1)
  Object.assign(next, nest.post, { timer: 1 })
  tick(b, 1 / 30)
  assert.ok(pack.every((d) => !d.cheer && d.target === next))
  assert.ok(next.hp < next.max)
})

test('collection powers a two-lane stampede with one hit per enemy', () => {
  const b = new Battle()
  b.start()
  tick(b, 3)
  const leads = [b.enemies[0], b.enemies[1]]
  for (const e of leads) e.hp = e.max = 100
  assert.equal(b.stampede(), false)
  const d = { id: 111, ...p(1, 0), value: CHARGE, age: 0, ttl: 12 }
  b.drops.push(d)
  b.collect(d)
  assert.ok(b.stampede())
  assert.equal(b.charge, 0)
  assert.ok(!b.stampede())
  tick(b, 2.9)
  assert.ok(leads.every((e) => e.stamped && e.hp === 69))
})
test('the wave timer advances automatically and calling early pays a bonus', () => {
  const b = new Battle()
  b.build(0, 1)
  b.build(2, 0)
  b.start()
  for (let i = 0; i < 1500 && b.state === 'fight'; i++) b.tick(1 / 30)
  assert.equal(b.state, 'break')
  assert.equal(b.eggOptions.length, 0)
  const score = b.score
  b.start()
  assert.equal(b.score, score + 50)
  assert.equal(b.wave, 1)
  tick(b, 46)
  assert.ok(b.discover(2))
  tick(b, 6)
  assert.ok(b.wave >= 2)
})
// This run never attacks, moves an individual dino, rallies, or calls a stampede.
// All the player does is place nests, choose cards, pick up fruit and upgrade.
function defend(map: number, mode: 'mixed' | 'ignored' | 'raptors' | 'twoPods', wins = 0) {
  const b = new Battle(map, wins ? (map + 1) * 3 : map * 2, undefined, undefined, wins)
  const todo =
    mode === 'raptors'
      ? [0, 2, 3, 4, 5, 1, 6, 2, 3, 4, 0, 1, 5, 6].map((i) => i + '1')
      : (
          (mode === 'twoPods' ? '01 21 54 64 32 41 10' : '00 21 34 43 52 61 11') +
          ' 21 31 51 41 01 11 61 21 31 41 51 01 61 11'
        ).split(' ')
  let peak = 0,
    attackers = 0
  for (let i = 0; i < 330 * 30 && !b.done; i++) {
    if (i % 30 === 0) {
      const offers = b.eggOptions
      if (offers.length) b.discover([2, 3, 5].find((type) => offers.includes(type)) ?? offers[0])
      if (i % 90 === 0 && mode !== 'ignored') for (const d of b.drops.slice()) b.collect(d)
      const next = todo.findIndex((a) => b.deck.includes(+a[1]) || b.squads.some((s) => s.site === +a[0]))
      if (next >= 0) {
        const [site, type] = todo[next].split('').map(Number)
        const s = b.squads.find((s) => s.site === site)
        if (s ? b.upgrade(s) || s.rank === 3 : b.build(site, type)) todo.splice(next, 1)
      }
    }
    peak = Math.max(peak, b.size)
    attackers = Math.max(attackers, b.enemies.length)
    if (i === 31) b.start()
    b.tick(1 / 30)
    b.effects.length = 0
  }
  return { b, peak, attackers }
}
test('ignoring drops or bringing only ground swarms loses to the later waves', () => {
  const idle = defend(0, 'ignored')
  assert.equal(idle.b.state, 'lost')
  assert.equal(idle.b.collected, 0)
  const ground = defend(0, 'raptors')
  assert.equal(ground.b.state, 'lost')
  assert.equal(ground.peak, 23)
})
for (const [map, level] of levels.entries())
  test(level.name + ' can be won with autonomous herds in 3–5 minutes', () => {
    const { b, peak, attackers } = defend(map, 'mixed')
    assert.equal(b.state, 'won')
    assert.ok(peak >= 12 && peak <= 18)
    assert.ok(attackers <= 8, 'too many simultaneous raiders: ' + attackers)
    assert.ok(b.hatched > 2 * peak)
    assert.ok(b.collected > 650)
    assert.ok(b.seconds >= 180 && b.seconds <= 300)
    assert.equal(b.stampedes, 0)
    const save = read()
    assert.ok(finish(b, save).high)
    assert.ok(catalog(save).includes(map === 1 ? 7 : map === 0 ? 6 : 0))
    const score = b.score
    finish(new Battle(map), save)
    assert.equal(save.records[map].best, score)
    assert.equal(save.records[map].stars, b.stars)
    assert.equal(save.records[map].wins, 1)
  })

test('each island has four scoutable rotations that can be won without manual attacks', () => {
  for (const [map, level] of levels.entries()) {
    const names = new Set([level.waves.map((w) => w.name).join('/')])
    for (let wins = 1; wins <= 3; wins++) {
      const { b, attackers } = defend(map, 'twoPods', wins)
      assert.equal(b.state, 'won', level.name + ' rotation ' + wins)
      assert.ok(b.seconds >= 180 && b.seconds <= 300)
      assert.ok(attackers <= 8)
      assert.deepEqual(b.level.waves, levelForRun(map, wins).waves)
      names.add(b.level.waves.map((w) => w.name).join('/'))
      const changes = b.level.waves.flatMap((w, i) => (w.name === level.waves[i].name ? [] : [i]))
      assert.equal(changes.length, 2)
      assert.ok(changes.every((i) => [2, 4, 6].includes(i)))
    }
    assert.equal(names.size, 4)
    assert.deepEqual(levelForRun(map, 4).waves, level.waves)
  }
})
