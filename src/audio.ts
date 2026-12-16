import type { Effect } from './battle'
export class AudioKit {
  muted = false
  private ctx?: AudioContext
  private volume?: GainNode
  private last: Record<string, number> = {}
  unlock() {
    if (this.muted || !window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.volume = c.createGain()
      this.volume.gain.value = 0.42
      this.volume.connect(c.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  toggle() {
    this.muted = !this.muted
    this.unlock()
    if (this.volume) this.volume.gain.value = this.muted ? 0 : 0.42
    this.play('tap')
  }
  play(cue: Effect | 'tap' | 'error' | 'select' | 'clear' | 'ready', value = 0) {
    const c = this.ctx
    if (!c || this.muted || c.state !== 'running') return
    const t = c.currentTime
    if (t - (this.last[cue] ?? -1) < (cue === 'hit' ? 0.095 : 0.062)) return
    this.last[cue] = t
    const beep = (f: number, end: number, d: number, v = 0.24, delay = 0, type: OscillatorType = 'sine') => {
      const g = c.createGain(),
        o = c.createOscillator()
      const a = t + delay
      o.type = type
      o.frequency.setValueAtTime(f, a)
      o.frequency.exponentialRampToValueAtTime(end, a + d)
      g.gain.setValueAtTime(0.0001, a)
      g.gain.exponentialRampToValueAtTime(v, a + 0.009)
      g.gain.exponentialRampToValueAtTime(0.0001, a + d)
      o.connect(g).connect(this.volume!)
      o.start(a)
      o.stop(a + d + 0.01)
    }
    const tune = (notes: number[], dur = 0.124) => {
      notes.forEach((f, i) => {
        beep(f * 0.97, f, 0.43, 0.29, i * dur, 'triangle')
        beep(f * 2, f * 2, 0.265, 0.079, i * dur)
      })
    }
    switch (cue) {
      case 'launch':
        beep(220, 991, 0.185, 0.25)
        beep(405, 1519, 0.2, 0.082, 0.045)
        break
      case 'bop':
        beep(427 + value * 56, 90, 0.235, 0.43)
        if (value > 1) tune([784, 988, 1175, 1568].slice(0, Math.min(4, value)), 0.049)
        break
      case 'stampede':
        tune([196, 247, 294, 392, 392, 523], 0.085)
        for (let i = 0; i < 15; i++) {
          beep(i % 2 ? 172 : 143, 41, 0.24, 0.45, i * 0.145, 'triangle')
          beep(112, 36, 0.16, 0.39, i * 0.145 + 0.072)
        }
        break
      case 'gift':
      case 'charged':
        tune([440, 554, 659, 880, 1109], 0.092)
        break
      case 'dig':
        beep(108, 332, 0.21, 0.25, 0, 'triangle')
        beep(232, 86, 0.24, 0.19, 0.113)
        break
      case 'save':
      case 'silence':
      case 'rescue':
        tune([523, 1046, 784])
        break
      case 'pet':
        beep(484, 850, 0.156)
        beep(691, 1106, 0.18, 0.19, 0.124)
        break
      case 'win':
        tune([392, 523, 659, 784, 659, 784, 1046, 1318, 1568], 0.139)
        break
      case 'lose':
        tune([440, 392, 349, 330, 262, 220], 0.2)
        break
      case 'wave':
        tune([330, 495, 660])
        break
      case 'clear':
        tune([587, 784, 987, 1174])
        break
      case 'surge':
        tune([523, 784, 1046], 0.076)
        break
      case 'heal':
        beep(621, 936, 0.29, 0.081)
        break
      case 'tide':
      case 'vent':
        beep(234, 77, 0.41, 0.17, 0, 'triangle')
        break
      case 'pop':
        beep(204, 890, 0.19, 0.29)
        beep(360, 1480, 0.21, 0.2, 0.103)
        break
      case 'ready':
      case 'hatch':
        beep(604, 1301, 0.17, 0.13)
        break
      case 'rally':
        beep(330, 660, 0.23)
        beep(615, 992, 0.33, 0.2, 0.13)
        break
      case 'heart':
        beep(294, 69, 0.47, 0.42, 0, 'triangle')
        break
      case 'roar':
      case 'meteor':
      case 'knock':
        beep(156, 28, 0.52, 0.59)
        beep(240, 45, 0.33, 0.36, 0.085, 'triangle')
        break
      case 'coin':
        beep(890, 1120, 0.132, 0.18)
        beep(1350, 1450, 0.237, 0.087, 0.063)
        break
      case 'hit':
        beep(183 + ((t * 37) % 80), 65, 0.129, 0.197, 0, 'triangle')
        break
      case 'seed':
        beep(550, 133, 0.19, 0.147)
        break
      case 'error':
        beep(221, 145, 0.28, 0.24, 0, 'triangle')
        break
      case 'select':
      case 'flag':
        beep(365, 793, 0.16)
        break
      default:
        beep(580, 381, 0.11)
    }
  }
}
