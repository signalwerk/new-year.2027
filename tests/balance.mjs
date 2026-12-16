import { Battle } from '../src/battle.ts'
import { lanes, price } from '../src/tactics.ts'
import { freshSave, stages, heroes } from '../src/progress.ts'

// Give every strategy the same view of the wave, but vary what it plants.
// Within each row the busiest lane gets the first defense.
function placements(strategy, totals, stage) {
  const order = lanes.map((_, i) => i).sort((a, c) => totals[c].count - totals[a].count)
  const row = (index, kind) => order.map((n) => ({ site: n * 3 + index, kind }))
  if (strategy === 'goal') {
    if (stage === 2 || stage === 7)
      return [
        { site: 2, kind: 3 },
        ...row(2, 1).filter((t) => t.site !== 2),
        { site: 4, kind: 4 },
        ...row(0, 2),
        { site: 1, kind: 0 },
        { site: 7, kind: 0 },
      ]
    if (stage === 11) return [{ site: 4, kind: 4 }, ...row(2, 1), ...row(0, 2)]
    strategy = stage === 6 ? 'walls' : 'mix'
  }
  if (strategy === 'mix')
    return [{ site: 4, kind: 4 }, ...row(2, 1), ...row(0, 2), { site: 1, kind: 0 }, { site: 7, kind: 0 }]
  if (strategy === 'pop') return [...row(2, 0), ...row(0, 0), ...row(1, 0)]
  return [
    ...row(2, 0),
    ...row(0, 2),
    ...row(1, 1).map((plot) => (plot.site === 4 ? { site: 4, kind: 4 } : plot)),
  ]
}

export function simulate(
  stage,
  difficulty = 1,
  strategy = 'walls',
  hero = 0,
  rank = Math.min(3, Math.floor(stage / 3)),
  seed = 0,
) {
  const b = new Battle(
    { ...freshSave(), stage, difficulty, ranks: [rank, rank, rank, rank], selected: hero },
    seed,
  )
  // All guarding, steering, pickup runs and power activations use the game AI.
  // The only decisions here are where to plant and how to arrange the gates.
  const passive=strategy==='idle'||strategy==='gates'
  const manage=['gates','goal','mix','pop','walls'].includes(strategy)
  let next=0
  let plots=[]
  for (let i = 0; i < 60 * 210 && !b.ended; i++) {
    if (b.picks.length) b.pick(b.picks.find((k) => k === 2 || k === 4) ?? b.picks[0])
    if(!b.waveTime){
      plots=placements(strategy,b.plan.totals,stage)
      if(manage){
        const busiest=b.plan.totals.reduce((best,t,i,a)=>t.count>a[best].count?i:best,0)
        const lane=strategy==='goal'&&stage===1?b.wave-1:busiest
        while(b.gates[lane]!==0)b.rotate()
        b.boost(b.gates.indexOf(b.wave===1?1:b.plan.gate))
      }
      next=b.time
    }
    if (!passive && b.time>=next) {
      // Front-load the plan. Only the 'active' script also builds during waves.
      next=strategy==='active'?b.time+5:Infinity
      for(let k=0;k<27;k++){
        const { site, kind } = plots.reduce((p, t) => (b.towers[t.site].rank < b.towers[p.site].rank ? t : p))
        const defense = b.towers[site]
        if(price(kind,defense.rank)>b.berries||!b.build(site,kind))break
      }
    }
    b.step(1 / 60)
  }
  return {
    result: b.ended,
    hp: b.hp,
    max: b.max,
    time: Math.round(b.time),
    score: b.score,
    wave: b.wave,
    completed: b.completed,
    progress: b.progress,
  }
}

export function wins(stage, difficulty, strategy, hero = 0, rank) {
  let won = 0
  for (let seed = 0; seed < 9; seed++) {
    const run = simulate(stage, difficulty, strategy, hero, rank, seed)
    if (!run.result) throw new Error('Simulation timed out on stage ' + (stage + 1))
    if (run.result === 'won') won++
  }
  return won
}

if (process.argv[1]?.endsWith('balance.mjs')) {
  console.log('Wins in nine runs per stage. Hero columns use a mixed defense on Classic.')
  console.table(
    stages.map((name, i) => {
      const row = { name }
      for (const strategy of ['idle','gates','pop','casual','walls','active'])
        row[strategy] = wins(i, 1, strategy)
      for (const [id, hero] of heroes.entries())
        row[hero.name] = i < hero.unlock ? '–' : wins(i, 1, 'mix', id)
      row.Chill = wins(i, 0, 'pop', 0, 0)
      row.Wild = wins(i, 2, 'mix', i >= 5 ? 2 : 0, 4)
      return row
    }),
  )
}
