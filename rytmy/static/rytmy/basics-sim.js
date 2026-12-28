/* Symulator patologii (zakładka EKG): model serca sterowany zdarzeniami z tego samego generatora, który rysuje zapis w Atlasie.
   1) fala pobudzenia: czas dotarcia do każdej komórki siatki mięśnia liczony od źródła (Dijkstra), a w migotaniu ruchome wiry,
   2) mechanika: objętość komór, skurcz przedsionków, zastawki, wyrzut i ciśnienie w tętnicy (model Windkessel),
   3) rysunek: ściany kurczą się z opóźnieniem wynikającym z mapy pobudzenia i z siłą zależną od niedokrwienia.
   Wszystko jest funkcją czasu, więc działa zwalnianie, zatrzymanie i przewijanie. */
(() => {
const { S, HINGE, CHORD, ROUTE, SEPT, AVY, field, nearSept, crom, drops, art, labelSVG, LAB } = HEART.geo;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ramp = (t, a, b) => clamp((t - a) / (b - a)), ease = u => u * u * (3 - 2 * u), lerp = (a, b, u) => a + (b - a) * u;
const TAU = 2 * Math.PI, frac = x => x - Math.floor(x), hump = (t, a, p, b) => t <= a || t >= b ? 0 : ease(t < p ? (t - a) / (p - a) : (b - t) / (b - p));
const tx = s => window.I18N ? I18N.tx(s) : s, f1 = n => n.toFixed(1);

/* ---------- siatka mięśnia: oczko 4 jednostki rysunku ---------- */
const CELL = 4, GX = 36, GY = 112, NX = 98, NY = 93, NC = NX * NY;
const px = i => GX + (i % NX + .5) * CELL, py = i => GY + (Math.floor(i / NX) + .5) * CELL;
const cellOf = (x, y) => Math.max(0, Math.min(NY - 1, Math.floor((y - GY) / CELL))) * NX + Math.max(0, Math.min(NX - 1, Math.floor((x - GX) / CELL)));
const svgPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
const sample = (d, n) => { svgPath.setAttribute("d", S[d] ? S[d][0] : d); const L = svgPath.getTotalLength(); return Array.from({ length: n }, (_, i) => { const p = svgPath.getPointAtLength(L * i / (n - 1)); return [p.x, p.y]; }); };
const distTo = (pts, x, y) => { let b = 1e9; if (pts.length === 1) return Math.hypot(x - pts[0][0], y - pts[0][1]); for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), d = Math.hypot(x - ax - u * dx, y - ay - u * dy); if (d < b) b = d; } return b; };
let V = null, A = null;   // { mask, near, list }
const NB = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]].map(([x, y]) => [x, y, Math.hypot(x, y) * CELL]);
/* czas dotarcia fali: mask = gdzie wolno iść (null: wszędzie), src = [[komórka, czas]], cost = ms na jednostkę; own = źródło najbliższe */
const march = (mask, src, cost, own) => {
  const T = new Float32Array(NC).fill(1e9), hT = [], hI = [];
  const push = (t, i) => { let k = hT.length; hT.push(t); hI.push(i); while (k) { const p = (k - 1) >> 1; if (hT[p] <= t) break; hT[k] = hT[p]; hI[k] = hI[p]; k = p; } hT[k] = t; hI[k] = i; };
  const pop = () => { const i = hI[0], t = hT.pop(), j = hI.pop(), n = hT.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && hT[c + 1] < hT[c]) c++; if (hT[c] >= t) break; hT[k] = hT[c]; hI[k] = hI[c]; k = c; } hT[k] = t; hI[k] = j; } return i; };
  for (const [i, t] of src) if (t < T[i]) { T[i] = t; if (own) own[i] = i; push(t, i); }
  const done = new Uint8Array(NC);
  while (hT.length) {
    const i = pop(); if (done[i]) continue; done[i] = 1; const x = i % NX, y = (i / NX) | 0, t = T[i];
    for (const [dx, dy, L] of NB) {
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue; const j = Y * NX + X; if (done[j] || (mask && !mask[j])) continue;
      if (mask && (dx > 1 || dx < -1 || dy > 1 || dy < -1) && !mask[(y + (dy / 2 | 0)) * NX + x + (dx / 2 | 0)]) continue;
      const n = t + L * cost; if (n < T[j]) { T[j] = n; if (own) own[j] = own[i]; push(n, j); }
    }
  }
  return T;
};
const init = () => {
  if (V) return;
  const raster = fn => { const c = document.createElement("canvas"); c.width = NX; c.height = NY; const g = c.getContext("2d", { willReadFrequently: true }); g.setTransform(1 / CELL, 0, 0, 1 / CELL, -GX / CELL, -GY / CELL); fn((n, cut) => { g.globalCompositeOperation = cut ? "destination-out" : "source-over"; g.fill(new Path2D(S[n][0])); }); const d = g.getImageData(0, 0, NX, NY).data, m = new Uint8Array(NC); for (let i = 0; i < NC; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0; return m; };
  const dom = mask => { const src = []; for (let i = 0; i < NC; i++) if (mask[i]) src.push([i, 0]); const near = new Int32Array(NC), D = march(null, src, 1, near), list = []; for (let i = 0; i < NC; i++) if (D[i] < 34) list.push(i); return { mask, near, list: Int32Array.from(list) }; };
  V = dom(raster(f => { f("mus"); f("rv", 1); f("lv", 1); }));
  A = dom(raster(f => { f("ra"); f("la"); f("raIn", 1); f("laIn", 1); f("mus", 1); }));
};
const snap = (D, x, y) => D.near[cellOf(x, y)];

/* ---------- mapy pobudzenia ---------- */
const PURK = {   // [ścieżka, od, do (część długości), czas początku i końca w ms od początku QRS]
  R: [["rbb", .8, 1, 4, 8], ["rbb2", 0, 1, 0, 16], ["purR", 0, 1, 6, 40]],
  L: [["lbb", .6, 1, 0, 6], ["lbb2", 0, 1, 0, 6], ["purL", 0, 1, 5, 38], ["purL2", 0, 1, 12, 30]],
};
const purk = (sides, lag = 0) => { const o = []; for (const s of sides) for (const [n, a, b, t0, t1] of PURK[s]) sample(n, 12).forEach(([x, y], i) => { const u = i / 11; if (u >= a && u <= b) o.push([snap(V, x, y), lag + lerp(t0, t1, (u - a) / (b - a || 1))]); }); return o; };
/* ogniska pobudzenia w komorach (położenie wynika z osi szerokiego zespołu w generatorze) */
const FOCUS = { focR: [131, 345], focL: [396, 288], focA: [286, 441], wpw: [107, 309] };
const MAPS = {};
const mapV = (key, dur) => MAPS[key + dur] || (MAPS[key + dur] = (() => {
  const foc = FOCUS[key], src = key === "lbbb" ? purk("R") : key === "rbbb" ? purk("L") : key === "wpw" ? [[snap(V, ...foc), 0], ...purk("RL", 52)] : foc ? [[snap(V, ...foc), 0]] : purk("RL");
  const T = march(V.mask, src, .9), t = new Float32Array(NC), w = new Float32Array(NC); let mx = 0, a = 1e9, b = 0;
  for (let i = 0; i < NC; i++) if (V.mask[i] && T[i] < 1e8) { if (T[i] > mx) mx = T[i]; const d = Math.hypot(px(i) - 356, py(i) - 492); if (d < a) a = d; if (d > b) b = d; }
  for (let i = 0; i < NC; i++) { const j = V.near[i]; t[i] = Math.min(1, T[j] / mx) * dur; w[i] = key === "norm" || key === "wpw" ? (Math.hypot(px(j) - 356, py(j) - 492) - a) / (b - a) : t[i] / dur; }
  return { t, w, dur };
})());
const mapA = key => MAPS["a" + key] || (MAPS["a" + key] = (() => {
  const at = (x, y, t) => [snap(A, x, y), t], src = { sinus: [at(127, 146, 0), at(280, 162, 34)], av: [at(210, 252, 0), at(284, 238, 10)], kent: [at(376, 222, 0), at(218, 190, 58)] }[key] || [at(280, 162, 0)];
  const T = march(A.mask, src, .52), t = new Float32Array(NC); let mx = 0; for (let i = 0; i < NC; i++) if (A.mask[i] && T[i] < 1e8 && T[i] > mx) mx = T[i];
  for (let i = 0; i < NC; i++) t[i] = Math.min(1, T[A.near[i]] / mx) * 100;
  if (key === "fl") for (let i = 0; i < NC; i++) { const j = A.near[i], x = px(j), y = py(j);   // trzepotanie: faza okrążenia wokół prawego przedsionka (w górę przegrodą, w dół ścianą boczną)
    t[i] = x < 244 ? (() => { const g = frac(Math.atan2(y - 214, x - 134) / -TAU + .11); return g < .3 ? g / .3 * .26 : g < .52 ? .26 + (g - .3) / .22 * .16 : g < .8 ? .42 + (g - .52) / .28 * .28 : .7 + (g - .8) / .2 * .3; })() : .24 + t[i] / 100 * .5; }
  return { t };
})());

/* ---------- strefy choroby na mięśniu ---------- */
const ZONE = {   // punkty osi strefy, promień pełny, zanik
  inf: [[[112, 366], [140, 404], [184, 430], [232, 454], [290, 478], [336, 474]], 24, 14], ant: [[[236, 332], [252, 378], [274, 416], [298, 446], [322, 464], [350, 454]], 21, 13],
  rvfw: [[[106, 318], [120, 364], [150, 398]], 26, 16],
  lat: [[[398, 258], [414, 310], [412, 360], [396, 404], [368, 442]], 26, 13], rvot: [[[192, 236], [206, 206], [222, 190], [244, 204], [240, 240]], 18, 9], scar: [[[397, 334], [396, 362]], 9, 7],
};
const zoneW = (name, x, y) => {
  if (name === "all") return 1;
  if (name === "sub") { if (!ZONE.sub) ZONE.sub = [sample("lv", 70).filter(p => p[1] > 256), 10, 7]; }
  if (name === "peri") { if (!ZONE.peri) ZONE.peri = [sample("mus", 90).filter(p => p[1] > 262 || p[0] > 368), 7, 5]; }
  const [pts, r, e] = ZONE[name]; return 1 - ease(ramp(distTo(pts, x, y), r, r + e));
};
const TINT = { mi: [62, 34, 84, .74], isch: [92, 74, 150, .62], rvot: [116, 70, 190, .6], scar: [196, 190, 180, .95], cold: [120, 170, 226, .5], hypox: [88, 78, 156, .55], peri: [206, 30, 30, .62], pale: [214, 190, 176, .5] };

/* ---------- pobudzenia komór: początek przed szczytem R (ms), czas trwania, mapa, czy układem przewodzącym ---------- */
const KIND = {
  norm: [45, 95, "norm", 1], inf: [36, 70, "norm", 1], hyperk: [55, 128, "norm", 1], hypoth: [48, 118, "norm", 1], rbbb: [45, 150, "rbbb", 1], lbbb: [78, 195, "lbbb", 1], wpw: [96, 142, "wpw", 1],
  focR: [78, 200, "focR", 0], focL: [78, 200, "focL", 0], focA: [78, 200, "focA", 0], tdp: [0, 150, "norm", 0],
};
const DT = .004;
const bs = (a, t, k) => { let lo = -1, hi = a.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m][k] <= t) lo = m; else hi = m; } return lo; };

/* cfg: ustawienia patologii (basics-patho.js), o: opcje wariantu */
const make = (cfg, variant) => {
  init();
  const c = { ...cfg, ...variant }, sig = EKG.build(c.gen || c.slug, { seed: c.seed || 11, ...c.o }), TOT = EKG.TOTAL, wide = { lbbb: "focR", rbbb: "focL", sup: "focA", ...c.wide }, base = c.kind || "norm";
  /* --- pobudzenia komór --- */
  let vs = [];
  if (sig.tw) for (let k = 0; k / sig.tw.f < TOT; k++) vs.push({ r: k / sig.tw.f + .05, on: k / sig.tw.f, kind: "tdp" });
  else vs = sig.beats.slice().sort((a, b) => a - b).map(r => ({ r, kind: sig.foci.has(r) ? wide[sig.foci.get(r)] : base }));
  vs.forEach((v, i) => { const [on, dur, , av] = KIND[v.kind]; if (v.on == null) v.on = v.r - on / 1000; v.dur = dur; v.av = av; v.prev = i ? v.r - vs[i - 1].r : 0; });
  vs.forEach((v, i) => { v.next = i + 1 < vs.length ? vs[i + 1].r - v.r : v.prev; if (!v.prev) v.prev = v.next; });
  const RR = vs.length > 3 ? vs.map(v => v.next).sort((a, b) => a - b)[vs.length >> 1] : 0;
  /* --- pobudzenia przedsionków --- */
  const mode = c.at || "sinus"; let as = [];
  if (mode === "fl") for (let k = -1; k * sig.fl.fp < TOT; k++) as.push({ on: k * sig.fl.fp - .02, kind: "fl", n: k });
  else if (mode === "av" || mode === "kent") as = sig.ps.length ? sig.ps.map(p => ({ on: p.t - .05, kind: "av", ecg: 1 })) : vs.map(v => ({ on: v.on + (mode === "kent" ? .1 : .012), kind: mode }));
  else if (mode === "free") for (let t = -.3; t < TOT; t += 60 / (c.free || 88)) as.push({ on: t, kind: "sinus", hid: 1, cut: 1 });
  else if (mode === "sinus") as = sig.ps.map(p => ({ on: p.t - .05, kind: "sinus", ecg: 1 }));
  as.sort((a, b) => a.on - b.on);
  const PP = as.length > 3 ? (as[as.length - 2].on - as[1].on) / (as.length - 3) : 0, sA = PP ? Math.min(1, PP / .62) : 1;
  /* które pobudzenie przedsionków doszło do komór */
  if (mode === "sinus" && !c.diss) { let j = 0; for (const a of as) { while (j < vs.length && (vs[j].r - a.on < .1 || !vs[j].av)) j++; const v = vs[j]; if (v && v.r - a.on < .52 && v.from == null) { a.to = j; v.from = a; } else a.cut = 1; } }
  else if (c.diss) as.forEach(a => { a.cut = 1; });
  else if (mode === "fl") as.forEach(a => { if (((a.n % sig.fl.ratio) + sig.fl.ratio) % sig.fl.ratio === 0) { const j = bs(vs, a.on + .19, "r"); if (j >= 0 && vs[j].r > a.on) { a.to = j; vs[j].from = a; } } else a.cut = 1; });
  /* --- repolaryzacja (okno załamka T w zapisie) --- */
  for (const v of vs) { const rr = Math.min(v.next, mode === "sinus" && !c.diss && PP ? PP * 1.02 : 9), q = Math.sqrt(Math.min(rr, 1.6)) * (c.qt || 1);
    if (v.kind === "tdp") v.rep = [v.on + .1, v.on + .2]; else if (v.kind === "hyperk") v.rep = [v.r + .19, v.r + .31];
    else if (v.kind[0] === "f" || v.kind === "lbbb") { const p = v.r + .1 + .2 * Math.sqrt(Math.min(rr, 1.8)); v.rep = [p - .11, p + .08]; }
    else v.rep = [v.r + .16 * q + (v.kind === "rbbb" ? .03 : 0), v.r + .335 * q + (v.kind === "rbbb" ? .03 : 0)]; }
  /* --- mechanika --- */
  const K = c.k == null ? 1 : c.k, N = Math.ceil(TOT / DT) + 1, X = new Float32Array(N), At = new Float32Array(N), Av = new Float32Array(N), Sl = new Float32Array(N), O = new Float32Array(N), Pr = new Float32Array(N);
  for (const a of as) { const i0 = Math.max(0, Math.floor((a.on + .055 * sA) / DT)), i1 = Math.min(N - 1, Math.ceil((a.on + .25 * sA) / DT)), amp = c.aAmp == null ? 1 : c.aAmp; for (let i = i0; i <= i1; i++) At[i] = Math.max(At[i], amp * hump(i * DT - a.on, .055 * sA, .145 * sA, .25 * sA)); }
  for (const v of vs) { const s = clamp(Math.pow(v.prev / .833, .4), .5, 1.12), L = .29 * clamp(Math.pow(v.prev / .833, .5), .4, 1.18), late = v.av ? (v.kind === "lbbb" ? .02 : 0) : .03, tot = .095 * s + late + L + .08 * s, fit = Math.min(1, .73 * v.prev / tot, .84 * v.next / tot);
    v.em = v.on + (.045 * s + late) * fit; v.es = v.on + (.095 * s + late) * fit; v.ee = v.es + L * fit; v.re = v.ee + .08 * s * fit; v.k = K * (v.av || c.ectK === 1 ? 1 : c.ectK || .8) * (v.prev > 1.25 * RR && RR ? 1.06 : 1); }
  let x = .2, j = 0, cl = .26, cur = null, o = 0, P = 90, av = .5, sl = 0;
  const R = (c.R || 1.02) * (c.child ? .74 : 1), C = c.child ? .72 : 1.12, step = i => {
    const t = i * DT; let q = 0, ta = 0, ts = 0;
    while (j < vs.length && t >= vs[j].em) { cur = vs[j++]; cur.x0 = x; cur.sv = Math.max(0, cur.k * (1 - x)); cur.o0 = o; cl = 1 - Math.pow(.03, DT / Math.max(.012, cur.es - cur.em)); }
    if (cur && t < cur.re) { if (t >= cur.es && t <= cur.ee + DT) { const u = clamp((t - cur.es) / (cur.ee - cur.es)), nx = cur.x0 + cur.sv * (1 - Math.pow(1 - u, 1.8)); q = Math.max(0, nx - x); x = nx; if (t < cur.ee - .024) ts = clamp(cur.sv / .22); } }
    else { let d = x > .24 ? (x - .22) / (.055 * (c.fill || 1)) * DT : x > -.14 ? .2 * DT : 0; if (i) d += .21 * Math.max(0, At[i] - At[i - 1]); d = Math.min(d, x + .22); x -= d; ta = cur || vs.length ? .5 + .5 * clamp(d / DT / 2.6) : .3; }
    av += (ta - av) * (ta > av ? .2 : cur && t < cur.es ? cl : .26);   // zastawki wlotowe domykają się przed otwarciem wylotowych, także w szybkim rytmie
    sl += (ts - sl) * (ts > sl ? .2 : .26); o += q; P += (q / DT * 70 - (P - 8) / R) / C * DT;
    X[i] = x; Av[i] = av; Sl[i] = sl; O[i] = o; Pr[i] = P;
  };
  for (let i = 0; i < N; i++) step(i);
  const at = (T, t) => { const u = clamp(t / DT, 0, N - 1.001), i = u | 0; return T[i] + (T[i + 1] - T[i]) * (u - i); };
  /* --- zakres odtwarzania: pętla od pobudzenia do pobudzenia --- */
  const per = c.per || 1; let t0 = 6, t1 = 56;
  if (vs.length > 12) { const a = vs.findIndex(v => v.on > 6), n = vs.length - 1 - a - 3; let k = n - n % per; const first = vs[a]; if (c.loop) { const same = vs.slice(a + 4, a + n).map((v, i) => [i + 4, v]).filter(([, v]) => v.kind === first.kind && Math.abs(v.prev - first.prev) < .02 && !!v.from === !!first.from); if (same.length) k = same[same.length - 1][0]; }
    /* niezależne przedsionki: koniec pętli tam, gdzie załamek P leży najbardziej podobnie */
    if (c.diss || mode === "free") { const ph = v => v.on - as[bs(as, v.on, "on")].on, h = ph(first); let best = 9; for (let i = n; i > n * .5; i--) { const e = Math.abs(ph(vs[a + i]) - h); if (e < best - .004) { best = e; k = i; } } }
    else if (!c.loop && per === 1) { const cost = v => [-.3, -.15, 0].reduce((e, d) => { const p = Math.round((first.on + d) / DT), q = Math.round((v.on + d) / DT); return e + Math.abs(X[p] - X[q]) + .5 * Math.abs(Av[p] - Av[q]) + .5 * Math.abs(Sl[p] - Sl[q]) + .3 * Math.abs(At[p] - At[q]); }, 0); let best = 9; for (let i = n; i > n * .6; i--) { const e = cost(vs[a + i]); if (e < best - .01) { best = e; k = i; } } }
    t0 = first.on - .3; t1 = vs[a + k].on - .3; }
  /* --- liczby do tabliczki --- */
  const inR = vs.filter(v => v.on >= t0 && v.on < t1), dia = [], sys = []; let pulse = 0;
  for (const v of inR) { const i0 = Math.round(v.es / DT), i1 = Math.min(N - 1, Math.round((v.ee + .02) / DT)); let mn = 1e9, mx = 0; for (let i = i0; i <= i1; i++) { if (Pr[i] < mn) mn = Pr[i]; if (Pr[i] > mx) mx = Pr[i]; } v.pp = mx - mn; v.lim = [mn, mx]; }
  const ref = inR.map(v => v.pp).sort((a, b) => a - b)[Math.floor(inR.length * .75)] || 0; for (const v of inR) if (v.pp > 5.5 && v.pp > ref * .5) { pulse++; dia.push(v.lim[0]); sys.push(v.lim[1]); v.pulse = 1; }
  const avg = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0, span = t1 - t0;
  /* --- krople krwi: każda ma chwile wejścia, przejścia zastawek i wyjścia wynikające z przepływu --- */
  const parts = { r: [], l: [] }, In = i => O[i] - X[i] + 1, gMax = In(N - 1) + 1.4;
  for (const side of ["r", "l"]) { const D = drops[side].slice().sort((a, b) => a.lag - b.lag); let iw = 0, iw2 = 0, ii = 0, jb = 0;
    for (let n = -2; n < gMax; n++) for (const p of D) { const g = n + p.lag, W = i => (O[i] + In(i)) / 2;
      while (iw < N && W(iw) < g - 1.4) iw++; while (iw2 < N && W(iw2) < g - .55) iw2++; while (ii < N && In(ii) < g) ii++;
      let tc = ii >= N ? 1e9 : ii * DT; if (tc < 1e8) { const k = bs(vs, tc, "em") + 1; if (vs[k] && vs[k].em - tc < .12) tc = vs[k].em - .12; }
      while (jb < vs.length && (vs[jb].o0 + vs[jb].sv < g + .1 || vs[jb].es < tc + .08)) jb++;
      const v = vs[jb], w = vs[jb + 1]; parts[side].push({ p, g, t0: iw * DT, tc, es: v ? v.es : 1e9, ee: v ? v.ee : 1e9, e2: w ? w.es : 1e9, end: w ? w.ee : 1e9 }); } }
  /* --- strefy --- */
  const zones = (c.zones || []).map(z => ({ k: 1, ...z }));
  const fast = Math.max(RR ? 1 / RR : 0, sig.tw ? sig.tw.f : 0, mode === "fl" ? 1 / sig.fl.fp : 0, mode === "af" ? 6 : 0, c.vf ? 5 : 0);
  return { c, sig, vs, as, mode, RR, PP, sA, X, At, Av, Sl, O, Pr, at, t0, t1, parts, zones, fast, tw: sig.tw, fl: sig.fl, spikes: sig.spikes,
    vAt: t => bs(vs, t, "on"), aAt: t => bs(as, t, "on"),
    stat: { v: inR.length && !c.vf ? Math.round(inR.length / span * 60) : 0, a: PP ? Math.round(60 / PP) : 0, pulse: Math.round(pulse / span * 60), sys: Math.round(avg(sys)), dia: Math.round(avg(dia)), co: (at(O, t1) - at(O, t0)) / span * 60 } };
};
/* przebieg w odprowadzeniu bez losowych zakłóceń (te same osie i wzmocnienie co w generatorze) */
const trace = (M, name) => {
  M.tr = M.tr || {}; if (M.tr[name]) return M.tr[name];
  const [ax, ay, az, g] = EKG.LEADS[name], [x, y, z] = M.sig.c, n = x.length, o = new Float32Array(n), nz = M.c.noise || 0; let q = 5, b = 0;
  for (let i = 0; i < n; i++) { o[i] = g * (x[i] * ax + y[i] * ay + z[i] * az); if (nz) { q = (q * 16807) % 2147483647; b = .72 * b + (q / 2147483647 - .5); o[i] += nz * b + nz * .8 * Math.sin(i / 310); } }
  const sp = ax * .3 - ay * .5 + az * .6, amp = (Math.abs(sp) < .35 ? .35 * Math.sign(sp || 1) : sp) * 2.2;
  for (const t of M.spikes) { const i = Math.round(t * EKG.FS); if (i >= 0 && i < n - 3) { o[i] += amp; o[i + 1] += amp * .9; } }
  return (M.tr[name] = o);
};

/* ---------- rysunek ---------- */
const parse = (d, role) => { const seg = [], pts = []; d.replace(/([MLCQZ])|(-?[\d.]+)[ ,](-?[\d.]+)/g, (m, cmd, x, y) => { if (cmd) seg.push(cmd); else { seg.push(pts.length); pts.push([+x, +y, role]); } return ""; }); return { seg, pts }; };
/* nakładki: dodatkowa anatomia i oznaczenia choroby */
const LOOP = {
  avnrt: "M199 230 C219 234 219 266 200 270 C179 266 179 234 199 230", scar: "M396 314 C414 318 418 340 414 356 C410 376 402 384 394 382 C380 378 377 358 379 342 C381 326 386 314 396 314",
  avrt: "M199 249 C212 256 226 262 236 278 C246 284 258 336 308 412 C336 440 376 404 394 350 C404 306 398 262 380 232 C390 196 378 150 344 143 C312 134 282 146 272 172 C262 200 264 226 246 240 C230 250 212 248 199 249",
};
const RCA = "M250 236 C226 250 190 262 160 280 C136 294 108 296 104 312 C104 350 128 392 184 427", LAD = "M284 240 C262 254 256 268 262 300 C270 340 284 380 302 412 C312 432 320 444 330 454", LCX = "M284 240 C312 238 344 232 366 228 C396 234 412 262 414 310 C414 350 404 392 378 428";
const cor = (d, at, open) => [{ d, cls: "ps-cor", part: [0, at] }, { d, cls: open ? "ps-cor thin" : "ps-cor cut", part: [at, 1] }, { clot: d, at, r: open ? 5 : 7.5 }];
const OVER = {
  lead: () => [{ d: "M112 -6 C116 60 116 130 124 190 C132 236 146 262 166 286 C190 330 226 390 284 438", cls: "ps-lead" }, { spark: [284, 438] }],
  rca: () => cor(RCA, .52), lad: () => cor(LAD, .3), lcx: () => cor(LCX, .4), ladn: () => cor(LAD, .32, 1), lcxn: () => cor(LCX, .42, 1),
  kentR: () => [{ d: "M103 282 C95 292 96 310 108 324", cls: "ps-kent", role: "base" }], kentL: () => [{ d: "M382 206 C390 218 390 236 382 248", cls: "ps-kent", role: "base" }],
  avnrt: () => [{ d: LOOP.avnrt, cls: "ps-loop" }, { dot: LOOP.avnrt }], avrt: () => [{ d: LOOP.avrt, cls: "ps-loop" }, { dot: LOOP.avrt }], scar: () => [{ d: LOOP.scar, cls: "ps-loop" }, { dot: LOOP.scar }],
  flutter: () => [{ d: "M196 238 C202 200 178 160 128 158 C84 164 74 206 84 256", cls: "ps-dir", arrow: 1 }],
  clotPA: () => [{ d: "M306 128 C322 116 338 124 352 116 C364 110 372 118 366 126 C352 134 338 130 326 138 C314 142 302 138 306 128 Z", cls: "ps-clot" }, { d: "M388 104 C398 100 408 104 406 112 C402 122 390 120 386 114 Z", cls: "ps-clot" }],
  peri: () => [{ peri: 1 }],
};

const mount = el => {
  init();
  const id = "s" + Math.random().toString(36).slice(2, 7), G = art(id, false), box = 'viewBox="-42 -8 524 498"';
  el.classList.add("ps-stage");
  el.innerHTML = `<svg ${box} aria-hidden="true">${G.defs}<g data-under></g>${G.low}</svg><canvas></canvas><svg ${box} role="img">${G.top.replace('<g class="hb-vec"', '<g data-over></g><g class="hb-vec"')}</svg>`;
  const [low, top] = el.querySelectorAll("svg"), cv = el.querySelector("canvas"), ctx = cv.getContext("2d"), q = s => top.querySelector(s), qa = s => [...el.querySelectorAll(s)];
  const under = low.querySelector("[data-under]"), over = q("[data-over]"), lab = q("[data-lab]"), vecG = q("[data-vec]"), chEl = q("[data-ch]"), dR = q('[data-d="r"]'), dL = q('[data-d="l"]'), avG = q("[data-av]");
  const nodes = {}; qa("[data-p]").forEach(n => { (nodes[n.dataset.p] = nodes[n.dataset.p] || []).push(n); });
  const imp = Object.fromEntries(qa("[data-i]").map(n => [n.dataset.i, n])), con = Object.fromEntries(qa("[data-i]").map(n => [n.dataset.i, n.previousElementSibling])), glow = { sa: q('[data-glow="sa"]'), av: q('[data-glow="av"]') };
  const tex = () => { const c = document.createElement("canvas"); c.width = NX; c.height = NY; const g = c.getContext("2d"); return { c, g, im: g.createImageData(NX, NY) }; }, tA = tex(), tV = tex(), tZ = tex();
  const parsed = Object.fromEntries(Object.entries(S).map(([k, [d, r]]) => [k, parse(d, r)]));
  let M = null, path = {}, hv = [], ch = [], ov = [], damp = null, mode = "co", showVec = false, dim = 1, kinds = [], avP = null;

  /* punkt rysunku z ruchem: przesunięcie stałe (przebudowa), przedsionki, płaszczyzna zastawek, ściana (z opóźnieniem i osłabieniem) */
  const point = (x, y, role) => {
    const f = field(x, y, role), d = y - AVY(x), g = ease(clamp(d >= 0 ? 1 - d / 185 : 1 + d / 120)), cell = V.near[cellOf(x, y)], s = [0, 0], [sx, sy, sd] = nearSept(x, y), c = M.c;
    if (c.shape === "pe" && d > -10) { const w = clamp((d + 10) / 60), side = x < sx ? 1 : 0; if (role === "rv" && sd > 22) { const k = 15 * w * clamp(sd / 60) / sd; s[0] += (x - sx) * k; s[1] += (y - sy) * k; } if (role === "epi" && side) { const k = 12 * w * clamp(sd / 60) / (sd || 1); s[0] += (x - sx) * k; s[1] += (y - sy) * k; } if ((role === "lv" || role === "rv") && sd < 30) { const k = Math.sin(Math.PI * clamp((sy - 244) / 200)); s[0] += 17 * k; s[1] -= 7 * k; } }
    if (c.shape === "inf" && role === "rv" && sd > 22 && d > 0) { const k = 9 * clamp(d / 60) / sd; s[0] += (sx - x) * k; s[1] += (sy - y) * k; }
    let kz = 1; for (const z of M.zones) if (z.k !== 1) kz = Math.min(kz, lerp(1, z.k, zoneW(z.n, x, y)));
    const flash = c.flash && sd < 26 && d > 20 && (role === "lv" || role === "rv") ? 1 : 0;
    return { x: x + s[0], y: y + s[1], ax: f[0], ay: f[1], bx: 2.2 * g, by: 15 * g, lx: (f[2] - 2.2 * g) * kz, ly: (f[3] - 15 * g) * kz, d: kinds.map(k => k.map ? (k.map.t[cell] - 45) * .00085 : 0), ph: .047 * x + .061 * y, fl: flash };
  };
  let st = {};
  const put = p => {
    const v = st.vf ? .02 + .14 * Math.sin(30.8 * st.t + p.ph) + .07 * Math.sin(41 * st.t - 1.7 * p.ph) : st.dys ? M.at(M.X, st.t - p.d[st.kd]) : st.x, a = st.af ? .1 + .13 * Math.sin(39 * st.t + p.ph * 1.4) + .08 * Math.sin(26 * st.t - p.ph) : st.a;
    return [p.x + p.ax * a + p.bx * st.x + p.lx * v + p.fl * 9 * st.flash, p.y + p.ay * a + p.by * st.x + p.ly * v - p.fl * 4 * st.flash];
  };
  const build = o => { let s = ""; for (const q of o.seg) { if (typeof q === "string") s += q; else { const p = put(o.pts[q]); s += f1(p[0]) + " " + f1(p[1]) + " "; } } return s; };
  const poly = pts => "M" + pts.map(p => { const q = put(p); return f1(q[0]) + " " + f1(q[1]); }).join("L");
  const along = (pts, u) => { const k = clamp(u) * (pts.length - 1), i = Math.min(pts.length - 2, k | 0), a = put(pts[i]), b = put(pts[i + 1]); return [lerp(a[0], b[0], k - i), lerp(a[1], b[1], k - i)]; };

  const load = m => {
    M = m; const c = M.c; kinds = [...new Set(M.vs.map(v => v.kind))].map(k => ({ k, map: k === "tdp" ? null : mapV(KIND[k][2], KIND[k][1]), dys: k !== "tdp" && KIND[k][2] !== "norm" })); M.vs.forEach(v => { v.kd = kinds.findIndex(k => k.k === v.kind); });
    path = Object.fromEntries(Object.entries(parsed).map(([k, o]) => [k, { seg: o.seg, pts: o.pts.map(p => point(...p)) }]));
    hv = Object.entries(HINGE).map(([k, ls]) => ({ k, el: [...top.querySelectorAll(`[data-v="${k}"] path`)], ls: ls.map(([h, a, o]) => [h, a.slice(0, 2), a.slice(2), o.slice(0, 2), o.slice(2)].map(p => point(p[0], p[1], "base"))) }));
    ch = Object.entries(CHORD).flatMap(([k, ps]) => ps.map(([x, y, r], i) => ({ k, i, p: point(x, y, r) }))); avP = point(199, 249, "base");
    /* zabarwienie stref i osłabienie fali w martwicy */
    damp = new Float32Array(NC).fill(1); const im = tZ.im.data; im.fill(0);
    for (const i of V.list) { const j = V.near[i], x = px(j), y = py(j); for (const z of M.zones) { const w = zoneW(z.n, x, y); if (z.dead) damp[i] = Math.min(damp[i], lerp(1, z.dead, w)); if (z.tint && w > .01) { const [r, g, b, al] = TINT[z.tint], k = i * 4, a0 = im[k + 3] / 255, a1 = al * w, a = a0 + a1 - a0 * a1; [r, g, b].forEach((q, n) => { im[k + n] = (im[k + n] * a0 * (1 - a1) + q * a1) / a; }); im[k + 3] = a * 255; } } }
    tZ.g.putImageData(tZ.im, 0, 0);
    /* elementy układu przewodzącego, które nie przewodzą */
    const off = c.cut === "L" ? ["lbb", "lbb2", "purL", "purL2"] : c.cut === "R" ? ["rbb", "rbb2", "purR"] : [];
    for (const [k, n] of Object.entries(con)) n.classList.toggle("off", off.includes(k));
    /* nakładki */
    under.innerHTML = ""; over.innerHTML = ""; ov = [];
    const items = (c.ov || []).flatMap(k => OVER[k]()); for (const b of c.block || []) items.push({ no: b });
    const focs = [...new Set(M.vs.filter(v => FOCUS[v.kind]).map(v => v.kind))]; focs.forEach(k => { if (k === "wpw") items.push({ star: k, glow: 1 }); else if (k !== "focA" || !(c.ov || []).includes("lead")) items.push({ star: k }); });
    const add = (h, html) => { h.insertAdjacentHTML("beforeend", html); return h.lastElementChild; };
    for (const o of items) {
      if (o.peri) { under.innerHTML = ["mus", "ra", "la"].map(n => `<path class="ps-peri" data-u="${n}"/>`).join(""); [...under.children].forEach(n => ov.push(() => n.setAttribute("d", st.s[n.dataset.u]))); continue; }
      if (o.d) { const all = sample(o.d, 49), [a, b] = o.part || [0, 1], pts = all.slice(Math.round(a * 48), Math.round(b * 48) + 1).map(p => point(p[0], p[1], o.role || "epi")), n = add(over, `<g class="${o.cls}"><path class="o"/><path class="i"/></g>`), z = /Z\s*$/.test(o.d) ? "Z" : ""; ov.push(() => { let d = poly(pts) + z; if (o.arrow) { const e = put(pts[pts.length - 1]), f = put(pts[pts.length - 4]), L = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, ux = (e[0] - f[0]) / L, uy = (e[1] - f[1]) / L; d += `M${f1(e[0] - 11 * ux - 7 * uy)} ${f1(e[1] - 11 * uy + 7 * ux)}L${f1(e[0])} ${f1(e[1])}L${f1(e[0] - 11 * ux + 7 * uy)} ${f1(e[1] - 11 * uy - 7 * ux)}`; } n.firstChild.setAttribute("d", d); n.lastChild.setAttribute("d", d); }); }
      if (o.clot) { const pts = sample(o.clot, 49).map(p => point(p[0], p[1], "epi")), n = add(over, `<circle class="ps-clotc" r="${o.r}"/>`); ov.push(() => { const p = along(pts, o.at); n.setAttribute("cx", f1(p[0])); n.setAttribute("cy", f1(p[1])); }); }
      if (o.dot) { const pts = sample(o.dot, 61).map(p => point(p[0], p[1], "epi")), n = add(over, '<g class="ps-dot"><circle r="8.5"/><circle r="4.6"/></g>'); ov.push(t => { const i = M.vAt(t); if (i < 0) return; const p = along(pts, frac((t - M.vs[i].on) / M.vs[i].next)); n.setAttribute("transform", `translate(${f1(p[0])} ${f1(p[1])})`); }); }
      if (o.no) { const [x, y, when] = o.no, pt = point(x, y, "base"), n = add(over, '<g class="ps-no"><circle r="10.500"/><path d="M-5.500 0H5.500"/></g>'); ov.push(t => { let a = 1; if (when) { const i = M.aAt(t), e = i < 0 ? 9 : t - M.as[i].on; a = i >= 0 && M.as[i].cut ? ramp(e, .13, .17) * (1 - ramp(e, .5, .62)) : 0; } n.style.opacity = f1(a); if (a > 0) { const p = put(pt); n.setAttribute("transform", `translate(${f1(p[0])} ${f1(p[1])})`); } }); }
      if (o.star || o.spark) { const [x, y] = o.spark || FOCUS[o.star], pt = point(x, y, o.spark ? "base" : "epi"), n = add(over, `<g class="ps-foc${o.glow ? " glow" : ""}"><circle r="17"/><path d="M0 -12L3 -3.500L12 0L3 3.500L0 12L-3 3.500L-12 0L-3 -3.500Z"/></g>`); ov.push(t => { let e = 9; if (o.spark) { for (const s of M.spikes) if (s <= t && t - s < e) e = t - s; } else { let i = M.vAt(t + .03); while (i >= 0 && M.vs[i].kind !== o.star) i--; if (i >= 0) e = t + .03 - M.vs[i].on; } const a = e < 9 ? 1 - ramp(e, .05, .2) : 0; n.firstChild.style.opacity = f1(a * .85); n.lastChild.style.opacity = f1(.62 + .38 * a); const p = put(pt); n.setAttribute("transform", `translate(${f1(p[0])} ${f1(p[1])}) scale(${f1(1 + .35 * a)})`); }); }
    }
    el.classList.toggle("hypox", !!c.hypox); el.classList.toggle("cold", !!c.cold);
    top.setAttribute("aria-label", `${tx("Animowany przekrój serca")}: ${tx(c.name)}`); labels();
  };
  const labels = m => { if (m != null) mode = m; if (!M) return; lab.innerHTML = mode === "co" ? callouts(M.c.co || []) : labelSVG(LAB[mode] || []); lab.classList.toggle("co", mode === "co"); };

  /* ---------- fala pobudzenia na siatce ---------- */
  const paintA = t => {
    const im = tA.im.data, L = A.list; im.fill(0); const dot = (i, e, end, fade) => { if (e < 0) return 0; const k = i * 4, f = e < 9 ? 1 : 1 - ramp(e, 9, 20), a = Math.min(1, e / 7) * (1 - ramp(e, end, end + fade)) * (f > .4 ? .98 : .92) * dim * (M.c.aW || 1); if (a <= 0) return 1; im[k] = 255; im[k + 1] = 197 + 44 * f; im[k + 2] = 61 + 123 * f; im[k + 3] = a * 255; return 1; };
    if (M.mode === "af") rot(im, L, A.near, AFR, 6.1, 92, t);
    else if (M.mode === "fl") { const fp = M.fl.fp, mp = mapA("fl").t, i0 = Math.max(0, M.aAt(t)), u0 = (t - M.as[i0].on) / fp; for (const i of L) { const u = frac(u0 - mp[i]) * fp * 1000; dot(i, u, 70, 45); } }
    else if (M.aAt(t) >= 0) { const n = M.aAt(t), s = M.sA, a = M.as[n], b = M.as[n - 1], mp = mapA(a.kind).t; for (const i of L) { const e = (t - a.on) * 1000 / s - mp[i]; if (e >= 0) dot(i, e, 180 - mp[i], 110); else if (b) dot(i, (t - b.on) * 1000 / s - mp[i], 180 - mp[i], 110); } }
    tA.g.putImageData(tA.im, 0, 0);
  };
  /* migotanie: wiry (osobliwości fazy) wędrujące po ścianie; w ludzkim VF jest ich kilka */
  const VFR = [[140, 352, 1], [232, 424, -1], [262, 330, 1], [334, 452, -1], [402, 330, 1], [384, 262, -1]], AFR = [[62, 214, 1], [150, 134, -1], [214, 216, 1], [282, 196, -1], [346, 144, 1], [382, 208, -1]];
  const rot = (im, L, near, C, hz, wl, t) => {
    const P = C.map(([x, y, s], i) => [x + 24 * Math.sin((.9 + .37 * i) * t + 2 * i), y + 20 * Math.cos((1.1 + .29 * i) * t + 1.3 * i), s]), w = hz * t;
    for (const i of L) { const j = near[i], x = px(j), y = py(j); let th = 0, m = 1e9; for (const [cx, cy, s] of P) { th += s * Math.atan2(y - cy, x - cx); const d = Math.hypot(x - cx, y - cy); if (d < m) m = d; }
      const u = frac(w - th / TAU - m / wl), f = u < .07 ? 1 : 1 - ramp(u, .07, .14), a = Math.min(1, u / .05) * (1 - ramp(u, .46, .62)) * (f > .4 ? .98 : .92) * dim, k = i * 4; if (a > 0) { im[k] = 255; im[k + 1] = 197 + 44 * f; im[k + 2] = 61 + 123 * f; im[k + 3] = a * 255; } }
  };
  const paintV = t => {
    const im = tV.im.data, L = V.list; im.fill(0); const c = M.c;
    const set = (i, f, a) => { const k = i * 4; im[k] = 255; im[k + 1] = 197 + 44 * f; im[k + 2] = 61 + 123 * f; im[k + 3] = a * 255 * dim * damp[i]; };
    if (c.vf) rot(im, L, V.near, VFR, 4.9, 170, t);
    else { const n = M.vAt(t); if (n >= 0) { const v = M.vs[n], w = M.vs[n - 1];
      if (v.kind === "tdp") { const th = TAU * v.on / M.tw.tm + M.tw.c, fx = 270 - 125 * Math.cos(th), fy = 350 - 112 * Math.sin(th); for (const i of L) { const j = V.near[i], D = Math.hypot(px(j) - fx, py(j) - fy) * .62; let e = (t - v.on) * 1000 - D; if (e < 0) e += 1000 / M.tw.f; const f = e < 9 ? 1 : 1 - ramp(e, 9, 22), a = Math.min(1, e / 8) * (1 - ramp(e, 95, 150)); if (a > 0) set(i, f, a * .95); } }
      else { const one = (v, i) => { const mp = kinds[v.kd].map, e = (t - v.on) * 1000 - mp.t[i]; if (e < 0) return false; const f = e < 9 ? 1 : 1 - ramp(e, 9, 22), r = lerp(v.rep[0], v.rep[1] - .03, mp.w[i]), a = Math.min(1, e / 7) * (1 - ramp(t, r, r + .045)); if (a > 0) set(i, f, a * (f > .4 ? .98 : .92)); return true; }; for (const i of L) if (!one(v, i) && w) one(w, i); } } }
    tV.g.putImageData(tV.im, 0, 0);
  };
  const paint = () => {
    const W = el.clientWidth, r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(w * 498 / 524); if (!w) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const k = w / 524, s = st.s, img = c => ctx.drawImage(c, GX, GY, NX * CELL, NY * CELL); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h); ctx.setTransform(k, 0, 0, k, 42 * k, 8 * k); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "medium";
    ctx.save(); ctx.clip(new Path2D(s.ra + s.raIn + s.la + s.laIn), "evenodd"); if (M.c.tintA) { ctx.fillStyle = `rgba(${TINT[M.c.tintA].join()})`; ctx.fillRect(GX, GY, NX * CELL, NY * CELL); } img(tA.c); ctx.restore();
    ctx.globalCompositeOperation = "destination-out"; ctx.fill(new Path2D(s.mus)); ctx.globalCompositeOperation = "source-over";
    ctx.save(); ctx.clip(new Path2D(s.mus + s.rv + s.lv), "evenodd"); img(tZ.c); img(tV.c); ctx.restore();
  };

  const IMP_A = { inter1: [0, 48], inter2: [0, 62], bach: [8, 62] }, IMP_V = { his: [-28, -14], rbb: [-14, 8], lbb: [-15, 6], lbb2: [-12, 6], rbb2: [0, 16], purR: [6, 40], purL: [5, 38], purL2: [12, 30] };
  const set = t => {
    if (!M) return; const c = M.c, iv = M.vAt(t), v = M.vs[iv], ia = M.aAt(t), a = M.as[ia], vm = M.vs[M.vAt(t + .02)] || v;
    st = { t, x: M.at(M.X, t), a: M.at(M.At, t), af: M.mode === "af", vf: c.vf, dys: !!vm && !c.vf && kinds[vm.kd].dys, kd: vm ? vm.kd : 0, flash: 0, s: {} };
    if (c.flash && v) { const e = t - v.on; st.flash = hump(e, .03, .09, .18) - .45 * hump(e, .16, .27, .42); }
    for (const [k, o] of Object.entries(path)) { const d = st.s[k] = build(o); for (const n of nodes[k]) n.setAttribute("d", d); }
    const tips = {}, oa = M.at(M.Av, t), os = M.at(M.Sl, t);
    for (const { k, el: ps, ls } of hv) { const o = k === "tri" || k === "mit" ? oa : os; let d = ""; tips[k] = ls.map(l => { const [h, c1, c2, o1, o2] = l.map(put), m = [lerp(c1[0], o1[0], o), lerp(c1[1], o1[1], o)], e = [lerp(c2[0], o2[0], o), lerp(c2[1], o2[1], o)]; d += `M${f1(h[0])} ${f1(h[1])}Q${f1(m[0])} ${f1(m[1])} ${f1(e[0])} ${f1(e[1])}`; return [m, e]; }); ps.forEach(n => n.setAttribute("d", d)); }
    chEl.setAttribute("d", ch.map(q => { const p = put(q.p), [m, e] = tips[q.k][q.i]; return `M${f1(p[0])} ${f1(p[1])}L${f1(e[0])} ${f1(e[1])}M${f1(p[0])} ${f1(p[1])}L${f1((m[0] + e[0]) / 2)} ${f1((m[1] + e[1]) / 2)}`; }).join(""));
    paintA(t); paintV(t); paint();
    /* układ przewodzący */
    const run = (k, u, off) => { imp[k].style.strokeDasharray = `${f1(u * 100)} 200`; imp[k].style.opacity = u > 0 ? f1(1 - off) : 0; };
    const ea = a && a.kind === "sinus" ? (t - a.on) * 1000 : 1e9; for (const k in IMP_A) { const [p, q] = IMP_A[k]; run(k, ramp(ea, p, q), ramp(ea, q + 30, q + 130)); }
    const nv = M.vs[M.vAt(t + .03)], cond = nv && nv.av, lag = nv && nv.kind === "wpw" ? 50 : 0, ev = cond ? (t - nv.on) * 1000 - lag : 1e9, hisOnly = c.stop === "his" && a && a.cut ? (t - a.on) * 1000 - 150 : null;
    for (const k in IMP_V) { const [p, q] = IMP_V[k], no = (c.cut === "L" && /^(lbb|purL)/.test(k)) || (c.cut === "R" && /^(rbb|purR)/.test(k)); if (k === "his" && hisOnly != null && hisOnly > 0 && hisOnly < 220) run(k, ramp(hisOnly, 0, 14) * .5, ramp(hisOnly, 80, 200)); else run(k, no ? 0 : ramp(ev, p, q), ramp(ev, q + 30, q + 130)); }
    glow.sa.style.opacity = a && a.kind === "sinus" ? f1(1 - ramp(ea, 20, 120)) : 0;
    let ga = 0; if (a && a.kind === "sinus" && ea < 900) { const end = a.to != null ? (M.vs[a.to].on - a.on) * 1000 - 28 : c.stop === "his" ? 150 : 190; ga = ramp(ea, 45, 70) * (1 - ramp(ea, end, end + 60)); } else if (c.node && nv) { const e = (t - nv.on) * 1000; ga = ramp(e, -70, -45) * (1 - ramp(e, 0, 80)); } else if (M.mode === "fl" && a) ga = .55 + .45 * Math.sin(TAU * t / M.fl.fp); else if (M.mode === "af") ga = .5 + .4 * Math.sin(37 * t) * Math.sin(5.3 * t);
    glow.av.style.opacity = f1(clamp(ga)); const ap = put(avP); avG.setAttribute("transform", `translate(${f1(ap[0] - 199)} ${f1(ap[1] - 249)})`);
    /* krew */
    if (dR.style.display !== "none") for (const [side, node] of [["r", dR], ["l", dL]]) {
      const L = M.parts[side], Wt = M.at(M.O, t) - st.x / 2 + .5; let lo = -1, hi = L.length, d = ""; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m].end < t) lo = m; else hi = m; }
      for (let i = hi; i < L.length && L[i].t0 <= t; i++) { const q = L[i], p = q.p; let s = 2 * Math.pow(clamp((Wt - q.g + 1.4) / .85), .8), far = 5.6 + 1.25 * p.lag;
        if (t >= q.tc) s = 2 + 2 * ease(ramp(t, q.tc, q.tc + .12)); if (t >= q.es) s = 4 + (far - 4) * (1 - Math.pow(1 - ramp(t, q.es, q.es + (q.ee - q.es) * .8), 2)) + .25 * ramp(t, q.ee, q.e2); if (t >= q.e2) s = far + .25 + (8 - far - .25) * ramp(t, q.e2, q.end); if (s >= 7.98 || s <= .02) continue;
        const cr = crom(ROUTE[p.r], s), w = 1 - .45 * clamp(st.x) * (s > 3 && s < 5 ? 1 : 0), jx = st.vf ? 2 * Math.sin(31 * t + 9 * p.lag) : 0; d += `M${f1(cr[0] + p.lat * cr[2] * w + jx)} ${f1(cr[1] + p.lon * cr[2] * w * (s > 1.4 && s < 4.6 ? 1 : .5))}h.01`; }
      node.setAttribute("d", d); }
    for (const f of ov) f(t);
    /* wektor elektryczny */
    if (showVec) { const i = clamp(Math.round(t * EKG.FS), 0, M.sig.c[0].length - 1), X = M.sig.c[0][i], Y = M.sig.c[1][i], L = Math.hypot(X, Y), len = L > .03 ? 104 * Math.pow(L, .62) : 0, pA = a && a.kind === "sinus" && ea < 130 && !(v && t - v.on < .3), x0 = pA ? 206 : 268, y0 = pA ? 206 : 318;
      if (len < 9) vecG.setAttribute("hidden", ""); else { vecG.removeAttribute("hidden"); const ux = X / L, uy = Y / L, h = Math.min(15, len * .5), w = h * .55, x1 = x0 + ux * len, y1 = y0 + uy * len, bx = x1 - ux * h, by = y1 - uy * h, d = `M${f1(x0)} ${f1(y0)}L${f1(bx)} ${f1(by)}M${f1(x1)} ${f1(y1)}L${f1(bx - uy * w)} ${f1(by + ux * w)}L${f1(bx + uy * w)} ${f1(by - ux * w)}Z`; [...vecG.children].forEach(n => n.setAttribute("d", d)); } }
    if (c.shiver) el.style.setProperty("--sh", `${f1(.7 * Math.sin(57 * t))}px`);
  };
  return { load, set, labels, vector(on) { showVec = on; if (!on) vecG.setAttribute("hidden", ""); }, blood(on) { dR.style.display = dL.style.display = on ? "" : "none"; },
    /* szybkie błyski (ponad 3 na sekundę) przygaszamy, żeby obraz nie migotał */
    tempo(s) { dim = M && M.fast * s > 2.9 ? .5 : 1; } };
};
/* podpisy zmian chorobowych: [tekst, x, y pierwszej linii, kotwica, punkt x, y]; zawijane do wolnego miejsca obok serca */
const callouts = list => list.map(([s, x, y, an, tx0, ty0]) => {
  const t = tx(s), long = Math.max(...t.split(" ").map(w => w.length)) * 7.2; if (an === "start") x = Math.min(x, 480 - long); if (an === "end") x = Math.max(x, long - 40);
  const room = an === "end" ? x + 42 : an === "start" ? 480 - x : 270, n = Math.max(6, Math.floor(room / 7.3)), ls = [""]; for (const w of t.split(" ")) { const c = ls[ls.length - 1]; if (c && (c + " " + w).length > n) ls.push(w); else ls[ls.length - 1] = c ? c + " " + w : w; }
  y = Math.min(y, 484 - 15 * (ls.length - 1)); const y1 = y + 15 * (ls.length - 1), yl = an === "middle" ? y - 13 : ty0 < y ? y - 4 : ty0 > y1 ? y1 - 4 : ty0, d = `M${an === "end" ? x + 4 : an === "start" ? x - 4 : x} ${yl}L${tx0} ${ty0}`;
  return `<path class="o" d="${d}"/><path d="${d}"/><circle cx="${tx0}" cy="${ty0}" r="3"/>` + ls.map((q, i) => `<text x="${x}" y="${y + 15 * i}" text-anchor="${an}">${q}</text>`).join(""); }).join("");

window.HEARTSIM = { make, mount, trace, KIND };
})();
