'use strict';
const RENDER = (() => {
  const D = DATA;
  let cv, ctx, W, H;
  function init(canvas) { cv = canvas; ctx = canvas.getContext('2d'); W = D.WORLD.w; H = D.WORLD.h; }
  function resize() { cv.width = W; cv.height = H; }

  // arctic terrain: snow + ice + mountains, scrolls slowly for parallax
  let scroll = 0;
  function terrain(s, dt) {
    scroll += dt * 40;
    // sky-blue arctic palette
    ctx.fillStyle = '#dfeaf2'; ctx.fillRect(0, 0, W, H);
    // distant mountains (slow parallax)
    ctx.fillStyle = '#b8c9d9';
    for (let i = 0; i < 6; i++) {
      const mx = ((i * 140 - scroll * 0.15) % (W + 160)) - 80;
      ctx.beginPath();
      ctx.moveTo(mx - 50, 200); ctx.lineTo(mx, 90 + (i % 3) * 20); ctx.lineTo(mx + 50, 200);
      ctx.fill();
    }
    // ice floes / snowfield scrolling
    ctx.fillStyle = '#e8f1f7'; ctx.fillRect(0, 200, W, H - 200);
    ctx.fillStyle = '#cfe3ee';
    for (let i = 0; i < 12; i++) {
      const fy = 230 + ((i * 97 + scroll * 0.5) % (H - 260));
      const fx = (i * 173) % W;
      ctx.beginPath(); ctx.ellipse(fx, fy, 30 + (i % 4) * 10, 12 + (i % 3) * 4, 0.3, 0, 7); ctx.fill();
    }
  }
  function jet(x, y, roll, color, scale) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(roll * Math.PI / 180 * 0.02);
    ctx.scale(scale, scale);
    // shadow
    ctx.fillStyle = 'rgba(40,60,80,0.25)';
    ctx.beginPath(); ctx.ellipse(4, 6, 10, 14, 0, 0, 7); ctx.fill();
    // body
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(5, 4); ctx.lineTo(14, 10); ctx.lineTo(6, 10);
    ctx.lineTo(4, 14); ctx.lineTo(-4, 14); ctx.lineTo(-6, 10); ctx.lineTo(-14, 10); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
    // canopy
    ctx.fillStyle = '#b3e5fc'; ctx.beginPath(); ctx.ellipse(0, -4, 3, 6, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  function draw(s, dt) {
    terrain(s, dt);
    const st = s.s; if (!st) return;
    const shx = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    const shy = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    ctx.save(); ctx.translate(shx, shy);
    // powerups
    for (const u of st.powerups) {
      ctx.globalAlpha = Math.min(1, u.t / 2);
      ctx.fillStyle = u.color;
      ctx.beginPath(); ctx.arc(u.x, u.y, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '8px monospace'; ctx.textAlign = 'center';
      ctx.fillText(u.label.split(' ')[0], u.x, u.y + 3);
      ctx.globalAlpha = 1;
    }
    // bombs
    for (const b of st.bombs) { ctx.fillStyle = '#78909c'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 4, 8, 0, 0, 7); ctx.fill(); }
    // missiles
    for (const m of st.missiles) {
      ctx.fillStyle = '#ff7043'; ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(Math.atan2(m.vy || 0, m.vx || 0) + Math.PI / 2);
      ctx.fillRect(-2, -8, 4, 14); ctx.restore();
    }
    // bullets
    for (const b of st.bullets) {
      ctx.strokeStyle = b.hostile ? '#ef5350' : '#ffeb3b';
      ctx.lineWidth = b.hostile ? 2 : 1.5;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02); ctx.stroke();
    }
    // enemies
    for (const e of st.enemies) {
      const t = D.ENEMY_TYPES[e.type];
      const blink = e.hitT > 0 && Math.floor(e.hitT * 20) % 2 === 0;
      jet(e.x, e.y, Math.sin(e.weave) * 20, blink ? '#fff' : t.color, 0.9);
      // hp bar
      ctx.fillStyle = '#000'; ctx.fillRect(e.x - 12, e.y - 24, 24, 3);
      ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(e.x - 12, e.y - 24, 24 * (e.hp / e.maxHp), 3);
      // lock indicator if targeted by missile
      if (st.missiles.some(m => m.target === e)) {
        ctx.strokeStyle = '#ff7043'; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(e.x, e.y, 20, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // player
    const p = st.player;
    if (!p.dead) {
      const pc = p.hurtT > 0 ? '#ef5350' : '#eceff1';
      jet(p.x, p.y, p.roll, pc, 1.1);
      // shield ring
      if (p.shield > 0) { ctx.strokeStyle = 'rgba(79,195,247,0.7)'; ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, 7); ctx.stroke(); }
      // invuln blink
      if (p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0) { ctx.globalAlpha = 0.4; }
    }
    // particles
    for (const pt of st.parts) {
      ctx.globalAlpha = Math.max(0, pt.t * 1.5); ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // HUD
    if (s.hud !== false) hud(s);
    // banner
    if (s.msg && s.msgT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 60, W, 30);
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.msg, W / 2, 80);
    }
  }
  function hud(s) {
    const st = s.s, p = st.player;
    ctx.fillStyle = 'rgba(10,20,30,0.7)'; ctx.fillRect(0, 0, W, 46);
    ctx.fillStyle = '#eceff1'; ctx.font = '11px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`SPD ${(p.throttle * 100) | 0}%`, 8, 16);
    ctx.fillText(`SCR ${st.score}`, 8, 32);
    ctx.fillText(`TIME ${Math.max(0, (D.MISSION.duration - st.time)).toFixed(0)}s`, W / 2 - 40, 16);
    // power bar (special moves)
    ctx.fillStyle = '#263238'; ctx.fillRect(W - 150, 8, 60, 8);
    ctx.fillStyle = p.power >= D.SPECIALS.cost ? '#ffd54f' : '#ff7043';
    ctx.fillRect(W - 150, 8, 60 * (p.power / p.powerMax), 8);
    ctx.strokeStyle = '#546e7a'; ctx.strokeRect(W - 150, 8, 60, 8);
    ctx.fillStyle = '#b0bec5'; ctx.fillText('PWR', W - 86, 22);
    // weapons
    ctx.fillStyle = '#b0bec5'; ctx.fillText(`MSL ${p.missiles}`, W - 150, 32);
    ctx.fillText(`BCK ${p.backfires}`, W - 90, 32);
    ctx.fillText(`BMB ${p.bombs}`, W - 34, 32);
    // hp
    ctx.fillStyle = '#263238'; ctx.fillRect(8, 36, 120, 6);
    ctx.fillStyle = p.hp > 30 ? '#66bb6a' : '#ef5350';
    ctx.fillRect(8, 36, 120 * (p.hp / D.PLAYER.hp), 6);
    // special indicator
    if (st.special) {
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
      ctx.fillText(st.special.name + '!', W / 2, 30);
    }
  }
  return { init, resize, draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
