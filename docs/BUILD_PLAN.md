# Build plan — Arctic Wing Patrol

MODELS/ARCTIC configs + TEXTURE.LST (15 map tiles, sky hi/med/lo). Pilot .PAL names KESTREL/ANDY/BRUCE/GHOST; bandit .MOV models F14/MIG29; HISCORE.DAT; DSSAMPLE.VCD.

Design: vertical-scroll dogfight (Afterburner-like) faithful to README:
- UP=pitch down / DOWN=pitch up (inverted, per original), LEFT/RIGHT roll
- SHIFT/Ctrl throttle; SPACE guns; ALT/ENTER heat seeker (needs lock)
- B backfire (rear shot); G glidebomb (drops, detonates, AoE)
- Powerbar fuels specials; power-ups drop from kills
- Special moves via direction sequences in ~0.7s window:
  LOOP D-D-U, COBRA U-U-D, QUICKTURN D-D-L, ROLL R-D-L-U
- F1 view toggle, F2 HUD toggle (game.js)
- 150s arctic patrol; F-14/MiG-29/GHOST bandits; score + HISCORE
  (localStorage)

Files: js/data.js (spec), js/sim.js (headless sim), js/render.js
(canvas arctic renderer), js/game.js (input/F1/F2/menus), tests/smoke.js
(17 checks).
