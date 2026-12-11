/* POWERSCALING — Riftlands Saga: the interface. The hero select screen, the HUD (where you are, the quest tracker, the
   minimap, the belt, what the interact key reaches, fishing and gathering bars) and the panel the game pauses behind:
   character and bag, quests, the world map, professions, talents, the event, and every townsperson's dialog. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData, W = PS.RPGWorld, I = PS.RPGItems, U = PS.U;
  const $ = (id) => document.getElementById(id);
  const esc = U.esc;
  const ico = (name, size, color) => PS.Icons.svg(name, { size: size || 20, color: color || 'currentColor' });
  const CLASS_ICON = { vanguard: 'sword', pyromancer: 'flame', ranger: 'bow' };
  const TABS = [
    { id: 'char', name: 'Hero', icon: 'user', key: 'I' },
    { id: 'quests', name: 'Quests', icon: 'scroll', key: 'J' },
    { id: 'map', name: 'Map', icon: 'map', key: 'M' },
    { id: 'prof', name: 'Professions', icon: 'anvil', key: 'K' },
    { id: 'talents', name: 'Talents', icon: 'star', key: 'T' },
    { id: 'event', name: 'Event', icon: 'crown', key: 'N' },
  ];
  const KEY_TAB = { KeyI: 'char', KeyC: 'char', KeyB: 'char', KeyJ: 'quests', KeyL: 'quests', KeyM: 'map', KeyK: 'prof', KeyT: 'talents', KeyN: 'event' };

  let tab = 'char', opts = {}, sel = null, armed = '', hudSig = '', miniT = 0, beltSig = '', profSel = 'smithing', craftSlot = {};
  const fmtT = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`; };
  const G = () => PS.G;
  const S = () => PS.G.rpg;
  const pct = (v) => Math.round(v * 100) + '%';

  function itemCell(it, o) {
    o = o || {};
    const p = G().player, ch = S().char, rar = R.RARITY[it.r];
    let other = null;
    if (!o.equipped && I.canWear(it, p.cls.id)) {
      if (it.sl === 'ring') { const a = ch.eq.ring1, b = ch.eq.ring2; other = !a || !b ? null : I.score(a, p.cls.id) < I.score(b, p.cls.id) ? a : b; }
      else other = ch.eq[it.sl] || null;
    }
    const tip = I.tip(it, p.cls.id, other, p.level);
    const up = other && I.canWear(it, p.cls.id) && I.reqLevel(it) <= p.level && I.score(it, p.cls.id) > I.score(other, p.cls.id) + 0.5;
    const empty = !other && !o.equipped && I.canWear(it, p.cls.id) && !(it.sl === 'ring' ? ch.eq.ring1 && ch.eq.ring2 : ch.eq[it.sl]);
    const bad = !I.canWear(it, p.cls.id) || I.reqLevel(it) > p.level;
    return `<button class="it r-${rar.id}${sel === it.id ? ' sel' : ''}${bad ? ' bad' : ''}" data-it="${it.id}" data-tip="${esc(tip)}" style="--rc:${rar.color}">${ico(I.icon(it), 24)}`
      + `${it.en ? `<em>+${it.en}</em>` : ''}${it.isNew ? '<i class="new"></i>' : ''}${up || empty ? `<i class="up">${ico('arrowup', 10)}</i>` : ''}${it.lock ? `<i class="lock">${ico('lock', 10)}</i>` : ''}</button>`;
  }
  function findItem(id) {
    const ch = S().char;
    for (const it of ch.bag) if (it.id === id) return { it, where: 'bag' };
    for (const sl in ch.eq) if (ch.eq[sl] && ch.eq[sl].id === id) return { it: ch.eq[sl], where: sl };
    return null;
  }
  function matChip(id, need) {
    const ch = S().char, m = R.MATS[id] || R.QITEMS[id], have = ch.mats[id] || 0;
    return `<span class="mat${need !== undefined && have < need ? ' short' : ''}" data-tip="${esc('<b>' + m.name + '</b>' + (m.tier ? '<br>Tier ' + m.tier : ''))}">${ico(m.icon, 14, m.color)}${need !== undefined ? `${have}/${need}` : have} <small>${esc(m.name)}</small></span>`;
  }
  function consName(id) { return R.CONS[id] ? R.CONS[id].name : id; }
  function bar(v, max, color) { return `<span class="rbar"><i style="width:${Math.min(100, (v / Math.max(1, max)) * 100).toFixed(1)}%;background:${color || '#ffd35c'}"></i></span>`; }

  const RPGUI = {
    /* ================================================================ the select screen */
    renderSelect() {
      const d = PS.RPG.load(), box = $('rpgSelect');
      $('rpgScope').innerHTML = `${ico('crown', 14)} ${d.marks} Rift Marks`;
      const counts = { zones: Object.keys(R.ZONES).length, towns: Object.keys(R.TOWNS).length, dungeons: Object.keys(R.DUNGEONS).length, quests: R.QUESTS.length, profs: R.PROF_IDS.length, sets: R.SETS.length, legends: Object.keys(R.UNIQUES).length, chal: R.CHALLENGES.length };
      const done = Object.keys(d.chal).length;
      box.innerHTML = `
        <div class="rpg-hero-banner">
          <div><h3>${esc(R.EVENT.name)}</h3><p>${esc(R.EVENT.subtitle)} Walk out of Brightwater with a plain blade and a shirt, and come back a legend.</p>
          <ul class="rpg-feats">
            <li>${ico('map', 14)} ${counts.zones} zones, ${counts.towns} towns, levels 1 to ${R.CAP}</li>
            <li>${ico('scroll', 14)} ${counts.quests} quests, bounties, rare elites and world bosses</li>
            <li>${ico('skull', 14)} ${counts.dungeons} dungeons, Heroic mode and timed keystones</li>
            <li>${ico('anvil', 14)} ${counts.profs} professions: gather, fish, smith, brew, cook, cut gems</li>
            <li>${ico('armor', 14)} ${counts.sets} gear sets and ${counts.legends} legendaries for every spec</li>
            <li>${ico('crown', 14)} ${counts.chal} challenges paying Rift Marks, and Essence for the rift's tree</li>
          </ul></div>
          <div class="rpg-marks"><b>${d.marks}</b><span>Rift Marks</span><small>${done} of ${counts.chal} challenges done</small></div>
        </div>
        <div class="rpg-heroes">${R.CLASSES.map((cls) => this.heroCard(cls, d)).join('')}</div>
        <p class="muted rpg-note">Each class keeps its own hero. Your heroes, Marks and challenges are saved on this device. Essence earned here goes to the rift's skill tree.</p>`;
      box.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => { PS.Audio.play('uiClick'); PS.RPG.start(b.dataset.play); }));
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
        if (armed === b.dataset.del) { armed = ''; PS.RPG.deleteChar(b.dataset.del); this.renderSelect(); PS.Audio.play('uiBack'); }
        else { armed = b.dataset.del; b.textContent = 'Really delete this hero?'; }
      }));
    },
    heroCard(cls, d) {
      const c = PS.Data.CLASSES[cls], ch = d.chars[cls];
      const spec = ch && ch.spec >= 0 ? c.branches[ch.spec].name : '';
      const zone = ch ? R.ZONES[W.built ? W.zoneAt(ch.x, ch.y) : 'V'] : null;
      return `<div class="rpg-hero" style="--c:${c.color}">
        <div class="rpg-hero-top"><span class="rpg-hero-ico">${ico(CLASS_ICON[cls] || c.icon || 'sword', 34)}</span><div><h4>${esc(c.name)}</h4><small>${esc(c.title || '')}</small></div></div>
        ${ch ? `<div class="rpg-hero-stats"><b>Level ${ch.level}</b>${spec ? ` · ${esc(spec)}` : ''}<br><span>${zone ? esc(zone.name) : ''}</span><br><span>${fmtT(ch.playTime)} played · ${Object.keys(ch.quests.done).length} quests · ${ch.gold} gold</span></div>`
          : `<div class="rpg-hero-stats"><span>${esc(c.blurb || '')}</span><br><span class="muted">Specs: ${c.branches.map((b) => esc(b.name)).join(', ')}</span></div>`}
        <div class="rpg-hero-btns"><button class="btn btn-primary" data-play="${cls}">${ch ? 'Continue' : 'Begin the saga'}</button>${ch ? `<button class="btn btn-ghost btn-small" data-del="${cls}">Delete hero</button>` : ''}</div>
      </div>`;
    },

    /* ================================================================ HUD */
    startRun(g) {
      const on = !!g.rpg;
      $('rpgHud').hidden = !on;
      $('hud').classList.toggle('is-rpg', on);
      $('tInteract').hidden = !on; $('tPotion').hidden = !on;
      $('ovRpg').hidden = true;
      if (!on) return;
      hudSig = ''; beltSig = '';
      $('rpgMenu').innerHTML = TABS.map((t) => `<button class="rpg-mbtn" data-tab="${t.id}" title="${t.name} (${t.key})">${ico(t.icon, 18)}<kbd>${t.key}</kbd></button>`).join('');
      $('rpgMenu').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => this.open(b.dataset.tab)));
      $('rpgMapBtn').onclick = () => this.open('map');
      $('rpgTracker').onclick = () => this.open('quests');
      $('rpgClose').onclick = () => this.close();
    },
    /** every frame: the bars that move */
    frame() {
      const s = S();
      const fish = $('rpgFish');
      if (s.fish) {
        fish.hidden = false;
        const f = s.fish;
        $('rpgFishZone').style.left = ((f.zone - f.width / 2) * 100).toFixed(1) + '%';
        $('rpgFishZone').style.width = (f.width * 100).toFixed(1) + '%';
        $('rpgFishNeedle').style.left = (f.needle * 100).toFixed(1) + '%';
        $('rpgFishText').textContent = f.phase === 'wait' ? 'Waiting for a bite...' : 'Bite! Press R when the needle is in the gold';
        fish.classList.toggle('bite', f.phase === 'bite');
      } else fish.hidden = true;
      const chn = $('rpgChannel');
      const c = s.channel || s.hearth;
      if (c) {
        chn.hidden = false;
        $('rpgChannelFill').style.transform = `scaleX(${Math.min(1, c.t / c.dur).toFixed(3)})`;
        $('rpgChannelText').textContent = s.channel ? (s.channel.node.kind === 'ore' ? 'Mining...' : 'Gathering...') : 'Hearthstone to ' + s.hearth.town.name;
      } else chn.hidden = true;
      miniT -= G().rdt;
      if (miniT <= 0) { miniT = 0.1; this.drawMini(); }
    },
    updateHud() {
      const g = G(), s = S(), ch = s.char, p = g.player;
      // where you are
      let where;
      if (s.trial) where = `<b>${esc(s.trial.def.name)}</b><span>Level ${s.trial.lvl}</span>`;
      else if (s.dunInfo) { const i = s.dunInfo; where = `<b>${esc(i.def.name)}</b><span>${i.mode === 'key' ? 'Keystone +' + i.key : i.mode === 'heroic' ? 'Heroic' : 'Level ' + i.def.lvl}</span>`; }
      else if (s.inTown) where = `<b style="color:${s.inTown.color}">${esc(s.inTown.name)}</b><span>Safe haven</span>`;
      else { const z = R.ZONES[s.zone]; where = `<b>${esc(s.area ? s.area.name : z.name)}</b><span>${s.area ? esc(z.name) + ' · ' : ''}Levels ${(s.area || z).lvl.join('–')}</span>`; }
      if (where !== hudSig) { hudSig = where; $('rpgWhere').innerHTML = where; }
      // the quest tracker
      const tr = this.tracked().slice(0, 5);
      $('rpgTracker').innerHTML = tr.length ? tr.map((id) => {
        const q = R.QUEST_BY_ID[id], ready = PS.RPG.questComplete(id);
        return `<div class="trk${ready ? ' ready' : ''}"><b>${ready ? ico('check', 12) : ''}${esc(q.name)}</b>${ready ? `<span>Return to ${esc(R.NPCS[q.turnIn].name)}</span>` : q.obj.map((o, i) => `<span>${esc(PS.RPG.objText(q, i))}</span>`).join('')}</div>`;
      }).join('') + (s.defend ? `<div class="trk hot"><b>${ico('flag', 12)} Hold ${esc(R.AREAS[s.defend.area].name)}</b><span>${Math.ceil(s.defend.dur - s.defend.t)}s left</span></div>` : '')
        : `<div class="trk muted"><span>No quests. Look for ! over townsfolk.</span></div>`;
      // the prompt
      const it = s.interact, pr = $('rpgPrompt');
      if (it && !s.fish && !s.channel && s.deadT <= 0) { pr.hidden = false; pr.innerHTML = `<kbd>${PS.Input.pad ? 'Y' : PS.Input.touch ? ico('hand', 14) : 'R'}</kbd> ${esc(it.label)}`; }
      else pr.hidden = true;
      // timers: keystone, trial, defend
      const tm = $('rpgTimer');
      let t = '';
      if (s.dunInfo && s.dunInfo.mode === 'key') { const left = R.KEY_TIME - s.dunInfo.t; t = `${ico('timer', 14)} ${left >= 0 ? U.fmtTime(left) : '+' + U.fmtTime(-left)} <small>${left >= 0 ? 'to beat the keystone' : 'over time'}</small>`; }
      else if (s.trial && s.trial.id === 'endurance' && !s.trial.done) t = `${ico('hourglass', 14)} ${U.fmtTime(Math.max(0, s.trial.def.time - s.trial.t))}`;
      else if (s.trial && s.trial.id === 'champions' && !s.trial.done) t = `${ico('skull', 14)} Champion ${Math.min(s.trial.n + 1, s.trial.def.count)} of ${s.trial.def.count}`;
      else if (s.defend) t = `${ico('flag', 14)} Hold: ${Math.ceil(s.defend.dur - s.defend.t)}s`;
      tm.hidden = !t; if (t) tm.innerHTML = t;
      // the belt
      const pot = PS.RPG.bestCons('potion'), food = PS.RPG.bestCons('food');
      let elix = 0; for (const id in ch.cons) if (R.CONS[id].kind === 'elixir') elix += ch.cons[id];
      const cnt = (kind) => { let n = 0; for (const id in ch.cons) if (R.CONS[id].kind === kind) n += ch.cons[id]; return n; };
      const hearthCd = Math.max(0, (ch.stats.hearthAt || 0) - ch.playTime);
      const buffs = Object.keys(ch.buffs).filter((k) => ch.buffs[k].until > ch.playTime).map((k) => { const b = ch.buffs[k], c = R.CONS[b.id]; return `<span class="buff" style="--c:${c.color}" data-tip="${esc('<b>' + c.name + '</b><br>' + c.text)}">${ico(c.icon, 13)}<em>${Math.ceil((b.until - ch.playTime) / 60)}m</em></span>`; }).join('');
      const sig = [cnt('potion'), Math.ceil(s.potCd), cnt('food'), elix, Math.ceil(hearthCd), ch.mount, s.mounted, buffs, pot && pot.id, food && food.id].join('|');
      if (sig !== beltSig) {
        beltSig = sig;
        const slot = (key, icon, n, cd, title, col) => `<div class="belt${cd > 0 ? ' cooling' : ''}${n === 0 ? ' empty' : ''}" title="${esc(title)}" style="--c:${col}">${ico(icon, 18)}${n !== null ? `<em>${n}</em>` : ''}${cd > 0 ? `<b>${cd}</b>` : ''}<kbd>${key}</kbd></div>`;
        $('rpgBelt').innerHTML = slot('1', 'potion', cnt('potion'), Math.ceil(s.potCd), pot ? pot.name : 'Healing potion', '#7dffa0')
          + slot('2', 'fire', cnt('food'), 0, food ? food.name : 'Food', '#ffb061')
          + slot('3', 'flask', elix, 0, 'Drink an elixir', '#c77dff')
          + slot('4', 'house', null, Math.ceil(hearthCd), 'Hearthstone to the nearest waypoint', '#8ad1ff')
          + (ch.mount ? slot('V', 'horse', null, 0, s.mounted ? 'Dismount' : 'Mount', s.mounted ? '#ffd35c' : '#c8a070') : '')
          + `<div class="buffs">${buffs}</div>`;
      }
      // fallen
      const dead = $('rpgDead');
      if (s.deadT > 0) { dead.hidden = false; dead.innerHTML = `<b>You have fallen</b><span>Waking in ${Math.ceil(s.deadT)}...</span>`; }
      else dead.hidden = true;
      $('hudKills').textContent = U.fmtNum(ch.stats.kills || 0);
    },
    /** the quests the tracker follows: ready to hand in first, then the lowest level */
    tracked() {
      const ch = S().char;
      return Object.keys(ch.quests.active).sort((a, b) => (PS.RPG.questComplete(b) - PS.RPG.questComplete(a)) || R.QUEST_BY_ID[a].lvl - R.QUEST_BY_ID[b].lvl);
    },
    drawMini() {
      const cv = $('rpgMini'), g = cv.getContext('2d'), s = S(), p = G().player, w = cv.width, h = cv.height;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#0a0714'; g.fillRect(0, 0, w, h);
      if (s.dun) {
        const dun = s.dun, k = 3.2 / W.T * 4, ox = w / 2 - p.x * k / 4 * 4 / 4, oy = h / 2 - p.y * k / 4 * 4 / 4;
        const sc = 0.05;
        g.setTransform(sc, 0, 0, sc, w / 2 - p.x * sc, h / 2 - p.y * sc);
        for (let ty = 0; ty < dun.h; ty++) for (let tx = 0; tx < dun.w; tx++) {
          const c = dun.cells[ty * dun.w + tx];
          if (!c) continue;
          g.fillStyle = c === 2 ? (dun.sealed ? '#a83a3a' : '#a8884a') : '#4a405a';
          g.fillRect(tx * W.T, ty * W.T, W.T + 1, W.T + 1);
        }
        g.fillStyle = '#ff4d6d';
        for (const e of G().enemies) if (!e.dead) { g.beginPath(); g.arc(e.x, e.y, e.boss ? 120 : 50, 0, 7); g.fill(); }
        if (dun.boss) { g.strokeStyle = '#ff4d6d'; g.lineWidth = 40; g.strokeRect(dun.boss.x * W.T, dun.boss.y * W.T, dun.boss.w * W.T, dun.boss.h * W.T); }
        void k; void ox; void oy;
      } else {
        const map = PS.RPGRender.worldMap(), mk = PS.RPGRender.MAP_K, zoom = 2.4; // map pixels per minimap pixel: 1/zoom
        const sx = p.x * mk - w / zoom / 2, sy = p.y * mk - h / zoom / 2;
        g.imageSmoothingEnabled = true;
        g.drawImage(map, sx, sy, w / zoom, h / zoom, 0, 0, w, h);
        const toM = (x, y) => [(x * mk - sx) * zoom, (y * mk - sy) * zoom];
        // enemies close by
        for (const e of G().enemies) {
          if (e.dead) continue;
          const [x, y] = toM(e.x, e.y);
          if (x < 0 || y < 0 || x > w || y > h) continue;
          g.fillStyle = e.boss ? '#ff2846' : e.rare ? '#ffb43d' : e.aggro ? '#ff6a7a' : 'rgba(255,120,130,0.6)';
          g.fillRect(x - (e.boss ? 3 : 1.5), y - (e.boss ? 3 : 1.5), e.boss ? 6 : 3, e.boss ? 6 : 3);
        }
        for (const t of W.towns) { const [x, y] = toM(t.x, t.y); g.fillStyle = t.color; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
        for (const e of W.entrances) { const [x, y] = toM(e.x, e.y); g.fillStyle = '#c06bff'; g.fillRect(x - 3, y - 3, 6, 6); }
        // quest targets
        for (const id of this.tracked().slice(0, 3)) {
          const q = R.QUEST_BY_ID[id], a = S().char.quests.active[id];
          let tgt = null;
          if (PS.RPG.questComplete(id)) tgt = PS.RPG.npcPos(q.turnIn);
          else for (let i = 0; i < q.obj.length && !tgt; i++) if (a.p[i] < (q.obj[i].n && q.obj[i].t !== 'level' && q.obj[i].t !== 'key' ? q.obj[i].n : 1)) tgt = PS.RPG.objTarget(q, i);
          if (!tgt) continue;
          let [x, y] = toM(tgt.x, tgt.y);
          x = U.clamp(x, 6, w - 6); y = U.clamp(y, 6, h - 6);
          g.fillStyle = '#ffe14d'; g.font = '900 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(PS.RPG.questComplete(id) ? '?' : '!', x, y);
        }
        // the hero
        g.save(); g.translate(w / 2, h / 2); g.rotate(p.aim);
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4); g.lineTo(-2, 0); g.lineTo(-4, 4); g.closePath(); g.fill();
        g.restore();
      }
    },

    /* ================================================================ the panel */
    open(t, o) {
      const g = G();
      if (!g || !g.rpg) return;
      if (PS.Game.state !== 'play' && PS.Game.state !== 'panel') return;
      tab = t; opts = o || {};
      if (t !== 'npc' && t !== 'dungeon' && t !== 'bounties') sel = null;
      PS.Game.state = 'panel';
      PS.Input.clear();
      $('ovRpg').hidden = false;
      $('tooltip').hidden = true;
      this.render();
      PS.Audio.play('uiClick', { vol: 0.5 });
    },
    close() {
      $('ovRpg').hidden = true;
      $('tooltip').hidden = true;
      if (PS.Game.state === 'panel') { PS.Game.state = 'play'; PS.Game.last = performance.now(); }
      const ch = S() && S().char;
      if (ch) for (const it of ch.bag) delete it.isNew;
      PS.Input.clear();
      PS.Audio.play('uiBack', { vol: 0.4 });
    },
    openNpc(id) { sel = null; this.open('npc', { npc: id }); },
    openDungeon(id) { this.open('dungeon', { d: id }); },
    render() {
      const t = tab;
      const npcView = t === 'npc' || t === 'dungeon' || t === 'bounties';
      $('rpgTabs').innerHTML = TABS.map((x) => `<button class="rpg-tab${x.id === t ? ' sel' : ''}" data-tab="${x.id}">${ico(x.icon, 16)} ${x.name} <kbd>${x.key}</kbd></button>`).join('');
      $('rpgTabs').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; opts = {}; sel = null; this.render(); PS.Audio.play('uiClick', { vol: 0.4 }); }));
      const p = G().player, d = PS.RPG.load();
      $('rpgPanelMeta').innerHTML = `<span>${ico('coin', 14)} ${U.fmtNum(p.gold)}</span><span>${ico('crown', 14)} ${d.marks}</span><span>Level ${p.level}</span>`;
      const body = $('rpgBody');
      const scroll = body.scrollTop;
      body.className = 'rpg-panel-body v-' + t;
      body.innerHTML = npcView ? (t === 'npc' ? this.npcView(opts.npc) : t === 'dungeon' ? this.dungeonView(opts.d) : this.bountyView(opts.town)) : this[t + 'View']();
      body.scrollTop = scroll;
      this.wire(body);
    },
    /** one delegated handler per render: buttons carry data-act */
    wire(body) {
      body.querySelectorAll('[data-it]').forEach((b) => b.addEventListener('click', (e) => this.clickItem(b.dataset.it, e)));
      body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); this.act(b.dataset.act, b.dataset, b); }));
      body.querySelectorAll('select[data-slotsel]').forEach((s) => s.addEventListener('change', () => { craftSlot[s.dataset.slotsel] = s.value; }));
      const mc = body.querySelector('#rpgMapCanvas');
      if (mc) this.drawMap(mc);
    },
    clickItem(id, e) {
      const f = findItem(id);
      if (!f) return;
      const p = G().player;
      // a quick double-click equips (or takes off)
      if (sel === id && f.where === 'bag' && I.canWear(f.it, p.cls.id) && !(opts.npc && R.NPCS[opts.npc].role === 'vendor')) { PS.RPG.equip(f.it); sel = null; }
      else if (sel === id && f.where !== 'bag' && tab === 'char') { PS.RPG.unequip(f.where); sel = null; }
      else sel = id;
      void e;
      PS.Audio.play('uiHover', { vol: 0.4 });
      this.render();
    },
    act(a, ds) {
      const R_ = PS.RPG, ch = S().char;
      const f = sel ? findItem(sel) : null;
      switch (a) {
        case 'equip': if (f) { R_.equip(f.it); sel = null; } break;
        case 'unequip': if (f) { R_.unequip(f.where); sel = null; } break;
        case 'lock': if (f) f.it.lock = f.it.lock ? 0 : 1; break;
        case 'salvage': if (f && f.where === 'bag') { R_.salvage(f.it); sel = null; } break;
        case 'sell': if (f && f.where === 'bag') { R_.sell(f.it); sel = null; } break;
        case 'enhance': if (f) R_.enhance(f.it); break;
        case 'best': R_.botGear(); break;
        case 'sellJunk': R_.sellJunk(); break;
        case 'salvageJunk': { const list = ch.bag.filter((it) => it.r <= 1 && !it.lock); for (const it of list) R_.salvage(it); break; }
        case 'sort': ch.bag.sort((x, y) => (y.r - x.r) || (y.il - x.il) || x.sl.localeCompare(y.sl)); break;
        case 'accept': R_.acceptQuest(ds.q); break;
        case 'turnin': R_.turnIn(ds.q, ds.pick !== undefined ? +ds.pick : undefined); break;
        case 'abandon': R_.abandonQuest(ds.q); break;
        case 'buy': R_.buy(ds.id, +ds.n || 1); break;
        case 'craft': R_.craft(ds.id, craftSlot[ds.id] || null); break;
        case 'prof': profSel = ds.id; break;
        case 'spec': R_.chooseSpec(+ds.i); break;
        case 'retrain': if (R_.retrain()) { this.close(); return; } break;
        case 'travel': if (R_.travel(ds.town)) { this.close(); return; } break;
        case 'dungeon': this.close(); R_.enterDungeon(ds.d, ds.mode); return;
        case 'trial': this.close(); R_.startTrial(ds.id); return;
        case 'shop': R_.buyShop(ds.id); break;
        case 'take': R_.takeBounty(ds.town, +ds.i); break;
        case 'claim': R_.claimBounty(ds.town, +ds.i); break;
        case 'tab': tab = ds.tab; opts = {}; break;
        case 'npc': opts = { npc: ds.npc }; tab = 'npc'; break;
        case 'use': R_.useCons(ds.id); break;
        case 'close': this.close(); return;
      }
      if (!G() || !G().rpg) return;
      this.render();
    },

    /* ---------------------------------------------------------------- hero, gear and bag */
    charView() {
      const g = G(), s = S(), ch = s.char, p = g.player, st = p.stats, cls = p.cls;
      const slots = R.SLOTS.map((sl) => {
        const it = ch.eq[sl];
        return `<div class="eq-slot" data-slot="${sl}">${it ? itemCell(it, { equipped: true }) : `<span class="it empty" title="${R.SLOT_NAME[sl]}">${ico(R.SLOT_ICON[sl], 22, 'rgba(255,255,255,0.18)')}</span>`}<small>${R.SLOT_NAME[sl]}</small></div>`;
      }).join('');
      const f = sel ? findItem(sel) : null;
      const xpNeed = p.level >= R.CAP ? 'Level cap' : `${U.fmtNum(Math.floor(p.xp))} / ${U.fmtNum(p.xpNext)} xp`;
      const stats = [
        ['Max health', Math.round(st.maxHp)], ['Damage', pct(p.dm)], ['Attack speed', pct(p.as)], ['Critical chance', pct(Math.min(1, st.crit))],
        ['Critical damage', pct(st.critMult)], ['Armor', Math.round(st.armor) + ' (' + pct(1 - 60 / (60 + Math.max(0, st.armor))) + ')'], ['Regeneration', st.regen.toFixed(1) + '/s'],
        ['Area', pct(st.area)], ['Move speed', Math.round(st.speed)], ['Dodge', pct(st.dodge)], ['Lifesteal', (st.lifesteal * 100).toFixed(1) + '%'],
        ['Ability haste', '+' + pct(st.abilityHaste)], ['Magic find', '+' + Math.round(st.m.mf || 0) + '%'], ['Experience', pct(st.xp)], ['Gold find', pct(st.gold)],
        ['Boss damage', '+' + pct(st.bossDmg)],
      ];
      const sets = (s.sets || []).map((x) => {
        const set = R.SET_BY_ID[x.id];
        return `<div class="setrow"><b>${esc(set.name)} <small>${x.n} piece${x.n > 1 ? 's' : ''}</small></b>${Object.keys(set.bonus).map((n) => `<span class="${x.n >= +n ? 'on' : ''}">(${n}) ${esc(set.bonus[n].text)}</span>`).join('')}</div>`;
      }).join('');
      let detail = '<p class="muted">Select an item to see what you can do with it. Click twice to equip or take off.</p>';
      if (f) {
        const it = f.it, wearable = I.canWear(it, p.cls.id);
        detail = I.tip(it, p.cls.id, f.where === 'bag' && wearable ? (it.sl === 'ring' ? ch.eq.ring1 : ch.eq[it.sl]) : null, p.level)
          + `<div class="it-acts">${f.where === 'bag' ? `${wearable ? `<button class="btn btn-small btn-primary" data-act="equip">Equip</button>` : ''}<button class="btn btn-small" data-act="salvage" ${it.lock ? 'disabled' : ''}>Salvage</button>` : `<button class="btn btn-small" data-act="unequip">Take off</button>`}<button class="btn btn-small btn-ghost" data-act="lock">${it.lock ? 'Unlock' : 'Lock'}</button></div>`;
      }
      const cons = Object.keys(ch.cons).filter((id) => ch.cons[id] > 0).map((id) => { const c = R.CONS[id]; return `<button class="cons" data-act="use" data-id="${id}" data-tip="${esc('<b>' + c.name + '</b><br>' + c.text + '<br><i>Click to use</i>')}" style="--c:${c.color}">${ico(c.icon, 16)}<em>${ch.cons[id]}</em></button>`; }).join('');
      const mats = Object.keys(ch.mats).filter((id) => ch.mats[id] > 0 && R.MATS[id]).sort((a, b) => (R.MATS[a].tier - R.MATS[b].tier) || a.localeCompare(b)).map((id) => matChip(id)).join('');
      const qi = Object.keys(ch.mats).filter((id) => ch.mats[id] > 0 && R.QITEMS[id]).map((id) => matChip(id)).join('');
      return `<div class="char-grid">
        <section class="char-paper">
          <h3>${esc(cls.name)}${ch.spec >= 0 ? ` · <span style="color:${cls.branches[ch.spec].color}">${esc(cls.branches[ch.spec].name)}</span>` : ''}</h3>
          <div class="xpline">Level ${p.level} ${bar(p.level >= R.CAP ? 1 : p.xp, p.level >= R.CAP ? 1 : p.xpNext, '#c9a3ff')} <small>${xpNeed}</small></div>
          <div class="eq-grid">${slots}</div>
          ${sets ? `<h4>Sets</h4><div class="sets">${sets}</div>` : ''}
          <h4>Stats</h4><dl class="statlist">${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
        </section>
        <section class="char-bag">
          <h3>Bag <small>${ch.bag.length} / ${ch.bagMax}</small>
            <span class="bag-btns"><button class="btn btn-small" data-act="best">Equip best</button><button class="btn btn-small btn-ghost" data-act="sort">Sort</button><button class="btn btn-small btn-ghost" data-act="salvageJunk" title="Salvage every common and uncommon item that is not locked">Salvage junk</button></span></h3>
          <div class="bag">${ch.bag.map((it) => itemCell(it)).join('')}${'<span class="it empty"></span>'.repeat(Math.max(0, ch.bagMax - ch.bag.length))}</div>
          <div class="it-detail">${detail}</div>
          <h4>Consumables</h4><div class="conslist">${cons || '<span class="muted">None. Merchants sell potions; alchemists and cooks make better.</span>'}</div>
          <h4>Materials</h4><div class="mats">${mats || '<span class="muted">Gather ore and herbs, fish, and salvage gear.</span>'}</div>
          ${qi ? `<h4>Quest items</h4><div class="mats">${qi}</div>` : ''}
        </section>
      </div>`;
    },

    /* ---------------------------------------------------------------- quests */
    questsView() {
      const ch = S().char, active = this.tracked();
      const doneN = Object.keys(ch.quests.done).length;
      const avail = R.QUESTS.filter((q) => PS.RPG.questState(q.id) === 'available');
      const row = (q) => {
        const ready = PS.RPG.questComplete(q.id);
        const giver = R.NPCS[q.giver], turn = R.NPCS[q.turnIn];
        return `<div class="qrow${ready ? ' ready' : ''}">
          <div class="qhead"><b>${esc(q.name)}</b><small>Level ${q.lvl} · ${esc(R.TOWNS[turn.town].name)}</small></div>
          <p>${esc(q.text)}</p>
          <ul>${q.obj.map((o, i) => `<li class="${(ch.quests.active[q.id].p[i] >= ((o.n && o.t !== 'level' && o.t !== 'key') ? o.n : 1)) ? 'done' : ''}">${esc(PS.RPG.objText(q, i))}</li>`).join('')}</ul>
          <div class="qfoot">${ready ? `<span class="good">${ico('check', 14)} Return to ${esc(turn.name)}</span>` : `<span class="muted">From ${esc(giver.name)}</span>`}<span>${ico('coin', 13)} ${PS.RPG.questGold(q)} · ${U.fmtNum(PS.RPG.questXp(q))} xp${q.choice ? ' · choice of gear' : ''}</span><button class="btn btn-small btn-ghost" data-act="abandon" data-q="${q.id}">Abandon</button></div>
        </div>`;
      };
      const near = avail.slice(0, 12).map((q) => { const n = R.NPCS[q.giver]; return `<li><b>${esc(q.name)}</b> <small>level ${q.lvl}</small> · ${esc(n.name)}, ${esc(R.TOWNS[n.town].name)}</li>`; }).join('');
      return `<div class="quest-grid"><section><h3>Quest log <small>${active.length} active · ${doneN} of ${R.QUESTS.length} done</small></h3>
        ${active.length ? active.map((id) => row(R.QUEST_BY_ID[id])).join('') : '<p class="muted">No active quests. Townsfolk with a gold ! above their heads have work for you.</p>'}</section>
        <aside><h3>Available</h3>${near ? `<ul class="qavail">${near}</ul>` : '<p class="muted">Nothing new for your level. Explore further, or level up.</p>'}
        <h3>Bounties</h3>${this.bountyList()}</aside></div>`;
    },
    bountyList() {
      const ch = S().char, out = [];
      for (const tid in ch.bounties) for (const b of ch.bounties[tid].list) if (b.on) out.push(`<li class="${b.p >= b.n ? 'good' : ''}">${esc(PS.RPG.bountyText(b))} <small>${b.p}/${b.n} · ${esc(R.TOWNS[tid].name)}</small></li>`);
      return out.length ? `<ul class="qavail">${out.join('')}</ul>` : '<p class="muted">Take bounties from the board in any town.</p>';
    },
    bountyView(tid) {
      const ch = S().char, list = (ch.bounties[tid] || { list: [] }).list, t = R.TOWNS[tid];
      return `<section class="npc-view"><h3>${ico('scroll', 18)} ${esc(t.name)} bounty board</h3><p class="muted">Three jobs at a time; a new one is posted for each claimed. Hold up to six at once, from any towns. Each pays experience, gold and 2 Rift Marks, and often an item.</p>
        <div class="bounties">${list.map((b, i) => `<div class="bounty${b.on ? ' on' : ''}"><b>${esc(PS.RPG.bountyText(b))}</b><small>Level ${b.lvl}</small>${b.on ? bar(b.p, b.n, '#ffd35c') + `<span>${b.p}/${b.n}</span>` : ''}
          ${b.on ? (b.p >= b.n ? `<button class="btn btn-small btn-primary" data-act="claim" data-town="${tid}" data-i="${i}">Claim reward</button>` : '<span class="muted">In progress</span>') : `<button class="btn btn-small" data-act="take" data-town="${tid}" data-i="${i}">Take it</button>`}</div>`).join('')}</div></section>`;
    },

    /* ---------------------------------------------------------------- the map */
    mapView() {
      const ch = S().char, travel = opts.travel;
      const wps = W.towns.map((t) => {
        const known = ch.wp[t.id], cost = PS.RPG.travelCost(t);
        return `<li style="--c:${t.color}">${ico('house', 14, t.color)} <b>${esc(t.name)}</b> <small>${esc(R.ZONES[t.zone].name)}</small>${known ? (travel ? `<button class="btn btn-small" data-act="travel" data-town="${t.id}">Travel · ${cost} gold</button>` : '') : '<span class="muted">undiscovered</span>'}</li>`;
      }).join('');
      return `<div class="map-grid"><div class="map-wrap"><canvas id="rpgMapCanvas"></canvas></div>
        <aside><h3>Waypoints</h3>${travel ? '' : '<p class="muted">Travel from any town\'s waypoint stone.</p>'}<ul class="wps">${wps}</ul>
        <h3>Zones</h3><ul class="zones">${Object.values(R.ZONES).map((z) => `<li><b>${esc(z.name)}</b> <small>levels ${z.lvl.join('–')}</small></li>`).join('')}</ul></aside></div>`;
    },
    drawMap(cv) {
      const wrap = cv.parentNode, s = S(), ch = s.char, p = G().player;
      const map = PS.RPGRender.worldMap();
      const aw = wrap.clientWidth || 700, ah = wrap.clientHeight || 520;
      const k = Math.min(aw / map.width, ah / map.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(map.width * k * dpr); cv.height = Math.round(map.height * k * dpr);
      cv.style.width = Math.round(map.width * k) + 'px'; cv.style.height = Math.round(map.height * k) + 'px';
      const g = cv.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.drawImage(map, 0, 0, cv.width, cv.height);
      const wk = (cv.width / R.W);
      g.setTransform(wk, 0, 0, wk, 0, 0);
      const txt = (t, x, y, col, size, weight) => { g.font = `${weight || 700} ${size / wk}px "Hanken Grotesk", system-ui`; g.textAlign = 'center'; g.lineWidth = 3 / wk; g.strokeStyle = 'rgba(10,6,20,0.85)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
      for (const id in R.AREAS) { const a = R.AREAS[id], known = ch.disc[id]; g.strokeStyle = known ? 'rgba(255,233,168,0.5)' : 'rgba(255,255,255,0.15)'; g.lineWidth = 2 / wk; g.setLineDash([6 / wk, 6 / wk]); g.beginPath(); g.arc(a.at[0], a.at[1], a.r, 0, 7); g.stroke(); g.setLineDash([]); txt(known ? a.name + ' ' + a.lvl.join('–') : '?', a.at[0], a.at[1], known ? '#ffe9a8' : 'rgba(255,255,255,0.5)', 11, 700); }
      for (const e of W.entrances) { g.fillStyle = '#c06bff'; g.fillRect(e.x - 70, e.y - 70, 140, 140); txt(e.name + ' (' + e.lvl + ')', e.x, e.y - 110, '#e0a8ff', 11, 800); }
      for (const b of W.bosses) { g.strokeStyle = '#ff4d6d'; g.lineWidth = 3 / wk; g.beginPath(); g.arc(b.x, b.y, 160, 0, 7); g.stroke(); txt(R.BOSSES[b.id].name + ' (' + b.lvl + ')', b.x, b.y + 260, '#ff8a9a', 10, 700); }
      for (const t of W.towns) { g.fillStyle = ch.wp[t.id] ? t.color : 'rgba(200,200,200,0.5)'; g.beginPath(); g.arc(t.x, t.y, 140, 0, 7); g.fill(); txt(t.name, t.x, t.y - 200, ch.wp[t.id] ? t.color : '#ccc', 14, 800); }
      for (const z of Object.values(R.ZONES)) { const a = z.areas[0]; if (a) txt(z.name.toUpperCase(), a.at[0], a.at[1] - a.r - 120, 'rgba(255,255,255,0.75)', 13, 900); }
      // quest targets
      for (const id of this.tracked()) {
        const q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
        let tgt = null;
        if (PS.RPG.questComplete(id)) tgt = PS.RPG.npcPos(q.turnIn);
        else for (let i = 0; i < q.obj.length && !tgt; i++) if (a.p[i] < ((q.obj[i].n && q.obj[i].t !== 'level' && q.obj[i].t !== 'key') ? q.obj[i].n : 1)) tgt = PS.RPG.objTarget(q, i);
        if (tgt) txt(PS.RPG.questComplete(id) ? '?' : '!', tgt.x, tgt.y, '#ffe14d', 22, 900);
      }
      if (!s.dun) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p.x, p.y, 7 / wk, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2 / wk; g.stroke(); }
    },

    /* ---------------------------------------------------------------- professions and crafting */
    profView() {
      const s = S(), ch = s.char;
      const profs = R.PROF_IDS.map((id) => {
        const pr = ch.prof[id], d = R.PROFS[id];
        return `<button class="prof${profSel === id ? ' sel' : ''}" data-act="prof" data-id="${id}" style="--c:${d.color}">${ico(d.icon, 20)}<b>${d.name}</b><span>${pr.lv} / ${R.PROF_MAX}</span>${bar(pr.lv >= R.PROF_MAX ? 1 : pr.xp, pr.lv >= R.PROF_MAX ? 1 : R.profReq(pr.lv), d.color)}</button>`;
      }).join('');
      const d = R.PROFS[profSel], lv = ch.prof[profSel].lv;
      let body = `<p>${esc(d.text)}</p>`;
      if (d.kind === 'gather') {
        body += `<p class="muted">Tiers by skill: ${[1, 2, 3, 4, 5, 6].map((t) => `${R.ZONES[Object.keys(R.ZONES)[t - 1]].name}: ${R.tierSkill(t)}`).join(' · ')}</p>`
          + (profSel === 'fishing' ? '<p>Stand at a shimmering spot by the shore and press R to cast. Wait for the bite, then press R again while the needle sits in the gold. Higher skill widens the gold.</p>' : '<p>Walk up to a node and press R. Moving or being hit breaks the channel. Nodes come back after a while.</p>');
      } else {
        const inTown = !!s.inTown;
        if (!inTown) body += `<p class="warn">${ico('house', 14)} Crafting needs a town's workbench. You can browse recipes anywhere.</p>`;
        const rcs = R.RECIPES.filter((r) => r.prof === profSel).sort((a, b) => a.skill - b.skill);
        body += `<div class="recipes">${rcs.map((rc) => {
          const can = PS.RPG.canCraft(rc), locked = lv < rc.skill;
          const out = rc.kind === 'cons' ? `${rc.n}× ${esc(consName(rc.out))}` : rc.kind === 'mat' ? `${rc.n}× ${esc(R.MATS[rc.out].name)}` : rc.kind === 'gear' ? `Item level ${rc.il}+, uncommon to epic` : `Set piece, item level ${rc.il}`;
          const slots = rc.kind === 'gear' ? rc.slots : rc.kind === 'set' ? R.ARMOR_SLOTS.concat(rc.set === 'sevenwinds' ? ['neck', 'ring', 'trinket'] : []) : null;
          const slotSel = slots ? `<select data-slotsel="${rc.id}"><option value="">Random slot</option>${slots.map((sl) => `<option value="${sl}"${craftSlot[rc.id] === sl ? ' selected' : ''}>${R.SLOT_NAME[sl]}</option>`).join('')}</select>` : '';
          return `<div class="recipe${locked ? ' locked' : ''}"><div><b>${esc(rc.name)}</b><small>Skill ${rc.skill} · ${out}</small>
            <div class="mats">${Object.keys(rc.mats).map((m) => matChip(m, rc.mats[m])).join('')}</div></div>
            <div class="rc-act">${slotSel}<button class="btn btn-small${can && inTown ? ' btn-primary' : ''}" data-act="craft" data-id="${rc.id}" ${can && inTown ? '' : 'disabled'}>${locked ? 'Skill ' + rc.skill : 'Craft'}</button></div></div>`;
        }).join('')}</div>`;
      }
      return `<div class="prof-grid"><aside class="profs">${profs}</aside><section><h3>${ico(d.icon, 18)} ${d.name} <small>${lv} / ${R.PROF_MAX}</small></h3>${body}</section></div>`;
    },

    /* ---------------------------------------------------------------- talents and spec */
    talentsView(atTrainer) {
      const s = S(), ch = s.char, p = G().player, cls = p.cls;
      const trainer = atTrainer || (opts.npc && R.NPCS[opts.npc].role === 'trainer');
      const cols = cls.branches.map((br, bi) => {
        const pas = R.SPEC_PASSIVE[cls.id][bi];
        const chosen = ch.spec === bi;
        const nodes = br.nodes.map((n, i) => {
          const at = chosen ? R.SPEC_LEVELS[i] : ch.spec >= 0 && i === 0 ? R.OFF_LEVELS[[0, 1, 2].filter((x) => x !== ch.spec).indexOf(bi)] : null;
          const on = i < p.talents[bi];
          return `<div class="tnode${on ? ' on' : ''}" data-tip="${esc('<b>' + n.name + '</b><br>' + n.desc)}">${ico(n.icon, 18)}<div><b>${esc(n.name)}</b><small>${on ? 'Learned' : at ? 'Level ' + at : chosen || ch.spec < 0 ? '' : 'Other path'}</small><span>${esc(n.desc)}</span></div></div>`;
        }).join('');
        let btn = '';
        if (ch.spec < 0) btn = p.level >= 5 ? `<button class="btn btn-primary" data-act="spec" data-i="${bi}">Choose ${esc(br.name)}</button>` : '<span class="muted">Choose at level 5</span>';
        else if (!chosen) btn = trainer ? `<button class="btn btn-small" data-act="spec" data-i="${bi}">Switch here · ${PS.RPG.respecCost()} gold</button>` : '<span class="muted">Switch at a trainer</span>';
        else btn = `<span class="good">${ico('check', 14)} Your path</span>`;
        return `<div class="branch${chosen ? ' chosen' : ''}" style="--c:${br.color}"><h4>${esc(br.name)}</h4><p class="pas">${ico('star', 13)} ${esc(pas.text)}</p>${nodes}<div class="bfoot">${btn}</div></div>`;
      }).join('');
      const specSets = R.SETS.filter((st) => st.cls === cls.id).map((st) => `<span class="chip" data-tip="${esc('<b>' + st.name + '</b><br>' + Object.keys(st.bonus).map((n) => '(' + n + ') ' + st.bonus[n].text).join('<br>'))}">${ico('armor', 13)} ${esc(st.name)} <small>${st.tier === 'rift' ? '6 pieces' : st.tier === 'dungeon' ? '4 pieces' : ''}${st.spec !== undefined && st.spec >= 0 ? ' · ' + esc(cls.branches[st.spec].name) : ''}</small></span>`).join('');
      return `<section class="talents"><p>Your specialisation grants a passive and its path's talents at levels ${R.SPEC_LEVELS.join(', ')}; at ${R.OFF_LEVELS.join(' and ')} you learn the first talent of each other path.${trainer ? '' : ' Trainers in town can change your path or let you retrain your skills.'}</p>
        <div class="branches">${cols}</div>
        ${trainer ? `<div class="retrain"><b>Retrain skills</b><p class="muted">Forget every skill and tome and choose again, one card per level. ${PS.RPG.retrainCost()} gold.</p><button class="btn btn-small" data-act="retrain">Retrain</button></div>` : ''}
        <h4>Your class's sets</h4><div class="chips">${specSets}</div></section>`;
    },

    /* ---------------------------------------------------------------- the event */
    eventView(atShop) {
      const d = PS.RPG.load(), shop = atShop || (opts.npc && R.NPCS[opts.npc].role === 'quartermaster');
      const done = Object.keys(d.chal).length;
      const chal = R.CHALLENGES.map((c) => `<li class="${d.chal[c.id] ? 'done' : ''}">${d.chal[c.id] ? ico('check', 14) : ico('target', 14)}<div><b>${esc(c.name)}</b><span>${esc(c.text)}</span></div><em>${c.marks}</em></li>`).join('');
      const ess = [['lv10', 'Reach level 10'], ['lv20', 'Reach level 20'], ['lv30', 'Reach level 30'], ['lv40', 'Reach level 40'], ['heroic', 'First Heroic clear']]
        .map(([k, t]) => `<li class="${d.ess[k] ? 'done' : ''}">${ico('essence', 13)} ${t} <em>${R.ESSENCE[k]}</em></li>`).join('')
        + Object.keys(R.DUNGEONS).map((id) => `<li class="${d.ess['d_' + id] ? 'done' : ''}">${ico('essence', 13)} Clear ${esc(R.DUNGEONS[id].name)} <em>${id === 'throne' ? R.ESSENCE.throne : R.ESSENCE.dung}</em></li>`).join('');
      const stock = R.SHOP.map((it) => `<div class="shopit"><span class="sico">${ico(it.icon, 22)}</span><div><b>${esc(it.name)}</b><small>${esc(it.text)}</small></div>${shop ? `<button class="btn btn-small${d.marks >= it.cost ? ' btn-primary' : ''}" data-act="shop" data-id="${it.id}" ${d.marks >= it.cost ? '' : 'disabled'}>${ico('crown', 12)} ${it.cost}</button>` : `<em>${it.cost}</em>`}</div>`).join('');
      return `<div class="event-grid"><section><h3>${esc(R.EVENT.name)} <small>${d.marks} Rift Marks · ${d.marksTotal} earned</small></h3>
        <p class="muted">Rift Marks come from challenges, bounties, dungeons, trials, world bosses and hidden treasure. Spend them with Quartermaster Juno in Brightwater.</p>
        <h4>Challenges <small>${done} / ${R.CHALLENGES.length}</small></h4><ul class="chal">${chal}</ul></section>
        <aside><h4>Quartermaster's stock</h4>${shop ? '' : '<p class="muted">Visit Quartermaster Juno in Brightwater to buy.</p>'}<div class="shop">${stock}</div>
        <h4>Essence for the rift</h4><p class="muted">Paid once each, into the main game's skill tree.</p><ul class="ess">${ess}</ul></aside></div>`;
    },

    /* ---------------------------------------------------------------- townsfolk */
    npcView(id) {
      const n = R.NPCS[id], ch = S().char, p = G().player;
      const ready = R.QUESTS.filter((q) => q.turnIn === id && ch.quests.active[q.id] && PS.RPG.questComplete(q.id));
      const avail = R.QUESTS.filter((q) => q.giver === id && PS.RPG.questState(q.id) === 'available');
      const active = R.QUESTS.filter((q) => (q.giver === id || q.turnIn === id) && ch.quests.active[q.id] && !PS.RPG.questComplete(q.id));
      const low = R.QUESTS.filter((q) => q.giver === id && PS.RPG.questState(q.id) === 'low');
      let h = `<section class="npc-view"><div class="npc-head" style="--c:${n.color}"><span class="npc-ico">${ico('user', 30)}</span><div><h3>${esc(n.name)}</h3><p>“${esc(n.line)}”</p></div></div>`;
      for (const q of ready) {
        h += `<div class="qbox ready"><h4>${ico('check', 16)} ${esc(q.name)}</h4><p>${esc(q.done || 'Thank you, hero.')}</p><p class="rew">${ico('coin', 13)} ${PS.RPG.questGold(q)} gold · ${U.fmtNum(PS.RPG.questXp(q))} xp${q.extra ? this.extraText(q.extra) : ''}</p>`;
        if (q.choice) {
          const items = PS.RPG.questChoices(q);
          h += `<p class="muted">Choose your reward:</p><div class="choices">${items.map((it, i) => `<button class="qchoice" data-act="turnin" data-q="${q.id}" data-pick="${i}">${itemCell(it).replace('<button', '<span').replace(/<\/button>$/, '</span>')}<span>${esc(I.name(it))}</span></button>`).join('')}</div>`;
        } else h += `<button class="btn btn-primary" data-act="turnin" data-q="${q.id}">Complete quest</button>`;
        h += '</div>';
      }
      for (const q of avail) {
        h += `<div class="qbox"><h4>${ico('scroll', 16)} ${esc(q.name)} <small>Level ${q.lvl}</small></h4><p>${esc(q.text)}</p><ul>${q.obj.map((o, i) => `<li>${esc(PS.RPG.objText(q, i))}</li>`).join('')}</ul>
          <p class="rew">${ico('coin', 13)} ${PS.RPG.questGold(q)} gold · ${U.fmtNum(PS.RPG.questXp(q))} xp${q.choice ? ' · a choice of gear' : ''}${q.extra ? this.extraText(q.extra) : ''}</p><button class="btn btn-primary" data-act="accept" data-q="${q.id}">Accept</button></div>`;
      }
      for (const q of active) h += `<div class="qbox dim"><h4>${esc(q.name)}</h4><ul>${q.obj.map((o, i) => `<li>${esc(PS.RPG.objText(q, i))}</li>`).join('')}</ul></div>`;
      if (!ready.length && !avail.length && !active.length && low.length) h += `<p class="muted">“Come back when you are a little stronger.” (level ${Math.min(...low.map((q) => Math.max(q.lvl - 3, q.minLevel || 0)))})</p>`;
      // what they do besides quests
      switch (n.role) {
        case 'vendor': h += this.vendorView(); break;
        case 'smith': h += this.smithView(); break;
        case 'trainer': h += `<div class="svc">${this.talentsView(true)}</div>`; break;
        case 'quartermaster': h += `<div class="svc">${this.eventView(true)}</div>`; break;
        case 'warden': h += this.wardenView(); break;
        case 'trials': h += this.trialsView(); break;
        case 'stable': h += `<div class="svc"><p>${ch.mount ? 'Your mount is ready. Press V to ride: twice as fast when nothing is chasing you. Taking a hit, attacking or entering a dungeon puts you back on foot.' : p.level >= 10 ? 'Bring treats for the steeds and one is yours. (Swift as the Wind)' : 'Come back at level 10 and we will find you a steed.'}</p></div>`; break;
      }
      return h + '</section>';
    },
    extraText(x) {
      const out = [];
      if (x.cons) for (const k in x.cons) out.push(x.cons[k] + '× ' + consName(k));
      if (x.mats) for (const k in x.mats) out.push(x.mats[k] + '× ' + (R.MATS[k] || R.QITEMS[k]).name);
      if (x.marks) out.push(x.marks + ' Rift Marks');
      if (x.mount) out.push('a mount');
      return out.length ? ' · ' + esc(out.join(', ')) : '';
    },
    vendorView() {
      const ch = S().char, p = G().player;
      const f = sel ? findItem(sel) : null;
      const wares = R.VENDOR.map((id) => { const c = R.CONS[id], pr = R.VENDOR_PRICE(c); return `<div class="ware" data-tip="${esc('<b>' + c.name + '</b><br>' + c.text)}">${ico(c.icon, 18, c.color)}<b>${esc(c.name)}</b><small>${ch.cons[id] || 0} owned</small><button class="btn btn-small" data-act="buy" data-id="${id}" data-n="1" ${p.gold >= pr ? '' : 'disabled'}>${pr}g</button><button class="btn btn-small btn-ghost" data-act="buy" data-id="${id}" data-n="5" ${p.gold >= pr * 5 ? '' : 'disabled'}>×5</button></div>`; }).join('');
      return `<div class="svc vendor"><div><h4>Wares</h4><div class="wares">${wares}</div></div>
        <div><h4>Sell <small>select an item from your bag</small> <button class="btn btn-small" data-act="sellJunk">Sell commons and uncommons</button></h4>
        <div class="bag">${ch.bag.map((it) => itemCell(it)).join('')}</div>
        ${f && f.where === 'bag' ? `<div class="it-detail">${I.tip(f.it, p.cls.id, null, p.level)}<div class="it-acts"><button class="btn btn-small btn-primary" data-act="sell" ${f.it.lock ? 'disabled' : ''}>Sell for ${I.value(f.it)} gold</button><button class="btn btn-small btn-ghost" data-act="lock">${f.it.lock ? 'Unlock' : 'Lock'}</button></div></div>` : ''}</div></div>`;
    },
    smithView() {
      const ch = S().char, p = G().player;
      const f = sel ? findItem(sel) : null;
      const eq = R.SLOTS.map((sl) => ch.eq[sl]).filter(Boolean);
      let detail = '<p class="muted">Select a worn or carried item to enhance it (+5% to everything it gives, per level, up to +10) or to break it down.</p>';
      if (f) {
        const it = f.it, c = PS.RPG.enhCost(it), max = (it.en || 0) >= R.ENH_MAX;
        detail = I.tip(it, p.cls.id, null, p.level) + `<div class="enh">${max ? '<b>Fully enhanced.</b>' : `<b>+${it.en || 0} → +${(it.en || 0) + 1}</b><span>${ico('coin', 13)} ${c.gold} gold</span>${c.stone ? matChip('stone', c.stone) : ''}${c.stone2 ? matChip('stone2', c.stone2) : ''}<span>${Math.round(c.chance * 100)}% chance</span>`}</div>
          <div class="it-acts">${max ? '' : `<button class="btn btn-small btn-primary" data-act="enhance">Enhance</button>`}${f.where === 'bag' ? `<button class="btn btn-small" data-act="salvage" ${it.lock ? 'disabled' : ''}>Salvage</button>` : ''}</div>`;
      }
      return `<div class="svc smith"><div><h4>Worn</h4><div class="bag">${eq.map((it) => itemCell(it, { equipped: true })).join('')}</div><h4>Bag <button class="btn btn-small btn-ghost" data-act="salvageJunk">Salvage commons and uncommons</button></h4><div class="bag">${ch.bag.map((it) => itemCell(it)).join('')}</div></div>
        <div class="it-detail">${detail}</div></div>`;
    },
    wardenView() {
      const ch = S().char, p = G().player;
      const rows = Object.keys(R.DUNGEONS).map((id) => { const d = R.DUNGEONS[id]; return `<li><b>${esc(d.name)}</b> <small>level ${d.lvl} · ${esc(R.ZONES[d.zone].name)} · boss: ${esc(R.BOSSES[d.boss].name)}</small> ${ch.dung.cleared[id] ? `<span class="good">cleared ×${ch.dung.cleared[id]}</span>` : ''}</li>`; }).join('');
      return `<div class="svc"><h4>Dungeons</h4><ul class="qavail">${rows}</ul>
        <p><b>Heroic</b> (level ${R.CAP}): any dungeon you have cleared, rebuilt at level ${R.HEROIC_LVL} with better loot, rift set pieces and Rift Marks. Your first Heroic clear grants a Keystone.</p>
        <p><b>Keystones</b>: a timed run (${Math.round(R.KEY_TIME / 60)} minutes). Every level makes foes 11% tougher and 7% deadlier, and pays more. Beat the clock and the key rises.</p>
        <p>${ch.dung.key ? `Your keystone: <b>+${ch.dung.key}</b> · best in time: +${ch.dung.bestKey}` : 'You hold no keystone yet.'} · Heroic clears: ${ch.dung.heroic}${p.level < R.CAP ? ` · Heroics open at level ${R.CAP}` : ''}</p></div>`;
    },
    trialsView() {
      const ch = S().char, p = G().player;
      return `<div class="svc"><h4>The Proving Grounds</h4><p class="muted">Arena fights at your own level, anywhere you stand. First victories pay the most Rift Marks; every win pays an item and gold. Falling ends the trial without cost.</p>
        <div class="trials">${Object.keys(R.TRIALS).map((id) => { const t = R.TRIALS[id]; return `<div class="trial">${ico(t.icon, 24)}<div><b>${esc(t.name)}</b><span>${esc(t.text)}</span><small>${ch.trials[id] ? `Won ×${ch.trials[id]} · ${t.repeat} Marks` : `First win: ${t.marks} Marks`}</small></div><button class="btn btn-small btn-primary" data-act="trial" data-id="${id}" ${p.level >= 5 ? '' : 'disabled'}>${p.level >= 5 ? 'Enter' : 'Level 5'}</button></div>`; }).join('')}</div></div>`;
    },
    dungeonView(id) {
      const d = R.DUNGEONS[id], ch = S().char, p = G().player, cleared = ch.dung.cleared[id];
      const gap = d.lvl - p.level;
      const heroOk = p.level >= R.CAP && cleared, keyOk = heroOk && ch.dung.key > 0;
      return `<section class="npc-view"><h3>${ico('skull', 20)} ${esc(d.name)}</h3><p>${esc(R.ZONES[d.zone].name)} · boss: <b>${esc(R.BOSSES[d.boss].name)}</b>, ${esc(R.BOSSES[d.boss].title)} · guarded by ${esc(d.mini.name)}</p>
        <div class="dmodes">
          <div class="dmode"><b>Normal</b><span>Level ${d.lvl}. Five rooms of foes, a mini-boss, a hidden treasure room and the boss. Rare and set gear; your first clear pays ${id === 'throne' ? R.ESSENCE.throne : R.ESSENCE.dung} Essence.</span>${gap >= 3 ? `<small class="warn">${gap >= 6 ? 'Far too dangerous' : 'Dangerous'} at your level.</small>` : ''}<button class="btn btn-primary" data-act="dungeon" data-d="${id}" data-mode="normal">Enter</button></div>
          <div class="dmode${heroOk ? '' : ' locked'}"><b>Heroic</b><span>Level ${R.HEROIC_LVL}. Tougher, deadlier, epic loot, rift set pieces and 6 Rift Marks.</span><button class="btn" data-act="dungeon" data-d="${id}" data-mode="heroic" ${heroOk ? '' : 'disabled'}>${heroOk ? 'Enter Heroic' : p.level < R.CAP ? 'Level ' + R.CAP : 'Clear it first'}</button></div>
          <div class="dmode${keyOk ? '' : ' locked'}"><b>Keystone ${ch.dung.key ? '+' + ch.dung.key : ''}</b><span>Beat the boss within ${Math.round(R.KEY_TIME / 60)} minutes to raise your key. Higher keys, better loot.</span><button class="btn" data-act="dungeon" data-d="${id}" data-mode="key" ${keyOk ? '' : 'disabled'}>${keyOk ? 'Start the clock' : 'Needs a keystone'}</button></div>
        </div></section>`;
    },

    /* ================================================================ keys and pad */
    onKey(code) {
      const st = PS.Game.state, s = S();
      if (!s) return;
      if (st === 'panel') {
        const t = KEY_TAB[code];
        if (t) { if (t === tab) this.close(); else { tab = t; opts = {}; sel = null; this.render(); } }
        else if (code === 'KeyR' && (tab === 'npc' || tab === 'bounties' || tab === 'dungeon')) this.close();
        return;
      }
      if (KEY_TAB[code]) { this.open(KEY_TAB[code]); return; }
      switch (code) {
        case 'KeyR': PS.RPG.interact(); break;
        case 'Digit1': case 'Numpad1': PS.RPG.usePotion(); break;
        case 'Digit2': case 'Numpad2': PS.RPG.useFood(); break;
        case 'Digit3': case 'Numpad3': PS.RPG.useElixir(); break;
        case 'Digit4': case 'Numpad4': case 'KeyH': PS.RPG.hearth(); break;
        case 'KeyV': PS.RPG.toggleMount(); break;
      }
    },
    onPad(btn) {
      const st = PS.Game.state;
      if (st === 'panel') {
        if (btn === 'b') { this.close(); return true; }
        if (btn === 'left' || btn === 'right') {
          const i = Math.max(0, TABS.findIndex((x) => x.id === tab));
          tab = TABS[(i + (btn === 'left' ? TABS.length - 1 : 1)) % TABS.length].id; opts = {}; sel = null; this.render();
          return true;
        }
        if (btn === 'up' || btn === 'down') { $('rpgBody').scrollBy({ top: btn === 'up' ? -240 : 240, behavior: 'smooth' }); return true; }
        return true;
      }
      if (btn === 'y') { PS.RPG.interact(); return true; }
      if (btn === 'up') { PS.RPG.usePotion(); return true; }
      if (btn === 'down') { this.open('char'); return true; }
      if (btn === 'left') { PS.RPG.toggleMount(); return true; }
      if (btn === 'right') { this.open('quests'); return true; }
      return false;
    },
  };

  PS.RPGUI = RPGUI;
})();
