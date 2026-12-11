/* POWERSCALING — Riftlands Saga: drawing the world. The ground is baked in 512-unit chunks (zone colours blended across
   borders, roads, lakes, town plazas and the little things that lie about), trees and rocks are cached sprites, and towns,
   people, nodes, chests, dungeon tiles and labels are drawn live. render.js hands over its canvas through Render.api. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  const R = PS.RPGData, W = PS.RPGWorld, U = PS.U, TAU = Math.PI * 2;

  const CH = 512;          // ground chunk, world units
  const CHUNK_MAX = 28;    // chunks kept baked
  const SAMPLE = 16;       // ground colour sample spacing
  let chunkK = 0;
  const chunks = new Map();
  const sprites = new Map();
  let A = null, ctx = null; // the renderer's api and context, for the frame being drawn

  /* ------------------------------------------------------------------ colour helpers */
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const rgb = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const ZC = {};
  for (const k in R.ZONES) { const g = R.ZONES[k].ground; ZC[k] = { base: hex(g.base), hi: hex(g.hi), lo: hex(g.lo), accent: g.accent, path: g.path }; }
  const LAKE = {
    water: { deep: '#1f4f82', shallow: '#3f86c0', shore: '#c9b77e', glint: '#bfe6ff' },
    bog:   { deep: '#24382a', shallow: '#3f5a3a', shore: '#4a4030', glint: '#9fe0a0' },
    oasis: { deep: '#1f6f86', shallow: '#3fb0c0', shore: '#e6cf8a', glint: '#d8fbff' },
    ice:   { deep: '#7fb0d0', shallow: '#b8e0f4', shore: '#e8f2f8', glint: '#ffffff' },
    lava:  { deep: '#b8300c', shallow: '#ff6a1a', shore: '#3a2420', glint: '#ffd27a' },
    void:  { deep: '#1a0830', shallow: '#4a1a78', shore: '#2a1a40', glint: '#e0a8ff' },
  };

  /* ------------------------------------------------------------------ the ground, baked */
  function seeded(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function bakeChunk(cx, cy) {
    const k = chunkK, size = Math.ceil(CH * k);
    const x0 = cx * CH, y0 = cy * CH;
    // 1) the zone colours, sampled every 16 units and smoothed up: borders blend instead of stepping
    const n = CH / SAMPLE + 1;
    const tiny = A.mk(n, n), tg = tiny.getContext('2d'), img = tg.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * SAMPLE, y = y0 + j * SAMPLE, z = ZC[W.zoneAt(x, y)];
      const v = W.vnoise(x / 260, y / 260) * 0.7 + W.vnoise(x / 60, y / 60) * 0.3;
      const c = v > 0.5 ? mixc(z.base, z.hi, (v - 0.5) * 1.3) : mixc(z.base, z.lo, (0.5 - v) * 1.3);
      const o = (j * n + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    tg.putImageData(img, 0, 0);
    const cv = A.mk(size, size), g = cv.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.drawImage(tiny, 0.5, 0.5, n - 1, n - 1, 0, 0, size, size);
    g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
    const rnd = seeded(cx * 7919 + cy * 104729 + 17);
    // 2) speckle: grain, blades and grit in the zone's own shades
    for (let i = 0; i < 900; i++) {
      const x = x0 + rnd() * CH, y = y0 + rnd() * CH, z = ZC[W.zoneAt(x, y)];
      g.fillStyle = rgb(rnd() < 0.5 ? z.hi : z.lo, 0.35 + rnd() * 0.35);
      const s = 2 + rnd() * 4;
      g.fillRect(x, y, s, s * (0.5 + rnd()));
    }
    // 3) decor: flowers, reeds, ripples, cracks and runes, by zone
    for (let i = 0; i < 70; i++) {
      const x = x0 + rnd() * CH, y = y0 + rnd() * CH, zk = W.zoneAt(x, y), z = R.ZONES[zk];
      if (W.lakeAt(x, y, 20) || W.townAt(x, y, -60)) continue;
      decor(g, z.decor[(rnd() * z.decor.length) | 0], x, y, 0.7 + rnd() * 0.8, ZC[zk], rnd);
    }
    // 4) roads
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const rd of W.roads) {
      if (rd.x1 < x0 - 80 || rd.x0 > x0 + CH + 80 || rd.y1 < y0 - 80 || rd.y0 > y0 + CH + 80) continue;
      const path = () => { g.beginPath(); rd.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      path(); g.strokeStyle = 'rgba(40,28,16,0.28)'; g.lineWidth = 88; g.stroke();
      path(); g.strokeStyle = 'rgba(132,108,72,0.62)'; g.lineWidth = 70; g.stroke();
      path(); g.strokeStyle = 'rgba(170,146,104,0.32)'; g.lineWidth = 34; g.stroke();
      // wheel ruts
      g.setLineDash([22, 30]); path(); g.strokeStyle = 'rgba(60,44,28,0.25)'; g.lineWidth = 4; g.stroke(); g.setLineDash([]);
    }
    // 5) lakes
    for (const l of W.lakes) {
      if (l.x + l.rx + 60 < x0 || l.x - l.rx - 60 > x0 + CH || l.y + l.ry + 60 < y0 || l.y - l.ry - 60 > y0 + CH) continue;
      const c = LAKE[l.kind];
      g.fillStyle = c.shore;
      g.beginPath(); g.ellipse(l.x, l.y, l.rx + 26, l.ry + 22, 0, 0, TAU); g.fill();
      g.fillStyle = c.shallow;
      g.beginPath(); g.ellipse(l.x, l.y, l.rx, l.ry, 0, 0, TAU); g.fill();
      g.fillStyle = c.deep;
      g.beginPath(); g.ellipse(l.x + l.rx * 0.06, l.y + l.ry * 0.05, l.rx * 0.68, l.ry * 0.64, 0, 0, TAU); g.fill();
      if (l.kind === 'ice') {
        g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2;
        const lr = seeded(Math.floor(l.seed * 1e6));
        for (let i = 0; i < 9; i++) { const a = lr() * TAU, r0 = lr() * 0.5; g.beginPath(); g.moveTo(l.x + Math.cos(a) * l.rx * r0, l.y + Math.sin(a) * l.ry * r0); g.lineTo(l.x + Math.cos(a + 0.3) * l.rx * (r0 + 0.4), l.y + Math.sin(a + 0.3) * l.ry * (r0 + 0.4)); g.stroke(); }
      }
    }
    // 6) towns: the plaza, lanes out to the edge, houses and a low wall
    for (const t of W.towns) {
      if (t.x + t.r + 80 < x0 || t.x - t.r - 80 > x0 + CH || t.y + t.r + 80 < y0 || t.y - t.r - 80 > y0 + CH) continue;
      town(g, t);
    }
    // 7) dungeon mouths and boss lairs: scorched ground
    for (const e of W.entrances) {
      if (Math.abs(e.x - x0 - CH / 2) > CH / 2 + 200 || Math.abs(e.y - y0 - CH / 2) > CH / 2 + 200) continue;
      const gr = g.createRadialGradient(e.x, e.y, 10, e.x, e.y, 170);
      gr.addColorStop(0, 'rgba(20,12,24,0.75)'); gr.addColorStop(1, 'rgba(20,12,24,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(e.x, e.y, 170, 0, TAU); g.fill();
    }
    for (const b of W.bosses) {
      if (Math.abs(b.x - x0 - CH / 2) > CH / 2 + 400 || Math.abs(b.y - y0 - CH / 2) > CH / 2 + 400) continue;
      g.strokeStyle = 'rgba(30,10,20,0.35)'; g.lineWidth = 16;
      g.beginPath(); g.arc(b.x, b.y, 330, 0, TAU); g.stroke();
      const lr = seeded(b.lvl * 31);
      g.fillStyle = 'rgba(120,110,100,0.9)';
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, rr = 330 + (lr() - 0.5) * 20; g.beginPath(); g.ellipse(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, 14 + lr() * 8, 10 + lr() * 6, a, 0, TAU); g.fill(); }
    }
    return cv;
  }
  function decor(g, kind, x, y, s, z, rnd) {
    switch (kind) {
      case 'flower': {
        const cols = ['#ffd35c', '#ff8ab0', '#ffffff', '#b48aff'], col = cols[(rnd() * 4) | 0];
        for (let i = 0; i < 4; i++) { g.fillStyle = col; g.beginPath(); g.arc(x + (rnd() - 0.5) * 22 * s, y + (rnd() - 0.5) * 16 * s, 2.6 * s, 0, TAU); g.fill(); }
        break;
      }
      case 'grass': case 'reed': {
        g.strokeStyle = rgb(kind === 'reed' ? [120, 140, 70] : z.hi, 0.8); g.lineWidth = 1.6;
        for (let i = 0; i < 5; i++) { const dx = (i - 2) * 3 * s; g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + 2, y - 8 * s, x + dx + (i - 2) * 2, y - (kind === 'reed' ? 20 : 12) * s); g.stroke(); }
        break;
      }
      case 'pebble': case 'bonebit': g.fillStyle = kind === 'bonebit' ? 'rgba(240,230,200,0.8)' : rgb(z.lo, 0.9); g.beginPath(); g.ellipse(x, y, 5 * s, 3.4 * s, rnd() * 3, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x + 8 * s, y + 3 * s, 3 * s, 2.2 * s, 0, 0, TAU); g.fill(); break;
      case 'puddle': g.fillStyle = 'rgba(40,70,60,0.55)'; g.beginPath(); g.ellipse(x, y, 22 * s, 12 * s, rnd(), 0, TAU); g.fill(); break;
      case 'spore': g.fillStyle = 'rgba(200,255,160,0.5)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 18, 1.8, 0, TAU); g.fill(); } break;
      case 'ripple': g.strokeStyle = rgb(z.lo, 0.45); g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y + i * 7 * s, 26 * s, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } break;
      case 'drift': g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x, y, 30 * s, 9 * s, 0, 0, TAU); g.fill(); break;
      case 'icecrack': case 'lavacrack': case 'voidcrack': {
        g.strokeStyle = kind === 'icecrack' ? 'rgba(110,170,210,0.6)' : kind === 'lavacrack' ? 'rgba(255,110,40,0.75)' : 'rgba(200,120,255,0.7)';
        g.lineWidth = kind === 'icecrack' ? 1.5 : 2.6;
        let px = x, py = y; g.beginPath(); g.moveTo(px, py);
        for (let i = 0; i < 5; i++) { px += (rnd() - 0.5) * 22 * s; py += (rnd() - 0.2) * 14 * s; g.lineTo(px, py); }
        g.stroke();
        break;
      }
      case 'ash': g.fillStyle = 'rgba(90,80,80,0.5)'; g.beginPath(); g.ellipse(x, y, 18 * s, 10 * s, rnd(), 0, TAU); g.fill(); break;
      case 'ember': g.fillStyle = 'rgba(255,140,60,0.8)'; for (let i = 0; i < 3; i++) g.fillRect(x + (rnd() - 0.5) * 20, y + (rnd() - 0.5) * 12, 2.5, 2.5); break;
      case 'rune': {
        g.strokeStyle = 'rgba(192,107,255,0.55)'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, 12 * s, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(x - 7 * s, y + 5 * s); g.lineTo(x, y - 8 * s); g.lineTo(x + 7 * s, y + 5 * s); g.stroke();
        break;
      }
      case 'shard': g.fillStyle = 'rgba(220,170,255,0.7)'; g.beginPath(); g.moveTo(x, y - 9 * s); g.lineTo(x + 4 * s, y); g.lineTo(x, y + 3 * s); g.lineTo(x - 4 * s, y); g.closePath(); g.fill(); break;
    }
  }
  /** a town, baked into the ground: walls, plaza, lanes, houses */
  function town(g, t) {
    const rnd = seeded(t.x * 3 + t.y);
    const col = hex(t.color);
    // the safe ring: a low stone wall with gaps for the roads
    g.strokeStyle = 'rgba(70,60,52,0.85)'; g.lineWidth = 16; g.setLineDash([60, 26]);
    g.beginPath(); g.arc(t.x, t.y, t.r - 10, 0, TAU); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(160,150,135,0.7)'; g.lineWidth = 8; g.setLineDash([60, 26]);
    g.beginPath(); g.arc(t.x, t.y, t.r - 12, 0, TAU); g.stroke(); g.setLineDash([]);
    // trodden ground inside
    const gr = g.createRadialGradient(t.x, t.y, 60, t.x, t.y, t.r - 20);
    gr.addColorStop(0, 'rgba(150,130,100,0.55)'); gr.addColorStop(1, 'rgba(150,130,100,0.12)');
    g.fillStyle = gr; g.beginPath(); g.arc(t.x, t.y, t.r - 20, 0, TAU); g.fill();
    // the plaza: cobbles
    g.fillStyle = '#8c8272';
    g.beginPath(); g.arc(t.x, t.y, 200, 0, TAU); g.fill();
    for (let i = 0; i < 180; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * 192, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
      g.fillStyle = rnd() < 0.5 ? 'rgba(170,160,145,0.8)' : 'rgba(100,92,82,0.8)';
      g.beginPath(); g.ellipse(x, y, 7 + rnd() * 5, 5 + rnd() * 3, rnd() * 3, 0, TAU); g.fill();
    }
    g.strokeStyle = rgb(col, 0.55); g.lineWidth = 6;
    g.beginPath(); g.arc(t.x, t.y, 200, 0, TAU); g.stroke();
    // houses round the edge
    const nh = 8;
    for (let i = 0; i < nh; i++) {
      const a = (i / nh) * TAU + 0.35 + rnd() * 0.2, d = t.r * 0.74;
      const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
      // keep the lanes clear where the NPCs stand
      house(g, x, y, 70 + rnd() * 30, 52 + rnd() * 18, rnd, col, R.ZONES[t.zone].key);
    }
  }
  function house(g, x, y, w, h, rnd, col, zk) {
    const wall = { V: '#d8c8a4', M: '#7a6a52', D: '#e6cf9a', F: '#a89a8a', C: '#4a3a36', R: '#4a3a5a' }[zk] || '#c8b89a';
    const roof = { V: '#a8483a', M: '#4a6a3a', D: '#c89a5a', F: '#5a7a9a', C: '#7a2a1a', R: '#6a3aa8' }[zk] || '#8a4a3a';
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - w / 2 + 8, y - h / 2 + 10, w, h);
    g.fillStyle = wall; g.fillRect(x - w / 2, y - h / 2 + h * 0.35, w, h * 0.65);
    g.fillStyle = 'rgba(60,40,30,0.8)'; g.fillRect(x - 7, y + h / 2 - 20, 14, 20);
    g.fillStyle = '#ffe9a8'; g.fillRect(x - w / 2 + 10, y + 2, 10, 9); g.fillRect(x + w / 2 - 20, y + 2, 10, 9);
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w / 2 - 8, y - h / 2 + h * 0.4); g.lineTo(x, y - h / 2 - 16); g.lineTo(x + w / 2 + 8, y - h / 2 + h * 0.4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke();
    void rnd; void col;
  }
  function chunkAt(cx, cy, budget) {
    const key = cx + ',' + cy;
    let c = chunks.get(key);
    if (c) { chunks.delete(key); chunks.set(key, c); return c; } // most recently used goes last
    if (budget.n <= 0) return null;
    budget.n--;
    c = bakeChunk(cx, cy);
    chunks.set(key, c);
    while (chunks.size > CHUNK_MAX) chunks.delete(chunks.keys().next().value);
    return c;
  }

  /* ------------------------------------------------------------------ trees and rocks, as cached sprites */
  function obstacleSprite(o) {
    const px = A.scale, q = Math.max(1, Math.round(px * 4) / 4);
    const rq = Math.round(o.r / 3) * 3, v = Math.floor(o.seed * 3);
    const key = o.kind + '|' + v + '|' + rq + '|' + q;
    let s = sprites.get(key);
    if (s) return s;
    const ext = rq * 2.4, size = Math.ceil(ext * 2 * q);
    const c = A.mk(size, size), g = c.getContext('2d');
    g.setTransform(q, 0, 0, q, size / 2, size / 2);
    paintObstacle(g, o.kind, rq, seeded(v * 977 + rq), R.ZONES[o.zone] ? ZC[o.zone] : ZC.V);
    s = { c, ext };
    sprites.set(key, s);
    if (sprites.size > 600) sprites.delete(sprites.keys().next().value);
    return s;
  }
  function blob(g, x, y, r, n, rnd) {
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, rr = r * (0.82 + rnd() * 0.3); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function paintObstacle(g, kind, r, rnd, z) {
    // a soft shadow under everything
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.ellipse(r * 0.15, r * 0.35, r * 0.95, r * 0.5, 0, 0, TAU); g.fill();
    const canopy = (cols, lift) => {
      g.fillStyle = '#5a3a24'; g.fillRect(-r * 0.1, -r * 0.1, r * 0.2, r * 0.5);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = cols[i];
        blob(g, (rnd() - 0.5) * r * 0.5, -lift - i * r * 0.18 + (rnd() - 0.5) * r * 0.2, r * (0.95 - i * 0.22), 12, rnd);
        g.fill();
      }
    };
    switch (kind) {
      case 'oak': canopy(['#2c5a24', '#3f7a32', '#5a9a44'], r * 0.35); break;
      case 'willow': canopy(['#2a4a30', '#3a6a3a', '#5a8a4a'], r * 0.3); g.strokeStyle = 'rgba(90,140,80,0.8)'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = rnd() * TAU; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.4 - r * 0.3); g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.4 + r * 0.3); g.stroke(); } break;
      case 'pine': case 'snowpine': {
        g.fillStyle = '#4a3020'; g.fillRect(-r * 0.08, 0, r * 0.16, r * 0.4);
        const cols = kind === 'pine' ? ['#1f4a2a', '#2c6a38', '#3f8a48'] : ['#2a4a42', '#3f6a5a', '#e8f2f8'];
        for (let i = 0; i < 3; i++) {
          g.fillStyle = cols[i];
          const w = r * (1 - i * 0.24), top = -r * (0.4 + i * 0.55);
          g.beginPath(); g.moveTo(-w, top + r * 0.6); g.lineTo(0, top - r * 0.5); g.lineTo(w, top + r * 0.6); g.closePath(); g.fill();
          if (kind === 'snowpine') { g.fillStyle = '#f4faff'; g.beginPath(); g.moveTo(-w * 0.5, top + r * 0.05); g.lineTo(0, top - r * 0.5); g.lineTo(w * 0.5, top + r * 0.05); g.closePath(); g.fill(); }
        }
        break;
      }
      case 'bush': g.fillStyle = '#2f5a28'; blob(g, 0, 0, r, 10, rnd); g.fill(); g.fillStyle = '#4a8a3a'; blob(g, -r * 0.2, -r * 0.2, r * 0.6, 9, rnd); g.fill(); g.fillStyle = '#ff6a6a'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc((rnd() - 0.5) * r, (rnd() - 0.5) * r * 0.8, 2.2, 0, TAU); g.fill(); } break;
      case 'boulder': case 'mossrock': case 'sandrock': case 'icerock': case 'obsidian': case 'floatrock': {
        const base = { boulder: ['#6a6a72', '#8a8a92', '#a8a8b0'], mossrock: ['#4a5248', '#5a6a52', '#6a9a5a'], sandrock: ['#8a6a44', '#a8845a', '#c9a468'],
          icerock: ['#7a9ab0', '#a8c8dc', '#e0f0fa'], obsidian: ['#16101a', '#2a2030', '#4a3a58'], floatrock: ['#3a2a50', '#56407a', '#8a6ac0'] }[kind];
        if (kind === 'floatrock') { g.fillStyle = 'rgba(192,107,255,0.25)'; g.beginPath(); g.ellipse(0, r * 0.3, r, r * 0.4, 0, 0, TAU); g.fill(); g.translate(0, -r * 0.35); }
        g.fillStyle = base[0]; blob(g, 0, 0, r, 9, rnd); g.fill();
        g.fillStyle = base[1]; blob(g, -r * 0.12, -r * 0.15, r * 0.72, 8, rnd); g.fill();
        g.fillStyle = base[2]; blob(g, -r * 0.3, -r * 0.35, r * 0.3, 7, rnd); g.fill();
        if (kind === 'obsidian') { g.strokeStyle = 'rgba(255,110,40,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 0.5, 0); g.lineTo(0, r * 0.2); g.lineTo(r * 0.4, -r * 0.2); g.stroke(); }
        break;
      }
      case 'deadtree': case 'charred': {
        g.strokeStyle = kind === 'charred' ? '#1c1416' : '#5a4632'; g.lineCap = 'round';
        g.lineWidth = r * 0.22; g.beginPath(); g.moveTo(0, r * 0.3); g.lineTo(0, -r * 0.6); g.stroke();
        g.lineWidth = r * 0.1;
        for (let i = 0; i < 5; i++) { const y = -r * (0.1 + i * 0.12), s = i % 2 ? 1 : -1; g.beginPath(); g.moveTo(0, y); g.lineTo(s * r * (0.4 + rnd() * 0.4), y - r * (0.3 + rnd() * 0.3)); g.stroke(); }
        if (kind === 'charred') { g.fillStyle = 'rgba(255,110,40,0.7)'; g.beginPath(); g.arc(0, -r * 0.2, 2.5, 0, TAU); g.fill(); }
        break;
      }
      case 'mushroom': {
        g.fillStyle = '#e8dcc0'; g.fillRect(-r * 0.15, -r * 0.2, r * 0.3, r * 0.5);
        g.fillStyle = '#b04a6a'; g.beginPath(); g.ellipse(0, -r * 0.3, r, r * 0.6, 0, Math.PI, TAU); g.fill();
        g.fillStyle = 'rgba(255,240,220,0.85)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((rnd() - 0.5) * r * 1.3, -r * (0.45 + rnd() * 0.3), r * 0.1, 0, TAU); g.fill(); }
        break;
      }
      case 'reeds': g.strokeStyle = '#7a8a4a'; g.lineWidth = 2.4; for (let i = 0; i < 9; i++) { const x = (rnd() - 0.5) * r * 1.4; g.beginPath(); g.moveTo(x, r * 0.3); g.lineTo(x + (rnd() - 0.5) * 6, -r * (0.6 + rnd() * 0.6)); g.stroke(); g.fillStyle = '#5a3a24'; g.fillRect(x - 2, -r * (0.5 + rnd() * 0.4), 4, 9); } break;
      case 'cactus': {
        g.fillStyle = '#3f7a3a'; g.strokeStyle = '#2a5a28'; g.lineWidth = 2;
        const arm = (x, y, w, h) => { g.beginPath(); g.ellipse(x, y, w, h, 0, 0, TAU); g.fill(); g.stroke(); };
        arm(0, -r * 0.3, r * 0.28, r * 0.75); arm(-r * 0.42, -r * 0.35, r * 0.15, r * 0.32); arm(r * 0.42, -r * 0.55, r * 0.15, r * 0.3);
        break;
      }
      case 'bones': g.fillStyle = '#efe6cf'; g.beginPath(); g.ellipse(0, 0, r * 0.6, r * 0.45, 0, 0, TAU); g.fill(); g.fillStyle = '#2a2018'; g.beginPath(); g.arc(-r * 0.2, -r * 0.05, r * 0.12, 0, TAU); g.arc(r * 0.2, -r * 0.05, r * 0.12, 0, TAU); g.fill(); g.strokeStyle = '#efe6cf'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(-r, r * 0.5); g.lineTo(r, r * 0.3); g.stroke(); break;
      case 'icespike': g.fillStyle = '#bfe6ff'; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * r * 0.35, h = r * (0.8 + rnd() * 0.7); g.beginPath(); g.moveTo(x - r * 0.18, r * 0.3); g.lineTo(x, -h); g.lineTo(x + r * 0.18, r * 0.3); g.closePath(); g.fill(); } g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(-r * 0.1, -r * 0.6, r * 0.06, r * 0.6); break;
      case 'vent': g.fillStyle = '#2a1e1e'; blob(g, 0, 0, r, 9, rnd); g.fill(); g.fillStyle = '#ff6a1a'; g.beginPath(); g.ellipse(0, 0, r * 0.4, r * 0.25, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.ellipse(0, 0, r * 0.18, r * 0.1, 0, 0, TAU); g.fill(); break;
      case 'crystal': {
        const cols = ['#7a3ab0', '#a86bff', '#e0c0ff'];
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI / 2 + (i - 1.5) * 0.45, l = r * (0.9 + rnd() * 0.6), w = r * 0.22;
          g.fillStyle = cols[i % 3];
          g.save(); g.rotate(a + Math.PI / 2);
          g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w * 0.7, -l * 0.8); g.lineTo(0, -l); g.lineTo(w * 0.7, -l * 0.8); g.lineTo(w, 0); g.closePath(); g.fill();
          g.restore();
        }
        break;
      }
      case 'voidtree': canopy(['#2a1040', '#4a1a78', '#7a3ab0'], r * 0.35); g.fillStyle = 'rgba(224,168,255,0.8)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((rnd() - 0.5) * r, -r * (0.3 + rnd() * 0.6), 2.4, 0, TAU); g.fill(); } break;
      default: g.fillStyle = rgb(z.lo); blob(g, 0, 0, r, 9, rnd); g.fill();
    }
  }

  /* ------------------------------------------------------------------ people */
  const SKIN = ['#f0c8a0', '#d8a878', '#a87850', '#f4d8b8'];
  function person(x, y, col, hat, t, seed, scale) {
    const s = scale || 1, bob = Math.sin(t * 2 + seed) * 1.2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y + 12 * s, 11 * s, 5 * s, 0, 0, TAU); ctx.fill();
    // body
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - 10 * s, y + 12 * s); ctx.quadraticCurveTo(x - 11 * s, y - 6 * s + bob, x, y - 7 * s + bob); ctx.quadraticCurveTo(x + 11 * s, y - 6 * s + bob, x + 10 * s, y + 12 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    // head
    const hy = y - 13 * s + bob;
    ctx.fillStyle = SKIN[seed % 4];
    ctx.beginPath(); ctx.arc(x, hy, 7 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a14'; ctx.fillRect(x - 3 * s, hy - 1 * s, 1.6 * s, 1.6 * s); ctx.fillRect(x + 1.6 * s, hy - 1 * s, 1.6 * s, 1.6 * s);
    // hat
    ctx.fillStyle = col;
    switch (hat) {
      case 'helm': ctx.fillStyle = '#9aa0b0'; ctx.beginPath(); ctx.arc(x, hy - 1 * s, 7.6 * s, Math.PI, TAU); ctx.fill(); ctx.fillRect(x - 1 * s, hy - 9 * s, 2 * s, 5 * s); break;
      case 'cap': ctx.beginPath(); ctx.arc(x, hy - 2 * s, 7 * s, Math.PI, TAU); ctx.fill(); ctx.fillRect(x, hy - 3 * s, 9 * s, 2 * s); break;
      case 'pointy': ctx.beginPath(); ctx.moveTo(x - 10 * s, hy - 3 * s); ctx.lineTo(x + 2 * s, hy - 22 * s); ctx.lineTo(x + 10 * s, hy - 3 * s); ctx.closePath(); ctx.fill(); break;
      case 'hood': ctx.beginPath(); ctx.arc(x, hy, 8.5 * s, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); break;
      case 'crown': ctx.fillStyle = '#ffd35c'; ctx.beginPath(); ctx.moveTo(x - 7 * s, hy - 4 * s); ctx.lineTo(x - 7 * s, hy - 11 * s); ctx.lineTo(x - 3 * s, hy - 7 * s); ctx.lineTo(x, hy - 12 * s); ctx.lineTo(x + 3 * s, hy - 7 * s); ctx.lineTo(x + 7 * s, hy - 11 * s); ctx.lineTo(x + 7 * s, hy - 4 * s); ctx.closePath(); ctx.fill(); break;
      case 'straw': ctx.fillStyle = '#e6c870'; ctx.beginPath(); ctx.ellipse(x, hy - 4 * s, 13 * s, 3.5 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, hy - 5 * s, 6 * s, Math.PI, TAU); ctx.fill(); break;
      case 'turban': ctx.fillStyle = '#f4ead0'; ctx.beginPath(); ctx.ellipse(x, hy - 5 * s, 8.5 * s, 6 * s, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, hy - 9 * s, 2 * s, 0, TAU); ctx.fill(); break;
      case 'feather': ctx.beginPath(); ctx.arc(x, hy - 2 * s, 7 * s, Math.PI, TAU); ctx.fill(); ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.ellipse(x + 6 * s, hy - 10 * s, 2.4 * s, 8 * s, 0.5, 0, TAU); ctx.fill(); break;
      case 'horns': ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.arc(x - 7 * s, hy - 6 * s, 5 * s, Math.PI * 0.2, Math.PI * 1.1); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 7 * s, hy - 6 * s, 5 * s, Math.PI * 1.9, Math.PI * 0.8, true); ctx.stroke(); break;
    }
  }
  function label(text, x, y, color, size, weight) {
    ctx.font = `${weight || 700} ${size || 12}px "Hanken Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(10,6,20,0.85)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function questMark(x, y, mark, t) {
    const b = Math.sin(t * 4) * 2.5;
    ctx.font = '900 24px "Big Shoulders Display", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,16,0,0.9)'; ctx.strokeText(mark, x, y + b);
    ctx.fillStyle = mark === '?' ? '#ffe14d' : '#ffd35c'; ctx.fillText(mark, x, y + b);
  }

  /* ------------------------------------------------------------------ the frame */
  const ROLE_TAG = { vendor: 'Merchant', smith: 'Smith', trainer: 'Trainer', warden: 'Warden', quartermaster: 'Event', trials: 'Proving Grounds', stable: 'Stables' };
  const RPGRender = {
    /** the ground layer, in place of the rift's tiles */
    ground(G, api) {
      A = api; ctx = api.ctx;
      const S = G.rpg;
      if (S.dun) { this.dungeon(G); return; }
      const k = Math.min(api.scale, 1.6) * 0.75;
      if (Math.abs(k - chunkK) > 0.01) { chunkK = k; chunks.clear(); }
      const v = api.view, sc = api.scale;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = rgb(ZC[S.zone] ? ZC[S.zone].base : ZC.V.base);
      ctx.fillRect(0, 0, api.W, api.H);
      const budget = { n: 2 };
      const cx0 = Math.floor(v.x0 / CH), cx1 = Math.floor(v.x1 / CH), cy0 = Math.floor(v.y0 / CH), cy1 = Math.floor(v.y1 / CH);
      // nearest chunks first, so a hitch never leaves a hole under the hero
      const want = [];
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) want.push([cx, cy, Math.abs(cx * CH + CH / 2 - G.player.x) + Math.abs(cy * CH + CH / 2 - G.player.y)]);
      want.sort((a, b) => a[2] - b[2]);
      for (const [cx, cy] of want) {
        if (cx < 0 || cy < 0 || cx * CH >= R.W || cy * CH >= R.H) continue;
        const c = chunkAt(cx, cy, budget);
        if (!c) continue;
        const sx = Math.floor((cx * CH - api.camL) * sc), sy = Math.floor((cy * CH - api.camT) * sc);
        const ex = Math.floor(((cx + 1) * CH - api.camL) * sc), ey = Math.floor(((cy + 1) * CH - api.camT) * sc);
        ctx.drawImage(c, sx, sy, ex - sx + 1, ey - sy + 1);
      }
      // the edge of the world: dark beyond the map
      api.worldTf();
      ctx.fillStyle = '#0a0714';
      if (v.x0 < 0) ctx.fillRect(v.x0, v.y0, -v.x0, v.y1 - v.y0);
      if (v.y0 < 0) ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, -v.y0);
      if (v.x1 > R.W) ctx.fillRect(R.W, v.y0, v.x1 - R.W, v.y1 - v.y0);
      if (v.y1 > R.H) ctx.fillRect(v.x0, R.H, v.x1 - v.x0, v.y1 - R.H);
      // live water: glints and, on lava, a slow glow
      const t = G.time;
      for (const l of W.lakes) {
        if (!api.visible(l.x, l.y, Math.max(l.rx, l.ry) + 30)) continue;
        const c = LAKE[l.kind];
        if (l.kind === 'lava' || l.kind === 'void') {
          ctx.globalCompositeOperation = 'lighter';
          api.glow(l.x, l.y, Math.max(l.rx, l.ry) * 0.9, c.shallow, 0.18 + 0.08 * Math.sin(t * 1.5 + l.seed * 9));
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.strokeStyle = c.glint; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const ph = (t * 0.25 + i / 6 + l.seed) % 1, a = l.seed * 40 + i * 2.1;
          const x = l.x + Math.cos(a) * l.rx * 0.55, y = l.y + Math.sin(a) * l.ry * 0.55;
          ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.6;
          ctx.beginPath(); ctx.moveTo(x - 14 - ph * 10, y); ctx.lineTo(x + 14 + ph * 10, y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },
    /** under the enemies: the things of the world */
    world(G, api) {
      A = api; ctx = api.ctx;
      const S = G.rpg, t = G.time, ch = S.char, p = G.player;
      if (S.dun) { this.dungeonProps(G); return; }
      api.worldTf();
      const near = S.interact;
      // gathering nodes
      for (const n of W.nodes) {
        if (!api.visible(n.x, n.y, 40)) continue;
        const spent = (S.nodeAt[n.id] || 0) > ch.playTime;
        const m = R.MATS[n.kind + n.tier];
        ctx.globalAlpha = spent ? 0.35 : 1;
        if (n.kind === 'ore') {
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(n.x, n.y + 10, 20, 8, 0, 0, TAU); ctx.fill();
          ctx.fillStyle = '#5a5258'; blob(ctx, n.x, n.y, 18, 8, seeded(n.x | 0)); ctx.fill();
          ctx.fillStyle = '#7a7278'; blob(ctx, n.x - 3, n.y - 4, 11, 7, seeded(n.y | 0)); ctx.fill();
          if (!spent) for (let i = 0; i < 4; i++) {
            const a = i * 1.7 + n.x, x = n.x + Math.cos(a) * 9, y = n.y + Math.sin(a) * 7 - 2;
            ctx.fillStyle = m.color; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y); ctx.closePath(); ctx.fill();
          }
        } else {
          ctx.strokeStyle = '#3f7a32'; ctx.lineWidth = 2.5;
          for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.4; ctx.beginPath(); ctx.moveTo(n.x, n.y + 8); ctx.quadraticCurveTo(n.x + Math.cos(a) * 8, n.y - 2, n.x + Math.cos(a) * 15, n.y + Math.sin(a) * 15); ctx.stroke(); }
          if (!spent) for (let i = 0; i < 3; i++) { ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(n.x + (i - 1) * 8, n.y - 10 + Math.abs(i - 1) * 4 + Math.sin(t * 3 + i) * 1.2, 4, 0, TAU); ctx.fill(); }
        }
        if (!spent && Math.random() < 0.02) PS.FX.spark(n.x + U.frand(-12, 12), n.y - 10, m.color);
        ctx.globalAlpha = 1;
      }
      // fishing spots: rings on the water
      for (const f of W.spots) {
        if (!api.visible(f.wx, f.wy, 50)) continue;
        ctx.strokeStyle = LAKE[f.kind].glint; ctx.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          const ph = (t * 0.6 + i * 0.5 + f.wx * 0.001) % 1;
          ctx.globalAlpha = (1 - ph) * 0.7;
          ctx.beginPath(); ctx.ellipse(f.wx, f.wy, 8 + ph * 26, 4 + ph * 12, 0, 0, TAU); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (Math.sin(t * 1.3 + f.wx) > 0.97) { ctx.fillStyle = LAKE[f.kind].glint; ctx.beginPath(); ctx.ellipse(f.wx + 4, f.wy - 3, 6, 2.5, 0.4, 0, TAU); ctx.fill(); }
      }
      // hidden chests
      for (const c of W.chests) {
        if (ch.chests[c.id] || !api.visible(c.x, c.y, 40)) continue;
        if (U.dist2(c.x, c.y, p.x, p.y) < 360 * 360) { ctx.globalCompositeOperation = 'lighter'; api.glow(c.x, c.y, 50, '#ffcf5c', 0.35 + 0.1 * Math.sin(t * 4)); ctx.globalCompositeOperation = 'source-over'; }
        api.chest(c.x, c.y, 0.9, false);
      }
      // quest objects
      for (const o of W.objects) {
        if (!api.visible(o.x, o.y, 60)) continue;
        this.object(o, PS.RPG.objectLit(o), t);
      }
      // dungeon entrances
      for (const e of W.entrances) {
        if (!api.visible(e.x, e.y, 120)) continue;
        this.entrance(e, t, ch);
      }
      // towns: the waypoint, the board and the bench; the people
      for (const tw of W.towns) {
        if (!api.visible(tw.x, tw.y, tw.r)) continue;
        this.townProps(tw, t, ch);
      }
      // the hero's horse, under the hero
      if (S.mounted) this.horse(p, t, ch.mount > 1);
      // what the interact key would reach
      if (near && near.kind !== 'npc') {
        ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 6);
        ctx.beginPath(); ctx.arc(near.x, near.y, 28, t * 2, t * 2 + 4.6); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // fishing: the line and the float
      if (S.fish) {
        const f = S.fish, sp = f.spot, bite = f.phase === 'bite';
        const bx = sp.wx, by = sp.wy + (bite ? Math.sin(t * 22) * 3 + 3 : Math.sin(t * 3) * 1.5);
        ctx.strokeStyle = 'rgba(240,240,240,0.7)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x + 10, p.y - 16); ctx.quadraticCurveTo((p.x + bx) / 2, Math.min(p.y, by) - 40, bx, by); ctx.stroke();
        ctx.fillStyle = '#ff4a4a'; ctx.beginPath(); ctx.arc(bx, by, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx, by - 2, 2, 0, TAU); ctx.fill();
        if (bite) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by + 2, 10 + (t * 30) % 10, 0, TAU); ctx.stroke(); }
      }
    },
    object(o, lit, t) {
      const x = o.x, y = o.y;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 18, 7, 0, 0, TAU); ctx.fill();
      if (o.kind === 'beacon') {
        ctx.fillStyle = '#5a4632'; ctx.fillRect(x - 4, y - 40, 8, 52);
        ctx.fillStyle = '#7a6a5a'; ctx.fillRect(x - 12, y - 46, 24, 8);
        if (lit) { ctx.globalCompositeOperation = 'lighter'; A.glow(x, y - 52, 46, '#ff9a4d', 0.6 + 0.15 * Math.sin(t * 9)); ctx.globalCompositeOperation = 'source-over'; this.flame(x, y - 50, 1.1, t); if (Math.random() < 0.15) PS.FX.ember(x + U.frand(-6, 6), y - 58, '#ffb061'); }
      } else if (o.kind === 'brazier') {
        ctx.fillStyle = '#4a3a34'; ctx.beginPath(); ctx.moveTo(x - 16, y - 14); ctx.lineTo(x + 16, y - 14); ctx.lineTo(x + 10, y); ctx.lineTo(x - 10, y); ctx.closePath(); ctx.fill();
        ctx.fillRect(x - 3, y, 6, 12);
        if (lit) { ctx.globalCompositeOperation = 'lighter'; A.glow(x, y - 20, 40, '#ff7a3d', 0.55 + 0.15 * Math.sin(t * 8)); ctx.globalCompositeOperation = 'source-over'; this.flame(x, y - 18, 0.9, t); }
      } else if (o.kind === 'tablet') {
        ctx.fillStyle = '#8a8478'; ctx.beginPath(); ctx.moveTo(x - 14, y + 10); ctx.lineTo(x - 14, y - 22); ctx.quadraticCurveTo(x, y - 34, x + 14, y - 22); ctx.lineTo(x + 14, y + 10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = lit ? '#ffd35c' : 'rgba(50,40,30,0.6)'; ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 8, y - 18 + i * 7); ctx.lineTo(x + 8, y - 18 + i * 7); ctx.stroke(); }
      } else if (o.kind === 'seal') {
        ctx.strokeStyle = lit ? '#c06bff' : 'rgba(192,107,255,0.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 28, 0, TAU); ctx.stroke();
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (lit ? 1.5 : 0.3));
        ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); } ctx.closePath(); ctx.stroke();
        ctx.restore();
        if (lit) { ctx.globalCompositeOperation = 'lighter'; A.glow(x, y, 50, '#c06bff', 0.4); ctx.globalCompositeOperation = 'source-over'; }
      }
    },
    flame(x, y, s, t) {
      for (let i = 0; i < 3; i++) {
        const h = (14 + Math.sin(t * 13 + i * 2) * 3) * s * (1 - i * 0.25);
        ctx.fillStyle = ['#ff5a1a', '#ff9a3d', '#ffe08a'][i];
        ctx.beginPath(); ctx.moveTo(x - 7 * s * (1 - i * 0.3), y); ctx.quadraticCurveTo(x, y - h * 1.6, x + 7 * s * (1 - i * 0.3), y); ctx.closePath(); ctx.fill();
      }
    },
    entrance(e, t, ch) {
      const x = e.x, y = e.y, def = R.DUNGEONS[e.id];
      // a stone arch over a dark stair
      ctx.fillStyle = '#3a3440';
      ctx.beginPath(); ctx.moveTo(x - 70, y + 30); ctx.lineTo(x - 70, y - 40); ctx.quadraticCurveTo(x, y - 110, x + 70, y - 40); ctx.lineTo(x + 70, y + 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0c0814';
      ctx.beginPath(); ctx.moveTo(x - 46, y + 30); ctx.lineTo(x - 46, y - 30); ctx.quadraticCurveTo(x, y - 84, x + 46, y - 30); ctx.lineTo(x + 46, y + 30); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      A.glow(x, y - 20, 70, def.pal.accent, 0.35 + 0.12 * Math.sin(t * 2));
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = def.pal.accent; ctx.lineWidth = 2; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.arc(x, y - 18, 22 + Math.sin(t * 3) * 3, t, t + 4.2); ctx.stroke(); ctx.globalAlpha = 1;
      label(e.name, x, y - 100, '#ffe9a8', 14, 800);
      label('Level ' + e.lvl + (ch.dung.cleared[e.id] ? '  ·  cleared ×' + ch.dung.cleared[e.id] : ''), x, y - 84, '#c9bfe0', 11, 600);
    },
    townProps(tw, t, ch) {
      const x = tw.x, y = tw.y;
      // the waypoint stone
      const wx = x, wy = y + 30;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(wx, wy + 14, 20, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6a6278'; ctx.beginPath(); ctx.moveTo(wx - 14, wy + 14); ctx.lineTo(wx - 10, wy - 30); ctx.lineTo(wx, wy - 40); ctx.lineTo(wx + 10, wy - 30); ctx.lineTo(wx + 14, wy + 14); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; A.glow(wx, wy - 14, 34, '#8ad1ff', 0.5 + 0.15 * Math.sin(t * 3)); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#bfe6ff'; ctx.beginPath(); ctx.arc(wx, wy - 14, 5, 0, TAU); ctx.fill();
      // the bounty board
      const bx = x + 70, by = y - 40;
      ctx.fillStyle = '#5a3a24'; ctx.fillRect(bx - 18, by - 6, 4, 28); ctx.fillRect(bx + 14, by - 6, 4, 28);
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(bx - 22, by - 30, 44, 28);
      ctx.fillStyle = '#efe6cf'; ctx.fillRect(bx - 16, by - 26, 12, 14); ctx.fillRect(bx + 2, by - 24, 13, 16);
      const ready = (ch.bounties[tw.id] || { list: [] }).list.some((b) => b.on && b.p >= b.n);
      if (ready) questMark(bx, by - 38, '?', t);
      // the workbench: an anvil and a cauldron
      const kx = x - 70, ky = y - 40;
      ctx.fillStyle = '#6a4a30'; ctx.fillRect(kx - 26, ky - 8, 52, 16);
      ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.moveTo(kx - 18, ky - 8); ctx.lineTo(kx + 6, ky - 8); ctx.lineTo(kx + 12, ky - 16); ctx.lineTo(kx - 22, ky - 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.arc(kx + 18, ky - 8, 8, 0, Math.PI); ctx.fill();
      if (Math.random() < 0.05) PS.FX.spark(kx + 18, ky - 14, '#8fe04a');
      // the people
      for (const id in R.NPCS) {
        const n = R.NPCS[id];
        if (n.town !== tw.id) continue;
        const nx = x + n.d[0], ny = y + n.d[1];
        if (!A.visible(nx, ny, 60)) continue;
        person(nx, ny, n.color, n.hat, t, id.length + nx);
        const mark = PS.RPG.npcMark(id);
        label(n.name, nx, ny + 28, '#ffe9a8', 11, 700);
        if (ROLE_TAG[n.role]) label('<' + ROLE_TAG[n.role] + '>', nx, ny + 40, '#a8c8ff', 10, 600);
        if (mark) questMark(nx, ny - 32, mark, t);
      }
      label(tw.name, x, y - 230, tw.color, 18, 800);
    },
    horse(p, t, skin) {
      const c = PS.G.ctrl, a = p.moving ? Math.atan2(c.my, c.mx) : (p.face > 0 ? 0 : Math.PI);
      const dir = Math.cos(a) >= 0 ? 1 : -1, x = p.x, y = p.y + 8, gal = p.moving ? Math.sin(p.walk * 1.4) * 3 : 0;
      const body = skin ? '#e8e0f0' : '#8a5a3a', mane = skin ? '#c06bff' : '#3a2418';
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 30, 9, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = body; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const lx of [-16, -8, 10, 18]) { ctx.beginPath(); ctx.moveTo(x + lx, y); ctx.lineTo(x + lx + (lx > 0 ? gal : -gal), y + 15); ctx.stroke(); }
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(x, y - 2, 26, 12, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + dir * 26, y - 14, 8, 13, dir * 0.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + dir * 33, y - 22, 9, 6, dir * 0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = mane; ctx.beginPath(); ctx.ellipse(x + dir * 22, y - 18, 4, 10, dir * 0.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - dir * 27, y - 4, 4, 10, -dir * 0.5, 0, TAU); ctx.fill();
      if (skin && Math.random() < 0.2) PS.FX.spark(x - dir * 20, y, '#e0a8ff');
      void t;
    },

    /* ------------------------------------------------------------------ dungeons */
    dungeon(G) {
      const S = G.rpg, dun = S.dun, pal = S.dunInfo ? S.dunInfo.def.pal : { floor: '#3a2c3a', floor2: '#463648', wall: '#1c1424', top: '#5a3a6a', accent: '#ffb43d' };
      const api = A, v = api.view, T = W.T;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, api.W, api.H);
      api.worldTf();
      const tx0 = Math.max(0, Math.floor(v.x0 / T) - 1), tx1 = Math.min(dun.w - 1, Math.floor(v.x1 / T) + 1);
      const ty0 = Math.max(0, Math.floor(v.y0 / T) - 1), ty1 = Math.min(dun.h - 1, Math.floor(v.y1 / T) + 1);
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const c = dun.cells[ty * dun.w + tx];
        const x = tx * T, y = ty * T;
        if (c === 0) {
          // a wall face where a floor lies below it
          const below = W.dunCell(dun, tx, ty + 1);
          if (below !== 0) {
            ctx.fillStyle = pal.wall; ctx.fillRect(x, y, T + 1, T + 1);
            ctx.fillStyle = pal.top; ctx.fillRect(x, y, T + 1, T * 0.45);
            ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + T * 0.45, T + 1, 4);
          } else if (W.dunCell(dun, tx, ty - 1) || W.dunCell(dun, tx - 1, ty) || W.dunCell(dun, tx + 1, ty)) {
            ctx.fillStyle = pal.top; ctx.fillRect(x, y, T + 1, T + 1);
          }
          continue;
        }
        ctx.fillStyle = (tx + ty) & 1 ? pal.floor : pal.floor2;
        ctx.fillRect(x, y, T + 1, T + 1);
        const h = U.hash2(tx, ty);
        if (h < 0.18) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + h * 200 % 40, y + h * 300 % 40, 14, 10); }
        if (c === 2) {
          ctx.fillStyle = dun.sealed ? '#3a1a1a' : 'rgba(255,200,120,0.12)'; ctx.fillRect(x, y, T + 1, T + 1);
          if (dun.sealed) { ctx.strokeStyle = pal.accent; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 8 + i * 16, y); ctx.lineTo(x + 8 + i * 16, y + T); ctx.stroke(); } }
        }
        // shadow under the wall above
        if (W.dunCell(dun, tx, ty - 1) === 0) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y, T + 1, 10); }
      }
      // torches along the rooms, flickering
      const t = G.time;
      ctx.globalCompositeOperation = 'lighter';
      for (const room of dun.rooms) {
        const pts = [[room.x + 0.5, room.y], [room.x + room.w - 0.5, room.y]];
        for (const [px, py] of pts) {
          const x = px * T, y = py * T + 10;
          if (!api.visible(x, y, 90)) continue;
          api.glow(x, y, 80, pal.accent, 0.3 + 0.08 * Math.sin(t * 9 + x));
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const room of dun.rooms) {
        for (const [px, py] of [[room.x + 0.5, room.y], [room.x + room.w - 0.5, room.y]]) {
          const x = px * T, y = py * T + 10;
          if (api.visible(x, y, 40)) { ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 3, y - 4, 6, 14); this.flame(x, y - 4, 0.6, t); }
        }
      }
    },
    dungeonProps(G) {
      const S = G.rpg, info = S.dunInfo, dun = S.dun, t = G.time;
      A.worldTf();
      const portal = (x, y, col, name) => {
        ctx.globalCompositeOperation = 'lighter'; A.glow(x, y, 70, col, 0.5 + 0.15 * Math.sin(t * 3)); ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = col; ctx.lineWidth = 4;
        for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.8 - i * 0.2; ctx.beginPath(); ctx.ellipse(x, y, 22 + i * 8, 34 + i * 10, 0, t * (2 + i), t * (2 + i) + 4.4); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (name) label(name, x, y - 52, '#ffe9a8', 12, 700);
      };
      portal(dun.exit.x, dun.exit.y, '#8ad1ff', 'Exit');
      if (info && info.portal) portal(info.portal.x, info.portal.y, '#ffd35c', 'Leave');
      if (S.trialPortal) portal(S.trialPortal.x, S.trialPortal.y, '#ffd35c', 'Leave');
      if (info && info.chest && !info.chest.open) {
        ctx.globalCompositeOperation = 'lighter'; A.glow(info.chest.x, info.chest.y, 60, '#ffcf5c', 0.4); ctx.globalCompositeOperation = 'source-over';
        A.chest(info.chest.x, info.chest.y, 1.1, false);
      }
      const near = S.interact;
      if (near) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(near.x, near.y, 34, t * 2, t * 2 + 4.6); ctx.stroke(); ctx.globalAlpha = 1; }
    },

    /** the trees and rocks, after the ground and the world's things */
    obstacles(G, api) {
      A = api; ctx = api.ctx;
      const S = G.rpg;
      if (S.dun) return;
      const v = api.view, p = G.player, sc = api.scale;
      const cx0 = Math.max(0, Math.floor(v.x0 / W.OB_CELL) - 1), cx1 = Math.min(W.gw - 1, Math.floor(v.x1 / W.OB_CELL) + 1);
      const cy0 = Math.max(0, Math.floor(v.y0 / W.OB_CELL) - 1), cy1 = Math.min(W.gh - 1, Math.floor(v.y1 / W.OB_CELL) + 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const l = W.obGrid[cy * W.gw + cx];
        if (!l) continue;
        for (const o of l) {
          if (!api.visible(o.x, o.y, o.r * 2.4)) continue;
          const s = obstacleSprite(o);
          // a canopy over the hero turns see-through
          const under = o.big && U.dist2(o.x, o.y - o.r * 0.4, p.x, p.y) < o.r * o.r * 1.2;
          ctx.globalAlpha = under ? 0.45 : 1;
          const px = (o.x - s.ext - api.camL) * sc, py = (o.y - s.ext - api.camT) * sc, w = s.ext * 2 * sc;
          ctx.drawImage(s.c, Math.round(px), Math.round(py), Math.round(w), Math.round(w));
        }
      }
      ctx.globalAlpha = 1;
      api.worldTf();
    },

    /** a Riftlands pickup (loot, materials, quest items, potions); false for kinds it does not draw */
    pickup(k, bob, api) {
      A = api; ctx = api.ctx;
      const t = PS.G.time;
      let col, icon;
      if (k.kind === 'loot') { col = PS.RPGItems.color(k.val); icon = PS.RPGItems.icon(k.val); }
      else if (k.kind === 'mat') { const m = R.MATS[k.val.id]; col = m.color; icon = m.icon; }
      else if (k.kind === 'qitem') { col = '#ffd35c'; icon = R.QITEMS[k.val].icon || 'scroll'; }
      else if (k.kind === 'cons') { const c = R.CONS[k.val.id]; col = '#7dffa0'; icon = c.icon; }
      else return false;
      const big = k.kind === 'loot' && k.val.r >= 3;
      ctx.globalCompositeOperation = 'lighter';
      api.glow(k.x, k.y, big ? 46 : 30, col, 0.45 + (big ? 0.2 * Math.sin(t * 5) : 0));
      if (big) {
        // a beam of light over anything rare: you see it from across the field
        const g = ctx.createLinearGradient(k.x, k.y, k.x, k.y - 150);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.35; ctx.fillStyle = g; ctx.fillRect(k.x - 5, k.y - 150, 10, 150); ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(12,8,28,0.85)';
      ctx.beginPath(); ctx.arc(k.x, k.y + bob, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      PS.Icons.draw(ctx, icon, k.x, k.y + bob, 16, col);
      return true;
    },

    /** above the enemies: names, levels and health bars */
    labels(G, api) {
      A = api; ctx = api.ctx;
      const S = G.rpg, p = G.player;
      api.worldTf();
      for (const e of G.enemies) {
        if (e.dead || e.boss || !api.visible(e.x, e.y, 60)) continue;
        const named = e.rare || e.mini;
        const gap = (e.lvl || 1) - p.level;
        const lc = gap >= 5 ? '#ff4d6d' : gap >= 3 ? '#ff9a4d' : gap <= -6 ? '#8a8a9a' : gap <= -3 ? '#7dffa0' : '#ffe9a8';
        if (named) {
          label(e.label, e.x, e.y - e.r - (e.affixes ? 34 : 22), e.rare ? '#ffb43d' : '#ff9a4d', 12, 800);
        }
        if (!e.elite && e.hp < e.maxHp) {
          const w = e.r * 2, f = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = 'rgba(12,8,28,0.8)'; ctx.fillRect(e.x - w / 2 - 1, e.y - e.r - 9, w + 2, 4.5);
          ctx.fillStyle = '#ff5a6a'; ctx.fillRect(e.x - w / 2, e.y - e.r - 8, w * f, 2.5);
        }
        // the level, when it is worth knowing: hurt, named, elite, or a threat
        if (e.elite || named || e.hp < e.maxHp || gap >= 3) {
          ctx.font = '800 10px "Hanken Grotesk", system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,6,20,0.85)';
          const lx = e.x - e.r * (e.elite ? 1.15 : 1) - 3, ly = e.y - e.r - (e.elite ? 10 : 7);
          ctx.strokeText(String(e.lvl || ''), lx, ly); ctx.fillStyle = lc; ctx.fillText(String(e.lvl || ''), lx, ly);
        }
      }
      ctx.textBaseline = 'alphabetic';
      if (S.deadT > 0) { /* the hero lies where they fell */ }
    },

    /** off-screen arrows: the tracked quests, bosses, rares and the way out */
    indicators(G, mark) {
      const S = G.rpg, ch = S.char;
      if (G.boss) mark(G.boss.x, G.boss.y, '#ff4d6d', 'skull');
      for (const e of G.enemies) if (e.rare && !e.dead) mark(e.x, e.y, '#ffb43d', 'crown');
      if (S.dun) {
        const info = S.dunInfo;
        if (info && info.portal) mark(info.portal.x, info.portal.y, '#ffd35c', 'rift');
        else if (info && !info.bossE && S.dun.boss) mark(S.dun.boss.cx * W.T, S.dun.boss.cy * W.T, '#ff4d6d', 'skull');
        if (S.trialPortal) mark(S.trialPortal.x, S.trialPortal.y, '#ffd35c', 'rift');
        return;
      }
      let n = 0;
      for (const id of PS.RPGUI.tracked()) {
        const q = R.QUEST_BY_ID[id], a = ch.quests.active[id];
        if (!q || !a) continue;
        let tgt = null;
        if (PS.RPG.questComplete(id)) tgt = PS.RPG.npcPos(q.turnIn);
        else for (let i = 0; i < q.obj.length && !tgt; i++) if (a.p[i] < (q.obj[i].n && q.obj[i].t !== 'level' && q.obj[i].t !== 'key' ? q.obj[i].n : 1)) tgt = PS.RPG.objTarget(q, i);
        if (tgt) { mark(tgt.x, tgt.y, PS.RPG.questComplete(id) ? '#ffe14d' : '#ffd35c', PS.RPG.questComplete(id) ? 'check' : 'scroll'); n++; }
        if (n >= 3) break;
      }
      if (S.defend) { const a = R.AREAS[S.defend.area]; mark(a.at[0], a.at[1], '#ff9a4d', 'flag'); }
    },

    /* ------------------------------------------------------------------ the world map, drawn once */
    mapCanvas: null,
    MAP_K: 1 / 40,
    worldMap() {
      if (this.mapCanvas) return this.mapCanvas;
      W.build();
      const k = this.MAP_K, w = Math.ceil(R.W * k), h = Math.ceil(R.H * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'), img = g.createImageData(w, h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const x = (i + 0.5) / k, y = (j + 0.5) / k, z = ZC[W.zoneAt(x, y)];
        const v = W.vnoise(x / 500, y / 500);
        const col = mixc(z.base, v > 0.5 ? z.hi : z.lo, Math.abs(v - 0.5) * 0.9);
        const o = (j * w + i) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      g.setTransform(k, 0, 0, k, 0, 0);
      // forests as darker stipple
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (const o of W.obs) if (o.big) g.fillRect(o.x - 40, o.y - 40, 80, 80);
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const rd of W.roads) { g.beginPath(); rd.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = 'rgba(200,170,120,0.8)'; g.lineWidth = 90; g.stroke(); }
      for (const l of W.lakes) { g.fillStyle = LAKE[l.kind].shallow; g.beginPath(); g.ellipse(l.x, l.y, l.rx, l.ry, 0, 0, TAU); g.fill(); }
      for (const t of W.towns) { g.fillStyle = 'rgba(255,240,200,0.35)'; g.beginPath(); g.arc(t.x, t.y, t.r, 0, TAU); g.fill(); }
      // zone borders, faint
      g.setTransform(1, 0, 0, 1, 0, 0);
      const d = g.getImageData(0, 0, w, h).data;
      void d;
      this.mapCanvas = c;
      return c;
    },
  };

  PS.RPGRender = RPGRender;
})();
