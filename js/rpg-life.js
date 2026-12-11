/* POWERSCALING — Riftlands Saga: life in the Riftlands. Quests and bounties, gathering, fishing and crafting, vendors,
   the smith's enhancement, consumables, fast travel, what the interact key reaches, and the event's challenges, Rift
   Marks and Essence. Attached to PS.RPG (rpg.js). */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData, W = PS.RPGWorld, I = PS.RPGItems, U = PS.U, RPG = PS.RPG;

  const objTarget = (o) => (o.n && o.t !== 'level' && o.t !== 'key' ? o.n : 1);

  Object.assign(RPG, {
    /* ------------------------------------------------------------------ quests */
    questState(id) {
      const ch = PS.G.rpg.char;
      if (ch.quests.done[id]) return 'done';
      if (ch.quests.active[id]) return RPG.questComplete(id) ? 'ready' : 'active';
      const q = R.QUEST_BY_ID[id];
      if (q.req.some((r) => !ch.quests.done[r])) return 'locked';
      if (ch.level < q.lvl - 3 || (q.minLevel && ch.level < q.minLevel)) return 'low';
      return 'available';
    },
    questComplete(id) {
      const ch = PS.G.rpg.char, q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
      if (!a) return false;
      return q.obj.every((o, i) => a.p[i] >= objTarget(o));
    },
    objText(q, i) {
      const o = q.obj[i], a = PS.G.rpg.char.quests.active[q.id];
      const have = a ? Math.min(a.p[i], objTarget(o)) : 0, need = objTarget(o);
      const cnt = need > 1 ? ` ${have}/${need}` : have >= need && a ? ' ✓' : '';
      const foe = (id) => (PS.Enemies.EXTRA[id] || PS.Enemies.DEFS[id] || { name: id }).name;
      switch (o.t) {
        case 'kill': return `Slay ${foe(o.foe)}s` + cnt;
        case 'collect': return `${R.QITEMS[o.item].name}s` + cnt;
        case 'gather': return `Gather ${R.MATS[o.mat].name}` + cnt;
        case 'explore': return `Explore ${R.AREAS[o.area].name}` + cnt;
        case 'use': return `${({ beacon: 'Light the beacons', tablet: 'Read the tablets', brazier: 'Light the braziers', seal: 'Activate the rift seals' })[o.obj]}` + cnt;
        case 'rare': return `Slay ${R.RARES.find((r) => r.id === o.rare).name}` + cnt;
        case 'dungeon': return `Clear ${R.DUNGEONS[o.d].name}` + cnt;
        case 'defend': return `Hold ${R.AREAS[o.area].name} for ${o.dur}s` + cnt;
        case 'fish': return 'Catch fish' + cnt;
        case 'craft': return 'Craft anything' + cnt;
        case 'spec': return 'Choose a specialisation' + cnt;
        case 'level': return `Reach level ${o.n}` + cnt;
        case 'talk': return `Speak with ${R.NPCS[o.npc].name}` + cnt;
        case 'wb': return `Slay ${R.BOSSES[o.boss].name}` + cnt;
        case 'heroic': return 'Clear any dungeon on Heroic' + cnt;
        case 'key': return `Beat a +${o.n} keystone in time` + cnt;
      }
      return o.t;
    },
    /** where a quest objective points, for the map and the tracker arrow */
    objTarget(q, i) {
      const o = q.obj[i];
      const area = (id) => { const a = R.AREAS[id]; return { x: a.at[0], y: a.at[1] }; };
      const foeArea = (foe) => { for (const id in R.AREAS) if (R.AREAS[id].foes.includes(foe)) { const a = R.AREAS[id]; if (PS.G.player.level >= a.lvl[0] - 4) return { x: a.at[0], y: a.at[1] }; } for (const id in R.AREAS) if (R.AREAS[id].foes.includes(foe)) return area(id); return null; };
      switch (o.t) {
        case 'kill': return foeArea(o.foe);
        case 'collect': return foeArea(o.from[0]);
        case 'explore': case 'defend': return area(o.area);
        case 'use': { const used = (PS.G.rpg.char.quests.active[q.id] || { used: [] }).used; const ob = W.objects.find((x) => x.kind === o.obj && !used.includes(x.id)); return ob ? { x: ob.x, y: ob.y } : null; }
        case 'rare': { const r = R.RARES.find((x) => x.id === o.rare); return area(r.area); }
        case 'dungeon': { const e = W.entrances.find((x) => x.id === o.d); return { x: e.x, y: e.y }; }
        case 'wb': { const b = W.bosses.find((x) => x.id === o.boss); return { x: b.x, y: b.y }; }
        case 'talk': { const n = R.NPCS[o.npc], t = R.TOWNS[n.town]; return { x: t.at[0] + n.d[0], y: t.at[1] + n.d[1] }; }
        case 'gather': { const tier = R.MATS[o.mat].tier, kind = R.MATS[o.mat].kind; const p = PS.G.player; let best = null, bd = 1e18; for (const n of W.nodes) if (n.tier === tier && n.kind === kind) { const d = U.dist2(p.x, p.y, n.x, n.y); if (d < bd) { bd = d; best = n; } } return best ? { x: best.x, y: best.y } : null; }
        case 'fish': { const p = PS.G.player; let best = null, bd = 1e18; for (const n of W.spots) { const d = U.dist2(p.x, p.y, n.x, n.y); if (d < bd) { bd = d; best = n; } } return best ? { x: best.x, y: best.y } : null; }
        case 'spec': { const t = R.TOWNS.brightwater.at, n = R.NPCS.liora; return { x: t[0] + n.d[0], y: t[1] + n.d[1] }; }
      }
      return null;
    },
    npcPos(id) { const n = R.NPCS[id], t = R.TOWNS[n.town]; return { x: t.at[0] + n.d[0], y: t.at[1] + n.d[1] }; },
    acceptQuest(id) {
      const G = PS.G, ch = G.rpg.char, q = R.QUEST_BY_ID[id];
      if (RPG.questState(id) !== 'available') return false;
      ch.quests.active[id] = { p: q.obj.map(() => 0), used: [] };
      PS.UI.toast('Quest accepted: ' + q.name, 'scroll');
      PS.Audio.play('pick', { vol: 0.5 });
      RPG.progress('level', null, 0);
      RPG.progress('spec', null, 0);
      RPG.progress('key', null, 0);
      // quests that ask you to talk to someone else are satisfied the moment you reach them
      return true;
    },
    /** advance every active quest objective of this type */
    progress(type, key, n) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player;
      for (const id in ch.quests.active) {
        const q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
        const was = RPG.questComplete(id);
        q.obj.forEach((o, i) => {
          if (o.t !== type) return;
          const need = objTarget(o);
          if (a.p[i] >= need) return;
          let hit = false;
          switch (type) {
            case 'kill': hit = o.foe === key; break;
            case 'collect': hit = o.item === key; break;
            case 'gather': hit = o.mat === key; break;
            case 'explore': hit = o.area === key; break;
            case 'rare': hit = o.rare === key; break;
            case 'dungeon': hit = o.d === key; break;
            case 'defend': hit = o.area === key; break;
            case 'wb': hit = o.boss === key; break;
            case 'fish': case 'craft': case 'heroic': hit = true; break;
            case 'talk': hit = o.npc === key; break;
            case 'use': hit = o.obj === key; break;
            case 'spec': if (ch.spec >= 0) { a.p[i] = 1; } return;
            case 'level': if (p.level >= o.n) a.p[i] = 1; return;
            case 'key': if ((ch.dung.bestKey || 0) >= o.n) a.p[i] = 1; return;
          }
          if (hit) a.p[i] = Math.min(need, a.p[i] + n);
        });
        if (!was && RPG.questComplete(id)) {
          const turn = R.NPCS[q.turnIn];
          PS.UI.toast(`${q.name}: complete. Return to ${turn.name}`, 'check');
          PS.Audio.play('shrine', { vol: 0.6, pitch: 1.2 });
        }
      }
      // bounties count kills, gathering and elites the same way
      if (type === 'kill' || type === 'gather' || type === 'elite') RPG.bountyProgress(type, key, n);
    },
    /** quest items: only while a quest wants them */
    questDrops(e, foe) {
      const ch = PS.G.rpg.char;
      for (const id in ch.quests.active) {
        const q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
        q.obj.forEach((o, i) => {
          if (o.t === 'collect' && o.from.includes(foe) && a.p[i] < o.n && Math.random() < o.chance) PS.Director.pickup('qitem', e.x, e.y, o.item);
        });
      }
    },
    questXp(q) { return Math.round(R.xpReq(q.lvl) * 0.16); },
    questGold(q) { return Math.round(8 + q.lvl * 3 + q.lvl * q.lvl * 0.7); },
    /** the three items a quest offers to choose from (made once, when the turn-in opens) */
    questChoices(q) {
      const S = PS.G.rpg, p = PS.G.player;
      if (S.offer && S.offer.q === q.id) return S.offer.items;
      const cls = p.cls.id, used = new Set(), items = [];
      const slots = U.shuffle(['weapon', 'offhand', 'head', 'shoulders', 'chest', 'hands', 'legs', 'feet', 'neck', 'ring', 'trinket'], Math.random);
      for (const sl of slots) {
        if (items.length >= 3) break;
        if (used.has(sl)) continue;
        used.add(sl);
        const x = Math.random(), r = x < 0.06 ? 3 : x < 0.42 ? 2 : 1;
        items.push(I.make({ r, il: q.lvl + 1, cls, slot: sl }));
      }
      S.offer = { q: q.id, items };
      return items;
    },
    turnIn(id, pick) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player, q = R.QUEST_BY_ID[id];
      if (!RPG.questComplete(id)) return false;
      if (q.choice && !(pick >= 0)) return false;
      if (q.choice && ch.bag.length >= ch.bagMax) { PS.UI.toast('Your bag is full', 'bag'); return false; }
      delete ch.quests.active[id];
      ch.quests.done[id] = 1;
      // quest items handed over
      q.obj.forEach((o) => { if (o.t === 'collect') ch.mats[o.item] = Math.max(0, (ch.mats[o.item] || 0) - o.n); });
      const gold = RPG.questGold(q);
      p.gold += gold;
      RPG.addXp(RPG.questXp(q), true);
      if (q.choice) { const it = RPG.questChoices(q)[pick]; if (it) RPG.giveItem(it); }
      const x = q.extra || {};
      if (x.cons) for (const k in x.cons) ch.cons[k] = (ch.cons[k] || 0) + x.cons[k];
      if (x.mats) for (const k in x.mats) RPG.addMat(k, x.mats[k], true);
      if (x.marks) RPG.addMarks(x.marks);
      if (x.mount) { ch.mount = Math.max(ch.mount, 1); PS.UI.banner('Mount earned', 'Press V to ride. Twice as fast, when nothing is chasing you.', 4); }
      S.offer = null;
      PS.UI.toast(`Quest done: ${q.name}. +${gold} gold, +${RPG.questXp(q)} xp`, 'trophy');
      PS.Audio.play('evolve', { vol: 0.6 });
      PS.FX.rays(p.x, p.y, 140, '#ffd35c', 10, 0.6);
      ch.stats.quests = (ch.stats.quests || 0) + 1;
      // a talk quest leads straight on: the next one is waiting where you stand
      if (!G.bot) RPG.saveChar();
      return true;
    },
    abandonQuest(id) { delete PS.G.rpg.char.quests.active[id]; },
    /** what an NPC's head shows: '!' a quest to take, '?' one to hand in, '' nothing */
    npcMark(id) {
      const ch = PS.G.rpg.char;
      let mark = '';
      for (const q of R.QUESTS) {
        if (q.turnIn === id && ch.quests.active[q.id] && RPG.questComplete(q.id)) return '?';
        if (q.giver === id && RPG.questState(q.id) === 'available') mark = '!';
      }
      return mark;
    },
    /** opening an NPC: talk objectives tick, and a talk quest's next chapter can be picked up right here */
    talkTo(id) {
      RPG.progress('talk', id, 1);
      const S = PS.G.rpg, ch = S.char;
      // turning in a talk quest hands over to the new giver at once
      for (const qid in ch.quests.active) { const q = R.QUEST_BY_ID[qid]; if (q.turnIn === id && q.obj.every((o) => o.t === 'talk') && RPG.questComplete(qid)) RPG.turnIn(qid); }
    },

    /* ------------------------------------------------------------------ bounties: three at a time per town board */
    ensureBounties() {
      const ch = PS.G.rpg.char;
      for (const t of W.towns) {
        const b = ch.bounties[t.id] || (ch.bounties[t.id] = { gen: 0, list: [] });
        while (b.list.length < 3) b.list.push(RPG.makeBounty(t, b.gen++));
      }
    },
    makeBounty(t, gen) {
      const rnd = PS.RNG.make('riftlands/bounty/' + t.id + '/' + gen);
      const z = R.ZONES[t.zone], kind = R.BOUNTY_KINDS[(rnd() * R.BOUNTY_KINDS.length) | 0];
      const area = z.areas[(rnd() * z.areas.length) | 0];
      if (kind === 'kill') { const foe = area.foes[(rnd() * area.foes.length) | 0]; return { k: 'kill', foe, n: 10 + ((rnd() * 8) | 0), p: 0, lvl: area.lvl[1], id: t.id + gen }; }
      if (kind === 'gather') { const herb = rnd() < 0.5; return { k: 'gather', mat: (herb ? 'herb' : 'ore') + z.tier, n: 5 + ((rnd() * 4) | 0), p: 0, lvl: z.lvl[1], id: t.id + gen }; }
      return { k: 'elite', zone: t.zone, n: 1 + (rnd() < 0.4 ? 1 : 0), p: 0, lvl: z.lvl[1], id: t.id + gen };
    },
    bountyText(b) {
      const foe = (id) => (PS.Enemies.EXTRA[id] || PS.Enemies.DEFS[id] || { name: id }).name;
      if (b.k === 'kill') return `Slay ${b.n} ${foe(b.foe)}s`;
      if (b.k === 'gather') return `Gather ${b.n} ${R.MATS[b.mat].name}`;
      return `Slay ${b.n} elite${b.n > 1 ? 's' : ''} in ${R.ZONES[b.zone].name}`;
    },
    bountyProgress(type, key, n) {
      const ch = PS.G.rpg.char;
      for (const tid in ch.bounties) for (const b of ch.bounties[tid].list) {
        if (!b.on || b.p >= b.n) continue;
        if ((type === 'kill' && b.k === 'kill' && b.foe === key) || (type === 'gather' && b.k === 'gather' && b.mat === key) || (type === 'elite' && b.k === 'elite' && b.zone === key)) {
          b.p = Math.min(b.n, b.p + n);
          if (b.p >= b.n) PS.UI.toast('Bounty complete: ' + RPG.bountyText(b) + '. Claim it at ' + R.TOWNS[tid].name, 'check');
        }
      }
    },
    takeBounty(tid, i) {
      const ch = PS.G.rpg.char, b = ch.bounties[tid].list[i];
      const on = Object.values(ch.bounties).reduce((n, x) => n + x.list.filter((y) => y.on).length, 0);
      if (b.on) return;
      if (on >= 6) { PS.UI.toast('You can hold six bounties at once', 'scroll'); return; }
      b.on = true;
      PS.Audio.play('pick', { vol: 0.5 });
    },
    claimBounty(tid, i) {
      const G = PS.G, ch = G.rpg.char, p = G.player, bb = ch.bounties[tid], b = bb.list[i];
      if (!b || b.p < b.n) return;
      const xp = Math.round(R.xpReq(Math.min(b.lvl, p.level)) * 0.12), gold = Math.round(15 + b.lvl * 5);
      RPG.addXp(xp, true);
      p.gold += gold;
      RPG.addMarks(2);
      if (Math.random() < 0.5) RPG.giveItem(I.roll({ il: Math.min(b.lvl, p.level) + 1, cls: p.cls.id, minR: 1, mf: 60 }), 'Bounty');
      if (b.k === 'gather') ch.mats[b.mat] = Math.max(0, (ch.mats[b.mat] || 0)); // gathered goods are counted, not taken
      bb.list.splice(i, 1);
      bb.list.push(RPG.makeBounty(W.towns.find((t) => t.id === tid), bb.gen++));
      ch.stats.bounties = (ch.stats.bounties || 0) + 1;
      PS.UI.toast(`Bounty claimed: +${gold} gold, +${xp} xp, +2 Rift Marks`, 'coin');
      PS.Audio.play('chest', { vol: 0.6 });
    },

    /* ------------------------------------------------------------------ professions */
    profLv(id) { return PS.G.rpg.char.prof[id].lv; },
    profGain(id, req) {
      const G = PS.G, ch = G.rpg.char, pr = ch.prof[id];
      if (pr.lv >= R.PROF_MAX) return;
      const gap = pr.lv - req;
      const amt = gap >= 30 ? 0.5 : gap >= 15 ? 1.5 : 3;
      pr.xp += amt;
      while (pr.xp >= R.profReq(pr.lv) && pr.lv < R.PROF_MAX) {
        pr.xp -= R.profReq(pr.lv);
        pr.lv++;
        if (pr.lv % 5 === 0 || pr.lv === 2) PS.UI.toast(`${R.PROFS[id].name} ${pr.lv}`, R.PROFS[id].icon);
      }
    },
    /** start gathering a node: a short channel, broken by moving or being hit */
    gather(node) {
      const G = PS.G, S = G.rpg;
      const prof = node.kind === 'ore' ? 'mining' : 'herbalism', req = R.tierSkill(node.tier);
      if (RPG.profLv(prof) < req) { PS.UI.toast(`Requires ${R.PROFS[prof].name} ${req}`, R.PROFS[prof].icon); PS.Audio.play('deny', { vol: 0.5 }); return; }
      if ((S.nodeAt[node.id] || 0) > S.char.playTime) return;
      RPG.dismount();
      S.channel = { kind: 'gather', node, prof, req, t: 0, dur: 1.25 };
      PS.Audio.play(node.kind === 'ore' ? 'hit' : 'pick', { vol: 0.4 });
    },
    updateChannel(dt) {
      const G = PS.G, S = G.rpg, c = S.channel, p = G.player;
      if (p.moving) { RPG.cancelChannel(); return; }
      c.t += dt;
      if (c.node.kind === 'ore' && Math.floor(c.t * 3) !== Math.floor((c.t - dt) * 3)) { PS.Audio.play('hit', { vol: 0.3, pitch: 0.7 }); PS.FX.spark(c.node.x, c.node.y - 10, '#ffd060'); }
      if (c.t < c.dur) return;
      S.channel = null;
      const n = c.node, ch = S.char, lv = RPG.profLv(c.prof);
      S.nodeAt[n.id] = ch.playTime + 100;
      const mat = n.kind + n.tier, amt = 1 + (Math.random() < 0.25 + lv * 0.006 ? 1 : 0) + (Math.random() < lv * 0.003 ? 1 : 0);
      RPG.addMat(mat, amt);
      if (n.kind === 'ore' && Math.random() < 0.12) RPG.addMat('gem' + n.tier, 1);
      if (Math.random() < 0.06) RPG.addMat('ess' + n.tier, 1);
      RPG.profGain(c.prof, c.req);
      RPG.progress('gather', mat, amt);
      ch.stats.gathered = (ch.stats.gathered || 0) + 1;
      PS.FX.puff(n.x, n.y, n.kind === 'ore' ? '#d8b07a' : '#8fe04a', 8);
    },
    cancelChannel(why) { const S = PS.G.rpg; if (S.channel) { S.channel = null; if (why) PS.UI.toast(why, 'x'); } },

    /* fishing: cast, wait for a bite, then strike while the needle is in the gold */
    startFish(spot) {
      const G = PS.G, S = G.rpg, req = R.tierSkill(spot.tier);
      if (RPG.profLv('fishing') < req) { PS.UI.toast('Requires Fishing ' + req, 'fish'); PS.Audio.play('deny', { vol: 0.5 }); return; }
      RPG.dismount();
      const lv = RPG.profLv('fishing');
      S.fish = { spot, req, phase: 'wait', t: 0, wait: 1.6 + Math.random() * 2.6, needle: 0, dir: 1, zone: 0.5 + (Math.random() - 0.5) * 0.4, width: 0.16 + Math.min(0.14, lv * 0.0016) + (lv - req) * 0.001, speed: 1.2 + spot.tier * 0.12 };
      PS.Audio.play('dash', { vol: 0.3, pitch: 1.5 });
    },
    updateFish(dt) {
      const G = PS.G, S = G.rpg, f = S.fish, p = G.player;
      if (p.moving) { RPG.cancelFish('You reeled in'); return; }
      f.t += dt;
      if (f.phase === 'wait') {
        if (f.t >= f.wait) { f.phase = 'bite'; f.t = 0; PS.Audio.play('gem', { vol: 0.6, pitch: 0.6 }); PS.FX.puff(f.spot.wx, f.spot.wy, '#bfe6ff', 10); }
      } else if (f.phase === 'bite') {
        f.needle += f.dir * f.speed * dt;
        if (f.needle > 1) { f.needle = 1; f.dir = -1; } else if (f.needle < 0) { f.needle = 0; f.dir = 1; }
        if (f.t > 3.2) { RPG.cancelFish('It got away'); RPG.profGain('fishing', f.req); }
      }
    },
    /** the interact key while fishing */
    strike() {
      const G = PS.G, S = G.rpg, f = S.fish;
      if (!f) return;
      if (f.phase === 'wait') { RPG.cancelFish('Too early: you spooked it'); return; }
      const hit = Math.abs(f.needle - f.zone) <= f.width / 2;
      S.fish = null;
      if (!hit) { PS.UI.toast('Missed! It got away', 'fish'); PS.Audio.play('deny', { vol: 0.4 }); RPG.profGain('fishing', f.req); return; }
      const ch = S.char, tier = f.spot.tier;
      RPG.addMat('fish' + tier, 1 + (Math.random() < 0.15 ? 1 : 0));
      if (Math.random() < 0.08) { const x = Math.random(); RPG.addMat(x < 0.5 ? 'gem' + tier : x < 0.85 ? 'ess' + tier : 'crystal', 1); PS.UI.toast('Something glints on the hook!', 'gem'); }
      if (Math.random() < 0.015) { RPG.giveItem(I.roll({ il: G.player.level, cls: G.player.cls.id, minR: 2 }), 'Sunken treasure'); }
      RPG.profGain('fishing', f.req);
      RPG.profGain('fishing', f.req);
      RPG.progress('fish', null, 1);
      ch.stats.fish = (ch.stats.fish || 0) + 1;
      PS.Audio.play('chest', { vol: 0.5, pitch: 1.4 });
      PS.FX.puff(f.spot.wx, f.spot.wy, '#8ad1ff', 14);
    },
    cancelFish(why) { const S = PS.G.rpg; if (S.fish) { S.fish = null; if (why) PS.UI.toast(why, 'fish'); } },

    /* crafting: at a town workbench */
    canCraft(rc) {
      const ch = PS.G.rpg.char;
      if (RPG.profLv(rc.prof) < rc.skill) return false;
      for (const k in rc.mats) if ((ch.mats[k] || 0) < rc.mats[k]) return false;
      return true;
    },
    craft(id, slot) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player, rc = R.RECIPE_BY_ID[id];
      if (!rc || !RPG.canCraft(rc)) return false;
      if (!S.inTown && !G.bot) { PS.UI.toast('Crafting needs a town\'s workbench', 'anvil'); return false; }
      if ((rc.kind === 'gear' || rc.kind === 'set') && ch.bag.length >= ch.bagMax) { PS.UI.toast('Your bag is full', 'bag'); return false; }
      for (const k in rc.mats) ch.mats[k] -= rc.mats[k];
      const lv = RPG.profLv(rc.prof);
      if (rc.kind === 'mat') RPG.addMat(rc.out, rc.n);
      else if (rc.kind === 'cons') { ch.cons[rc.out] = (ch.cons[rc.out] || 0) + rc.n + (Math.random() < (lv - rc.skill) * 0.01 ? 1 : 0); PS.UI.toast('Made ' + rc.n + '× ' + R.CONS[rc.out].name, R.CONS[rc.out].icon); }
      else if (rc.kind === 'gear') {
        const x = Math.random() + Math.max(0, lv - rc.skill) * 0.006, r = x > 0.93 ? 3 : x > 0.45 ? 2 : 1;
        const sl = slot && rc.slots.includes(slot) ? slot : U.pick(rc.slots, Math.random);
        RPG.giveItem(I.make({ r, il: rc.il + Math.floor((lv - rc.skill) / 10), cls: p.cls.id, slot: sl }), 'Crafted');
      } else if (rc.kind === 'set') {
        const set = rc.set === 'artisan' ? 'artisan_' + R.ARMOR_TYPE[p.cls.id] : rc.set;
        RPG.giveItem(I.make({ set, il: rc.il, cls: p.cls.id, slot }), 'Crafted');
      }
      RPG.profGain(rc.prof, rc.skill);
      RPG.profGain(rc.prof, rc.skill);
      ch.stats.crafted = (ch.stats.crafted || 0) + 1;
      RPG.progress('craft', null, 1);
      PS.Audio.play('shrine', { vol: 0.5, pitch: 1.3 });
      return true;
    },

    /* ------------------------------------------------------------------ vendors, the smith, salvage */
    buy(id, n) {
      const G = PS.G, ch = G.rpg.char, p = G.player, c = R.CONS[id];
      n = n || 1;
      const cost = R.VENDOR_PRICE(c) * n;
      if (p.gold < cost) { PS.UI.toast('Not enough gold', 'coin'); PS.Audio.play('deny', { vol: 0.5 }); return false; }
      p.gold -= cost;
      ch.cons[id] = (ch.cons[id] || 0) + n;
      PS.Audio.play('gold', { vol: 0.5 });
      return true;
    },
    sell(it) {
      const G = PS.G, ch = G.rpg.char, i = ch.bag.indexOf(it);
      if (i < 0 || it.lock) return false;
      ch.bag.splice(i, 1);
      G.player.gold += I.value(it);
      PS.Audio.play('gold', { vol: 0.5 });
      return true;
    },
    /** sell everything common and uncommon that is not worn and not locked */
    sellJunk() {
      const G = PS.G, ch = G.rpg.char;
      let g = 0, n = 0;
      ch.bag = ch.bag.filter((it) => { if (it.r <= 1 && !it.lock) { g += I.value(it); n++; return false; } return true; });
      G.player.gold += g;
      if (n) { PS.UI.toast(`Sold ${n} items for ${g} gold`, 'coin'); PS.Audio.play('gold', { vol: 0.6 }); }
      return n;
    },
    salvage(it) {
      const ch = PS.G.rpg.char, i = ch.bag.indexOf(it);
      if (i < 0 || it.lock) return false;
      ch.bag.splice(i, 1);
      const out = I.salvage(it);
      for (const k in out) RPG.addMat(k, out[k], true);
      PS.UI.toast('Salvaged: ' + Object.keys(out).map((k) => out[k] + ' ' + R.MATS[k].name).join(', '), 'anvil');
      PS.Audio.play('hit', { vol: 0.5, pitch: 0.8 });
      return true;
    },
    enhCost(it) { return R.enhCost(it.en || 0, it.il); },
    enhance(it) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      if ((it.en || 0) >= R.ENH_MAX) return 'max';
      const c = RPG.enhCost(it);
      if (p.gold < c.gold || (ch.mats.stone || 0) < c.stone || (ch.mats.stone2 || 0) < c.stone2) { PS.Audio.play('deny', { vol: 0.5 }); return 'poor'; }
      p.gold -= c.gold; ch.mats.stone = (ch.mats.stone || 0) - c.stone; ch.mats.stone2 = (ch.mats.stone2 || 0) - c.stone2;
      if (Math.random() > c.chance) { PS.Audio.play('deny'); PS.UI.toast('The enhancement failed. The materials are spent; the item is unharmed', 'anvil'); return 'fail'; }
      it.en = (it.en || 0) + 1;
      ch.stats.enh = Math.max(ch.stats.enh || 0, it.en);
      p.recalc();
      PS.Audio.play('shrine', { pitch: 1 + it.en * 0.05 });
      PS.UI.toast(I.name(it) + ' is now +' + it.en, 'anvil');
      return 'ok';
    },
    respecCost() { return Math.round(20 + PS.G.player.level * PS.G.player.level * 1.5); },
    retrainCost() { return Math.round(30 + PS.G.player.level * 12); },
    chooseSpec(i) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      if (p.level < 5) return false;
      if (ch.spec >= 0 && ch.spec !== i) {
        const c = RPG.respecCost();
        if (p.gold < c) { PS.UI.toast('Changing path costs ' + c + ' gold', 'coin'); return false; }
        p.gold -= c;
      }
      ch.spec = i;
      RPG.syncTalents(p);
      p.recalc();
      RPG.progress('spec', null, 0);
      PS.UI.banner(p.cls.branches[i].name, 'Your path is chosen.', 3);
      PS.Audio.play('evolve', { vol: 0.6 });
      return true;
    },
    /** forget every skill and tome and pick them again, a card per level */
    retrain() {
      const G = PS.G, p = G.player, c = RPG.retrainCost();
      if (p.gold < c) { PS.UI.toast('Retraining costs ' + c + ' gold', 'coin'); return false; }
      p.gold -= c;
      p.skills = [PS.Skills.make(p.cls.primary)];
      p.tomes = [];
      p.banned = new Set();
      p.rerolls = Math.max(p.rerolls, 3);
      p.pendingLevels = p.level - 1;
      p.recalc();
      PS.UI.toast('Retrained: choose your skills again', 'book');
      return true;
    },

    /* ------------------------------------------------------------------ consumables */
    bestCons(kind) {
      const ch = PS.G.rpg.char;
      let best = null;
      for (const id in ch.cons) { const c = R.CONS[id]; if (ch.cons[id] > 0 && c.kind === kind && (!best || c.tier > best.tier)) best = c; }
      return best;
    },
    usePotion() {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      if (S.deadT > 0) return;
      if (S.potCd > 0) { PS.UI.toast('Potion ready in ' + Math.ceil(S.potCd) + 's', 'potion'); return; }
      const c = RPG.bestCons('potion');
      if (!c) { PS.UI.toast('No healing potions. Merchants sell them; alchemists brew them', 'potion'); return; }
      ch.cons[c.id]--;
      S.potCd = 14;
      p.heal(c.flat + p.stats.maxHp * c.heal);
      PS.FX.mend(p);
      PS.Audio.play('heal');
    },
    useCons(id) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player, c = R.CONS[id];
      if (!c || !(ch.cons[id] > 0)) return;
      if (c.kind === 'potion') { RPG.usePotion(); return; }
      const grp = c.kind === 'food' ? 'food' : c.group;
      ch.cons[id]--;
      ch.buffs[grp] = { id, until: ch.playTime + c.dur };
      p.recalc();
      PS.UI.toast(c.name + ': ' + c.text, c.icon);
      PS.Audio.play('shrine', { vol: 0.5, pitch: 1.2 });
    },
    useFood() { const c = RPG.bestCons('food'); if (c) RPG.useCons(c.id); else PS.UI.toast('No food. Cook your catch at a workbench', 'fire'); },
    /** key 3: drink the best elixir whose effect is not already running */
    useElixir() {
      const ch = PS.G.rpg.char;
      let best = null;
      for (const id in ch.cons) {
        const c = R.CONS[id];
        if (ch.cons[id] > 0 && c.kind === 'elixir' && !(ch.buffs[c.group] && ch.buffs[c.group].until > ch.playTime) && (!best || c.tier > best.tier)) best = c;
      }
      if (best) RPG.useCons(best.id); else PS.UI.toast('No elixir to drink', 'flask');
    },

    /* ------------------------------------------------------------------ fast travel */
    travelCost(t) { const p = PS.G.player; return Math.round(Math.hypot(t.x - p.x, t.y - p.y) / 400) + 2; },
    travel(tid) {
      const G = PS.G, S = G.rpg, p = G.player, t = W.towns.find((x) => x.id === tid);
      if (!t || !S.char.wp[tid]) return false;
      const c = RPG.travelCost(t);
      if (p.gold < c) { PS.UI.toast('Travel costs ' + c + ' gold', 'coin'); return false; }
      p.gold -= c;
      RPG.teleport(t.x, t.y + 70);
      return true;
    },

    /* ------------------------------------------------------------------ what the interact key reaches */
    findInteract() {
      const G = PS.G, S = G.rpg, p = G.player, ch = S.char;
      const r2 = RPG.INTERACT_R * RPG.INTERACT_R;
      let best = null, bd = 1e18;
      const offer = (kind, ref, x, y, label, extra) => { const d = U.dist2(p.x, p.y, x, y) - (extra || 0); if (d < r2 + (extra || 0) && d < bd) { bd = d; best = { kind, ref, x, y, label }; } };
      if (S.trial) { if (S.trialPortal) offer('trialExit', null, S.trialPortal.x, S.trialPortal.y, 'Leave the Proving Grounds', 2000); return best; }
      if (S.dun) {
        const info = S.dunInfo;
        offer('exit', null, S.dun.exit.x, S.dun.exit.y, 'Leave the dungeon', 1500);
        if (info.portal) offer('exit', null, info.portal.x, info.portal.y, 'Leave the dungeon', 3000);
        if (info.chest && !info.chest.open) offer('dchest', info.chest, info.chest.x, info.chest.y, 'Open the chest', 1500);
        return best;
      }
      if (S.inTown) {
        const t = S.inTown;
        for (const id in R.NPCS) { const n = R.NPCS[id]; if (n.town !== t.id) continue; offer('npc', id, t.x + n.d[0], t.y + n.d[1], 'Talk to ' + n.name, 800); }
        offer('waypoint', t, t.x, t.y + 30, 'Waypoint: fast travel', 600);
        offer('board', t, t.x + 70, t.y - 40, 'Bounty board', 600);
        offer('bench', t, t.x - 70, t.y - 40, 'Workbench: craft', 600);
      }
      for (const o of W.objects) if (U.dist2(p.x, p.y, o.x, o.y) < 9000) offer('object', o, o.x, o.y, o.name, 1000);
      for (const e of W.entrances) offer('dungeon', e, e.x, e.y, 'Enter ' + e.name + ' (level ' + e.lvl + ')', 3000);
      for (const c of W.chests) if (!ch.chests[c.id] && U.dist2(p.x, p.y, c.x, c.y) < 9000) offer('chest', c, c.x, c.y, 'Open the hidden chest', 600);
      if (U.dist2(p.x, p.y, p.x, p.y) === 0) {
        for (const n of W.nodes) {
          if (Math.abs(n.x - p.x) > 120 || Math.abs(n.y - p.y) > 120) continue;
          if ((S.nodeAt[n.id] || 0) > ch.playTime) continue;
          const tier = R.ZONES[n.zone].tier;
          offer('node', n, n.x, n.y, (n.kind === 'ore' ? 'Mine ' + R.MATS['ore' + tier].name : 'Pick ' + R.MATS['herb' + tier].name) + ' (' + (n.kind === 'ore' ? 'Mining ' : 'Herbalism ') + R.tierSkill(tier) + ')');
        }
        for (const f of W.spots) if (Math.abs(f.x - p.x) < 130 && Math.abs(f.y - p.y) < 130) offer('fish', f, f.x, f.y, 'Fish (Fishing ' + R.tierSkill(f.tier) + ')', 1200);
      }
      return best;
    },
    /** the R key */
    interact() {
      const G = PS.G, S = G.rpg, ch = S.char;
      if (S.deadT > 0) return;
      if (S.fish) { RPG.strike(); return; }
      if (S.channel) return;
      const it = S.interact || RPG.findInteract();
      if (!it) return;
      switch (it.kind) {
        case 'npc': RPG.talkTo(it.ref); PS.RPGUI.openNpc(it.ref); break;
        case 'waypoint': PS.RPGUI.open('map', { travel: true }); break;
        case 'board': PS.RPGUI.open('bounties', { town: it.ref.id }); break;
        case 'bench': PS.RPGUI.open('craft'); break;
        case 'node': RPG.gather(it.ref); break;
        case 'fish': RPG.startFish(it.ref); break;
        case 'dungeon': PS.RPGUI.openDungeon(it.ref.id); break;
        case 'exit': RPG.leaveDungeon(); break;
        case 'trialExit': RPG.leaveTrial(false); break;
        case 'object': RPG.useObject(it.ref); break;
        case 'chest': RPG.openChest(it.ref); break;
        case 'dchest': RPG.openDungeonChest(it.ref); break;
      }
    },
    useObject(o) {
      const ch = PS.G.rpg.char;
      let used = false;
      for (const id in ch.quests.active) {
        const q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
        q.obj.forEach((ob, i) => {
          if (ob.t === 'use' && ob.obj === o.kind && !a.used.includes(o.id) && a.p[i] < ob.n) { a.used.push(o.id); used = true; }
        });
      }
      if (used) {
        RPG.progress('use', o.kind, 1);
        PS.FX.rays(o.x, o.y, 160, o.kind === 'seal' ? '#c06bff' : '#ffd06b', 10, 0.8);
        PS.Audio.play('shrine');
        if (o.kind === 'tablet') PS.UI.toast('"...when the sky breaks, the King beneath the sand shall wake..."', 'scroll');
      } else PS.UI.toast(RPG.objectLit(o) ? 'Already done' : 'Nothing happens. Perhaps someone in town knows its purpose', o.kind === 'tablet' ? 'scroll' : 'flame');
    },
    /** whether a quest object shows as lit (used for an active quest, or that quest is done) */
    objectLit(o) {
      const ch = PS.G.rpg.char;
      for (const id in ch.quests.active) if (ch.quests.active[id].used.includes(o.id)) return true;
      for (const q of R.QUESTS) if (ch.quests.done[q.id] && q.obj.some((ob) => ob.t === 'use' && ob.obj === o.kind)) return true;
      return false;
    },
    openChest(c) {
      const G = PS.G, ch = G.rpg.char, p = G.player;
      if (ch.chests[c.id]) return;
      ch.chests[c.id] = 1;
      const il = Math.max(p.level, R.ZONES[c.zone].lvl[1]);
      for (let i = 0; i < 6; i++) PS.Director.pickup('gold', c.x, c.y, Math.round(R.mobGold(il) * 4));
      PS.Director.pickup('loot', c.x, c.y, I.roll({ il, cls: p.cls.id, minR: 2, mf: 200 }));
      PS.Director.pickup('mat', c.x, c.y, { id: 'gem' + c.tier, n: 1 });
      PS.Director.pickup('mat', c.x, c.y, { id: 'stone', n: 3 });
      RPG.addMarks(3);
      PS.UI.toast('Hidden treasure! +3 Rift Marks', 'chest');
      PS.Audio.play('chest');
      PS.FX.rays(c.x, c.y, 140, '#ffd35c', 10, 0.8);
    },
    openDungeonChest(c) {
      const G = PS.G, S = G.rpg, p = G.player, info = S.dunInfo;
      if (c.open) return;
      c.open = true;
      const il = info.mode === 'normal' ? info.def.lvl + 1 : 44 + (info.mode === 'key' ? info.key * 2 : 0);
      PS.Director.pickup('loot', c.x, c.y, I.roll({ il, cls: p.cls.id, minR: 2, mf: (p.stats.m.mf || 0) + 80 }));
      for (let i = 0; i < 5; i++) PS.Director.pickup('gold', c.x, c.y, Math.round(R.mobGold(il) * 3));
      PS.Director.pickup('mat', c.x, c.y, { id: 'ess' + I.tierOf(il), n: 2 });
      PS.Audio.play('chest');
    },

    /* ------------------------------------------------------------------ the event: marks, challenges, Essence, the shop */
    addMarks(n) {
      const d = RPG.load();
      d.marks += n; d.marksTotal += n;
      const p = PS.G && PS.G.player;
      if (p) PS.FX.text(p.x, p.y - 64, '+' + n + ' Rift Mark' + (n > 1 ? 's' : ''), '#f06be0');
    },
    /** Essence for the main game's skill tree, paid once per milestone per save */
    essence(key, n, why) {
      const d = RPG.load();
      if (d.ess[key] || PS.G.bot) return;
      d.ess[key] = 1;
      const sv = PS.Save.data;
      sv.essence += n; sv.essenceTotal += n;
      PS.Save.save();
      PS.UI.toast(`${why}: +${n} Essence for the rift's skill tree`, 'essence');
    },
    checkChallenges() {
      const G = PS.G, S = G.rpg, d = RPG.load();
      const P = { maxSet: S.maxSet || 0, legend: S.legend || 0 };
      for (const c of R.CHALLENGES) {
        if (d.chal[c.id]) continue;
        let ok = false;
        try { ok = !!c.check(S.char, P, d); } catch (e) { ok = false; }
        if (ok) {
          d.chal[c.id] = 1;
          RPG.addMarks(c.marks);
          PS.UI.banner('Challenge: ' + c.name, c.text + ' +' + c.marks + ' Rift Marks', 3.5);
          PS.Audio.play('evolve', { vol: 0.5 });
        }
      }
    },
    buyShop(id) {
      const G = PS.G, S = G.rpg, ch = S.char, p = G.player, d = RPG.load(), it = R.SHOP.find((x) => x.id === id);
      if (!it || d.marks < it.cost) { PS.Audio.play('deny', { vol: 0.5 }); return false; }
      if (id === 'bag' && ch.bagMax >= 60) { PS.UI.toast('Your bags are as big as they get', 'bag'); return false; }
      if (id === 'mountskin' && d.shop.mountskin) { PS.UI.toast('Already yours', 'horse'); return false; }
      if ((id === 'setpiece' || id === 'legendtoken' || id === 'jewelset') && ch.bag.length >= ch.bagMax) { PS.UI.toast('Your bag is full', 'bag'); return false; }
      d.marks -= it.cost;
      const cls = p.cls.id, il = Math.max(p.level + 2, 10);
      if (id === 'setpiece') RPG.giveItem(I.make({ set: { vanguard: 'riftwarden', pyromancer: 'riftweaver', ranger: 'riftstalker' }[cls], il, cls }), 'Quartermaster');
      else if (id === 'legendtoken') RPG.giveItem(I.roll({ il, cls, r: 4 }), 'Quartermaster');
      else if (id === 'jewelset') RPG.giveItem(I.make({ set: U.pick(['sevenwinds', 'kaldor', 'treasure'], Math.random), il, cls }), 'Quartermaster');
      else if (id === 'bag') ch.bagMax = Math.min(60, ch.bagMax + 6);
      else if (id === 'scroll_xp') ch.cons.scroll_xp = (ch.cons.scroll_xp || 0) + 1;
      else if (id === 'potions') { const t = I.tierOf(p.level); ch.cons['pot' + t] = (ch.cons['pot' + t] || 0) + 5; }
      else if (id === 'stones') { RPG.addMat('stone', 6, true); RPG.addMat('stone2', 2, true); }
      else if (id === 'essence') { const sv = PS.Save.data; sv.essence += 600; sv.essenceTotal += 600; PS.Save.save(); PS.UI.toast('+600 Essence for the rift\'s skill tree', 'essence'); }
      else if (id === 'mountskin') { d.shop.mountskin = 1; if (ch.mount) ch.mount = 2; }
      PS.Audio.play('chest', { vol: 0.6 });
      RPG.store();
      return true;
    },
  });
})();
