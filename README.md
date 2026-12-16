# Dino Rumble

A single-player herd defense game built with TypeScript, Vite, and Three.js. Protect the egg baskets through 12 stages across the jungle, volcano, and Crystal Isles.

## Play

[Play Dino Rumble on GitHub Pages](https://signalwerk.github.io/new-year.2027/)

Open **dist/index.html** in a WebGL 2 browser. The production build is a single offline HTML file containing the game, fonts, and third-party license notices. It makes no network requests. You can also put that file on a static host for a mobile-friendly link.

### Plan, defend, and adapt

1. **Scout the lanes.** Tap a count above a lane to see exactly which enemies are coming and how to counter them. Set up at your own pace. Star plots give the first upgrade free.
2. **Build a defense.** Tap a **+** on one of nine plots. The building menu pauses the action. On wider screens, you can also select a card on the left and plant directly. Tap a defense to upgrade and repair it or sell it. A new defense sells for full price until it enters play, then for half.
3. **Start the wave.** Tap a lane or drag to steer. Hatchlings launch automatically. Use the arrows or A and D on a keyboard. Press **Space** for the hero power, **R** to rotate the gates, **F** to toggle double speed, and **P** or **Escape** to pause.
4. **Choose a bonus.** Between waves, collect three berries and pick one of three bonuses. Surviving defenses heal two points. You keep your towers, berries, and bonuses for the current level.
5. **Try the bonus goal.** Tap the trophy strip below the gates for a tip. Complete the goal and win to earn 25 extra coins once per level. A green check on the map marks each completed goal. Goals are optional.

### Pick a defense

| Defense | Berries | Where it helps |
| --- | ---: | --- |
| Berry popper | 4 | Fires straight ahead. Keep it behind a blocker. |
| Ice bloom | 5 | Slows packs and strips a shell's armor while chilled. |
| Thorn log | 3 | Soaks up bites and pokes attackers. Gliders leap over the first defense they meet. |
| Berry bush | 4 | Generates berries. A quiet back row is a good place to invest early. |
| Coco drop | 7 | Lobs blasts into nearby lanes. Deals extra damage to chilled enemies. |

### Work the gates

- **Herd** spends one of three charges to send four hatchlings. When empty, it sends just one. Switch lanes to let it recharge faster.
- **Harvest** pays one berry for every three runners. Every eight knockouts also earn a berry.
- The third gate can be **Boom** for splash damage, **Frost** for twins that chill targets, or **Tank** for a tougher, armor-piercing runner.
- Rotate freely before a wave. In a wave, each rotation needs 3.6 seconds to recharge. Steer through both pickups in the same wave to summon a stampede.

Finish with at least half of your hearts for two stars, or full hearts for three. Spend coins in **Dinos** or **Upgrades**. Use **Map** to replay levels. Open **Settings** for difficulty, music, sounds, and controls.

| Hero | Unlock | Ability |
| --- | --- | --- |
| Pip the T. rex | Starting hero | Mega roar pushes raiders back and deals damage |
| Sunny the Triceratops | Clear level 2 | Horn rush hatches armored reinforcements |
| Plum the Stegosaurus | Clear level 5 | Ice stomp freezes the wave |
| Fizz the Dilophosaurus | Clear level 8 | Hatch party triples the launch rate |

The best single-level score, stage records, stars, bonus goals, coins, upgrades, cosmetics, and settings stay in browser local storage under `dino-rumble.save.v1`. Scores and rewards are recorded at victory or defeat. Restarting or leaving mid-level discards the unfinished round. Saves are local to the current browser and origin. Direct-file storage support varies by browser, so keep the same file path or use a stable static URL. The game warns you if a save fails.

## Develop

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

`npm run build` runs the TypeScript check and creates the standalone file. `npm run preview` serves the production build locally.

The [GitHub Pages workflow](https://github.com/signalwerk/new-year.2027/actions/workflows/pages.yml) builds and tests every push using Node.js 24. Successful runs on `main` publish the contents of `dist/`. You can also run the workflow manually from the Actions tab.

The battle simulation in `src/battle.ts` runs at 60 fixed updates per game second. `src/tactics.ts` defines wave patterns, lane assignments, defenses, goals, and bonuses. Rendering, input, and sound are separate from the simulation. `src/progress.ts` handles rewards and saves. The dinosaur models, terrain, and logo are created in code.

## Verify

```sh
npm test
npm run balance
npx playwright install chromium
npm run test:browser
```

The browser tests build the game and open it offline in isolated Chromium profiles. They exercise desktop controls and touch emulation, including a complete win, purchases, a reload, a defeat, and a retry.

The balance report counts wins across nine deterministic runs per stage and strategy. The seeds vary lane assignments, star plots, special gates, and bonus offers. The Classic scripts gain one permanent upgrade rank every three stages, up to rank three. Hero columns use an Ice bloom and Coco drop combination and skip heroes that have not yet unlocked.

| Script | Decisions |
| --- | --- |
| idle | No building, steering, or powers |
| park | Stay on the multiplier and use powers |
| aim | Track nearby enemies and use powers without building |
| static | Build towers without steering or using powers |
| pop | Use only Poppers, steer, rotate gates, and use powers |
| casual | Build a mix starting with Poppers and respond about once per second without rotating |
| track | Use the same build as casual, react twice as often and rotate gates |
| Chill | Sweep across lanes with Poppers and no permanent upgrades |
| Wild | Use a fully upgraded ice and Coco build with Pip, switching to Plum after her unlock |

The regression tests also check campaign completion in each difficulty, the benefit of mixing defenses in the finale, and the feasibility of every optional goal. Scripted runs catch balance regressions. They cannot measure how children experience the game.
