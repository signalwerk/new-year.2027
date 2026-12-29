# Dino Defenders

A single-player, three-level tower defense game built with Vite, TypeScript, Three.js and Web Audio. It runs entirely in the browser.

## Play

Open **dist/Dino-Defenders.html** in a WebGL 2 browser after building. This single file includes the game, art and fonts. For development, run the following commands with Node 22.12+ or Node 24 and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a static site, run `npm run build` and serve `dist/` over HTTP. `npm run preview` serves that build locally.

High scores, wins and best stars on each map, unlocked cards, your lineup, the last selected level, accessories and sound preference live in browser storage under `dino-defenders-v1`. The game keeps playing if storage is unavailable. Use the same browser and address to keep your progress. The local file and hosted game can have separate saves. Reloading starts a fresh round.

## Defend the eggs

**Blue star shields** mark your herd. **Red skulls** mark masked raiders coming from the caves. Keep them away from Pip and the eggs for eight waves. Pip starts with **ten eggs** in the big basket. Each raider that gets through eats one egg, except Boneheads eat two and bosses eat four. The eggs disappear from the basket and the counter together. Save at least one to win.

1. Open **Lineup** to scout the waves. Your first three cards are Tricera, Raptor and Seed pod. Try a Tricera nest on one trail and a Raptor nest on the other. Leave room for air defense later.
2. Pick a card and tap a **+** stump, tap the stump first, or drag a card onto the stump. Each nest hatches its first dinos immediately. Tap **Start wave** to start the timers. Your herd fights on its own.
3. **Watch your packs.** Each nest keeps two dinos active, or three Raptors. A timer appears when a nest is hatching a replacement. Tap a full nest to see the pack count. The two free guards come back on their own.
4. **Collect the loot.** Raiders toss fruit to the side of the trail. Tap a berry or sweep through several with your finger or the mouse button held down. Nearby drops stack and fade after 15 seconds at normal speed. Berry bushes give up a build spot to grow a steady crop. Wave clears add 15 berries between waves.
5. **Spend berries.** A green arrow marks an affordable upgrade. Upgrading a nest heals its pack and speeds up replacements. If there’s room, the nest hatches a new clutch right away. Each upgrade adds 50% of base damage and 35% of base health. At level 3 each dino hits twice as hard as at level 1. Count the eggs in a small nest, the heads on a Seed pod, the plants on a Berry bush or the bubbles on a Tar pit to see its level. Selling refunds the full price during setup and 65% during battle.
6. **Choose your cards.** Every run pauses after waves **2, 4 and 6**. Scout the next wave and pick one card to add to the tray for free. The price shown is what it costs to build. Picks after waves 4 and 6 also grant a power for the rest of this round. Calling the next wave early earns extra points.

**How close are they?** The moving skull tracks the raider with the shortest stretch of trail left. Watch it stop when Tricera blocks the way or slide back when Ankylo swings. When the skull reaches yellow or red, look for the matching ring on the island. A stop in the red zone earns a close save. The wave recap tells you how well the line held.

For extra control, tap a nest and then a trail to move the whole herd, or choose a raider for it to chase. **Rally** brings all herds to one spot and speeds up attacks for six seconds. Collecting 100 berries charges a **Stampede** up both trails. Spending berries leaves the charge intact. You can win every map with automatic combat alone.

Tap a raider to learn its weakness. Three arrows mark a Bonehead winding up for a charge. A Tricera in its way can send it flying back into the raiders behind it. Watch for the red ring where Diggers emerge. When packmates win a fight, they turn toward one another and hop. They can jump right back into action if another raider shows up. Tap **?** for the illustrated guide or tap Pip for a surprise.

| Card | Starting production | Strategy |
| --- | --- | --- |
| Tricera | 1 every 4s, up to 2 | Block ground raiders while a pack attacks |
| Raptor | Up to 2 every 3s, up to 3 active | Stay close to pack mates for faster attacks |
| Ankylo | 1 every 6s, up to 2 | Knock back groups and crack armor |
| Ptera | 1 every 4s, up to 2 | Hunt flyers first and soar over lava |
| Stego | 1 every 5s, up to 2 | Patrol lava vents and reach flyers |
| Para | 1 every 5s, up to 2 | Heal nearby friends every 4s |
| Seed pod | Fires automatically | Cover both trails including flyers, with reduced damage against armor |
| Tar pit | 45% slow | Keep ground raiders in range of Seed pods or tidal surges |
| Berry bush | 9 berries every 12s | Invest early for extra upgrades later |

Blocked or slowed raiders take 16% more damage. Keyboard shortcuts include **1–6** for cards, **L** for Lineup, **R** for Rally, **B** for Stampede, **Space** to start a wave or pause a fight, and **Esc** to cancel or pause. Switching tabs pauses a running battle.

## Island surprises and bosses

Waves **3, 5 and 7** each have one island surprise. The tracker gives a warning and arrows or a ring mark the affected trail. These events hit both teams. Flyers sail over all three. The timing and location stay the same when you retry a wave lineup.

On the last card pick, look for the portrait of the wave **8** boss. If you haven’t picked its counter yet, you’ll find it among the options. Each counter deals **double damage** to that boss. The tracker shows the boss’s health and warns before an attack. Your herd handles the fight automatically.

| Island | What to watch for | Boss attack | Best counter |
| --- | --- | --- | --- |
| Fern Hollow | A boulder rolls from the fork toward a cave, knocking down ground units | King Chomp’s giant sneeze blows nearby dinos away | Seed pods stay planted and keep firing |
| Cinder Peak | A fireball lands in the marked circle. Stegos can take the heat | Magma Max curls up and flips into a ground slam | Pteras can attack through the jump and avoid the slam |
| Shell Bay | A brief flood sweeps the trail and slows both teams | Captain Splash traps up to three nearby dinos in bubbles | Ankylos pop their own bubbles on contact |

## Trails and progress

| Island | Route | What to try |
| --- | --- | --- |
| Fern Hollow | Two trails merge at a fork | Block the junction and swarm the stalled pack |
| Cinder Peak | Two independent trails pass separate vents and approach opposite sides of the nest | Cover both fronts and put heatproof Stego near a vent |
| Shell Bay | The trails cross, split and return across opposite bridges | Cover the crossing with a Seed pod and catch stragglers on the bridges |

Each island cycles through four wave lineups. A win changes two of the encounters after card picks. For example, a return to Fern Hollow can bring Tunnel Race or Dino Bowling. The scout and card picker show the upcoming encounters. A loss, restart or reload keeps the current lineup of raiders so you can test another defense.

Every new pick stays in your collection, even if you lose. Win Fern Hollow to open Cinder Peak and unlock Stego. Win Cinder Peak to open Shell Bay and unlock Para. Before a round, tap a reserve in **Lineup**, then tap an unplaced starting card to replace it. You always start with three cards and finish with six. Saves from previous versions keep their unlocks and start with the first three valid cards of their old lineup.

Win with at least one egg for one star, five eggs for two stars, or all ten for three. Each level contributes its highest rating. At one, three, six and nine total stars, the team earns a red scarf, a crown, shades and a flower crown. Change accessories from the level picker. Level 3 upgrades open after wave four. Two stars let you buy them from the start. Four grant twenty extra starting berries.

## Development and verification

- `npm test` checks routes, crowd spacing, egg thefts, production timers, card breaks, combat, economy, save migration and balance. Full-round tests win all eight waves on all twelve island and wave combinations in 180–300 seconds without manual combat orders. They check the eight-raider limit, the Tricera countercharge, last-bend saves, boss attacks and weaknesses, hazard contact and interrupted victory hops. They also check that ignoring the drops or building only Raptor nests can lose.
- `npm run test:browser` uses Playwright and an installed copy of Chrome. It starts its own Vite server, exercises mouse and emulated touch controls, tests sweeping berries, upgrading, scouting, card picks, disappearing eggs, defeat and replay, then plays the campaign and reloads the save. It checks all three boss warnings, counter hints, island events and pack celebrations. Screenshots go in `.playtest/browser/`.
- `npm run test:production` rebuilds, verifies controls against the production preview, then opens the standalone file with networking disabled.
- `npm run portraits` renders the nineteen portraits from the articulated models used on the board. These PNGs are included in the source tree.
- `npm run format` formats the source and tests.

The development-only query `?verify` disables the animation loop for reproducible browser checks. The test harness can step the real simulation with `advance(seconds)` and read `game`, `view` and `fx`. Production uses the normal frame loop.

## Art and implementation

The [Three.js Diorama playbook](https://github.com/sloemo01/diorama) informed the camera, construction detail, contact shadows, animation layers and frame checks. The battlefield uses a fixed orthographic camera with a separate portrait angle to keep touch targets stable. The low-poly models, island geometry, illustrations, procedural ground textures, effects and synthesized sounds were made for this game.

`src/battle.ts` runs combat in 1/30-second steps. Defenders and raiders make space for one another on the ground and in the air. When eight raiders are visible, their entrance schedule pauses. Fighting, production and loot timers continue. `src/view.ts` interpolates their positions and rotations between steps. `src/levels.ts` defines routes, rosters, encounters and waves. `src/surprises.ts` keeps the event warnings, animated props and hit tests in sync. `src/island.ts` and `src/landmarks.ts` build the scenery. `src/toys.ts` poses the cast. `src/cast.ts` batches repeated joints using instanced meshes. A lighter rendering mode caps pixel count and caches static shadows on devices with fewer cores or sustained slow frames.

Third-party licenses for Three.js, Lilita One and Nunito ship in `public/licenses/` and in the offline copy.
