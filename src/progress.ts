export const heroes = [
  {
    name: 'Pip',
    species: 'T. rex',
    power: 'Mega roar',
    effect: 'Bounce every invader back and deal 2 damage.',
    unlock: 0,
  },
  {
    name: 'Sunny',
    species: 'Triceratops',
    power: 'Horn rush',
    effect: 'Send armor down every lane. Hatch triple-strength dinos for 4 seconds.',
    unlock: 2,
  },
  {
    name: 'Plum',
    species: 'Stegosaurus',
    power: 'Ice stomp',
    effect: 'Freeze all invaders for 3.5 seconds and deal 1 damage.',
    unlock: 5,
  },
  {
    name: 'Fizz',
    species: 'Dilophosaurus',
    power: 'Hatch party',
    effect: 'Send twins down every lane and triple launches for 5 seconds.',
    unlock: 8,
  },
]
export const lands = ['Jungle', 'Volcano', 'Crystal Isles']
export const stages = [
  'Palm Valley',
  'Mango Bend',
  'Fern Falls',
  'Rumble Ruins',
  'Cinder Trail',
  'Lava Lagoon',
  'Ember Peak',
  'Crater Clash',
  'Shell Beach',
  'Frosty Fords',
  'Prism Pass',
  'Crown Summit',
]
export const traits = [
  ['Hatch speed', 'Faster launches', 'dinos'],
  ['Nest health', 'More hearts', 'heart'],
  ['Tower power', 'Stronger hits', 'upgrades'],
  ['Power charge', 'Shorter cooldown', 'bolt'],
]
export const skins = ['Kiwi', 'Honey', 'Grape', 'Ocean', 'Peach', 'Blueberry']
export const hats = ['None', 'Cap', 'Crown', 'Bunny']
export const difficulties = ['Chill', 'Classic', 'Wild']
export const upgradeCost = (rank: number) => 45 + 30 * rank
export const challengeReward = 25
export function freshSave() {
  return {
    version: 1,
    best: 0,
    coins: 0,
    selected: 0,
    stage: 0,
    stars: Array<number>(stages.length).fill(0),
    records: Array<number>(stages.length).fill(0),
    medals: Array<number>(stages.length).fill(0),
    ranks: [0, 0, 0, 0],
    skins: [0, 1, 2, 3],
    hats: [0, 0, 0, 0],
    dyes: [0, 1, 2, 3],
    accessories: [0],
    difficulty: 1,
    sound: true,
    music: true,
  }
}
export type Save = ReturnType<typeof freshSave>
export function outfitCost(save: Save, skin: number, hat: number) {
  return (save.dyes.includes(skin) ? 0 : 50) + (save.accessories.includes(hat) ? 0 : hat * 35)
}
export function unlocked(save: Save) {
  const first = save.stars.findIndex((s) => !s)
  return first === -1 ? stages.length : first
}
const key = 'dino-rumble.save.v1'
export function load(): Save {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    const blank = freshSave()
    if (data?.version !== 1) return blank
    // Older v1 saves predate optional level goals.
    if (data.medals === undefined) data.medals = blank.medals
    for (const [k, v] of Object.entries(blank)) {
      if (Array.isArray(v)) {
        if (
          !Array.isArray(data[k]) ||
          data[k].length < v.length ||
          data[k].some((n: number) => !Number.isSafeInteger(n) || n < 0)
        )
          return blank
      } else if (typeof v !== typeof data[k]) return blank
    }
    if (
      !heroes[data.selected] ||
      !stages[data.stage] ||
      !difficulties[data.difficulty] ||
      data.skins.some((n: number) => !skins[n])
    )
      return blank
    return data
  } catch {
    return freshSave()
  }
}
export function store(save: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(save))
    return true
  } catch {
    return false
  }
}
export function reward(
  save: Save,
  won: boolean,
  hp: number,
  max: number,
  score: number,
  treasure = 0,
  completed = false,
) {
  const stage = save.stage
  const first = !save.stars[stage] && won
  const record = score > save.best
  const medal = won && completed && !save.medals[stage]
  if (medal) save.medals[stage] = 1
  const stars = won ? 1 + Number(hp / max >= 0.5) + Number(hp === max) : 0
  save.stars[stage] = Math.max(save.stars[stage], stars)
  save.best = Math.max(score, save.best)
  save.records[stage] = Math.max(score, save.records[stage])
  const coins =
    treasure +
    (medal ? challengeReward : 0) +
    (won ? (first ? 55 : 20) + stars * 10 + stage * 2 : Math.min(25, Math.floor(score / 200)))
  save.coins += coins
  if (won) save.stage = Math.min(stage + 1, stages.length - 1)
  const hero = heroes.find((h) => first && h.unlock === stage + 1)
  return { coins, record, stars, hero, medal }
}
