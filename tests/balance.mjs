import { Battle } from '../src/battle.ts'
import { freshSave, stages } from '../src/progress.ts'

export function simulate(
  stage,
  difficulty = 1,
  strategy = 'track',
  hero = 0,
  rank = Math.min(4, Math.floor(stage / 3)),
) {
  const b = new Battle({ ...freshSave(), stage, difficulty, ranks: [rank, rank, rank, rank], selected: hero })
  let next = 0
  let leaks = 0,
    hits = 0
  b.effect = (e) => {
    if (e.type === 'heart') leaks++
    if (e.type === 'poof') hits++
  }
  for (let i = 0; i < 60 * 140 && !b.ended; i++) {
    if (b.time >= next) {
      const target = b.foes.reduce((prev, f) => (f.z > (prev?.z ?? -99) ? f : prev), null)
      const side = target?.x > 0 ? 1 : 0
      next = b.time + (strategy === 'track' ? 0.4 : 1.35)
      if (strategy !== 'idle') {
        b.goal =
          strategy === 'sweep'
            ? b.gates[Number(Math.sin(b.time * 2) > 0)].x
            : target?.z > 3
              ? target.x
              : b.gates[side].x
        if (strategy !== 'aim') {
          const order = [1, 3, 0, 2]
          const j = order.sort((a, c) => b.towers[a].rank - b.towers[c].rank)[0]
          b.build(j, 0)
          if (b.foes.length >= 6 || target?.z >= 4) b.power()
        }
      }
    }
    b.step(1 / 60)
  }
  return {
    result: b.ended,
    hp: b.hp,
    max: b.max,
    leaks,
    hits,
    time: Math.round(b.time),
    score: b.score,
    wave: b.wave,
  }
}
if (process.argv[1].endsWith('balance.mjs'))
  console.table(
    stages.map((name, i) => {
      const r = { name }
      for (const [k, d, s, h] of [
        ['idle', 1, 'idle'],
        ['aim', 1, 'aim'],
        ['sweep', 1, 'sweep'],
        ['easy', 0, 'sweep'],
        ['classic', 1, 'track'],
        ['wild', 2, 'track'],
        ['sunny', 1, 'track', 1],
        ['plum', 1, 'track', 2],
        ['fizz', 1, 'track', 3],
      ]) {
        const v = simulate(i, d, s, h)
        r[k] = v.result === 'won' ? v.hp + '/' + v.max : 'L' + v.wave
      }
      return r
    }),
  )
