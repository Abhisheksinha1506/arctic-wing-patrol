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
    RENDER.title(+(localStorage.getItem('deadly_hiscore') || 0));
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') drawTitle();
    else {
      SIM.step(s, inp, dt);
      RENDER.draw(s, dt);
      if (s.phase === 'win' || s.phase === 'lose') RENDER.end(s);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
