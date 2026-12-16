# Dino Defenders

A single-player, three-level tower defense game built with Vite, TypeScript, Three.js and Web Audio. It runs entirely in the browser.

## Play

Open **dist/Dino-Defenders.html** in a WebGL 2 browser after building. This single file includes the game, art and fonts. For development, run the following commands with Node 22.12+ or Node 24 and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a static site, run `npm run build` and serve `dist/` over HTTP. `npm run preview` serves that build locally.

High scores, best stars on each map, the last selected level, equipment and sound preference live in browser storage under `dino-defenders-v1`. The game keeps playing if storage is unavailable. Use the same browser and address to keep your progress. The local file and hosted game can have separate saves. Reloading starts a fresh round.

## Defend the eggs

**Blue star shields** mark your team. **Red skulls** mark masked raiders coming out of the caves. Keep them away from Pip and the eggs for eight waves. Every raider that gets through costs hearts. You lose at zero.

1. Pick a card and tap a stump marked **+**, tap the stump first, or drag a card onto a stump. Selling refunds the full price during setup and 65% during battle.
2. Start the wave. Nests hatch dinos that fight on their own, earn berries and return six seconds after getting tired. Blocked and slowed raiders take 16% more damage.
3. Tap a raider or swipe a pack to fire Pip's **bops**. You get three shots, with a free refill of one every 2.4 seconds. Splash hits earn bonus points. After ten hits, press **Stampede** to send a herd up both trails. Keep a charge ready for a big rush. On the last bend, a flashing red ring warns of a breach. Finish that raider with a direct bop to get your shot back and 50 bonus points.
4. Tap a blue shield or a nest. Tap a trail to move the squad or a raider to chase it. The star button triggers a special move. All squads share an 18-second timer. Tap a built structure to upgrade or sell.
5. Tap **Rally** and pick a spot or raider. The whole team attacks faster for six seconds, then returns to its posts. Aim **Meteor** ahead of a crowd to stun and throw it back.
6. Build between waves or start the next one early for extra points. After waves two and five, pick a free power for the rest of the round. The game pauses while you choose.
7. Watch for red rings. Diggers pop up farther down the trail, and helmets protect them and Boneheads from bops and stampedes. When King Chomp starts to roar, tap him or his health bar to interrupt with a bop.

Tap **?** to pause for the illustrated guide at any time. Tap Pip in the hatchery for a surprise.

| Defender | Role | Star move |
| --- | --- | --- |
| Triceratops | Two blockers stall ground raiders | Shield increases blocking capacity and prevents damage |
| Raptor | Three hunters gain damage when together | Frenzy doubles movement and attack speed |
| Ankylosaur | A tail swipe knocks back groups | Quake launches nearby ground raiders |
| Pterodactyl | A flying pair dives on ground and aerial targets | Air rush hunts the front raider anywhere for double damage |
| Stegosaurus | Cinder Peak's heatproof guard can reach flyers | Flare hits nearby enemies |
| Parasaurolophus | Shell Bay's singing guard heals nearby friends | Encore revives and heals the team |

Seed pods fire automatically. Tar pits coat nearby sections of trail and slow ground raiders. On Cinder Peak, build for air defense and use the vents to your advantage. On Shell Bay, catch packs on the tidal bridges and focus the pink Bloombacks before they heal a crowd.

Keyboard shortcuts include **1–6** for cards, **R** for Rally, **M** for Meteor, **B** for Stampede, **S** for the selected squad's star move, **Space** to start a wave or pause a fight, and **Esc** to cancel or pause. Switching tabs pauses a running battle.

## Progress

Win a level to unlock the next. Earn one star for winning, two with at least ten hearts, and three with all twenty. Each level contributes its highest rating. At one, three, six and nine total stars, the team earns a red scarf, a crown, shades and a flower crown. Two stars unlock rank-three upgrades. Four grant twenty extra starting berries. Change accessories from the level picker.

## Development and verification

- `npm test` runs fixed-step combat, economy, target, progression and balance tests. The full-round tests play all eight waves on every map and check for a 180–300 second win at normal speed.
- `npm run test:browser` uses Playwright and an installed copy of Chrome. It starts its own Vite server, exercises mouse and emulated touch controls, tests swipe attacks, stampedes, boss interrupts, defeat and replay, plays the campaign and reloads the save. Screenshots go in `.playtest/browser/`.
- `npm run test:production` rebuilds, verifies controls against the production preview, then opens the standalone file with networking disabled.
- `npm run portraits` renders the eleven portraits from the same articulated models used on the board. These PNGs are included in the source tree.
- `npm run format` formats the source and tests.

The development-only query `?verify` disables the animation loop for reproducible browser checks. The test harness can step the real simulation with `advance(seconds)` and read `game` and `view`. Production uses the normal frame loop.

## Art and implementation

The [Three.js Diorama playbook](https://github.com/sloemo01/diorama) informed the camera, construction detail, contact shadows, animation layers and frame checks. The battlefield uses a fixed orthographic camera with a separate portrait angle to keep touch targets stable. The low-poly models, island geometry, illustrations, procedural ground textures, effects and synthesized sounds were made for this game.

`src/battle.ts` runs combat in 1/30-second steps. `src/levels.ts` defines routes, rosters, encounters and waves. `src/island.ts` and `src/landmarks.ts` build the scenery. `src/toys.ts` poses the cast. `src/cast.ts` batches repeated joints using instanced meshes. A lighter rendering mode caps pixel count and caches static shadows on devices with fewer cores or sustained slow frames.

Third-party licenses for Three.js, Lilita One and Nunito ship in `public/licenses/` and in the offline copy.
