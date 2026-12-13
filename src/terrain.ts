import * as T from 'three'
import { type Parent, bake, beam, box, group, mesh, puff, random, rock, shadow, tube } from './shapes'
import { bush, palm } from './island'
import type { Battle } from './battle'

const palettes = [
  {
    water: '#27c6dc',
    spark: '#86fbef',
    cliff: '#976245',
    dirt: '#ffd58a',
    edge: '#f2ae54',
    ground: '#95d738',
    path: '#ffe5a9',
    stone: '#738476',
    flora: ['#137c50', '#139b51', '#4eb821', '#7ed918', '#c3f22a'],
  },
  {
    water: '#ff6313',
    spark: '#ffce21',
    cliff: '#5b3444',
    dirt: '#f3ad70',
    edge: '#c57654',
    ground: '#ae5850',
    path: '#fdbd83',
    stone: '#564153',
    flora: ['#7c234e', '#b62244', '#de4a26', '#ff730d', '#fcac21'],
  },
  {
    water: '#418bee',
    spark: '#88fbff',
    cliff: '#6b68ac',
    dirt: '#a4eef0',
    edge: '#78c5e4',
    ground: '#87a1ed',
    path: '#d6f7fd',
    stone: '#586fa7',
    flora: ['#4544ad', '#396bd1', '#5092fa', '#2bbbce', '#47edd1'],
  },
]
export function terrain(root: Parent, b: Battle, l: number) {
  const g = group(root)
  const rng = random(251 + b.stage)
  const area = Math.floor(b.stage / 4)
  const pal = palettes[area]
  const h = 24 * l
  mesh(g, new T.PlaneGeometry(240, 240), '!' + pal.water, 0, -1.02, 0).rotation.x = -Math.PI / 2
  box(g, pal.cliff, 0, -0.96, 0, 14.54, 1.7, h)
  box(g, pal.ground, 0, -0.16, 0, 14.79, 0.265, h)
  box(g, pal.edge, 0, -0.144, 0, 10.7, 0.258, h)
  box(g, pal.dirt, 0, -0.11, 0, 10.25, 0.21, h)
  for (let i = 0; i < 570; i++) {
    const s = rng() > 0.5 ? 1 : -1
    const z = (rng() - 0.5) * h
    const x = rng() * 5.76
    if (x < 4.8) {
      if (i % 2 === 0)
        rock(
          g,
          i % 6 ? pal.path : pal.edge,
          x * s,
          0.002,
          z,
          0.035 + rng() * 0.24,
          0.006,
          0.035 + rng() * 0.18,
        )
    } else {
      rock(
        g,
        x < 5.19 ? pal.dirt : x < 5.44 ? pal.edge : pal.ground,
        x * s,
        -0.007,
        z,
        0.27 + rng() * 0.51,
        0.04,
        0.32 + rng() * 0.86,
      )
    }
  }
  for (let i = 0; i < 520; i++) {
    const s = rng() > 0.5 ? 1 : -1,
      x = s * (7.34 + rng() * 18),
      z = (rng() - 0.5) * h * 1.4
    rock(g, '!' + pal.spark, x, -1, z, rng() * 1.37, 0.017, rng() * 0.18)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const x = s * (10.75 + rng() * 11),
        z = rng() * h - h / 2,
        hgt = 0.43 + rng() * 2.29
      tube(g, pal.cliff, x, hgt / 2 - 1, z, 1.62, 1.96, hgt)
      tube(g, pal.ground, x, hgt - 1, z, 1.68, 1.64, 0.421)
      if (area === 0 && i % 2 === 0) palm(g, x, hgt - 1, z, 2.92 + rng() * 2.7, -s * 0.28, rng, pal.flora)
      else if (area > 0) {
        for (let j = 0; j < 4; j++) {
          const len = 1.32 + rng() * 2.12
          const crystal = group(g, x, hgt - 1, z)
          crystal.rotation.z = rng() * 1.27 - 0.635
          crystal.rotation.x = rng() * 0.9 - 0.45
          tube(crystal, area === 1 ? pal.stone : pal.flora[i % 4], 0, len / 2, 0, 0.52, 0.71, len, 5)
          tube(crystal, area === 1 ? '#ff5721' : '#9effff', 0, len + 0.41, 0, 0, 0.53, 0.85, 5)
        }
      }
      bush(g, x, hgt - 0.91, z, 2, rng, pal.flora)
    }
    for (let i = 0; i < 55; i++) {
      const x = s * (6.6 + rng() * 0.698),
        z = rng() * h - h / 2
      if (i % 3 === 0) rock(g, pal.stone, x, -0.088, z, 0.53 + rng(), 0.89, 0.85)
      else bush(g, x, -0.15, z, 0.424 + rng() * 0.83, rng, pal.flora, 7)
      if (i % 4 === 3) rock(g, area === 2 ? '#ffffff' : '#ff9546', x, 0.243, z, 0.315, 0.441, 0.307, 1)
    }
    for (let i = 0; i < 8; i++) {
      const z = (-10 + i * 3 + rng()) * l
      if (area === 0) palm(g, s * 7.22, -0.12, z, 1.4 + rng() * 1.68, s * 0.51, rng, pal.flora)
      else tube(g, pal.stone, s * 7.25, -0.28, z, 0.32, 0.58, rng() * 3.45, 6).rotation.z = -s * 0.28
    }
    // Nest baskets mark the last line of defense.
    for (let i = 0; i < 2; i++) {
      const x = s * (2.6 + i * 1.74),
        z = 9.48 * l
      tube(g, '#97542b', x, 0.24, z, 0.943, 0.64, 0.54, 10)
      tube(g, '#c77c39', x, 0.427, z, 0.987, 0.92, 0.268, 10)
      for (let j = -1; j <= 1; j++) {
        puff(g, '#fffde3', x + 0.48 * j, 0.76, z + (j === 0 ? -0.212 : 0.1), 0.622, 1, 0.62, 0.91)
        rock(g, '#50d554', x + 0.48 * j, 0.99, z + (j === 0 ? -0.024 : 0.34), 0.24, 0.28, 0.18)
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (i + 0.5)
      box(g, '#fff7d6', x, 0.014, 7.77 * l, 0.566, 0.023, 0.086)
    }
    // Fern-covered stone arch at the far end of the track.
    for (let i = 0; i < 9; i++) {
      const x = s * (4.36 + rng() * 2.5),
        z = (-10.72 + rng()) * l
      const size = rng() + 1.27
      rock(g, pal.stone, x, 0.32, z, size, size * 1.78, size, 1)
      bush(g, x, 1, z, 1.53, rng, pal.flora)
    }
    for (let i = 0; i < 3; i++) {
      tube(g, pal.stone, s * 4.78, 0.522 + i * 0.714, -9.732 * l, 0.692, 0.75, 0.73, 7)
    }
    beam(g, '#8f5a3a', [s * 4.78, 2, -9.732 * l], [s * 4.78, 3.87, -9.732 * l], 0.092, 0.068)
    box(g, '#ef4254', s * 4.247, 3.37, -9.73 * l, 1.08, 0.742, 0.1)
  }
  for (const pad of b.towers) {
    const z = pad.z * l,
      x = pad.x
    tube(g, '#865040', x, 0.067, z, 1.001, 1.067, 0.19, 10)
    tube(g, '#e39b54', x, 0.18, z, 0.982, 1.011, 0.111, 10)
    tube(g, '#ffdd8b', x, 0.255, z, 0.794, 0.883, 0.111, 10)
    shadow(root, x + 0.1, z, 2.92, 3.201, 0.038)
  }
  bake(g)
  return g
}
export function towerProp(root: Parent, kind: number, rank: number) {
  const g = group(root),
    c = kind ? '#27c0fa' : '#ee4d6a'
  tube(g, '#965337', 0, 0.58, 0, 0.449, 0.6, 0.98, 8)
  for (let j = 0; j < rank; j++) tube(g, '#ffe16b', 0, 0.498 + j * 0.234, 0, 0.567, 0.597, 0.122, 8)
  tube(g, '#a34d30', 0, 1.1, 0, 0.749, 0.628, 0.322)
  puff(g, c, 0, 1.546, 0, 1.22, 1, 1.29, 0.86)
  if (kind) {
    for (let i = 0; i < 5; i++)
      rock(g, '#c8ffff', 0.456 * Math.sin(i * 1.26), 1.84, 0.456 * Math.cos(i * 1.26), 0.398, 0.966, 0.389)
  } else {
    for (let i = 0; i < 3; i++)
      rock(g, '#8ed620', (i - 1) * 0.156, 2.018, 0, 0.286, 0.67, 0.419).rotation.z = 0.787 * (1 - i)
  }
  for (const s of [-1, 1]) rock(g, '#19233d', s * 0.321, 1.74, 0.486, 0.168, 0.291, 0.139, 1)
  beam(g, '#483144', [0, 1.564, 0.34], [0, 1.556, 0.956], 0.16, 0.31)
  beam(g, '#ffda5b', [0, 1.558, 0.813], [0, 1.556, 0.961], 0.343, 0.343)
  beam(g, '#483144', [0, 1.558, 0.922], [0, 1.556, 0.973], 0.231, 0.231)
  bake(g)
  return g
}
