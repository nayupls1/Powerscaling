/* POWERSCALING — Riftlands Saga: the controller. Starts and saves a hero's adventure, runs the open world around them
   (camps, rare elites, world bosses, leashing, gathering, fishing), hands out loot, and runs dungeons, trials and death.
   Quests, professions, vendors and the event's challenges live in rpg-life.js, on the same PS.RPG object.
   Everything here is reached only while PS.G.rpg is set, so the rift's own runs are untouched by it. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData, W = PS.RPGWorld, I = PS.RPGItems, U = PS.U;
  const KEY = 'powerscaling.rpg.v1';
  const AGGRO_R = 270, LEASH = 950, CAMP_IN = 1150, CAMP_OUT = 1700, CAMP_RESPAWN = 70, INTERACT_R = 82;
  const MOUNT_SPEED = 1.9, POTION_CD = 14;

  /* ------------------------------------------------------------------ save */
  function blankSave() { return { v: 1, marks: 0, marksTotal: 0, chal: {}, ess: {}, chars: {}, last: '', shop: {} }; }
  function newChar(cls) {
    const t = R.TOWNS.brightwater.at;
    const ch = {
      cls, level: 1, xp: 0, gold: 15, x: t[0], y: t[1] + 60, spec: -1, bag: [], bagMax: 30, eq: {}, mats: {}, cons: { pot1: 4 }, prof: {},
      quests: { active: {}, done: {} }, bounties: {}, disc: {}, wp: { brightwater: 1 }, chests: {}, dung: { cleared: {}, heroic: 0, bestKey: 0, key: 0 },
      stats: { kills: 0 }, buffs: {}, build: null, playTime: 0, mount: 0, trials: {}, hp: 0, created: Date.now(),
    };
    // a plain weapon and a plain shirt: everything else is out there
    ch.eq.weapon = I.make({ r: 0, il: 1, cls, slot: 'weapon' });
    ch.eq.chest = I.make({ r: 0, il: 1, cls, slot: 'chest' });
    for (const id of R.PROF_IDS) ch.prof[id] = { lv: 1, xp: 0 };
    return ch;
  }
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  function sanitizeChar(o, cls) {
    const ch = newChar(cls);
    if (!o || typeof o !== 'object') return ch;
    ch.level = U.clamp(num(o.level, 1) | 0, 1, R.CAP);
    ch.xp = Math.max(0, num(o.xp, 0));
    ch.gold = Math.max(0, Math.floor(num(o.gold, 0)));
    ch.x = U.clamp(num(o.x, ch.x), 50, R.W - 50); ch.y = U.clamp(num(o.y, ch.y), 50, R.H - 50);
    ch.spec = U.clamp(num(o.spec, -1) | 0, -1, 2);
    ch.bagMax = U.clamp(num(o.bagMax, 30) | 0, 30, 60);
    ch.bag = Array.isArray(o.bag) ? o.bag.map(I.sanitize).filter(Boolean).slice(0, ch.bagMax) : [];
    ch.eq = {};
    if (o.eq && typeof o.eq === 'object') for (const sl of R.SLOTS) { const it = I.sanitize(o.eq[sl]); if (it && I.slotKey(sl) === it.sl && I.canWear(it, cls)) ch.eq[sl] = it; }
    const counts = (src, ok) => { const out = {}; if (src && typeof src === 'object') for (const k in src) if (ok(k)) out[k] = Math.max(0, Math.min(99999, num(src[k], 0) | 0)); return out; };
    ch.mats = counts(o.mats, (k) => !!R.MATS[k] || !!R.QITEMS[k]);
    ch.cons = counts(o.cons, (k) => !!R.CONS[k]);
    ch.prof = {};
    for (const id of R.PROF_IDS) { const p = o.prof && o.prof[id]; ch.prof[id] = { lv: U.clamp(num(p && p.lv, 1) | 0, 1, R.PROF_MAX), xp: Math.max(0, num(p && p.xp, 0)) }; }
    ch.quests = { active: {}, done: {} };
    if (o.quests && o.quests.done) for (const id in o.quests.done) if (R.QUEST_BY_ID[id]) ch.quests.done[id] = 1;
    if (o.quests && o.quests.active) for (const id in o.quests.active) {
      const q = R.QUEST_BY_ID[id], a = o.quests.active[id];
      if (!q || ch.quests.done[id] || !a) continue;
      ch.quests.active[id] = { p: q.obj.map((ob, i) => Math.max(0, num(a.p && a.p[i], 0))), used: Array.isArray(a.used) ? a.used.filter((x) => typeof x === 'string').slice(0, 10) : [] };
    }
    ch.bounties = o.bounties && typeof o.bounties === 'object' ? JSON.parse(JSON.stringify(o.bounties)) : {};
    for (const k of ['disc', 'wp', 'chests', 'trials']) ch[k] = o[k] && typeof o[k] === 'object' ? Object.assign({}, o[k]) : ch[k];
    ch.wp.brightwater = 1;
    const dg = o.dung || {};
    ch.dung = { cleared: Object.assign({}, dg.cleared || {}), heroic: num(dg.heroic, 0) | 0, bestKey: num(dg.bestKey, 0) | 0, key: U.clamp(num(dg.key, 0) | 0, 0, R.KEY_MAX) };
    ch.stats = o.stats && typeof o.stats === 'object' ? JSON.parse(JSON.stringify(o.stats)) : { kills: 0 };
    ch.buffs = {};
    if (o.buffs) for (const g in o.buffs) { const b = o.buffs[g]; if (b && R.CONS[b.id]) ch.buffs[g] = { id: b.id, until: num(b.until, 0) }; }
    ch.build = o.build && typeof o.build === 'object' ? o.build : null;
    ch.playTime = Math.max(0, num(o.playTime, 0));
    ch.mount = U.clamp(num(o.mount, 0) | 0, 0, 2);
    ch.hp = Math.max(0, num(o.hp, 0));
    ch.created = num(o.created, Date.now());
    return ch;
  }
  function sanitize(o) {
    const s = blankSave();
    if (!o || typeof o !== 'object') return s;
    s.marks = Math.max(0, num(o.marks, 0) | 0); s.marksTotal = Math.max(s.marks, num(o.marksTotal, 0) | 0);
    s.chal = o.chal && typeof o.chal === 'object' ? Object.assign({}, o.chal) : {};
    s.ess = o.ess && typeof o.ess === 'object' ? Object.assign({}, o.ess) : {};
    s.shop = o.shop && typeof o.shop === 'object' ? Object.assign({}, o.shop) : {};
    s.last = R.CLASSES.includes(o.last) ? o.last : '';
    if (o.chars) for (const cls of R.CLASSES) if (o.chars[cls]) s.chars[cls] = sanitizeChar(o.chars[cls], cls);
    return s;
  }

  const RPG = {
    KEY, data: null,
    AGGRO_R, LEASH, INTERACT_R,
    load() {
      if (RPG.data) return RPG.data;
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
      RPG.data = sanitize(raw);
      return RPG.data;
    },
    store() {
      const d = RPG.data;
      if (!d) return;
      const out = Object.assign({}, d, { chars: {} });
      for (const cls in d.chars) {
        const ch = d.chars[cls];
        const eq = {};
        for (const sl in ch.eq) eq[sl] = I.clean(ch.eq[sl]);
        out.chars[cls] = Object.assign({}, ch, { bag: ch.bag.map(I.clean), eq });
      }
      try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* storage full or blocked: the session plays on */ }
    },
    /** throw away a hero (the select screen's "start over") */
    deleteChar(cls) { const d = RPG.load(); delete d.chars[cls]; RPG.store(); },
    newChar,

    /* ------------------------------------------------------------------ lifecycle */
    /** opts: { bot } */
    start(cls, opts) {
      opts = opts || {};
      PS.Game.start(cls, { rpg: true, bot: opts.bot || null, seed: 'riftlands:' + cls });
    },
    /** called by Game.start, before the hero exists: the runtime state of the adventure */
    makeState(cls) {
      W.build();
      const d = RPG.load();
      if (!d.chars[cls]) d.chars[cls] = newChar(cls);
      d.last = cls;
      for (const c of W.camps) { c.alive = []; c.spawned = false; c.at = -1e9; c.dead = 0; }
      const ch = d.chars[cls];
      return {
        char: ch, cls, ctxLevel: ch.level, dun: null, dunInfo: null, trial: null, inTown: null, zone: 'V', area: null, calm: true,
        deadT: 0, mounted: false, campT: 0, saveT: 20, chalT: 2, buffT: 0, lastLevel: ch.level, stacks: {}, cds: {}, counts: {}, bufs: {},
        defend: null, channel: null, fish: null, interact: null, interactT: 0, nodeAt: {}, rares: {}, wbAt: {}, wbLive: {}, rareLive: {},
        potCd: 0, hearth: null, bossHome: null, notice: [], lastZone: '', lastArea: '', offer: null, flowT: 0,
      };
    },
    /** called by Game.start once the hero exists: put the saved hero back together */
    boot(G) {
      const S = G.rpg, ch = S.char, p = G.player;
      p.level = ch.level; p.pendingLevels = 0; p.xp = ch.xp; p.xpNext = R.xpReq(p.level);
      p.gold = ch.gold;
      const b = ch.build;
      if (b) {
        const SK = PS.Skills;
        const skills = [];
        for (const s of b.skills || []) {
          if (!s || !SK.DEFS[s.id]) continue;
          if (SK.DEFS[s.id].primary && s.id !== p.cls.primary) continue;
          const inst = SK.make(s.id);
          inst.level = U.clamp(s.level | 0, 1, SK.MAX_LEVEL); inst.evolved = !!s.evolved && !!SK.DEFS[s.id].evo; inst.over = Math.max(0, num(s.over, 0));
          SK.rebuild(inst);
          skills.push(inst);
        }
        if (!skills.length || skills[0].id !== p.cls.primary) skills.unshift(SK.make(p.cls.primary));
        p.skills = skills.slice(0, 6);
        p.tomes = [];
        for (const t of b.tomes || []) if (t && PS.Data.TOMES[t.id]) p.tomes.push({ id: t.id, def: PS.Data.TOMES[t.id], level: Math.max(1, t.level | 0), val: num(t.val, 0) });
        p.banned = new Set((b.banned || []).filter((id) => typeof id === 'string'));
        p.rerolls = Math.max(0, num(b.rerolls, 3) | 0); p.banishes = Math.max(0, num(b.banishes, 2) | 0);
        p.pendingLevels = U.clamp(num(b.pending, 0) | 0, 0, p.level - 1);
      } else {
        // a fresh hero has the levels of a fresh hero: nothing banked
        p.rerolls = 3; p.banishes = 2;
      }
      RPG.syncTalents(p);
      p.recalc();
      p.hp = ch.hp > 0 ? Math.min(ch.hp, p.stats.maxHp) : p.stats.maxHp;
      const pos = W.freeNear(ch.x, ch.y, p.r);
      p.x = pos.x; p.y = pos.y;
      G.cam.x = p.x; G.cam.y = p.y;
      S.lastZone = W.zoneAt(p.x, p.y);
      PS.RPG.ensureBounties();
      if (!ch.stats.intro) {
        ch.stats.intro = 1;
        setTimeout(() => { if (PS.G === G) PS.UI.banner(R.EVENT.name, 'Brightwater, in Sunmeadow Vale. Elder Maren is waiting for you.', 6); }, 400);
      } else setTimeout(() => { if (PS.G === G) PS.UI.banner(R.ZONES[S.lastZone].name, 'Levels ' + R.ZONES[S.lastZone].lvl.join('–'), 3); }, 300);
    },
    /** write the live hero back into the save */
    saveChar() {
      const G = PS.G;
      if (!G || !G.rpg) return;
      const S = G.rpg, ch = S.char, p = G.player;
      ch.level = p.level; ch.xp = p.xp; ch.gold = Math.floor(p.gold);
      if (S.dun || S.trial) { const back = S.dunReturn || { x: R.TOWNS.brightwater.at[0], y: R.TOWNS.brightwater.at[1] + 60 }; ch.x = back.x; ch.y = back.y; }
      else if (S.deadT > 0) { const t = RPG.nearestTown(p.x, p.y); ch.x = t.x; ch.y = t.y + 60; }
      else { ch.x = p.x; ch.y = p.y; }
      ch.hp = S.deadT > 0 ? 0 : p.hp;
      ch.build = {
        skills: p.skills.map((k) => ({ id: k.id, level: k.level, evolved: k.evolved, over: k.over })),
        tomes: p.tomes.map((t) => ({ id: t.id, level: t.level, val: t.val })),
        banned: [...p.banned], rerolls: p.rerolls, banishes: p.banishes, pending: p.pendingLevels,
      };
      RPG.store();
    },
    quit() {
      RPG.saveChar();
      PS.Game.toMenu();
      PS.UI.showScreen('scrRpg');
    },

    /* ------------------------------------------------------------------ stats */
    /** the talents a hero has from their spec, by level */
    syncTalents(p) {
      const ch = PS.G.rpg.char, t = [0, 0, 0];
      if (ch.spec >= 0) {
        t[ch.spec] = R.SPEC_LEVELS.filter((l) => p.level >= l).length;
        const off = [0, 1, 2].filter((i) => i !== ch.spec);
        if (p.level >= R.OFF_LEVELS[0]) t[off[0]] = 1;
        if (p.level >= R.OFF_LEVELS[1]) t[off[1]] = 1;
      }
      p.talents = t;
      p.talentsDue = 0;
    },
    /** gear, sets, legendaries, spec, food and elixirs: called from Player.recalc */
    applyStats(s, p) {
      const G = PS.G, S = G.rpg, ch = S.char, cls = p.cls.id;
      const g = R.GROWTH[cls] || R.GROWTH.vanguard, lv = p.level - 1;
      s.maxHp += g.hp * lv; s.armor += g.armor * lv; s.regen += g.regen * lv;
      const hooks = { dmg: [], hurt: [], kill: [], hit: [], dash: [], ability: [], tick: [], cheat: [] };
      const add = (o) => { for (const k in hooks) if (o[k]) hooks[k].push(o[k]); };
      const setN = {};
      let legend = 0;
      for (const sl of R.SLOTS) {
        const it = ch.eq[sl];
        if (!it || I.reqLevel(it) > p.level + 0) continue;
        I.apply(it, s);
        if (it.set) setN[it.set] = (setN[it.set] || 0) + 1;
        if (it.u) { legend++; const u = R.UNIQUES[it.u]; if (u.apply) u.apply(s, p); add(u); }
      }
      let maxSet = 0;
      S.sets = [];
      for (const id in setN) {
        const st = R.SET_BY_ID[id], n = setN[id];
        maxSet = Math.max(maxSet, n);
        const on = [];
        for (const k in st.bonus) if (n >= +k) { const b = st.bonus[k]; if (b.apply) b.apply(s, p); add(b); on.push(+k); }
        S.sets.push({ id, n, on });
      }
      S.maxSet = maxSet; S.legend = legend;
      if (ch.spec >= 0) R.SPEC_PASSIVE[cls][ch.spec].apply(s);
      for (const grp in ch.buffs) {
        const b = ch.buffs[grp];
        if (b.until > ch.playTime && R.CONS[b.id].apply) R.CONS[b.id].apply(s);
      }
      p.rpgHooks = hooks;
    },
    /** multiplier on everything the hero deals this frame */
    dmgMul(p) {
      const h = p.rpgHooks;
      let m = 1;
      if (h) for (const f of h.dmg) m *= f(p);
      return m;
    },
    hurtMul(p, src) {
      const h = p.rpgHooks;
      let m = 1;
      if (h) for (const f of h.hurt) m *= f(p, src);
      return m;
    },
    speedMul(p) { return PS.G.rpg.mounted ? (PS.G.rpg.char.mount > 1 ? MOUNT_SPEED * 1.1 : MOUNT_SPEED) : 1; },
    /** whether the hero's attacks fire: not on horseback, not in town, not with nothing to fight */
    canFight() { const S = PS.G.rpg; return !S.mounted && !S.inTown && !S.calm; },
    onHit(p, d) {
      const S = PS.G.rpg;
      if (S.mounted) RPG.dismount();
      if (S.channel) RPG.cancelChannel('Interrupted');
      if (S.fish) RPG.cancelFish('The line snapped');
      if (S.hearth) { S.hearth = null; PS.UI.toast('Hearthstone interrupted', 'house'); }
      if (p.rpgHooks) for (const f of p.rpgHooks.hit) f(p, d);
    },
    onDash(p) { const S = PS.G.rpg; if (S.mounted) RPG.dismount(); if (S.hearth) S.hearth = null; if (p.rpgHooks) for (const f of p.rpgHooks.dash) f(p); },
    onAbility(p) { const S = PS.G.rpg; if (S.mounted) RPG.dismount(); if (S.hearth) S.hearth = null; if (p.rpgHooks) for (const f of p.rpgHooks.ability) f(p); },
    /** a legendary or set bonus that refuses a death */
    cheatDeath(p) {
      const h = p.rpgHooks;
      if (h) for (const f of h.cheat) if (f(p)) return true;
      return false;
    },

    /* ------------------------------------------------------------------ director stand-ins (see director.js) */
    level() { return PS.G.rpg.ctxLevel; },
    hpMult() { return R.hpK(PS.G.rpg.ctxLevel); },
    dmgMult() { return R.dmK(PS.G.rpg.ctxLevel) * 0.6; },
    speedMult() { return Math.min(1.18, 1 + PS.G.rpg.ctxLevel * 0.005); },
    affixCount() { const l = PS.G.rpg.ctxLevel; return l < 10 ? 1 : l < 24 ? 2 : 3; },

    /* ------------------------------------------------------------------ spawning */
    /**
     * Spawn one foe at a level. id: a Riftlands foe (rpg-data FOE_LIST) or a horde type.
     * o: { elite, affixes, hp (extra multiplier), home, camp, aggro, name, rare, mini, xp, room }
     */
    spawnFoe(id, x, y, lvl, o) {
      const G = PS.G, S = G.rpg, E = PS.Enemies;
      o = o || {};
      const def = E.DEFS[id] || E.EXTRA[id];
      if (!def) return null;
      const art = def.art || id;
      const prev = S.ctxLevel;
      S.ctxLevel = lvl;
      let hpMult = (R.ART_HP[art] || 8) / def.hp * (o.hp || 1);
      if (o.elite) hpMult *= 4.2 / (7 * Math.min(1, Math.sqrt(30 / def.hp))); // Enemies.spawn's elite multiplier, undone and set to 4.2x
      const e = E.spawn(id, x, y, { elite: !!o.elite, affixes: o.affixes, noAffix: o.elite && !o.affixes && o.noAffix, hpMult });
      S.ctxLevel = prev;
      e.lvl = lvl;
      e.dmgK = R.dmK(lvl) * 0.6 * (o.dmg || 1);
      e.dmg = (R.ART_DMG[art] || 5) * R.dmK(lvl) * (o.elite ? 1.35 : 1) * (o.dmg || 1);
      e.speed = def.spd * Math.min(1.18, 1 + lvl * 0.005) * (o.elite ? 1.05 : 1);
      e.rpgXp = (o.xp || 1) * R.mobXp(lvl) * (R.ART_XP[art] || 1) * (o.elite ? 5 : 1);
      e.home = o.home || { x, y };
      e.camp = o.camp || null;
      e.aggro = !!o.aggro;
      e.room = o.room === undefined ? -1 : o.room;
      e.foe = id;
      if (o.name) e.label = o.name;
      if (o.rare) { e.rare = o.rare; e.label = o.name; }
      if (o.mini) e.mini = true;
      e.wander = { t: U.rand(1, 4), x: e.home.x, y: e.home.y };
      return e;
    },
    /** a boss: the rift's six bosses, renamed and recoloured (rpg-data BOSSES) */
    spawnBoss(bossId, x, y, lvl, mult, extra) {
      const G = PS.G, S = G.rpg, def = R.BOSSES[bossId];
      const prev = S.ctxLevel;
      S.ctxLevel = lvl;
      const e = PS.Bosses.spawnRPG(def, x, y, lvl, mult, extra);
      S.ctxLevel = prev;
      e.lvl = lvl;
      e.rpgBoss = bossId;
      e.rpgXp = R.mobXp(lvl) * 40;
      e.home = { x, y };
      e.aggro = true;
      e.foe = bossId;
      return e;
    },

    /** the open world's packs, rare elites and world bosses wake and sleep as the hero comes and goes */
    updateSpawns() {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      if (S.dun) return;
      const now = ch.playTime;
      for (const c of W.camps) {
        const d2 = U.dist2(p.x, p.y, c.x, c.y);
        if (!c.spawned) {
          if (d2 < CAMP_IN * CAMP_IN && now >= c.at && !S.inTown && !W.townAt(c.x, c.y, 380)) RPG.spawnCamp(c);
          continue;
        }
        c.alive = c.alive.filter((e) => !e.dead);
        if (!c.alive.length) { c.spawned = false; c.at = now + CAMP_RESPAWN * (0.8 + c.rnd * 0.5); continue; }
        if (d2 > CAMP_OUT * CAMP_OUT && !c.alive.some((e) => e.aggro)) {
          for (const e of c.alive) e.dead = true; // gone quietly, not slain: it comes back whole
          c.alive = []; c.spawned = false; c.at = 0;
        }
      }
      // rare elites: one named champion per area, back three minutes after it falls
      for (const r of R.RARES) {
        const a = R.AREAS[r.area];
        const live = S.rareLive[r.id];
        if (live) {
          if (live.dead) { S.rareLive[r.id] = null; continue; }
          if (U.dist2(p.x, p.y, live.x, live.y) > 2200 * 2200 && !live.aggro) { live.dead = true; S.rareLive[r.id] = null; }
          continue;
        }
        if ((S.rares[r.id] || 0) > now) continue;
        if (U.dist2(p.x, p.y, a.at[0], a.at[1]) > 1100 * 1100) continue;
        const ang = U.hash2(r.lvl, 7) * 6.28, x = a.at[0] + Math.cos(ang) * a.r * 0.3, y = a.at[1] + Math.sin(ang) * a.r * 0.3;
        const pos = W.freeNear(x, y, 30);
        const e = RPG.spawnFoe(r.foe, pos.x, pos.y, r.lvl, { elite: true, affixes: r.affixes.slice(), hp: 2.2, rare: r.id, name: r.name, xp: 2.5, dmg: 1.1 });
        if (e) { e.r *= 1.15; S.rareLive[r.id] = e; }
      }
      // world bosses
      for (const b of W.bosses) {
        const live = S.wbLive[b.id];
        if (live) {
          if (live.dead) { S.wbLive[b.id] = null; continue; }
          // dragged too far from its lair, it goes home and recovers
          if (U.dist2(live.x, live.y, b.x, b.y) > 1500 * 1500 || U.dist2(p.x, p.y, b.x, b.y) > 2300 * 2300) {
            live.dead = true; S.wbLive[b.id] = null;
            if (G.boss === live) { G.boss = null; PS.Audio.music(RPG.song()); }
            PS.UI.toast(R.BOSSES[b.id].name + ' returns to its lair', 'skull');
          }
          continue;
        }
        if ((S.wbAt[b.id] || 0) > now) continue;
        if (U.dist2(p.x, p.y, b.x, b.y) > 900 * 900) continue;
        S.wbLive[b.id] = RPG.spawnBoss(b.id, b.x, b.y, b.lvl, 1.0, { world: true });
      }
    },
    spawnCamp(c) {
      const G = PS.G, S = G.rpg;
      const n = Math.min(8, 3 + Math.floor(c.rnd * 3) + (c.lvl >= 8 ? 1 : 0) + (c.lvl >= 20 ? 1 : 0));
      c.alive = [];
      const eliteAt = c.lvl >= 3 && Math.random() < 0.1 ? (Math.random() * n) | 0 : -1;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + c.rnd * 3, d = 30 + (i % 3) * 32;
        const pos = W.freeNear(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 18);
        const foe = c.foes[(Math.floor(c.rnd * 977) + i * 7) % c.foes.length];
        const e = RPG.spawnFoe(foe, pos.x, pos.y, c.lvl + (i === eliteAt ? 1 : 0), { camp: c, elite: i === eliteAt, home: { x: pos.x, y: pos.y } });
        if (e) c.alive.push(e);
      }
      c.spawned = true;
    },

    /* ------------------------------------------------------------------ foe behaviour (called from Enemies.update) */
    /** returns true if it moved the enemy itself (idle, returning home, pathing round walls) */
    steer(e, dt, sp, dx, dy, d, p) {
      const G = PS.G, S = G.rpg;
      if (e.returning) {
        const hx = e.home.x - e.x, hy = e.home.y - e.y, hd = Math.hypot(hx, hy);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5 * dt);
        if (hd < 20) { e.returning = false; e.hp = e.maxHp; return true; }
        e.x += (hx / hd) * sp * 1.7 * dt; e.y += (hy / hd) * sp * 1.7 * dt; e.ang = Math.atan2(hy, hx);
        return true;
      }
      if (!e.aggro) {
        const reach = (e.elite ? AGGRO_R + 70 : AGGRO_R) * (S.dun ? 1.2 : 1);
        if ((d < reach && S.deadT <= 0 && !S.inTown && (!S.dun || W.dunSight(S.dun, e.x, e.y, p.x, p.y))) || e.hp < e.maxHp) RPG.aggro(e);
        else {
          // amble about the camp
          const w = e.wander;
          w.t -= dt;
          if (w.t <= 0) { w.t = U.rand(2, 5); const a = U.rnd() * 6.28, r = U.rnd() * 70; w.x = e.home.x + Math.cos(a) * r; w.y = e.home.y + Math.sin(a) * r; }
          const wx = w.x - e.x, wy = w.y - e.y, wd = Math.hypot(wx, wy);
          if (wd > 6) { e.x += (wx / wd) * sp * 0.3 * dt; e.y += (wy / wd) * sp * 0.3 * dt; e.ang = Math.atan2(wy, wx); }
          return true;
        }
      }
      // aggroed: give up past the leash (never in a dungeon), or when the hero is safe in town or fallen
      if (!S.dun) {
        const hd2 = U.dist2(e.x, e.y, e.home.x, e.home.y);
        if (hd2 > LEASH * LEASH || S.inTown || S.deadT > 0) { RPG.deaggro(e); return true; }
      } else if (S.deadT > 0) { RPG.deaggro(e); return true; }
      // in a dungeon, walk the corridors toward a hero you cannot see
      if (S.dun) {
        e.losT = (e.losT || 0) - dt;
        if (e.losT <= 0) { e.losT = 0.3; e.los = W.dunSight(S.dun, e.x, e.y, p.x, p.y); }
        if (!e.los) {
          const f = W.flowDir(S.dun, e.x, e.y);
          if (f) { e.x += f.x * sp * dt; e.y += f.y * sp * dt; e.ang = Math.atan2(f.y, f.x); return true; }
        }
      }
      return false;
    },
    aggro(e) {
      const G = PS.G;
      if (e.aggro) return;
      e.aggro = true;
      e.returning = false;
      // the whole pack answers
      const near = e.camp ? e.camp.alive : null;
      if (near) for (const o of near) if (!o.dead && !o.aggro) { o.aggro = true; o.returning = false; }
      if (e.room >= 0) RPG.wakeRoom(e.room);
      if (e.rare && !e.announced) { e.announced = true; PS.UI.toast(e.label + ' has spotted you!', 'skull'); PS.Audio.play('bossWarn', { vol: 0.35, pitch: 1.4 }); }
      void G;
    },
    deaggro(e) {
      if (e.boss) return;
      e.aggro = false; e.returning = true; e.burnT = 0; e.poisStacks = 0; e.poisT = 0; e.bleedT = 0;
    },
    /** contact damage only from foes that are fighting */
    hostile(e) { return !e.home || (e.aggro && !e.returning); },

    /* ------------------------------------------------------------------ the frame */
    update(dt) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      ch.playTime += dt;
      PS.Director.updatePickups(dt);
      if (S.deadT > 0) { S.deadT -= dt; if (S.deadT <= 0) RPG.respawn(); return; }

      // where the hero is
      if (S.dun) { S.inTown = null; S.area = null; }
      else {
        const town = W.townAt(p.x, p.y);
        if (town !== S.inTown) {
          S.inTown = town;
          if (town) {
            if (!ch.wp[town.id]) { ch.wp[town.id] = 1; PS.UI.banner(town.name, 'Waypoint discovered. Fast travel from any waypoint stone.', 4); PS.Audio.play('shrine'); RPG.addXp(R.xpReq(p.level) * 0.05, true); }
            else PS.UI.toast('Entering ' + town.name + ': a safe haven', 'house');
            G.eprojs.length = 0;
          }
        }
        const z = W.zoneAt(p.x, p.y);
        if (z !== S.lastZone) {
          S.lastZone = z;
          const zz = R.ZONES[z];
          PS.UI.banner(zz.name, 'Levels ' + zz.lvl[0] + '–' + zz.lvl[1] + (p.level < zz.lvl[0] - 2 ? '. Dangerous for you.' : ''), 3);
        }
        S.zone = z;
        const a = W.areaAt(p.x, p.y);
        S.area = a;
        if (a && !ch.disc[a.id]) {
          ch.disc[a.id] = 1;
          PS.UI.toast('Discovered: ' + a.name + ' (levels ' + a.lvl[0] + '–' + a.lvl[1] + ')', 'map');
          RPG.addXp(R.xpReq(Math.max(1, Math.min(p.level, a.lvl[1]))) * 0.06, true);
          RPG.progress('explore', a.id, 1);
        }
        // a hold-the-line quest begins the moment its hero walks into the place to hold
        if (a && !S.defend) {
          for (const id in ch.quests.active) {
            const q = R.QUEST_BY_ID[id], prog = ch.quests.active[id];
            const i = q.obj.findIndex((o, k) => o.t === 'defend' && o.area === a.id && prog.p[k] < 1);
            if (i < 0) continue;
            S.defend = { area: a.id, dur: q.obj[i].dur, t: 0, waveT: 1.5, warned: false };
            PS.UI.banner('Hold ' + a.name, 'Survive the waves for ' + q.obj[i].dur + ' seconds.', 3);
            PS.Audio.play('bossWarn', { vol: 0.5 });
            break;
          }
        }
      }
      // what level the world is spawning at right now (boss summons and splits read it)
      if (S.dunInfo) S.ctxLevel = S.dunInfo.lvl;
      else if (G.boss && G.boss.lvl) S.ctxLevel = G.boss.lvl;
      else if (S.area) S.ctxLevel = Math.round((S.area.lvl[0] + S.area.lvl[1]) / 2);
      else S.ctxLevel = Math.round((R.ZONES[S.zone].lvl[0] + R.ZONES[S.zone].lvl[1]) / 2);

      S.campT -= dt;
      if (S.campT <= 0) { S.campT = 0.3; RPG.updateSpawns(); }

      // enemies born of other enemies (splits, broods, boss guards) belong to the fight they came from
      let calm = true;
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (!e.home) { e.home = { x: e.x, y: e.y }; e.aggro = true; e.lvl = e.lvl || S.ctxLevel; e.rpgXp = e.rpgXp || R.mobXp(e.lvl) * 0.3; e.dmgK = e.dmgK || R.dmK(e.lvl) * 0.6; e.wander = { t: 1, x: e.x, y: e.y }; e.room = -1; }
        W.collide(e, e.r * 0.8);
        if (calm && e.aggro && !e.returning && U.dist2(e.x, e.y, p.x, p.y) < 800 * 800) calm = false;
        if (calm && U.dist2(e.x, e.y, p.x, p.y) < 380 * 380) calm = false;
      }
      S.calm = calm;

      if (S.dun) RPG.updateDungeon(dt);
      if (S.trial) RPG.updateTrial(dt);
      if (S.defend) RPG.updateDefend(dt);
      if (S.channel) RPG.updateChannel(dt);
      if (S.fish) RPG.updateFish(dt);
      if (S.hearth) {
        S.hearth.t += dt;
        if (p.moving) { S.hearth = null; PS.UI.toast('Hearthstone interrupted', 'house'); }
        else if (S.hearth.t >= S.hearth.dur) { const t = S.hearth.town; S.hearth = null; ch.stats.hearthAt = ch.playTime + 300; RPG.teleport(t.x, t.y + 70); PS.UI.toast('Home to ' + t.name, 'house'); }
      }
      if (S.potCd > 0) S.potCd -= dt;
      S.interactT -= dt;
      if (S.interactT <= 0) { S.interactT = 0.1; S.interact = RPG.findInteract(); }
      if (p.rpgHooks) for (const f of p.rpgHooks.tick) f(p, dt);
      if (p.level !== S.lastLevel) RPG.onLevel();
      // buffs run on play time: refresh stats when one ends
      S.buffT -= dt;
      if (S.buffT <= 0) {
        S.buffT = 1;
        for (const g in ch.buffs) if (ch.buffs[g].until <= ch.playTime) { const c = R.CONS[ch.buffs[g].id]; delete ch.buffs[g]; PS.UI.toast(c.name + ' has worn off', c.icon); p.recalc(); }
      }
      S.saveT -= dt;
      if (S.saveT <= 0) { S.saveT = 20; if (!G.bot) RPG.saveChar(); }
      S.chalT -= dt;
      if (S.chalT <= 0) { S.chalT = 3; RPG.checkChallenges(); }
      if (G.boss && G.boss.dead) G.boss = null;
    },
    /** the song for where the hero stands */
    song() { const S = PS.G.rpg; return S.dun || S.trial ? 'dungeon' : 'world'; },
    teleport(x, y) {
      const G = PS.G, p = G.player;
      for (const e of G.enemies) if (e.aggro) RPG.deaggro(e);
      const pos = W.freeNear(x, y, p.r);
      PS.FX.portal(p.x, p.y, 60, '#8ad1ff');
      p.x = pos.x; p.y = pos.y; G.cam.x = p.x; G.cam.y = p.y;
      p.inv = Math.max(p.inv, 1.5);
      G.eprojs.length = 0; G.hazards.length = 0;
      PS.FX.portal(p.x, p.y, 60, '#8ad1ff');
      PS.Audio.play('void', { vol: 0.5, pitch: 1.2 });
      G.rpg.campT = 0;
      G.rpg.lastZone = '';
    },
    nearestTown(x, y) {
      const ch = PS.G.rpg.char;
      let best = null, bd = 1e18;
      for (const t of W.towns) { if (!ch.wp[t.id]) continue; const d = U.dist2(x, y, t.x, t.y); if (d < bd) { bd = d; best = t; } }
      return best || W.towns[0];
    },

    /* ------------------------------------------------------------------ levels and experience */
    addXp(v, quiet) {
      const p = PS.G.player;
      if (!(v > 0)) return;
      if (p.level >= R.CAP) { RPG.capXp(v * p.stats.xp); return; }
      p.addXp(v);
      if (!quiet) PS.FX.text(p.x + 20, p.y - 46, '+' + Math.round(v * p.stats.xp) + ' xp', '#c9a3ff');
    },
    /** at the cap, experience fills a cache instead: gold, an item, a Rift Mark */
    capXp(v) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player;
      ch.stats.capXp = (ch.stats.capXp || 0) + v;
      const need = R.xpReq(R.CAP) * 0.5;
      while (ch.stats.capXp >= need) {
        ch.stats.capXp -= need;
        RPG.addMarks(1);
        p.gold += 120;
        RPG.giveItem(I.roll({ il: 44, cls: p.cls.id, minR: 2, mf: (p.stats.m.mf || 0) + 50 }), 'Riftlands Cache');
        PS.UI.toast('Riftlands Cache: 120 gold, a Rift Mark and an item', 'chest');
      }
      p.xp = Math.min(p.xpNext - 1, ch.stats.capXp / need * p.xpNext);
    },
    onLevel() {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      const from = S.lastLevel;
      S.lastLevel = p.level;
      ch.level = p.level;
      if (p.level > from) {
        RPG.syncTalents(p);
        p.recalc();
        p.hp = p.stats.maxHp;
        PS.UI.banner('Level ' + p.level, RPG.levelNote(p.level), 3);
        PS.FX.levelUp(p);
        if (p.level >= R.CAP) { p.xp = 0; PS.UI.toast('Level ' + R.CAP + ': the cap. Experience now fills Riftlands Caches', 'crown'); }
        for (const k of [10, 20, 30, 40]) if (p.level >= k) RPG.essence('lv' + k, R.ESSENCE['lv' + k], 'Reached level ' + k);
        RPG.progress('level', null, 0);
        if (!G.bot) RPG.saveChar();
      }
    },
    levelNote(l) {
      if (l === 5) return 'Sage Liora in Brightwater will teach you a specialisation.';
      if (R.SPEC_LEVELS.includes(l)) return 'Your specialisation grows stronger.';
      if (R.OFF_LEVELS.includes(l)) return 'You learn a talent from another path.';
      if (l === 10) return 'Stablemaster Rook has a mount for you.';
      if (PS.SLOT_LEVELS.skill.includes(l)) return 'A new skill slot opens.';
      if (PS.SLOT_LEVELS.tome.includes(l)) return 'A new tome slot opens.';
      return 'Full health. Choose your reward.';
    },

    /* ------------------------------------------------------------------ kills and loot */
    onKill(e) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      ch.stats.kills = (ch.stats.kills || 0) + 1;
      const lvl = e.lvl || S.ctxLevel;
      // foes far below you give little
      const gap = p.level - lvl;
      const k = gap >= 8 ? 0.1 : gap >= 5 ? 0.35 : gap >= 3 ? 0.75 : gap <= -3 ? 1.25 : 1;
      if (e.rpgXp) RPG.addXp(e.rpgXp * k, e.boss || !e.elite);
      if (e.camp) e.camp.dead++;
      const id = e.foe || e.def.id;
      RPG.progress('kill', id, 1);
      if (e.elite) RPG.progress('elite', S.zone, 1);
      RPG.questDrops(e, id);
      if (e.rare) {
        ch.stats.rares = ch.stats.rares || {};
        ch.stats.rares[e.rare] = (ch.stats.rares[e.rare] || 0) + 1;
        S.rares[e.rare] = ch.playTime + 180;
        RPG.progress('rare', e.rare, 1);
        PS.UI.toast(e.label + ' is slain!', 'trophy');
      }
      RPG.loot(e, lvl);
      if (p.rpgHooks) for (const f of p.rpgHooks.kill) f(p, e);
    },
    /** what a foe drops: gold, items, materials and the odd potion */
    loot(e, lvl) {
      const G = PS.G, S = G.rpg, p = G.player, s = p.stats;
      const mf = s.m.mf || 0, cls = p.cls.id;
      const drop = (kind, val) => PS.Director.pickup(kind, e.x + U.rand(-26, 26), e.y + U.rand(-26, 26), val);
      const il = lvl + (e.elite ? 1 : 0) + (e.boss ? 2 : 0);
      if (e.boss) return; // bosses pay out in bossDied
      if (e.rare) {
        for (let i = 0; i < 8; i++) drop('gold', Math.round(R.mobGold(lvl) * 2.5 * s.gold));
        drop('loot', I.roll({ il: il + 1, cls, minR: 2, mf: mf + 150 }));
        drop('loot', I.roll({ il, cls, minR: 2, mf: mf + 60 }));
        if (Math.random() < 0.5) drop('loot', I.roll({ il, cls: Math.random() < 0.8 ? cls : U.pick(R.CLASSES, Math.random), minR: 1, mf }));
        drop('mat', { id: 'ess' + I.tierOf(lvl), n: 3 });
        drop('mat', { id: 'stone', n: 2 });
        drop('heal', 0);
        return;
      }
      if (e.elite) {
        for (let i = 0; i < 4; i++) drop('gold', Math.round(R.mobGold(lvl) * 1.6 * s.gold));
        drop('loot', I.roll({ il, cls, minR: 1, mf: mf + 40 }));
        if (Math.random() < 0.4) drop('loot', I.roll({ il, cls: Math.random() < 0.75 ? cls : U.pick(R.CLASSES, Math.random), mf }));
        drop('mat', { id: 'ess' + I.tierOf(lvl), n: 1 + (Math.random() < 0.5 ? 1 : 0) });
        if (Math.random() < 0.4) drop('heal', 0);
        return;
      }
      if (Math.random() < 0.38) drop('gold', Math.max(1, Math.round(R.mobGold(lvl) * (0.6 + Math.random() * 0.8) * s.gold)));
      if (Math.random() < 0.075 * (1 + mf / 300)) drop('loot', I.roll({ il, cls: Math.random() < 0.8 ? cls : U.pick(R.CLASSES, Math.random), mf }));
      if (Math.random() < 0.05) drop('mat', { id: 'ess' + I.tierOf(lvl), n: 1 });
      if (Math.random() < 0.025) drop('heal', 0);
      if (Math.random() < 0.012) drop('cons', { id: 'pot' + I.tierOf(lvl), n: 1 });
    },
    /** Director.collect hands every pickup kind it does not know to here */
    collect(k) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      if (k.kind === 'loot') RPG.giveItem(k.val);
      else if (k.kind === 'mat') { RPG.addMat(k.val.id, k.val.n); }
      else if (k.kind === 'qitem') { ch.mats[k.val] = (ch.mats[k.val] || 0) + 1; PS.FX.text(p.x, p.y - 40, R.QITEMS[k.val].name, '#ffd35c'); RPG.progress('collect', k.val, 1); PS.Audio.play('gem', { vol: 0.5, pitch: 1.3 }); }
      else if (k.kind === 'cons') { ch.cons[k.val.id] = (ch.cons[k.val.id] || 0) + k.val.n; PS.FX.text(p.x, p.y - 40, R.CONS[k.val.id].name, '#7dffa0'); PS.Audio.play('gem', { vol: 0.4 }); }
    },
    addMat(id, n, quiet) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      ch.mats[id] = (ch.mats[id] || 0) + n;
      if (!quiet) { const m = R.MATS[id]; PS.FX.text(p.x, p.y - 40, '+' + n + ' ' + m.name, m.color); PS.Audio.play('gem', { vol: 0.35, pitch: 1.1 }); }
    },
    /** an item for the bag: full bags break the newcomer down into dust rather than lose it */
    giveItem(it, why) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      if (!it) return;
      const rar = R.RARITY[it.r];
      if (ch.bag.length >= ch.bagMax) {
        const sv = I.salvage(it);
        for (const k in sv) RPG.addMat(k, sv[k], true);
        PS.UI.toast('Bag full: ' + I.name(it) + ' was salvaged', 'bag');
        return;
      }
      it.isNew = 1;
      ch.bag.push(it);
      PS.FX.text(p.x, p.y - 52, I.name(it), rar.color);
      if (it.r >= 3) {
        PS.UI.toast((why ? why + ': ' : '') + I.name(it), it.u ? 'star' : it.set ? 'armor' : 'gem');
        PS.Audio.play(it.r >= 4 ? 'evolve' : 'chest', { vol: 0.6 });
        PS.FX.rays(p.x, p.y, 120, rar.color, 8, 0.6);
      } else PS.Audio.play('gem', { vol: 0.4, pitch: 0.9 });
      // a clear upgrade goes straight on, if the slot is empty
      const sl = it.sl === 'ring' ? (!ch.eq.ring1 ? 'ring1' : !ch.eq.ring2 ? 'ring2' : null) : it.sl;
      if (sl && !ch.eq[sl] && I.canWear(it, p.cls.id) && I.reqLevel(it) <= p.level) RPG.equip(it, sl);
      if (G.bot) RPG.botGear();
    },
    /** wear an item from the bag (slot is the equip slot: ring1/ring2 for rings) */
    equip(it, slot) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      if (!I.canWear(it, p.cls.id)) return false;
      if (I.reqLevel(it) > p.level) { PS.UI.toast('Requires level ' + I.reqLevel(it), 'lock'); return false; }
      if (!slot) slot = it.sl === 'ring' ? (!ch.eq.ring1 ? 'ring1' : !ch.eq.ring2 ? 'ring2' : (I.score(ch.eq.ring1, p.cls.id) < I.score(ch.eq.ring2, p.cls.id) ? 'ring1' : 'ring2')) : it.sl;
      if (I.slotKey(slot) !== it.sl) return false;
      const i = ch.bag.indexOf(it);
      if (i >= 0) ch.bag.splice(i, 1);
      const old = ch.eq[slot];
      ch.eq[slot] = it;
      delete it.isNew;
      if (old) ch.bag.push(old);
      p.recalc();
      PS.Audio.play('pick', { vol: 0.5 });
      return true;
    },
    unequip(slot) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      const it = ch.eq[slot];
      if (!it || ch.bag.length >= ch.bagMax) return false;
      delete ch.eq[slot];
      ch.bag.push(it);
      p.recalc();
      return true;
    },
    /** the bot (and the "equip best" button) puts on whatever scores higher */
    botGear() {
      const G = PS.G, ch = G.rpg.char, p = G.player, cls = p.cls.id;
      let changed = true, guard = 0;
      while (changed && guard++ < 20) {
        changed = false;
        for (const it of ch.bag.slice()) {
          if (!I.canWear(it, cls) || I.reqLevel(it) > p.level) continue;
          const slots = it.sl === 'ring' ? ['ring1', 'ring2'] : [it.sl];
          for (const sl of slots) {
            const cur = ch.eq[sl];
            if (!cur || I.score(it, cls) > I.score(cur, cls) + 0.5) { RPG.equip(it, sl); changed = true; break; }
          }
          if (changed) break;
        }
      }
    },

    /* ------------------------------------------------------------------ bosses */
    bossDied(e) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char, s = p.stats;
      const mf = s.m.mf || 0, cls = p.cls.id, lvl = e.lvl;
      const drop = (kind, val, spread) => PS.Director.pickup(kind, e.x + U.rand(-(spread || 60), spread || 60), e.y + U.rand(-(spread || 60), spread || 60), val);
      for (let i = 0; i < 12; i++) drop('gold', Math.round(R.mobGold(lvl) * 4 * s.gold));
      drop('heal', 0);
      PS.Audio.music(RPG.song());
      for (const k of G.pickups) k.pull = true;
      const info = S.dunInfo;
      if (e.world) {
        ch.stats.wb = ch.stats.wb || {};
        ch.stats.wb[e.rpgBoss] = (ch.stats.wb[e.rpgBoss] || 0) + 1;
        const wb = W.bosses.find((b) => b.id === e.rpgBoss);
        S.wbAt[e.rpgBoss] = ch.playTime + (wb ? wb.respawn : 900);
        S.wbLive[e.rpgBoss] = null;
        RPG.progress('wb', e.rpgBoss, 1);
        const il = lvl + 2;
        drop('loot', I.roll({ il, cls, minR: 3, mf: mf + 200 }));
        drop('loot', I.roll({ il, cls, minR: 2, mf: mf + 100 }));
        if (Math.random() < 0.35) drop('loot', I.roll({ il, cls, r: 4 }));
        if (Math.random() < 0.3) drop('loot', I.make({ set: U.pick(['sevenwinds', 'kaldor', 'treasure'], Math.random), il, cls }));
        if (lvl >= 40 && Math.random() < 0.5) drop('loot', RPG.riftSetPiece(il));
        drop('mat', { id: 'crystal', n: 2 });
        drop('mat', { id: 'ess' + I.tierOf(lvl), n: 6 });
        RPG.addMarks(5);
        PS.UI.banner(e.def.name + ' is slain', 'A world boss falls. It will rise again in time.', 5);
        return;
      }
      if (info && e === info.bossE) RPG.dungeonCleared(e);
      if (S.trial) RPG.trialBossDown(e);
    },
    /** a piece of the class's six-piece rift set, for a random spec */
    riftSetPiece(il, spec) {
      const cls = PS.G.player.cls.id;
      const pool = R.SETS.filter((st) => st.cls === cls && st.tier === 'rift' && (spec === undefined || st.spec === spec));
      return I.make({ set: U.pick(pool, Math.random).id, il, cls });
    },
    dungeonSetPiece(il, spec) {
      const cls = PS.G.player.cls.id;
      const pool = R.SETS.filter((st) => st.cls === cls && st.tier === 'dungeon' && (spec === undefined || st.spec === spec));
      return I.make({ set: U.pick(pool, Math.random).id, il, cls });
    },

    /* ------------------------------------------------------------------ dungeons */
    /** mode: 'normal' | 'heroic' | 'key' */
    enterDungeon(id, mode) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char, def = R.DUNGEONS[id];
      if (S.dun) return;
      RPG.dismount();
      const ent = W.entrances.find((e) => e.id === id);
      S.dunReturn = { x: ent.x, y: ent.y + 120 };
      const key = mode === 'key' ? ch.dung.key : 0;
      const lvl = mode === 'normal' ? def.lvl : R.HEROIC_LVL;
      const early = U.clamp((lvl - 6) / 14, 0, 1); // the first normal dungeons go a little easier on a new hero
      ch.stats.dunRuns = (ch.stats.dunRuns || 0) + 1;
      RPG.clearWorld();
      const dun = W.genDungeon(id + ':' + ch.stats.dunRuns, 'dungeon');
      S.dun = dun;
      S.dunInfo = { id, def, mode, key, lvl, t: 0, woke: {}, bossE: null, done: false, chest: null, portal: null, hpK: mode === 'key' ? R.keyHp(key) : mode === 'heroic' ? 1.15 : 1, dmgK: mode === 'key' ? R.keyDmg(key) : mode === 'heroic' ? 1.1 : 0.8 + 0.2 * early, bossK: mode === 'normal' ? 0.6 + 0.3 * early : 1.1, hitAtBoss: 0 };
      const rnd = PS.RNG.make('riftlands/pop/' + id + ch.stats.dunRuns);
      const info = S.dunInfo;
      dun.rooms.forEach((room, ri) => {
        if (room.type === 'fight') {
          const n = 4 + Math.floor(rnd() * 3) + (ri >= 4 ? 1 : 0);
          const elite = ri >= 2 && rnd() < 0.5 ? (rnd() * n) | 0 : -1;
          for (let i = 0; i < n; i++) {
            const pt = W.roomPoint(dun, room, rnd);
            RPG.spawnFoe(def.foes[(rnd() * def.foes.length) | 0], pt.x, pt.y, lvl, { room: ri, elite: i === elite, hp: info.hpK, dmg: info.dmgK, home: pt });
          }
        } else if (room.type === 'mini') {
          const c = { x: room.cx * W.T, y: room.cy * W.T };
          RPG.spawnFoe(def.mini.foe, c.x, c.y, lvl + 1, { room: ri, elite: true, affixes: U.shuffle(PS.Data.AFFIX_IDS.slice(), Math.random).slice(0, mode === 'normal' ? 1 : 2), hp: 1.8 * info.hpK, dmg: info.dmgK * 0.8, name: def.mini.name, xp: 2, home: c }).mini = true;
          for (let i = 0; i < 3; i++) { const pt = W.roomPoint(dun, room, rnd); RPG.spawnFoe(def.foes[(rnd() * def.foes.length) | 0], pt.x, pt.y, lvl, { room: ri, hp: info.hpK, dmg: info.dmgK, home: pt }); }
        } else if (room.type === 'treasure') {
          info.chest = { x: room.cx * W.T, y: room.cy * W.T, open: false, kind: 'treasure' };
        }
      });
      p.x = dun.start.x; p.y = dun.start.y; G.cam.x = p.x; G.cam.y = p.y;
      p.inv = 2;
      PS.UI.banner(def.name, (mode === 'key' ? 'Keystone +' + key + ': beat the clock' : mode === 'heroic' ? 'Heroic' : 'Level ' + def.lvl) + '. Find and defeat ' + R.BOSSES[def.boss].name + '.', 4);
      PS.Audio.music('dungeon');
      PS.Audio.play('void', { vol: 0.6, pitch: 0.7 });
    },
    leaveDungeon() {
      const G = PS.G, S = G.rpg, p = G.player;
      if (!S.dun) return;
      const back = S.dunReturn;
      RPG.clearWorld();
      S.dun = null; S.dunInfo = null;
      G.boss = null;
      const pos = W.freeNear(back.x, back.y, p.r);
      p.x = pos.x; p.y = pos.y; G.cam.x = p.x; G.cam.y = p.y;
      p.inv = 2;
      S.lastZone = '';
      PS.Audio.music('world');
      if (!G.bot) RPG.saveChar();
    },
    /** remove every enemy and everything in flight, quietly */
    clearWorld() {
      const G = PS.G, S = G.rpg;
      for (const e of G.enemies) e.dead = true;
      G.enemies.length = 0;
      G.eprojs.length = 0; G.hazards.length = 0; G.projs.length = 0; G.zones.length = 0; G.strikes.length = 0; G.minions.length = 0;
      G.pickups = G.pickups.filter((k) => k.kind !== 'xp');
      G.boss = null;
      for (const c of W.camps) { c.alive = []; c.spawned = false; c.at = 0; }
      for (const k in S.rareLive) S.rareLive[k] = null;
      for (const k in S.wbLive) S.wbLive[k] = null;
      S.defend = null;
    },
    /** every enemy in a room joins the fight together */
    wakeRoom(ri) {
      const G = PS.G, S = G.rpg, info = S.dunInfo;
      if (!info || info.woke[ri]) return;
      info.woke[ri] = true;
      for (const e of G.enemies) if (e.room === ri && !e.aggro) { e.aggro = true; e.returning = false; }
    },
    updateDungeon(dt) {
      const G = PS.G, S = G.rpg, p = G.player, dun = S.dun, info = S.dunInfo;
      if (!info) return;
      if (!info.done) info.t += dt;
      // corridors: flow field toward the hero for enemies that lost sight of them
      S.flowT -= dt;
      if (S.flowT <= 0) { S.flowT = 0.2; W.dunFlow(dun, p.x, p.y); }
      // never leave the hero inside the rock (a dash, a blink or a shove can end there)
      const htx = Math.floor(p.x / W.T), hty = Math.floor(p.y / W.T);
      if (W.dunSolid(dun, htx, hty)) { const q = W.dunFree(dun, htx, hty, 8, dun.sealed ? (x, y) => { const k = W.roomAt(dun, x, y); return k >= 0 && dun.rooms[k].type === 'boss'; } : null); if (q) { p.x = q.x; p.y = q.y; } }
      const ri = W.roomAt(dun, p.x, p.y);
      if (ri >= 0) {
        const room = dun.rooms[ri];
        if (room.type !== 'boss') RPG.wakeRoom(ri);
        else if (!info.bossE && !info.done) {
          // the doors slam shut behind you
          dun.sealed = true;
          const c = { x: room.cx * W.T, y: (room.cy - 1) * W.T };
          info.hitAtBoss = G.dmgTaken;
          info.bossE = RPG.spawnBoss(info.def.boss, c.x, c.y, info.lvl + (info.mode === 'normal' ? 0 : 0), info.bossK * info.hpK, { dmg: info.dmgK, dungeon: true });
          PS.Audio.play('bigExplode', { vol: 0.5, pitch: 0.6 });
          PS.FX.shake(8);
        }
      }
      if (info.bossE && info.bossE.dead && !info.done && G.enemies.every((e) => e.dead || e.boss)) { /* handled in bossDied */ }
    },
    dungeonCleared(e) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char, info = S.dunInfo, dun = S.dun;
      info.done = true;
      dun.sealed = false;
      for (const x of G.enemies) if (!x.boss) x.dead = true;
      const id = info.id, mode = info.mode, first = !ch.dung.cleared[id];
      ch.dung.cleared[id] = (ch.dung.cleared[id] || 0) + 1;
      RPG.progress('dungeon', id, 1);
      const flawless = G.dmgTaken === info.hitAtBoss;
      if (flawless) ch.stats.flawless = (ch.stats.flawless || 0) + 1;
      // the spoils
      const mf = p.stats.m.mf || 0, cls = p.cls.id;
      const il = mode === 'normal' ? info.def.lvl + 2 : 44 + (mode === 'key' ? 2 * info.key : 0);
      const loot = [];
      loot.push(I.roll({ il, cls, minR: 2, mf: mf + 80 }));
      loot.push(I.roll({ il, cls, minR: 2, mf: mf + 40 }));
      if (mode !== 'normal') loot.push(I.roll({ il, cls, minR: 3, mf: mf + 60 }));
      if (first || Math.random() < (mode === 'normal' ? 0.4 : 0.6)) loot.push(RPG.dungeonSetPiece(il));
      if (mode !== 'normal' && Math.random() < (mode === 'key' ? 0.35 + info.key * 0.02 : 0.25)) loot.push(RPG.riftSetPiece(il));
      if (id === 'throne' && (first || Math.random() < 0.35)) loot.push(RPG.riftSetPiece(il));
      if (Math.random() < (mode === 'normal' ? 0.03 : mode === 'heroic' ? 0.08 : 0.1 + info.key * 0.01)) loot.push(I.roll({ il, cls, r: 4 }));
      for (const it of loot) PS.Director.pickup('loot', e.x + U.rand(-70, 70), e.y + U.rand(-70, 70), it);
      PS.Director.pickup('mat', e.x, e.y + 40, { id: 'ess' + I.tierOf(info.lvl), n: 4 });
      PS.Director.pickup('mat', e.x + 30, e.y + 40, { id: 'stone', n: 3 });
      if (mode !== 'normal') PS.Director.pickup('mat', e.x - 30, e.y + 40, { id: 'crystal', n: 1 + (mode === 'key' ? Math.floor(info.key / 4) : 0) });
      let sub = 'The way out is open.';
      if (mode === 'heroic') { ch.dung.heroic++; RPG.addMarks(6); RPG.progress('heroic', id, 1); if (!ch.dung.key) { ch.dung.key = 2; sub = 'You found a Keystone (+2). Warden Morrow explains them.'; } RPG.essence('heroic', R.ESSENCE.heroic, 'First Heroic clear'); }
      if (mode === 'key') {
        const inTime = info.t <= R.KEY_TIME;
        RPG.addMarks(6 + info.key);
        if (inTime) { ch.dung.bestKey = Math.max(ch.dung.bestKey, info.key); ch.dung.key = Math.min(R.KEY_MAX, info.key + 1); sub = 'In time! Your keystone rises to +' + ch.dung.key + '.'; RPG.progress('key', null, 0); }
        else sub = 'Too slow: the keystone stays at +' + ch.dung.key + '.';
      }
      if (first) RPG.essence('d_' + id, id === 'throne' ? R.ESSENCE.throne : R.ESSENCE.dung, 'First clear of ' + info.def.name);
      info.portal = { x: e.x, y: e.y + 90 };
      PS.UI.banner(info.def.name + ' cleared', (flawless ? 'Flawless! ' : '') + sub, 5);
      PS.Audio.play('evolve');
      if (!G.bot) RPG.saveChar();
    },

    /* ------------------------------------------------------------------ the proving grounds */
    startTrial(id) {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      if (S.dun) return;
      RPG.dismount();
      S.dunReturn = { x: p.x, y: p.y };
      RPG.clearWorld();
      const dun = W.genDungeon('arena:' + id, 'arena');
      S.dun = dun;
      S.trial = { id, def: R.TRIALS[id], t: 0, n: 0, spawnT: 2, lvl: Math.max(5, p.level), cur: null, done: false, order: U.shuffle(['grimtusk', 'vexara', 'ankhareth', 'isolde', 'ignara', 'veyra'], Math.random).slice(0, 2) };
      p.x = dun.start.x; p.y = dun.start.y; G.cam.x = p.x; G.cam.y = p.y; p.inv = 2;
      p.hp = p.stats.maxHp;
      PS.UI.banner(S.trial.def.name, S.trial.def.text, 4);
      PS.Audio.music('dungeon');
      void ch;
    },
    updateTrial(dt) {
      const G = PS.G, S = G.rpg, T = S.trial, p = G.player, dun = S.dun;
      if (T.done) return;
      T.t += dt;
      const room = dun.rooms[0];
      const rp = () => W.roomPoint(dun, room, Math.random, 2);
      const foes = R.ZONES[RPG.zoneForLevel(T.lvl)].areas.flatMap((a) => a.foes);
      if (T.id === 'endurance') {
        T.spawnT -= dt;
        if (T.spawnT <= 0 && G.enemies.length < 40) {
          T.spawnT = Math.max(1.2, 3.2 - T.t * 0.025);
          const n = 2 + Math.floor(T.t / 20);
          for (let i = 0; i < n; i++) { const pt = rp(); RPG.spawnFoe(U.pick(foes, Math.random), pt.x, pt.y, T.lvl, { aggro: true, elite: Math.random() < 0.04 + T.t * 0.001 }); }
        }
        if (T.t >= T.def.time) RPG.trialWon();
      } else if (T.id === 'champions') {
        if (!T.cur || T.cur.dead) {
          if (T.cur && T.cur.dead) T.n++;
          if (T.n >= T.def.count) { RPG.trialWon(); return; }
          const pt = rp();
          T.cur = RPG.spawnFoe(U.pick(foes, Math.random), pt.x, pt.y, T.lvl + 1, { aggro: true, elite: true, affixes: U.shuffle(PS.Data.AFFIX_IDS.slice(), Math.random).slice(0, 2 + (T.n >= 3 ? 1 : 0)), hp: 1.6 + T.n * 0.25, xp: 1.5 });
          PS.UI.toast('Champion ' + (T.n + 1) + ' of ' + T.def.count + ': ' + T.cur.label, 'skull');
        }
      } else if (T.id === 'lords') {
        if (!T.cur) {
          if (T.n >= 2) { RPG.trialWon(); return; }
          const c = { x: room.cx * W.T, y: room.cy * W.T };
          T.cur = RPG.spawnBoss(T.order[T.n], c.x, c.y, T.lvl, 0.55 + T.n * 0.15, {});
        }
      }
    },
    trialBossDown(e) {
      const T = PS.G.rpg.trial;
      if (T && T.cur === e) { T.n++; T.cur = null; }
    },
    trialWon() {
      const G = PS.G, S = G.rpg, T = S.trial, ch = S.char, p = G.player;
      T.done = true;
      for (const e of G.enemies) e.dead = true;
      const first = !ch.trials[T.id];
      ch.trials[T.id] = (ch.trials[T.id] || 0) + 1;
      const marks = first ? T.def.marks : T.def.repeat;
      RPG.addMarks(marks);
      RPG.giveItem(I.roll({ il: p.level + 2, cls: p.cls.id, minR: 2, mf: (p.stats.m.mf || 0) + 100 }), 'Trial reward');
      p.gold += 40 + p.level * 6;
      PS.UI.banner(T.def.name + ' won', '+' + marks + ' Rift Marks' + (first ? ' (first victory)' : '') + '. Step into the portal to leave.', 5);
      PS.Audio.play('evolve');
      S.trialPortal = { x: S.dun.start.x, y: S.dun.start.y };
    },
    leaveTrial(failed) {
      const G = PS.G, S = G.rpg, p = G.player;
      const back = S.dunReturn;
      RPG.clearWorld();
      S.dun = null; S.trial = null; S.trialPortal = null;
      const pos = W.freeNear(back.x, back.y, p.r);
      p.x = pos.x; p.y = pos.y; G.cam.x = p.x; G.cam.y = p.y; p.inv = 2;
      PS.Audio.music('world');
      if (failed) PS.UI.toast('Trial failed', 'skull');
    },
    zoneForLevel(l) {
      for (const k of ['V', 'M', 'D', 'F', 'C', 'R']) if (l <= R.ZONES[k].lvl[1]) return k;
      return 'R';
    },

    /* ------------------------------------------------------------------ defend events (quests) */
    updateDefend(dt) {
      const G = PS.G, S = G.rpg, D = S.defend, p = G.player;
      const a = R.AREAS[D.area];
      const inside = U.dist2(p.x, p.y, a.at[0], a.at[1]) < (a.r + 200) * (a.r + 200);
      if (!inside) { if (!D.warned) { D.warned = true; PS.UI.toast('Return to ' + a.name + ' to keep holding', 'flag'); } return; }
      D.warned = false;
      D.t += dt;
      D.waveT -= dt;
      if (D.waveT <= 0 && G.enemies.filter((e) => !e.dead && e.defend).length < 14) {
        D.waveT = 5.5;
        const n = 3 + Math.floor(D.t / 15);
        const lvl = Math.max(a.lvl[1], 1);
        for (let i = 0; i < n; i++) {
          const ang = U.rnd() * 6.28, pos = W.freeNear(p.x + Math.cos(ang) * 470, p.y + Math.sin(ang) * 470, 20);
          const e = RPG.spawnFoe(U.pick(a.foes, Math.random), pos.x, pos.y, lvl, { aggro: true, home: { x: a.at[0], y: a.at[1] }, elite: i === 0 && D.t > D.dur * 0.6 && Math.random() < 0.5 });
          if (e) e.defend = true;
        }
      }
      if (D.t >= D.dur) {
        S.defend = null;
        RPG.progress('defend', D.area, 1);
        PS.UI.banner('Held!', a.name + ' is safe.', 3);
        PS.Audio.play('evolve');
      }
    },

    /* ------------------------------------------------------------------ death */
    playerDied() {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      if (S.deadT > 0) return;
      p.hp = 0;
      S.deadT = 3.2;
      RPG.dismount();
      S.channel = null; S.fish = null; S.hearth = null;
      ch.stats.deaths = (ch.stats.deaths || 0) + 1;
      const lost = S.trial ? 0 : Math.floor(p.gold * 0.05);
      p.gold -= lost;
      PS.Audio.play('death');
      PS.FX.flash('#ff2846', 0.45);
      PS.FX.heroDeath(p);
      PS.UI.banner('You have fallen', (lost ? 'You dropped ' + lost + ' gold. ' : '') + (S.trial ? 'The trial is lost.' : S.dun ? 'You will wake at the dungeon entrance.' : 'You will wake at the nearest waypoint.'), 3);
      for (const e of G.enemies) if (!e.boss) RPG.deaggro(e);
      if (S.defend) S.defend.t = Math.max(0, S.defend.t - 15);
    },
    respawn() {
      const G = PS.G, S = G.rpg, p = G.player;
      G.eprojs.length = 0; G.hazards.length = 0;
      p.revivesUsed = 0; p.reborn = false;
      if (S.trial) { RPG.leaveTrial(true); }
      else if (S.dun) {
        // a boss fight resets: the boss leaves, and waits for you to come back through the doors
        const info = S.dunInfo;
        if (info.bossE && !info.bossE.dead) { info.bossE.dead = true; info.bossE = null; G.boss = null; S.dun.sealed = false; PS.Audio.music('dungeon'); }
        p.x = S.dun.start.x; p.y = S.dun.start.y;
      } else {
        const t = RPG.nearestTown(p.x, p.y);
        const pos = W.freeNear(t.x, t.y + 70, p.r);
        p.x = pos.x; p.y = pos.y;
        for (const k in S.wbLive) { const b = S.wbLive[k]; if (b && !b.dead) { b.dead = true; S.wbLive[k] = null; } }
        G.boss = null;
        PS.Audio.music('world');
      }
      G.cam.x = p.x; G.cam.y = p.y;
      p.hp = p.stats.maxHp;
      p.inv = 3;
      S.campT = 0;
      PS.FX.portal(p.x, p.y, 70, '#ffd06b');
      PS.Audio.play('revive');
    },

    /* ------------------------------------------------------------------ the mount */
    toggleMount() {
      const G = PS.G, S = G.rpg, ch = S.char;
      if (S.mounted) { RPG.dismount(); return; }
      if (!ch.mount) { PS.UI.toast('You have no mount yet. Stablemaster Rook in Brightwater can help at level 10', 'horse'); return; }
      if (S.dun) { PS.UI.toast('No mounts indoors', 'horse'); return; }
      if (!S.calm) { PS.UI.toast('You cannot mount while in combat', 'horse'); return; }
      S.mounted = true;
      PS.Audio.play('dash', { vol: 0.5, pitch: 0.6 });
      PS.FX.puff(G.player.x, G.player.y, '#c8a070', 10);
    },
    dismount() { const S = PS.G.rpg; if (S.mounted) { S.mounted = false; PS.FX.puff(PS.G.player.x, PS.G.player.y, '#c8a070', 8); } },
    hearth() {
      const G = PS.G, S = G.rpg, ch = S.char;
      if (S.dun) { PS.UI.toast('Leave the dungeon first', 'house'); return; }
      if ((ch.stats.hearthAt || 0) > ch.playTime) { PS.UI.toast('Hearthstone ready in ' + Math.ceil(ch.stats.hearthAt - ch.playTime) + 's', 'house'); return; }
      if (!S.calm) { PS.UI.toast('Not while in combat', 'house'); return; }
      const t = RPG.nearestTown(G.player.x, G.player.y);
      S.hearth = { t: 0, dur: 3, town: t };
      PS.UI.toast('Channelling your hearthstone to ' + t.name + '... hold still', 'house');
    },

    /* ------------------------------------------------------------------ effects for set bonuses and legendaries */
    fx: {
      ready(p, key, cd) { const S = PS.G.rpg, t = PS.G.time; if ((S.cds[key] || -1e9) > t) return false; S.cds[key] = t + cd; return true; },
      stack(p, key, max, dur) { const S = PS.G.rpg, st = S.stacks[key] || (S.stacks[key] = { n: 0, until: 0 }); if (st.until < PS.G.time) st.n = 0; st.n = Math.min(max, st.n + 1); st.until = PS.G.time + dur; },
      stacks(p, key) { const st = PS.G.rpg.stacks[key]; return st && st.until >= PS.G.time ? st.n : 0; },
      buff(p, key, dur) { PS.G.rpg.bufs[key] = PS.G.time + dur; },
      has(p, key) { return (PS.G.rpg.bufs[key] || 0) > PS.G.time; },
      count(p, key, n) { const S = PS.G.rpg; S.counts[key] = (S.counts[key] || 0) + 1; if (S.counts[key] >= n) { S.counts[key] = 0; return true; } return false; },
      nova(x, y, r, mult, el, color, src, o) {
        const C = PS.Combat, rr = r * PS.G.player.stats.area;
        PS.FX.ring(x, y, rr, color, 0.35);
        PS.FX.flare(x, y, rr * 0.6, color, 0.25);
        C.aoe(x, y, rr, C.power(el) * mult, Object.assign({ el, src, knock: 160, noProc: true }, o || {}));
      },
      chain(p, mult, n) {
        const C = PS.Combat, first = C.nearest(p.x, p.y, 420);
        if (!first) return;
        C.chain(p.x, p.y, first, C.power('storm') * mult, n - 1, 260, { src: 'Thunder', noProc: true, el: 'storm', shock: 1 });
        PS.Audio.play('thunder', { vol: 0.3 });
      },
      meteorAt(p, mult) {
        const C = PS.Combat, e = C.randomEnemy(520);
        if (!e) return;
        C.strike({ x: e.x, y: e.y, r: 95 * p.stats.area, delay: 0.7, dmg: C.power('fire') * mult, el: 'fire', src: 'Meteor', kind: 'meteor', color: '#ff7a3d' });
      },
      meteors(p, n, spread, delay) {
        const C = PS.Combat, at = p.abilityPoint();
        for (let i = 0; i < n; i++) {
          const a = (i / Math.max(1, n)) * 6.28, x = at.x + Math.cos(a) * (spread || 0) * (n > 1 ? 1 : 0), y = at.y + Math.sin(a) * (spread || 0) * (n > 1 ? 1 : 0);
          C.strike({ x, y, r: 110 * p.stats.area, delay: 0.6 + (delay || 0) * 0.4 + i * 0.12, dmg: PS.Data.abilityDmg(p, 30, 'fire'), el: 'fire', src: 'Cataclysm', kind: 'meteor', color: '#ff7a3d' });
        }
      },
      fireballs(p, n, mult) {
        const C = PS.Combat;
        for (let i = 0; i < n; i++) {
          const e = C.randomEnemy(480);
          if (!e) return;
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          C.proj({ x: p.x, y: p.y, ang: a + (i - 1) * 0.12, speed: 520, dmg: C.power('fire') * mult, el: 'fire', src: 'Sunforge', r: 9, life: 1.4, kind: 'fireball', color: '#ff9a4d', explode: 60 * p.stats.area });
        }
      },
      fan(p, n, mult) {
        const C = PS.Combat, e = C.nearest(p.x, p.y, 480);
        const a0 = e ? Math.atan2(e.y - p.y, e.x - p.x) : p.aim;
        for (let i = 0; i < n; i++) C.proj({ x: p.x, y: p.y, ang: a0 + (i - (n - 1) / 2) * 0.16, speed: 720, dmg: C.power('steel') * mult, el: 'steel', src: 'Hailstorm', r: 5, life: 1, kind: 'arrow', color: '#e8eeff', pierce: 1 });
      },
      arrowRing(p, n, mult) {
        const C = PS.Combat;
        for (let i = 0; i < n; i++) C.proj({ x: p.x, y: p.y, ang: (i / n) * 6.28, speed: 680, dmg: C.power('steel') * mult, el: 'steel', src: 'Eagle Volley', r: 5, life: 1.1, kind: 'arrow', color: '#ffe9a8', pierce: 3 });
        PS.Audio.play('crit', { vol: 0.4 });
      },
      swordRain(p, n, mult) {
        const C = PS.Combat;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.28, d = 120 + (i % 2) * 60;
          C.strike({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 80 * p.stats.area, delay: 0.35 + i * 0.12, dmg: C.power('steel') * mult, el: 'steel', src: 'Conqueror\'s Blades', kind: 'spike', color: '#e8eeff' });
        }
      },
      cloud(p, mult) {
        const C = PS.Combat, at = p.abilityPoint();
        C.zone({ x: at.x, y: at.y, r: 120 * p.stats.area, life: 4, tick: 0.5, dmg: C.power('venom') * mult * 0.25, el: 'venom', src: 'Toxic Cloud', kind: 'poison', color: '#8fe04a', opts: { poison: 1 } });
      },
      bladeStorm(p) {
        const C = PS.Combat;
        C.zone({ x: p.x, y: p.y, r: 95 * p.stats.area, life: 2.2, tick: 0.25, dmg: C.power('steel') * 0.6, el: 'steel', src: 'Stormstride', kind: 'arrows', color: '#bfe6ff' });
      },
      rupture(p, mult) {
        const C = PS.Combat, e = C.clusterPoint(480);
        if (!e) return;
        C.implode(e.x, e.y, 170, C.power('void') * mult);
      },
    },
  };

  PS.RPG = RPG;
  // the Riftlands' foes join the roster: each borrows a horde type's body and behaviour under its own name and colour
  for (const f of R.FOE_LIST) {
    const base = PS.Enemies.DEFS[f.art];
    PS.Enemies.EXTRA[f.id] = Object.assign({}, base, f, { id: f.id, sprite: f.id, note: '' });
  }
})();
