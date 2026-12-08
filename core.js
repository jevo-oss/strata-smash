/* Strata Smash — core game logic (no DOM). Original game. */
(function(root){
'use strict';
const SAVE_VERSION = 2;
const T = {hpP:1.3, hpB:12, hpG:1.21, gritG:1.17, armB:3, armG:1.24, tierM:3, coreM:2.5, pickG:1.12, hG:1.13, echoPer:0.04, casingM:2.5, craftG:1.7, craftB:1};
const BPD = 4; // blocks per depth
const STRATA = [
  // name, ore, rock, oreColor, bg
  ['Loam Crust','Rustite','#7a5236','#e07a3a','#2a1d14'],
  ['Clay Warrens','Tinbloom','#a0604a','#f0c27a','#2b1714'],
  ['Iron Veins','Ferrocite','#5b5f66','#cfd8e3','#16181c'],
  ['Glimmer Caves','Glimmerite','#3f4e7a','#8fe3ff','#0f1426'],
  ['Sunken Forge','Sunstone','#6e3b2a','#ffb347','#1e0d08'],
  ['Azure Depths','Azurine','#24527a','#4fc3ff','#07141f'],
  ['Verdant Hollow','Verdantine','#2f5e3a','#7dff9a','#081a0e'],
  ['Void Rift','Voidglass','#3a2a5e','#c38bff','#0d0718'],
  ['Ember Mantle','Emberheart','#6a1f1f','#ff5a3c','#1a0505'],
  ['Star Core','Starcore','#4a4a6a','#fff2a8','#05050f'],
];
const NORE = STRATA.length;
const stratumOf = d => Math.floor((d-1)/10);
const oreIdx = d => Math.min(NORE-1, stratumOf(d));
const isBoss = d => d % 10 === 0;
function stratum(d){ const i = stratumOf(d); const s = STRATA[i % NORE]; const loop = Math.floor(i/NORE);
  return {i, name: s[0] + (loop? ' '+['','II','III','IV','V','VI','VII','VIII','IX','X'][Math.min(loop,9)]+(loop>9?'+':'') : ''), ore: s[1], rock: s[2], oreC: s[3], bg: s[4], loop}; }

// ---------- number formatting ----------
const SUF = ['', 'k', 'm', 'b', 't'];
function fmt(n, dec){
  if (n === Infinity) return '∞';
  if (!isFinite(n)) return '0';
  const neg = n < 0; n = Math.abs(n);
  let s;
  if (n < 1000) s = (n < 10 && n % 1) ? n.toFixed(dec==null?1:dec).replace(/\.0$/,'') : Math.floor(n).toString();
  else {
    const e = Math.floor(Math.log10(n) / 3);
    let suf;
    if (e < SUF.length) suf = SUF[e];
    else { const k = e - SUF.length; suf = String.fromCharCode(97 + Math.floor(k/26) % 26) + String.fromCharCode(97 + k % 26); }
    const v = n / Math.pow(1000, e);
    s = (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v).toString()) + suf;
  }
  return (neg?'-':'') + s;
}
function fmtTime(sec){ sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec/3600), m = Math.floor(sec%3600/60), s = sec%60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`; }

// ---------- definitions ----------
const UPG = {
  pick:  {name:'Pick Sharpness', icon:'⛏️', base:5,   g:0, max:1e9, desc:L=>`Tap damage. x2 every 25 levels.`},
  crit:  {name:'Keen Eye',       icon:'🎯', base:120, g:1.55, max:45,  desc:L=>`Crit chance ${(5+L).toFixed(0)}% → ${(6+L)}%`},
  prosp: {name:'Prospector',     icon:'💰', base:60,  g:2.6,  max:1e9, desc:L=>`Grit x${fmt(Math.pow(1.1,L))} → x${fmt(Math.pow(1.1,L+1))}`},
  rhythm:{name:'Rhythm',         icon:'🥁', base:250, g:1.8,  max:30,  desc:L=>`Combo cap ${50+L*5} → ${55+L*5}`},
  bomb:  {name:'Blast Powder',   icon:'🧨', base:150, g:1.8,  max:1e9, unl:'bomb', desc:L=>`Bomb power x${fmt(1+L*0.5)} → x${fmt(1.5+L*0.5)}`},
};
const HELPERS = [
  {id:'mite',  name:'Burrow Mite',  icon:'🐜', cost:10,   dps:1.5,  d:1},
  {id:'beetle',name:'Drill Beetle', icon:'🪲', cost:160,  dps:15,   d:6},
  {id:'wisp',  name:'Spark Wisp',   icon:'✨', cost:2600, dps:150,  d:14},
  {id:'mole',  name:'Tunnel Mole',  icon:'🦔', cost:4.2e4,dps:1600, d:24},
  {id:'golem', name:'Quake Golem',  icon:'🗿', cost:8e5,  dps:2e4, d:36},
  {id:'moth',  name:'Star Moth',    icon:'🦋', cost:2e7,  dps:2.8e5, d:52},
  {id:'drake', name:'Magma Drake',  icon:'🐉', cost:7e8,  dps:5e6,d:75},
  {id:'titan', name:'Core Titan',   icon:'🤖', cost:4e10, dps:1.2e8, d:110},
];

const PICKS = ['Flint','Bronze','Ironbark','Glimmer','Sunsteel','Azure','Verdant','Voidglass','Emberforged','Starforged','Celestial','Mythic','Primordial','Eternal','Omega'];
const CRAFT = {
  tier:  {name:'Pick Head',  icon:'⛏️', base:40, g:1.7, desc:k=>`Forge a ${PICKS[Math.min(k+1,PICKS.length-1)]} head: tap dmg x4, +2% pierce`},
  core:  {name:'Mite Core',  icon:'⚙️', base:50, g:1.7, desc:k=>`All helpers x3 (now x${fmt(Math.pow(3,k))})`},
  casing:{name:'Bomb Casing',icon:'💣', base:45, g:1.7, unl:'bomb', desc:k=>`Bomb & Quake x2.5`},
};
function craftCost(id, k){ const c = CRAFT[id]; const ore = Math.min(k, NORE-1); let amt = c.base * T.craftB * Math.pow(T.craftG, k); if (k >= NORE) amt *= Math.pow(4, k-NORE+1); return {ore, amt: Math.ceil(amt)}; }

const SKILLS = [
  {id:'swing', tier:0, name:'Heavy Swing',    icon:'💪', max:10, desc:'+30% tap damage'},
  {id:'swarm', tier:0, name:'Swarm Lore',     icon:'🐜', max:10, desc:'+30% helper damage'},
  {id:'greed', tier:0, name:'Greed',          icon:'🪙', max:10, desc:'+20% grit'},
  {id:'chain', tier:1, name:'Chain Reaction', icon:'🔗', max:5,  desc:'+15 combo cap, combo lasts longer'},
  {id:'weak',  tier:1, name:'Fault Finder',   icon:'🎯', max:5,  desc:'Weak spot hits +2x'},
  {id:'fuse',  tier:1, name:'Short Fuse',     icon:'⏱️', max:5,  desc:'Ability cooldowns -8%'},
  {id:'hunter',tier:2, name:'Warden Hunter',  icon:'👹', max:5,  desc:'Boss timer +5s, +25% boss damage'},
  {id:'ore',   tier:2, name:'Ore Sense',      icon:'💎', max:5,  desc:'+30% ore'},
  {id:'geode', tier:2, name:'Geode Luck',     icon:'🪨', max:5,  desc:'Geodes more often, +60% value'},
  {id:'pierce',tier:3, name:'Armor Breaker',  icon:'🛡️', max:5,  desc:'+5% armor pierce'},
  {id:'night', tier:3, name:'Night Shift',    icon:'🌙', max:5,  desc:'Offline +10% efficiency, +2h cap'},
  {id:'echo',  tier:3, name:'Echo Amplifier', icon:'🔊', max:5,  desc:'+12% Echoes from Resurface'},
];
const SKILL_TIER_REQ = [0, 5, 12, 22];

const RELICS = [
  {id:'lantern', set:0, name:'Miner\'s Lantern', icon:'🏮', desc:'+12% tap dmg/lvl'},
  {id:'bell',    set:0, name:'Canary Bell',      icon:'🔔', desc:'+1.5% crit chance/lvl'},
  {id:'gloves',  set:0, name:'Worn Gloves',      icon:'🧤', desc:'+6 combo cap/lvl'},
  {id:'hive',    set:1, name:'Hive Shard',       icon:'🍯', desc:'+15% helper dmg/lvl'},
  {id:'wing',    set:1, name:'Queen\'s Wing',    icon:'🪽', desc:'+10% helper dmg/lvl, offline +3%/lvl'},
  {id:'chitin',  set:1, name:'Chitin Plate',     icon:'🐚', desc:'+2% pierce/lvl'},
  {id:'pebble',  set:2, name:'Lucky Pebble',     icon:'🍀', desc:'+12% grit/lvl'},
  {id:'ledger',  set:2, name:'Old Ledger',       icon:'📒', desc:'+10% ore/lvl'},
  {id:'tooth',   set:2, name:'Gilded Tooth',     icon:'🦷', desc:'+20% geode value/lvl'},
  {id:'stone',   set:3, name:'Echo Stone',       icon:'🔮', desc:'+5% Echoes/lvl'},
  {id:'lens',    set:3, name:'Void Lens',        icon:'🔭', desc:'Weak spot +0.5x/lvl'},
  {id:'heart',   set:3, name:'Heart of Depth',   icon:'❤️‍🔥', desc:'+15% boss dmg/lvl'},
];
const RELIC_SETS = [
  {name:'Miner\'s Kit', bonus:'Tap damage x2'},
  {name:'Deep Swarm',   bonus:'Helper damage x2.5'},
  {name:'Fortune',      bonus:'Grit x2'},
  {name:'Abyssal',      bonus:'Echoes x1.3'},
];
const RELIC_MAX = 10;

const ECHO_SHOP = [
  {id:'reson', name:'Resonance',   icon:'🎶', max:20, cost:L=>Math.ceil(10*Math.pow(1.7,L)), desc:'Each Echo gives +1% more power'},
  {id:'start', name:'Head Start',  icon:'🚀', max:8,  cost:L=>Math.ceil(25*Math.pow(2.2,L)), desc:'Start runs 5 depths deeper'},
  {id:'seed',  name:'Seed Funds',  icon:'💵', max:15, cost:L=>Math.ceil(8*Math.pow(1.9,L)),  desc:'Start runs with grit'},
  {id:'crew',  name:'Veteran Crew',icon:'👷', max:10, cost:L=>Math.ceil(15*Math.pow(2,L)),   desc:'Start runs with 10 Mites & Beetles per lvl'},
  {id:'autob', name:'Auto-Fuse',   icon:'🤖', max:1,  cost:L=>60,  desc:'Bomb fires itself when ready (toggle)'},
  {id:'oreb',  name:'Deep Pockets',icon:'🎒', max:10, cost:L=>Math.ceil(20*Math.pow(1.8,L)), desc:'+25% ore'},
];

const CHALLENGES = [
  {id:'butter', name:'Butterfingers', icon:'🧈', desc:'Tap damage ÷10',          reward:'+25% tap dmg'},
  {id:'lone',   name:'Lone Miner',    icon:'🚫', desc:'Helpers deal no damage',  reward:'+20% grit'},
  {id:'crust',  name:'Iron Crust',    icon:'🧱', desc:'Armor x6',                reward:'+3% pierce'},
  {id:'hour',   name:'Hourglass',     icon:'⏳', desc:'Boss timer is 12s',       reward:'+3s boss timer'},
  {id:'idle',   name:'Idle Hands',    icon:'🙌', desc:'Tapping deals no damage', reward:'+30% helper dmg'},
  {id:'dry',    name:'Dry Vein',      icon:'🏜️', desc:'Grit ÷6',                 reward:'+20% ore'},
];
const chalGoal = n => 25 + n*15;

const ABIL = {
  bomb:  {name:'Bomb',   icon:'💣', cd:18,  dur:0,  unlockD:4},
  frenzy:{name:'Frenzy', icon:'⚡', cd:55,  dur:10, unlockD:15},
  magnet:{name:'Magnet', icon:'🧲', cd:80,  dur:20, unlockD:25},
  quake: {name:'Quake',  icon:'🌋', cd:110, dur:0,  unlockD:50},
};

const UNLOCKS = [
  {id:'pick',   d:1,  msg:null},
  {id:'mites',  d:2,  msg:'Helpers unlocked — they mine while you rest!'},
  {id:'bomb',   d:4,  msg:'BOMB unlocked! Ignores armor.'},
  {id:'geode',  d:3,  msg:null},
  {id:'forge',  d:6,  msg:'The FORGE is open — smelt ore into pick heads.'},
  {id:'skills', d:8,  msg:'SKILL TREE unlocked — 1 point every 5 depths.'},
  {id:'frenzy', d:15, msg:'FRENZY unlocked! Auto-tap storm.'},
  {id:'magnet', d:25, msg:'MAGNET unlocked! Triple loot.'},
  {id:'ascend', d:30, msg:'RESURFACE is near — reach depth 40.'},
  {id:'quake',  d:50, msg:'QUAKE unlocked! Shatter a block outright.'},
];
const RESURFACE_D = 40, COLLAPSE_D = 150;

// ---------- state ----------
function newRun(s){
  const es = s.eshop || {};
  s.grit = es.seed ? 100 * Math.pow(6, es.seed) : 0;
  s.ores = new Array(NORE).fill(0);
  s.depth = 1 + 5 * (es.start||0);
  s.block = 0; s.maxDepth = s.depth; s.farming = false;
  // Head Start: hand over the ore you would have dug in the skipped strata
  for (let i = 0; i < Math.min(NORE, stratumOf(s.depth)); i++) s.ores[i] += 70;
  s.upg = {pick:0, crit:0, prosp:0, rhythm:0, bomb:0};
  s.helpers = HELPERS.map((h,i) => i < 2 ? 10*(es.crew||0) : 0);
  s.craft = {tier:0, core:0, casing:0};
  s.cd = {bomb:0, frenzy:0, magnet:0, quake:0}; s.act = {frenzy:0, magnet:0};
  s.hp = -1; s.bossT = 0; s.combo = 0; s.comboT = 0;
  return s;
}
function fresh(){
  const s = {v:SAVE_VERSION, created:Date.now(), t:Date.now(),
    bestDepth:1, unl:{pick:1}, skills:{}, relics:{}, echoes:0, echoesRun:0, echoesTotal:0, eshop:{},
    sing:0, singTotal:0, collapses:0, resurfaces:0, chal:{active:null, done:{}},
    stats:{taps:0, blocks:0, bosses:0, crits:0, geodes:0, play:0, bombs:0},
    opt:{sound:1, shake:1, autob:1, buy:1}, bossFirst:{}};
  return newRun(s);
}
const MIGRATIONS = {
  // v1 -> v2: added relic first-kill table, Core Titan helper, buy option
  1: s => { s.bossFirst = s.bossFirst || {}; while (s.helpers.length < HELPERS.length) s.helpers.push(0); s.opt = Object.assign({sound:1,shake:1,autob:1,buy:1}, s.opt||{}); return s; },
};
function migrate(s){
  if (!s || typeof s !== 'object') return fresh();
  let v = s.v || 1;
  while (v < SAVE_VERSION) { if (MIGRATIONS[v]) s = MIGRATIONS[v](s); v++; }
  s.v = SAVE_VERSION;
  // fill any missing fields defensively
  const f = fresh();
  for (const k in f) if (s[k] === undefined) s[k] = f[k];
  for (const k in f.upg) if (s.upg[k] === undefined) s.upg[k] = 0;
  for (const k in f.cd) if (s.cd[k] === undefined) s.cd[k] = 0;
  for (const k in f.craft) if (s.craft[k] === undefined) s.craft[k] = 0;
  while (s.ores.length < NORE) s.ores.push(0);
  return s;
}

// ---------- game ----------
function Game(save){
  const G = this;
  G.s = save ? migrate(save) : fresh();
  G.on = () => {};
  const emit = (e, d) => G.on(e, d);
  const S = () => G.s;

  const sk = id => S().skills[id] || 0;
  const rl = id => S().relics[id] || 0;
  const es = id => S().eshop[id] || 0;
  const cd = id => (S().chal.done[id] || 0);
  const inChal = id => S().chal.active === id;
  const setOwned = i => RELICS.filter(r => r.set === i).every(r => rl(r.id) > 0);
  G.setOwned = setOwned;

  G.skillPoints = () => Math.floor(S().bestDepth / 5) + S().collapses * 5;
  G.skillSpent = () => Object.values(S().skills).reduce((a,b)=>a+b,0);

  G.echoMult = () => 1 + S().echoes * (T.echoPer + 0.01 * es('reson'));
  G.singMult = () => Math.pow(1 + S().sing, 1.5);
  G.globalMult = () => G.echoMult() * G.singMult();

  G.tapBase = () => { const L = S().upg.pick; return (2 + 2*L) * Math.pow(2, Math.floor(L/25)); };
  G.tapMult = () => {
    let m = Math.pow(T.tierM, S().craft.tier) * G.globalMult();
    m *= 1 + 0.2*sk('swing'); m *= 1 + 0.12*rl('lantern'); if (setOwned(0)) m *= 2;
    m *= 1 + 0.25*cd('butter'); if (inChal('butter')) m /= 10;
    return m;
  };
  G.tapDmg = () => G.tapBase() * G.tapMult();
  G.comboCap = () => 50 + 5*S().upg.rhythm + 15*sk('chain') + 6*rl('gloves');
  G.comboMult = () => 1 + Math.min(S().combo, G.comboCap()) * 0.02;
  G.critChance = () => Math.min(0.75, 0.05 + 0.01*S().upg.crit + 0.015*rl('bell'));
  G.critMult = () => 3;
  G.weakMult = () => 4 + 2*sk('weak') + 0.5*rl('lens');
  G.pierce = () => Math.min(0.8, 0.02*S().craft.tier + 0.05*sk('pierce') + 0.02*rl('chitin') + 0.03*cd('crust'));
  G.bossMult = () => (1 + 0.25*sk('hunter')) * (1 + 0.15*rl('heart'));
  G.helperMult = () => {
    let m = Math.pow(T.coreM, S().craft.core) * G.globalMult();
    m *= 1 + 0.3*sk('swarm'); m *= 1 + 0.15*rl('hive') + 0.1*rl('wing'); if (setOwned(1)) m *= 2.5;
    m *= 1 + 0.3*cd('idle'); if (inChal('lone')) m = 0;
    return m;
  };
  G.helperDps1 = (i, L) => { L = L==null ? S().helpers[i] : L; return HELPERS[i].dps * L * Math.pow(2, Math.floor(L/25)); };
  G.helperDps = () => { let t = 0; S().helpers.forEach((L,i) => t += G.helperDps1(i, L)); return t * G.helperMult(); };
  G.gritMult = () => {
    let m = Math.pow(1.1, S().upg.prosp) * G.globalMult();
    m *= 1 + 0.2*sk('greed'); m *= 1 + 0.12*rl('pebble'); if (setOwned(2)) m *= 2;
    m *= 1 + 0.2*cd('lone'); if (inChal('dry')) m /= 6;
    if (S().act.magnet > 0) m *= 3;
    return m;
  };
  G.oreMult = () => (1 + 0.3*sk('ore')) * (1 + 0.1*rl('ledger')) * (1 + 0.25*es('oreb')) * (1 + 0.2*cd('dry')) * (S().act.magnet > 0 ? 3 : 1);
  G.abilCd = id => ABIL[id].cd * Math.pow(0.92, sk('fuse'));
  G.bombDmg = () => G.tapDmg() * 30 * (1 + 0.5*S().upg.bomb) * Math.pow(T.casingM, S().craft.casing) / (inChal('butter') ? 1 : 1);
  G.bossTime = () => (inChal('hour') ? 12 : 30) + 5*sk('hunter') + 3*cd('hour');
  G.offlineEff = () => Math.min(1, 0.5 + 0.1*sk('night') + 0.03*rl('wing'));
  G.offlineCap = () => (8 + 2*sk('night')) * 3600;
  G.geodeMult = () => (1 + 0.6*sk('geode')) * (1 + 0.2*rl('tooth'));

  G.blockHp = (d, boss) => T.hpB * Math.pow(d, T.hpP) * Math.pow(T.hpG, d-1) * (boss ? 7 : 1);
  G.blockArmor = (d, boss) => (d < 10 ? 0 : T.armB * Math.pow(T.armG, d-10) * (boss ? 3 : 1)) * (inChal('crust') ? 6 : 1);
  G.blockGrit = (d, boss) => Math.pow(T.gritG, d-1) * (boss ? 12 : 1);
  G.curBoss = () => isBoss(S().depth) && !S().farming;
  G.curMaxHp = () => G.blockHp(S().depth, G.curBoss());
  G.curArmor = () => G.blockArmor(S().depth, G.curBoss());
  G.effective = (dmg, armor, pierce) => { const a = armor * (1 - (pierce==null?G.pierce():pierce)); return a <= 0 ? dmg : dmg * dmg / (dmg + a); };

  G.ensureBlock = () => { const s = S(); if (s.hp < 0 || !isFinite(s.hp)) { s.hp = G.curMaxHp(); if (G.curBoss()) s.bossT = G.bossTime(); } };
  G.ensureBlock();

  function checkUnlocks(){
    const s = S();
    for (const u of UNLOCKS) if (!s.unl[u.id] && s.bestDepth >= u.d) { s.unl[u.id] = 1; if (u.msg) emit('unlock', u); }
    if (!s.unl.chal && s.resurfaces > 0) { s.unl.chal = 1; emit('unlock', {id:'chal', msg:'CHALLENGES & Echo Shop unlocked!'}); }
    if (!s.unl.collapse && s.bestDepth >= COLLAPSE_D) { s.unl.collapse = 1; emit('unlock', {id:'collapse', msg:'CORE COLLAPSE available — a far bigger reset.'}); }
  }
  G.checkUnlocks = checkUnlocks;

  function reward(boss){
    const s = S(), d = s.depth;
    const g = G.blockGrit(d, boss) * G.gritMult();
    s.grit += g;
    const oi = oreIdx(d);
    let o = (boss ? 10 : 1) * G.oreMult();
    o = Math.floor(o) + (Math.random() < o % 1 ? 1 : 0);
    s.ores[oi] += o;
    // trickle of previous ore so older recipes stay fed
    if (oi > 0 && Math.random() < 0.35) s.ores[oi-1] += Math.max(1, Math.floor(o/2));
    return {g, o, oi};
  }

  function breakBlock(src){
    const s = S(); const boss = G.curBoss();
    const r = reward(boss);
    s.stats.blocks++;
    emit('break', {boss, grit:r.g, ore:r.o, oi:r.oi, src});
    if (boss) {
      s.stats.bosses++;
      const first = !s.bossFirst[s.depth];
      s.bossFirst[s.depth] = 1;
      if (first || Math.random() < 0.2) dropRelic(first);
      s.depth++; s.block = 0;
    } else {
      s.block++;
      if (s.block >= BPD) { s.block = 0; if (!s.farming) s.depth++; }
      if (s.farming) { s.farmN = (s.farmN||0) + 1; if (s.farmN >= 16) { s.farmN = 0; s.farming = false; s.depth++; s.block = 0; emit('autoretry'); } }
    }
    if (s.depth > s.maxDepth) s.maxDepth = s.depth;
    if (s.depth > s.bestDepth) { const old = s.bestDepth; s.bestDepth = s.depth; if (Math.floor(s.depth/5) > Math.floor(old/5)) emit('skillpt'); }
    // challenge completion
    if (s.chal.active) { const n = cd(s.chal.active); if (s.maxDepth >= chalGoal(n)) { s.chal.done[s.chal.active] = Math.min(10, n+1); emit('chaldone', {id:s.chal.active, n:n+1}); s.chal.active = null; } }
    s.hp = -1; G.ensureBlock();
    if (G.curBoss()) emit('boss', {depth:s.depth});
    checkUnlocks();
  }

  function dropRelic(first){
    const s = S();
    const pool = RELICS.filter(r => rl(r.id) < RELIC_MAX);
    if (!pool.length) return;
    // first kills prefer relics you don't own
    const unowned = pool.filter(r => !rl(r.id));
    const r = (first && unowned.length ? unowned : pool)[Math.floor(Math.random() * (first && unowned.length ? unowned.length : pool.length))];
    s.relics[r.id] = rl(r.id) + 1;
    if (!s.unl.relics) s.unl.relics = 1;
    emit('relic', {r, lvl:s.relics[r.id], set: setOwned(r.set) ? r.set : -1});
  }

  function damage(amount, src){
    const s = S(); G.ensureBlock();
    s.hp -= amount;
    if (s.hp <= 0) { breakBlock(src); return true; }
    return false;
  }
  G.damage = damage;

  // tap: wx,wy in block-local units (-1..1); weak = tapped the weak spot
  G.tap = (weak) => {
    const s = S(); s.stats.taps++;
    s.combo = Math.min(G.comboCap(), s.combo + 1); s.comboT = 1.1 + 0.25*sk('chain');
    if (inChal('idle')) { emit('hit', {dmg:0, crit:false, weak:false}); return 0; }
    let dmg = G.tapDmg() * G.comboMult();
    if (s.act.frenzy > 0) dmg *= 2;
    const crit = weak || Math.random() < G.critChance();
    if (crit) { dmg *= G.critMult(); s.stats.crits++; }
    if (weak) dmg *= G.weakMult();
    if (G.curBoss()) dmg *= G.bossMult();
    const eff = weak ? dmg : G.effective(dmg, G.curArmor());
    emit('hit', {dmg:eff, crit, weak});
    damage(eff, 'tap');
    return eff;
  };

  G.abilReady = id => S().unl[id] && S().cd[id] <= 0;
  G.useAbil = id => {
    const s = S(); if (!G.abilReady(id)) return false;
    s.cd[id] = G.abilCd(id);
    if (id === 'bomb') { s.stats.bombs++; const dmg = G.bombDmg() * (G.curBoss() ? G.bossMult() : 1); emit('bomb', {dmg}); damage(dmg, 'bomb'); }
    if (id === 'quake') {
      emit('quake', {});
      if (G.curBoss()) damage(G.curMaxHp()*0.2 + G.bombDmg()*2, 'quake');
      else for (let i = 0; i < 3 && !G.curBoss(); i++) damage(s.hp + 1, 'quake');
    }
    if (id === 'frenzy') { s.act.frenzy = ABIL.frenzy.dur; emit('frenzy', {}); }
    if (id === 'magnet') { s.act.magnet = ABIL.magnet.dur; emit('magnet', {}); }
    return true;
  };

  G.fightBoss = () => { const s = S(); if (!s.farming) return; s.farming = false; if (!isBoss(s.depth)) s.depth++; s.block = 0; s.hp = -1; G.ensureBlock(); emit('boss', {depth:s.depth}); };

  let frenzyAcc = 0;
  G.tick = (dt) => {
    const s = S(); G.ensureBlock();
    s.stats.play += dt;
    for (const k in s.cd) if (s.cd[k] > 0) s.cd[k] = Math.max(0, s.cd[k] - dt);
    for (const k in s.act) if (s.act[k] > 0) s.act[k] = Math.max(0, s.act[k] - dt);
    if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }
    else if (s.combo > 0) s.combo = 0;
    if (s.act.frenzy > 0) { frenzyAcc += dt * 12; while (frenzyAcc >= 1) { frenzyAcc--; G.tap(false); emit('autotap'); } }
    // helpers
    const dps = G.helperDps();
    if (dps > 0) {
      let a = dps * dt; if (G.curBoss()) a *= G.bossMult();
      const pend = G.effective(a, G.curArmor() * dt); // armor scales per second for continuous dps
      damage(pend, 'helper');
    }
    if (G.curBoss()) { s.bossT -= dt; if (s.bossT <= 0) { s.farming = true; s.depth = Math.max(1, s.depth - 1); s.block = 0; s.hp = -1; G.ensureBlock(); emit('bossfail', {}); } }
    if (es('autob') && s.opt.autob && G.abilReady('bomb')) G.useAbil('bomb');
  };

  // ---------- shop ----------
  G.upgCost = (id, L) => UPG[id].base * Math.pow(UPG[id].g || T.pickG, L==null ? S().upg[id] : L);
  G.helperCost = (i, L) => HELPERS[i].cost * Math.pow(T.hG, L==null ? S().helpers[i] : L);
  function bulk(costFn, L0, max, mode){
    const money = S().grit;
    if (mode === 'max') {
      let n = 0, cost = 0;
      while (n < 10000 && L0 + n < max) { const c = costFn(L0 + n); if (cost + c > money) break; cost += c; n++; }
      if (n === 0) return {n: 1, cost: costFn(L0), ok: false};
      return {n, cost, ok: true};
    }
    let n = 0, cost = 0;
    while (n < mode && L0 + n < max) { cost += costFn(L0 + n); n++; }
    return {n, cost, ok: n > 0 && cost <= money};
  }
  G.upgBulk = (id, mode) => bulk(L => G.upgCost(id, L), S().upg[id], UPG[id].max, mode);
  G.helperBulk = (i, mode) => bulk(L => G.helperCost(i, L), S().helpers[i], 1e9, mode);
  G.buyUpg = (id, mode) => { const b = G.upgBulk(id, mode); if (!b.ok || S().upg[id] >= UPG[id].max) return false; S().grit -= b.cost; S().upg[id] += b.n; emit('buy', {id}); return true; };
  G.buyHelper = (i, mode) => { const b = G.helperBulk(i, mode); if (!b.ok) return false; S().grit -= b.cost; const was = S().helpers[i]; S().helpers[i] += b.n; emit('buy', {id:HELPERS[i].id, first: was === 0}); return true; };
  G.helperVisible = i => S().bestDepth >= HELPERS[i].d || S().helpers[i] > 0 || (i > 0 && S().helpers[i-1] > 0 && S().grit >= HELPERS[i].cost*0.3);
  G.craftCost = (id) => craftCost(id, S().craft[id]);
  G.canCraft = id => { const c = G.craftCost(id); return S().ores[c.ore] >= c.amt; };
  G.craft = id => { if (!G.canCraft(id)) return false; const c = G.craftCost(id); S().ores[c.ore] -= c.amt; S().craft[id]++; emit('craft', {id, lvl:S().craft[id]}); return true; };
  G.skillAvail = sd => G.skillSpent() >= SKILL_TIER_REQ[sd.tier];
  G.buySkill = id => { const sd = SKILLS.find(x => x.id === id); if (!sd || sk(id) >= sd.max || G.skillSpent() >= G.skillPoints() || !G.skillAvail(sd)) return false; S().skills[id] = sk(id) + 1; emit('skill', {id}); return true; };
  G.respec = () => { S().skills = {}; emit('respec'); };
  G.buyEcho = id => { const e = ECHO_SHOP.find(x => x.id === id); const L = es(id); if (L >= e.max) return false; const c = e.cost(L); if (S().echoes < c) return false; S().echoes -= c; S().eshop[id] = L + 1; emit('buy', {id}); return true; };

  // ---------- prestige ----------
  G.echoGain = (d) => { d = d || S().maxDepth; if (d < RESURFACE_D) return 0; let g = 2 * Math.pow(d/10, 2.6); g *= 1 + 0.12*sk('echo'); g *= 1 + 0.05*rl('stone'); if (setOwned(3)) g *= 1.3; if (S().chal.active) g = 0; return Math.floor(g); };
  G.canResurface = () => G.echoGain() > 0;
  G.resurface = () => {
    const s = S(); const g = G.echoGain(); if (g <= 0) return false;
    s.echoes += g; s.echoesRun += g; s.echoesTotal += g; s.resurfaces++;
    newRun(s); G.ensureBlock(); checkUnlocks(); emit('resurface', {g}); return true;
  };
  G.singGain = () => { const s = S(); if (s.maxDepth < COLLAPSE_D && s.bestDepth < COLLAPSE_D) return 0; if (s.maxDepth < COLLAPSE_D) return 0; return Math.floor(Math.pow(1.15, (s.maxDepth - COLLAPSE_D) / 2)); };
  G.collapse = () => {
    const s = S(); const g = G.singGain(); if (g <= 0) return false;
    s.sing += g; s.singTotal += g; s.collapses++;
    s.echoes = 0; s.echoesRun = 0; s.eshop = {};
    newRun(s); G.ensureBlock(); checkUnlocks(); emit('collapse', {g}); return true;
  };
  G.startChal = id => { const s = S(); if (s.chal.active || cd(id) >= 10) return false; s.chal.active = id; newRun(s); G.ensureBlock(); emit('chalstart', {id}); return true; };
  G.abandonChal = () => { const s = S(); if (!s.chal.active) return; s.chal.active = null; emit('chalquit'); };

  // ---------- geodes ----------
  G.geodeValue = () => G.blockGrit(S().depth, false) * G.gritMult() * 18 * G.geodeMult() + G.helperDps() * 0;
  G.collectGeode = () => { const s = S(); const v = G.geodeValue(); s.grit += v; const oi = oreIdx(s.depth); const o = Math.ceil(3 * G.oreMult()); s.ores[oi] += o; s.stats.geodes++; emit('geode', {v, o, oi}); return v; };
  G.geodeInterval = () => (35 + Math.random()*35) * Math.pow(0.85, sk('geode'));

  // ---------- offline ----------
  G.simulate = (seconds, eff) => {
    // helpers-only fast-forward; bosses are attempted, failure = farm previous depth
    const s = S(); eff = eff == null ? 1 : eff;
    const g0 = s.grit, d0 = s.depth, o0 = s.ores.slice();
    let t = seconds, it = 0;
    const quiet = G.on; G.on = () => {};
    s.act = {frenzy:0, magnet:0}; s.combo = 0;
    while (t > 0 && it < 200000) {
      it++; G.ensureBlock();
      const boss = G.curBoss();
      let dps = G.helperDps() * eff * (boss ? G.bossMult() : 1);
      dps = G.effective(dps, G.curArmor());
      if (dps <= 0) break;
      const need = s.hp / dps;
      if (boss && need > s.bossT) { // would fail
        const spend = Math.min(t, s.bossT); t -= spend; s.farming = true; s.depth = Math.max(1, s.depth-1); s.block = 0; s.hp = -1; continue;
      }
      if (need > t) { s.hp -= dps * t; if (boss) s.bossT -= t; t = 0; break; }
      t -= need; s.hp = 0; damage(1e-9, 'sim');
      if (s.farming && it > 400) { // farming steady-state: extrapolate
        const bt = G.blockHp(s.depth,false) / dps;
        const n = Math.floor(t / bt); const r = {g: G.blockGrit(s.depth,false)*G.gritMult(), o: G.oreMult()};
        s.grit += r.g * n; s.ores[oreIdx(s.depth)] += Math.floor(r.o * n); s.stats.blocks += n; t -= n * bt; break;
      }
    }
    for (const k in s.cd) s.cd[k] = Math.max(0, s.cd[k] - seconds);
    G.on = quiet;
    return {grit: s.grit - g0, depths: s.depth - d0, ores: s.ores.map((v,i) => v - o0[i])};
  };
  G.applyOffline = (now) => {
    const s = S(); now = now || Date.now();
    const away = Math.min(G.offlineCap(), Math.max(0, (now - (s.t || now)) / 1000));
    s.t = now;
    if (away < 60 || G.helperDps() <= 0) return null;
    const r = G.simulate(away, G.offlineEff());
    r.secs = away; return r;
  };

  G.serialize = () => { S().t = Date.now(); return JSON.stringify(S()); };
  G.exportStr = () => { const j = G.serialize(); return 'SS1.' + b64e(j); };
}
function b64e(str){ if (typeof btoa !== 'undefined') return btoa(unescape(encodeURIComponent(str))); return Buffer.from(str,'utf8').toString('base64'); }
function b64d(str){ if (typeof atob !== 'undefined') return decodeURIComponent(escape(atob(str))); return Buffer.from(str,'base64').toString('utf8'); }
function parseExport(str){ str = (str||'').trim(); if (str.startsWith('SS1.')) str = str.slice(4); const o = JSON.parse(b64d(str)); if (!o || typeof o !== 'object' || !('bestDepth' in o)) throw new Error('bad save'); return migrate(o); }

const API = {T, Game, fmt, fmtTime, STRATA, NORE, stratum, stratumOf, oreIdx, isBoss, UPG, HELPERS, PICKS, CRAFT, SKILLS, SKILL_TIER_REQ, RELICS, RELIC_SETS, RELIC_MAX, ECHO_SHOP, CHALLENGES, chalGoal, ABIL, UNLOCKS, RESURFACE_D, COLLAPSE_D, SAVE_VERSION, BPD, migrate, parseExport, fresh};
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.SS = API;
})(typeof window !== 'undefined' ? window : globalThis);
