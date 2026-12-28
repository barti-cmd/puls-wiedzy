/* Trener rytmów EKG: generowanie zapisu (model wektora serca -> 12 odprowadzeń) i rysowanie.
   Każdy rytm (slug) ma generator w GEN. Zapis: 60 s, 500 Hz, mV. */
(() => {
const FS = 500, TOTAL = 60, N = FS * TOTAL;
const T = s => (window.I18N ? I18N.tx(s) : s);
/* losowanie przykładu; build(slug, { seed }) daje zawsze ten sam zapis (symulator patologii w zakładce EKG) */
let rand = Math.random;
const seeded = q => () => { q = (q + 0x6D2B79F5) | 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = (a, b) => a + rand() * (b - a);
const pick = a => a[Math.floor(rand() * a.length)];
const randn = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const wrapT = t => ((t % TOTAL) + TOTAL) % TOTAL;

/* osie odprowadzeń: x w lewo, y w dół, z do przodu */
const ang = (deg, gain = 1) => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), 0, gain];
const prec = (deg, gain = 1.6) => [Math.cos(deg * Math.PI / 180), .12, Math.sin(deg * Math.PI / 180), gain];
const LEADS = {
  I: ang(0), II: ang(60), III: ang(120), aVR: ang(-150), aVL: ang(-30), aVF: ang(90),
  V1: prec(115), V2: prec(95), V3: prec(75), V4: prec(58), V5: prec(35), V6: prec(10),
};
const LEAD_ORDER = ["II", "III", "aVF", "I", "aVL", "aVR", "V1", "V2", "V3", "V4", "V5", "V6"];

const V = {
  P: unit([.5, .85, .15]), Pret: unit([-.35, -.9, .1]),
  SEP: unit([-.45, .25, .85]), MAIN: unit([.75, .6, -.25]), TERM: unit([-.35, -.55, -.75]), T: unit([.65, .6, .45]),
  RSR: unit([-.6, .1, .8]), F: unit([.15, .95, -.4]), FW: unit([-.3, .3, .9]),
  STinf: unit([-.2, 1, .1]), STant: unit([0, -.1, 1]), STlat: unit([1, -.45, -.1]),
  BRU: unit([-.45, -.05, .9]), PE_T: unit([.9, -.3, -.5]), S1: unit([-1, -.1, .1]), Q3: unit([.5, -.87, 0]), PERI: unit([.55, .7, .45]), PE_R: unit([.05, .9, -.3]), INF: unit([-.05, .8, .6]),
};
const WIDE = { // morfologie szerokich zespołów: główny wektor, druga faza
  lbbb: [unit([.75, .15, -.65]), unit([.45, -.35, -.8])],
  rbbb: [unit([-.35, .4, .85]), unit([.75, .45, -.3])],
  sup: [unit([.35, -.75, -.55]), unit([-.45, -.15, .85])],
};
const wideOf = o => WIDE[o && o.wide] || null;

class Sig {
  constructor() { this.c = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; this.beats = []; this.spikes = []; this.ps = []; this.foci = new Map(); this.rate = null; this.cache = {}; this.noise = .008; this.wander = .035; this.meta = { pr: null, qrs: [], qt: [] }; }
  g(mu, a, s, s2, v) {
    s2 = s2 || s; if (mu < -1 || mu > TOTAL + 1) return;
    const [x, y, z] = this.c, i0 = Math.max(0, Math.floor((mu - 4 * s) * FS)), i1 = Math.min(N - 1, Math.ceil((mu + 4 * s2) * FS));
    for (let i = i0; i <= i1; i++) { const t = i / FS, d = (t - mu) / (t < mu ? s : s2), w = a * Math.exp(-.5 * d * d); x[i] += w * v[0]; y[i] += w * v[1]; z[i] += w * v[2]; }
  }
  P(t, a = .14, v = V.P) { this.ps.push({ t, retro: v === V.Pret }); this.g(t, a, .022, .022, v); }
  T(r, rr, a = .3, v = V.T, qt = 1) { const q = Math.sqrt(Math.min(rr, 1.6)) * qt; this.meta.qt.push(45 + 362 * q); this.g(r + .25 * q, a, .06 * q, .045 * q, v); }
  narrow(r, rr, ta = .3) { this.meta.qrs.push(95); this.g(r - .024, .25, .008, .008, V.SEP); this.g(r, 1.25, .011, .011, V.MAIN); this.g(r + .026, .45, .01, .01, V.TERM); this.T(r, rr, ta); this.beats.push(r); }
  /* uniesienie ST (z odbiciem lustrzanym w przeciwnych odprowadzeniach) i „ostry” T */
  st(r, rr, a, v) { this.g(r + .075, a * .8, .025, .05, v); this.g(r + .17, a, .06, .07, v); this.g(r + .12 + .18 * Math.sqrt(Math.min(rr, 1.6)), a * .5, .06, .045, v); }
  hyperk(r, rr) { this.meta.qrs.push(125); this.g(r - .026, .2, .01, .01, V.SEP); this.g(r + .004, 1.05, .016, .016, V.MAIN); this.g(r + .04, .5, .016, .016, V.TERM); this.g(r + .25, .95, .032, .03, V.T); this.beats.push(r); }
  wpw(r, rr) { this.meta.qrs.push(125); this.g(r - .04, .38, .028, .014, V.MAIN); this.narrow(r, rr); this.meta.qrs.pop(); }
  mid(r, rr) { this.meta.qrs.push(130); this.g(r - .024, .22, .009, .009, V.SEP); this.g(r, 1.15, .013, .013, V.MAIN); this.g(r + .03, .35, .012, .012, V.TERM); this.g(r + .065, .5, .02, .02, V.RSR); this.T(r + .03, rr, .22); this.beats.push(r); }
  wide(r, rr, m = WIDE.lbbb, a = 1) { const [p, q] = m; this.foci.set(r, Object.keys(WIDE).find(k => WIDE[k] === m)); this.meta.qrs.push(160); this.meta.qt.push(75 + 100 + 200 * Math.sqrt(Math.min(rr, 1.8)) + 125); this.g(r, 1.15 * a, .03, .03, p); this.g(r + .07, .45 * a, .03, .03, q); this.g(r + .1 + .2 * Math.sqrt(Math.min(rr, 1.8)), -.4 * a, .065, .05, p); this.beats.push(r); }
  spike(t) { this.spikes.push(t); }
  fnV(f, v) { const [x, y, z] = this.c; for (let i = 0; i < N; i++) { const s = f(i / FS); x[i] += s * v[0]; y[i] += s * v[1]; z[i] += s * v[2]; } }
  fn3(f) { const [x, y, z] = this.c; for (let i = 0; i < N; i++) { const [a, b, c] = f(i / FS); x[i] += a; y[i] += b; z[i] += c; } }
  /* jedno odprowadzenie (liczone raz i zapamiętywane) */
  lead(name) {
    if (this.cache[name]) return this.cache[name];
    const [ax, ay, az, gain] = LEADS[name] || LEADS.II, [x, y, z] = this.c, out = new Float32Array(N);
    const ph = rnd(0, 6.28), f = rnd(.15, .3);
    for (let i = 0; i < N; i++) out[i] = gain * (x[i] * ax + y[i] * ay + z[i] * az) + this.wander * Math.sin(2 * Math.PI * f * i / FS + ph) + this.noise * randn();
    const sp = (ax * .3 - ay * .5 + az * .6); const amp = (Math.abs(sp) < .35 ? .35 * Math.sign(sp || 1) : sp) * 2.2;
    for (const t of this.spikes) { const i = Math.round(t * FS); if (i >= 0 && i < N - 1) { out[i] += amp; out[i + 1] -= amp * .2; } }
    return (this.cache[name] = out);
  }
  /* krzywa pletyzmograficzna (0..1) dla pulsoksymetru; przy braku perfuzji płaska */
  pleth() {
    if (this.cache._pleth) return this.cache._pleth;
    const out = new Float32Array(N), b = this.beats.slice().sort((p, q) => p - q);
    for (let k = 0; k < b.length; k++) {
      const rr = k ? Math.min(1.6, b[k] - b[k - 1]) : .8, amp = Math.max(.15, Math.min(1, (rr - .25) / .7)), t0 = b[k] + .2;
      const i0 = Math.max(0, Math.floor(t0 * FS)), i1 = Math.min(N - 1, Math.ceil((t0 + .9) * FS));
      for (let i = i0; i <= i1; i++) { const t = i / FS - t0; out[i] += amp * (t < .12 ? Math.sin(t / .12 * Math.PI / 2) ** 2 : Math.exp(-(t - .12) / .22) * (1 + .18 * Math.exp(-(((t - .3) / .04) ** 2)))); }
    }
    return (this.cache._pleth = out);
  }
}

/* sinus: P + wąski QRS; mod(t) zwraca odstęp RR */
const sinus = (s, { hr, pr = .16, jit = .02, mod, pa = .14, beat }) => {
  let t = rnd(-.8, -.1); if (s.meta.pr == null) s.meta.pr = Math.round(pr * 1000);
  while (t < TOTAL + 1) { let rr = (mod ? mod(t) : 60 / hr) * (1 + jit * (rand() * 2 - 1)); s.P(t, pa); if (beat) beat(t + pr, rr); else s.narrow(t + pr, rr); t += rr; }
};
const withPvc = (s, hr, isPvc, coupling, o) => {
  const rr = 60 / hr, m = wideOf(o) || pick(Object.values(WIDE)); let r = rnd(-.6, 0);
  for (let k = 0; r < TOTAL + 1; k++, r += rr) {
    if (k > 0 && isPvc(k)) { s.wide(r - rr + coupling * rr, rr, m); s.P(r - .16); }
    else { s.P(r - .16); s.narrow(r, rr); }
  }
};

const GEN = {
  nsr: s => sinus(s, { hr: rnd(62, 92) }),
  sbrady: s => sinus(s, { hr: rnd(38, 54) }),
  stachy: s => sinus(s, { hr: rnd(108, 145), pr: .13 }),
  sarr: s => { const base = 60 / rnd(62, 76), per = rnd(3.5, 5); sinus(s, { jit: .01, mod: t => base * (1 + .2 * Math.sin(2 * Math.PI * t / per)) }); },
  af: (s, o = {}) => {
    const a = rnd(.05, .09), p = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
    s.fnV(t => a * (Math.sin(2 * Math.PI * 5.3 * t + p[0]) + .7 * Math.sin(2 * Math.PI * 6.7 * t + p[1]) + .5 * Math.sin(2 * Math.PI * 8.3 * t + p[2])) * (.7 + .3 * Math.sin(2 * Math.PI * .37 * t)), V.FW);
    const mean = 60 / (o.rate || rnd(85, 140)); let t = rnd(-.5, 0);
    while (t < TOTAL + 1) { const rr = Math.max(.32, mean * rnd(.55, 1.45)); s.narrow(t, rr, .22); t += rr; }
  },
  afl: (s, o = {}) => {
    const fp = 60 / rnd(285, 315), ratio = o.ratio || pick([2, 4, 4, 3]); s.fl = { fp, ratio };
    s.fnV(t => { const ph = ((t / fp) % 1 + 1) % 1; return ph < .72 ? .1 - .32 * (ph / .72) : -.22 + .32 * ((ph - .72) / .28); }, V.F);
    for (let k = -2; k * fp * ratio < TOTAL + 1; k++) s.narrow(k * fp * ratio + .13, fp * ratio, .12);
  },
  svt: s => { const rr = 60 / rnd(165, 210); let t = rnd(-.3, 0); while (t < TOTAL + 1) { s.narrow(t, rr, .22); t += rr * (1 + .004 * (rand() * 2 - 1)); } },
  avb1: s => sinus(s, { hr: rnd(60, 85), pr: rnd(.27, .36) }),
  mob1: s => { const pp = 60 / rnd(72, 88), n = pick([4, 5]); let t = rnd(-.8, -.1); for (let k = 0; t < TOTAL + 1; k++, t += pp) { const i = k % n; s.P(t); if (i < n - 1) s.narrow(t + .16 + .19 * (1 - Math.pow(.5, i)), pp); } },
  mob2: s => { const pp = 60 / rnd(70, 90), n = pick([3, 4]); let t = rnd(-.8, -.1); for (let k = 0; t < TOTAL + 1; k++, t += pp) { s.P(t); if (k % n !== n - 1) s.mid(t + .18, pp); } },
  avb3: (s, o) => {
    const pp = 60 / rnd(68, 90); for (let t = rnd(-.8, 0); t < TOTAL + 1; t += pp * (1 + .01 * (rand() * 2 - 1))) s.P(t);
    const vr = 60 / rnd(30, 42), m = wideOf(o) || pick([WIDE.lbbb, WIDE.rbbb]); for (let t = rnd(.2, 1.2); t < TOTAL + 1; t += vr) s.wide(t, vr, m, .9);
  },
  vt: (s, o) => { const rr = 60 / rnd(150, 200), m = wideOf(o) || pick(Object.values(WIDE)); for (let t = rnd(-.3, 0); t < TOTAL + 1; t += rr) s.wide(t, rr, m, 1.1); },
  vf: s => {
    const pts = Array.from({ length: Math.ceil(TOTAL / .6) + 3 }, () => rnd(.25, .8)), c = rnd(0, 6), c2 = rnd(0, 6), q = [rnd(0, 6), rnd(0, 6), rnd(0, 6)]; let ph = 0;
    const [x, y, z] = s.c;
    for (let i = 0; i < N; i++) {
      const t = i / FS, k = Math.floor(t / .6), f = t / .6 - k, w = (1 - Math.cos(Math.PI * f)) / 2, A = pts[k] * (1 - w) + pts[k + 1] * w;
      ph += 2 * Math.PI * (4.6 + 1.3 * Math.sin(2 * Math.PI * t / 6.5 + c) + .5 * Math.sin(2 * Math.PI * t / 1.7 + c2)) / FS;
      const v = A * (Math.sin(ph) + .35 * Math.sin(2.3 * ph + c)), d = unit([Math.sin(.7 * t + q[0]), Math.cos(.5 * t + q[1]), .8 * Math.sin(.9 * t + q[2])]);
      x[i] += v * d[0]; y[i] += v * d[1]; z[i] += v * d[2];
    }
  },
  tdp: s => {
    const f = rnd(3.6, 4.2), tm = rnd(2.2, 3.2), c = rnd(0, 6); s.rate = Math.round(f * 60); s.tw = { f, tm, c };
    s.fn3(t => { const th = 2 * Math.PI * t / tm + c, w = Math.sin(2 * Math.PI * f * t), a = 1.25 * Math.sign(w) * Math.pow(Math.abs(w), .8); return [a * Math.cos(th), a * Math.sin(th), .35 * a * Math.sin(.7 * th)]; });
  },
  pvc: (s, o) => { let nx = Math.floor(rnd(2, 5)); withPvc(s, rnd(64, 84), k => { if (k === nx) { nx = k + Math.floor(rnd(3, 7)); return true; } return false; }, .6, o); },
  bigem: (s, o) => withPvc(s, rnd(70, 86), k => k % 2 === 1, .56, o),
  junc: (s, o = {}) => { const rr = 60 / rnd(42, 58), m = o.p || pick(["none", "before", "after"]); for (let t = rnd(-.5, 0); t < TOTAL + 1; t += rr * (1 + .01 * (rand() * 2 - 1))) { if (m === "before") s.P(t - .08, .12, V.Pret); if (m === "after") s.P(t + .12, .1, V.Pret); s.narrow(t, rr); } },
  paced: (s, o = {}) => { const rr = 60 / (o.rate || pick([60, 70])); for (let t = rnd(-.5, 0); t < TOTAL + 1; t += rr) { s.spike(t - .045); s.wide(t, rr, WIDE.sup, .95); } },
  asys: s => { s.noise = .012; s.wander = .03; },
  stemi_inf: s => sinus(s, { hr: rnd(55, 85), beat: (r, rr) => { s.narrow(r, rr); s.st(r, rr, rnd(.22, .32), V.STinf); } }),
  stemi_ant: s => sinus(s, { hr: rnd(75, 105), beat: (r, rr) => { s.narrow(r, rr); s.st(r, rr, rnd(.25, .35), V.STant); } }),
  stemi_lat: s => sinus(s, { hr: rnd(70, 100), beat: (r, rr) => { s.narrow(r, rr); s.st(r, rr, rnd(.2, .28), V.STlat); } }),
  lbbb: s => sinus(s, { hr: rnd(65, 90), beat: (r, rr) => s.wide(r, rr, WIDE.lbbb, .95) }),
  rbbb: s => sinus(s, { hr: rnd(65, 90), beat: (r, rr) => s.mid(r, rr) }),
  hyperk: s => sinus(s, { hr: rnd(55, 75), pa: .05, beat: (r, rr) => s.hyperk(r, rr) }),
  wpw: s => sinus(s, { hr: rnd(65, 90), pr: .1, beat: (r, rr) => s.wpw(r, rr) }),
  nsr_inf: s => sinus(s, { hr: rnd(118, 150), pr: .11, jit: .03, beat: (r, rr) => { s.meta.qrs.push(70); s.g(r - .018, .2, .006, .006, V.SEP); s.g(r, 1.2, .009, .009, V.INF); s.g(r + .02, .35, .008, .008, V.TERM); s.beats.push(r); s.T(r, rr, .25); } }),
  stachy_inf: s => { const base = 60 / rnd(175, 205), per = rnd(4, 7); sinus(s, { pr: .1, jit: .01, mod: t => base * (1 + .07 * Math.sin(2 * Math.PI * t / per)), beat: (r, rr) => { s.meta.qrs.push(70); s.g(r - .018, .2, .006, .006, V.SEP); s.g(r, 1.15, .009, .009, V.INF); s.g(r + .02, .35, .008, .008, V.TERM); s.beats.push(r); s.T(r, rr, .22); } }); },
  svt_inf: s => { const rr = 60 / rnd(230, 280); for (let t = rnd(-.3, 0); t < TOTAL + 1; t += rr * (1 + .002 * (rand() * 2 - 1))) { s.meta.qrs.push(70); s.g(t - .018, .2, .006, .006, V.SEP); s.g(t, 1.15, .009, .009, V.INF); s.g(t + .02, .35, .008, .008, V.TERM); s.beats.push(t); s.T(t, rr, .18); } },
  brady_neo: s => sinus(s, { hr: rnd(55, 85), pr: .11, beat: (r, rr) => { s.meta.qrs.push(70); s.g(r - .018, .2, .006, .006, V.SEP); s.g(r, 1.1, .009, .009, V.INF); s.g(r + .02, .3, .008, .008, V.TERM); s.beats.push(r); s.T(r, rr, .2); } }),
  nstemi: s => sinus(s, { hr: rnd(72, 105), beat: (r, rr) => { s.g(r - .024, .25, .008, .008, V.SEP); s.g(r, 1.25, .011, .011, V.MAIN); s.g(r + .026, .45, .01, .01, V.TERM); s.meta.qrs.push(95); s.beats.push(r);
    s.g(r + .1, -rnd(.13, .2), .04, .05, V.MAIN); s.T(r, rr, -.18); } }),
  brugada: s => sinus(s, { hr: rnd(62, 88), beat: (r, rr) => { s.narrow(r, rr, .25); s.g(r + .035, .34, .01, .09, V.BRU); s.g(r + .24, -.26, .05, .06, V.BRU); } }),
  lqt: s => sinus(s, { hr: rnd(55, 75), beat: (r, rr) => { s.g(r - .024, .25, .008, .008, V.SEP); s.g(r, 1.25, .011, .011, V.MAIN); s.g(r + .026, .45, .01, .01, V.TERM); s.meta.qrs.push(95); s.beats.push(r); s.T(r, rr, .26, V.T, 1.55); } }),
  pe: s => sinus(s, { hr: rnd(104, 128), pr: .13, beat: (r, rr) => { s.g(r - .028, .25, .009, .009, V.Q3); s.g(r, 1.15, .011, .011, V.PE_R); s.g(r + .03, .3, .012, .012, V.S1); s.meta.qrs.push(95); s.beats.push(r); s.T(r, rr, .3, V.PE_T); } }),
  perik: s => sinus(s, { hr: rnd(88, 112), beat: (r, rr) => { s.g(r - .085, -.06, .03, .03, V.PERI); s.narrow(r, rr, .22); s.g(r + .09, .24, .03, .06, V.PERI); } }),
  hypoth: s => { s.noise = .03; sinus(s, { hr: rnd(36, 50), pr: .22, beat: (r, rr) => { s.g(r - .024, .25, .008, .008, V.SEP); s.g(r, 1.2, .012, .012, V.MAIN); s.g(r + .03, .4, .01, .01, V.TERM); s.g(r + .052, .42, .012, .022, V.MAIN); s.meta.qrs.push(100); s.beats.push(r); s.T(r, rr, .22, V.T, 1.3); } }); },
  digox: s => sinus(s, { hr: rnd(52, 68), pr: .21, beat: (r, rr) => { s.g(r - .024, .25, .008, .008, V.SEP); s.g(r, 1.25, .011, .011, V.MAIN); s.g(r + .026, .3, .01, .01, V.TERM); s.meta.qrs.push(95); s.beats.push(r); s.g(r + .14, -.2, .07, .035, V.MAIN); s.T(r, rr, .1, V.T, .85); } }),
};

/* opts.pacer = {rate, capture}: stymulacja zewnętrzna; bez uchwycenia same iglice na tle rytmu */
const build = (slug, opts = {}) => {
  const s = new Sig(); rand = opts.seed == null ? Math.random : seeded(opts.seed);
  if (opts.pacer && opts.pacer.capture) GEN.paced(s, { rate: opts.pacer.rate });
  else {
    (GEN[slug] || GEN.asys)(s, opts);
    if (opts.pacer) { const rr = 60 / opts.pacer.rate; for (let t = rnd(0, rr); t < TOTAL + 1; t += rr) s.spike(t); }
  }
  rand = Math.random;
  return s;
};
const rateOf = s => {
  if (s.rate) return s.rate;
  const b = s.beats.filter(t => t >= 0 && t <= TOTAL).sort((a, c) => a - c);
  return b.length < 2 ? null : Math.round(60 * (b.length - 1) / (b[b.length - 1] - b[0]));
};
/* częstość z ostatnich kilku sekund (jak na monitorze) */
const liveRate = (s, t) => {
  if (s.rate) return s.rate;
  const now = wrapT(t), from = now - 7;
  const b = s.beats.filter(x => (x <= now && x > from) || (from < 0 && x > TOTAL + from)).map(x => x > now ? x - TOTAL : x).sort((a, c) => a - c);
  return b.length < 2 ? null : Math.round(60 * (b.length - 1) / (b[b.length - 1] - b[0]));
};

/* ---------- artefakty (dodawane przy wyświetlaniu EKG) ---------- */
let TREM = null;
const tremor = () => { if (TREM) return TREM; TREM = new Float32Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) { a = .55 * a + randn(); b = .4 * b + a; TREM[i] = b * .03; } return TREM; };
const ART = {
  tremor: k => tremor()[((k % N) + N) % N] * (1 + .5 * Math.sin(k / 900)),
  mains: k => .07 * Math.sin(2 * Math.PI * 50 * k / FS),
  cpr: k => { const ph = (k / FS * 1.85) % 1; return ph < .45 ? 1.1 * Math.sin(ph / .45 * Math.PI) ** 1.4 - .15 : -.15 * (1 - (ph - .45) / .55); },
};

/* ---------- rysowanie ---------- */
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const PALETTE = {
  paper: () => ({ bg: css("--paper") || "#fff7f5", gs: css("--grid-s") || "#f6d6d1", gb: css("--grid-b") || "#e8a198", trace: css("--trace") || "#1a1213", cal: css("--cal") || "#1f5fbf", band: css("--cal-band") || "rgba(31,95,191,.1)", text: css("--trace") || "#1a1213" }),
  monitor: () => ({ bg: "#030807", gs: "rgba(60,255,140,.045)", gb: "rgba(60,255,140,.1)", trace: "#3dff8a", pleth: "#38d9ff", co2: "#f5f5f0", cal: "#ffd23f", band: "rgba(255,210,63,.12)", text: "#9fffc4" }),
};
const scopes = [];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Scope: przesuwający się zapis (1 lub więcej kanałów) na jednym płótnie.
   channels: [{type:"ecg", lead:"II"}, {type:"pleth"}] */
class Scope {
  constructor(el, o = {}) {
    this.el = el; this.style = o.style || "paper"; this.channels = o.channels || [{ type: "ecg", lead: "II" }];
    this.grid = o.grid !== false; this.gain = 1; this.sig = null; this.time = 0; this.playing = !reduce; this.cal = null; this.sync = false; this.perfused = true;
    this.art = {}; this.co2 = { level: 0, rate: 12, cpr: false };
    this.marks = []; this.onBeat = null; this.lastBeat = -1; this.onCal = o.onCal || null; this.minH = o.minH || 150;
    el.classList.add("scope"); el.innerHTML = '<canvas class="g"></canvas><canvas class="t"></canvas><canvas class="o"></canvas>';
    [this.g, this.t, this.o] = [...el.querySelectorAll("canvas")];
    new ResizeObserver(() => this.layout()).observe(el);
    this.o.addEventListener("pointerdown", e => { if (!this.sig) return; this.drag = { x0: this.x(e), moved: false }; this.o.setPointerCapture(e.pointerId); });
    this.o.addEventListener("pointermove", e => { if (!this.drag) return; const x = this.x(e); if (Math.abs(x - this.drag.x0) > 3) this.drag.moved = true; if (this.drag.moved) { this.cal = [this.drag.x0, x]; this.drawCal(); } });
    const up = () => { if (!this.drag) return; if (!this.drag.moved) { this.cal = null; this.drawCal(); } this.drag = null; };
    this.o.addEventListener("pointerup", up); this.o.addEventListener("pointercancel", up);
    scopes.push(this);
  }
  x(e) { const r = this.o.getBoundingClientRect(); return Math.max(0, Math.min(this.W, e.clientX - r.left)); }
  set(sig, keepTime) { this.sig = sig; this.cal = null; if (!keepTime) { this.time = this.dur || 10; this.marks = []; } this.lastBeat = -1; this.drawCal(); this.draw(); }
  setLead(l) { this.channels[0].lead = l; this.draw(); }
  rows() { // wysokość kanałów w mm
    const n = this.channels.length;
    return this.channels.map(c => c.type === "ecg" ? (n > 2 ? 30 : n > 1 ? 34 : 40) : (n > 2 ? 13 : 16));
  }
  layout() {
    const W = this.el.clientWidth; if (!W) return;
    const dur = W < 560 ? 5 : W < 900 ? 8 : 10, mm = W / (dur * 25), rows = this.rows(), total = rows.reduce((a, b) => a + b, 0);
    const H = Math.round(Math.max(total * mm, this.minH)), k = H / (total * mm);
    const keep = this.dur ? (this.time % this.dur) / this.dur : 0;
    this.W = W; this.H = H; this.dur = dur; this.mm = mm;
    let y = 0; this.lanes = rows.map((r, i) => { const h = r * mm * k, lane = { y, h, base: y + h * (this.channels[i].type === "ecg" ? .6 : .88) }; y += h; return lane; });
    this.time = Math.floor(this.time / dur) * dur + keep * dur || dur;
    this.el.style.height = H + "px"; const r = Math.min(2, devicePixelRatio || 1);
    [this.g, this.t, this.o].forEach(c => { c.width = Math.round(W * r); c.height = Math.round(H * r); c.style.width = W + "px"; c.style.height = H + "px"; c.getContext("2d").setTransform(r, 0, 0, r, 0, 0); });
    this.cal = null; this.drawGrid(); this.draw(); this.drawCal();
  }
  drawGrid() {
    if (!this.W) return; const c = this.g.getContext("2d"), { W, H, mm } = this, P = PALETTE[this.style]();
    c.fillStyle = P.bg; c.fillRect(0, 0, W, H); if (!this.grid) return;
    const line = (step, col) => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W + .5; x += step) { const X = Math.round(x) + .5; c.moveTo(X, 0); c.lineTo(X, H); } const b = this.lanes[0].base; for (let y = b % step; y <= H; y += step) { const Y = Math.round(y) + .5; c.moveTo(0, Y); c.lineTo(W, Y); } c.stroke(); };
    if (mm >= 2.2) line(mm, P.gs); line(mm * 5, P.gb);
  }
  val(ch, k) {
    const i = ((k % N) + N) % N, A = this.art;
    if (ch.type === "pleth") { if (this.probe === false) return 0; if (A.cpr && !this.perfused) return .35 * Math.max(0, ART.cpr(k)); return this.perfused ? this.sig.pleth()[i] * (this.plethAmp ?? 1) : .01 * Math.sin(k / 40); }
    if (ch.type === "co2") { // kapnografia 0–50 mmHg
      const c = this.co2; if (!c.level) return 0; const per = 60 / c.rate, ph = ((k / FS) % per) / per;
      const v = window.CAPNO ? CAPNO.breath(ph, c.shape) : ph < .06 ? ph / .06 : ph < .55 ? .92 + .08 * (ph - .06) / .49 : ph < .6 ? 1 - (ph - .55) / .05 : 0;
      return v * c.level / 50 + (c.cpr ? .02 * ART.cpr(k) : 0);
    }
    if (A.leadoff) return 0;
    let v = this.sig.lead(ch.lead)[i];
    if (A.tremor) v += ART.tremor(k); if (A.mains) v += ART.mains(k); if (A.cpr) v += ART.cpr(k);
    return v;
  }
  seg(c, ch, lane, t0, t1, origin) {
    const { W, dur, mm } = this, k0 = Math.floor(t0 * FS), k1 = Math.ceil(t1 * FS), sc = ch.type === "ecg" ? 10 * mm * this.gain : lane.h * .75;
    c.beginPath(); for (let k = k0; k <= k1; k++) { const x = (k / FS - origin) / dur * W, y = Math.max(lane.y + 1, Math.min(lane.y + lane.h - 1, lane.base - this.val(ch, k) * sc)); k === k0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
  }
  draw() {
    if (!this.W || !this.sig) return; const c = this.t.getContext("2d"), { W, H, dur } = this, P = PALETTE[this.style]();
    c.clearRect(0, 0, W, H); c.lineJoin = "round";
    const off = this.time % dur, start = this.time - off, cx = off / dur * W, gap = this.style === "monitor" ? .3 : .25;
    this.channels.forEach((ch, i) => {
      const lane = this.lanes[i]; c.strokeStyle = ch.type === "pleth" ? P.pleth : ch.type === "co2" ? P.co2 : P.trace; c.lineWidth = this.style === "monitor" ? Math.max(1.4, this.mm * .38) : Math.max(1.3, this.mm * .42);
      const pass = () => { this.seg(c, ch, lane, start, this.time, start); if (off + gap < dur) this.seg(c, ch, lane, start - dur + off + gap, start, start - dur); };
      if (this.style === "monitor") { const w = c.lineWidth; c.globalAlpha = .2; c.lineWidth = w * 3.4; pass(); c.globalAlpha = 1; c.lineWidth = w; }
      pass();
      if (this.style === "monitor") { c.fillStyle = P.text; c.font = "600 12px ui-monospace, Menlo, monospace"; c.fillText(ch.type === "pleth" ? "Pleth" : ch.type === "co2" ? "CO2 mmHg" : `${ch.lead}  x${String(this.gain).replace(".", ",")}`, 8, lane.y + 15);
        if (ch.type === "ecg" && this.art.leadoff) { c.fillStyle = "#ffcc33"; c.font = "700 13px ui-monospace, Menlo, monospace"; c.fillText(T("ODPROWADZENIE ODŁĄCZONE – SPRAWDŹ ELEKTRODY"), 60, lane.y + lane.h * .4); }
        if (ch.type === "pleth" && this.probe === false) { c.fillStyle = "#38d9ff"; c.font = "700 12px ui-monospace, Menlo, monospace"; c.fillText(T("SpO2: ZAŁÓŻ CZUJNIK NA PALEC"), 80, lane.y + lane.h * .6); }
        if (ch.type === "ecg" && this.art.cpr) { c.fillStyle = "#ffcc33"; c.font = "600 11px ui-monospace, Menlo, monospace"; c.fillText(T("ARTEFAKT UCISKANIA"), W - 150, lane.y + 15); } }
    });
    // znaczniki synchronizacji nad wykrytymi QRS
    if (this.sync && this.channels[0].type === "ecg") {
      c.fillStyle = P.cal; const lane = this.lanes[0], y = lane.y + 22;
      const mark = (t0, t1, origin) => this.sig.beats.forEach(b => { for (const bb of [b, b + TOTAL, b - TOTAL]) { if (bb >= t0 && bb <= t1) { const x = (bb - origin) / dur * W; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.lineTo(x, y + 7); c.fill(); } } });
      mark(start, this.time, start); if (off + gap < dur) mark(start - dur + off + gap, start, start - dur);
    }
    // wyładowania
    this.marks = this.marks.filter(m => this.time - m.t < dur);
    for (const m of this.marks) { const x = ((m.t - (m.t >= start ? start : start - dur)) / dur) * W; if (m.t < start && (m.t - (start - dur)) / dur * W < cx + gap / dur * W) continue; c.strokeStyle = P.cal; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); c.fillStyle = P.cal; c.font = "600 11px ui-monospace, Menlo, monospace"; c.fillText(m.label, Math.min(x + 4, W - 70), H - 8); }
    if (this.playing) { const ch = this.channels[0], lane = this.lanes[0], y = Math.max(lane.y, Math.min(lane.y + lane.h, lane.base - this.val(ch, Math.round(this.time * FS)) * 10 * this.mm * this.gain)); c.fillStyle = P.trace; if (this.style === "monitor") { c.globalAlpha = .35; c.beginPath(); c.arc(cx, y, 7, 0, 6.3); c.fill(); c.globalAlpha = 1; } c.beginPath(); c.arc(cx, y, 2.6, 0, 6.3); c.fill(); }
  }
  mark(label) { this.marks.push({ t: this.time, label }); }
  drawCal() {
    if (!this.W) return; const c = this.o.getContext("2d"), { W, H } = this, P = PALETTE[this.style](); c.clearRect(0, 0, W, H);
    if (!this.cal) { this.onCal && this.onCal(null); return; }
    const [a, b] = this.cal.slice().sort((p, q) => p - q), ms = Math.round((b - a) / W * this.dur * 1000);
    c.fillStyle = P.band; c.fillRect(a, 0, b - a, H);
    c.strokeStyle = P.cal; c.lineWidth = 1.5; c.beginPath(); c.moveTo(a + .5, 0); c.lineTo(a + .5, H); c.moveTo(b + .5, 0); c.lineTo(b + .5, H); c.stroke();
    this.onCal && this.onCal(ms);
  }
  tick(dt) {
    if (!this.playing || !this.sig || !this.el.offsetParent) return;
    const prev = this.time; this.time += dt; this.draw();
    if (this.onBeat) { const a = wrapT(prev), b = wrapT(this.time); for (const x of this.sig.beats) if ((a <= b && x > a && x <= b) || (a > b && (x > a || x <= b))) { this.onBeat(x); break; } }
  }
}
let last = performance.now();
const loop = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; scopes.forEach(s => s.tick(dt)); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
const repaint = () => scopes.forEach(s => { s.drawGrid(); s.draw(); s.drawCal(); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", repaint);
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

/* wydruk 12-odprowadzeniowy: 4 kolumny x 3 rzędy po 2,5 s + pasek rytmu II (10 s), cecha 1 mV na początku rzędów */
const draw12 = (canvas, sig, startT = 2) => {
  const mm = 4, cal = 5, colW = 62.5, W = Math.round((cal + colW * 4) * mm), rowH = 30, rows = 4, top = 4, H = Math.round((top + rowH * rows + 4) * mm);
  const r = Math.min(2, devicePixelRatio || 1); canvas.width = W * r; canvas.height = H * r; canvas.style.width = W + "px"; canvas.style.height = H + "px";
  const c = canvas.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); const P = PALETTE.paper();
  c.fillStyle = P.bg; c.fillRect(0, 0, W, H);
  const grid = (step, col) => { c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W; x += step) { c.moveTo(Math.round(x) + .5, 0); c.lineTo(Math.round(x) + .5, H); } for (let y = 0; y <= H; y += step) { c.moveTo(0, Math.round(y) + .5); c.lineTo(W, Math.round(y) + .5); } c.stroke(); };
  grid(mm, P.gs); grid(mm * 5, P.gb);
  c.strokeStyle = P.trace; c.lineWidth = 1.4; c.lineJoin = "round"; c.fillStyle = P.text; c.font = "600 13px ui-monospace, Menlo, monospace";
  const layout = [["I", "aVR", "V1", "V4"], ["II", "aVL", "V2", "V5"], ["III", "aVF", "V3", "V6"]];
  const trace = (lead, x0, base, t0, t1) => { const d = sig.lead(lead), k0 = Math.round(t0 * FS), k1 = Math.round(t1 * FS); c.beginPath(); for (let k = k0; k <= k1; k++) { const x = x0 + (k - k0) / FS * 25 * mm, y = base - d[((k % N) + N) % N] * 10 * mm; k === k0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); };
  for (let row = 0; row < rows; row++) {
    const base = (top + rowH * row + rowH * .62) * mm;
    c.beginPath(); c.moveTo(mm, base); c.lineTo(mm * 1.5, base); c.lineTo(mm * 1.5, base - 10 * mm); c.lineTo(mm * 3.5, base - 10 * mm); c.lineTo(mm * 3.5, base); c.lineTo(mm * 4.5, base); c.stroke();
    if (row < 3) layout[row].forEach((lead, col) => { const x0 = (cal + colW * col) * mm, t0 = startT + col * 2.5; trace(lead, x0, base, t0, t0 + 2.5); c.fillText(lead, x0 + 6, base - 14 * mm < (top + rowH * row) * mm + 14 ? (top + rowH * row) * mm + 16 : base - 14 * mm); if (col) { c.beginPath(); c.moveTo(x0, base - 3 * mm); c.lineTo(x0, base + 3 * mm); c.stroke(); } });
    else { trace("II", cal * mm, base, startT, startT + 10); c.fillText("II", cal * mm + 6, (top + rowH * row) * mm + 16); }
  }
  c.font = "500 11px ui-monospace, Menlo, monospace"; c.fillText("25 mm/s   10 mm/mV   0,05–150 Hz", W - 250, H - 6);
};

/* pomiary „prawdziwe” dla zadań: oś z pola pod QRS w I i aVF, mediany z generatora */
const med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; };
const axisOf = s => {
  const I = s.lead("I"), F = s.lead("aVF"); let x = 0, y = 0;
  for (const r of s.beats) { if (r < 1 || r > TOTAL - 1) continue; const w = (med(s.meta.qrs) || 95) / 1000, i0 = Math.round((r - .6 * w) * FS), i1 = Math.round((r + .62 * w) * FS), b0 = Math.round((r - .6 * w - .03) * FS);
    let bi = 0, bf = 0; for (let k = 0; k < 10; k++) { bi += I[b0 + k] / 10; bf += F[b0 + k] / 10; }
    for (let i = i0; i < i1; i++) { x += I[i] - bi; y += F[i] - bf; } }
  return Math.round(Math.atan2(y, x) * 180 / Math.PI);
};
const measure = s => ({ rate: rateOf(s), pr: s.meta.pr, qrs: med(s.meta.qrs), qt: med(s.meta.qt) && Math.round(med(s.meta.qt)), axis: s.beats.length > 3 ? axisOf(s) : null,
  rr: (() => { const b = s.beats.filter(t => t > 0 && t < TOTAL).sort((p, q) => p - q); return b.length > 2 ? med(b.slice(1).map((t, i) => t - b[i])) : null; })() });
window.EKG = { measure, build, rateOf, liveRate, Scope, draw12, LEADS, LEAD_ORDER, has: s => s in GEN, TOTAL, FS };
})();
