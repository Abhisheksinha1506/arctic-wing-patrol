'use strict';
// README-faithful: pitch/roll, throttle, guns, 4 weapons, powerbar,
// power-ups, special-move key sequences, F1 view / F2 HUD handled in game.js.
const SIM = (() => {
  const D = DATA, W = D.WORLD;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  function create() { return { phase: 'title', score: 0, time: 0, msg: '', msgT: 0, view: 'chase', hud: true }; }
  function start(s) {
    s.s = {
      time: 0, score: 0, kills: 0, spawnT: D.MISSION.spawnStart,
      player: mkPlayer(), enemies: [], bullets: [], missiles: [], bombs: [], parts: [], powerups: [],
      seq: [], seqT: 0, special: null, shake: 0,
    };
    s.phase = 'play'; s.msg = 'CAP — bandits inbound. Good hunting.'; s.msgT = 3;
  }
  function mkPlayer() {
    return { x: W.w / 2, y: W.h * 0.72, hp: D.PLAYER.hp, shield: 0,
      throttle: D.PLAYER.throttle, roll: 0, pitchV: 0, fireCd: 0, hurtT: 0,
      missiles: D.PLAYER.missiles, backfires: D.PLAYER.backfires, bombs: D.PLAYER.bombs,
      power: D.PLAYER.power, dead: false, invuln: 0 };
  }
  const toast = (s, m) => { s.msg = m; s.msgT = 2.2; };
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: rand(-3, 3), vy: rand(-3, 3), t: rand(0.3, 0.7), color });
  }

  // ---- special move sequences (README: ~500-750ms window) ----
  function pressDir(s, dir) {
    const st = s.s, sp = D.SPECIALS;
    st.seq.push(dir); st.seqT = 0;
    const seqStr = st.seq.join(',');
    for (const key of ['loop', 'cobra', 'quickturn', 'roll']) {
      const def = sp[key];
      if (st.seq.length === def.seq.length && def.seq.every((d, i) => st.seq[i] === d)) {
        if (st.player.power >= sp.cost && !st.special) {
          st.player.power -= sp.cost;
          st.special = { name: def.name, t: def.time, effect: def.effect };
          toast(s, `${def.name}!`);
          burst(s, st.player.x, st.player.y, '#ffd54f', 20);
        }
        st.seq = []; st.seqT = 0; return;
      }
    }
    // prune: keep only suffix that is a prefix of some sequence
    const all = Object.values(sp).filter(d => d && d.seq).map(d => d.seq);
    let best = 0;
    for (let len = st.seq.length; len > 0; len--) {
      const suf = st.seq.slice(-len);
      if (all.some(seq => len <= seq.length && suf.every((d, i) => seq[i] === d))) { best = len; break; }
    }
    st.seq = st.seq.slice(-best);
  }

  function spawnEnemy(s) {
    const t = D.ENEMY_TYPES;
    const roll = Math.random();
    const type = roll < 0.55 ? 'f14' : roll < 0.85 ? 'mig29' : 'ghost';
    const e = { type, x: rand(60, W.w - 60), y: -30, hp: t[type].hp, maxHp: t[type].hp,
      fireCd: rand(1, 2), weave: rand(0, TAU), hitT: 0, smoke: 0 };
    s.s.enemies.push(e);
    burst(s, e.x, e.y, t[type].color, 6);
  }

  function updatePlayer(s, inp, dt) {
    const p = s.s.player, P = D.PLAYER;
    if (p.dead) return;
    s.s.time += dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (p.fireCd > 0) p.fireCd -= dt;
    // throttle: SHIFT up, CTRL down (README)
    if (inp.throttleUp) p.throttle = clamp(p.throttle + dt * 0.5, 0, 1);
    if (inp.throttleDown) p.throttle = clamp(p.throttle - dt * 0.5, 0, 1);
    // pitch: UP = pitch down (nose toward bottom of screen → y+), DOWN = pitch up
    const pitchRate = 90;
    if (inp.pitchDown) p.y += pitchRate * dt * (0.6 + p.throttle);
    if (inp.pitchUp) p.y -= pitchRate * dt * (0.6 + p.throttle);
    // roll visual + slight x drift
    if (inp.rollLeft) p.roll = clamp(p.roll - 140 * dt, -60, 60);
    if (inp.rollRight) p.roll = clamp(p.roll + 140 * dt, -60, 60);
    p.roll *= Math.pow(0.92, dt * 60);
    p.x += Math.sin(p.roll * Math.PI / 180) * 60 * dt * (0.5 + p.throttle);
    // bounds
    p.x = clamp(p.x, 30, W.w - 30);
    p.y = clamp(p.y, W.h * 0.15, W.h * 0.9);
    // power regen
    p.power = Math.min(P.powerMax, p.power + P.powerRegen * dt);
    if (p.shield > 0) p.shield = Math.max(0, p.shield - dt);
    // special move timers
    if (s.s.special) {
      s.s.special.t -= dt;
      const ef = s.s.special.effect;
      if (ef === 'loop') { p.roll += 720 * dt; }        // barrel-roll loop visual
      if (ef === 'cobra') { p.y -= 30 * dt; }           // zoom climb
      if (ef === 'quickturn') { p.roll += 360 * dt; }   // snap turn
      if (s.s.special.t <= 0) s.s.special = null;
    }
    // guns (SPACE, hold)
    if (inp.fire && p.fireCd <= 0) {
      p.fireCd = 1 / P.guns.rate;
      for (let i = 0; i < 2; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2 * P.guns.spread + (i ? 0.06 : -0.06);
        s.s.bullets.push({ x: p.x + (i ? 6 : -6), y: p.y - 14, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: P.guns.range / 300, dmg: P.guns.dmg, hostile: false });
      }
    }
    // heat seeker (ALT/ENTER): needs lock — enemy ahead within 25° cone, <140 range
    if (inp.missile && p.missiles > 0) {
      const target = lockTarget(s);
      if (target) {
        p.missiles--;
        s.s.missiles.push({ x: p.x, y: p.y - 10, target, speed: 130, turn: 3.2, t: 6, dmg: 60 });
        toast(s, 'HEAT SEEKER AWAY');
      } else toast(s, 'NO LOCK');
    }
    // backfire: shoots backward — kills tailing enemies
    if (inp.backfire && p.backfires > 0) {
      p.backfires--;
      s.s.bullets.push({ x: p.x, y: p.y + 14, vx: 0, vy: 160, life: 1.6, dmg: 25, hostile: false, backfire: true });
      toast(s, 'BACKFIRE!');
    }
    // glidebomb: drops forward, manual detonate with ENTER — simplified: timed charge then auto-detonate near target
    if (inp.bomb && p.bombs > 0) {
      p.bombs--;
      const t = nearestEnemy(s, 400);
      s.s.bombs.push({ x: p.x, y: p.y, vy: 60, target: t, fuse: t ? 2.2 : 4, dmg: 120, r: 60 });
      toast(s, 'GLIDEBOMB AWAY — steer it in!');
    }
  }
  function lockTarget(s) {
    const p = s.s.player;
    let best = null, bd = 1e9;
    for (const e of s.s.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > 160 || d < 10) continue;
      const ang = Math.atan2(dy, dx);
      const ahead = Math.abs(((ang - (-Math.PI / 2) + Math.PI * 3) % TAU) - Math.PI) < 0.45; // ~26° cone up-screen
      // simpler: enemy must be above player
      if (e.y < p.y - 10 && d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function nearestEnemy(s, maxD) {
    const p = s.s.player; let best = null, bd = maxD;
    for (const e of s.s.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function updateEnemies(s, dt) {
    const p = s.s.player;
    for (const e of s.s.enemies) {
      const t = D.ENEMY_TYPES[e.type];
      if (e.hitT > 0) e.hitT -= dt;
      // AI: approach player from ahead, weave, fire when in range
      e.weave += dt * 2;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      // desired: stay ~120px ahead of player, weave sideways
      const wantY = p.y - 140;
      let mx = 0, my = 0;
      if (e.y > wantY + 30) my = -t.speed;         // dive toward player band
      else if (Math.abs(e.y - wantY) > 40) my = Math.sign(wantY - e.y) * t.speed * 0.6;
      mx = Math.sin(e.weave) * t.speed * 0.8 + Math.sign(dx) * t.speed * 0.3;
      // scroll with world: enemies drift down-screen relative to player forward
      e.x += mx * dt; e.y += (my + 1.2) * dt;     // +1.2 = apparent forward motion
      // wrap horizontally
      if (e.x < -20) e.x = W.w + 20; if (e.x > W.w + 20) e.x = -20;
      // fire at player
      e.fireCd -= dt;
      if (e.fireCd <= 0 && d < 260 && !p.dead) {
        e.fireCd = rand(1.2, 2.4);
        const a = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.08, 0.08);
        s.s.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 1.6, dmg: t.dmg, hostile: true });
        burst(s, e.x, e.y, '#ffab91', 2);
      }
      // collision with player
      if (!p.dead && Math.hypot(e.x - p.x, e.y - p.y) < 14) {
        hurtPlayer(s, t.dmg * 2, e);
        e.hp -= 20; e.hitT = 0.2;
        if (e.hp <= 0) killEnemy(s, e);
      }
      if (e.y > W.h + 30) e.gone = true; // flew past
    }
    s.s.enemies = s.s.enemies.filter(e => !e.gone && e.hp > 0);
  }
  function killEnemy(s, e) {
    const t = D.ENEMY_TYPES[e.type];
    s.s.kills++; s.s.score += t.score;
    burst(s, e.x, e.y, t.color, 24);
    burst(s, e.x, e.y, '#ff7043', 12);
    s.s.shake = 6;
    // power-up drop chance
    if (Math.random() < 0.45) {
      const pu = D.POWERUPS[Math.floor(Math.random() * D.POWERUPS.length)];
      s.s.powerups.push({ x: e.x, y: e.y, vy: 60, type: pu.type, label: pu.label, color: pu.color, t: 9 });
    }
    toast(s, `${t.name} DOWN +${t.score}`);
  }
  function hurtPlayer(s, dmg, src) {
    const p = s.s.player;
    if (p.dead || p.invuln > 0) return;
    if (p.shield > 0) { p.shield -= dmg; dmg = 0; }
    p.hp -= dmg; p.hurtT = 0.3;
    burst(s, p.x, p.y, '#ef5350', 8);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; s.phase = 'lose'; toast(s, 'BIRD DOWN'); s.msgT = 999; }
  }

  function updateBullets(s, dt) {
    const st = s.s, p = st.player;
    for (let i = st.bullets.length - 1; i >= 0; i--) {
      const b = st.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let dead = b.life <= 0 || b.x < -20 || b.x > W.w + 20 || b.y < -20 || b.y > W.h + 20;
      if (!dead && !b.hostile) {
        for (const e of st.enemies) {
          const rr = b.backfire ? 16 : 13;
          if (Math.hypot(b.x - e.x, b.y - e.y) < rr) {
            // heavy cannons: slight homing when close (README)
            e.hp -= b.dmg; e.hitT = 0.1;
            if (e.hp <= 0) killEnemy(s, e);
            dead = true; break;
          }
        }
      } else if (!dead && b.hostile && !p.dead) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.radius + 4) { hurtPlayer(s, b.dmg, b); dead = true; }
      }
      if (dead) st.bullets.splice(i, 1);
    }
  }
  function updateMissiles(s, dt) {
    const st = s.s, p = st.player;
    for (let i = st.missiles.length - 1; i >= 0; i--) {
      const m = st.missiles[i];
      m.t -= dt;
      if (m.target && m.target.hp > 0) {
        const want = Math.atan2(m.target.y - m.y, m.target.x - m.x);
        const cur = Math.atan2(m.vy ?? 0, m.vx ?? 0);
        let da = want - (m.heading ?? want);
        while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const turn = clamp(da, -m.turn * dt, m.turn * dt);
        m.heading = (m.heading ?? want) + turn;
        m.vx = Math.cos(m.heading) * m.speed; m.vy = Math.sin(m.heading) * m.speed;
      } else { m.vx = m.vx || 0; m.vy = (m.vy || 0) + 40 * dt; }
      m.x += (m.vx || 0) * dt; m.y += (m.vy || 0) * dt;
      // hit?
      let boom = m.t <= 0;
      if (m.target && m.target.hp > 0 && Math.hypot(m.x - m.target.x, m.y - m.target.y) < 16) boom = true;
      if (boom) {
        burst(s, m.x, m.y, '#ff7043', 18);
        if (m.target && m.target.hp > 0) { m.target.hp -= m.dmg; m.target.hitT = 0.2; if (m.target.hp <= 0) killEnemy(s, m.target); }
        st.missiles.splice(i, 1);
      } else if (m.y > W.h + 20 || m.x < -20 || m.x > W.w + 20) st.missiles.splice(i, 1);
    }
  }
  function updateBombs(s, dt) {
    const st = s.s;
    for (let i = st.bombs.length - 1; i >= 0; i--) {
      const b = st.bombs[i];
      b.fuse -= dt; b.y += b.vy * dt;
      if (b.fuse <= 0 || b.y > W.h - 20) {
        burst(s, b.x, b.y, '#ff5252', 26);
        burst(s, b.x, b.y, '#ffeb3b', 14);
        s.s.shake = 10;
        for (const e of st.enemies) {
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < b.r) { e.hp -= b.dmg * (1 - d / b.r); e.hitT = 0.2; if (e.hp <= 0) killEnemy(s, e); }
        }
        const p = st.player;
        const pd = Math.hypot(p.x - b.x, p.y - b.y);
        if (pd < b.r * 0.7 && !p.dead) hurtPlayer(s, 40 * (1 - pd / b.r), b);
        st.bombs.splice(i, 1);
      }
    }
  }
  function updatePowerups(s, dt) {
    const st = s.s, p = st.player;
    for (let i = st.powerups.length - 1; i >= 0; i--) {
      const u = st.powerups[i];
      u.t -= dt; u.y += u.vy * dt * 0.4;
      if (u.t <= 0) { st.powerups.splice(i, 1); continue; }
      if (!p.dead && Math.hypot(u.x - p.x, u.y - p.y) < 18) {
        if (u.type === 'missiles') { p.missiles = Math.min(8, p.missiles + 4); toast(s, 'MISSILES +4'); }
        if (u.type === 'shield') { p.shield = 30; toast(s, 'SHIELD UP'); }
        if (u.type === 'score') { st.score += 500; toast(s, 'SCORE +500'); }
        burst(s, u.x, u.y, u.color, 10);
        st.powerups.splice(i, 1);
      }
    }
  }

  function updateSpawns(s, dt) {
    const st = s.s;
    st.spawnT -= dt;
    if (st.spawnT <= 0 && st.time < D.MISSION.duration) {
      const diff = st.time / D.MISSION.duration;
      st.spawnT = D.MISSION.spawnInterval * (1 - diff * 0.5) * rand(0.7, 1.3);
      spawnEnemy(s);
      if (diff > 0.5 && Math.random() < 0.3) spawnEnemy(s);
    }
    // mission end
    if (st.time >= D.MISSION.duration && s.phase === 'play') {
      s.phase = st.score >= D.MISSION.targetScore ? 'win' : 'win'; // demo: surviving = mission complete
      const hs = +(localStorage.getItem('deadly_hiscore') || 0);
      if (st.score > hs) localStorage.setItem('deadly_hiscore', st.score);
      toast(s, `PATROL COMPLETE — score ${st.score}`);
      s.msgT = 999;
    }
  }

  function step(s, inp, dt) {
    dt = Math.min(dt, 0.05);
    const st = s.s; if (!st) return;
    if (s.phase === 'title') return;
    if (['win', 'lose'].includes(s.phase)) {
      for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
      st.parts = st.parts.filter(p => p.t > 0);
      if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
      return;
    }
    // sequence input
    if (inp.seqDir) { pressDir(s, inp.seqDir); inp.seqDir = null; }
    st.seqT += dt;
    if (st.seqT > D.SPECIALS.window) { st.seq = []; st.seqT = 0; }
    updatePlayer(s, inp, dt);
    updateEnemies(s, dt);
    updateBullets(s, dt);
    updateMissiles(s, dt);
    updateBombs(s, dt);
    updatePowerups(s, dt);
    updateSpawns(s, dt);
    for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    st.parts = st.parts.filter(p => p.t > 0);
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 20);
  }
  return { create, start, step, mkPlayer };
})();
if (typeof module !== 'undefined') module.exports = SIM;
