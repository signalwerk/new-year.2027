# Dino Rumble

A single-player herd defense game built with TypeScript, Vite, and Three.js. Protect the egg baskets through 12 stages across the jungle, volcano, and Crystal Isles.

## Play

[Play Dino Rumble on GitHub Pages](https://signalwerk.github.io/new-year.2027/)

Open **dist/index.html** in a WebGL 2 browser. The production build is a single offline HTML file containing the game, fonts, and third-party license notices. It makes no network requests. You can also put that file on a static host for a mobile-friendly link.

- Tap **Play**, then drag left and right on the field. On desktop, you can use the mouse, arrow keys, or A and D. Hatchlings run automatically. A ×3 gate turns one hatchling into three.
- Tap a **+** pad to spend berries on a Berry popper or Ice bloom. Tap a built tower to upgrade it. Every eight knockouts gives one berry. Towers and berries last for one level.
- Tap the lightning button or press **Space** for a special ability. Press **P** or **Escape** to pause.
- Guide your hatchlings through both pickups in one wave for a bonus stampede. Stop raiders before they cross the dotted line. Hatchlings that reach the far end score bonus points.
- Win with at least half of your hearts for two stars, or every heart for three. Spend coins in **Dinos** or **Upgrades**. Use **Map** to replay levels. Look in **Settings** for difficulty, music, sounds, and the control guide.

| Hero | Unlock | Ability |
| --- | --- | --- |
| Pip the T. rex | Starting hero | Mega roar pushes raiders back and deals damage |
| Sunny the Triceratops | Clear level 2 | Horn rush hatches armored reinforcements |
| Plum the Stegosaurus | Clear level 5 | Ice stomp freezes the wave |
| Fizz the Dilophosaurus | Clear level 8 | Hatch party triples the launch rate |

The best single-level score, stage records, stars, coins, upgrades, cosmetics, and settings stay in browser local storage under `dino-rumble.save.v1`. Scores and rewards are recorded at victory or defeat. Restarting or leaving mid-level discards the unfinished round. Saves are local to the current browser and origin. Direct-file storage support varies by browser, so keep the same file path or use a stable static URL. The game warns you if a save fails.

## Develop

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

`npm run build` runs the TypeScript check and creates the standalone file. `npm run preview` serves the production build locally.

The [GitHub Pages workflow](https://github.com/signalwerk/new-year.2027/actions/workflows/pages.yml) builds and tests every push using Node.js 24. Successful runs on `main` publish the contents of `dist/`. You can also run the workflow manually from the Actions tab.

The battle simulation in `src/battle.ts` runs at 60 fixed updates per second. Rendering, input, and sound are separate from the simulation. `src/progress.ts` handles rewards and saves. The dinosaur models, terrain, and logo are created in code.

## Verify

```sh
npm test
npm run balance
npx playwright install chromium
npm run test:browser
```

The browser tests build the game and open it offline in isolated Chromium profiles. They exercise desktop controls and touch emulation, including a complete win, purchases, a reload, a defeat, and a retry.

The balance report shows remaining hearts or the wave of defeat for scripted strategies. By default it raises every upgrade by one rank every three levels. The separate campaign regression test checks all stages with the following loadouts.

| Mode | Simulated player |
| --- | --- |
| Chill | Pip sweeps between gates with no permanent upgrades |
| Classic | Pip tracks the nearest threat with the standard upgrade schedule |
| Wild | Fully upgraded Pip, switching to Plum after her unlock |

These simulations help catch changes in difficulty. They do not measure how children experience the game.
