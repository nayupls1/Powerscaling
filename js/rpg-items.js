/* POWERSCALING — Riftlands Saga: items. An item is saved as a few fields ({ b, sl, il, r, s, set, u, en, cls }) and everything
   else (its stats, name, value) is derived from them, the stats from its own seed. So a bag of sixty items stays small. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData;
  const RAR = R.RARITY;

  let uid = 1;
  // what a set's pieces are called: "Bloodreaver's Gauntlets", "Seven Winds Band"
  const SET_TAG = {
    bloodreaver: 'Bloodreaver\'s', crimsontide: 'Crimson Tide', bastion: 'Unbroken', aegis: 'Aegis', warmaster: 'Warmaster\'s', conqueror: 'Conqueror\'s',
    cinderheart: 'Cinderheart', eternalpyre: 'Eternal Pyre', spellweaver: 'Spellweaver\'s', paradox: 'Paradox', ashborn: 'Ashborn', undying: 'Undying Phoenix',
    deadeye: 'Deadeye\'s', eaglelord: 'Eagle Lord\'s', venomstalker: 'Venomstalker', apex: 'Apex Predator\'s', galeborn: 'Galeborn', stormstride: 'Stormstride',
    artisan_plate: 'Artisan\'s', artisan_cloth: 'Artisan\'s', artisan_leather: 'Artisan\'s', sevenwinds: 'Seven Winds', kaldor: 'Kaldor\'s', treasure: 'Treasure Hunter\'s',
    riftwarden: 'Riftwarden\'s', riftweaver: 'Riftweaver\'s', riftstalker: 'Riftstalker\'s',
  };
  const cache = new Map(); // item -> derived stats; rebuilt when an item's enhancement changes

  /** a seeded generator for an item's own rolls */
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const slotKey = (sl) => (sl === 'ring1' || sl === 'ring2' ? 'ring' : sl);
  const tierOf = (il) => Math.max(1, Math.min(6, 1 + Math.floor((il - 1) / 7)));

  const I = {
    uid() { return 'i' + Date.now().toString(36) + (uid++).toString(36); },
    slotKey, tierOf,
    /** what kind of armour an item is, or null for weapons and jewellery */
    armorType(it) { return it.at || null; },
    /** whether a hero of this class can wear the item */
    canWear(it, cls) {
      if (it.cls && it.cls !== cls) return false;
      if (it.at && it.at !== R.ARMOR_TYPE[cls]) return false;
      return true;
    },
    reqLevel(it) { return Math.max(1, Math.min(R.CAP, it.il - 2)); },

    /**
     * Roll a new item.
     *   o.il    item level          o.cls  the class it is for (armour type and weapons follow)
     *   o.slot  a fixed slot        o.minR / o.maxR  rarity bounds (indexes into RARITY)
     *   o.mf    magic find, %       o.set  a set id, o.uniq  a unique id, o.rng  a random source (defaults to Math.random)
     */
    roll(o) {
      const rnd = o.rng || Math.random;
      const cls = o.cls || 'vanguard';
      if (o.uniq) return I.make({ uniq: o.uniq, il: o.il, cls, rnd });
      if (o.set) return I.make({ set: o.set, il: o.il, cls, slot: o.slot, rnd });
      // rarity: magic find leans every roll toward the rarer end
      let r = 0;
      if (o.r !== undefined) r = o.r;
      else {
        const mf = (o.mf || 0) / 100, minR = o.minR || 0, maxR = o.maxR === undefined ? 4 : o.maxR;
        let tot = 0;
        const w = [];
        for (let i = 0; i <= 4; i++) {
          const v = i < minR || i > maxR ? 0 : RAR[i].w * (i > 0 ? 1 + mf * i * 0.6 : 1);
          w.push(v); tot += v;
        }
        let x = rnd() * tot;
        for (let i = 0; i <= 4; i++) { x -= w[i]; if (x <= 0) { r = i; break; } }
      }
      if (r === 4) {
        // a legendary is one of the named uniques that can fill that slot for this class
        const pool = Object.keys(R.UNIQUES).filter((id) => { const u = R.UNIQUES[id]; return (!u.cls || u.cls === cls) && (!o.slot || slotKey(o.slot) === u.slot); });
        if (pool.length) return I.make({ uniq: pool[(rnd() * pool.length) | 0], il: o.il, cls, rnd });
        r = 3;
      }
      return I.make({ r, il: o.il, cls, slot: o.slot, rnd });
    },
    /** build an item record: { uniq } | { set, slot? } | { r, slot? } */
    make(o) {
      const rnd = o.rnd || Math.random, cls = o.cls, il = Math.max(1, Math.round(o.il));
      const it = { id: I.uid(), il, r: 0, s: (rnd() * 4294967296) >>> 0, en: 0 };
      let slot = o.slot ? slotKey(o.slot) : null;
      if (o.uniq) {
        const u = R.UNIQUES[o.uniq];
        it.u = o.uniq; it.r = 4; slot = u.slot;
        if (u.cls) it.cls = u.cls;
        if (u.base) it.b = u.base;
      } else if (o.set) {
        const st = R.SET_BY_ID[o.set];
        it.set = o.set; it.r = 5;
        const slots = st.slots.map(slotKey);
        slot = slot && slots.includes(slot) ? slot : slots[(rnd() * slots.length) | 0];
        if (st.cls) it.cls = st.cls;
      } else {
        it.r = o.r || 0;
        if (!slot) {
          // weapons and chest pieces a little more often: they matter most
          const pool = ['weapon', 'weapon', 'offhand', 'head', 'shoulders', 'chest', 'chest', 'hands', 'legs', 'feet', 'neck', 'ring', 'ring', 'trinket'];
          slot = pool[(rnd() * pool.length) | 0];
        }
      }
      it.sl = slot;
      if (R.ARMOR_SLOTS.includes(slot)) {
        it.at = it.cls ? R.ARMOR_TYPE[it.cls] : R.ARMOR_TYPE[cls];
        if (!it.cls && !o.set && !o.uniq) delete it.cls;
      } else if (slot === 'weapon' || slot === 'offhand') {
        it.cls = it.cls || cls;
        if (!it.b) {
          const list = slot === 'weapon' ? R.WEAPONS[it.cls] : R.OFFHANDS[it.cls];
          it.b = list[(rnd() * list.length) | 0].id;
        }
      }
      if (o.set && R.ARMOR_SLOTS.includes(slot)) it.at = R.ARMOR_TYPE[it.cls || cls];
      return it;
    },
    /** the base (weapon or off-hand) definition of an item, if it has one */
    base(it) {
      if (!it.b || !it.cls) return null;
      return (it.sl === 'weapon' ? R.WEAPONS[it.cls] : R.OFFHANDS[it.cls]).find((w) => w.id === it.b) || null;
    },

    /**
     * Derived numbers: { wdmg, list: [[stat, value, kind]], score } where kind is 'base' | 'affix'.
     * wdmg is a weapon's damage, a multiplier on everything the hero deals (dmgMore *= 1 + wdmg).
     */
    stats(it) {
      const key = it.s + ':' + it.en + ':' + it.il;
      const c = cache.get(it);
      if (c && c.key === key) return c;
      const rnd = rng(it.s), rar = RAR[it.r], il = it.il, sl = it.sl;
      const enh = 1 + 0.05 * (it.en || 0);
      const mult = rar.mult * enh;
      const list = [];
      const val = (st, k) => (R.STATS[st].a + R.STATS[st].b * il) * mult * k;
      let wdmg = 0;
      // base stats by slot
      if (sl === 'weapon') {
        wdmg = (0.06 + 0.035 * il) * mult * (0.92 + rnd() * 0.16);
        const b = I.base(it);
        if (b && b.implicit) list.push([b.implicit[0], val(b.implicit[0], b.implicit[1]), 'base']);
      } else if (sl === 'offhand') {
        const b = I.base(it);
        if (b) for (const st of b.base) list.push([st, val(st, 0.75 * (0.85 + rnd() * 0.15)), 'base']);
      } else if (R.ARMOR_SLOTS.includes(sl)) {
        const tk = R.TYPE_K[it.at || 'leather'], w = R.SLOT_W[sl];
        list.push(['armor', (2 + il * 0.55) * tk.armor * w * mult * 0.55, 'base']);
        list.push(['vit', (5 + il * 2.2) * tk.vit * w * mult * 0.7, 'base']);
      } else if (sl === 'neck') list.push(['power', val('power', 0.6), 'base']);
      else if (sl === 'ring') { const st = rnd() < 0.5 ? 'crit' : 'haste'; list.push([st, val(st, 0.6), 'base']); }
      else if (sl === 'trinket') { const st = ['cdr', 'regen', 'area', 'status'][(rnd() * 4) | 0]; list.push([st, val(st, 0.7), 'base']); }
      // affixes
      let fixed = null, nAff = rar.affixes;
      if (it.set) fixed = R.SET_BY_ID[it.set].stats;
      if (it.u) fixed = R.UNIQUES[it.u].stats;
      if (fixed) {
        for (const st of fixed) list.push([st, val(st, (it.u ? 1.1 : 1) * (0.85 + rnd() * 0.15)), 'affix']);
      } else if (nAff > 0) {
        const favour = R.CLASS_STATS[it.cls || I.classOfType(it.at) || 'vanguard'] || [];
        const pool = Object.keys(R.STATS).filter((k) => { const d = R.STATS[k]; return !d.slots || d.slots.includes(sl); });
        const taken = new Set(list.map((x) => x[0]));
        for (let i = 0; i < nAff; i++) {
          let tot = 0;
          const ws = pool.map((k) => { const w = taken.has(k) ? 0 : R.STATS[k].w * (favour.includes(k) ? 2.6 : 1); tot += w; return w; });
          let x = rnd() * tot, pick = pool[0];
          for (let j = 0; j < pool.length; j++) { x -= ws[j]; if (x <= 0) { pick = pool[j]; break; } }
          taken.add(pick);
          list.push([pick, val(pick, 0.7 + rnd() * 0.3), 'affix']);
        }
      }
      const out = { key, wdmg, list, name: '' };
      out.name = I.computeName(it, list, rnd);
      cache.set(it, out);
      return out;
    },
    classOfType(at) { for (const k in R.ARMOR_TYPE) if (R.ARMOR_TYPE[k] === at) return k; return null; },
    name(it) { return I.stats(it).name; },
    computeName(it, list, rnd) {
      if (it.u) return R.UNIQUES[it.u].name;
      const sl = it.sl, t = tierOf(it.il) - 1;
      let noun;
      if (sl === 'weapon' || sl === 'offhand') { const b = I.base(it); noun = b ? b.name : 'Weapon'; }
      else if (R.ARMOR_SLOTS.includes(sl)) noun = R.NOUNS[it.at || 'leather'][sl];
      else noun = R.JEWEL_NOUNS[sl][(it.s >>> 3) % 3];
      if (it.set) {
        const st = R.SET_BY_ID[it.set];
        const piece = (R.SET_PIECE_NAMES[sl] || {})[it.at || 'any'] || (R.SET_PIECE_NAMES[sl] || {}).any || noun;
        return (SET_TAG[it.set] || st.name.split(' ')[0]) + ' ' + piece;
      }
      const matKey = sl === 'weapon' || sl === 'offhand' ? (I.base(it) || {}).mat || 'plate' : R.ARMOR_SLOTS.includes(sl) ? it.at || 'leather' : 'jewel';
      const mat = R.MATNAME[matKey][t];
      const top = list.filter((x) => x[2] === 'affix').sort((a, b) => b[1] / (R.STATS[b[0]].a + R.STATS[b[0]].b * 20) - a[1] / (R.STATS[a[0]].a + R.STATS[a[0]].b * 20))[0];
      const suffix = top ? ' ' + R.SUFFIX[top[0]] : '';
      if (it.r === 0) return mat + ' ' + noun;
      if (it.r === 1) return mat + ' ' + noun + suffix;
      if (it.r === 2) return R.RARE_PREFIX[(it.s >>> 5) % R.RARE_PREFIX.length] + ' ' + mat + ' ' + noun + suffix;
      return R.EPIC_PREFIX[(it.s >>> 7) % R.EPIC_PREFIX.length] + ' ' + noun + suffix;
    },
    /** apply an item's stats to a hero's stat block */
    apply(it, s) {
      const st = I.stats(it);
      if (st.wdmg) s.dmgMore *= 1 + st.wdmg;
      for (const [k, v] of st.list) R.STATS[k].apply(s, v);
    },
    /** one number to compare two items by, for a class: roughly damage-equivalent */
    score(it, cls) {
      const st = I.stats(it);
      const fav = R.CLASS_STATS[cls] || [];
      let sc = st.wdmg * 100;
      for (const [k, v] of st.list) {
        const d = R.STATS[k];
        const unit = (d.a + d.b * 20); // about what one roll is worth at item level 20
        sc += (v / unit) * (fav.includes(k) ? 6 : 3.5) * (k === 'mf' || k === 'gf' || k === 'xpb' || k === 'pickup' ? 0.5 : 1);
      }
      if (it.u) sc += 14 + it.il * 0.25;
      if (it.set) sc += 6;
      return sc;
    },
    value(it) { return Math.round((4 + it.il * 1.6) * [1, 1.6, 2.6, 4.2, 9, 7][it.r] * (1 + (it.en || 0) * 0.15)); },
    /** what breaking an item down yields */
    salvage(it) {
      const out = { dust: 1 + it.r * 2 + Math.floor(it.il / 12) };
      if (it.r >= 3) out.crystal = it.r === 3 ? 1 : 2;
      if (it.r >= 4) out.ember = 1;
      return out;
    },
    color(it) { return RAR[it.r].color; },
    icon(it) {
      if (it.sl === 'weapon') return { vanguard: 'sword', pyromancer: 'staff', ranger: 'bow' }[it.cls] || 'sword';
      if (it.sl === 'offhand') { const b = I.base(it); return b && b.id === 'quiver' ? 'quiver' : b && (b.id === 'grimoire') ? 'book' : b && b.id === 'orb' ? 'orbs' : b && b.id === 'banner' ? 'flag' : 'shield'; }
      return R.SLOT_ICON[it.sl] || 'gem';
    },
    /** tooltip HTML for an item, compared against what is in the same slot (other) */
    tip(it, cls, other, level) {
      const esc = PS.U.esc, st = I.stats(it), rar = RAR[it.r];
      const req = I.reqLevel(it);
      let h = `<div class="it-tip" style="--rc:${rar.color}"><b class="it-name">${esc(st.name)}${it.en ? ' +' + it.en : ''}</b>`;
      const kind = it.u ? 'Legendary' : it.set ? 'Set item' : rar.name;
      const sub = R.SLOT_NAME[it.sl] + (it.at ? ' · ' + it.at[0].toUpperCase() + it.at.slice(1) : '') + (it.cls ? ' · ' + PS.Data.CLASSES[it.cls].name : '');
      h += `<span class="it-sub">${kind} · ${sub} · Item level ${it.il}</span>`;
      if (st.wdmg) h += `<span class="it-wd">+${Math.round(st.wdmg * 100)}% weapon damage</span>`;
      for (const [k, v, kd] of st.list) h += `<span class="it-stat${kd === 'base' ? ' base' : ''}">${R.STATS[k].fmt(v)} ${R.STATS[k].name.toLowerCase()}</span>`;
      if (it.u) h += `<span class="it-uniq">${esc(R.UNIQUES[it.u].text)}</span>`;
      if (it.set) {
        const set = R.SET_BY_ID[it.set];
        h += `<span class="it-set">${esc(set.name)}</span>`;
        for (const n in set.bonus) h += `<span class="it-setb" data-n="${n}">(${n}) ${esc(set.bonus[n].text)}</span>`;
      }
      if (cls && !I.canWear(it, cls)) h += `<span class="it-bad">Your class cannot use this.</span>`;
      else if (level !== undefined && req > level) h += `<span class="it-bad">Requires level ${req}.</span>`;
      if (other && cls) {
        const d = I.score(it, cls) - I.score(other, cls);
        h += `<span class="it-cmp ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)} vs equipped</span>`;
      }
      h += `<span class="it-val">Sells for ${I.value(it)} gold</span></div>`;
      return h;
    },
    /** strip the derived cache before saving: items are saved by their few fields */
    clean(it) {
      const o = { id: it.id, sl: it.sl, il: it.il, r: it.r, s: it.s, en: it.en || 0 };
      if (it.b) o.b = it.b; if (it.cls) o.cls = it.cls; if (it.at) o.at = it.at; if (it.set) o.set = it.set; if (it.u) o.u = it.u;
      if (it.lock) o.lock = 1; if (it.isNew) o.isNew = 1;
      return o;
    },
    /** a saved item back in shape, rejecting anything malformed */
    sanitize(o) {
      if (!o || typeof o !== 'object') return null;
      const sl = slotKey(String(o.sl || ''));
      if (!R.SLOTS.includes(sl) && sl !== 'ring') return null;
      const it = { id: typeof o.id === 'string' ? o.id.slice(0, 24) : I.uid(), sl, il: Math.max(1, Math.min(140, o.il | 0)), r: Math.max(0, Math.min(5, o.r | 0)), s: o.s >>> 0, en: Math.max(0, Math.min(R.ENH_MAX, o.en | 0)) };
      if (o.cls && R.CLASSES.includes(o.cls)) it.cls = o.cls;
      if (o.at && ['plate', 'cloth', 'leather'].includes(o.at)) it.at = o.at;
      if (o.b) it.b = String(o.b);
      if (o.set && R.SET_BY_ID[o.set]) it.set = o.set;
      if (o.u && R.UNIQUES[o.u]) it.u = o.u;
      if (it.r === 5 && !it.set) it.r = 3;
      if (it.r === 4 && !it.u) it.r = 3;
      if ((sl === 'weapon' || sl === 'offhand') && (!it.cls || !I.base(it))) return null;
      if (o.lock) it.lock = 1;
      if (o.isNew) it.isNew = 1;
      return it;
    },
  };

  PS.RPGItems = I;
})();
