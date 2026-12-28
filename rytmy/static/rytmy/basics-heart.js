/* EKG od podstaw: wzorcowe uderzenie serca (BEAT) i animowany przekrój serca (HEART).
   Wszystko jest funkcją czasu w cyklu (ms od początku załamka P), więc działa też przewijanie kursorem. */
(() => {
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const ease = u => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

/* ---------- jedno uderzenie: 72/min, PR 160, QRS 90, QT 370 ms ---------- */
const RR = 833;
/* początek, szczyt, koniec, amplituda (mV), kierunek wektora: x w lewo pacjenta, y w dół, z do przodu */
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const WAVES = [
  ["P", 0, 50, 100, .17, unit([.5, .85, .3])],
  ["Q", 160, 173, 196, .27, unit([-.8, -.1, .8])],     // przegroda: w prawo i do przodu
  ["R", 174, 189, 211, .52, unit([.58, .45, .76])],     // koniuszek i ściana przednia
  ["R", 179, 201, 234, 1.14, unit([.7, .76, -.66])],    // ściana boczna lewej komory
  ["S", 208, 231, 250, .3, unit([-.42, -.8, -.42])],    // podstawa serca
  ["T", 340, 462, 530, .33, unit([.6, .62, .42])],
  ["U", 545, 590, 640, .035, unit([.4, .6, .7])],
];
const bump = (t, a, p, b, sharp) => { if (t <= a || t >= b) return 0; const u = t < p ? (t - a) / (p - a) : (b - t) / (b - p), c = (1 - Math.cos(Math.PI * u)) / 2; return sharp ? .45 * u + .55 * c : c; };
const cyc = t => ((t % RR) + RR) % RR;
const vec = t => { t = cyc(t); const o = [0, 0, 0]; for (const [n, a, p, b, A, d] of WAVES) { const k = A * bump(t, a, p, b, n === "Q" || n === "R" || n === "S"); if (k) for (let i = 0; i < 3; i++) o[i] += k * d[i]; } return o; };
const ax = d => [Math.cos(d * Math.PI / 180), Math.sin(d * Math.PI / 180)];
const limb = d => { const [x, y] = ax(d); return [x, y, 0, 1]; }, chest = (d, g) => { const [x, z] = ax(d); return [x, .12, z, g]; };
const AXES = { I: limb(0), II: limb(60), III: limb(120), aVR: limb(-150), aVL: limb(-30), aVF: limb(90), V1: chest(115, 1.3), V2: chest(95, 1.7), V3: chest(76, 1.8), V4: chest(56, 1.75), V5: chest(32, 1.45), V6: chest(8, 1.1) };
const lead = (name, t) => { const v = vec(t), a = AXES[name]; return (v[0] * a[0] + v[1] * a[1] + v[2] * a[2]) * a[3]; };

/* ---------- mechanika: objętość, zastawki, skurcz ---------- */
const MECH = { atria: [60, 170], iso: [205, 255], eject: [255, 545], relax: [545, 625], fill: [625, 760], s1: 205, s2: 545 };
const atrial = t => { t = cyc(t); return t < 145 ? ease(ramp(t, 55, 145)) : 1 - ease(ramp(t, 145, 250)); };
/* 0 = komora pełna, 1 = koniec wyrzutu */
const volume = t => {
  t = cyc(t);
  if (t < 60) return lerp(.24, .2, t / 60);
  if (t < 170) return .2 * (1 - ease(ramp(t, 60, 170)));
  if (t < 255) return 0;
  if (t < 545) { const u = ramp(t, 255, 545); return 1 - Math.pow(1 - u, 1.8); }
  if (t < 625) return 1;
  if (t < 760) return lerp(1, .3, ease(ramp(t, 625, 760)));
  return lerp(.3, .24, ramp(t, 760, RR));
};
const avOpen = t => { t = cyc(t); if (t >= 625) return t < 700 ? ease(ramp(t, 618, 655)) : lerp(1, .55, ease(ramp(t, 700, 800))); if (t < 60) return .55; if (t < 110) return lerp(.55, .9, ease(ramp(t, 60, 110))); return .9 * (1 - ease(ramp(t, 160, 205))); };
const slOpen = t => { t = cyc(t); return t < 400 ? ease(ramp(t, 250, 285)) : 1 - ease(ramp(t, 515, 547)); };
window.BEAT = { RR, WAVES, AXES, MECH, vec, lead, cyc, atrial, volume, avOpen, slOpen };

/* ---------- rysunek ---------- */
const AVY = x => 300 - (x - 112) * .305;                       // płaszczyzna przedsionkowo-komorowa
const SEPT = [[222, 236], [224, 262], [226, 300], [234, 334], [252, 378], [274, 416], [296, 446]];
const nearSept = (x, y) => { let best = [0, 0, 1e9]; for (let i = 0; i < SEPT.length - 1; i++) { const [ax0, ay0] = SEPT[i], [bx, by] = SEPT[i + 1], dx = bx - ax0, dy = by - ay0, u = clamp(((x - ax0) * dx + (y - ay0) * dy) / (dx * dx + dy * dy)), px = ax0 + u * dx, py = ay0 + u * dy, d = Math.hypot(x - px, y - py); if (d < best[2]) best = [px, py, d]; } return best; };
const lvAxis = y => 303 + (y - 245) * .135;
/* przesunięcia punktu przy pełnym skurczu przedsionków [A] i komór [V]; role: ra, la, raE, laE, rv, lv, epi, base */
const field = (x, y, role) => {
  const d = y - AVY(x), g = ease(clamp(d >= 0 ? 1 - d / 185 : 1 + d / 120)), V = [2.2 * g, 15 * g], A = [0, 0];
  const pull = (o, cx, cy, k) => { o[0] += (cx - x) * k; o[1] += (cy - y) * k; };
  if (role === "ra" || role === "raE") pull(A, 132, 222, role === "ra" ? .25 : .13);
  if (role === "la" || role === "laE") pull(A, 320, 190, role === "la" ? .25 : .13);
  if (role === "lv") V[0] += (lvAxis(y) - x) * .4 * clamp((d + 6) / 40), V[1] -= y > 385 ? (y - 385) * .45 : 0;
  if (role === "rv") { if (d > -8) { const [sx, sy] = nearSept(x, y); const k = .36 * clamp((d + 8) / 30); V[0] += (sx - x) * k; V[1] += (sy - y) * k; } else pull(V, 226, 222, .16); }
  if (role === "epi") { const [sx, sy, sd] = nearSept(x, y), left = x < lvAxis(y) - 20 ? clamp((lvAxis(y) - 20 - x) / 60) : 0, k = .15 * left * clamp((d + 4) / 30); V[0] += (sx - x) * k * clamp(sd / 30); V[1] += (sy - y) * k * clamp(sd / 30); V[0] += (lvAxis(y) - x) * .055 * (1 - left) * clamp(d / 40); }
  return [A[0], A[1], V[0], V[1]];
};
/* ścieżka zapisana zwykłym „d”; punkty mogą mieć własną rolę po znaku @ */
const compile = (d, role) => {
  const seg = [], pts = []; let r = role;
  d.replace(/([MLCQZ])|(@\w+)|(-?[\d.]+)[ ,](-?[\d.]+)/g, (m, cmd, ro, x, y) => { if (cmd) seg.push(cmd); else if (ro) r = ro.slice(1); else { x = +x; y = +y; seg.push(pts.length); pts.push([x, y, ...field(x, y, r)]); } return ""; });
  return (a, v) => { let s = ""; for (const q of seg) { if (typeof q === "string") s += q; else { const p = pts[q]; s += (p[0] + p[2] * a + p[4] * v).toFixed(1) + " " + (p[1] + p[3] * a + p[5] * v).toFixed(1) + " "; } } return s; };
};
const S = {
  ra: ["M72 304 C54 280 42 236 50 194 C56 160 76 136 98 127 L138 124 C168 132 200 156 216 196 C224 220 224 244 216 262 L110 307 Z", "raE"],
  raIn: ["M84 296 C66 272 56 236 64 200 C70 168 86 148 104 141 L132 138 C160 146 188 166 202 200 C210 222 210 240 203 256 L112 294 Z", "ra"],
  fill: ["M232 268 L256 192 L304 160 L304 246 Z", "base"],
  la: ["M284 246 C268 226 262 196 270 170 C280 144 316 134 344 140 C372 148 388 172 386 200 C384 214 380 222 374 226 Z", "laE"],
  laIn: ["M292 234 C278 218 274 194 281 176 C290 156 318 147 342 153 C364 160 376 178 374 200 C372 210 369 216 364 220 Z", "la"],
  mus: ["M98 300 C90 346 126 394 184 426 C232 452 290 480 334 471 C386 459 416 404 416 340 C416 290 404 246 380 212 L366 224 L286 242 L240 256 C240 236 250 218 262 203 L214 180 C196 204 184 234 186 268 L112 300 Z", "epi"],
  rv: ["M120 304 C116 338 146 374 198 401 C234 419 268 434 294 443 C272 408 248 370 236 330 C226 300 223 276 226 254 C228 236 238 218 250 205 L223 190 C206 210 198 238 200 266 Z", "rv"],
  lv: ["M250 262 C252 304 280 364 313 412 C321 424 335 424 343 412 C371 372 386 316 374 262 C372 246 367 236 361 229 L290 246 Z", "lv"],
  papR: ["M176 392 C184 376 190 364 200 356 C208 366 208 384 206 406 Z", "rv"],
  papL1: ["M296 388 C294 366 298 350 306 340 C314 352 318 372 316 396 Z", "lv"],
  papL2: ["M374 352 C360 344 352 332 349 320 C360 316 372 318 380 324 Z", "lv"],
  aorta: ["M266 248 C262 214 216 176 206 128 C196 66 246 34 290 60 C318 78 324 112 320 160", "base"],
  trunk: ["M236 196 C248 170 262 150 286 136 C312 122 352 116 412 110", "base"],
  /* układ przewodzący */
  inter1: ["M127 152 C160 168 186 198 197 247", "raE"], inter2: ["M127 152 C96 176 72 226 92 270 C126 286 170 274 197 247", "raE"], bach: ["M127 152 C176 126 230 128 276 160 C286 168 300 176 316 172", "base"],
  his: ["M200 250 C212 256 226 262 236 278", "base"],
  rbb: ["M236 278 C238 306 250 344 270 384 C280 402 290 420 300 434", "base"], rbb2: ["M262 366 C240 372 218 380 196 384", "rv"],
  lbb: ["M236 278 C246 282 247 292 252 308 C262 342 284 378 308 412", "lv"], lbb2: ["M249 296 C262 304 274 330 296 352", "lv"],
  purR: ["M300 434 C262 428 214 410 184 392 C152 372 128 346 122 316", "rv"], purL: ["M308 412 C322 432 338 428 350 410 C374 374 388 326 380 276", "lv"], purL2: ["M352 407 C360 392 362 378 358 366", "lv"],
};
const HINGE = {   // zastawki: zawias, płatek zamknięty (punkt pośredni, brzeg), płatek otwarty
  tri: [[[118, 300], [142, 304, 160, 296], [130, 316, 142, 340]], [[208, 265], [184, 288, 163, 296], [206, 290, 196, 322]]],
  mit: [[[289, 245], [306, 262, 325, 257], [296, 264, 306, 296]], [[364, 226], [346, 252, 327, 257], [364, 248, 352, 286]]],
  aor: [[[243, 254], [252, 262, 263, 243], [237, 238, 240, 220]], [[285, 241], [276, 254, 264, 243], [276, 224, 264, 206]]],
  pul: [[[215, 183], [226, 200, 239, 186], [218, 170, 230, 158]], [[260, 203], [246, 208, 240, 187], [260, 190, 268, 178]]],
};
const CHORD = { tri: [[200, 357, "rv"], [201, 357, "rv"]], mit: [[306, 341, "lv"], [350, 320, "lv"]] };

/* droga krwi: punkty kontrolne i promień rozrzutu; s całkowite = przystanek (żyła, przedsionek, komora, tętnica, wyjście) */
const ROUTE = {
  r1: [[117, 4, 10], [118, 90, 9], [130, 206, 34], [163, 276, 15], [196, 344, 26], [218, 262, 9], [238, 190, 11], [274, 144, 10], [404, 111, 8]],
  r2: [[92, 450, 10], [92, 350, 9], [128, 232, 34], [163, 276, 15], [206, 352, 26], [218, 262, 9], [238, 190, 11], [274, 144, 10], [404, 111, 8]],
  l1: [[440, 160, 6], [392, 168, 6], [324, 188, 24], [326, 244, 15], [326, 326, 26], [274, 268, 9], [250, 212, 10], [211, 104, 7], [214, 6, 3]],
  l2: [[440, 200, 6], [392, 198, 6], [322, 196, 24], [326, 244, 15], [330, 340, 26], [274, 268, 9], [250, 212, 10], [205, 118, 11], [247, 1, 4]],
};
const crom = (p, s) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(s)), u = s - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
const drops = (() => { let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; const mk = r => Array.from({ length: 15 }, (_, i) => ({ r: r[i % 2], lat: rnd() * 2 - 1, lon: rnd() * 2 - 1, lag: ((i * 7) % 15 + rnd()) / 15, kick: i % 5 === 4 })); return { r: mk(["r1", "r2"]), l: mk(["l1", "l2"]) }; })();
/* pozycja kropli na drodze (0–8) po czasie od wejścia; krople przechodzą zastawki tylko wtedy, gdy są otwarte */
const journey = (ms, p) => {
  const L = p.lag * 60, far = 5.6 + 1.25 * p.lag;
  if (ms < 375) return 2 * Math.pow(ramp(ms, 0, 375), .8);                      // żyła -> przedsionek (skurcz komór)
  const t = ms + 250;                                                            // czas w cyklu startowym (P = 0)
  const go = p.kick ? ramp(t, RR + 62, RR + 150 + L * .3) : ramp(t, 628, 690 + L);
  if (t < RR + 255) return 2 + 2 * ease(go);                                    // przedsionek -> komora (napełnianie albo skurcz przedsionków)
  if (t < 2 * RR + 255) return 4 + (far - 4) * (1 - Math.pow(1 - ramp(t, RR + 256, RR + 470), 2)) + .25 * ramp(t, RR + 545, 2 * RR + 255);   // wyrzut
  return far + .25 + (8 - far - .25) * ramp(t, 2 * RR + 256, 2 * RR + 400);
};
const LIFE = 2 * RR + 160;

let uid = 0;
const tx = s => window.I18N ? I18N.tx(s) : s;
/* rysunek serca: definicje, warstwa dolna (mięsień i jamy) i górna (zastawki, krew, układ przewodzący).
   act = false pomija gradientową falę pobudzenia (symulator patologii rysuje własną między warstwami) */
const art = (id, act = true) => {
    const tube = (n, w, c) => `<path data-p="${n}" class="hb-t ${c}-o" stroke-width="${w + 4}"/><path data-p="${n}" class="hb-t ${c}" stroke-width="${w}"/><path data-p="${n}" class="hb-t hb-shine" stroke-width="${(w * .3).toFixed(1)}"/>`;
    const pipe = (d, w, c) => `<path d="${d}" class="hb-t ${c}-o" stroke-width="${w + 4}"/><path d="${d}" class="hb-t ${c}" stroke-width="${w}"/>`;
    const cap = (x, y, rx, ry, a, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" class="hb-cap ${c}"/>`;
    const con = (n, c = "") => `<path data-p="${n}" class="hb-con ${c}"/><path data-p="${n}" data-i="${n}" class="hb-imp ${c}" pathLength="100"/>`;
    const wave = (n, g, k) => act ? `<path data-p="${n}" fill="url(#${id}${g})" data-act="${k}"/>` : "";
    return { defs: `<defs>
<radialGradient id="${id}ra" gradientUnits="userSpaceOnUse" cx="127" cy="152" r="1"><stop offset="0" class="hb-g1"/><stop offset=".86" class="hb-g1"/><stop offset=".95" class="hb-g2"/><stop offset="1" class="hb-g0"/></radialGradient>
<radialGradient id="${id}ve" gradientUnits="userSpaceOnUse" cx="272" cy="352" r="1"><stop offset="0" class="hb-g1"/><stop offset=".8" class="hb-g1"/><stop offset=".94" class="hb-g2"/><stop offset="1" class="hb-g0"/></radialGradient>
<radialGradient id="${id}rp" gradientUnits="userSpaceOnUse" cx="356" cy="492" r="300"><stop offset="0" class="hb-g0"/><stop offset="0" class="hb-g0" data-s0/><stop offset="0" class="hb-g1" data-s1/><stop offset="1" class="hb-g1"/></radialGradient>
<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="hb-m1"/><stop offset="1" class="hb-m2"/></linearGradient>
<radialGradient id="${id}b" cx=".42" cy=".36" r=".8"><stop offset="0" class="hb-b1"/><stop offset="1" class="hb-b2"/></radialGradient>
<radialGradient id="${id}r" cx=".5" cy=".3" r=".85"><stop offset="0" class="hb-r1"/><stop offset="1" class="hb-r2"/></radialGradient>
<linearGradient id="${id}f1" gradientUnits="userSpaceOnUse" x1="0" y1="140" x2="0" y2="186"><stop offset="0" class="hb-f1"/><stop offset="1" class="hb-f0"/></linearGradient>
<linearGradient id="${id}f2" gradientUnits="userSpaceOnUse" x1="0" y1="296" x2="0" y2="256"><stop offset="0" class="hb-f1"/><stop offset="1" class="hb-f0"/></linearGradient>
<linearGradient id="${id}f3" gradientUnits="userSpaceOnUse" x1="374" y1="0" x2="344" y2="0"><stop offset="0" class="hb-f3"/><stop offset="1" class="hb-f2"/></linearGradient>
<filter id="${id}gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3.2"/></filter>
</defs>`, low: `<g class="hb-back">${pipe("M4 180 H92", 17, "hb-ve")}${pipe("M10 210 H92", 17, "hb-ve")}${cap(4, 180, 3.5, 8.5, 0, "hb-ve")}${cap(10, 210, 3.5, 8.5, 0, "hb-ve")}${pipe("M276 142 C210 128 124 128 22 144", 27, "hb-pa")}${cap(22, 144, 5, 13.5, -8, "hb-pa")}</g>
<path data-p="fill" fill="url(#${id}m)"/><g>${pipe("M222 70 L211 10", 14, "hb-ao")}${pipe("M248 52 L247 4", 13, "hb-ao")}${pipe("M280 58 L291 8", 13, "hb-ao")}${cap(211, 10, 7, 3, -9, "hb-ao")}${cap(247, 4, 6.5, 3, 0, "hb-ao")}${cap(291, 8, 6.5, 3, 11, "hb-ao")}${tube("aorta", 38, "hb-ao")}<path d="M224 68 L216 28 M248 56 L247.5 22 M278 62 L286 28" class="hb-t hb-ao" stroke-width="13.5"/></g>
<g>${pipe("M362 170 L436 158", 17, "hb-ve")}${pipe("M362 198 L438 200", 17, "hb-ve")}${cap(436, 158, 3.5, 8.5, -9, "hb-ve")}${cap(438, 200, 3.5, 8.5, 2, "hb-ve")}</g>
<path data-p="la" class="hb-mus" fill="url(#${id}m)"/>${wave("la", "ra", "a")}<path data-p="laIn" class="hb-lum r" fill="url(#${id}r)"/>
<path d="M342 173.5 L380 167 M342 198 L382 198.5" fill="none" stroke="url(#${id}f3)" stroke-width="16"/>
${pipe("M92 286 V452", 32, "hb-vc")}${cap(92, 452, 16, 5, 0, "hb-vc")}${pipe("M117 2 V150", 34, "hb-vc")}${cap(117, 2, 17, 5, 0, "hb-vc")}
<path data-p="ra" class="hb-mus" fill="url(#${id}m)"/>${wave("ra", "ra", "a")}<path data-p="raIn" class="hb-lum b" fill="url(#${id}b)"/>
<rect x="100.5" y="116" width="33" height="70" fill="url(#${id}f1)"/><rect x="76.5" y="256" width="31" height="72" fill="url(#${id}f2)"/>
<path data-p="mus" class="hb-mus" fill="url(#${id}m)"/>${wave("mus", "ve", "v")}
<path data-p="rv" class="hb-lum b" fill="url(#${id}b)"/><path data-p="lv" class="hb-lum r" fill="url(#${id}r)"/>`, top: `<g class="hb-pap"><path data-p="papR"/><path data-p="papL1"/><path data-p="papL2"/></g>
<path class="hb-chord" data-ch/>
<g data-v="aor"><path class="hb-valve o"/><path class="hb-valve"/></g>
${tube("trunk", 34, "hb-pa")}${cap(412, 110, 5, 17, -6, "hb-pa")}
<path class="hb-drop b" data-d="r"/><path class="hb-drop r" data-d="l"/>
<g data-v="pul"><path class="hb-valve o"/><path class="hb-valve"/></g>
<g data-v="tri"><path class="hb-valve o"/><path class="hb-valve"/></g><g data-v="mit"><path class="hb-valve o"/><path class="hb-valve"/></g>
<g class="hb-sys" data-sys>${con("inter1", "thin")}${con("inter2", "thin")}${con("bach", "thin")}${con("rbb2", "thin")}${con("purR", "thin")}${con("purL", "thin")}${con("purL2", "thin")}${con("lbb2")}${con("his")}${con("rbb")}${con("lbb")}
<circle data-glow="sa" cx="127" cy="152" r="13" class="hb-glow" filter="url(#${id}gl)"/><ellipse cx="127" cy="152" rx="6" ry="8.5" transform="rotate(-20 127 152)" class="hb-node"/>
<g data-av><circle data-glow="av" cx="199" cy="249" r="13" class="hb-glow" filter="url(#${id}gl)"/><circle cx="199" cy="249" r="6.5" class="hb-node"/></g></g>
<g class="hb-vec" data-vec hidden><path class="o"/><path class="i"/></g>
<g class="hb-labels" data-lab></g>` };
};
/* podpisy: [tekst, x, y pierwszej linii, kotwica, punkt wskazywany x, y]; dłuższe dzielą się na linie (po przetłumaczeniu) */
const LAB = {
  anat: [["prawy przedsionek", 132, 206, "in"], ["lewy przedsionek", 322, 186, "in"], ["prawa komora", 172, 336, "in"], ["lewa komora", 330, 306, "in"],
    ["żyła główna górna", 78, 28, "end", 106, 36], ["aorta", 344, 56, "start", 312, 74], ["pień płucny", 388, 84, "start", 366, 106], ["żyły płucne", 400, 232, "start", 418, 210], ["żyła główna dolna", 54, 420, "end", 80, 428],
    ["zastawka trójdzielna", 36, 336, "end", 122, 305], ["zastawka mitralna", 414, 266, "start", 358, 238], ["przegroda", 214, 482, "middle", 262, 366]],
  sys: [["węzeł zatokowy", 30, 104, "end", 120, 149], ["pęczek Bachmanna", 344, 60, "start", 246, 146], ["węzeł AV", 24, 330, "end", 193, 253], ["pęczek Hisa", 420, 246, "start", 226, 266], ["prawa odnoga", 56, 392, "end", 256, 358], ["lewa odnoga", 424, 300, "start", 260, 330], ["włókna Purkinjego", 404, 462, "start", 352, 408]],
};
const ONE = ["aorta", "pień płucny", "żyły płucne", "przegroda", "pęczek Bachmanna", "węzeł AV"];
const split = s => { const w = s.split(" "); if (w.length < 2) return [s]; let b = null; for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(" "), w.slice(i).join(" ")], d = Math.abs(p[0].length - p[1].length); if (!b || d < b.d) b = { p, d }; } return b.p; };
const labelSVG = list => list.map(([s, x, y, an, px, py]) => {
  const t0 = tx(s), wide = a => an === "start" && a.some(q => x + q.length * 6.6 > 478);   // prawa krawędź rysunku: 482
  let ls = ONE.includes(s) && !wide([t0]) ? [t0] : split(t0);
  if (wide(ls)) ls = t0.split(" ");
  if (ONE.includes(s) && an === "start" && py > y) y -= 15 * (ls.length - 1);   // podpis nad naczyniem rośnie w górę
  const yl = py < y ? y : y + 15 * (ls.length - 1), inn = an === "in", t = ls.map((q, i) => `<text x="${x}" y="${y + 15 * i}" text-anchor="${inn ? "middle" : an}"${inn ? ' class="in"' : ""}>${q}</text>`).join("");
  const d = `M${an === "end" ? x + 4 : an === "start" ? x - 4 : x} ${an === "middle" ? y - 13 : yl - 4}L${px} ${py}`;
  return (inn ? "" : `<path class="o" d="${d}"/><path d="${d}"/><circle cx="${px}" cy="${py}" r="2.4"/>`) + t; }).join("");
window.HEART = {
  geo: { S, HINGE, CHORD, ROUTE, SEPT, AVY, field, nearSept, crom, drops, art, labelSVG, LAB },
  mount(el) {
    const id = "h" + (++uid), P = Object.fromEntries(Object.entries(S).map(([k, [d, r]]) => [k, compile(d, r)])), A = art(id);
    el.innerHTML = `<svg class="hb-svg" viewBox="-42 -8 524 498" role="img" aria-label="${tx("Przekrój serca: przedsionki, komory, zastawki i układ przewodzący")}">${A.defs}${A.low}${A.top}</svg>`;
    const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)];
    const paths = qa("[data-p]").map(n => [n, n.dataset.p]), gA = q(`#${id}ra`), gV = q(`#${id}ve`), gR = q(`#${id}rp`), actA = qa('[data-act="a"]'), actV = q('[data-act="v"]');
    const valves = Object.entries(HINGE).map(([k, ls]) => { const mv = (x, y, r = "base") => { const f = field(x, y, r); return (a, v) => [x + f[0] * a + f[2] * v, y + f[1] * a + f[3] * v]; };
      return { k, el: qa(`[data-v="${k}"] path`), ls: ls.map(([h, c, o]) => ({ h: mv(...h), c1: mv(c[0], c[1]), c2: mv(c[2], c[3]), o1: mv(o[0], o[1]), o2: mv(o[2], o[3]) })) }; });
    const chords = Object.entries(CHORD).flatMap(([k, ps]) => ps.map(([x, y, r], i) => { const f = field(x, y, r); return { k, i, p: (a, v) => [x + f[0] * a + f[2] * v, y + f[1] * a + f[3] * v] }; }));
    const imp = Object.fromEntries(qa("[data-i]").map(n => [n.dataset.i, n]));
    const IMP = { inter1: [0, 48], inter2: [0, 62], bach: [8, 62], his: [132, 146], rbb: [146, 168], lbb: [145, 166], lbb2: [148, 166], rbb2: [160, 176], purR: [166, 200], purL: [165, 198], purL2: [172, 190] };
    const glow = { sa: q('[data-glow="sa"]'), av: q('[data-glow="av"]') }, avG = q("[data-av]"), avF = field(199, 249, "base"), chEl = q("[data-ch]"), dR = q('[data-d="r"]'), dL = q('[data-d="l"]'), vecG = q("[data-vec]"), lab = q("[data-lab]");
    const f1 = n => n.toFixed(1);
    let showVec = false;
    /* t = ms w cyklu, n = numer uderzenia (dla kropli krwi wystarcza czas ciągły) */
    const set = abs => {
      const t = cyc(abs), a = atrial(t), v = volume(t), cache = {};
      for (const [n, k] of paths) n.setAttribute("d", cache[k] || (cache[k] = P[k](a, v)));
      // zastawki i struny ścięgniste
      const tips = {};
      for (const { k, el: ps, ls } of valves) { const o = k === "tri" || k === "mit" ? avOpen(t) : slOpen(t); let d = "";
        tips[k] = ls.map(l => { const h = l.h(a, v), c1 = l.c1(a, v), c2 = l.c2(a, v), o1 = l.o1(a, v), o2 = l.o2(a, v), m = [lerp(c1[0], o1[0], o), lerp(c1[1], o1[1], o)], e = [lerp(c2[0], o2[0], o), lerp(c2[1], o2[1], o)]; d += `M${f1(h[0])} ${f1(h[1])}Q${f1(m[0])} ${f1(m[1])} ${f1(e[0])} ${f1(e[1])}`; return [m, e]; }); ps.forEach(n => n.setAttribute("d", d)); }
      chEl.setAttribute("d", chords.map(c => { const p = c.p(a, v), [m, e] = tips[c.k][c.i]; return `M${f1(p[0])} ${f1(p[1])}L${f1(e[0])} ${f1(e[1])}M${f1(p[0])} ${f1(p[1])}L${f1((m[0] + e[0]) / 2)} ${f1((m[1] + e[1]) / 2)}`; }).join(""));
      // fala pobudzenia: przedsionki od węzła zatokowego, komory od przegrody; repolaryzacja komór od koniuszka
      const ra = ramp(t, 0, 100), aOut = 1 - ramp(t, 175, 290);
      gA.setAttribute("r", Math.max(1, 275 * ra)); actA.forEach(n => n.setAttribute("opacity", ra > 0 ? f1(aOut) : 0));
      const rv = ramp(t, 160, 250), rp = ramp(t, 372, 530);
      gV.setAttribute("r", Math.max(1, 235 * Math.pow(rv, .85)));
      if (rp > 0) { const s = ease(rp) * 1.12; q("[data-s0]").setAttribute("offset", clamp(s - .16)); q("[data-s1]").setAttribute("offset", clamp(s)); }
      actV.setAttribute("fill", `url(#${id}${rp > 0 ? "rp" : "ve"})`); actV.setAttribute("opacity", rv > 0 && rp < 1 ? 1 : 0);
      // układ przewodzący
      for (const [k, [t0, t1]] of Object.entries(IMP)) { const u = ramp(t, t0, t1), off = ramp(t, t1 + 30, t1 + 130); imp[k].style.strokeDasharray = `${f1(u * 100)} 200`; imp[k].style.opacity = u > 0 ? f1(1 - off) : 0; }
      glow.sa.style.opacity = f1(Math.max(1 - ramp(t, 20, 110), ramp(t, RR - 60, RR - 5)) * (t < 200 || t > 600 ? 1 : 0));
      glow.av.style.opacity = f1(ramp(t, 45, 70) * (1 - ramp(t, 135, 200)));
      avG.setAttribute("transform", `translate(${f1(avF[0] * a + avF[2] * v)} ${f1(avF[1] * a + avF[3] * v)})`);
      // krew
      for (const [side, node] of [["r", dR], ["l", dL]]) { let d = "";
        for (const p of drops[side]) for (let k = 0; k < 3; k++) { const age = (((abs - 250) % RR) + RR) % RR + k * RR, late = p.lag * 200; if (age > LIFE || age < late) continue; const s = journey(age < 375 ? (age - late) * 375 / (375 - late) : age, p); if (s >= 7.98) continue;
          const c = crom(ROUTE[p.r], s), w = 1 - .45 * v * (s > 3 && s < 5 ? 1 : 0), yy = c[1] + p.lon * c[2] * w * (s > 1.4 && s < 4.6 ? 1 : .5); d += `M${f1(c[0] + p.lat * c[2] * w)} ${f1(yy)}h.01`; }
        node.setAttribute("d", d); }
      // wektor elektryczny (płaszczyzna czołowa)
      if (showVec) { const V = vec(t), L = Math.hypot(V[0], V[1]), at = t < 130, k = at ? 300 : t > 300 ? 230 : 92, x0 = at ? 206 : 268, y0 = at ? 206 : 318, x1 = x0 + V[0] * k, y1 = y0 + V[1] * k, len = L * k;
        if (len < 7) vecG.setAttribute("hidden", ""); else { vecG.removeAttribute("hidden"); const ux = V[0] / L, uy = V[1] / L, h = Math.min(15, len * .5), w = h * .55, bx = x1 - ux * h, by = y1 - uy * h, d = `M${f1(x0)} ${f1(y0)}L${f1(bx)} ${f1(by)}M${f1(x1)} ${f1(y1)}L${f1(bx - uy * w)} ${f1(by + ux * w)}L${f1(bx + uy * w)} ${f1(by - ux * w)}Z`; [...vecG.children].forEach(n => n.setAttribute("d", d)); } }
    };
    let mode = "";
    const labels = m => { if (m != null) mode = m; lab.innerHTML = labelSVG(LAB[mode] || []); };
    if (!window.I18N) document.addEventListener("DOMContentLoaded", () => labels());
    return { set, labels, vector(on) { showVec = on; if (!on) vecG.setAttribute("hidden", ""); }, blood(on) { dR.style.display = dL.style.display = on ? "" : "none"; } };
  },
};
})();
