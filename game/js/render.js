'use strict';
// Arctic Wing Patrol — canvas renderer (480×640 vertical dogfight).
// Aurora arctic backdrop, parallax mountains + ice floes, detailed
// jets with afterburners and contrails, guided missiles, power-up
// beacons, and a clean instrument-panel HUD.
const RENDER = (() => {
  const D = DATA;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let ctx, cv, W, H;
  function init(canvas) { cv = canvas; ctx = canvas.getContext('2d'); W = D.WORLD.w; H = D.WORLD.h; }
  function resize() { cv.width = W; cv.height = H; }

  // ---------- terrain ----------
  let scroll = 0, tGlobal = 0;
  function terrain(s, dt) {
    scroll += dt * 46 * (s.s ? (0.7 + s.s.player.throttle * 0.6) : 1);
    tGlobal += dt;
    const sc = scroll;
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#050d1a'); sky.addColorStop(0.5, '#0d2138'); sky.addColorStop(1, '#16324e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < 60; i++) {
      const sx = (i * 173) % W, sy = (i * 97) % (H * 0.45);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(tGlobal * 2 + i));
      ctx.fillStyle = `rgba(220,235,255,${tw * 0.8})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    // aurora ribbons
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 2; band++) {
      const baseY = 60 + band * 50;
      const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 60);
      grad.addColorStop(0, 'rgba(80,255,180,0)');
      grad.addColorStop(0.5, band === 0 ? 'rgba(80,255,180,0.10)' : 'rgba(140,120,255,0.08)');
      grad.addColorStop(1, 'rgba(80,255,180,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + Math.sin(tGlobal * 0.5) * 15);
      for (let x = 0; x <= W; x += 40)
        ctx.lineTo(x, baseY + Math.sin(x * 0.02 + tGlobal * 0.7 + band * 2) * 22 + Math.sin(x * 0.05 - tGlobal) * 8);
      for (let x = W; x >= 0; x -= 40)
        ctx.lineTo(x, baseY + 55 + Math.sin(x * 0.02 + tGlobal * 0.5 + band) * 18);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // moon
    FX.glow(ctx, W - 80, 70, 40, '#dfe9f5', 0.5);
    ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.arc(W - 80, 70, 18, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,180,200,0.6)';
    ctx.beginPath(); ctx.arc(W - 86, 66, 4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(W - 74, 76, 3, 0, 7); ctx.fill();
    // distant mountains (slow parallax)
    ctx.fillStyle = '#27435c';
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 150 - sc * 0.12) % (W + 160)) - 80;
      ctx.beginPath();
      ctx.moveTo(mx - 55, 300); ctx.lineTo(mx, 160 + (i % 3) * 26); ctx.lineTo(mx + 55, 300);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(mx - 18, 218 + (i % 3) * 26); ctx.lineTo(mx, 160 + (i % 3) * 26); ctx.lineTo(mx + 18, 218 + (i % 3) * 26);
      ctx.fill();
      ctx.fillStyle = '#27435c';
    }
    // snowfield + ocean band
    const gy = 300;
    const fg = ctx.createLinearGradient(0, gy, 0, H);
    fg.addColorStop(0, '#cfe0ee'); fg.addColorStop(0.4, '#e8f1f8'); fg.addColorStop(1, '#b9d4e8');
    ctx.fillStyle = fg; ctx.fillRect(0, gy, W, H - gy);
    // drifting ice floes
    for (let i = 0; i < 14; i++) {
      const fy = gy + 20 + ((i * 89 + sc * (0.5 + (i % 3) * 0.2)) % (H - gy - 30));
      const fx = (i * 167 + sc * 0.15) % W;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.85)' : 'rgba(190,220,240,0.8)';
      ctx.beginPath(); ctx.ellipse(fx, fy, 22 + (i % 4) * 8, 7 + (i % 3) * 3, 0.15, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(140,180,210,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(fx - 6, fy - 2, 8, 3, 0, 0, 7); ctx.fill();
    }
    // sea mist at horizon
    ctx.fillStyle = 'rgba(220,235,250,0.25)'; ctx.fillRect(0, gy - 8, W, 16);
    // blowing snow streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const sx = (i * 211 + sc * 1.6) % (W + 60) - 30;
      const sy = (i * 131 + sc * 0.4) % H;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 14, sy + 3); ctx.stroke();
    }
  }

  // ---------- jets ----------
  function jet(x, y, roll, color, scale, opts) {
    opts = opts || {};
    ctx.save(); ctx.translate(x, y);
    ctx.rotate((roll || 0) * 0.02 + (opts.bank || 0));
    ctx.scale(scale, scale);
    const flame = opts.flame !== false;
    // afterburner
    if (flame) {
      const fl = 10 + Math.sin(tGlobal * 30 + x) * 4;
      const fg = ctx.createLinearGradient(0, 14, 0, 14 + fl + 10);
      fg.addColorStop(0, 'rgba(255,180,80,0.9)'); fg.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(-3, 14); ctx.lineTo(0, 14 + fl + 8); ctx.lineTo(3, 14); ctx.closePath(); ctx.fill();
    }
    // contrail
    if (opts.contrail) {
      ctx.strokeStyle = 'rgba(200,225,255,0.3)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, 60 + Math.random() * 0); ctx.stroke();
    }
    // shadow on ground below (fake altitude)
    ctx.fillStyle = 'rgba(60,90,120,0.2)';
    ctx.beginPath(); ctx.ellipse(6, 18, 12, 16, 0, 0, 7); ctx.fill();
    // swept wings
    ctx.fillStyle = shadeHex(color, -25);
    ctx.beginPath();
    ctx.moveTo(-2, 0); ctx.lineTo(-16, 11); ctx.lineTo(-13, 14); ctx.lineTo(-2, 8); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2, 0); ctx.lineTo(-16, -11); ctx.lineTo(-13, -14); ctx.lineTo(-2, -8); ctx.closePath(); ctx.fill();
    // tail fins
    ctx.fillStyle = shadeHex(color, -15);
    ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-17, 10); ctx.lineTo(-13, 10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-17, -10); ctx.lineTo(-13, -10); ctx.closePath(); ctx.fill();
    // fuselage
    const bg = ctx.createLinearGradient(0, -5, 0, 5);
    bg.addColorStop(0, shadeHex(color, 35)); bg.addColorStop(0.5, color); bg.addColorStop(1, shadeHex(color, -35));
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(6, -4); ctx.lineTo(-12, -6); ctx.lineTo(-16, 0); ctx.lineTo(-12, 6); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    // canopy
    ctx.fillStyle = '#b3e5fc';
    ctx.beginPath(); ctx.ellipse(6, -1, 5, 2.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.ellipse(4, -2, 2, 1, 0, 0, 7); ctx.fill();
    // nose cone accent
    ctx.fillStyle = shadeHex(color, 50);
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(12, -2); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function shadeHex(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  // ---------- draw ----------
  function draw(s, dt) {
    terrain(s, dt);
    const st = s.s; if (!st) return;
    const shx = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    const shy = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    ctx.save(); ctx.translate(shx, shy);

    // powerups — beacons with rotating ring
    for (const u of st.powerups) {
      const blink = 0.6 + 0.4 * Math.sin(tGlobal * 6 + u.x);
      ctx.globalAlpha = Math.min(1, u.t / 2) * blink;
      FX.glow(ctx, u.x, u.y, 22, u.color, 0.5);
      ctx.strokeStyle = u.color; ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]); ctx.lineDashOffset = -tGlobal * 30;
      ctx.beginPath(); ctx.arc(u.x, u.y, 14, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = u.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + Math.PI / 6;
        const px = u.x + Math.cos(a) * 10, py = u.y + Math.sin(a) * 10;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
      ctx.fillText(u.label.split(' ')[0], u.x, u.y + 3);
      ctx.globalAlpha = 1;
    }
    // bombs
    for (const b of st.bombs) {
      ctx.fillStyle = '#546e7a';
      ctx.beginPath(); ctx.ellipse(b.x, b.y, 4, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#eceff1'; ctx.fillRect(b.x - 1, b.y - 10, 2, 3);
    }
    // missiles — body + flame + smoke puffs
    for (const m of st.missiles) {
      const ang = Math.atan2(m.vy || 1, m.vx || 0) + Math.PI / 2;
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(ang);
      FX.glow(ctx, 0, 6, 10, '#ffab40', 0.6);
      ctx.fillStyle = '#ff7043'; ctx.fillRect(-2, -8, 4, 14);
      ctx.fillStyle = '#eceff1'; ctx.fillRect(-1, -8, 2, 5);
      ctx.restore();
    }
    // bullets — glowing tracers
    for (const b of st.bullets) {
      ctx.strokeStyle = b.hostile ? 'rgba(239,83,80,0.9)' : 'rgba(255,235,59,0.9)';
      ctx.lineWidth = b.hostile ? 2.5 : 2;
      ctx.lineCap = 'round';
      const tl = b.hostile ? 0.03 : 0.025;
      ctx.beginPath(); ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * tl, b.y - b.vy * tl); ctx.stroke();
      if (!b.hostile) { ctx.fillStyle = 'rgba(255,235,59,0.35)'; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); }
    }
    // enemies
    for (const e of st.enemies) {
      const t = D.ENEMY_TYPES[e.type];
      const blink = e.hitT > 0 && Math.floor(e.hitT * 20) % 2 === 0;
      jet(e.x, e.y, Math.sin(e.weave || 0) * 20, blink ? '#ffffff' : t.color, 0.85, { flame: true });
      // hp bar
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - 13, e.y - 26, 26, 4);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(e.x - 13, e.y - 26, 26 * (e.hp / e.maxHp), 4);
      // lock indicator
      if (st.missiles.some(m => m.target === e)) {
        ctx.strokeStyle = '#ff7043'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(e.x, e.y, 22 + Math.sin(tGlobal * 8) * 2, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ff7043'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
        ctx.fillText('LOCK', e.x, e.y - 32);
      }
    }
    // player
    const p = st.player;
    if (!p.dead) {
      const pc = p.hurtT > 0 ? '#ef5350' : '#eceff1';
      jet(p.x, p.y, p.roll, pc, 1.15, { flame: true });
      if (p.shield > 0) {
        ctx.strokeStyle = `rgba(79,195,247,${0.5 + 0.3 * Math.sin(tGlobal * 6)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 24, 0, 7); ctx.stroke();
        FX.glow(ctx, p.x, p.y, 26, '#4fc3f7', 0.25);
      }
      if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) ctx.globalAlpha = 0.4;
    }
    // particles — glowing squares
    for (const pt of st.parts) {
      ctx.globalAlpha = Math.max(0, pt.t * 1.5);
      FX.glow(ctx, pt.x, pt.y, pt.r * 3 || 6, pt.color, 0.5);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (s.hud !== false) hud(s);
    if (s.msg && s.msgT > 0) {
      FX.panel(ctx, W / 2 - 170, 62, 340, 32, { radius: 8, fill: 'rgba(8,16,26,0.8)', border: '#ffd54f' });
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.msg, W / 2, 83);
    }
  }

  function hud(s) {
    const st = s.s, p = st.player;
    // top instrument strip
    FX.panel(ctx, 0, 0, W, 48, { radius: 0, fill: 'rgba(6,14,24,0.78)', border: 'rgba(120,180,230,0.25)' });
    ctx.textAlign = 'left'; ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#4fc3f7'; ctx.fillText(`SPD ${(p.throttle * 100) | 0}%`, 10, 18);
    ctx.fillStyle = '#ffd54f'; ctx.fillText(`SCR ${st.score}`, 10, 36);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eceff1'; ctx.fillText(`TIME ${Math.max(0, (D.MISSION.duration - st.time)).toFixed(0)}s`, W / 2, 30);
    // power bar for special moves
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b0bec5'; ctx.font = '9px monospace'; ctx.fillText('PWR', W - 92, 16);
    ctx.fillStyle = '#263238'; roundRectLocal(W - 148, 10, 62, 9, 3); ctx.fill();
    const ready = p.power >= D.SPECIALS.cost;
    ctx.fillStyle = ready ? '#ffd54f' : '#ff7043';
    roundRectLocal(W - 148, 10, Math.max(9, 62 * (p.power / p.powerMax)), 9, 3); ctx.fill();
    ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 1; roundRectLocal(W - 148, 10, 62, 9, 3); ctx.stroke();
    // weapons row
    ctx.fillStyle = '#b0bec5'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'right';
    ctx.fillText(`MSL ${p.missiles}`, W - 10, 36);
    ctx.fillText(`BCK ${p.backfires}`, W - 66, 36);
    ctx.fillText(`BMB ${p.bombs}`, W - 122, 36);
    // hp bar bottom-left
    ctx.textAlign = 'left';
    ctx.fillStyle = '#263238'; roundRectLocal(10, H - 22, 130, 10, 4); ctx.fill();
    ctx.fillStyle = p.hp > 30 ? '#66bb6a' : '#ef5350';
    roundRectLocal(10, H - 22, Math.max(10, 130 * (p.hp / D.PLAYER.hp)), 10, 4); ctx.fill();
    ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 1; roundRectLocal(10, H - 22, 130, 10, 4); ctx.stroke();
    ctx.fillStyle = '#eceff1'; ctx.font = 'bold 9px monospace'; ctx.fillText('HULL', 14, H - 26 > 0 ? H - 14 : H - 8);
    // special indicator
    if (st.special) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 14px monospace';
      ctx.fillText(st.special.name + '!', W / 2, 66);
    }
  }
  function roundRectLocal(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  return { init, resize, draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
