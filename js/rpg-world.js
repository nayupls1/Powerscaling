/* POWERSCALING — Riftlands Saga: the world. Zones, roads, lakes, trees and rocks, gathering nodes, fishing spots, camps and
   hidden chests are generated once from a fixed seed, so every player walks the same Riftlands. Collision for the open
   world and for dungeons (tile grids generated per visit) lives here too. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData, U = PS.U;
  const OB_CELL = 160;   // obstacle grid cell
  const T = 64;          // dungeon tile

  /* ------------------------------------------------------------------ noise */
  const sm = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = U.hash2(xi, yi), b = U.hash2(xi + 1, yi), c = U.hash2(xi, yi + 1), d = U.hash2(xi + 1, yi + 1);
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    const t = U.clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1);
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return qx * qx + qy * qy;
  }

  const W = {
    built: false,
    OB_CELL, T,
    roads: [], lakes: [], obs: [], obGrid: null, gw: 0, gh: 0,
    nodes: [], spots: [], chests: [], camps: [], objects: [], entrances: [], towns: [],
    vnoise,

    /** which zone a point is in: the macro grid, its borders bent by noise */
    zoneAt(x, y) {
      const wx = x + (vnoise(x / 1100, y / 1100) - 0.5) * 760;
      const wy = y + (vnoise(x / 1100 + 31.7, y / 1100 + 11.3) - 0.5) * 760;
      const c = U.clamp(Math.floor(wx / R.CELL), 0, R.COLS - 1), r = U.clamp(Math.floor(wy / R.CELL), 0, R.ROWS - 1);
      return R.GRID[r][c];
    },
    zone(x, y) { return R.ZONES[W.zoneAt(x, y)]; },
    /** the named area a point is in, if any */
    areaAt(x, y) {
      for (const id in R.AREAS) { const a = R.AREAS[id]; if (U.dist2(x, y, a.at[0], a.at[1]) < a.r * a.r) return a; }
      return null;
    },
    /** the nearest area of a zone to a point */
    nearestArea(x, y, zoneKey) {
      let best = null, bd = 1e18;
      for (const a of R.ZONES[zoneKey].areas) { const d = U.dist2(x, y, a.at[0], a.at[1]); if (d < bd) { bd = d; best = a; } }
      return best;
    },
    townAt(x, y, pad) {
      for (const t of W.towns) if (U.dist2(x, y, t.x, t.y) < (t.r + (pad || 0)) * (t.r + (pad || 0))) return t;
      return null;
    },
    roadDist2(x, y) {
      let best = 1e18;
      for (const rd of W.roads) {
        const p = rd.pts;
        if (x < rd.x0 - 300 || x > rd.x1 + 300 || y < rd.y0 - 300 || y > rd.y1 + 300) continue;
        for (let i = 1; i < p.length; i++) { const d = segDist2(x, y, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); if (d < best) best = d; }
      }
      return best;
    },
    lakeAt(x, y, pad) {
      pad = pad || 0;
      for (const l of W.lakes) {
        const dx = (x - l.x) / (l.rx + pad), dy = (y - l.y) / (l.ry + pad);
        if (dx * dx + dy * dy < 1) return l;
      }
      return null;
    },

    /* ------------------------------------------------------------------ generation */
    build() {
      if (W.built) return;
      const rnd = PS.RNG.make('riftlands/world/v1');
      const rr = (a, b) => a + rnd() * (b - a);
      W.towns = Object.values(R.TOWNS).map((t) => ({ id: t.id, name: t.name, x: t.at[0], y: t.at[1], r: t.r, zone: t.zone, color: t.color }));
      W.entrances = Object.values(R.DUNGEONS).map((d) => ({ id: d.id, x: d.at[0], y: d.at[1], name: d.name, lvl: d.lvl }));
      W.objects = R.OBJECTS.map((o) => { const a = R.AREAS[o.area]; return { id: o.id, kind: o.kind, name: o.name, x: a.at[0] + o.d[0], y: a.at[1] + o.d[1] }; });
      W.bosses = R.WORLD_BOSSES.map((b) => ({ id: b.id, x: b.at[0], y: b.at[1], lvl: b.lvl, respawn: b.respawn }));

      // ---- roads between the towns, bent through jittered waypoints and smoothed
      const T_ = R.TOWNS, link = [['brightwater', 'mosswick'], ['mosswick', 'dunehold'], ['dunehold', 'icehearth'], ['icehearth', 'cinderwatch'],
        ['cinderwatch', 'brightwater'], ['brightwater', 'lastlight'], ['lastlight', 'icehearth'], ['lastlight', 'mosswick']];
      W.roads = link.map(([a, b]) => {
        const A = T_[a].at, B = T_[b].at, ctrl = [A];
        const n = 4;
        for (let i = 1; i < n; i++) {
          const t = i / n, nx = -(B[1] - A[1]), ny = B[0] - A[0], l = Math.hypot(nx, ny) || 1, j = rr(-1, 1) * 420;
          ctrl.push([A[0] + (B[0] - A[0]) * t + (nx / l) * j, A[1] + (B[1] - A[1]) * t + (ny / l) * j]);
        }
        ctrl.push(B);
        const pts = [];
        for (let i = 0; i < ctrl.length - 1; i++) {
          const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
          for (let k = 0; k < 8; k++) {
            const t = k / 8, t2 = t * t, t3 = t2 * t;
            const f = (q0, q1, q2, q3) => 0.5 * (2 * q1 + (-q0 + q2) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t2 + (-q0 + 3 * q1 - 3 * q2 + q3) * t3);
            pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
          }
        }
        pts.push(B);
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
        return { a, b, pts, x0, y0, x1, y1 };
      });

      // what nothing may be placed on top of
      const keep = [];
      for (const t of W.towns) keep.push([t.x, t.y, t.r + 160]);
      for (const e of W.entrances) keep.push([e.x, e.y, 220]);
      for (const o of W.objects) keep.push([o.x, o.y, 120]);
      for (const b of W.bosses) keep.push([b.x, b.y, 420]);
      for (const id in R.AREAS) { const a = R.AREAS[id]; keep.push([a.at[0], a.at[1], 200]); }
      const clear = (x, y, pad) => {
        if (x < 120 || y < 120 || x > R.W - 120 || y > R.H - 120) return false;
        for (const k of keep) if (U.dist2(x, y, k[0], k[1]) < (k[2] + pad) * (k[2] + pad)) return false;
        return true;
      };

      // ---- lakes: two or three a zone (lava in the caldera, void pools in the rift)
      W.lakes = [];
      const LAKE_KIND = { V: 'water', M: 'bog', D: 'oasis', F: 'ice', C: 'lava', R: 'void' };
      for (const key in R.ZONES) {
        const cells = [];
        R.GRID.forEach((row, r) => row.split('').forEach((k, c) => { if (k === key) cells.push([c, r]); }));
        let want = key === 'D' ? 3 : 3, tries = 0;
        while (want > 0 && tries++ < 400) {
          const c = cells[(rnd() * cells.length) | 0];
          const x = (c[0] + rr(0.15, 0.85)) * R.CELL, y = (c[1] + rr(0.15, 0.85)) * R.CELL;
          const rx = rr(190, 360), ry = rr(150, 280);
          if (W.zoneAt(x, y) !== key || !clear(x, y, Math.max(rx, ry) + 120)) continue;
          if (W.roadDist2(x, y) < Math.pow(Math.max(rx, ry) + 160, 2)) continue;
          if (W.lakes.some((l) => U.dist2(x, y, l.x, l.y) < Math.pow(Math.max(rx, ry) + Math.max(l.rx, l.ry) + 300, 2))) continue;
          W.lakes.push({ x, y, rx, ry, zone: key, kind: LAKE_KIND[key], tier: R.ZONES[key].tier, seed: rnd() });
          want--;
        }
      }
      // Dunehold's oasis and the Vale's mill pond sit close to town, where the first fishing quest sends you
      const pond = (t, dx, dy, rx, ry) => { const T0 = R.TOWNS[t].at, z = R.TOWNS[t].zone; W.lakes.push({ x: T0[0] + dx, y: T0[1] + dy, rx, ry, zone: z, kind: LAKE_KIND[z], tier: R.ZONES[z].tier, seed: rnd() }); };
      pond('brightwater', -880, 260, 230, 170);
      pond('dunehold', 0, 820, 260, 180);
      pond('icehearth', 900, 300, 220, 160);
      for (const l of W.lakes) keep.push([l.x, l.y, Math.max(l.rx, l.ry) + 40]);

      // fishing spots on the shore
      W.spots = [];
      W.lakes.forEach((l, li) => {
        const n = 3;
        for (let i = 0; i < n; i++) {
          const a = l.seed * 6.28 + (i * Math.PI * 2) / n;
          W.spots.push({ id: 'f' + li + '_' + i, lake: li, x: l.x + Math.cos(a) * (l.rx + 34), y: l.y + Math.sin(a) * (l.ry + 34), wx: l.x + Math.cos(a) * l.rx * 0.7, wy: l.y + Math.sin(a) * l.ry * 0.7, tier: l.tier, kind: l.kind });
        }
      });

      // ---- gathering nodes
      W.nodes = [];
      let nid = 0;
      for (const key in R.ZONES) {
        const z = R.ZONES[key];
        const cells = [];
        R.GRID.forEach((row, r) => row.split('').forEach((k, c) => { if (k === key) cells.push([c, r]); }));
        for (const kind of ['ore', 'herb']) {
          let want = kind === 'ore' ? 26 : 32, tries = 0;
          while (want > 0 && tries++ < 3000) {
            const c = cells[(rnd() * cells.length) | 0];
            const x = (c[0] + rnd()) * R.CELL, y = (c[1] + rnd()) * R.CELL;
            if (W.zoneAt(x, y) !== key || !clear(x, y, 40) || W.lakeAt(x, y, 60) || W.roadDist2(x, y) < 70 * 70) continue;
            if (W.nodes.some((n) => U.dist2(x, y, n.x, n.y) < 260 * 260)) continue;
            W.nodes.push({ id: 'n' + nid++, kind, tier: z.tier, x, y, zone: key });
            want--;
          }
        }
      }
      for (const n of W.nodes) keep.push([n.x, n.y, 50]);

      // ---- hidden chests: two a zone, off the beaten track
      W.chests = [];
      for (const key in R.ZONES) {
        const cells = [];
        R.GRID.forEach((row, r) => row.split('').forEach((k, c) => { if (k === key) cells.push([c, r]); }));
        let want = 2, tries = 0;
        while (want > 0 && tries++ < 2000) {
          const c = cells[(rnd() * cells.length) | 0];
          const x = (c[0] + rr(0.05, 0.95)) * R.CELL, y = (c[1] + rr(0.05, 0.95)) * R.CELL;
          if (W.zoneAt(x, y) !== key || !clear(x, y, 200) || W.lakeAt(x, y, 120) || W.roadDist2(x, y) < 500 * 500) continue;
          if (W.chests.some((n) => U.dist2(x, y, n.x, n.y) < 1500 * 1500)) continue;
          W.chests.push({ id: 'c_' + key + want, x, y, tier: R.ZONES[key].tier, zone: key });
          want--;
        }
      }
      for (const n of W.chests) keep.push([n.x, n.y, 70]);

      // ---- camps: rings of packs in every area, and wild packs between them
      W.camps = [];
      let cid = 0;
      const addCamp = (x, y, lvl, foes, area) => W.camps.push({ id: cid++, x, y, lvl, foes, area: area ? area.id : '', n: 0, dead: 0, alive: [], at: -1e9, spawned: false, rnd: rnd() });
      for (const id in R.AREAS) {
        const a = R.AREAS[id];
        const n = 7;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + rnd() * 0.6, d = a.r * rr(0.35, 0.85);
          const x = a.at[0] + Math.cos(ang) * d, y = a.at[1] + Math.sin(ang) * d;
          if (W.lakeAt(x, y, 80) || W.townAt(x, y, 300)) continue;
          addCamp(x, y, Math.round(rr(a.lvl[0], a.lvl[1])), a.foes, a);
        }
      }
      for (let gx = 350; gx < R.W; gx += 720) {
        for (let gy = 350; gy < R.H; gy += 720) {
          if (rnd() > 0.5) continue;
          const x = gx + rr(-220, 220), y = gy + rr(-220, 220);
          const key = W.zoneAt(x, y);
          if (W.areaAt(x, y) || W.townAt(x, y, 420) || W.lakeAt(x, y, 120) || W.roadDist2(x, y) < 160 * 160) continue;
          if (W.entrances.some((e) => U.dist2(x, y, e.x, e.y) < 350 * 350)) continue;
          const a = W.nearestArea(x, y, key);
          addCamp(x, y, Math.max(R.ZONES[key].lvl[0], Math.round(rr(a.lvl[0], a.lvl[1]) - 1)), a.foes, null);
        }
      }
      for (const c of W.camps) keep.push([c.x, c.y, 90]);

      // ---- trees and rocks
      W.gw = Math.ceil(R.W / OB_CELL); W.gh = Math.ceil(R.H / OB_CELL);
      W.obGrid = new Array(W.gw * W.gh);
      W.obs = [];
      for (let cy = 0; cy < W.gh; cy++) {
        for (let cx = 0; cx < W.gw; cx++) {
          const h = rnd(), x = (cx + 0.15 + rnd() * 0.7) * OB_CELL, y = (cy + 0.15 + rnd() * 0.7) * OB_CELL;
          const key = W.zoneAt(x, y), z = R.ZONES[key];
          const inArea = W.areaAt(x, y);
          const dens = 0.34 * z.density * (inArea ? 0.45 : 1) * (0.55 + vnoise(x / 700, y / 700) * 0.9);
          if (h > dens) continue;
          const kind = z.trees[(rnd() * z.trees.length) | 0];
          const big = /tree|oak|pine|willow|snowpine|voidtree|charred|crystal/.test(kind);
          const r = big ? rr(26, 40) : rr(16, 28);
          if (!clear(x, y, r + 20) || W.lakeAt(x, y, r + 30) || W.roadDist2(x, y) < (r + 80) * (r + 80)) continue;
          const o = { x, y, r, cr: big ? r * 0.42 : r * 0.9, kind, zone: key, seed: rnd(), big };
          W.obs.push(o);
          (W.obGrid[cy * W.gw + cx] = W.obGrid[cy * W.gw + cx] || []).push(o);
        }
      }
      W.built = true;
    },

    /* ------------------------------------------------------------------ queries */
    /** obstacles near a point (3x3 cells) */
    obsNear(x, y, fn) {
      const cx = Math.floor(x / OB_CELL), cy = Math.floor(y / OB_CELL);
      for (let j = cy - 1; j <= cy + 1; j++) {
        if (j < 0 || j >= W.gh) continue;
        for (let i = cx - 1; i <= cx + 1; i++) {
          if (i < 0 || i >= W.gw) continue;
          const l = W.obGrid[j * W.gw + i];
          if (l) for (const o of l) fn(o);
        }
      }
    },
    /** whether a circle can stand at (x, y) */
    blocked(x, y, r) {
      const dun = PS.G && PS.G.rpg && PS.G.rpg.dun;
      if (dun) return W.dunSolidAt(dun, x, y, r);
      if (x < r || y < r || x > R.W - r || y > R.H - r) return true;
      if (W.lakeAt(x, y, r * 0.6)) return true;
      let hit = false;
      W.obsNear(x, y, (o) => { if (!hit && U.dist2(x, y, o.x, o.y) < (o.cr + r) * (o.cr + r)) hit = true; });
      return hit;
    },
    /** push a moving circle (the hero or an enemy) out of whatever it walked into */
    collide(o, r) {
      r = r || o.r;
      const dun = PS.G.rpg.dun;
      if (dun) { W.dunCollide(dun, o, r); return; }
      o.x = U.clamp(o.x, r, R.W - r); o.y = U.clamp(o.y, r, R.H - r);
      W.obsNear(o.x, o.y, (b) => {
        const dx = o.x - b.x, dy = o.y - b.y, rr = b.cr + r * 0.8, d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; o.x = b.x + (dx / d) * rr; o.y = b.y + (dy / d) * rr; }
      });
      for (const l of W.lakes) {
        const ex = l.rx + r * 0.6, ey = l.ry + r * 0.6;
        const dx = (o.x - l.x) / ex, dy = (o.y - l.y) / ey, k = dx * dx + dy * dy;
        if (k < 1) {
          // out along the normal of the ellipse, approximately: scale back to the rim
          const s = 1 / Math.sqrt(k || 0.0001);
          o.x = l.x + dx * ex * s; o.y = l.y + dy * ey * s;
        }
      }
    },
    /** a free point near (x, y), searching outward */
    freeNear(x, y, r) {
      if (!W.blocked(x, y, r)) return { x, y };
      for (let d = 30; d < 600; d += 30) {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + d * 0.01, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
          if (!W.blocked(px, py, r)) return { x: px, y: py };
        }
      }
      return { x, y };
    },

    /* ------------------------------------------------------------------ dungeons */
    /**
     * A dungeon is a chain of rooms joined by corridors on a tile grid.
     * kind 'dungeon' (start, fights, a mini-boss, a treasure nook, the boss) or 'arena' (one big room, for the trials)
     */
    genDungeon(seed, kind) {
      const rnd = PS.RNG.make('riftlands/dungeon/' + seed);
      const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
      const w = kind === 'arena' ? 34 : 110, h = kind === 'arena' ? 26 : 70;
      const cells = new Uint8Array(w * h); // 0 wall, 1 floor, 2 door
      const rooms = [];
      const carve = (x, y, rw, rh, v) => { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (i > 0 && j > 0 && i < w - 1 && j < h - 1) cells[j * w + i] = v || 1; };
      if (kind === 'arena') {
        const room = { x: 4, y: 3, w: 26, h: 20, type: 'arena' };
        room.cx = room.x + room.w / 2; room.cy = room.y + room.h / 2;
        carve(room.x, room.y, room.w, room.h);
        // a few pillars to dance around
        for (const [px, py] of [[10, 8], [23, 8], [10, 17], [23, 17]]) carve(px, py, 2, 2, 0);
        rooms.push(room);
        return { w, h, cells, rooms, T, start: { x: (room.x + 3) * T, y: room.cy * T }, exit: { x: (room.x + 1.5) * T, y: room.cy * T }, boss: room, kind, sealed: false, flow: null };
      }
      const plan = ['start', 'fight', 'fight', 'fight', 'mini', 'fight', 'fight', 'boss'];
      const size = { start: [7, 7], fight: [9, 7], mini: [12, 10], boss: [18, 14], treasure: [6, 6] };
      let attempt = 0;
      for (;;) {
        attempt++;
        cells.fill(0); rooms.length = 0;
        let x = 3, y = Math.floor(h / 2) - 4, ok = true;
        for (const type of plan) {
          const [bw, bh] = size[type];
          const rw = type === 'fight' ? bw + ri(-1, 3) : bw, rh = type === 'fight' ? bh + ri(-1, 2) : bh;
          let placed = null;
          for (let tries = 0; tries < 40 && !placed; tries++) {
            let nx = x, ny = y;
            if (rooms.length) {
              const prev = rooms[rooms.length - 1];
              const dir = rnd();
              const gap = ri(4, 7);
              if (dir < 0.55) { nx = prev.x + prev.w + gap; ny = prev.y + ri(-4, 4); }
              else if (dir < 0.78) { nx = prev.x + ri(-2, prev.w - 2); ny = prev.y - rh - gap; }
              else { nx = prev.x + ri(-2, prev.w - 2); ny = prev.y + prev.h + gap; }
            }
            if (nx < 2 || ny < 2 || nx + rw > w - 2 || ny + rh > h - 2) continue;
            if (rooms.some((o) => nx < o.x + o.w + 3 && nx + rw + 3 > o.x && ny < o.y + o.h + 3 && ny + rh + 3 > o.y)) continue;
            placed = { x: nx, y: ny, w: rw, h: rh, type };
          }
          if (!placed) { ok = false; break; }
          placed.cx = placed.x + placed.w / 2; placed.cy = placed.y + placed.h / 2;
          rooms.push(placed);
          x = placed.x; y = placed.y;
        }
        if (ok || attempt > 60) break;
      }
      // a treasure nook off one of the middle fights
      const host = rooms[2] || rooms[1];
      if (host) {
        const tr = { x: host.x + 1, y: host.y + host.h + 4, w: 6, h: 5, type: 'treasure' };
        if (tr.y + tr.h < h - 2 && !rooms.some((o) => tr.x < o.x + o.w + 2 && tr.x + tr.w + 2 > o.x && tr.y < o.y + o.h + 2 && tr.y + tr.h + 2 > o.y)) {
          tr.cx = tr.x + tr.w / 2; tr.cy = tr.y + tr.h / 2; rooms.push(tr); tr.host = rooms.indexOf(host);
        }
      }
      for (const r of rooms) carve(r.x, r.y, r.w, r.h);
      const corridor = (a, b) => {
        // L-shaped, three tiles wide
        const ax = Math.floor(a.cx), ay = Math.floor(a.cy), bx = Math.floor(b.cx), by = Math.floor(b.cy);
        const hFirst = rnd() < 0.5;
        const hl = (y0, x0, x1) => { for (let i = Math.min(x0, x1); i <= Math.max(x0, x1); i++) for (let k = -1; k <= 1; k++) if (cells[(y0 + k) * w + i] === 0) cells[(y0 + k) * w + i] = 1; };
        const vl = (x0, y0, y1) => { for (let j = Math.min(y0, y1); j <= Math.max(y0, y1); j++) for (let k = -1; k <= 1; k++) if (cells[j * w + x0 + k] === 0) cells[j * w + x0 + k] = 1; };
        if (hFirst) { hl(ay, ax, bx); vl(bx, ay, by); } else { vl(ax, ay, by); hl(by, ax, bx); }
      };
      const main = rooms.filter((r) => r.type !== 'treasure');
      for (let i = 1; i < main.length; i++) corridor(main[i - 1], main[i]);
      const tre = rooms.find((r) => r.type === 'treasure');
      if (tre) corridor(rooms[tre.host], tre);
      // the boss room's doorway: floor tiles just outside its rim become a door that seals behind you
      const boss = rooms.find((r) => r.type === 'boss');
      if (boss) {
        for (let j = boss.y - 1; j <= boss.y + boss.h; j++) for (let i = boss.x - 1; i <= boss.x + boss.w; i++) {
          const rim = i === boss.x - 1 || j === boss.y - 1 || i === boss.x + boss.w || j === boss.y + boss.h;
          if (rim && i > 0 && j > 0 && i < w - 1 && j < h - 1 && cells[j * w + i] === 1) cells[j * w + i] = 2;
        }
      }
      // pillars and rubble inside the big rooms, for cover
      for (const r of rooms) {
        if (r.type !== 'fight' && r.type !== 'mini') continue;
        if (rnd() < 0.6 && r.w >= 9 && r.h >= 7) {
          const px = r.x + 2 + ri(0, r.w - 6), py = r.y + 2 + ri(0, r.h - 5);
          if (Math.abs(px - r.cx) > 1 || Math.abs(py - r.cy) > 1) carve(px, py, 2, 1, 0);
        }
      }
      const st = rooms[0];
      return { w, h, cells, rooms, T, start: { x: (st.x + 2.5) * T, y: st.cy * T }, exit: { x: (st.x + 1) * T, y: (st.y + 1) * T }, boss, kind, sealed: false, flow: null };
    },
    dunCell(dun, tx, ty) {
      if (tx < 0 || ty < 0 || tx >= dun.w || ty >= dun.h) return 0;
      return dun.cells[ty * dun.w + tx];
    },
    /** the centre of the nearest open cell to a tile (that ok(x, y) accepts, if given), ring by ring; null if none within reach */
    dunFree(dun, tx, ty, reach, ok) {
      for (let r = 0; r <= (reach || 8); r++) {
        let best = null, bd = 1e9;
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r || W.dunSolid(dun, tx + i, ty + j)) continue;
          const d = i * i + j * j;
          const q = { x: (tx + i + 0.5) * T, y: (ty + j + 0.5) * T };
          if (d < bd && (!ok || ok(q.x, q.y))) { bd = d; best = q; }
        }
        if (best) return best;
      }
      return null;
    },
    dunSolid(dun, tx, ty) {
      const c = W.dunCell(dun, tx, ty);
      return c === 0 || (c === 2 && dun.sealed);
    },
    dunSolidAt(dun, x, y, r) {
      const t0x = Math.floor((x - r) / T), t1x = Math.floor((x + r) / T), t0y = Math.floor((y - r) / T), t1y = Math.floor((y + r) / T);
      for (let j = t0y; j <= t1y; j++) for (let i = t0x; i <= t1x; i++) {
        if (!W.dunSolid(dun, i, j)) continue;
        const qx = U.clamp(x, i * T, i * T + T), qy = U.clamp(y, j * T, j * T + T);
        if (U.dist2(x, y, qx, qy) < r * r) return true;
      }
      return false;
    },
    dunCollide(dun, o, r) {
      for (let pass = 0; pass < 2; pass++) {
        const t0x = Math.floor((o.x - r) / T), t1x = Math.floor((o.x + r) / T), t0y = Math.floor((o.y - r) / T), t1y = Math.floor((o.y + r) / T);
        for (let j = t0y; j <= t1y; j++) for (let i = t0x; i <= t1x; i++) {
          if (!W.dunSolid(dun, i, j)) continue;
          const qx = U.clamp(o.x, i * T, i * T + T), qy = U.clamp(o.y, j * T, j * T + T);
          const dx = o.x - qx, dy = o.y - qy, d2 = dx * dx + dy * dy;
          if (d2 < r * r) {
            if (d2 > 0.0001) { const d = Math.sqrt(d2); o.x = qx + (dx / d) * r; o.y = qy + (dy / d) * r; }
            else {
              // the centre is inside the tile: out the nearest face
              const l = o.x - i * T, rt = i * T + T - o.x, tp = o.y - j * T, bt = j * T + T - o.y, m = Math.min(l, rt, tp, bt);
              if (m === l) o.x = i * T - r; else if (m === rt) o.x = i * T + T + r; else if (m === tp) o.y = j * T - r; else o.y = j * T + T + r;
            }
          }
        }
      }
    },
    /** breadth-first distances to the hero's tile, for enemies that cannot see them */
    dunFlow(dun, px, py) {
      const tx = Math.floor(px / T), ty = Math.floor(py / T), key = tx + ty * dun.w;
      if (dun.flow && dun.flowKey === key) return dun.flow;
      const n = dun.w * dun.h;
      const dist = dun.flow && dun.flow.length === n ? dun.flow : new Int16Array(n);
      dist.fill(-1);
      const q = new Int32Array(n);
      let qh = 0, qt = 0;
      if (tx >= 0 && ty >= 0 && tx < dun.w && ty < dun.h) { dist[key] = 0; q[qt++] = key; }
      while (qh < qt) {
        const k = q[qh++], x = k % dun.w, y = (k - x) / dun.w, d = dist[k] + 1;
        if (x > 0 && dist[k - 1] < 0 && !W.dunSolid(dun, x - 1, y)) { dist[k - 1] = d; q[qt++] = k - 1; }
        if (x < dun.w - 1 && dist[k + 1] < 0 && !W.dunSolid(dun, x + 1, y)) { dist[k + 1] = d; q[qt++] = k + 1; }
        if (y > 0 && dist[k - dun.w] < 0 && !W.dunSolid(dun, x, y - 1)) { dist[k - dun.w] = d; q[qt++] = k - dun.w; }
        if (y < dun.h - 1 && dist[k + dun.w] < 0 && !W.dunSolid(dun, x, y + 1)) { dist[k + dun.w] = d; q[qt++] = k + dun.w; }
      }
      dun.flow = dist; dun.flowKey = key;
      return dist;
    },
    /** the direction to step along the flow field from (x, y), or null */
    flowDir(dun, x, y) {
      const dist = dun.flow;
      if (!dist) return null;
      const tx = Math.floor(x / T), ty = Math.floor(y / T);
      let best = null, bd = 1e9;
      const here = tx >= 0 && ty >= 0 && tx < dun.w && ty < dun.h ? dist[ty * dun.w + tx] : -1;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue;
        const nx = tx + i, ny = ty + j;
        if (nx < 0 || ny < 0 || nx >= dun.w || ny >= dun.h) continue;
        const d = dist[ny * dun.w + nx];
        if (d < 0) continue;
        // no cutting corners through walls
        if (i && j && (W.dunSolid(dun, tx + i, ty) || W.dunSolid(dun, tx, ty + j))) continue;
        if (d < bd) { bd = d; best = [nx, ny]; }
      }
      if (!best || (here >= 0 && bd >= here)) return null;
      const gx = (best[0] + 0.5) * T - x, gy = (best[1] + 0.5) * T - y, l = Math.hypot(gx, gy) || 1;
      return { x: gx / l, y: gy / l };
    },
    /** whether there is a clear line between two points in a dungeon */
    dunSight(dun, x0, y0, x1, y1) {
      const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 28);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        if (W.dunSolid(dun, Math.floor((x0 + (x1 - x0) * t) / T), Math.floor((y0 + (y1 - y0) * t) / T))) return false;
      }
      return true;
    },
    roomAt(dun, x, y) {
      const tx = x / T, ty = y / T;
      for (let i = 0; i < dun.rooms.length; i++) { const r = dun.rooms[i]; if (tx >= r.x && tx < r.x + r.w && ty >= r.y && ty < r.y + r.h) return i; }
      return -1;
    },
    /** a random floor point inside a room, clear of walls */
    roomPoint(dun, room, rnd, pad) {
      pad = pad === undefined ? 1.2 : pad;
      for (let k = 0; k < 30; k++) {
        const x = (room.x + pad + rnd() * (room.w - pad * 2)) * T, y = (room.y + pad + rnd() * (room.h - pad * 2)) * T;
        if (!W.dunSolidAt(dun, x, y, 20)) return { x, y };
      }
      return { x: room.cx * T, y: room.cy * T };
    },
  };

  PS.RPGWorld = W;
})();
