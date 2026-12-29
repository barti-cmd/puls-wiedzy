/* Fizjologia człowieka: animowany model ciała.
   Rysunek jest funkcją czasu i stanu (tak jak przekrój serca w zakładce EKG), więc działa zwalnianie,
   zatrzymanie i przewijanie. Warstwy: sylwetka i skóra, narządy, drzewo naczyniowe, krople krwi, podpisy.
   Krew rysuje się na płótnie pod spodem? Nie — tu wystarczy jedna ścieżka na łożysko (setki kropek w jednym „d”),
   bo kropli jest mniej niż w sercu, a dzięki temu wszystko zostaje w SVG i skaluje się ostro. */
(() => {
const { clamp, ramp, ease, lerp } = window.PHYSIO;
const f1 = n => n.toFixed(1);
const tx = s => window.I18N ? I18N.tx(s) : s;

/* ---------- geometria: sylwetka 420 x 880, oś ciała x = 210 ---------- */
/* Płótno jest szersze niż sylwetka (viewBox zaczyna się od -48 i ma 516 szerokości),
   bo podpisy stanu wychodzą poza obrys ciała na obie strony i inaczej byłyby ucinane. */
/* prawa strona pacjenta jest po lewej stronie patrzącego (jak na rysunku anatomicznym) */
const MID = 210;
const mirror = s => `${s}<g transform="translate(420 0) scale(-1 1)">${s}</g>`;

const SIL = {
  head: "M210 20C186 20 168 40 166 70C164 92 170 106 179 117C183 130 183 142 181 154H239C237 142 237 130 241 117C250 106 256 92 254 70C252 40 234 20 210 20Z",
  torso: "M174 154C156 158 138 166 128 182C120 196 118 216 120 240C122 262 124 286 124 310C124 340 128 364 134 386C140 410 144 436 146 462C148 484 150 500 152 512H268C270 500 272 484 274 462C276 436 280 410 286 386C292 364 296 340 296 310C296 286 298 262 300 240C302 216 300 196 292 182C282 166 264 158 246 154Z",
  armL: "M128 184C112 192 102 210 100 234C98 266 95 310 92 356C89 400 86 450 84 500L108 504C113 452 117 402 121 358C125 312 131 268 134 240Z",
  legL: "M152 512C148 556 146 604 146 652C146 702 144 760 140 830L170 832C176 762 182 704 186 654C190 606 194 556 198 514Z",
  hand: "M84 500C76 514 74 534 82 548C90 558 104 556 108 542C112 526 112 512 108 504Z",
  foot: "M140 830C132 846 130 858 142 864H174C182 856 176 842 170 832Z",
};
/* narządy: [ścieżka, klasa, środek x, środek y, nazwa] — środek służy do podpisów i do pulsowania.
   Kolejność kluczy wyznacza kolejność rysowania: nerki leżą zaotrzewnowo, więc idą przed jelitami. */
const ORG = {
  brain: ["M210 36C194 36 181 48 179 66C177 80 182 91 190 97C195 101 202 103 210 103C218 103 225 101 230 97C238 91 243 80 241 66C239 48 226 36 210 36Z", "pb-brain", 210, 70, "mózg"],
  lungR: ["M188 192C168 194 152 212 147 240C142 268 143 304 150 326C154 338 164 342 176 340L196 338C199 320 200 300 200 276L199 206C197 196 194 192 188 192Z", "pb-lung", 172, 268, "płuco prawe"],
  lungL: ["M232 192C252 194 268 212 273 240C278 268 277 304 270 326C266 338 256 342 244 340L236 338C230 326 232 312 236 300C230 292 224 288 221 280L221 206C223 196 226 192 232 192Z", "pb-lung", 252, 262, "płuco lewe"],
  heart: ["M212 254C204 246 192 246 186 256C180 266 182 282 190 296C198 310 210 324 222 334C232 326 244 312 250 298C256 284 256 268 249 258C242 248 230 248 222 256L217 261Z", "pb-heart", 218, 294, "serce"],
  liver: ["M136 348C131 360 132 380 140 392C150 404 170 410 190 408C204 406 212 398 214 386C216 374 212 362 204 354C192 344 160 340 136 348Z", "pb-liver", 172, 376, "wątroba"],
  kidR: ["M152 392C143 394 139 406 140 418C141 430 147 440 155 440C163 439 166 428 165 415C164 402 160 392 152 392Z", "pb-kid", 152, 416, "nerka prawa"],
  kidL: ["M268 386C277 388 281 400 280 412C279 424 273 434 265 434C257 433 254 422 255 409C256 396 260 386 268 386Z", "pb-kid", 268, 410, "nerka lewa"],
  gut: ["M166 416C158 426 156 442 160 455C166 470 184 480 210 480C236 480 254 470 260 455C264 442 262 426 254 416C244 406 228 402 210 402C192 402 176 406 166 416Z", "pb-gut", 210, 441, "jelita"],
  musL: ["M154 520C150 560 148 604 148 648C148 694 146 740 142 800L168 802C174 742 180 696 184 650C188 606 192 560 196 522Z", "pb-mus", 164, 660, "mięśnie"],
};
/* przepona: krzywa, która opada przy wdechu */
const diaph = u => { const d = 18 * u; return `M132 ${338 + d}C156 ${358 + d * .7} 192 ${366 + d * .6} 210 ${366 + d * .6}C228 ${366 + d * .6} 264 ${358 + d * .7} 288 ${338 + d}`; };

/* ---------- drzewo naczyniowe ---------- */
/* [ścieżka, szerokość, klasa] — tętnice czerwone, żyły niebieskie */
const VES = [
  /* [ścieżka, szerokość, klasa, głęboko?] — „głęboko” znaczy: rysowane pod narządami,
     bo aorta zstępująca i żyła główna biegną za sercem i za jelitami */
  ["M213 266C216 256 219 248 219 238C219 232 214 228 208 226", 9, "pb-art"],                                 // opuszka i łuk aorty
  ["M208 226C204 198 202 172 202 146", 7, "pb-art"],                                                          // tętnica szyjna wspólna (kończy się u podstawy czaszki)
  ["M220 244C223 292 222 342 220 386", 9, "pb-art", 1],                                                       // aorta piersiowa: za sercem
  ["M220 380C218 432 217 468 216 498", 9, "pb-art"],                                                          // aorta brzuszna
  ["M216 498C210 510 199 518 189 524", 7, "pb-art"], ["M216 498C223 510 234 518 244 524", 7, "pb-art"],        // tętnice biodrowe
  ["M189 524C183 572 179 624 175 676C171 724 167 778 163 830", 5.5, "pb-art"],                                // tętnica udowa
  ["M221 372C236 376 252 382 264 392", 5, "pb-art"], ["M219 368C204 374 184 388 166 404", 5, "pb-art"],  // tętnice nerkowe
  ["M191 266C189 254 187 246 186 238C186 208 185 176 184 148", 7.5, "pb-ven", 1],                             // żyła główna górna i szyjna
  ["M196 352C196 406 198 454 199 498", 10, "pb-ven"],                                                          // żyła główna dolna
  ["M199 498C193 510 183 518 173 524", 7, "pb-ven"], ["M199 498C205 510 215 518 225 524", 7, "pb-ven"],
  ["M173 524C169 572 165 624 161 676C157 724 153 778 149 830", 5.5, "pb-ven"],                                // żyła udowa
  ["M203 258C192 250 180 250 170 256", 5.5, "pb-pa"], ["M224 258C234 250 244 250 254 256", 5.5, "pb-pa"],      // pień płucny
  ["M199 280C189 280 178 284 170 292", 5, "pb-pv"], ["M228 280C238 280 247 284 255 292", 5, "pb-pv"],          // żyły płucne
];

/* ---------- drogi krwi dla kropel ---------- */
/* punkty [x, y, rozrzut]; indeks 0 = wyjście z lewego serca, ostatni = powrót do prawego serca.
   Indeks „cap” mówi, na którym odcinku krew oddaje tlen (tam zmienia kolor). */
const ROUTE = {
  brain: { cap: 3, p: [[213, 300, 4], [208, 250, 4], [202, 170, 5], [200, 132, 5], [210, 74, 16], [186, 132, 5], [186, 170, 5], [188, 250, 4], [192, 316, 5]] },
  heart: { cap: 2, p: [[215, 300, 3], [230, 290, 4], [240, 306, 7], [224, 326, 7], [206, 318, 4], [200, 310, 3]] },
  gut: { cap: 3, p: [[216, 330, 4], [220, 400, 5], [216, 432, 6], [210, 444, 20], [182, 402, 12], [198, 422, 5], [198, 400, 5], [196, 364, 6]] },
  kidney: { cap: 3, p: [[218, 352, 4], [230, 364, 4], [250, 378, 5], [268, 410, 11], [244, 404, 5], [214, 400, 4], [200, 390, 4], [197, 372, 5]] },
  muscle: { cap: 3, p: [[217, 460, 5], [216, 498, 4], [189, 526, 4], [174, 660, 7], [164, 806, 6], [152, 770, 6], [169, 600, 6], [193, 512, 4], [199, 482, 5]] },
  skin: { cap: 3, p: [[214, 340, 4], [217, 420, 4], [204, 476, 6], [114, 468, 8], [103, 322, 8], [132, 212, 8], [186, 200, 6], [189, 300, 5], [192, 352, 5]] },
  pulm: { cap: 3, p: [[205, 264, 4], [190, 256, 4], [172, 260, 6], [164, 286, 14], [182, 306, 10], [202, 290, 5], [210, 280, 4]] },
};
/* interpolacja Catmulla-Roma: gładka droga przez punkty kontrolne */
const crom = (p, s) => { const n = p.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(s))), u = s - i,
  a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
  return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };

/* krople: stały zestaw na łożysko, każda z własnym rozrzutem i opóźnieniem */
const mkDrops = (n, seed) => { let q = seed; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, i) => ({ lat: rnd() * 2 - 1, lon: rnd() * 2 - 1, lag: (i + rnd() * .8) / n })); };
const DROPS = Object.fromEntries(Object.keys(ROUTE).map((k, i) => [k, mkDrops(k === "pulm" ? 16 : 11, 13 + i * 7)]));

/* ---------- podpisy ---------- */
/* [tekst, x, y, kotwica, punkt x, punkt y] */
const LAB = {
  anat: [["mózg", 96, 70, "end", 186, 74], ["płuca", 334, 214, "start", 266, 236], ["serce", 334, 302, "start", 248, 306],
    ["wątroba", 86, 380, "end", 158, 376], ["jelita", 334, 492, "start", 256, 468], ["nerki", 338, 448, "start", 278, 416],
    ["mięśnie", 92, 672, "end", 158, 672], ["skóra", 334, 392, "start", 290, 378], ["przepona", 80, 330, "end", 146, 344]],
  circ: [["aorta", 330, 222, "start", 214, 232], ["żyła główna górna", 76, 196, "end", 186, 206], ["żyła główna dolna", 74, 452, "end", 198, 460],
    ["tętnica szyjna", 318, 142, "start", 203, 148], ["pień płucny", 334, 272, "start", 252, 258], ["żyły płucne", 76, 302, "end", 174, 288],
    ["tętnice biodrowe", 330, 520, "start", 242, 522], ["naczynia włosowate", 86, 752, "end", 166, 744]],
};
/* łamanie podpisu: zachłannie, do ~15 znaków w wierszu — dłuższe linie nie mieszczą się obok sylwetki */
const split = (s, max = 15) => { const w = s.split(" "), out = []; let cur = "";
  for (const q of w) { if (!cur) cur = q; else if ((cur + " " + q).length <= max) cur += " " + q; else { out.push(cur); cur = q; } }
  if (cur) out.push(cur); return out.length ? out : [s]; };
const LH = 17;
const labelSVG = list => list.map(([s, x, y, an, px, py]) => {
  const ls = split(tx(s)), yl = py < y ? y : y + LH * (ls.length - 1);
  const d = `M${an === "end" ? x + 4 : x - 4} ${yl - 5}L${px} ${py}`;
  return `<path class="o" d="${d}"/><path d="${d}"/><circle cx="${px}" cy="${py}" r="2.8"/>` +
    ls.map((q, i) => `<text x="${x}" y="${y + LH * i}" text-anchor="${an}">${q}</text>`).join(""); }).join("");

/* ---------- rysunek ---------- */
let uid = 0;
const mount = el => {
  const id = "pb" + (++uid);
  const vs = deep => VES.filter(v => !!v[3] === deep).map(([d, w, c]) => `<path d="${d}" class="pb-v ${c}-o" stroke-width="${w + 3}"/><path d="${d}" class="pb-v ${c}" stroke-width="${w}"/>`).join("");
  const organs = Object.entries(ORG).map(([k, [d, c]]) => `<path data-o="${k}" d="${d}" class="pb-org ${c}"/>`).join("");
  el.innerHTML = `<svg class="pb-svg" viewBox="-48 0 516 880" role="img" aria-label="${tx("Model ciała człowieka: narządy, krążenie i oddychanie")}">
<defs>
<radialGradient id="${id}sk" cx=".5" cy=".3" r=".8"><stop offset="0" class="pb-s1"/><stop offset="1" class="pb-s2"/></radialGradient>
<linearGradient id="${id}lu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pb-l1"/><stop offset="1" class="pb-l2"/></linearGradient>
<filter id="${id}bl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<g data-skin>${mirror(`<path d="${SIL.armL}" class="pb-skin"/><path d="${SIL.legL}" class="pb-skin"/><path d="${SIL.hand}" class="pb-skin"/><path d="${SIL.foot}" class="pb-skin"/>`)}
<path d="${SIL.torso}" class="pb-skin"/><path d="${SIL.head}" class="pb-skin"/></g>
<g data-glow class="pb-glow" filter="url(#${id}bl)"><path d="${SIL.torso}"/><path d="${SIL.head}"/></g>
<g data-lungs>${[ORG.lungR, ORG.lungL].map(([d]) => `<path d="${d}" fill="url(#${id}lu)" class="pb-lungf"/>`).join("")}</g>
<path data-diaph class="pb-diaph" d="${diaph(0)}"/>
<g class="pb-ves">${vs(true)}</g>
<g data-organs>${organs}</g>
<g class="pb-ves">${vs(false)}</g>
<g data-drops>${Object.keys(ROUTE).map(k => `<path data-d="${k}" class="pb-drop"/>`).join("")}</g>
<g data-marks></g>
<g class="pb-labels" data-lab></g>
</svg>`;
  const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)];
  const svg = q("svg"), skin = q("[data-skin]"), glow = q("[data-glow]"), lungs = q("[data-lungs]"), dia = q("[data-diaph]");
  const orgs = Object.fromEntries(qa("[data-o]").map(n => [n.dataset.o, n]));
  const drops = Object.fromEntries(qa("[data-d]").map(n => [n.dataset.d, n]));
  const lab = q("[data-lab]"), marks = q("[data-marks]");
  let mode = "anat", showBlood = true, M = null, dim = 1, lastS = null;

  /* kolor skóry: blada przy skurczu naczyń, sina przy niskim wysyceniu, zaczerwieniona przy gorączce */
  const skinTone = S => {
    const pale = clamp(1 - S.flows.skin / 459, 0, 1), cyan = clamp((92 - S.spo2) / 18), hot = clamp((S.temp - 37.2) / 2);
    el.style.setProperty("--pb-skin", `color-mix(in srgb, #e8b796 ${Math.round(100 - pale * 34 - cyan * 30)}%, color-mix(in srgb, #7c8fb5 ${Math.round(cyan * 100)}%, #d8674f ${Math.round(hot * 100)}%))`);
    glow.style.opacity = f1(clamp(hot * .5 + clamp((S.sym - .5) / 1.2) * .2));
  };
  /* narząd świeci tym mocniej, im lepiej jest ukrwiony względem spoczynku */
  const BASE = { brain: 775, heart: 258, gut: 1277, kidR: 511, kidL: 511, lungR: 1, lungL: 1, liver: 1277, musL: 512 };
  const perf = S => {
    const map = { brain: S.flows.brain, heart: S.flows.heart, gut: S.flows.gut, liver: S.flows.gut, kidR: S.flows.kidney / 2, kidL: S.flows.kidney / 2, musL: S.flows.muscle / 2 };
    for (const [k, n] of Object.entries(orgs)) {
      if (!(k in map)) continue;
      const r = clamp(map[k] / (BASE[k] || 1), .05, 2.2);
      n.style.setProperty("--p", f1(clamp(.3 + r * .55, .12, 1)));
      n.classList.toggle("low", r < .55);
    }
  };
  const labels = m => { if (m != null) mode = m; lab.innerHTML = mode === "co" ? "" : labelSVG(LAB[mode] || []); lab.dataset.m = mode; };

  /* ---------- klatka animacji ---------- */
  const set = (t, model) => {
    const Mo = model || M; if (!Mo) return; M = Mo;
    const S = Mo.S, u = Mo.lung(t), v = Mo.vol(t), p = Mo.press(t);
    /* oddech: płuca rosną, przepona opada, klatka się unosi */
    const k = 1 + .085 * u * clamp(S.vt / 500, .5, 2.6);
    lungs.setAttribute("transform", `translate(${f1(MID * (1 - k))} ${f1(300 * (1 - k) - 4 * u)}) scale(${f1(k)})`);
    dia.setAttribute("d", diaph(u * clamp(S.vt / 500, .4, 2.4)));
    /* serce: kurczy się w rytmie objętości lewej komory */
    const hv = clamp((v - S.esv) / Math.max(6, S.edv - S.esv)), hs = lerp(.93, 1.06, hv);
    orgs.heart.setAttribute("transform", `translate(${f1(218 * (1 - hs))} ${f1(294 * (1 - hs))}) scale(${f1(hs)})`);
    /* tętnice pulsują falą, która biegnie od serca w dół */
    const pw = clamp((p - S.dia) / Math.max(6, S.sys - S.dia));
    el.style.setProperty("--pb-pulse", f1(1 + .07 * pw));
    /* krople krwi */
    if (showBlood) {
      for (const [k2, R] of Object.entries(ROUTE)) {
        const n = R.p.length - 1, flow = k2 === "pulm" ? S.co : (S.flows[k2] || S.co * .1) / 1000;
        const speed = clamp(flow / (k2 === "pulm" ? 5.1 : .5), .12, 4.2);
        let d = "";
        for (const dr of DROPS[k2]) {
          const s = ((t * speed * .42 + dr.lag) % 1) * n;
          const c = crom(R.p, s), w = c[2];
          d += `M${f1(c[0] + dr.lat * w)} ${f1(c[1] + dr.lon * w * .7)}h.01`;
        }
        drops[k2].setAttribute("d", d);
        drops[k2].style.opacity = f1(clamp(.25 + speed * .5, .2, 1) * dim);
      }
    }
    /* odcień skóry i podświetlenie narządów zależą od stanu, a nie od czasu:
       przeliczamy je przy zmianie stanu, nie w każdej klatce (zapis własności CSS wymusza przeliczenie stylów) */
    if (S !== lastS) { lastS = S; skinTone(S); perf(S); }
  };
  return {
    set, labels,
    blood(on) { showBlood = on; Object.values(drops).forEach(n => { n.style.display = on ? "" : "none"; }); },
    marks(html) { marks.innerHTML = html || ""; },
    dim(x) { dim = x; },
    el: svg,
  };
};
window.PBODY = { mount, ORG, ROUTE, LAB, labelSVG, crom, MID };
})();
