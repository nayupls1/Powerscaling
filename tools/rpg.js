#!/usr/bin/env node
/* Riftlands Saga headless test. Usage: node tools/rpg.js [class|all] [minutes] [--smoke] [--branch=0] [--quiet]
   1. smoke: opens every panel and every townsfolk's window, gathers, fishes, crafts, enhances, travels, dies,
      and runs a dungeon and a trial, failing on any page error.
   2. adventure (unless --smoke): an autopilot plays a fresh hero for [minutes] of game time (default 60): it takes and
      hands in quests, fights, gathers, fishes, crafts, buys potions, wears its best gear and runs dungeons, and prints a
      timeline of level, quests, deaths and gear. It is how the levelling pace and the difficulty were tuned.
   The test clears the RPG save in its own browser profile; your real save is never touched. */
const path = require('path');
const { chromium } = require('playwright');

/* ---------------------------------------------------------------- the autopilot, run inside the page */
function installPilot() {
  const R = PS.RPGData, W = PS.RPGWorld, I = PS.RPGItems, RPG = PS.RPG, U = PS.U;
  const P = {
    st: null,
    reset(cfg) { P.st = { cfg: cfg || {}, goal: null, why: '', thinkT: 0, stuckT: 0, best: 1e18, hops: 0, path: null, pathT: 0, wanderT: 0, wander: null, deaths: 0, skip: {}, dunRuns: 0, log: [] }; },
    note(s) { P.st.log.push(Math.round(PS.G.rpg.char.playTime) + 's ' + s); },
    /* one frame: decide, then write the controls */
    frame(G) {
      const S = G.rpg, p = G.player, c = G.ctrl, st = P.st;
      c.mx = 0; c.my = 0; c.dash = false; c.ability = false; c.ward = false;
      if (S.deadT > 0) return;
      if (S.fish) { const f = S.fish; if (f.phase === 'bite' && Math.abs(f.needle - f.zone) < f.width * 0.35) RPG.strike(); return; }
      if (S.channel || S.hearth) return;
      st.thinkT -= G.rdt || 1 / 60;
      if (st.thinkT <= 0) { st.thinkT = 0.5; P.think(G); }
      if (p.hp < p.stats.maxHp * 0.42 && S.potCd <= 0 && RPG.bestCons('potion')) RPG.usePotion();
      // in a dungeon only what is close counts: a pack two rooms away behind a wall is not a fight yet
      const fr = S.dun ? 420 : 700;
      const fighting = !S.calm && G.enemies.some((e) => !e.dead && e.aggro && U.dist2(e.x, e.y, p.x, p.y) < fr * fr);
      PS.Bot.drive(G);
      if (fighting) return;
      // nothing on us: head for the goal (in a dungeon, along a path through the rooms)
      const g = st.goal;
      if (!g) return;
      // a drop close by: walk over it first (giving up on one that cannot be reached)
      const near = G.pickups.find((k) => !k.pilotSkip && (k.kind === 'loot' || k.kind === 'gold' || k.kind === 'mat' || k.kind === 'qitem' || k.kind === 'cons') && U.dist2(k.x, k.y, p.x, p.y) < 220 * 220);
      if (near) {
        if (st.pick !== near) { st.pick = near; st.pickT = 0; }
        if ((st.pickT += G.rdt || 1 / 60) > 5) near.pilotSkip = true;
        let px = near.x, py = near.y;
        if (S.dun) { const n = P.dunStep(G, near); if (n) { px = n.x; py = n.y; } }
        const kd = Math.hypot(px - p.x, py - p.y) || 1;
        c.mx = (px - p.x) / kd; c.my = (py - p.y) / kd; st.stuckT = 0;
        return;
      }
      let tx = g.x, ty = g.y;
      if (S.dun) { const n = P.dunStep(G, g); if (n) { tx = n.x; ty = n.y; } }
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      if (d < 30) { c.mx = 0; c.my = 0; st.stuckT = 0; return; }
      c.mx = dx / d; c.my = dy / d;
      // stuck behind a tree, a lake or a wall: hop past it, and count the hops
      const gd = Math.hypot(g.x - p.x, g.y - p.y);
      if (gd < st.best - 40) { st.best = gd; st.stuckT = 0; }
      else if ((st.stuckT += G.rdt || 1 / 60) > 4) {
        st.stuckT = 0; st.hops++;
        st.goalHops = (st.goalHops || 0) + 1;
        if (st.goalHops === 6) P.note(`stuck at ${Math.round(p.x)},${Math.round(p.y)} (${S.dun ? 'dungeon' : W.zoneAt(p.x, p.y)}) on the way to ${Math.round(g.x)},${Math.round(g.y)}: ${st.why}${S.dun ? ` [sealed ${S.dun.sealed}, boss ${S.dunInfo.bossE ? (S.dunInfo.bossE.dead ? 'dead' : 'alive') : 'none'}, path ${st.path && st.path.length}, cell ${Math.floor(p.x / W.T)},${Math.floor(p.y / W.T)}=${W.dunCell(S.dun, Math.floor(p.x / W.T), Math.floor(p.y / W.T))}, G.boss ${!!G.boss}, done ${S.dunInfo.done}]` : ''}`);
        if (st.goalHops >= 12 && st.task) { st.skip[st.task] = S.char.playTime + 240; st.goalHops = 0; }
        const k = Math.min(1, 260 / (gd || 1));
        const q = S.dun ? (st.path && st.path.length > 3 ? { x: (st.path[3] % S.dun.w + 0.5) * W.T, y: (((st.path[3] / S.dun.w) | 0) + 0.5) * W.T } : { x: p.x, y: p.y }) : W.freeNear(p.x + (g.x - p.x) * k, p.y + (g.y - p.y) * k, p.r);
        p.x = q.x; p.y = q.y; st.best = 1e18;
      }
      if (S.mounted === false && S.char.mount && S.calm && d > 900 && !S.dun) RPG.toggleMount();
    },
    setGoal(x, y, why, o) {
      const st = P.st;
      if (!st.goal || Math.abs(st.goal.x - x) > 40 || Math.abs(st.goal.y - y) > 40) { st.best = 1e18; st.stuckT = 0; if (!st.goal || Math.hypot(st.goal.x - x, st.goal.y - y) > 600) st.goalHops = 0; }
      st.goal = Object.assign({ x, y }, o || {}); st.why = why;
    },
    think(G) {
      const S = G.rpg, p = G.player, ch = S.char, st = P.st, cfg = st.cfg;
      // quests: hand in, then take everything on offer
      for (const id of Object.keys(ch.quests.active)) {
        if (!RPG.questComplete(id)) continue;
        const q = R.QUEST_BY_ID[id];
        let pick;
        if (q.choice) { const items = RPG.questChoices(q); let bs = -1e9; items.forEach((it, i) => { const s = I.score(it, p.cls.id); if (s > bs) { bs = s; pick = i; } }); }
        RPG.turnIn(id, pick);
        P.note('quest done: ' + q.name + ' (L' + p.level + ')');
      }
      for (const q of R.QUESTS) if (RPG.questState(q.id) === 'available') RPG.acceptQuest(q.id);
      if (ch.spec < 0 && p.level >= 5) RPG.chooseSpec(cfg.branch || 0);
      RPG.botGear();
      // the bag: keep it clear
      if (ch.bag.length >= ch.bagMax - 3) {
        RPG.sellJunk();
        for (const it of ch.bag.slice()) if (!it.set && it.r < 4) RPG.salvage(it);
      }
      // potions and crafting
      let pots = 0; for (const id in ch.cons) if (R.CONS[id].kind === 'potion') pots += ch.cons[id];
      const tier = Math.min(6, 1 + Math.floor(p.level / 7));
      if (pots < 8 && p.gold > R.VENDOR_PRICE(R.CONS['pot' + tier]) * 3) RPG.buy('pot' + tier, 2);
      for (const rc of R.RECIPES) if ((rc.kind === 'cons' || rc.kind === 'mat') && RPG.canCraft(rc)) RPG.craft(rc.id);
      for (const rc of R.RECIPES) if (rc.kind === 'gear' && rc.il >= p.level - 4 && RPG.canCraft(rc) && ch.bag.length < ch.bagMax - 1) RPG.craft(rc.id);
      const wpn = ch.eq.weapon;
      if (wpn && (wpn.en || 0) < 6 && p.gold > RPG.enhCost(wpn).gold * 4) RPG.enhance(wpn);
      if (S.dun) return P.dunThink(G);
      if (S.trial) return;
      P.pickTask(G);
    },
    pickTask(G) {
      const S = G.rpg, p = G.player, ch = S.char, st = P.st;
      const order = Object.keys(ch.quests.active).map((id) => R.QUEST_BY_ID[id]).sort((a, b) => a.lvl - b.lvl);
      for (const q of order) {
        if (q.lvl > p.level + 1 || (st.skip[q.id] || 0) > ch.playTime) continue;
        st.task = q.id;
        const a = ch.quests.active[q.id];
        for (let i = 0; i < q.obj.length; i++) {
          const o = q.obj[i], need = o.n && o.t !== 'level' && o.t !== 'key' ? o.n : 1;
          if (a.p[i] >= need) continue;
          if (P.doObjective(G, q, i, o)) return;
        }
      }
      st.task = null;
      P.grind(G, 'grinding');
    },
    doObjective(G, q, i, o) {
      const S = G.rpg, p = G.player, ch = S.char;
      const near = (t, r) => U.dist2(p.x, p.y, t.x, t.y) < r * r;
      switch (o.t) {
        case 'level': P.grind(G, 'levelling for ' + q.name); return true;
        case 'spec': return false;
        case 'talk': { const t = RPG.npcPos(o.npc); if (near(t, 120)) RPG.talkTo(o.npc); else P.go(G, t, 'talk: ' + q.name); return true; }
        case 'craft': {
          const rc = R.RECIPES.find((r) => RPG.canCraft(r));
          if (rc) { RPG.craft(rc.id); return true; }
          return false;
        }
        case 'dungeon': case 'heroic': case 'key': {
          const id = o.t === 'dungeon' ? o.d : 'hollowroot';
          const e = W.entrances.find((x) => x.id === id);
          if (o.t !== 'dungeon' && p.level < R.HEROIC_LVL - 2) return false;
          if (near(e, 140)) { RPG.enterDungeon(id, o.t === 'dungeon' ? 'normal' : o.t === 'heroic' ? 'heroic' : 'key'); P.st.dunRuns++; P.note('dungeon: ' + R.DUNGEONS[id].name + ' ' + (o.t === 'dungeon' ? 'normal' : o.t)); }
          else P.go(G, e, 'dungeon: ' + q.name);
          return true;
        }
        case 'gather': {
          const m = R.MATS[o.mat];
          if (RPG.profLv(m.kind === 'ore' ? 'mining' : 'herbalism') < R.tierSkill(m.tier)) return false;
          let best = null, bd = 1e18;
          for (const n of W.nodes) if (n.kind === m.kind && n.tier === m.tier && (S.nodeAt[n.id] || 0) <= ch.playTime) { const d = U.dist2(p.x, p.y, n.x, n.y); if (d < bd) { bd = d; best = n; } }
          if (!best) return false;
          if (near(best, 60)) RPG.gather(best); else P.go(G, best, 'gather: ' + q.name);
          return true;
        }
        case 'fish': {
          let best = null, bd = 1e18;
          for (const f of W.spots) if (RPG.profLv('fishing') >= R.tierSkill(f.tier)) { const d = U.dist2(p.x, p.y, f.x, f.y); if (d < bd) { bd = d; best = f; } }
          if (!best) return false;
          if (near(best, 80)) RPG.startFish(best); else P.go(G, best, 'fish: ' + q.name);
          return true;
        }
        case 'use': {
          const t = RPG.objTarget(q, i);
          if (!t) return false;
          const ob = W.objects.find((x) => x.x === t.x && x.y === t.y);
          if (near(t, 70)) RPG.useObject(ob); else P.go(G, t, 'use: ' + q.name);
          return true;
        }
        default: {
          const t = RPG.objTarget(q, i);
          if (!t) return false;
          if (near(t, 260)) P.wander(G, t, 380, o.t + ': ' + q.name); else P.go(G, t, o.t + ': ' + q.name);
          return true;
        }
      }
    },
    /** fight foes of about our level, near where we are */
    grind(G, why) {
      const p = G.player;
      let best = null, bd = 1e18;
      for (const id in R.AREAS) {
        const a = R.AREAS[id];
        if (p.level < a.lvl[0] - 1 || p.level > a.lvl[1] + 2) continue;
        const d = U.dist2(p.x, p.y, a.at[0], a.at[1]);
        if (d < bd) { bd = d; best = a; }
      }
      if (!best) return;
      const t = { x: best.at[0], y: best.at[1] };
      if (U.dist2(p.x, p.y, t.x, t.y) < 300 * 300) P.wander(G, t, best.r || 400, why); else P.go(G, t, why);
    },
    wander(G, c, r, why) {
      const st = P.st, p = G.player;
      if (!st.wander || st.wanderT <= 0 || U.dist2(p.x, p.y, st.wander.x, st.wander.y) < 50 * 50) {
        st.wanderT = 6;
        const a = Math.random() * 6.283, d = Math.random() * r;
        st.wander = W.freeNear(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, p.r);
      }
      st.wanderT -= 0.5;
      P.setGoal(st.wander.x, st.wander.y, why);
    },
    /** walk, or take a waypoint when that saves a long trip */
    go(G, t, why) {
      const S = G.rpg, p = G.player, ch = S.char;
      const far = Math.hypot(t.x - p.x, t.y - p.y);
      if (far > 3500 && S.calm) {
        let best = null, bd = far - 1500;
        for (const tw of W.towns) if (ch.wp[tw.id]) { const d = Math.hypot(t.x - tw.x, t.y - tw.y); if (d < bd) { bd = d; best = tw; } }
        if (best && RPG.travel(best.id)) { P.note('travel to ' + best.name); P.st.best = 1e18; }
      }
      P.setGoal(t.x, t.y, why);
    },
    /* dungeons: room by room, then the boss, the treasure, and out */
    dunThink(G) {
      const S = G.rpg, info = S.dunInfo, dun = S.dun, p = G.player;
      if (!info) return;
      if (info.done) {
        if (info.chest && !info.chest.open) { if (U.dist2(p.x, p.y, info.chest.x, info.chest.y) < 90 * 90) RPG.openDungeonChest(info.chest); else return P.setGoal(info.chest.x, info.chest.y, 'treasure', { through: true }); }
        info.lootT = (info.lootT || 0) + 0.5;
        const k = info.lootT < 25 && G.pickups.find((k) => k.kind !== 'xp' && U.dist2(k.x, k.y, p.x, p.y) < 700 * 700);
        if (k) return P.setGoal(k.x, k.y, 'loot', { through: true });
        P.note('dungeon cleared in ' + Math.round(info.t) + 's');
        RPG.leaveDungeon(); P.st.goal = null; return;
      }
      if (info.t > 900) {
        const live = G.enemies.filter((e) => !e.dead);
        const where = (e) => { const ri = W.roomAt(dun, e.x, e.y); return ri >= 0 ? dun.rooms[ri].type + ri : W.dunCell(dun, Math.floor(e.x / W.T), Math.floor(e.y / W.T)) ? 'corridor' : 'WALL'; };
        P.note(`dungeon abandoned after 15 minutes: hero in ${where(p)}, boss ${info.bossE ? (info.bossE.dead ? 'dead' : 'alive') : 'not woken'}, ${live.length} foes left (${live.slice(0, 6).map(where).join(', ')}), goal ${P.st.why}, sealed ${dun.sealed}, path ${P.st.path && P.st.path.length}, hero cell ${Math.floor(p.x/W.T)},${Math.floor(p.y/W.T)}=${W.dunCell(dun, Math.floor(p.x/W.T), Math.floor(p.y/W.T))}, boss ${JSON.stringify((({x,y,w,h,cx,cy})=>({x,y,w,h,cx,cy}))(dun.rooms.find((r)=>r.type==='boss')))}=${(()=>{const b=dun.rooms.find((r)=>r.type==='boss');return W.dunCell(dun,b.cx,b.cy);})()} dun ${info.id} ${info.mode}; nearest ${(()=>{let b=null,bd=1e18;for(const e of live){const d=U.dist2(p.x,p.y,e.x,e.y);if(d<bd){bd=d;b=e;}}return b?`${b.name||b.type} d${Math.round(Math.sqrt(bd))} cell ${Math.floor(b.x/W.T)},${Math.floor(b.y/W.T)}=${W.dunCell(dun,Math.floor(b.x/W.T),Math.floor(b.y/W.T))} hp ${Math.round(b.hp)}/${Math.round(b.maxHp)} aggro ${b.aggro} ret ${b.returning} room ${b.room} home ${Math.round(b.home&&b.home.x)},${Math.round(b.home&&b.home.y)} pos ${Math.round(b.x)},${Math.round(b.y)}`:'-';})()}, hero ${Math.round(p.x)},${Math.round(p.y)}`);
        RPG.leaveDungeon(); P.st.goal = null; return;
      }
      // the nearest live foe, else the boss room
      let best = null, bd = 1e18;
      for (const e of G.enemies) if (!e.dead) { const d = U.dist2(p.x, p.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
      const boss = dun.rooms.find((r) => r.type === 'boss');
      if (best) P.setGoal(best.x, best.y, 'dungeon foes', { through: true });
      else P.setGoal(boss.cx * W.T, boss.cy * W.T, 'boss room', { through: true });
    },
    /** the next cell on a breadth-first path through the dungeon to the goal */
    dunStep(G, g) {
      const S = G.rpg, dun = S.dun, p = G.player, st = P.st, T = W.T;
      st.pathT -= G.rdt || 1 / 60;
      const gx = Math.floor(g.x / T), gy = Math.floor(g.y / T);
      if (st.pathT <= 0 || !st.path || st.pathG !== gx + ',' + gy) {
        st.pathT = 0.5; st.pathG = gx + ',' + gy;
        const w = dun.w, h = dun.h, sx = Math.floor(p.x / T), sy = Math.floor(p.y / T);
        const prev = new Int32Array(w * h).fill(-1), q = [sy * w + sx];
        prev[sy * w + sx] = sy * w + sx;
        let found = false;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi];
          if (cur === gy * w + gx) { found = true; break; }
          const cx = cur % w, cy = (cur / w) | 0;
          for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + ox, ny = cy + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const ni = ny * w + nx;
            if (prev[ni] >= 0 || !W.dunCell(dun, nx, ny)) continue;
            prev[ni] = cur; q.push(ni);
          }
        }
        st.path = [];
        if (found) { let cur = gy * w + gx; while (cur !== prev[cur]) { st.path.unshift(cur); cur = prev[cur]; } }
      }
      const w = dun.w;
      while (st.path.length) {
        const c0 = st.path[0], x = (c0 % w + 0.5) * T, y = (((c0 / w) | 0) + 0.5) * T;
        if (U.dist2(p.x, p.y, x, y) < (T * 0.6) * (T * 0.6)) { st.path.shift(); continue; }
        return { x, y };
      }
      return null;
    },
  };
  PS.Pilot = P;
}

/* ---------------------------------------------------------------- the smoke test, run inside the page */
async function smoke(cls) {
  const R = PS.RPGData, W = PS.RPGWorld, I = PS.RPGItems, RPG = PS.RPG, UI = PS.RPGUI;
  const fails = [];
  const check = (name, f) => { try { const r = f(); if (r === false) fails.push(name + ': returned false'); } catch (e) { fails.push(name + ': ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } };
  // hold still (striking when a fish bites), or let the autopilot play
  const still = (G) => { const c = G.ctrl, f = G.rpg.fish; c.mx = 0; c.my = 0; c.dash = false; c.ability = false; c.ward = false; if (f && f.phase === 'bite' && Math.abs(f.needle - f.zone) < f.width * 0.35) PS.RPG.strike(); };
  const steps = (sec, pilot) => { for (let i = 0; i < sec * 60; i++) { if (pilot) PS.Pilot.frame(PS.G); else still(PS.G); PS.Game.step(1 / 60); } };
  localStorage.removeItem('powerscaling.rpg.v1'); PS.RPG.data = null;
  RPG.start(cls, { bot: {} });
  PS.Game.state = 'sim';
  PS.Pilot.reset({});
  const G = PS.G, S = G.rpg, ch = S.char, p = G.player;
  steps(2);
  // every panel, and every townsfolk's window
  for (const t of ['char', 'quests', 'bounties', 'map', 'prof', 'talents', 'event']) check('panel ' + t, () => { UI.open(t); UI.render && UI.render(); UI.close(); });
  for (const id in R.NPCS) check('npc ' + id, () => { UI.openNpc(id); UI.close(); });
  for (const id in R.DUNGEONS) check('dungeon view ' + id, () => { UI.openDungeon(id); UI.close(); });
  check('map travel view', () => { UI.open('map', { travel: true }); UI.close(); });
  check('craft view', () => { UI.open('craft'); UI.close(); });
  // the world: every walkable cell joins up, and everything a quest or a player wants can be walked to from Brightwater
  check('world connected', () => {
    const C = 48, gw = Math.ceil(R.W / C), gh = Math.ceil(R.H / C), free = new Uint8Array(gw * gh), seen = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) free[y * gw + x] = W.blocked((x + 0.5) * C, (y + 0.5) * C, 14) ? 0 : 1;
    const t = W.towns[0], s = Math.floor((t.y + 70) / C) * gw + Math.floor(t.x / C), q = [s];
    seen[s] = 1;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], cx = c % gw, cy = (c / gw) | 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + ox, ny = cy + oy, n = ny * gw + nx; if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && !seen[n] && free[n]) { seen[n] = 1; q.push(n); } }
    }
    const reach = (x, y, r) => { for (let dy = -r; dy <= r; dy += C / 2) for (let dx = -r; dx <= r; dx += C / 2) { const gx = Math.floor((x + dx) / C), gy = Math.floor((y + dy) / C); if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && seen[gy * gw + gx]) return true; } return false; };
    const bad = [];
    const need = (what, x, y, r) => { if (!reach(x, y, r || 90)) bad.push(what + ' @' + Math.round(x) + ',' + Math.round(y)); };
    for (const e of W.entrances) need('dungeon ' + e.id, e.x, e.y, 120);
    for (const b of W.bosses) need('world boss ' + b.id, b.x, b.y, 200);
    for (const o of W.objects) need('object ' + o.id, o.x, o.y);
    for (const c of W.chests) need('chest ' + c.id, c.x, c.y);
    for (const n of W.nodes) need('node ' + n.id, n.x, n.y, 70);
    for (const f of W.spots) need('fishing spot', f.x, f.y, 110);
    for (const tw of W.towns) need('town ' + tw.id, tw.x, tw.y + 70);
    for (const id in R.AREAS) need('area ' + id, R.AREAS[id].at[0], R.AREAS[id].at[1], 200);
    for (const id in R.NPCS) { const n = RPG.npcPos(id); need('npc ' + id, n.x, n.y, 70); }
    let fr = 0, rc = 0;
    for (let i = 0; i < free.length; i++) { fr += free[i]; rc += seen[i]; }
    if (bad.length || rc < fr) throw new Error(`${fr - rc} walkable cells cut off; unreachable: ${bad.slice(0, 8).join(', ')}`);
  });
  check('hud', () => { PS.UI.updateHud(0.1); UI.frame(0.1); });
  // gear: every set and unique for this class makes a valid item with a tooltip
  check('sets and uniques', () => {
    for (const st of R.SETS) { if (st.cls && st.cls !== cls) continue; for (const sl of st.slots) { const it = I.make({ set: st.id, il: 30, cls, slot: sl }); I.tip(it, cls, null, 30); I.stats(it); } }
    for (const id in R.UNIQUES) { const u = R.UNIQUES[id]; if (u.cls && u.cls !== cls) continue; const it = I.make({ uniq: id, il: 30, cls }); I.tip(it, cls, null, 30); }
  });
  check('equip best', () => { for (let i = 0; i < 20; i++) RPG.giveItem(I.roll({ il: 1, cls, mf: 300 })); RPG.botGear(); p.recalc(); return Object.values(ch.eq).filter(Boolean).length > 3; });
  // gathering and fishing
  check('gather', () => {
    const n = W.nodes.find((x) => x.tier === 1);
    RPG.teleport(n.x, n.y + 40); p.x = n.x; p.y = n.y + 40; RPG.gather(n);
    if (!S.channel) return false;
    steps(1.5);
    return (ch.mats[n.kind + '1'] || 0) > 0;
  });
  check('fish', () => {
    const f = W.spots.find((x) => x.tier === 1);
    RPG.teleport(f.x, f.y); p.x = f.x; p.y = f.y;
    let caught = 0;
    for (let k = 0; k < 4 && !caught; k++) { RPG.startFish(f); if (!S.fish) return false; steps(8); caught = ch.stats.fish || 0; }
    return caught > 0;
  });
  check('craft', () => { const rc = R.RECIPES.find((r) => r.skill <= 1 && r.kind === 'cons'); for (const k in rc.mats) ch.mats[k] = 50; return RPG.craft(rc.id); });
  check('craft gear', () => { const rc = R.RECIPES.find((r) => r.kind === 'gear'); ch.prof[rc.prof].lv = rc.skill; for (const k in rc.mats) ch.mats[k] = 50; return RPG.craft(rc.id, rc.slots[0]); });
  check('enhance', () => { p.gold = 100000; ch.mats.stone = 50; ch.mats.stone2 = 50; const r = RPG.enhance(ch.eq.weapon || Object.values(ch.eq)[0]); return r === 'ok' || r === 'fail'; });
  check('salvage and sell', () => { RPG.giveItem(I.roll({ il: 5, cls })); RPG.giveItem(I.roll({ il: 5, cls })); RPG.salvage(ch.bag[0]); return RPG.sell(ch.bag[0]); });
  check('buy and drink', () => { if (!RPG.buy('pot1', 3)) return false; S.potCd = 0; S.deadT = 0; p.hp = 10; RPG.usePotion(); return p.hp > 10; });
  check('food and elixir', () => { ch.cons.food1 = 2; ch.cons.might2 = 2; RPG.useFood && RPG.useFood(); RPG.useCons('might2'); p.recalc(); return Object.keys(ch.buffs).length > 0; });
  check('bounties', () => { RPG.ensureBounties(); RPG.takeBounty('brightwater', 0); return ch.bounties.brightwater.list[0].on; });
  check('spec and retrain', () => { p.level = 26; RPG.chooseSpec(1); RPG.chooseSpec(2); RPG.retrain(); p.recalc(); return ch.spec === 2; });
  check('travel', () => { for (const t of W.towns) ch.wp[t.id] = 1; return RPG.travel('dunehold'); });
  check('hearth', () => { RPG.hearth(); steps(3.5); return !S.hearth; });
  // a dungeon on normal: in, fight the first room, out
  check('dungeon', () => {
    RPG.enterDungeon('hollowroot', 'normal');
    if (!S.dun) return false;
    steps(20, true);
    UI.updateHud(0.1);
    RPG.leaveDungeon();
    return !S.dun;
  });
  check('dungeon boss and clear', () => {
    p.level = 40; p.recalc(); p.hp = p.stats.maxHp;
    RPG.enterDungeon('hollowroot', 'heroic');
    const boss = S.dun.rooms.find((r) => r.type === 'boss');
    p.x = boss.cx * W.T; p.y = boss.cy * W.T + 60;
    steps(1);
    if (!S.dunInfo.bossE) return false;
    steps(3); // the boss's entrance
    for (let k = 0; k < 6 && !S.dunInfo.done; k++) { for (const e of G.enemies) if (!e.dead) PS.Combat.damage(e, 1e12, { src: 'test', noCrit: true }); steps(0.5); }
    const ok = S.dunInfo.done;
    RPG.leaveDungeon();
    return ok;
  });
  for (const id in R.TRIALS) check('trial ' + id, () => { RPG.startTrial(id); if (!S.trial) return false; steps(6, true); if (S.trial) RPG.leaveTrial(false); return !S.trial && !S.dun; });
  check('death and respawn', () => { p.hp = 1; p.inv = 0; p.hurt(1e6, null); steps(4); return p.hp > 0 && S.deadT <= 0; });
  check('mount', () => { ch.mount = 1; RPG.travel('brightwater'); RPG.clearWorld(); steps(0.5); RPG.toggleMount(); return S.mounted; });
  check('save and load', () => { G.bot = null; RPG.saveChar(); G.bot = {}; const d = RPG.load(); return d.chars[cls] && d.chars[cls].level === p.level; });
  check('shop', () => { const d = RPG.load(); d.marks = 999; RPG.store && RPG.store(); return RPG.buyShop(R.SHOP[0].id) !== false; });
  localStorage.removeItem('powerscaling.rpg.v1'); PS.RPG.data = null;
  return fails;
}

/* ---------------------------------------------------------------- the adventure, run inside the page */
async function adventure({ cls, minutes, cfg }) {
  const R = PS.RPGData, RPG = PS.RPG, I = PS.RPGItems;
  localStorage.removeItem('powerscaling.rpg.v1'); PS.RPG.data = null;
  RPG.start(cls, { bot: {} });
  PS.Game.state = 'sim';
  PS.Pilot.reset(cfg);
  const G = PS.G, S = G.rpg, ch = S.char, p = G.player, out = [];
  // how long each boss lives, from its first hit to its death
  const died = RPG.bossDied, spawn = RPG.spawnBoss;
  RPG.spawnBoss = function () { const e = spawn.apply(this, arguments); if (e) e.bornAt = ch.playTime; return e; };
  RPG.bossDied = function (e) { PS.Pilot.note(`boss ${R.BOSSES[e.rpgBoss] ? R.BOSSES[e.rpgBoss].name : e.rpgBoss} (L${e.lvl}${S.dunInfo ? ', ' + S.dunInfo.mode : S.trial ? ', trial' : ', world'}) down in ${Math.round(ch.playTime - (e.bornAt || ch.playTime))}s, hero L${p.level}`); return died.apply(this, arguments); };
  let next = 120, frames = 0, lastDeaths = 0, low = 1, pots = 0, lastPot = 0;
  const t0 = performance.now();
  while (ch.playTime < minutes * 60) {
    G.rdt = 1 / 60;
    PS.Pilot.frame(G);
    PS.Game.step(1 / 60);
    frames++;
    if (S.deadT <= 0) low = Math.min(low, p.hp / p.stats.maxHp);
    if (S.potCd > lastPot) pots++;
    lastPot = S.potCd;
    if (ch.playTime >= next) {
      next += 120;
      const eq = Object.values(ch.eq);
      out.push({ t: Math.round(ch.playTime / 60) + 'm', lvl: p.level, xp: Math.round(100 * p.xp / p.xpNext) + '%', zone: S.dun ? 'dungeon' : S.zone, q: Object.keys(ch.quests.done).length,
        die: (ch.stats.deaths || 0) - lastDeaths, low: Math.round(low * 100) + '%', pots, hp: p.stats.maxHp, il: eq.length ? Math.round(eq.reduce((a, it) => a + it.il, 0) / eq.length) : 0, sets: eq.filter((it) => it.set).length,
        gold: p.gold, kills: ch.stats.kills, doing: PS.Pilot.st.why.slice(0, 34), hops: PS.Pilot.st.hops });
      lastDeaths = ch.stats.deaths || 0; low = 1; pots = 0;
    }
    if (frames % 3000 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  RPG.bossDied = died; RPG.spawnBoss = spawn;
  const res = { rows: out, log: PS.Pilot.st.log, deaths: ch.stats.deaths || 0, level: p.level, quests: Object.keys(ch.quests.done).length, of: R.QUESTS.length,
    secs: ((performance.now() - t0) / 1000).toFixed(1), prof: Object.keys(ch.prof).map((k) => k + ' ' + ch.prof[k].lv).join(', '), marks: RPG.load().marks };
  localStorage.removeItem('powerscaling.rpg.v1'); PS.RPG.data = null;
  return res;
}

(async () => {
  const args = process.argv.slice(2);
  const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v === undefined ? true : v]; }));
  const pos = args.filter((a) => !a.startsWith('--'));
  const classes = !pos[0] || pos[0] === 'all' ? ['vanguard', 'pyromancer', 'ranger'] : [pos[0]];
  const minutes = +(pos[1] || 60);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.waitForFunction(() => window.PS && PS.Game && PS.RPG && PS.RPGUI);
  await page.evaluate(installPilot);
  let bad = 0;
  for (const cls of classes) {
    const fails = await page.evaluate(smoke, cls);
    console.log(`\n== ${cls}: smoke ${fails.length ? 'FAILED' : 'ok'}`);
    for (const f of fails) console.log('  ✗ ' + f);
    bad += fails.length;
    if (flags.smoke) continue;
    const r = await page.evaluate(adventure, { cls, minutes, cfg: { branch: flags.branch !== undefined ? +flags.branch : 0 } });
    console.log(`== ${cls}: ${minutes} min adventure in ${r.secs}s real time: level ${r.level}, ${r.quests}/${r.of} quests, ${r.deaths} deaths, ${r.marks} marks`);
    console.log('   professions: ' + r.prof);
    console.table(r.rows);
    if (!flags.quiet) for (const l of r.log) console.log('   ' + l);
  }
  if (errors.length) { console.log('\nPAGE ERRORS:\n' + [...new Set(errors)].slice(0, 20).join('\n')); bad += errors.length; }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
