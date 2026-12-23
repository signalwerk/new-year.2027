/**
 * Headless playtest: a bot with human-ish timing errors plays many seeded runs,
 * spread over several processes.
 *   npm run playtest -- [runs] [timing error in ms]
 */
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Sim } from '../src/sim.ts'

type Tally = Record<string, number>
type Result = { times: number[]; seen: Tally; fell: Tally; hit: Tally; left: Tally; peak: number; steps: number; won: number; lost: number; safe: Tally; all: Tally }

const runs = Number(process.argv[2] ?? 60)
const sloppy = Number(process.argv[3] ?? 45) / 1000
const part = process.argv[4] === undefined ? -1 : Number(process.argv[4])
const parts = Number(process.argv[5] ?? Math.max(1, Math.min(8, availableParallelism() - 2)))
const LIMIT = 240

const seeded = (a: number) => () => {
  a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const count = (t: Tally, k: string, by = 1) => (t[k] = (t[k] ?? 0) + by)
const empty = (): Result => ({ times: [], seen: {}, fell: {}, hit: {}, left: {}, peak: 0, steps: 0, won: 0, lost: 0, safe: {}, all: {} })

function play(run: number, out: Result) {
  const err = seeded(run + 9000)
  let fallen = 0
  let panicAt = Infinity
  const sim: Sim = new Sim('play', 20, (e) => {
    if (e.type === 'join') out.won++
    if (e.type === 'stolen') {
      out.lost += e.count
      count(out.hit, 'thief', e.count)
    }
    if (e.type !== 'die') return
    out.lost++
    // Two down since the last tap: a person would hit the button by now.
    if (++fallen === 2) panicAt = sim.time + 0.25
    const w = sim.fallen[sim.fallen.length - 1]
    const p = w.body.getPosition()
    const name = sim.level.log.filter((s) => s.x <= p.x + 1).pop()?.name ?? 'start'
    count(p.x < sim.camX ? out.left : (p.y - sim.floor(w)) * w.dir > 1 ? out.fell : out.hit, name)
  }, seeded(run + 1))

  // Did this stretch of road cost anybody, and how big was the crowd when it began?
  let stretch = 0
  let crowd = 0
  let before = 0
  let cue = 0
  let tapped = 0
  let offset = 0
  while (sim.phase === 'play' && sim.time < LIMIT) {
    const lead = sim.leader
    const next = sim.level.cues[cue]
    const x = lead?.body.getPosition().x ?? 0
    if (sim.level.log[stretch] && sim.camX > sim.level.log[stretch].x) {
      if (stretch++) {
        const size = crowd < 8 ? ' 1-7' : crowd < 16 ? ' 8-15' : crowd < 26 ? '16-25' : '26-36'
        count(out.all, size)
        if (out.lost === before) count(out.safe, size)
      }
      crowd = sim.walkers.length
      before = out.lost
    }
    // Still in the air at the ideal spot? Tap as soon as the feet are down, unless it is far too late.
    if (lead && next && x >= next.x + offset && (lead.grounded || x > next.x + offset + 0.7)) {
      sim.press()
      tapped = sim.time
      fallen = 0
      panicAt = Infinity
      cue++
      offset = (err() + err() - 1) * sloppy * 2 * sim.pace
    }
    if (sim.time > panicAt) {
      panicAt = Infinity
      fallen = 0
      if (sim.time - tapped > 0.4) {
        sim.press()
        tapped = sim.time
      }
    }
    sim.step()
  }
  for (const s of sim.level.log) if (s.x < sim.camX + sim.lead) count(out.seen, s.name)
  out.times.push(sim.time)
  out.peak += sim.peak
  out.steps += sim.steps
}

if (part >= 0) {
  const out = empty()
  for (let run = part; run < runs; run += parts) play(run, out)
  process.stdout.write(JSON.stringify(out))
} else {
  const all = empty()
  const results = await Promise.all(
    Array.from({ length: parts }, (_, i) =>
      new Promise<Result>((resolve, reject) => {
        const args = [fileURLToPath(import.meta.url), String(runs), String(sloppy * 1000), String(i), String(parts)]
        const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
        let text = ''
        child.stdout.on('data', (d) => (text += d))
        child.on('close', (code) => (code ? reject(new Error(`part ${i} exited with ${code}`)) : resolve(JSON.parse(text))))
      }),
    ),
  )
  for (const r of results) {
    all.times.push(...r.times)
    all.peak += r.peak
    all.steps += r.steps
    all.won += r.won
    all.lost += r.lost
    for (const key of ['seen', 'fell', 'hit', 'left', 'safe', 'all'] as const) for (const k in r[key]) count(all[key], k, r[key][k])
  }
  all.times.sort((a, b) => a - b)
  const q = (p: number) => all.times[Math.floor((all.times.length - 1) * p)].toFixed(0)
  console.log(`${runs} runs, survival s: p10 ${q(0.1)}  median ${q(0.5)}  p90 ${q(0.9)} (capped at ${LIMIT})`)
  const minutes = all.times.reduce((a, b) => a + b, 0) / 60
  console.log(`per minute: ${(all.won / minutes).toFixed(1)} won, ${(all.lost / minutes).toFixed(1)} lost`)
  console.log(`avg peak crowd ${(all.peak / runs).toFixed(1)}   avg steps ${(all.steps / runs).toFixed(0)}`)
  console.log('scenes passed without a loss, by crowd size: ' + Object.keys(all.all).sort().map((k) => `${k.trim()}: ${((100 * (all.safe[k] ?? 0)) / all.all[k]).toFixed(0)}% of ${all.all[k]}`).join('   '))
  console.table(
    Object.fromEntries(Object.keys(all.seen).sort().map((k) => {
      const [fell, hit, left] = [all.fell[k] ?? 0, all.hit[k] ?? 0, all.left[k] ?? 0]
      return [k, { seen: all.seen[k], fell, hit, left, perVisit: +((fell + hit + left) / all.seen[k]).toFixed(2) }]
    })),
  )
}
