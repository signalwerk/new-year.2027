import type { Save } from './progress'
export class Audio {
  context?: AudioContext
  save: Save
  next = 0
  step = 0
  last = 0
  constructor(save: Save) {
    this.save = save
  }
  unlock() {
    if (!window.AudioContext) return
    if (!this.context) this.context = new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume()
  }
  tone(
    freq: number,
    end: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    delay = 0,
  ) {
    const ctx = this.context
    if (!ctx || ctx.state !== 'running') return
    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator(),
      g = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    osc.frequency.exponentialRampToValueAtTime(end, start + duration)
    g.gain.setValueAtTime(0.00001, start)
    g.gain.exponentialRampToValueAtTime(volume, start + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration + 0.01)
  }
  effect(type: string) {
    if (!this.save.sound || !this.context) return
    switch (type) {
      case 'heart':
        this.tone(294, 87, 0.312, 0.1, 'triangle')
        break
      case 'poof': {
        if (this.context.currentTime < this.last + 0.077) return
        this.last = this.context.currentTime
        const f = 427 + Math.random() * 232
        this.tone(f, f * 1.86, 0.104, 0.054)
        break
      }
      case 'rotate':
        this.tone(295, 698, 0.19, 0.068, 'triangle')
        break
      case 'fruit':
        this.tone(699, 880, 0.13, 0.041)
        this.tone(988, 1200, 0.13, 0.032, 'sine', 0.09)
        break
      case 'break':
        this.tone(261, 82, 0.26, 0.083, 'triangle')
        break
      case 'gate':
        this.tone(780, 1353, 0.102, 0.022)
        break
      case 'stampede':
        for (let i = 0; i < 7; i++) this.tone(166, 83, 0.143, 0.103, 'triangle', i * 0.096)
        break
      case 'power':
        this.tone(108, 351, 0.44, 0.103, 'triangle')
        this.tone(559, 118, 0.58, 0.08, 'triangle', 0.08)
        break
      case 'tap':
        this.tone(384, 704, 0.095, 0.095)
        break
      case 'lost':
      case 'won':
      case 'build':
      case 'bonus':
      case 'wave': {
        const notes =
          type === 'lost'
            ? [440, 390, 294, 262]
            : type === 'won'
              ? [523, 659, 784, 1047, 784, 1175, 1318]
              : [523, 659, 784]
        notes.forEach((n, i) => this.tone(n, n, 0.34, 0.094, 'triangle', i * 0.098))
        break
      }
    }
  }
  music() {
    const ctx = this.context
    if (!ctx || !this.save.music || ctx.currentTime < this.next || ctx.state !== 'running') return
    const j = this.step++ % 32
    this.next = ctx.currentTime + 0.222
    const note = [
      12, 0, 16, 19, 0, 16, 14, 0, 9, 0, 12, 16, 0, 14, 12, 0, 5, 0, 9, 12, 16, 0, 12, 9, 7, 0, 11, 14, 0, 19,
      14, 0,
    ][j]
    if (note) {
      const f = 261.625 * 2 ** (note / 12)
      this.tone(f, f, 0.266, 0.024, 'triangle')
    }
    if (j % 4 === 0) {
      const f = [130.81, 110, 87.31, 98][j >> 3]
      this.tone(f, f, 0.46, 0.059)
    } else if (j % 4 === 2) this.tone(186, 112, 0.08, 0.024, 'triangle')
  }
}
