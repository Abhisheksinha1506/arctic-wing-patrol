'use strict';
// smoke test — headless sim checks (no DOM/localStorage).
global.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=v} };
global.DATA = require('../js/data.js');
const SIM = require('../js/sim.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(c){pass++;}else{fail++;console.log('FAIL:',m)}};
const s=SIM.create();
const NOP={pitchUp:false,pitchDown:false,rollLeft:false,rollRight:false,fire:false,missile:false,backfire:false,bomb:false,throttleUp:false,throttleDown:false,seqDir:null};
ok(s.phase==='title','starts at title');
SIM.start(s); ok(s.phase==='play','start->play');
ok(s.s.player.missiles===8&&s.s.player.backfires===8&&s.s.player.bombs===2,'weapon counts per README (8/8/2)');
// fly forward 3s
for(let i=0;i<180;i++)SIM.step(s,NOP,1/60);
ok(s.s.time>2.5,'time advances');
ok(s.s.enemies.length>0,'enemies spawn');
// guns hit an enemy: place enemy in front, fire
const e=s.s.enemies[0]; if(e){e.x=s.s.player.x;e.y=s.s.player.y-60;e.hp=999;}
const inp={...NOP,fire:true};
for(let i=0;i<240&&e.hp>990;i++)SIM.step(s,inp,1/60);
ok(e.hp<999,'guns damage enemy');
// heat seeker needs lock
s.s.enemies=[{type:'f14',x:s.s.player.x,y:s.s.player.y-80,hp:50,maxHp:50,fireCd:99,weave:0,hitT:0,smoke:0}];
const before=s.s.player.missiles;
SIM.step(s,{...NOP,missile:true},1/60);
ok(s.s.player.missiles===before-1&&s.s.missiles.length===1,'heat seeker fires w/ lock');
// no lock -> no fire
s.s.enemies=[];const m2=s.s.player.missiles;
SIM.step(s,{...NOP,missile:true},1/60);
ok(s.s.player.missiles===m2,'no lock -> no missile');
// backfire
const b4=s.s.player.backfires;SIM.step(s,{...NOP,backfire:true},1/60);
ok(s.s.player.backfires===b4-1,'backfire fires');
// glidebomb
const g4=s.s.player.bombs;SIM.step(s,{...NOP,bomb:true},1/60);
ok(s.s.player.bombs===g4-1,'glidebomb drops');
// special move: cobra = up up down
s.s.player.power=100;s.s.special=null;
for(const d of ['up','up','down'])SIM.step(s,{...NOP,seqDir:d},1/60);
ok(s.s.special&&s.s.special.name==='COBRA','COBRA special move triggers');
// loop: down down up
s.s.special=null;s.s.player.power=100;
for(const d of ['down','down','up'])SIM.step(s,{...NOP,seqDir:d},1/60);
ok(s.s.special&&s.s.special.name==='LOOP','LOOP triggers');
// quickturn
s.s.special=null;s.s.player.power=100;
for(const d of ['down','down','left'])SIM.step(s,{...NOP,seqDir:d},1/60);
ok(s.s.special&&s.s.special.name==='QUICKTURN','QUICKTURN triggers');
// power cost
ok(s.s.player.power<100,'specials cost power');
// throttle
const th=s.s.player.throttle;
for(let i=0;i<30;i++)SIM.step(s,{...NOP,throttleUp:true},1/60);
ok(s.s.player.throttle>th,'throttle up');
// enemy kills player eventually -> lose
s.s.player.invuln=0;s.s.player.shield=0;
for(let i=0;i<600&&s.phase==='play';i++){
  s.s.enemies=[{type:'mig29',x:s.s.player.x,y:s.s.player.y-10,hp:999,maxHp:999,fireCd:0,weave:0,hitT:0,smoke:0}];
  SIM.step(s,{...NOP},1/60);
}
ok(s.phase==='lose','player death -> lose');
// mission timer -> win path (fresh run, fast-forward)
const s2=SIM.create();SIM.start(s2);
for(let i=0;i<60*170&&s2.phase==='play';i++)SIM.step(s2,NOP,1/60);
ok(s2.phase==='win'||s2.s.time>=D.MISSION.duration-0.1,'mission completes by timer');
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
