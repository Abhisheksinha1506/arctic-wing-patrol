'use strict';
/* Arctic Wing Patrol renderer: a top-down dogfight over Arctic sea ice.
   Dark water, drifting floes and icebergs, cloud layers that pass above
   and below the jets, shaded fighters that bank with the roll, contrails,
   afterburners, missiles with smoke, and a glass cockpit HUD. Reads the
   simulation state and draws it; it never changes the rules. */
const RENDER = (() => {
  const D = DATA;
  const W = D.WORLD.w, H = D.WORLD.h;   // the 480 x 640 arena
  const TAU = Math.PI * 2;
  const rnd = n => FX.rnd(n);
  const INK = '#0b1622';
  const FONT = "'Trebuchet MS',Verdana,sans-serif";
  const MONO = "'Courier New',monospace";
  const TILE = 900;                      // height of one repeating stretch of ice
  let ctx = null, cv = null, scroll = 0;
  const look = { world: null, enemies: new Set(), bombs: new Set(), missiles: new Set(), hp: 0, hurt: 0, special: null, flash: 0 };

  /** Keeps the old entry points: game.js calls init() and resize() once. */
  function init(canvas) { cv = canvas; ctx = canvas.getContext('2d'); }
  function resize() { /* the canvas follows the window in FX.begin */ }

  // ---------- sea ice ----------
  function paintIce(g, w, h) {
    g.fillStyle = FX.fade(g, 0, 0, 0, h, ['#0d2c45', '#123a57', '#0d2c45']); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,210,240,.07)'; g.lineWidth = 2;
    for (let i = 0; i < 260; i++) { const x = rnd(i) * w, y = rnd(i + 1) * h, l = 10 + rnd(i + 2) * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke(); }
    // floes: rounded polygons with a lit rim and a submerged shelf
    for (let i = 0; i < 46; i++) {
      const cx = rnd(i + 10) * w, cy = rnd(i + 11) * h, r = 18 + rnd(i + 12) * (i < 6 ? 120 : 46), n = 9;
      const pts = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, rr = r * (0.7 + rnd(i * 13 + k) * 0.45); pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); }
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
        g.save(); g.translate(ox, oy);
        FX.poly(g, pts.map((v, k) => k % 2 ? cy + (v - cy) * 1.12 : cx + (v - cx) * 1.12)); g.fillStyle = 'rgba(120,190,220,.3)'; g.fill();
        FX.poly(g, pts); g.fillStyle = FX.fade(g, cx - r, cy - r, cx + r, cy + r, ['#ffffff', '#e3eef6', '#b7cfe0']); g.fill();
        g.strokeStyle = 'rgba(70,120,160,.5)'; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = 'rgba(150,180,205,.5)'; g.lineWidth = 1;
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx - r * 0.5 + rnd(i + k) * r * 0.4, cy - r * 0.3 + k * r * 0.25); g.lineTo(cx + rnd(i + k + 5) * r * 0.5, cy - r * 0.2 + k * r * 0.25 + 4); g.stroke(); }
        g.restore();
      }
    }
    // a few icebergs with cast shadows
    for (let i = 0; i < 5; i++) {
      const cx = rnd(i + 90) * w, cy = rnd(i + 91) * h, r = 16 + rnd(i + 92) * 14;
      g.fillStyle = 'rgba(5,20,35,.45)'; FX.disc(g, cx + 14, cy + 18, r * 1.1, r * 0.7); g.fill();
      FX.poly(g, [cx - r, cy + r * 0.4, cx - r * 0.4, cy - r, cx + r * 0.3, cy - r * 0.7, cx + r, cy + r * 0.3, cx, cy + r * 0.8]);
      g.fillStyle = FX.fade(g, cx - r, cy - r, cx + r, cy + r, ['#ffffff', '#cfe4f2', '#8fb3cc']); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
      FX.poly(g, [cx - r * 0.4, cy - r, cx + r * 0.3, cy - r * 0.7, cx, cy + r * 0.8, cx - r, cy + r * 0.4]); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill();
    }
  }
  function backdrop(v, speed) {
    scroll += v.dt * speed;
    const ice = FX.layer('ice', W, TILE, paintIce, Math.min(1.5, v.k));
    const off = scroll % TILE;
    for (let x = Math.floor(v.x / W) * W; x < v.x + v.w; x += W)
      for (let y = off - TILE; y < v.y + v.h; y += TILE) if (y + TILE > v.y) ctx.drawImage(ice, x, y, W, TILE);
  }
  function clouds(v, layer, alpha) {
    // soft clouds that drift faster than the ice
    const sp = layer ? 2.4 : 1.6, n = layer ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const span = H + 400, y = ((rnd(i + layer * 50) * span + scroll * sp) % span) - 200, x = v.x + rnd(i + 3 + layer * 50) * v.w;
      const r = (layer ? 90 : 60) + rnd(i + 7) * 60;
      ctx.globalAlpha = alpha;
      for (let k = 0; k < 5; k++) { const gr = ctx.createRadialGradient(x + (k - 2) * r * 0.35, y + Math.sin(k) * r * 0.2, 0, x + (k - 2) * r * 0.35, y + Math.sin(k) * r * 0.2, r * 0.6); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(x - r * 2, y - r, r * 4, r * 2); }
      ctx.globalAlpha = 1;
    }
  }

  // ---------- aircraft ----------
  /** Top-down fighter. `nose` is the heading (-PI/2 points up), `bank` in degrees narrows the wings. */
  function fighter(x, y, nose, bank, o) {
    const sc = o.scale || 1, squash = Math.max(0.25, Math.cos(bank * Math.PI / 180));
    // ground shadow far below
    ctx.save(); ctx.translate(x + 26 * sc, y + 40 * sc); ctx.rotate(nose + Math.PI / 2); ctx.scale(sc * squash * 0.9, sc * 0.9);
    ctx.fillStyle = 'rgba(4,16,28,.32)'; planform(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(nose + Math.PI / 2);
    if (o.burner) { const L = 10 + o.burner * 16 + Math.random() * 4; for (const sd of [-3.5, 3.5]) { FX.glow(ctx, sd * sc, 17 * sc + L * 0.4, 10 * sc, '#ff9e40', 0.6); FX.poly(ctx, [sd * sc - 2.5, 16 * sc, sd * sc, 16 * sc + L, sd * sc + 2.5, 16 * sc]); ctx.fillStyle = '#ffe0a0'; ctx.fill(); } }
    ctx.scale(sc * squash, sc);
    planform(); FX.ink(ctx, o.flash ? '#fff' : FX.fade(ctx, -16, 0, 16, 0, bank > 0 ? [o.light, o.body, o.dark] : [o.dark, o.body, o.light]), 1.4 / sc, INK);
    // spine, intakes and canopy
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-1, -12, 2, 26);
    for (const sd of [-1, 1]) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(sd * 4 - 1.5, -2, 3, 8); }
    ctx.beginPath(); ctx.ellipse(0, -9, 2.6, 5.5, 0, 0, TAU); FX.ink(ctx, FX.fade(ctx, 0, -14, 0, -4, ['#e1f5fe', '#4fc3f7', '#01579b']), 1, INK);
    if (o.mark) { ctx.fillStyle = o.mark; FX.poly(ctx, [-13, 9, -9, 6, -9, 10]); ctx.fill(); FX.poly(ctx, [13, 9, 9, 6, 9, 10]); ctx.fill(); }
    // wingtip lights
    ctx.fillStyle = '#ff5252'; FX.disc(ctx, -15, 10, 1.2); ctx.fill(); ctx.fillStyle = '#69f0ae'; FX.disc(ctx, 15, 10, 1.2); ctx.fill();
    ctx.restore();
  }
  function planform() {
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(3, -12); ctx.lineTo(4, -2); ctx.lineTo(16, 9); ctx.lineTo(16, 12); ctx.lineTo(5, 10);
    ctx.lineTo(5, 13); ctx.lineTo(9, 18); ctx.lineTo(9, 20); ctx.lineTo(2, 18); ctx.lineTo(0, 19); ctx.lineTo(-2, 18);
    ctx.lineTo(-9, 20); ctx.lineTo(-9, 18); ctx.lineTo(-5, 13); ctx.lineTo(-5, 10); ctx.lineTo(-16, 12); ctx.lineTo(-16, 9);
    ctx.lineTo(-4, -2); ctx.lineTo(-3, -12); ctx.closePath();
  }
  const PAINT = {
    player: { light: '#ffffff', body: '#cfd8dc', dark: '#78909c', mark: '#0288d1' },
    f14: { light: '#cfd8dc', body: '#90a4ae', dark: '#455a64', mark: '#e53935' },
    mig29: { light: '#d7ccc8', body: '#a1887f', dark: '#4e342e', mark: '#e53935' },
    ghost: { light: '#e0f7fa', body: '#4dd0e1', dark: '#00838f', mark: '#263238' },
  };

  // ---------- HUD ----------
  function hud(s, v) {
    const st = s.s, p = st.player, top = Math.max(v.y + 6, 4);
    FX.box(ctx, 8, top, W - 16, 64, 10); FX.ink(ctx, 'rgba(6,18,30,.72)', 1.2, 'rgba(129,212,250,.45)');
    FX.text(ctx, 'HULL', 20, top + 16, { size: 10, weight: 700, align: 'left', font: MONO, color: '#81d4fa' });
    FX.bar(ctx, 20, top + 22, 130, 10, p.hp / D.PLAYER.hp, p.hp > 30 ? ['#a5d6a7', '#43a047'] : ['#ff8a80', '#c62828']);
    if (p.shield > 0) { ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 2; FX.box(ctx, 18, top + 20, 134, 14, 5); ctx.stroke(); }
    FX.text(ctx, 'THR', 20, top + 48, { size: 10, weight: 700, align: 'left', font: MONO, color: '#81d4fa' });
    for (let k = 0; k < 10; k++) { ctx.fillStyle = k < Math.round(p.throttle * 10) ? (k > 7 ? '#ffab40' : '#81d4fa') : 'rgba(255,255,255,.1)'; ctx.fillRect(48 + k * 10, top + 42, 8, 10); }
    const left = Math.max(0, D.MISSION.duration - st.time);
    FX.text(ctx, `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, W / 2, top + 26, { size: 22, weight: 700, font: MONO, color: left < 20 ? '#ff8a80' : '#e1f5fe' });
    FX.text(ctx, String(st.score).padStart(6, '0'), W / 2, top + 50, { size: 14, weight: 700, font: MONO, color: '#ffe082' });
    // special-move power with the cost marked
    const px = W - 152;
    FX.text(ctx, 'PWR', px, top + 16, { size: 10, weight: 700, align: 'left', font: MONO, color: '#81d4fa' });
    FX.bar(ctx, px + 30, top + 8, 104, 10, p.power / D.PLAYER.powerMax, p.power >= D.SPECIALS.cost ? ['#ffe082', '#ffb300'] : ['#ffab91', '#f4511e']);
    ctx.fillStyle = '#fff'; ctx.fillRect(px + 30 + 104 * D.SPECIALS.cost / D.PLAYER.powerMax, top + 6, 1.5, 14);
    const ws = [['MSL', p.missiles, '#ff7043'], ['BCK', p.backfires, '#ffd54f'], ['BMB', p.bombs, '#b0bec5']];
    ws.forEach(([n, c, col], i) => { FX.text(ctx, n, px + i * 50, top + 38, { size: 10, weight: 700, align: 'left', font: MONO, color: col }); FX.text(ctx, String(c), px + i * 50, top + 54, { size: 14, weight: 700, align: 'left', font: MONO, color: c ? '#fff' : '#546e7a' }); });
    if (st.special) FX.text(ctx, st.special.name + '!', W / 2, top + 96, { size: 22, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 5 });
  }
  function gunsight(p) {
    const x = p.x, y = p.y - 120;
    ctx.strokeStyle = 'rgba(105,240,174,.85)'; ctx.lineWidth = 1.5;
    FX.disc(ctx, x, y, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x - 12, y); ctx.moveTo(x + 12, y); ctx.lineTo(x + 34, y); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 12); ctx.moveTo(x, y + 12); ctx.lineTo(x, y + 34); ctx.stroke();
    FX.disc(ctx, x, y, 2); ctx.fillStyle = 'rgba(105,240,174,.85)'; ctx.fill();
  }

  // ---------- events seen between frames ----------
  function boom(x, y, big) {
    FX.burst(big ? 34 : 22, big ? 300 : 220, { x, y, life: 0.6, size: 3, color: '#ffcc80', kind: 'spark', drag: 2 });
    FX.burst(big ? 16 : 10, 60, { x, y, life: 1.4, size: 10, grow: big ? 50 : 30, color: '#37474f', kind: 'smoke', alpha: 0.6 });
    FX.burst(8, 160, { x, y, life: 0.9, size: 3, color: '#546e7a', kind: 'chunk', g: 200 });
    FX.emit({ x, y, life: 0.35, size: 8, grow: big ? 120 : 60, color: '#fff3e0', kind: 'ring', width: big ? 6 : 4 });
    look.flash = Math.max(look.flash, big ? 0.35 : 0.15);
  }
  function watch(st, v) {
    if (look.world !== st) { look.world = st; look.enemies = new Set(); look.bombs = new Set(); look.missiles = new Set(); look.hp = st.player.hp; FX.clear(); }
    const ne = new Set(st.enemies);
    for (const e of look.enemies) if (!ne.has(e) && e.hp <= 0) { boom(e.x, e.y, false); FX.emit({ x: e.x, y: e.y - 16, vy: -40, life: 1, size: 14, color: '#ffe082', kind: 'text', str: `+${D.ENEMY_TYPES[e.type].score}` }); }
    look.enemies = ne;
    const nb = new Set(st.bombs);
    for (const b of look.bombs) if (!nb.has(b)) boom(b.x, b.y, true);
    look.bombs = nb;
    look.missiles = new Set(st.missiles);
    if (!v.calm) {
      for (const m of st.missiles) FX.emit({ x: m.x, y: m.y, vy: 40, life: 0.8, size: 3, grow: 10, color: '#cfd8dc', kind: 'smoke', alpha: 0.5 });
      for (const e of st.enemies) if (e.hp / e.maxHp < 0.4 && Math.random() < 0.5) FX.emit({ x: e.x, y: e.y - 8, vy: -20, life: 0.9, size: 4, grow: 14, color: '#424242', kind: 'smoke', alpha: 0.5 });
      if (!st.player.dead) for (const sd of [-15, 15]) if (Math.random() < 0.7) FX.emit({ x: st.player.x + sd * Math.max(0.25, Math.cos(st.player.roll * Math.PI / 180)), y: st.player.y + 12, vy: 140, life: 0.5, size: 1.5, grow: 2, color: 'rgba(255,255,255,.7)', kind: 'dot' });
    }
    if (st.player.hp < look.hp) look.hurt = 0.35;
    look.hp = st.player.hp; look.hurt = Math.max(0, look.hurt - v.dt); look.flash = Math.max(0, look.flash - v.dt);
  }

  // ---------- frame ----------
  function draw(s, dt) {
    const v = FX.begin(ctx, W, H), t = v.t, st = s.s;
    backdrop(v, st ? 60 + st.player.throttle * 80 : 70);
    clouds(v, 0, 0.35);
    if (!st) return;
    watch(st, v);
    // dim the water outside the arena so the play strip reads
    ctx.fillStyle = 'rgba(4,14,24,.45)'; ctx.fillRect(v.x, v.y, -v.x, v.h); ctx.fillRect(W, v.y, v.x + v.w - W, v.h);
    ctx.strokeStyle = 'rgba(129,212,250,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, v.y); ctx.lineTo(0, v.y + v.h); ctx.moveTo(W, v.y); ctx.lineTo(W, v.y + v.h); ctx.stroke();
    const sh = st.shake && !v.calm ? st.shake : 0;
    ctx.save(); ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    for (const u of st.powerups) {
      const a = Math.min(1, u.t / 2), bob = Math.sin(t * 4 + u.x) * 2;
      ctx.globalAlpha = a; FX.glow(ctx, u.x, u.y + bob, 22, u.color, 0.6);
      ctx.save(); ctx.translate(u.x, u.y + bob); ctx.rotate(t * 1.5);
      FX.box(ctx, -9, -9, 18, 18, 4); FX.ink(ctx, u.color, 1.5, INK); ctx.restore();
      FX.text(ctx, u.type === 'missiles' ? 'M' : u.type === 'shield' ? 'S' : '$', u.x, u.y + bob + 1, { size: 11, weight: 900, color: '#fff', line: INK, width: 2 });
      ctx.globalAlpha = 1;
    }
    for (const b of st.bombs) {
      FX.shadow(ctx, b.x + 8, b.y + 12, 4, 6, 0.3);
      ctx.beginPath(); ctx.ellipse(b.x, b.y, 3.5, 8, 0, 0, TAU); FX.ink(ctx, '#78909c', 1.2, INK);
      if (Math.sin(t * 12) > 0) { FX.disc(ctx, b.x, b.y - 6, 1.5); ctx.fillStyle = '#ff1744'; ctx.fill(); }
    }
    for (const e of st.enemies) {
      const T = D.ENEMY_TYPES[e.type], blink = e.hitT > 0 && Math.floor(e.hitT * 20) % 2 === 0;
      fighter(e.x, e.y, Math.PI / 2, Math.sin(e.weave) * 35, { ...PAINT[e.type], flash: blink, scale: 0.95, burner: 0.4 });
      if (e.hp < e.maxHp) FX.bar(ctx, e.x - 13, e.y - 26, 26, 4, e.hp / e.maxHp, ['#a5d6a7', '#43a047']);
      if (st.missiles.some(m => m.target === e)) {
        const r = 22 + Math.sin(t * 10) * 2; ctx.strokeStyle = '#ff7043'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(e.x, e.y, r, k * Math.PI / 2 + 0.2, k * Math.PI / 2 + 1.3); ctx.stroke(); }
        FX.text(ctx, 'LOCK', e.x, e.y + r + 10, { size: 9, weight: 700, font: MONO, color: '#ff7043' });
      }
    }
    for (const m of st.missiles) {
      const a = Math.atan2(m.vy || -1, m.vx || 0);
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(a);
      FX.glow(ctx, -8, 0, 10, '#ffab40', 0.7);
      ctx.fillStyle = '#eceff1'; ctx.fillRect(-7, -1.6, 13, 3.2); ctx.fillStyle = '#ff7043'; ctx.fillRect(4, -1.6, 3, 3.2);
      ctx.fillStyle = '#90a4ae'; FX.poly(ctx, [-7, -1.6, -9, -4, -4, -1.6]); ctx.fill(); FX.poly(ctx, [-7, 1.6, -9, 4, -4, 1.6]); ctx.fill();
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const b of st.bullets) {
      const col = b.hostile ? '#ff5252' : b.backfire ? '#ffd54f' : '#fff59d';
      ctx.strokeStyle = col; ctx.lineWidth = b.hostile ? 3 : b.backfire ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); ctx.stroke();
      if (b.hostile) FX.glow(ctx, b.x, b.y, 6, col, 0.6);
    }
    ctx.restore();
    const p = st.player;
    if (!p.dead) {
      if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) ctx.globalAlpha = 0.45;
      const cobra = st.special && st.special.effect === 'cobra' ? 1.15 : 1;
      fighter(p.x, p.y, -Math.PI / 2, p.roll, { ...PAINT.player, flash: p.hurtT > 0 && Math.floor(p.hurtT * 20) % 2 === 0, scale: 1.15 * cobra, burner: p.throttle });
      ctx.globalAlpha = 1;
      if (p.shield > 0) { ctx.strokeStyle = `rgba(79,195,247,${0.4 + Math.sin(t * 8) * 0.2})`; ctx.lineWidth = 2.5; FX.disc(ctx, p.x, p.y, 26); ctx.stroke(); FX.glow(ctx, p.x, p.y, 30, '#4fc3f7', 0.25); }
    }
    for (const pt of st.parts) { ctx.globalAlpha = Math.max(0, Math.min(1, pt.t * 1.5)); ctx.fillStyle = pt.color; FX.disc(ctx, pt.x, pt.y, 1.8); ctx.fill(); }
    ctx.globalAlpha = 1;
    FX.particles(ctx);
    ctx.restore();
    clouds(v, 1, 0.22);
    FX.vignette(ctx, 0.45);
    if (look.flash > 0) { ctx.fillStyle = `rgba(255,240,220,${look.flash})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
    if (look.hurt > 0) { ctx.fillStyle = `rgba(220,0,20,${look.hurt * 0.4})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
    if (s.view === 'gun' && !p.dead) gunsight(p);
    if (s.hud !== false) hud(s, v);
    if (s.msg && s.msgT > 0 && s.phase === 'play') { ctx.globalAlpha = Math.min(1, s.msgT * 2); FX.text(ctx, s.msg, W / 2, H - 40, { size: 17, weight: 800, font: FONT, color: '#fff3e0', line: INK, width: 5, fit: W - 30 }); ctx.globalAlpha = 1; }
  }

  // ---------- title / end (game.js calls these) ----------
  /** Title screen over the scrolling ice. `hiscore` comes from game.js, which reads the saved value. */
  function title(hiscore) {
    draw({ s: null, hud: false, msg: '', msgT: 0 }, 0.016);
    const v = FX.view, t = v.t;
    // a flight of three crosses the screen
    const fy = 470 + (v.calm ? 0 : Math.sin(t * 0.8) * 10);
    for (const [dx, dy] of [[0, 0], [-46, 34], [46, 34]]) fighter(W / 2 + dx + (v.calm ? 0 : Math.sin(t * 0.6 + dx) * 6), fy + dy, -Math.PI / 2, v.calm ? 0 : Math.sin(t * 0.9 + dx) * 15, { ...PAINT.player, scale: dx ? 0.9 : 1.15, burner: 0.7 });
    FX.vignette(ctx, 0.55);
    FX.text(ctx, 'ARCTIC WING', W / 2, 108, { size: 54, weight: 900, font: FONT, color: FX.fade(ctx, 0, 70, 0, 120, ['#ffffff', '#81d4fa', '#0277bd']), line: INK, width: 7 });
    FX.text(ctx, 'PATROL', W / 2, 160, { size: 42, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 6 });
    FX.text(ctx, 'Cold air. Hot missiles.', W / 2, 194, { size: 17, font: FONT, color: '#e1f5fe', line: INK, width: 4 });
    if (hiscore) FX.text(ctx, `High score ${hiscore}`, W / 2, 222, { size: 14, weight: 700, font: MONO, color: '#ffe082', line: INK, width: 3 });
    FX.box(ctx, 22, 240, W - 44, 196, 12); FX.ink(ctx, 'rgba(6,18,30,.82)', 1.5, 'rgba(129,212,250,.5)');
    const lines = [
      ['Up/Down', 'pitch (Up = nose down)'], ['Left/Right', 'roll'], ['Shift / Ctrl', 'throttle'],
      ['Space', 'guns'], ['Alt', 'missile (needs lock)'], ['B / G', 'backfire / glidebomb'], ['F1 / F2', 'gun view / HUD'],
    ];
    lines.forEach(([k, d], i) => { FX.text(ctx, k, 150, 264 + i * 20, { size: 13, weight: 700, align: 'right', font: MONO, color: '#81d4fa' }); FX.text(ctx, d, 162, 264 + i * 20, { size: 13, align: 'left', font: FONT, color: '#eceff1' }); });
    FX.text(ctx, 'Special moves — press within 0.7 s:', W / 2, 410, { size: 12, weight: 700, font: FONT, color: '#ffe082' });
    FX.text(ctx, 'Loop ↓↓↑ · Cobra ↑↑↓ · Quickturn ↓↓← · Roll →↓←↑', W / 2, 426, { size: 12, font: MONO, color: '#b3e5fc' });
    ctx.globalAlpha = v.calm ? 1 : 0.7 + Math.sin(t * 4) * 0.3;
    FX.text(ctx, 'Press Enter to fly', W / 2, 610, { size: 24, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 5 });
    ctx.globalAlpha = 1;
  }
  /** Mission result panel drawn over the last frame. */
  function end(s) {
    const v = FX.view, win = s.phase === 'win';
    ctx.fillStyle = 'rgba(4,12,22,.6)'; ctx.fillRect(v.x, v.y, v.w, v.h);
    FX.box(ctx, 30, 220, W - 60, 180, 14); FX.ink(ctx, 'rgba(6,18,30,.94)', 2, win ? '#66bb6a' : '#ef5350');
    FX.text(ctx, win ? 'PATROL COMPLETE' : 'BIRD DOWN', W / 2, 274, { size: 34, weight: 900, font: FONT, color: win ? '#66bb6a' : '#ef5350', line: INK, width: 5 });
    FX.text(ctx, `Score ${s.s.score}   ·   Kills ${s.s.kills}`, W / 2, 318, { size: 18, weight: 700, font: FONT, color: '#eceff1' });
    FX.text(ctx, 'Enter — fly again', W / 2, 364, { size: 16, weight: 700, color: '#ffe082' });
  }
  return { init, resize, draw, title, end };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
