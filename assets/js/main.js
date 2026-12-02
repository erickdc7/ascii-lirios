/*
 * Lirios ASCII
 * ------------
 * 1. La escena (tallos, hojas, capullos y lirios) se dibuja con la API 2D de
 *    canvas en un búfer de baja resolución: 1 píxel del búfer = 1 celda de texto.
 * 2. Ese búfer se escala sin suavizado al tamaño de la pantalla, así cada celda
 *    queda de un color plano.
 * 3. Encima se aplica una máscara con caracteres ASCII aleatorios
 *    (composite "destination-in"): solo se ve el color donde hay letras.
 * Resultado: un dibujo hecho de caracteres de colores.
 */
(() => {
  'use strict';

  // ---------- utilidades ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeBack = (t) => {
    const c1 = 1.4, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const phase = (t, start, dur) => clamp((t - start) / dur);
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

  function makeRng(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- paleta ----------
  const PALETTES = {
    red:     { petal: [228, 34, 40],   center: [110, 8, 18],   tip: [250, 84, 74],   bud: [140, 40, 36] },
    pink:    { petal: [222, 92, 204],  center: [140, 24, 110], tip: [250, 196, 242], bud: [150, 62, 124] },
    white:   { petal: [232, 226, 214], center: [176, 190, 104], tip: [252, 250, 244], bud: [176, 186, 160] },
    peach:   { petal: [236, 168, 128], center: [176, 76, 40],  tip: [252, 228, 204], bud: [168, 118, 88] },
    yellow:  { petal: [238, 204, 40],  center: [196, 110, 16], tip: [252, 240, 130], bud: [168, 160, 56] },
    orange:  { petal: [234, 150, 38],  center: [168, 70, 16],  tip: [248, 204, 92],  bud: [156, 108, 48] },
    magenta: { petal: [192, 48, 132],  center: [100, 16, 64],  tip: [236, 126, 196], bud: [140, 46, 104] },
    crimson: { petal: [172, 22, 30],   center: [80, 8, 14],    tip: [214, 60, 60],   bud: [116, 28, 30] },
    sage:    { petal: [150, 170, 90],  center: [90, 110, 50],  tip: [200, 210, 140], bud: [120, 150, 70] },
  };
  const STAMEN = [240, 170, 30];
  const STEM = [104, 206, 58];

  // ---------- composición del ramo (unidades normalizadas) ----------
  // x: -0.55..0.55, y: 0 (arriba) .. 1.32 (base). Orden = de atrás hacia adelante.
  const BASE_Y = 1.25;
  const BOUNDS = { x0: -0.56, x1: 0.56, y0: -0.04, y1: 1.33 };

  const FLOWERS = [
    { x: -0.09, y: 0.05, s: 0.07, p: 'sage',    budOnly: true },
    { x:  0.19, y: 0.02, s: 0.07, p: 'magenta', budOnly: true },
    { x:  0.03, y: 0.12, s: 0.13, p: 'peach',   tilt: 0.55, rot: -0.2, open: 0.55 },
    { x: -0.22, y: 0.25, s: 0.15, p: 'white',   tilt: 0.6,  rot: 0.3,  open: 0.4 },
    { x:  0.25, y: 0.25, s: 0.16, p: 'yellow',  tilt: 0.62, rot: -0.1, open: 0.45 },
    { x: -0.31, y: 0.47, s: 0.17, p: 'orange',  tilt: 0.7,  rot: 0.5,  open: 0.3 },
    { x:  0.32, y: 0.50, s: 0.17, p: 'magenta', tilt: 0.68, rot: 0.1,  open: 0.35 },
    { x: -0.35, y: 0.90, s: 0.15, p: 'yellow',  tilt: 0.72, rot: 0.2,  open: 0.6 },
    { x:  0.34, y: 0.95, s: 0.15, p: 'crimson', tilt: 0.7,  rot: -0.3, open: 0.65 },
    { x:  0.00, y: 0.34, s: 0.25, p: 'red',     tilt: 0.92, rot: 0.05, open: 0.0 },
    { x: -0.13, y: 0.64, s: 0.26, p: 'pink',    tilt: 0.9,  rot: 0.25, open: 0.1 },
    { x:  0.16, y: 0.68, s: 0.26, p: 'white',   tilt: 0.86, rot: -0.1, open: 0.15 },
    { x:  0.01, y: 0.91, s: 0.25, p: 'peach',   tilt: 0.9,  rot: 0.42, open: 0.25 },
  ];

  // Tiempos (segundos): ~1 s tallos, ~1.2 s capullos, ~2 s abren.
  const T = {
    stemStart: 0.0, stemDur: 1.0,
    leafStart: 0.45, leafDur: 0.6,
    budStart: 1.15, budDur: 0.55,
    openStart: 1.95, openDur: 0.95,
    starsStart: 3.0,
    end: 4.4,
  };

  // ---------- construcción determinista de la escena ----------
  const rand = makeRng(20240214);

  function quad(p0, p1, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  }
  function quadTan(p0, p1, p2, t) {
    return [2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])];
  }

  const stems = FLOWERS.map((f, i) => {
    const base = [f.x * 0.16 + (rand() - 0.5) * 0.03, BASE_Y];
    const tip = [f.x, f.y];
    const ctrl = [lerp(base[0], tip[0], 0.12) + (rand() - 0.5) * 0.04, lerp(base[1], tip[1], 0.55)];
    const pal = PALETTES[f.p];
    const leaves = [];
    const nLeaves = f.budOnly ? 1 : 2 + (rand() < 0.5 ? 1 : 0);
    for (let k = 0; k < nLeaves; k++) {
      leaves.push({
        at: 0.22 + (k / nLeaves) * 0.5 + rand() * 0.12,
        side: (k + i) % 2 ? 1 : -1,
        len: 0.09 + rand() * 0.07,
        wid: 0.022 + rand() * 0.01,
        ang: 0.45 + rand() * 0.45,
        delay: rand() * 0.35,
      });
    }
    // manchas típicas de lirio sobre cada pétalo
    const spots = [];
    for (let k = 0; k < 6; k++) {
      for (let j = 0; j < 3; j++) spots.push({ petal: k, r: 0.14 + rand() * 0.3, off: (rand() - 0.5) * 0.08, size: 0.008 + rand() * 0.008 });
    }
    return {
      ...f,
      s: f.budOnly ? f.s : f.s * 1.15,
      tilt: f.tilt ?? 0.8,
      rot: f.rot ?? 0,
      pal,
      base, ctrl, tip,
      ctrl0: ctrl.slice(),
      tip0: tip.slice(),
      // balanceo: la fase depende de x para que la "brisa" recorra el ramo
      swPh: f.x * 2.6 + i * 0.7,
      swSp: 0.85 + (i % 4) * 0.07,
      swRot: 0,
      stemDelay: i * 0.025 + rand() * 0.12,
      budDelay: rand() * 0.3,
      openDelay: f.open ?? 0,
      leaves,
      spots,
    };
  });

  // Hojas largas en la base del ramo (en abanico)
  const grass = [];
  const N_GRASS = 30;
  for (let i = 0; i < N_GRASS; i++) {
    const u = i / (N_GRASS - 1) * 2 - 1; // -1..1
    const outer = Math.abs(u);
    // la mayoría casi verticales (mata), unas pocas abiertas hacia los lados
    const ang = Math.sign(u) * Math.pow(outer, 1.8) * (1.3 + rand() * 0.2);
    grass.push({
      x: u * 0.1 + (rand() - 0.5) * 0.03,
      ang,
      len: 0.16 + rand() * 0.12 + outer * 0.06,
      wid: 0.014 + rand() * 0.012,
      bend: (rand() - 0.5) * 0.3 + u * 0.2,
      front: rand() < 0.5,
      delay: outer * 0.4 + rand() * 0.15,
    });
  }

  // ---------- primitivas de dibujo ----------
  function leafPath(g, len, wid, bend = 0) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(wid * 1.1, -len * 0.3, wid + bend * len * 0.5, -len * 0.7, bend * len, -len);
    g.bezierCurveTo(-wid + bend * len * 0.5, -len * 0.7, -wid * 1.1, -len * 0.3, 0, 0);
    g.closePath();
  }

  function fillLeaf(g, len, wid, bend, light = 0) {
    leafPath(g, len, wid, bend);
    const gr = g.createLinearGradient(0, 0, 0, -len);
    gr.addColorStop(0, rgb(mix([44, 120, 30], [90, 170, 60], light)));
    gr.addColorStop(0.45, rgb(mix([112, 206, 70], [150, 225, 110], light)));
    gr.addColorStop(1, rgb(mix([206, 240, 178], [236, 250, 220], light)));
    g.fillStyle = gr;
    g.fill();
    // nervio central
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(bend * len * 0.4, -len * 0.5, bend * len * 0.95, -len * 0.95);
    g.lineWidth = wid * 0.22;
    g.strokeStyle = 'rgba(40,110,30,0.7)';
    g.stroke();
  }

  function drawGrassBlade(g, b, t) {
    const p = easeOut(phase(t, T.stemStart + b.delay, 0.75));
    if (p <= 0) return;
    g.save();
    g.translate(b.x, BASE_Y + 0.03);
    const sway = Math.sin(t * 1.1 + b.x * 18 + b.ang) * GRASS_SWAY;
    g.rotate(b.ang * lerp(0.35, 1, p) + sway);
    fillLeaf(g, b.len * p, b.wid, b.bend, b.front ? 0.25 : 0);
    g.restore();
  }

  function stemPoint(s, p) {
    return quad(s.base, s.ctrl, s.tip, p);
  }

  function drawStem(g, s, t) {
    const p = easeInOut(phase(t, T.stemStart + s.stemDelay, T.stemDur));
    if (p <= 0) return 0;
    g.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const pt = stemPoint(s, (i / steps) * p);
      if (i === 0) g.moveTo(pt[0], pt[1]); else g.lineTo(pt[0], pt[1]);
    }
    g.lineCap = 'round';
    g.lineWidth = 0.0085;
    g.strokeStyle = rgb(STEM);
    g.stroke();
    return p;
  }

  function drawStemLeaves(g, s, t, stemP) {
    for (const lf of s.leaves) {
      if (stemP < lf.at) continue;
      const p = easeBack(phase(t, T.leafStart + s.stemDelay + lf.delay, T.leafDur));
      if (p <= 0) continue;
      const pt = stemPoint(s, lf.at);
      const tan = quadTan(s.base, s.ctrl, s.tip, lf.at);
      const a = Math.atan2(tan[0], -tan[1]);
      g.save();
      g.translate(pt[0], pt[1]);
      g.rotate(a + lf.side * lf.ang * p);
      fillLeaf(g, lf.len * clamp(p, 0, 1.2), lf.wid, lf.side * 0.15, 0.15);
      g.restore();
    }
  }

  function drawBud(g, s, t, scale, alpha) {
    if (scale <= 0 || alpha <= 0) return;
    const tan = quadTan(s.base, s.ctrl, s.tip, 1);
    const a = Math.atan2(tan[0], -tan[1]);
    const len = s.s * (s.budOnly ? 0.9 : 0.5) * scale;
    const wid = s.s * (s.budOnly ? 0.32 : 0.24) * scale;
    g.save();
    g.globalAlpha = alpha;
    g.translate(s.tip[0], s.tip[1]);
    g.rotate(a);
    g.beginPath();
    g.ellipse(0, -len * 0.5, wid, len * 0.55, 0, 0, Math.PI * 2);
    const gr = g.createLinearGradient(0, 0, 0, -len);
    gr.addColorStop(0, rgb(mix(s.pal.bud, [90, 160, 60], 0.45)));
    gr.addColorStop(0.55, rgb(s.pal.bud));
    gr.addColorStop(1, rgb(mix(s.pal.bud, s.pal.tip, 0.5)));
    g.fillStyle = gr;
    g.fill();
    // costuras del capullo
    g.lineWidth = wid * 0.12;
    g.strokeStyle = rgb(mix(s.pal.bud, [0, 0, 0], 0.35), 0.6);
    g.beginPath();
    g.moveTo(0, -len * 0.05);
    g.quadraticCurveTo(wid * 0.45, -len * 0.5, 0, -len * 1.02);
    g.moveTo(0, -len * 0.05);
    g.quadraticCurveTo(-wid * 0.45, -len * 0.5, 0, -len * 1.02);
    g.stroke();
    g.restore();
  }

  function petalPath(g, L, W) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(W, -L * 0.22, W * 0.85, -L * 0.68, 0, -L);
    g.bezierCurveTo(-W * 0.85, -L * 0.68, -W, -L * 0.22, 0, 0);
    g.closePath();
  }

  function angleLerp(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function drawLily(g, s, o) {
    const e = easeOut(o);
    const L = s.s * lerp(0.45, 1, e);
    const pal = s.pal;
    g.save();
    g.translate(s.tip[0], s.tip[1]);
    g.scale(1, s.tilt);
    g.rotate(s.rot + s.swRot);

    const grad = g.createRadialGradient(0, 0, 0, 0, 0, L);
    grad.addColorStop(0, rgb(pal.center));
    grad.addColorStop(0.28, rgb(mix(pal.center, pal.petal, 0.7)));
    grad.addColorStop(0.55, rgb(pal.petal));
    grad.addColorStop(1, rgb(pal.tip));
    const gradInner = g.createRadialGradient(0, 0, 0, 0, 0, L * 0.92);
    gradInner.addColorStop(0, rgb(mix(pal.center, [0, 0, 0], 0.2)));
    gradInner.addColorStop(0.3, rgb(mix(pal.center, pal.petal, 0.8)));
    gradInner.addColorStop(0.6, rgb(mix(pal.petal, pal.tip, 0.25)));
    gradInner.addColorStop(1, rgb(pal.tip));

    const petals = [];
    for (let k = 0; k < 6; k++) {
      const inner = k % 2 === 1;
      const full = -Math.PI / 2 + k * (Math.PI / 3);
      const closed = -Math.PI / 2 + (k - 2.5) * 0.14;
      petals.push({ k, inner, a: angleLerp(closed, full, e) });
    }
    // primero exteriores, luego interiores
    petals.sort((a, b) => a.inner - b.inner);
    for (const pt of petals) {
      const len = L * (pt.inner ? 0.94 : 1);
      const wid = L * (pt.inner ? 0.34 : 0.3) * lerp(0.6, 1, e);
      g.save();
      g.rotate(pt.a + Math.PI / 2);
      petalPath(g, len, wid);
      g.fillStyle = pt.inner ? gradInner : grad;
      g.fill();
      // nervio del pétalo
      g.beginPath();
      g.moveTo(0, -len * 0.08);
      g.lineTo(0, -len * 0.85);
      g.lineWidth = wid * 0.12;
      g.strokeStyle = rgb(mix(pal.center, pal.petal, 0.4), 0.55);
      g.stroke();
      // manchas
      g.fillStyle = rgb(mix(pal.center, [0, 0, 0], 0.25), 0.75 * e);
      for (const sp of s.spots) {
        if (sp.petal !== pt.k) continue;
        g.beginPath();
        g.arc(sp.off * L, -sp.r * len, sp.size * L * 2.2, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    // estambres y pistilo
    const st = clamp((o - 0.35) / 0.65);
    if (st > 0) {
      g.lineWidth = L * 0.025;
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + k * (Math.PI * 2 / 7) + 0.3;
        const r = L * 0.48 * easeOut(st);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        g.strokeStyle = rgb([190, 210, 140], 0.85);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(x * 0.5, y * 0.5 - L * 0.04, x, y);
        g.stroke();
        g.fillStyle = rgb(k === 6 ? [140, 190, 90] : STAMEN);
        g.beginPath();
        g.ellipse(x, y, L * 0.045, L * 0.028, a, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  function drawFlower(g, s, t, stemP) {
    if (stemP < 0.98) return;
    const b = easeBack(phase(t, T.budStart + s.budDelay, T.budDur));
    if (s.budOnly) {
      drawBud(g, s, t, b, 1);
      return;
    }
    const o = phase(t, T.openStart + s.openDelay, T.openDur);
    if (o <= 0) {
      drawBud(g, s, t, b, 1);
      return;
    }
    drawLily(g, s, o);
    drawBud(g, s, t, lerp(1, 0.6, o), 1 - clamp(o * 2.2));
  }

  // Movimiento muy ligero de lado a lado: cada tallo pivota desde su base
  const SWAY = 0.011;        // desplazamiento máx. de la punta, relativo a la altura del tallo
  const GRASS_SWAY = 0.035;  // radianes
  function applySway(s, t) {
    const h = BASE_Y - s.tip0[1];
    const w = Math.sin(t * s.swSp + s.swPh) * 0.7 + Math.sin(t * s.swSp * 1.83 + s.swPh * 1.3) * 0.3;
    const dx = w * SWAY * h;
    s.tip[0] = s.tip0[0] + dx;
    s.tip[1] = s.tip0[1] + Math.abs(dx) * 0.12; // al inclinarse, baja un poquito
    s.ctrl[0] = s.ctrl0[0] + dx * 0.45;
    s.swRot = (dx / Math.max(h, 0.1)) * 0.9;
  }

  function drawScene(g, t) {
    for (const s of stems) applySway(s, t);
    for (const b of grass) if (!b.front) drawGrassBlade(g, b, t);
    const stemP = stems.map((s) => drawStem(g, s, t));
    stems.forEach((s, i) => drawStemLeaves(g, s, t, stemP[i]));
    stems.forEach((s, i) => drawFlower(g, s, t, stemP[i]));
    for (const b of grass) if (b.front) drawGrassBlade(g, b, t);
  }

  // ---------- render ASCII ----------
  const canvas = document.getElementById('lienzo');
  const ctx = canvas.getContext('2d');
  const halo = document.getElementById('halo');
  const hctx = halo.getContext('2d');

  const buf = document.createElement('canvas');      // color por celda
  const bctx = buf.getContext('2d');
  const scene = document.createElement('canvas');    // escena (flores) sin estrellas
  const sctx = scene.getContext('2d');
  const mask = document.createElement('canvas');     // letras
  const mctx = mask.getContext('2d');

  // Glifos "llenos" para que el color se lea denso
  const GLYPHS = 'abdegmnopqswxzABCDEGHKMNOPQRSUWXZ0234568#$%&@*+=?{}[]';
  const grng = makeRng(7);
  const glyph = () => GLYPHS[(grng() * GLYPHS.length) | 0];

  let W, H, dpr, cw, ch, cols, rows, unitPx, ox, oy, stars = [];
  let start = performance.now();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const bw = BOUNDS.x1 - BOUNDS.x0;
    const bh = BOUNDS.y1 - BOUNDS.y0;
    unitPx = Math.min((W * 0.94) / bw, (H * 0.92) / bh);
    // ~230 columnas de texto a lo ancho del ramo
    cw = Math.max(2.2, (unitPx * bw) / 230);
    ch = cw * 1.7;
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);
    ox = W / 2;
    oy = (H - bh * unitPx) / 2 - BOUNDS.y0 * unitPx;

    for (const c of [canvas, halo]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    buf.width = scene.width = cols;
    buf.height = scene.height = rows;
    mask.width = canvas.width;
    mask.height = canvas.height;

    buildMask();
    buildStars();
  }

  function cellFont() {
    return `bold ${(ch * dpr * 1.02).toFixed(2)}px "Courier New", ui-monospace, monospace`;
  }

  function buildMask() {
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, mask.width, mask.height);
    mctx.fillStyle = '#fff';
    mctx.font = cellFont();
    mctx.textBaseline = 'top';
    const sx = cw * dpr, sy = ch * dpr;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        mctx.fillText(glyph(), x * sx, y * sy);
      }
    }
  }

  // Cambia unas pocas letras por cuadro: el texto "respira" como en una terminal
  function shimmerMask(n) {
    const sx = cw * dpr, sy = ch * dpr;
    mctx.font = cellFont();
    for (let i = 0; i < n; i++) {
      const x = (grng() * cols) | 0;
      const y = (grng() * rows) | 0;
      mctx.clearRect(x * sx, y * sy, sx, sy);
      mctx.fillText(glyph(), x * sx, y * sy);
    }
  }

  function buildStars() {
    const r = makeRng(99);
    const n = Math.round((cols * rows) / 260);
    stars = [];
    for (let i = 0; i < n; i++) {
      stars.push({
        x: (r() * cols) | 0,
        y: (r() * rows) | 0,
        ph: r() * Math.PI * 2,
        sp: 1.2 + r() * 3,
        warm: r(),
        delay: r() * 1.2,
      });
    }
  }

  function setSceneTransform(g) {
    g.setTransform(unitPx / cw, 0, 0, unitPx / ch, ox / cw, oy / ch);
  }

  function renderScene(t) {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, cols, rows);
    setSceneTransform(sctx);
    drawScene(sctx, t);
  }

  function drawStars(t) {
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const s of stars) {
      const f = easeOut(phase(t, T.starsStart + s.delay, 1));
      if (f <= 0) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      const a = f * (0.25 + 0.75 * tw * tw);
      bctx.fillStyle = rgb(mix([255, 246, 220], [255, 214, 120], s.warm), a);
      bctx.fillRect(s.x, s.y, 1, 1);
    }
  }

  function frame(now) {
    let t = (now - start) / 1000;
    if (reduceMotion) t = T.end + 10;

    // se redibuja cada cuadro: crecimiento al inicio y luego el balanceo continuo
    renderScene(t);

    // búfer de color: estrellas detrás, ramo delante
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, cols, rows);
    drawStars(t);
    bctx.drawImage(scene, 0, 0);

    const dw = cols * cw * dpr, dh = rows * ch * dpr;

    // resplandor
    hctx.setTransform(1, 0, 0, 1, 0, 0);
    hctx.clearRect(0, 0, halo.width, halo.height);
    hctx.imageSmoothingEnabled = true;
    hctx.drawImage(buf, 0, 0, dw, dh);

    // color por celda recortado por las letras
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, dw, dh);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    if (!reduceMotion) shimmerMask(Math.ceil(cols * rows * 0.004));

    requestAnimationFrame(frame);
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });

  resize();
  requestAnimationFrame(frame);
})();
