'use strict';
// power-ups, special moves, controls (UP=pitch down!, DOWN=pitch up,
// RIGHT/LEFT roll, SPACE guns, ALT/ENTER missile, SHIFT/Ctrl throttle,
// F1 view toggle, F2 HUD), 4 weapons (heat seeker ×8 lock-on, backfire
// ×8, glidebombs ×2 with manual detonate, heavy cannons w/ close homing),
// special moves (Loop D-D-U, Roll R-D-L-U, Cobra U-U-D, Quickturn D-D-L),
// ~500-750ms combo window. MODELS/ARCTIC = arctic level. Pilots:
// KESTREL/ANDY/BRUCE/GHOST (.PAL). Bandits: F14, MIG29 (.MOV). HISCORE.DAT.
const DATA = (() => {
  const WORLD = { w: 480, h: 640 };       // screen-space dogfight arena
  const PLAYER = {
    x: 240, y: 480, speed: 3.2,           // scroll speed baseline
    hp: 100, radius: 10,
    throttle: 0.6,                        // 0..1, shift up / ctrl down
    guns: { dmg: 8, rate: 9, spread: 0.05, range: 340 },
    missiles: 8, backfires: 8, bombs: 2,
    power: 60, powerMax: 100, powerRegen: 6,
    roll: 0, pitch: 0,
  };
  const ENEMY_TYPES = {
    f14:  { hp: 40, speed: 2.4, dmg: 6,  color: '#90a4ae', score: 100, name: 'F-14' },
    mig29:{ hp: 55, speed: 2.0, dmg: 9,  color: '#a1887f', score: 150, name: 'MiG-29' },
    ghost:{ hp: 30, speed: 3.0, dmg: 5,  color: '#4dd0e1', score: 200, name: 'GHOST' }, // easter egg pilot
  };
  const MISSION = { duration: 150, spawnStart: 2.0, spawnInterval: 3.2, targetScore: 1500 };
  const SPECIALS = {
    cost: 35, window: 0.7,               // 500-750ms per README
    loop:     { seq: ['down','down','up'],     name: 'LOOP',      time: 1.6, effect: 'loop' },
    cobra:    { seq: ['up','up','down'],       name: 'COBRA',     time: 1.2, effect: 'cobra' },
    quickturn:{ seq: ['down','down','left'],   name: 'QUICKTURN', time: 0.4, effect: 'quickturn' },
    roll:     { seq: ['right','down','left','up'], name: 'BARREL ROLL', time: 0.8, effect: 'roll' },
  };
  const POWERUPS = [
    { type: 'missiles', label: 'MISSILE REFILL', color: '#ff7043' },
    { type: 'shield',   label: 'SHIELD',         color: '#4fc3f7' },
    { type: 'score',    label: 'SCORE +500',     color: '#ffd54f' },
  ];
  return { WORLD, PLAYER, ENEMY_TYPES, MISSION, SPECIALS, POWERUPS };
})();
if (typeof module !== 'undefined') module.exports = DATA;
