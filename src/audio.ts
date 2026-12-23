import type { SimEvent } from './sim.ts'

/** A tiny marching band. The bigger the crowd, the more instruments join in. */
const BASS = [48, 53, 55, 48]
const FIFTH = [55, 60, 50, 55]
const CHORD = [[64, 67], [65, 69], [65, 71], [64, 67]]
const TUNE = [
  76, 0, 79, 76, 72, 0, 76, 0, 77, 0, 81, 77, 72, 0, 0, 74, 74, 0, 79, 74, 71, 0, 74, 0, 72, 76, 79, 76, 72, 0, 0, 0,
  72, 72, 76, 0, 79, 79, 76, 0, 81, 79, 77, 0, 72, 0, 77, 0, 79, 77, 74, 0, 71, 0, 74, 0, 76, 74, 72, 0, 72, 0, 0, 0,
]
const SCALE = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88]
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

export class Band {
  muted: boolean
  private ctx: AudioContext | null = null
  private out!: GainNode
  private music!: GainNode
  private noise!: AudioBuffer
  private nextAt = 0
  private beat = 0
  private joinedAt = 0
  private joins = 0

  constructor(muted: boolean) {
    this.muted = muted
  }

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext()
      } catch {
        return
      }
      const c = this.ctx
      const limiter = c.createDynamicsCompressor()
      limiter.connect(c.destination)
      this.out = c.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.out.connect(limiter)
      this.music = c.createGain()
      this.music.gain.value = 0.55
      this.music.connect(this.out)
      this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02)
  }

  sleep() {
    if (this.ctx?.state === 'running') void this.ctx.suspend()
  }

  private tone(type: OscillatorType, from: number, to: number, at: number, len: number, vol: number, dest: AudioNode = this.out) {
    const c = this.ctx!
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, at)
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + len)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    o.connect(g).connect(dest)
    o.start(at)
    o.stop(at + len + 0.02)
  }

  private hiss(freq: number, at: number, len: number, vol: number, dest: AudioNode = this.out) {
    const c = this.ctx!
    const s = c.createBufferSource()
    const f = c.createBiquadFilter()
    const g = c.createGain()
    s.buffer = this.noise
    f.type = 'bandpass'
    f.frequency.value = freq
    g.gain.setValueAtTime(vol, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    s.connect(f).connect(g).connect(dest)
    s.start(at, Math.random() * 0.2, len + 0.02)
  }

  /** Call every frame; schedules the music slightly ahead. */
  march(playing: boolean, crowd: number, pace: number) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    if (!playing) {
      this.nextAt = 0
      this.beat = 0
      return
    }
    if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.04
    const step = 60 / (62 + pace * 9.5) / 2
    while (this.nextAt < c.currentTime + 0.12) {
      this.note(this.beat++, this.nextAt, step, crowd)
      this.nextAt += step
    }
  }

  private note(i: number, at: number, step: number, crowd: number) {
    const s = i % 8
    const bar = Math.floor(i / 8) % 4
    const m = this.music
    if (s % 4 === 0) {
      this.tone('triangle', hz(s ? FIFTH[bar] : BASS[bar]) / 2, hz(s ? FIFTH[bar] : BASS[bar]) / 2, at, step * 1.7, 0.6, m)
      this.tone('sine', 130, 45, at, 0.12, 0.6, m)
    }
    if (crowd >= 2 && s % 4 === 2) this.hiss(1900, at, 0.09, 0.4, m)
    if (crowd >= 4 && s % 4 === 2) for (const n of CHORD[bar]) this.tone('triangle', hz(n), hz(n), at, step * 0.8, 0.13, m)
    if (crowd >= 6) {
      const n = TUNE[i % TUNE.length]
      if (n) this.tone('square', hz(n), hz(n), at, step * 0.95, 0.055, m)
      if (n && crowd >= 14) this.tone('square', hz(n + 12), hz(n + 12), at, step * 0.6, 0.022, m)
    }
    if (crowd >= 10 && s % 2 === 1) this.hiss(7000, at, 0.04, 0.22, m)
    if (crowd >= 18 && s >= 6) for (const d of [0, 0.5]) this.hiss(2300, at + step * d, 0.05, 0.25, m)
  }

  play(e: SimEvent) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    const t = c.currentTime
    switch (e.type) {
      case 'jump':
        if (e.leader) this.tone('triangle', 300, 720, t, 0.13, 0.4)
        else this.tone('triangle', 420 + 300 * e.strength, 800 + 300 * e.strength, t, 0.07, 0.1)
        break
      case 'relay':
        // Brighter than the usual hop: somebody caught it in time.
        if (e.first) for (const [i, n] of [76, 83].entries()) this.tone('triangle', hz(n), hz(n) * 1.5, t + i * 0.05, 0.12, 0.3)
        else this.tone('triangle', 620, 1150, t, 0.07, 0.09)
        break
      case 'ride':
        // Boarding climbs, getting off tumbles back down. The big one speaks an octave lower.
        ;(e.on ? [60, 67, 72] : [72, 67, 60]).forEach((n, i) => {
          const f = hz(n - (e.kind === 'big' ? 12 : 0))
          this.tone(e.kind === 'big' ? 'square' : 'triangle', f, f, t + i * 0.06, 0.12, e.kind === 'big' ? 0.16 : 0.3)
        })
        if (e.kind === 'cart') this.hiss(5200, t, 0.12, 0.3)
        break
      case 'knock':
        // Wood gives way: every hit cracks louder and higher.
        this.tone('square', 150 + e.hits * 70, 80, t, 0.1, 0.2)
        this.hiss(1500 + e.hits * 900, t, 0.06 + e.hits * 0.03, 0.35 + e.hits * 0.1)
        break
      case 'double':
        this.tone('triangle', 660, 660, t, 0.07, 0.25)
        this.tone('triangle', 990, 990, t + 0.06, 0.1, 0.25)
        break
      case 'gravity':
        this.tone('sine', e.up ? 260 : 1100, e.up ? 1100 : 260, t, 0.28, 0.35)
        break
      case 'snatch':
        this.tone('sawtooth', 900, 1500, t, 0.12, 0.16)
        this.tone('sawtooth', 1500, 700, t + 0.12, 0.26, 0.16)
        this.hiss(1400, t, 0.2, 0.4)
        break
      case 'stolen':
        ;[64, 60, 55].forEach((n, i) => this.tone('triangle', hz(n), hz(n) * 0.94, t + i * 0.13, 0.2, 0.3))
        break
      case 'pad':
        this.tone('sine', 200, 900, t, 0.22, 0.22)
        break
      case 'land':
        this.tone('sine', 150, 70, t, 0.06, 0.14)
        break
      case 'dot': {
        const f = hz(SCALE[Math.min(e.bank, SCALE.length) - 1])
        this.tone('square', f, f, t, 0.07, 0.09)
        break
      }
      case 'join':
        // A burst of recruits climbs the scale instead of piling up fanfares.
        if (t - this.joinedAt < 0.25) {
          this.joins = (this.joins + 1) % SCALE.length
          this.joinedAt = t
          this.tone('square', hz(SCALE[this.joins]), hz(SCALE[this.joins]), t, 0.1, 0.09)
          break
        }
        this.joins = 0
        this.joinedAt = t
        ;[72, 76, 79, 84].forEach((n, i) => this.tone('square', hz(n), hz(n), t + i * 0.055, 0.1, 0.1))
        break
      case 'die':
        this.tone('sawtooth', 520, 90, t, 0.34, 0.16)
        this.hiss(900, t, 0.1, 0.3)
        break
      case 'bonk':
        this.tone('sine', 230, 90, t, 0.09, 0.25 * e.force)
        break
      case 'crack':
        this.hiss(3000, t, 0.05, 0.4)
        break
      case 'boom':
        this.tone('sine', 160, 32, t, 0.5, 0.8)
        this.hiss(500, t, 0.35, 0.9)
        break
      case 'fuse':
        this.hiss(6000, t, 0.7, 0.25)
        break
      case 'roar':
        this.tone('sawtooth', 95, 48, t, 0.9, 0.4)
        this.tone('square', 63, 40, t + 0.05, 0.8, 0.22)
        break
      case 'gulp':
        this.tone('sine', 320, 60, t, 0.14, 0.5)
        break
      case 'stomp':
        this.tone('square', 190, 520, t, 0.09, 0.16)
        this.hiss(1200, t, 0.06, 0.4)
        break
      case 'flip':
        this.tone('triangle', e.up ? 990 : 660, e.up ? 990 : 660, t, 0.03, 0.12)
        break
      case 'fling':
        this.tone('triangle', 180, 1300, t, 0.3, 0.3)
        this.hiss(900, t, 0.08, 0.35)
        break
      case 'ding':
        for (const [f, v] of [[1319, 0.3], [1976, 0.16], [3520, 0.07]]) this.tone('sine', f, f, t, 0.9, v)
        break
      case 'snap':
        this.tone('square', 900, 200, t, 0.06, 0.2)
        this.hiss(4200, t, 0.05, 0.45)
        break
      case 'pop':
        this.tone('sine', 500, 1500, t, 0.05, 0.3)
        break
      case 'over':
        ;[67, 64, 60, 55].forEach((n, i) => this.tone('triangle', hz(n), hz(n) * 0.97, t + 0.15 + i * 0.17, 0.26, 0.35))
        break
    }
  }
}
