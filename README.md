# Single File

A one-button physics game about keeping a procession of little marching creatures alive.

    npm install
    npm run dev        # also prints a network address to open on a phone in the same Wi-Fi
    npm run build      # static files in dist/, runs from any folder or host

**Tap** (or space) and the leader hops, leaving three little strokes on the ground. Everyone
behind hops when they reach them. There is one hop, always the same height: timing is everything.

- Outlined things are toys: push, ride or topple them. Solid black kills.
- When the road divides, half the crowd goes each way and one tap makes both front-runners hop.
  Mind both roads. High platforms are a choice: more friends up there, more trouble below.
- Land in the spoon of a catapult and it throws you to a shelf full of friends. Marching across it does nothing.
- A bell above one road opens the black gate on the other. Without it the first three break it with their heads.
- Hop into the button with the arrow and gravity turns. The ceiling is full of friends, but it ends in mid-air:
  hop into the second button to get back down, or fall into the sky.
- Black ones trade one for one. Land on them, or topple a toy onto them. The spiky ones can't be
  landed on. Birds fly at hopping height.
- The further back in the line, the less exactly a hop is copied, and a big crowd is a longer line. Hop with room to spare.
- Rollers and charging black ones move through the whole line: hop early, or the tail pays. Traps are set off by the
  first ones for everybody behind. The snapper in the pit grabs whoever crosses it too low.
- **The hop is passed on.** When the danger goes down the line one by one, a tap belongs to the next one still standing,
  and runs back through the crowd faster than the danger does. Even the very last one can be saved. If the front-runner
  is caught just after the tap, its hop is handed to the one behind.
- On the way the crowd is split up in different ways. Three roads mean three front-runners. Six take the mine cart, which hops
  as one and falls as one. Half of them can merge into one big walker that flattens everything black but cannot walk on air.
  On the moon road the same tap is one long flight.
- A black bird carries some of them off in a cage. Hop when it dips: every knock breaks it a little more, the third sets them free.
- Ten dots make a new walker. Strays, friends in bubbles and oncoming processions join when touched.
- Hop through the X2 hoop: one goes in, two come out, as often as it has pips. Knock a cage three times to free who is inside.
- Bombs light on the first touch and take the road with them. Saws show their reach. When the giant comes, don't dawdle.
- Every walker's steps count, so a big crowd scores faster.
- The button at the top, `P` or `Esc` pauses, `M` mutes. The band gains instruments as the crowd grows.

## Where things are

| File | What |
| --- | --- |
| `src/tuning.ts` | All the numbers that shape the feel |
| `src/level.ts` | The scenes (pits, bridges, seesaws, ...) and when they appear |
| `src/sim.ts` | Physics and rules, no DOM |
| `src/render.ts` | The sticker look and its lettering |
| `src/audio.ts` | The marching band |
| `tools/playtest.ts` | `npm run playtest`: a bot plays many runs and reports where walkers are lost |

The lettering uses [Allo](https://allo.joshpuckett.me/) by Josh Puckett under the
[SIL Open Font License](public/fonts/OFL.txt). The bundled webfont is a printable ASCII
subset of Allo 1.2.5 with `ROND=100`, `wght=700`, `opsz=14` and tabular digits (`tnum`).
