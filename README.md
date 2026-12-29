# Arctic Wing Patrol

![Concept art: A grey fighter loops out of a missile's path above arctic ice floes while a bandit burns.](docs/concept-art.svg)

Fast aerial dogfights over the Arctic with four weapons, power-ups and special-move key combos.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://arctic-wing-patrol.vercel.app

![arctic-wing-patrol Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, sim.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["resize, paintIce, backdrop, clouds"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Local Runtime"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Four weapons** — heavy machine cannons with close-range homing,
  lock-on heat seekers (max 8), backfiring missiles for tailing bandits
  (max 8), and guided glidebombs (max 2) that detonate on a fuse with
  area damage.
- **Bandit roster** — F-14s, MiG-29s, and a rare GHOST flight (a nod to
  the pilot `.PAL` files), each with distinct health, speed, and damage.
- **Hiscore** — `HISCORE.DAT` is honoured via localStorage persistence.

## Controls

| Input | Action |
|---|---|
| UP / DOWN (or W / S) | Pitch down / pitch up (inverted, per original) |
| LEFT / RIGHT (or A / D) | Roll |
| SPACE | Fire guns |
| ALT or ENTER | Fire missile (requires lock) |
| B | Fire backfire |
| G | Drop glidebomb |
| SHIFT / CTRL | Throttle up / down |
| Direction sequences | Special moves |
| F1 / F2 | Toggle view / HUD |
| ENTER | Start / restart |

Special moves: LOOP = Down, Down, Up · COBRA = Up, Up, Down ·
QUICKTURN = Down, Down, Left · BARREL ROLL = Right, Down, Left, Up.
Sequences must be entered within roughly 700 ms.

## Getting Started

No build step is required. Serve the folder with any static file server (or open `game/index.html` directly in a modern browser) and press ENTER at the title screen to begin the patrol.

## Game Content

The patrol runs for 150 seconds against escalating waves of bandits. Kills award score, feed the powerbar, and drop power-ups — missile refills, timed shields, and bonus score pops — that drift down-screen for collection.

## Project Structure

```
game/
  index.html        — canvas shell
  js/data.js        — spec: weapons, bandits, specials, mission
  js/sim.js         — headless simulation core (no DOM)
  js/render.js      — arctic terrain + entity renderer
  js/game.js        — input, sequences, menus, F1/F2 toggles
  tests/smoke.js    — 17-check headless test suite
wiki/               — design documentation pages
```

The simulation core is deliberately DOM-free so the entire game logic —
weapons, AI, specials, win/lose — is exercised by `node
game/tests/smoke.js` without a browser.

## Roadmap

- Hidden special moves hinted at in the README (Speed-Up, Airbrake,
  Fist of Fire, Cloaking, Disrupt controls)
- WebAudio chiptune music

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
