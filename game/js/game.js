'use strict';
(function () {
  const cv = document.getElementById('game');
  RENDER.init(cv); RENDER.resize();
  const s = SIM.create();
  const inp = { pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false, fire: false, missile: false, backfire: false, bomb: false, throttleUp: false, throttleDown: false, seqDir: null };
  const keys = {};
  // key→direction for special-move sequences (README list)
  const DIRS = { ArrowDown: 'down', ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right', KeyS: 'down', KeyW: 'up', KeyA: 'left', KeyD: 'right' };
  const LATCH = { ArrowLeft: 'rollLeft', KeyA: 'rollLeft', ArrowRight: 'rollRight', KeyD: 'rollRight', ArrowUp: 'pitchUp', KeyW: 'pitchUp', ArrowDown: 'pitchDown', KeyS: 'pitchDown' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat) { if (DIRS[e.code]) e.preventDefault(); return; }
    keys[e.code] = true;
    if (DIRS[e.code] && s.phase === 'play') inp.seqDir = DIRS[e.code];
    if (e.code === 'KeyF1' || e.code === 'F1') { s.view = s.view === 'chase' ? 'gun' : 'chase'; e.preventDefault(); }
    if (e.code === 'F2' || e.code === 'F2') { s.hud = !s.hud; e.preventDefault(); }
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'AltLeft') {
      if (s.phase === 'title') { SIM.start(s); return; }
      if (s.phase === 'win' || s.phase === 'lose') { SIM.start(s); return; }
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    sync();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; sync(); });
  function sync() {
    inp.pitchUp = !!(keys.ArrowUp || keys.KeyW); inp.pitchDown = !!(keys.ArrowDown || keys.KeyS);
    inp.rollLeft = !!(keys.ArrowLeft || keys.KeyA); inp.rollRight = !!(keys.ArrowRight || keys.KeyD);
    inp.fire = !!keys.Space; inp.throttleUp = !!keys.ShiftLeft || !!keys.ShiftRight;
    inp.throttleDown = !!keys.ControlLeft || !!keys.ControlRight;
    inp.missile = !!keys.AltLeft || !!keys.NumpadEnter;
    inp.backfire = !!keys.KeyB;
    inp.bomb = !!keys.KeyG;
  }
  // title overlay draw
  function drawTitle() {
    RENDER.draw({ s: null, hud: false, msg: '', msgT: 0 }, 0.016);
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgba(8,16,26,0.72)'; ctx.fillRect(0, 0, 480, 640);
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
    ctx.fillText('ARCTIC WING PATROL', 240, 200);
    ctx.fillStyle = '#b0bec5'; ctx.font = '12px monospace';
    ctx.fillText('Cold air. Hot missiles.', 240, 226);
    ctx.fillText('ARCTIC PATROL', 240, 250);
    const hiscore = +(localStorage.getItem('deadly_hiscore') || 0);
    if (hiscore) ctx.fillText(`HISCORE ${hiscore}`, 240, 280);
    ctx.fillStyle = '#eceff1';
    const lines = [
      'UP/DOWN  pitch (UP = nose down)',
      'LEFT/RIGHT roll    SHIFT/Ctrl throttle',
      'SPACE guns    ALT missile (needs lock)    B backfire    G glidebomb',
      'Special moves (press in ~0.7s):',
      '  LOOP: Down Down Up      COBRA: Up Up Down',
      '  QUICKTURN: Down Down Left    ROLL: Right Down Left Up',
      'F1 view   F2 HUD   ENTER start',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 240, 330 + i * 20));
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') drawTitle();
    else {
      SIM.step(s, inp, dt);
      RENDER.draw(s, dt);
      if (s.phase === 'win' || s.phase === 'lose') {
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(8,16,26,0.6)'; ctx.fillRect(0, 240, 480, 160);
        ctx.fillStyle = s.phase === 'win' ? '#66bb6a' : '#ef5350';
        ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center';
        ctx.fillText(s.phase === 'win' ? 'PATROL COMPLETE' : 'BIRD DOWN', 240, 300);
        ctx.fillStyle = '#eceff1'; ctx.font = '14px monospace';
        ctx.fillText(`SCORE ${s.s.score}   KILLS ${s.s.kills}`, 240, 335);
        ctx.fillStyle = '#ffd54f'; ctx.fillText('ENTER — FLY AGAIN', 240, 370);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
