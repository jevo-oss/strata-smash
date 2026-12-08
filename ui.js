/* Strata Smash — UI, rendering, audio, saves. All art drawn procedurally; all sound synthesized. */
(function(){
'use strict';
const SS = window.SS, fmt = SS.fmt;
const KEY = 'strataSmash.save', BAK = 'strataSmash.save.bak';
const $ = id => document.getElementById(id);

// ---------------- save / load ----------------
function loadSave(){
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch(e) { console.warn('save corrupt, trying backup', e); }
  try { const raw = localStorage.getItem(BAK); if (raw) return JSON.parse(raw); } catch(e) {}
  return null;
}
const G = new SS.Game(loadSave());
function save(){
  try { const j = G.serialize(); const prev = localStorage.getItem(KEY); if (prev) localStorage.setItem(BAK, prev); localStorage.setItem(KEY, j); lastSave = performance.now(); } catch(e) { console.warn('save failed', e); }
}
let lastSave = performance.now();

// ---------------- audio (WebAudio synth) ----------------
const A = {ctx:null, master:null, last:{}};
function audioInit(){
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  A.ctx = new AC(); A.master = A.ctx.createGain(); A.master.gain.value = 0.45;
  const comp = A.ctx.createDynamicsCompressor(); A.master.connect(comp); comp.connect(A.ctx.destination);
  const len = A.ctx.sampleRate * 1.2; A.noise = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
  const d = A.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random()*2-1;
}
function canPlay(k, gap){ if (!A.ctx || !G.s.opt.sound) return false; const t = A.ctx.currentTime; if (A.last[k] && t - A.last[k] < gap) return false; A.last[k] = t; return true; }
function tone(type, f0, f1, dur, vol, delay){
  const c = A.ctx, t = c.currentTime + (delay||0);
  const o = c.createOscillator(), g = c.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20,f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(A.master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, freq, q, vol, type, f1, delay){
  const c = A.ctx, t = c.currentTime + (delay||0);
  const s = c.createBufferSource(); s.buffer = A.noise; s.playbackRate.value = 0.8 + Math.random()*0.4;
  const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(A.master); s.start(t, Math.random()*0.5); s.stop(t + dur + 0.02);
}
const SFX = {
  tap(p){ if (!canPlay('tap', 0.035)) return; const r = 0.9 + Math.random()*0.25; noise(0.06, 2400*r, 3, 0.5); tone('triangle', 1100*r*(p||1), 700*r, 0.07, 0.12); },
  crit(){ if (!canPlay('crit', 0.05)) return; noise(0.08, 3800, 4, 0.5); tone('square', 1500, 2200, 0.09, 0.07); tone('sine', 2600, 1800, 0.15, 0.08, 0.02); },
  weak(){ if (!canPlay('weak', 0.05)) return; tone('sine', 880, 1760, 0.12, 0.18); tone('triangle', 1320, 2640, 0.18, 0.1, 0.04); noise(0.1, 5000, 2, 0.3); },
  brk(boss){ if (!canPlay('brk', 0.05)) return; noise(boss?0.7:0.28, boss?900:1400, 0.8, boss?1.1:0.8, 'lowpass', 120); tone('sine', boss?160:220, 45, boss?0.6:0.25, boss?0.6:0.4); tone('triangle', 520+Math.random()*120, 260, 0.12, 0.08); },
  coin(){ if (!canPlay('coin', 0.06)) return; tone('square', 1568, 0, 0.05, 0.04); tone('square', 2093, 0, 0.09, 0.04, 0.05); },
  buy(){ if (!canPlay('buy', 0.04)) return; tone('square', 660, 0, 0.06, 0.06); tone('square', 990, 0, 0.1, 0.06, 0.05); },
  deny(){ if (!canPlay('deny', 0.1)) return; tone('sawtooth', 180, 120, 0.12, 0.06); },
  unlock(){ if (!canPlay('unlock', 0.3)) return; [523,659,784,1047].forEach((f,i) => tone('triangle', f, 0, 0.25, 0.12, i*0.08)); },
  boss(){ if (!canPlay('boss', 0.5)) return; tone('sawtooth', 70, 55, 0.9, 0.18); tone('sawtooth', 105, 80, 0.9, 0.1); noise(0.9, 300, 1, 0.4, 'lowpass', 80); },
  bomb(){ if (!canPlay('bomb', 0.1)) return; noise(1.1, 2000, 0.7, 1.4, 'lowpass', 60); tone('sine', 120, 30, 0.8, 0.8); tone('square', 60, 30, 0.3, 0.15); },
  geode(){ if (!canPlay('geode', 0.2)) return; [1319,1568,1976,2637,3136].forEach((f,i) => tone('sine', f, 0, 0.3, 0.09, i*0.05)); },
  relic(){ if (!canPlay('relic', 0.3)) return; [392,494,587,784,988].forEach((f,i) => tone('triangle', f, 0, 0.8, 0.09, i*0.06)); },
  power(){ if (!canPlay('power', 0.2)) return; tone('sawtooth', 220, 880, 0.35, 0.09); tone('square', 330, 1320, 0.35, 0.05); },
  fail(){ if (!canPlay('fail', 0.3)) return; tone('triangle', 400, 0, 0.2, 0.12); tone('triangle', 300, 0, 0.2, 0.12, 0.18); tone('triangle', 200, 0, 0.4, 0.12, 0.36); },
  prestige(){ if (!canPlay('prestige', 1)) return; [262,330,392,523,659,784,1047].forEach((f,i) => tone('triangle', f, 0, 0.9, 0.1, i*0.07)); noise(1.5, 6000, 1, 0.2, 'highpass'); },
};

// ---------------- canvas / rendering ----------------
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');
let W = 0, H = 0, DPR = 1;
function resize(){ DPR = Math.min(2, window.devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight; cv.width = Math.round(W*DPR); cv.height = Math.round(H*DPR); }
window.addEventListener('resize', resize);

const parts = [], texts = [], flyers = [];
let shake = 0, flash = 0, hitPulse = 0, swing = null, scroll = 0, scrollTarget = 0;
let blockGeo = null, geoKey = '';
let weak = {x:0.3, y:-0.2, t:1.5, on:false};
let geode = null, geodeTimer = 25;
let helperFx = [], helperNumT = 0;
let helperMs = 0;
const rnd = (a,b) => a + Math.random()*(b-a);
function seeded(seed){ let x = Math.sin(seed*999.13)*43758.5453; return () => { x = Math.sin(x*12.9898 + 78.233)*43758.5453; return x - Math.floor(x); }; }
function makeGeo(){
  const s = G.s; const key = s.depth + ':' + s.block + ':' + (G.curBoss()?1:0) + ':' + s.farming;
  if (key === geoKey) return blockGeo; geoKey = key;
  const r = seeded(s.depth*7 + s.block*131 + 3);
  const n = G.curBoss() ? 12 : 8 + Math.floor(r()*3);
  const verts = []; for (let i = 0; i < n; i++) { const a = i/n*Math.PI*2 + r()*0.25 - Math.PI/2; const rr = G.curBoss() ? (i%2 ? 0.9 : 1.05) : 0.84 + r()*0.18; verts.push([Math.cos(a)*rr, Math.sin(a)*rr*0.92]); }
  const specks = []; for (let i = 0; i < 14; i++) { const a = r()*Math.PI*2, d = Math.sqrt(r())*0.7; specks.push([Math.cos(a)*d, Math.sin(a)*d*0.9, 0.04 + r()*0.06, r()]); }
  const cracks = []; for (let i = 0; i < 9; i++) { let x = (r()-0.5)*0.3, y = (r()-0.5)*0.3; const a0 = r()*Math.PI*2; const pts = [[x,y]]; let a = a0; for (let k = 0; k < 4; k++) { a += (r()-0.5)*1.1; const L = 0.15 + r()*0.18; x += Math.cos(a)*L; y += Math.sin(a)*L; pts.push([x,y]); } cracks.push(pts); }
  blockGeo = {verts, specks, cracks};
  return blockGeo;
}
function shade(hex, f){ const n = parseInt(hex.slice(1),16); let r = n>>16, g = n>>8&255, b = n&255; if (f < 0) { r *= 1+f; g *= 1+f; b *= 1+f; } else { r += (255-r)*f; g += (255-g)*f; b += (255-b)*f; } return `rgb(${r|0},${g|0},${b|0})`; }
function blockPos(){ const boss = G.curBoss(); const R = Math.min(W*0.36, H*0.33) * (boss ? 1.18 : 1); return {cx: W/2, cy: H*0.5, R}; }

function spawnChips(x, y, n, col, col2, spd){
  for (let i = 0; i < n && parts.length < 380; i++) { const a = rnd(0, Math.PI*2), v = rnd(60, 260)*(spd||1);
    parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - 120, g: 700, life: rnd(0.4, 0.9), t: 0, s: rnd(2, 6), c: Math.random() < 0.3 ? col2 : col, rot: rnd(0,6), vr: rnd(-12,12), k:'chip'}); }
}
function spawnSparks(x, y, n, col){ for (let i = 0; i < n && parts.length < 380; i++) { const a = rnd(0, Math.PI*2), v = rnd(200, 520); parts.push({x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v, g: 300, life: rnd(0.15, 0.35), t: 0, s: rnd(1, 2.5), c: col, k:'spark'}); } }
function floatText(x, y, txt, col, size, vy){ if (texts.length > 40) texts.shift(); texts.push({x, y, txt, col, size: size||16, t: 0, life: 0.9, vy: vy||-70, vx: rnd(-20,20)}); }
function flyTo(x, y, target, col, kind){ if (flyers.length > 60) return; flyers.push({x, y, sx:x, sy:y, t:0, life: rnd(0.45,0.7), target, col, kind, cx: x + rnd(-80,80), cy: y - rnd(40,140)}); }

function drawPick(x, y, ang, sc){
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  ctx.lineCap = 'round'; ctx.strokeStyle = '#6b4024'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 46); ctx.stroke();
  ctx.strokeStyle = '#a06a3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-1.5, 4); ctx.lineTo(-1.5, 44); ctx.stroke();
  const tierCol = ['#9a9a9a','#c87f3a','#8f9aa6','#8fe3ff','#ffb347','#4fc3ff','#7dff9a','#c38bff','#ff5a3c','#fff2a8'][Math.min(9, G.s.craft.tier)];
  ctx.fillStyle = tierCol; ctx.strokeStyle = '#1b120c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-30, 8); ctx.quadraticCurveTo(0, -12, 30, 8); ctx.quadraticCurveTo(0, -2, -30, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff55'; ctx.beginPath(); ctx.moveTo(-22, 4); ctx.quadraticCurveTo(0, -9, 22, 4); ctx.quadraticCurveTo(0, -4, -22, 4); ctx.fill();
  ctx.restore();
}
function drawGeode(gx, gy, t){
  ctx.save(); ctx.translate(gx, gy); const p = 1 + Math.sin(t*8)*0.06; ctx.scale(p, p);
  const glow = ctx.createRadialGradient(0,0,4,0,0,46); glow.addColorStop(0,'#ffe9ff'); glow.addColorStop(0.4,'#d07bff88'); glow.addColorStop(1,'#d07bff00');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0,0,46,0,7); ctx.fill();
  ctx.fillStyle = '#5a3d2a'; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 8, 24, 15, 0, 0, 7); ctx.fill(); ctx.stroke();
  const cols = ['#f3b0ff','#b26bff','#ffd6ff','#8e4dff','#e08bff'];
  for (let i = 0; i < 5; i++) { const a = -Math.PI/2 + (i-2)*0.42; ctx.save(); ctx.rotate(a + Math.PI/2); ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(0, -22 - (i%2)*6); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3a145a'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

const helperOrbit = [];
function render(dt, now){
  const s = G.s, st = SS.stratum(s.depth);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  // background strata bands
  scroll += (scrollTarget - scroll) * Math.min(1, dt*6);
  const g = ctx.createLinearGradient(0,0,0,H); g.addColorStop(0, shade(st.bg, 0.08)); g.addColorStop(1, st.bg); ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  const band = 46; const off = (scroll*band) % (band*2);
  for (let y = -band*2 - off; y < H + band; y += band) {
    const idx = Math.floor((y + off + scroll*band)/band);
    ctx.fillStyle = idx % 2 ? '#ffffff06' : '#00000018'; ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x*0.02 + idx)*6); ctx.lineTo(W, y + band); ctx.lineTo(0, y + band); ctx.fill();
  }
  // lantern light + vignette
  { const lg = ctx.createRadialGradient(W/2, H*0.5, 10, W/2, H*0.5, Math.max(W,H)*0.75); lg.addColorStop(0, st.oreC + '30'); lg.addColorStop(0.45, '#00000000'); lg.addColorStop(1, '#000000b0'); ctx.fillStyle = lg; ctx.fillRect(0,0,W,H);
    // side tunnel walls
    ctx.fillStyle = shade(st.rock, -0.55); for (const side of [0,1]) { ctx.beginPath(); const x0 = side ? W : 0, dir = side ? -1 : 1; ctx.moveTo(x0, 0); for (let y = 0; y <= H; y += 24) { const jag = 18 + Math.sin((y + scroll*46)*0.05 + side*3)*10 + Math.sin((y + scroll*46)*0.13)*5; ctx.lineTo(x0 + dir*jag, y); } ctx.lineTo(x0, H); ctx.fill(); } }
  // dust motes
  ctx.fillStyle = st.oreC + '33'; for (let i = 0; i < 18; i++) { const x = (i*97 + now*0.008*(1+i%3)) % W, y = (i*53 + Math.sin(now*0.0005 + i)*20 + 400) % H; ctx.fillRect(x, y, 2, 2); }

  let sx = 0, sy = 0; if (shake > 0 && s.opt.shake) { sx = rnd(-1,1)*shake*14; sy = rnd(-1,1)*shake*14; }
  ctx.save(); ctx.translate(sx, sy);
  const {cx, cy, R} = blockPos(); const boss = G.curBoss(); const geo = makeGeo();
  const maxHp = G.curMaxHp(); const frac = Math.max(0, Math.min(1, 1 - s.hp/maxHp));
  // aura for boss / frenzy / magnet
  if (boss) { const a = ctx.createRadialGradient(cx,cy,R*0.6,cx,cy,R*1.6); a.addColorStop(0, '#ff3b2a44'); a.addColorStop(1, '#ff3b2a00'); ctx.fillStyle = a; ctx.beginPath(); ctx.arc(cx,cy,R*1.6,0,7); ctx.fill(); }
  if (s.act.magnet > 0) { ctx.strokeStyle = `rgba(255,207,74,${0.3+0.2*Math.sin(now*0.01)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R*1.35 + Math.sin(now*0.006)*6, 0, 7); ctx.stroke(); }
  // shadow
  ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.ellipse(cx, cy + R*0.95, R*0.85, R*0.16, 0, 0, 7); ctx.fill();
  const sq = 1 - hitPulse*0.06; ctx.save(); ctx.translate(cx, cy); ctx.scale(R*(2-sq), R*sq);
  // body
  const rock = boss ? shade(st.rock, -0.25) : st.rock;
  const bg = ctx.createLinearGradient(0,-1,0,1); bg.addColorStop(0, shade(rock, 0.25)); bg.addColorStop(0.55, rock); bg.addColorStop(1, shade(rock, -0.45));
  ctx.beginPath(); geo.verts.forEach((v,i) => i ? ctx.lineTo(v[0],v[1]) : ctx.moveTo(v[0],v[1])); ctx.closePath();
  ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 0.045; ctx.strokeStyle = shade(rock, -0.65); ctx.stroke();
  // facets
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#ffffff14'; ctx.beginPath(); ctx.moveTo(-1,-1); ctx.lineTo(0.4,-1); ctx.lineTo(-0.1,-0.15); ctx.lineTo(-1,0.1); ctx.fill();
  ctx.fillStyle = '#00000022'; ctx.beginPath(); ctx.moveTo(1,1); ctx.lineTo(0.2,1); ctx.lineTo(0.35,0.2); ctx.lineTo(1,-0.1); ctx.fill();
  for (const sp of geo.specks) { ctx.fillStyle = sp[3] < 0.5 ? st.oreC : shade(st.oreC, 0.5); ctx.save(); ctx.translate(sp[0], sp[1]); ctx.rotate(sp[3]*3); ctx.fillRect(-sp[2]/2, -sp[2]/2, sp[2], sp[2]*0.8); ctx.restore(); }
  // cracks
  const nC = frac * geo.cracks.length; ctx.strokeStyle = '#120a06'; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
  for (let i = 0; i < Math.ceil(nC); i++) { const pts = geo.cracks[i]; const part = Math.min(1, nC - i); const m = Math.max(1, Math.round(part*(pts.length-1))); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k <= m; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke(); }
  if (boss) { // face
    const blink = (now % 3200) < 120 ? 0.15 : 1; const eg = st.oreC;
    ctx.fillStyle = eg; ctx.shadowColor = eg; ctx.shadowBlur = 0.3;
    ctx.beginPath(); ctx.ellipse(-0.3, -0.12, 0.12, 0.08*blink, 0.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.3, -0.12, 0.12, 0.08*blink, -0.2, 0, 7); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#120a06'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-0.28, 0.3); ctx.lineTo(-0.1, 0.24); ctx.lineTo(0.1, 0.3); ctx.lineTo(0.28, 0.24); ctx.stroke();
    ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.5,-0.32); ctx.lineTo(-0.15,-0.22); ctx.moveTo(0.5,-0.32); ctx.lineTo(0.15,-0.22); ctx.stroke();
  }
  ctx.restore();
  // hit flash overlay
  if (hitPulse > 0) { ctx.globalAlpha = hitPulse*0.35; ctx.fillStyle = '#fff'; ctx.beginPath(); geo.verts.forEach((v,i) => i ? ctx.lineTo(v[0],v[1]) : ctx.moveTo(v[0],v[1])); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  // weak spot
  if (weak.on) { const wx = cx + weak.x*R, wy = cy + weak.y*R, p = 0.5 + 0.5*Math.sin(now*0.012); const wr = R*0.16;
    const gw = ctx.createRadialGradient(wx,wy,1,wx,wy,wr*1.8); gw.addColorStop(0,'#fffbe0'); gw.addColorStop(0.35, '#ffd24aee'); gw.addColorStop(1,'#ff8a0000');
    ctx.fillStyle = gw; ctx.beginPath(); ctx.arc(wx, wy, wr*(1.5+p*0.3), 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(wx, wy, wr*(0.8+p*0.4), 0, 7); ctx.stroke();
    ctx.save(); ctx.translate(wx, wy); ctx.rotate(now*0.004); ctx.strokeStyle = '#ffcf4a'; ctx.lineWidth = 2.5; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI/2); ctx.beginPath(); ctx.moveTo(wr*1.2, 0); ctx.lineTo(wr*1.6, 0); ctx.stroke(); } ctx.restore(); }
  // helpers orbiting
  const owned = []; s.helpers.forEach((L,i) => { if (L > 0) owned.push(i); });
  owned.forEach((hi, k) => { const a = now*0.0006*(1 + (k%3)*0.25) + k*Math.PI*2/Math.max(1,owned.length); const rr = R*(1.32 + (k%2)*0.14);
    const hx = cx + Math.cos(a)*rr, hy = cy + Math.sin(a)*rr*0.62 + Math.sin(now*0.005 + k)*4; helperOrbit[hi] = [hx, hy];
    ctx.font = `${Math.round(R*0.24)}px "Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SS.HELPERS[hi].icon, hx, hy);
    if (s.helpers[hi] >= 25) { ctx.fillStyle = '#ffcf4a'; ctx.font = 'bold 10px system-ui'; ctx.fillText('★'.repeat(Math.min(4, Math.floor(s.helpers[hi]/25))), hx, hy + R*0.17); } });
  for (let i = helperFx.length - 1; i >= 0; i--) { const f = helperFx[i]; f.t += dt; if (f.t > 0.18) { helperFx.splice(i,1); continue; } ctx.strokeStyle = `rgba(255,230,160,${1 - f.t/0.18})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x1, f.y1); ctx.stroke(); }
  // pick swing
  if (swing) { swing.t += dt; const k = Math.min(1, swing.t/0.14); const ang = -1.2 + k*1.9; drawPick(swing.x + 26, swing.y - 30, ang + Math.PI, 0.9); if (swing.t > 0.2) swing = null; }
  // geode
  if (geode) { drawGeode(geode.x, geode.y, now/1000); }
  // particles
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t >= p.life) { parts.splice(i,1); continue; } p.vy += p.g*dt; p.x += p.vx*dt; p.y += p.vy*dt; const a = 1 - p.t/p.life;
    if (p.k === 'spark') { ctx.strokeStyle = p.c; ctx.globalAlpha = a; ctx.lineWidth = p.s; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx*0.03, p.y - p.vy*0.03); ctx.stroke(); }
    else if (p.k === 'ring') { ctx.strokeStyle = p.c; ctx.globalAlpha = a; ctx.lineWidth = 4*a; ctx.beginPath(); ctx.arc(p.x, p.y, p.s + p.t*p.vx, 0, 7); ctx.stroke(); }
    else { p.rot += p.vr*dt; ctx.globalAlpha = Math.min(1, a*1.5); ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.s/2, -p.s/2, p.s, p.s*0.8); ctx.restore(); } }
  ctx.globalAlpha = 1;
  ctx.restore(); // shake
  // flyers (coins/ore to HUD) — screen space
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; const k = Math.min(1, f.t/f.life); const tx = f.target[0], ty = f.target[1];
    const x = (1-k)*(1-k)*f.sx + 2*(1-k)*k*f.cx + k*k*tx, y = (1-k)*(1-k)*f.sy + 2*(1-k)*k*f.cy + k*k*ty;
    if (f.kind === 'coin') { ctx.fillStyle = '#ffcf4a'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = f.col; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI/4); ctx.fillRect(-4,-4,8,8); ctx.restore(); }
    if (k >= 1) { flyers.splice(i,1); if (f.kind === 'coin') SFX.coin(); } }
  // floating texts
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.t += dt; if (t.t >= t.life) { texts.splice(i,1); continue; } t.y += t.vy*dt; t.x += t.vx*dt; t.vy *= 0.96; const a = 1 - Math.pow(t.t/t.life, 2); const sc = t.t < 0.08 ? 1.4 - t.t*5 : 1;
    ctx.globalAlpha = a; ctx.font = `900 ${Math.round(t.size*sc)}px ui-rounded,system-ui,sans-serif`; ctx.lineWidth = 4; ctx.strokeStyle = '#000c'; ctx.strokeText(t.txt, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.txt, t.x, t.y); }
  ctx.globalAlpha = 1;
  // HP bar + armor
  const bw = Math.min(W*0.7, 300), bx = (W - bw)/2, by = cy + R*1.12 + 6; const hpf = Math.max(0, s.hp/maxHp);
  ctx.fillStyle = '#000a'; roundRect(bx-2, by-2, bw+4, 16, 8); ctx.fill();
  const hg = ctx.createLinearGradient(bx,0,bx+bw,0); hg.addColorStop(0, boss ? '#ff3d2e' : '#5fe08a'); hg.addColorStop(1, boss ? '#ffb03d' : '#c8ff6a');
  ctx.fillStyle = hg; roundRect(bx, by, Math.max(0.001, bw*hpf), 12, 6); ctx.fill();
  ctx.font = '800 11px ui-rounded,system-ui'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; const hpT = `${fmt(Math.max(0,s.hp))} / ${fmt(maxHp)}`; ctx.strokeText(hpT, W/2, by + 6.5); ctx.fillText(hpT, W/2, by + 6.5);
  const arm = G.curArmor();
  if (arm > 0) { const pr = G.pierce(); const tl = `🛡 ${fmt(arm*(1-pr))}`; ctx.font = '800 12px ui-rounded,system-ui'; const ratio = G.tapDmg() / Math.max(1e-9, arm*(1-pr)); ctx.fillStyle = ratio > 3 ? '#9fd8a0' : ratio > 0.7 ? '#ffd27a' : '#ff8a7a'; ctx.strokeText(tl, W/2, by + 26); ctx.fillText(tl, W/2, by + 26); }
  // combo
  if (s.combo > 1) { const cm = G.comboMult(); ctx.textAlign = 'left'; ctx.font = '900 18px ui-rounded,system-ui'; ctx.fillStyle = s.combo >= G.comboCap() ? '#ffcf4a' : '#ffe1c4'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    const txt = `x${cm.toFixed(2)}`; ctx.strokeText(txt, 12, H - 40); ctx.fillText(txt, 12, H - 40); ctx.font = '800 11px ui-rounded,system-ui'; ctx.strokeText(`COMBO ${s.combo}`, 12, H - 22); ctx.fillText(`COMBO ${s.combo}`, 12, H - 22);
    ctx.fillStyle = '#0008'; ctx.fillRect(12, H - 13, 70, 4); ctx.fillStyle = '#ff9a3c'; ctx.fillRect(12, H - 13, 70*Math.max(0, s.comboT/(1.1+0.25*(s.skills.chain||0))), 4); }
  // dps readout
  const hd = G.helperDps(); if (hd > 0) { ctx.textAlign = 'right'; ctx.font = '800 11px ui-rounded,system-ui'; ctx.fillStyle = '#e8d6c0'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; const t1 = `Crew ${fmt(hd)}/s`; ctx.strokeText(t1, W - 10, H - 22); ctx.fillText(t1, W - 10, H - 22); }
  { ctx.textAlign = 'right'; ctx.font = '800 11px ui-rounded,system-ui'; ctx.fillStyle = '#ffd9a8'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; const t2 = `Tap ${fmt(G.tapDmg()*G.comboMult())}`; ctx.strokeText(t2, W - 10, H - 38); ctx.fillText(t2, W - 10, H - 38); }
  if (s.act.frenzy > 0) { ctx.fillStyle = `rgba(255,220,80,${0.06 + 0.04*Math.sin(now*0.03)})`; ctx.fillRect(0,0,W,H); }
  if (flash > 0) { ctx.fillStyle = `rgba(255,240,220,${flash})`; ctx.fillRect(0,0,W,H); }
}
function roundRect(x, y, w, h, r){ r = Math.min(r, w/2, h/2); ctx.beginPath(); ctx.moveTo(x+r, y); ctx.arcTo(x+w, y, x+w, y+h, r); ctx.arcTo(x+w, y+h, x, y+h, r); ctx.arcTo(x, y+h, x, y, r); ctx.arcTo(x, y, x+w, y, r); ctx.closePath(); }

// HUD target positions (relative to stage canvas)
function hudTarget(id){ const el = $(id), r = el.getBoundingClientRect(), sr = stage.getBoundingClientRect(); return [r.left - sr.left + Math.min(r.width, 30)/2 + 4, r.top - sr.top + r.height/2]; }

// ---------------- game events → juice ----------------
let lastTapPos = null;
G.on = (e, d) => {
  const {cx, cy, R} = blockPos(); const st = SS.stratum(G.s.depth);
  switch (e) {
    case 'hit': {
      const p = lastTapPos || [cx + rnd(-R,R)*0.6, cy + rnd(-R,R)*0.5];
      hitPulse = 1; spawnChips(p[0], p[1], d.crit ? 10 : 5, st.rock, st.oreC);
      if (d.weak) { floatText(p[0], p[1] - 20, fmt(d.dmg) + '!!', '#fff27a', 30, -110); spawnSparks(p[0], p[1], 18, '#fff3a0'); shake = Math.max(shake, 0.5); SFX.weak(); }
      else if (d.crit) { floatText(p[0], p[1] - 16, fmt(d.dmg) + '!', '#ffcf4a', 24, -95); spawnSparks(p[0], p[1], 8, '#ffd27a'); shake = Math.max(shake, 0.25); SFX.crit(); }
      else { floatText(p[0], p[1] - 12, fmt(d.dmg), '#ffffff', 16); SFX.tap(1 + Math.min(G.s.combo, 100)/200); }
      lastTapPos = null; break; }
    case 'break': {
      spawnChips(cx, cy, d.boss ? 70 : 28, st.rock, st.oreC, d.boss ? 1.8 : 1.2); spawnSparks(cx, cy, d.boss ? 30 : 10, st.oreC);
      parts.push({x:cx, y:cy, vx:R*3, vy:0, g:0, life:0.35, t:0, s:R*0.5, c:st.oreC, k:'ring'});
      shake = Math.max(shake, d.boss ? 1 : 0.35); if (d.boss) flash = 0.5;
      if (d.src !== 'sim') { const gt = hudTarget('grit'); for (let i = 0; i < (d.boss ? 10 : 3); i++) flyTo(cx + rnd(-20,20), cy + rnd(-20,20), gt, '#ffcf4a', 'coin');
        if (d.ore > 0) { const oel = document.querySelector(`#oreBar .ore[data-i="${d.oi}"]`); const ot = oel ? (() => { const r = oel.getBoundingClientRect(), sr = stage.getBoundingClientRect(); return [r.left - sr.left + 8, r.top - sr.top + r.height/2]; })() : gt; flyTo(cx, cy, ot, SS.STRATA[d.oi].length ? SS.STRATA[d.oi][3] : '#fff', 'ore'); } }
      floatText(cx, cy - R*0.2, '+' + fmt(d.grit), '#ffcf4a', d.boss ? 26 : 18, -60);
      SFX.brk(d.boss); scrollTarget += d.boss ? 1.5 : 0.25; hitPulse = 0; weak.on = false; weak.t = rnd(0.6, 1.4);
      break; }
    case 'boss': toast(`⚠️ WARDEN of the ${SS.stratum(G.s.depth).name}! Break it in ${G.bossTime()}s`, 'big', 2.6); SFX.boss(); shake = 0.6; break;
    case 'bossfail': toast('💀 The Warden held. Farming the layer above — power up and retry!', '', 3.2); SFX.fail(); break;
    case 'bomb': spawnSparks(cx, cy, 50, '#ffb347'); spawnChips(cx, cy, 40, st.rock, '#ff7a2a', 2); parts.push({x:cx, y:cy, vx:R*6, vy:0, g:0, life:0.5, t:0, s:R*0.3, c:'#ffb347', k:'ring'}); shake = 1.2; flash = 0.7; floatText(cx, cy - R*0.5, '💥 ' + fmt(d.dmg), '#ff9a3c', 30, -80); SFX.bomb(); break;
    case 'quake': shake = 1.5; flash = 0.4; spawnChips(cx, cy, 60, st.rock, st.oreC, 2); SFX.bomb(); break;
    case 'frenzy': toast('⚡ FRENZY! x2 damage, auto-taps', '', 1.6); SFX.power(); break;
    case 'magnet': toast('🧲 MAGNET! x3 grit & ore', '', 1.6); SFX.power(); break;
    case 'autotap': swing = {x: cx + rnd(-R,R)*0.5, y: cy + rnd(-R,R)*0.4, t:0}; break;
    case 'unlock': toast('🔓 ' + d.msg, 'big', 3.5); SFX.unlock(); markNew(d.id); buildTabs(); break;
    case 'skillpt': toast('⭐ +1 Skill Point!', '', 2); markNew('skills'); break;
    case 'relic': { const r = d.r; SFX.relic(); markNew('relics'); buildTabs();
      toast(`${r.icon} Relic: ${r.name} ${d.lvl > 1 ? 'Lv ' + d.lvl : '(NEW)'}`, 'big', 3.2);
      if (d.set >= 0 && d.lvl === 1) setTimeout(() => toast(`✨ SET COMPLETE: ${SS.RELIC_SETS[d.set].name} — ${SS.RELIC_SETS[d.set].bonus}`, 'big', 4), 600); break; }
    case 'geode': { toast(`💎 Geode cracked! +${fmt(d.v)} grit, +${d.o} ${SS.STRATA[d.oi][1]}`, '', 2.2); SFX.geode(); break; }
    case 'buy': SFX.buy(); break;
    case 'craft': SFX.unlock(); shake = 0.3; toast(`🔨 Forged! ${d.id === 'tier' ? SS.PICKS[Math.min(d.lvl, SS.PICKS.length-1)] + ' Pick' : SS.CRAFT[d.id].name + ' ' + d.lvl}`, '', 2); break;
    case 'chaldone': toast(`🏆 Challenge complete: ${SS.CHALLENGES.find(c=>c.id===d.id).name} (${d.n}/10)!`, 'big', 4); SFX.prestige(); break;
    case 'resurface': case 'collapse': SFX.prestige(); flash = 1; scrollTarget = 0; scroll = 0; geoKey = ''; break;
  }
};
function markNew(id){ const map = {mites:'crew', forge:'forge', skills:'skills', relics:'relics', ascend:'ascend', chal:'ascend', collapse:'ascend'}; const t = map[id]; if (t && t !== curTab) newTabs[t] = 1; }

// ---------------- input ----------------
function stagePoint(ev){ const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
stage.addEventListener('pointerdown', ev => {
  audioInit(); ev.preventDefault();
  const [x, y] = stagePoint(ev);
  if (ev.target.closest && ev.target.closest('button')) return;
  if (geode && Math.hypot(x - geode.x, y - geode.y) < 54) { G.collectGeode(); spawnSparks(geode.x, geode.y, 40, '#f3b0ff'); spawnChips(geode.x, geode.y, 20, '#b26bff', '#ffd6ff'); flyTo(geode.x, geode.y, hudTarget('grit'), '#ffcf4a', 'coin'); geode = null; geodeTimer = G.geodeInterval(); return; }
  const {cx, cy, R} = blockPos();
  let isWeak = false;
  if (weak.on) { const wx = cx + weak.x*R, wy = cy + weak.y*R; if (Math.hypot(x - wx, y - wy) < Math.max(R*0.24, 34)) { isWeak = true; weak.on = false; weak.t = rnd(0.9, 2.2); } }
  const onBlock = Math.hypot(x - cx, (y - cy)/0.92) < R*1.05;
  const hx = onBlock ? x : cx + (x - cx) * 0.5, hy = onBlock ? y : cy + (y - cy) * 0.5;
  lastTapPos = [hx, hy]; swing = {x: hx, y: hy, t: 0};
  G.tap(isWeak);
}, {passive:false});
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// ---------------- toasts / modal ----------------
function toast(msg, cls, dur){ const t = document.createElement('div'); t.className = 'toast ' + (cls||''); t.textContent = msg; t.style.setProperty('--d', (dur||2.4) + 's'); $('toasts').appendChild(t); setTimeout(() => t.remove(), ((dur||2.4) + 0.5)*1000); while ($('toasts').children.length > 2) $('toasts').firstChild.remove(); }
function modal(html, bind){ $('modalCard').innerHTML = html; $('modal').classList.remove('hide'); if (bind) bind($('modalCard')); }
function closeModal(){ $('modal').classList.add('hide'); }
$('modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

// ---------------- abilities bar ----------------
const ABIL_IDS = ['bomb','frenzy','magnet','quake'];
$('abil').innerHTML = ABIL_IDS.map(id => `<button class="ab" data-ab="${id}"><div class="cd"></div><span class="i">${SS.ABIL[id].icon}</span><span class="n">${SS.ABIL[id].name}</span><span class="t"></span></button>`).join('');
$('abil').addEventListener('click', e => { const b = e.target.closest('.ab'); if (!b) return; audioInit(); const id = b.dataset.ab; if (!G.s.unl[id]) { toast(`${SS.ABIL[id].name} unlocks at depth ${SS.ABIL[id].unlockD}`); return; } if (!G.useAbil(id)) SFX.deny(); });
function updAbil(){
  for (const b of $('abil').children) { const id = b.dataset.ab, s = G.s; const unl = !!s.unl[id];
    b.classList.toggle('lock', !unl); const cdv = s.cd[id], tot = G.abilCd(id);
    b.style.setProperty('--p', unl ? (cdv/tot).toFixed(3) : 1);
    const act = (s.act[id]||0) > 0; b.classList.toggle('active', act); b.classList.toggle('ready', unl && cdv <= 0 && !act);
    b.querySelector('.t').textContent = !unl ? `🔒${SS.ABIL[id].unlockD}` : act ? Math.ceil(s.act[id]) + 's' : cdv > 0 ? Math.ceil(cdv) + 's' : '';
  }
}

// ---------------- tabs & panels ----------------
const TABS = [
  {id:'pick', icon:'⛏️', name:'Pick', unl: s => true},
  {id:'crew', icon:'🐜', name:'Crew', unl: s => s.unl.mites},
  {id:'forge', icon:'🔨', name:'Forge', unl: s => s.unl.forge},
  {id:'skills', icon:'⭐', name:'Skills', unl: s => s.unl.skills},
  {id:'relics', icon:'🏺', name:'Relics', unl: s => s.unl.relics},
  {id:'ascend', icon:'🌀', name:'Ascend', unl: s => s.unl.ascend || s.resurfaces > 0},
];
let curTab = 'pick', newTabs = {}, rowsSig = '', rows = [];
function buildTabs(){ $('tabs').innerHTML = TABS.filter(t => t.unl(G.s)).map(t => `<button class="tab ${t.id===curTab?'on':''}" data-tab="${t.id}"><b>${t.icon}</b>${t.name}${newTabs[t.id]?'<span class="dot"></span>':''}</button>`).join(''); }
$('tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; audioInit(); curTab = b.dataset.tab; delete newTabs[curTab]; buildTabs(); rowsSig = ''; updPanel(); $('panel').scrollTop = 0; });
const modeLabel = m => m === 'max' ? 'MAX' : 'x' + m;
function modesHtml(){ return `<div class="modes">${[1,10,100,'max'].map(m => `<button data-mode="${m}" class="${G.s.opt.buy==m?'on':''}">${modeLabel(m)}</button>`).join('')}</div>`; }
function buyMode(){ const m = G.s.opt.buy; return m === 'max' ? 'max' : +m || 1; }

// Row model: {id, html (static skeleton), upd(el)}
function R(id, icon, cls){ return {id, icon, cls: cls||''}; }
function panelRows(){
  const s = G.s, out = []; const mode = buyMode();
  if (curTab === 'pick') {
    out.push({sec:'Upgrades', right: modesHtml()});
    for (const id of Object.keys(SS.UPG)) { const u = SS.UPG[id]; if (u.unl && !s.unl[u.unl]) continue;
      out.push({id:'u_'+id, icon:u.icon, t1: () => `${u.name} <small>Lv ${s.upg[id]}${u.max < 1e9 ? '/' + u.max : ''}</small>`,
        t2: () => id === 'pick' ? `Tap ${fmt(G.tapDmg())} → ${fmt((2+2*(s.upg.pick+1))*Math.pow(2,Math.floor((s.upg.pick+1)/25))*G.tapMult())}${(25 - s.upg.pick%25) <= 5 ? ` · x2 in ${25 - s.upg.pick%25}` : ''}` : u.desc(s.upg[id]),
        btn: () => { if (s.upg[id] >= u.max) return ['MAX', 'max']; const b = G.upgBulk(id, mode); return [`${fmt(b.cost)}<small>+${b.n}</small>`, b.ok ? '' : 'no']; },
        act: () => G.buyUpg(id, mode)}); }
    out.push({sec:'Your pick'});
    out.push({id:'pinfo', icon:'⛏️', t1: () => `${SS.PICKS[Math.min(s.craft.tier, SS.PICKS.length-1)]} Pick`, t2: () => `Crit ${(G.critChance()*100).toFixed(0)}% · x${G.critMult()} · Weak spot x${G.weakMult()} · Pierce ${(G.pierce()*100).toFixed(0)}%`, btn: null});
    out.push({id:'tip', icon:'💡', t1: () => 'Tips', t2: () => 'Hit the glowing WEAK SPOT for huge armor-piercing crits. Keep tapping to build combo. Tap drifting geodes!', btn:null});
  }
  if (curTab === 'crew') {
    out.push({sec:'Mining crew', right: modesHtml()});
    SS.HELPERS.forEach((h, i) => { if (!G.helperVisible(i)) return;
      out.push({id:'h_'+i, icon:h.icon, t1: () => `${h.name} <small>x${s.helpers[i]}</small>`,
        t2: () => `${fmt(G.helperDps1(i)*G.helperMult())}/s · next x2 at ${(Math.floor(s.helpers[i]/25)+1)*25}`,
        btn: () => { const b = G.helperBulk(i, mode); return [`${fmt(b.cost)}<small>+${b.n}</small>`, b.ok ? '' : 'no']; }, act: () => G.buyHelper(i, mode)}); });
    const nxt = SS.HELPERS.findIndex((h,i) => !G.helperVisible(i)); if (nxt >= 0) out.push({id:'hnext', icon:'❔', t1: () => '???', t2: () => `New crew member found around depth ${SS.HELPERS[nxt].d}`, btn:null});
  }
  if (curTab === 'forge') {
    out.push({sec:'Ore stash'}); out.push({id:'oregrid', raw: () => { const m = Math.min(SS.NORE, SS.stratumOf(s.bestDepth) + 1); let h = '<div class="oregrid">'; for (let i = 0; i < m; i++) h += `<div class="ore" style="color:${SS.STRATA[i][3]}"><i style="background:${SS.STRATA[i][3]}"></i><span style="color:var(--txt)">${SS.STRATA[i][1]}</span><b style="margin-left:auto;color:var(--txt)">${fmt(s.ores[i])}</b></div>`; return h + '</div>'; }});
    out.push({sec:'Recipes'});
    for (const id of Object.keys(SS.CRAFT)) { const c = SS.CRAFT[id]; if (c.unl && !s.unl[c.unl]) continue;
      out.push({id:'c_'+id, icon:c.icon, t1: () => `${c.name} <small>Lv ${s.craft[id]}</small>`, t2: () => { const k = G.craftCost(id); return `${c.desc(s.craft[id])}<br>Needs ${fmt(k.amt)} <span style="color:${SS.STRATA[k.ore][3]}">${SS.STRATA[k.ore][1]}</span> (have ${fmt(s.ores[k.ore])})`; },
        btn: () => [G.canCraft(id) ? 'FORGE' : 'Need ore', G.canCraft(id) ? '' : 'no'], act: () => G.craft(id)}); }
    out.push({id:'ftip', icon:'💡', t1: () => 'Each stratum has its own ore', t2: () => 'Deeper recipes need deeper ore. Magnet triples ore drops; Wardens drop x10.', btn:null});
  }
  if (curTab === 'skills') {
    out.push({sec:'Skill points', right: `<button class="buy no" style="min-width:0;padding:4px 10px" data-act="respec">Respec</button>`});
    out.push({id:'spts', icon:'⭐', t1: () => `${G.skillPoints() - G.skillSpent()} available <small>(${G.skillSpent()}/${G.skillPoints()} spent)</small>`, t2: () => `+1 point every 5 best depths (best ${s.bestDepth}). Respec is free.`, btn:null});
    for (let tier = 0; tier < SS.SKILL_TIER_REQ.length; tier++) {
      out.push({sec:`Tier ${tier+1}${SS.SKILL_TIER_REQ[tier] ? ` · needs ${SS.SKILL_TIER_REQ[tier]} spent` : ''}`});
      for (const sd of SS.SKILLS.filter(x => x.tier === tier)) out.push({id:'s_'+sd.id, icon:sd.icon, t1: () => `${sd.name} <small>${s.skills[sd.id]||0}/${sd.max}</small>`, t2: () => sd.desc,
        btn: () => { const L = s.skills[sd.id]||0; if (L >= sd.max) return ['MAX','max']; const ok = G.skillAvail(sd) && G.skillSpent() < G.skillPoints(); return [G.skillAvail(sd) ? '+1' : '🔒', ok ? '' : 'no']; }, act: () => G.buySkill(sd.id)});
    }
  }
  if (curTab === 'relics') {
    out.push({id:'relh', icon:'🏺', t1: () => `Relics <small>${Object.keys(s.relics).length}/${SS.RELICS.length} found</small>`, t2: () => 'Wardens (every 10th depth) drop relics. First kill of each Warden always drops one. Relics are never lost.', btn:null});
    SS.RELIC_SETS.forEach((set, si) => { out.push({sec:set.name}); out.push({id:'rs_'+si, raw: () => { let h = '<div class="relgrid">'; for (const r of SS.RELICS.filter(r => r.set === si)) { const L = s.relics[r.id]||0; h += `<div class="rel ${L?'':'no'}"><span class="ic">${L ? r.icon : '❔'}</span><b>${L ? r.name : '???'}</b>${L ? `Lv ${L}/${SS.RELIC_MAX}<br><span style="color:var(--dim)">${r.desc}</span>` : 'Undiscovered'}</div>`; } return h + `</div><div class="setb ${G.setOwned(si)?'on':''}">Set bonus: ${set.bonus} ${G.setOwned(si)?'✓ ACTIVE':'(collect all 3)'}</div>`; }}); });
  }
  if (curTab === 'ascend') {
    out.push({id:'resurf', raw: () => { const g = G.echoGain(); const ch = s.chal.active; return `<div class="big"><h3>🌀 Resurface</h3><p>Return to the surface. Lose grit, ore, upgrades, crew & forge. Keep relics, skills, challenges.<br>Echoes: <b style="color:var(--echo)">${fmt(s.echoes)}</b> (each +${((SS.T.echoPer + 0.01*(s.eshop.reson||0))*100).toFixed(0)}% damage & grit · now x${fmt(G.echoMult())})</p>
      ${ch ? `<p style="color:var(--bad)">You're in a challenge — no Echoes until you finish or abandon it.</p>` : ''}
      <button class="buy echo ${g>0?'':'no'}" data-act="resurface">${g > 0 ? `Resurface for <b>+${fmt(g)}</b> Echoes (x${fmt(1 + (s.echoes+g)*(SS.T.echoPer + 0.01*(s.eshop.reson||0)))})` : `Reach depth ${SS.RESURFACE_D} (best this run: ${s.maxDepth})`}</button></div>`; }});
    if (s.unl.chal) {
      out.push({sec:'Echo shop'});
      for (const e of SS.ECHO_SHOP) out.push({id:'e_'+e.id, icon:e.icon, t1: () => `${e.name} <small>${s.eshop[e.id]||0}/${e.max}</small>${e.id==='autob' && s.eshop.autob ? ` <button class="buy ${s.opt.autob?'':'no'}" style="min-width:0;padding:2px 8px;font-size:11px" data-act="autob">${s.opt.autob?'ON':'OFF'}</button>` : ''}`, t2: () => e.desc,
        btn: () => { const L = s.eshop[e.id]||0; if (L >= e.max) return ['MAX','max']; const c = e.cost(L); return [`${fmt(c)}<small>Echoes</small>`, s.echoes >= c ? 'echo' : 'no']; }, act: () => G.buyEcho(e.id)});
      out.push({sec:'Challenges', right: s.chal.active ? `<button class="buy no" style="min-width:0;padding:4px 10px" data-act="abandon">Abandon</button>` : ''});
      for (const c of SS.CHALLENGES) out.push({id:'ch_'+c.id, icon:c.icon, t1: () => `${c.name} <small>${s.chal.done[c.id]||0}/10</small>`, t2: () => `${c.desc}. Goal: reach depth ${SS.chalGoal(s.chal.done[c.id]||0)}. Reward each clear: ${c.reward}`,
        btn: () => { if ((s.chal.done[c.id]||0) >= 10) return ['DONE','max']; if (s.chal.active === c.id) return ['ACTIVE','max']; return ['Start', s.chal.active ? 'no' : '']; }, act: () => confirmChal(c)});
    }
    out.push({id:'collapse', raw: () => { const g = G.singGain(); return `<div class="big" style="border-color:#5b3a7a"><h3>🕳️ Core Collapse</h3><p>${s.unl.collapse ? `The deep reset: also wipes Echoes & the Echo shop. Grants Singularities (x${fmt(G.singMult())} now) and +5 skill points each time.` : `Reach depth ${SS.COLLAPSE_D} to learn what lies beneath…`}<br>Singularities: <b style="color:var(--sing)">${s.sing}</b></p>
      ${s.unl.collapse ? `<button class="buy sing ${g>0?'':'no'}" data-act="collapse">${g > 0 ? `Collapse for <b>+${g}</b> Singularit${g>1?'ies':'y'} (x${fmt(Math.pow(1+s.sing+g,1.5))})` : `Reach depth ${SS.COLLAPSE_D} this run`}</button>` : ''}</div>`; }});
  }
  return out;
}
function updPanel(){
  const list = panelRows(); const sig = curTab + '|' + list.map(r => r.id || r.sec).join(',') + '|' + (list.find(r=>r.sec)||{}).right;
  const P = $('panel');
  if (sig !== rowsSig) {
    rowsSig = sig; rows = list;
    P.innerHTML = list.map(r => r.sec ? `<div class="sec"><span>${r.sec}</span>${r.right||''}</div>` : r.raw ? `<div data-row="${r.id}" class="rawrow"></div>` :
      `<div class="rowi" data-row="${r.id}"><div class="ic">${r.icon}</div><div class="tx"><div class="t1"></div><div class="t2"></div></div>${r.btn ? `<button class="buy" data-buy="${r.id}"></button>` : ''}</div>`).join('');
  } else rows = list;
  for (const r of rows) { if (r.sec) continue; const el = P.querySelector(`[data-row="${r.id}"]`); if (!el) continue;
    if (r.raw) { const h = r.raw(); if (el._h !== h) { el.innerHTML = h; el._h = h; } continue; }
    const t1 = r.t1(), t2 = r.t2(); const a = el.querySelector('.t1'), b = el.querySelector('.t2'); if (a._h !== t1) { a.innerHTML = t1; a._h = t1; } if (b._h !== t2) { b.innerHTML = t2; b._h = t2; }
    if (r.btn) { const [txt, cls] = r.btn(); const bt = el.querySelector('.buy'); if (bt._h !== txt) { bt.innerHTML = txt; bt._h = txt; } const c = 'buy ' + (cls||''); if (bt.className !== c) bt.className = c; } }
}
$('panel').addEventListener('click', e => {
  audioInit();
  const m = e.target.closest('[data-mode]'); if (m) { G.s.opt.buy = m.dataset.mode === 'max' ? 'max' : +m.dataset.mode; rowsSig = ''; updPanel(); return; }
  const a = e.target.closest('[data-act]'); if (a) { const act = a.dataset.act;
    if (act === 'respec') { G.respec(); toast('Skill points refunded'); }
    if (act === 'resurface') confirmResurface();
    if (act === 'collapse') confirmCollapse();
    if (act === 'abandon') { G.abandonChal(); toast('Challenge abandoned'); }
    if (act === 'autob') { G.s.opt.autob = G.s.opt.autob ? 0 : 1; }
    rowsSig = ''; updPanel(); return; }
  const b = e.target.closest('[data-buy]'); if (!b) return; const r = rows.find(x => x.id === b.dataset.buy); if (!r || !r.act) return;
  if (!r.act()) SFX.deny(); else { b.animate([{transform:'scale(1.12)'},{transform:'scale(1)'}], {duration:140}); }
  updPanel();
});
function confirmResurface(){ const g = G.echoGain(); if (g <= 0) { SFX.deny(); return; }
  modal(`<h2>🌀 Resurface?</h2><p>You'll gain <b class="gain">+${fmt(g)} Echoes</b> → power x${fmt(1 + (G.s.echoes+g)*(SS.T.echoPer + 0.01*(G.s.eshop.reson||0)))}.</p><p>Grit, ore, upgrades, crew & forge reset. Relics, skills and challenges stay.</p><div class="btns"><button class="buy no" data-x="no">Not yet</button><button class="buy echo" data-x="yes">Resurface!</button></div>`,
    el => el.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; closeModal(); if (x.dataset.x === 'yes') { G.resurface(); save(); toast(`🌀 +${fmt(g)} Echoes! Everything hits harder now.`, 'big', 3.5); rowsSig=''; buildTabs(); } })); }
function confirmCollapse(){ const g = G.singGain(); if (g <= 0) { SFX.deny(); return; }
  modal(`<h2>🕳️ Core Collapse?</h2><p>Gain <b class="gain">+${g} Singularit${g>1?'ies':'y'}</b> → x${fmt(Math.pow(1+G.s.sing+g,1.5))} to everything, and +5 skill points.</p><p>This ALSO resets Echoes and the Echo shop.</p><div class="btns"><button class="buy no" data-x="no">Cancel</button><button class="buy sing" data-x="yes">Collapse</button></div>`,
    el => el.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; closeModal(); if (x.dataset.x === 'yes') { G.collapse(); save(); toast(`🕳️ +${g} Singularity! Reality bends.`, 'big', 3.5); rowsSig=''; buildTabs(); } })); }
function confirmChal(c){ if (G.s.chal.active) { SFX.deny(); toast('Finish or abandon your current challenge first'); return true; }
  modal(`<h2>${c.icon} ${c.name}</h2><p>${c.desc}. Reach depth <b>${SS.chalGoal(G.s.chal.done[c.id]||0)}</b>.</p><p>Starting resets your current run (no Echoes). Reward: <b class="gain">${c.reward}</b> forever.</p><div class="btns"><button class="buy no" data-x="no">Cancel</button><button class="buy" data-x="yes">Start</button></div>`,
    el => el.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (!x) return; closeModal(); if (x.dataset.x === 'yes') { G.startChal(c.id); save(); rowsSig=''; } })); return true; }

// ---------------- settings ----------------
$('menuBtn').addEventListener('click', () => { audioInit(); openSettings(); });
function openSettings(){
  const s = G.s, st = s.stats;
  modal(`<h2>⚙️ Strata Smash</h2>
   <div class="optrow">Sound<button class="tog ${s.opt.sound?'on':''}" data-o="sound"></button></div>
   <div class="optrow">Screen shake<button class="tog ${s.opt.shake?'on':''}" data-o="shake"></button></div>
   <div class="stats"><span>Best depth</span><b>${s.bestDepth}</b><span>Blocks smashed</span><b>${fmt(st.blocks)}</b><span>Taps</span><b>${fmt(st.taps)}</b><span>Crits</span><b>${fmt(st.crits)}</b><span>Wardens broken</span><b>${fmt(st.bosses)}</b><span>Geodes</span><b>${fmt(st.geodes)}</b><span>Resurfaces / Collapses</span><b>${s.resurfaces} / ${s.collapses}</b><span>Total Echoes</span><b>${fmt(s.echoesTotal)}</b><span>Play time</span><b>${SS.fmtTime(st.play)}</b><span>Save version</span><b>v${SS.SAVE_VERSION} · build ${window.SS_BUILD}</b></div>
   <div class="btns"><button class="buy" data-x="export">Export save</button><button class="buy" data-x="import">Import save</button></div>
   <div class="btns"><button class="buy no" data-x="reset" style="color:var(--bad)">Hard reset</button><button class="buy" data-x="close">Close</button></div>
   <p style="font-size:11px">Original game. Art drawn in code, sounds synthesized live. Progress autosaves on this device. Tip: Share → Add to Home Screen.</p>`,
  el => el.addEventListener('click', e => {
    const o = e.target.closest('[data-o]'); if (o) { s.opt[o.dataset.o] = s.opt[o.dataset.o] ? 0 : 1; o.classList.toggle('on'); save(); return; }
    const x = e.target.closest('[data-x]'); if (!x) return; const k = x.dataset.x;
    if (k === 'close') closeModal();
    if (k === 'export') { save(); const str = G.exportStr(); modal(`<h2>Export save</h2><p>Copy this text somewhere safe.</p><textarea id="exp" readonly>${str}</textarea><div class="btns"><button class="buy" data-x="copy">Copy</button><button class="buy no" data-x="close">Close</button></div>`, el2 => el2.addEventListener('click', ev => { const y = ev.target.closest('[data-x]'); if (!y) return; if (y.dataset.x === 'copy') { const ta = $('exp'); ta.select(); ta.setSelectionRange(0, 1e6); (navigator.clipboard ? navigator.clipboard.writeText(str) : Promise.reject()).then(() => toast('Copied!'), () => { document.execCommand('copy'); toast('Copied!'); }); } else closeModal(); })); }
    if (k === 'import') { modal(`<h2>Import save</h2><p>Paste an exported save. This replaces your current progress.</p><textarea id="imp"></textarea><div class="btns"><button class="buy no" data-x="close">Cancel</button><button class="buy" data-x="load">Load</button></div>`, el2 => el2.addEventListener('click', ev => { const y = ev.target.closest('[data-x]'); if (!y) return; if (y.dataset.x === 'load') { try { const ns = SS.parseExport($('imp').value); localStorage.setItem(KEY, JSON.stringify(ns)); location.reload(); } catch(err) { toast('That save string is not valid'); } } else closeModal(); })); }
    if (k === 'reset') { modal(`<h2>Hard reset?</h2><p>This wipes EVERYTHING. Consider exporting first.</p><div class="btns"><button class="buy" data-x="close">Cancel</button><button class="buy no" data-x="wipe" style="color:var(--bad)">Wipe it</button></div>`, el2 => el2.addEventListener('click', ev => { const y = ev.target.closest('[data-x]'); if (!y) return; if (y.dataset.x === 'wipe') { localStorage.removeItem(KEY); localStorage.removeItem(BAK); wiping = true; location.reload(); } else closeModal(); })); }
  }));
}
let wiping = false;

// ---------------- HUD ----------------
const gritHist = [];
function updHud(now){
  const s = G.s, st = SS.stratum(s.depth);
  const gs = fmt(s.grit); if ($('grit')._h !== gs) { $('grit').textContent = gs; $('grit')._h = gs; }
  gritHist.push([now, s.stats.blocks, s.grit]); while (gritHist.length > 2 && now - gritHist[0][0] > 10000) gritHist.shift();
  $('depthLbl').textContent = (G.curBoss() ? '👹 ' : '') + 'Depth ' + s.depth + (s.farming ? ' (farming)' : '');
  const pipsH = G.curBoss() ? '<i class="boss on"></i>' : Array.from({length:SS.BPD}, (_,i) => `<i class="${i < s.block ? 'on' : ''}"></i>`).join('');
  if ($('pips')._h !== pipsH) { $('pips').innerHTML = pipsH; $('pips')._h = pipsH; }
  $('stratLbl').textContent = st.name + (s.chal.active ? ' · ' + SS.CHALLENGES.find(c => c.id === s.chal.active).icon + ' goal ' + SS.chalGoal(s.chal.done[s.chal.active]||0) : '');
  let bh = ''; if (s.echoes > 0 || s.echoesTotal > 0) bh += `<span class="e">◈ ${fmt(s.echoes)}</span>`; if (s.sing > 0) bh += `<span class="s">● ${s.sing}</span>`;
  const sp = G.skillPoints() - G.skillSpent(); if (s.unl.skills && sp > 0) bh += `<span>⭐${sp}</span>`;
  if ($('badges')._h !== bh) { $('badges').innerHTML = bh; $('badges')._h = bh; }
  const m = Math.min(SS.NORE, SS.stratumOf(s.bestDepth) + 1); let oh = ''; for (let i = 0; i < m; i++) oh += `<span class="ore" data-i="${i}" title="${SS.STRATA[i][1]}"><i style="background:${SS.STRATA[i][3]};color:${SS.STRATA[i][3]}"></i>${fmt(s.ores[i])}</span>`;
  if ($('oreBar')._h !== oh) { $('oreBar').innerHTML = oh; $('oreBar')._h = oh; }
  const boss = G.curBoss(); $('bossBar').classList.toggle('hide', !boss); $('fightBtn').classList.toggle('hide', !s.farming);
  if (boss) { $('bossTxt').textContent = `WARDEN · ${Math.max(0, s.bossT).toFixed(1)}s`; $('bossFill').style.transform = `scaleX(${Math.max(0, s.bossT/G.bossTime())})`; }
}
function updGps(){ if (gritHist.length < 2) return; const a = gritHist[0], b = gritHist[gritHist.length-1]; const dt = (b[0]-a[0])/1000; if (dt < 1) return; const bps = (b[1]-a[1])/dt; $('gps').textContent = bps > 0 ? `${bps.toFixed(1)} blocks/s` : ''; }
$('fightBtn').addEventListener('click', () => { audioInit(); G.fightBoss(); });

// ---------------- offline ----------------
function showOffline(r){
  if (!r) return; const oreTxt = r.ores.map((v,i) => v > 0 ? `+${fmt(v)} ${SS.STRATA[i][1]}` : '').filter(Boolean).join(', ');
  modal(`<h2>⛏️ Welcome back!</h2><p>Your crew dug for <b>${SS.fmtTime(r.secs)}</b> (${Math.round(G.offlineEff()*100)}% efficiency).</p><p style="font-size:22px;color:var(--gold);font-weight:900">+${fmt(r.grit)} grit</p>${r.depths > 0 ? `<p>Pushed <b class="gain">${r.depths}</b> depth${r.depths>1?'s':''} deeper</p>` : ''}${oreTxt ? `<p style="font-size:12px">${oreTxt}</p>` : ''}<div class="btns"><button class="buy" data-x="ok">Collect</button></div>`,
    el => el.addEventListener('click', e => { if (e.target.closest('[data-x]')) { closeModal(); SFX.coin(); } }));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else { const r = G.applyOffline(Date.now()); if (r) showOffline(r); checkVersion(); } });
window.addEventListener('pagehide', () => { if (!wiping) save(); });

// ---------------- version check (cache-busting for home-screen app) ----------------
function checkVersion(){
  fetch('version.json?t=' + Date.now(), {cache:'no-store'}).then(r => r.ok ? r.json() : null).then(v => {
    if (v && v.build && window.SS_BUILD && v.build !== window.SS_BUILD && !/__BUILD__/.test(window.SS_BUILD)) {
      save(); const u = new URL(location.href); u.searchParams.set('v', v.build); location.replace(u.toString()); }
  }).catch(() => {});
}

// ---------------- main loop ----------------
let lastT = performance.now(), uiT = 0, slowT = 0, fpsN = 0; window.__fps = 0;
function frame(now){
  let dt = Math.min(0.25, (now - lastT)/1000); lastT = now;
  if (W !== stage.clientWidth || H !== stage.clientHeight) resize();
  G.tick(dt); G.s.t = Date.now(); fpsN++;
  // weak spot lifecycle
  if (!weak.on) { weak.t -= dt; if (weak.t <= 0) { weak.on = true; const a = rnd(0, Math.PI*2), d = rnd(0.25, 0.62); weak.x = Math.cos(a)*d; weak.y = Math.sin(a)*d*0.85; } }
  // geodes
  if (G.s.unl.geode) { if (geode) { geode.t += dt; geode.x += geode.vx*dt; geode.y = geode.y0 + Math.sin(geode.t*2.2)*16; if (geode.t > 7 || geode.x < -60 || geode.x > W + 60) { geode = null; geodeTimer = G.geodeInterval(); } }
    else { geodeTimer -= dt; if (geodeTimer <= 0) { const left = Math.random() < 0.5; geode = {x: left ? -40 : W + 40, y0: rnd(H*0.18, H*0.4), y:0, vx: (left?1:-1)*rnd(55, 85), t:0}; } } }
  // helper visual zaps
  if (G.helperDps() > 0) { helperNumT += dt; const {cx, cy, R} = blockPos();
    G.s.helpers.forEach((L, i) => { if (L > 0 && helperOrbit[i] && Math.random() < dt*2.2) { const o = helperOrbit[i]; const tx = cx + rnd(-R,R)*0.4, ty = cy + rnd(-R,R)*0.4; helperFx.push({x0:o[0], y0:o[1], x1:tx, y1:ty, t:0}); if (parts.length < 300) spawnChips(tx, ty, 2, SS.stratum(G.s.depth).rock, SS.stratum(G.s.depth).oreC, 0.6); } });
    if (helperNumT > 0.8) { helperNumT = 0; const v = G.effective(G.helperDps()*0.8*(G.curBoss()?G.bossMult():1), G.curArmor()*0.8); floatText(cx + rnd(-R,R)*0.5, cy + R*0.6, fmt(v), '#c9b8a6', 12, -40); } }
  shake = Math.max(0, shake - dt*3); flash = Math.max(0, flash - dt*2.5); hitPulse = Math.max(0, hitPulse - dt*8);
  render(dt, now);
  uiT += dt; if (uiT > 0.12) { uiT = 0; updHud(now); updAbil(); updPanel(); }
  slowT += dt; if (slowT > 1) { window.__fps = fpsN/slowT; fpsN = 0; slowT = 0; updGps(); buildTabsIfChanged(); }
  if (now - lastSave > 10000) save();
  requestAnimationFrame(frame);
}
let tabsSig = '';
function buildTabsIfChanged(){ const sig = TABS.filter(t => t.unl(G.s)).map(t => t.id).join() + JSON.stringify(newTabs) + curTab; if (sig !== tabsSig) { tabsSig = sig; buildTabs(); } }

// boot
resize(); buildTabs(); updHud(performance.now()); updAbil(); updPanel();
const off = G.applyOffline(Date.now()); if (off) showOffline(off);
else if (G.s.stats.taps === 0) modal(`<h2>⛏️ Strata Smash</h2><p>The planet is layered with treasure. Smash your way down.</p><p>👆 <b>Tap</b> the rock to mine · hit the <b style="color:#ffd24a">glowing weak spot</b> for big crits<br>🪙 Spend grit on upgrades & a mining crew<br>👹 Every 10th depth a <b>Warden</b> guards the way</p><div class="btns"><button class="buy" data-x="go">Start digging</button></div>`, el => el.addEventListener('click', e => { if (e.target.closest('[data-x]')) { audioInit(); closeModal(); } }));
requestAnimationFrame(frame);
setTimeout(checkVersion, 3000);
window.__game = {G, SS, save, ui:{toast, get parts(){return parts.length;}, get geode(){return geode;}, get weak(){ if(!weak.on) return null; const b = blockPos(); return [b.cx + weak.x*b.R, b.cy + weak.y*b.R]; }}};
})();
