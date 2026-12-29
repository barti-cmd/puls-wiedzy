/* Fizjologia człowieka: model krążeniowo-oddechowo-metaboliczny.
   Liczby na ekranie nie są wpisane na sztywno. Każdy stan zmienia tylko kilka wielkości pierwotnych
   (objętość krwi, kurczliwość, opór, wentylację, przeciek, metabolizm), a reszta wynika z równań:
   1) serce: krzywa Franka-Starlinga, objętość późnorozkurczowa, objętość wyrzutowa,
   2) naczynia: model Windkessela (ciśnienie tętnicze jako funkcja czasu), opór obwodowy,
   3) płuca: wentylacja pęcherzykowa, równanie gazu pęcherzykowego, przeciek, krzywa dysocjacji hemoglobiny,
   4) transport tlenu: zawartość tlenu, podaż (DO2), zużycie (VO2), zasada Ficka, wysycenie krwi żylnej,
   5) odruchy: z baroreceptorów (ciśnienie → częstość, opór, kurczliwość, żyły) i z chemoreceptorów (CO2 i O2 → oddech).
   Stan ustalony liczy iteracja punktu stałego: odruchy i krążenie dochodzą do równowagi (solve).
   Wartości odniesienia dla dorosłego 70 kg: tętno 72/min, wyrzut 70 ml, rzut 5 l/min, ciśnienie 120/80 (średnie 93),
   hemoglobina 15 g/dl, zawartość tlenu 20 ml/dl, podaż 1000 ml/min, zużycie 250 ml/min, wysycenie żylne 75%,
   oddech 12/min po 500 ml, przestrzeń martwa 150 ml, pęcherzykowa 4,2 l/min, PaCO2 40 mmHg, PaO2 95 mmHg.
   Model jest uproszczony i służy do nauki, nie do oceny pacjenta. */
(() => {
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const ease = u => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;
const hump = (t, a, p, b) => t <= a || t >= b ? 0 : ease(t < p ? (t - a) / (p - a) : (b - t) / (b - p));
const TAU = 2 * Math.PI;

/* ---------- wartości odniesienia (zdrowy dorosły, 70 kg, w spoczynku) ---------- */
const REF = {
  kg: 70, vol: 5000,          // ml krwi krążącej
  hr: 72, contr: 1, svr: 1, ven: 1,
  hb: 15, fio2: .2095, patm: 760,
  vo2: 250, rq: .82,          // ml O2/min, współczynnik oddechowy
  vt: 500, vd: 150, rr: 12,
  shunt: .03,                 // fizjologiczny przeciek (żyły Tebezjusza, oskrzelowe)
  temp: 36.6, glu: 90, ph: 7.4, lac: 1,
  edvMax: 150, esvMin: 16,    // granice objętości lewej komory (ml)
};
/* rozdział rzutu serca w spoczynku: udział i masa narządu (do przeliczeń na 100 g) */
const BEDS = {
  brain: { n: "mózg", f: .15, keep: .96, g: 1400 },
  heart: { n: "serce", f: .05, keep: 1, g: 300 },
  gut: { n: "wątroba i jelita", f: .25, keep: .22, g: 2500 },
  kidney: { n: "nerki", f: .20, keep: .18, g: 300 },
  muscle: { n: "mięśnie", f: .20, keep: .4, g: 30000 },
  skin: { n: "skóra", f: .09, keep: .12, g: 3000 },
  rest: { n: "pozostałe", f: .06, keep: .4, g: 0 },
};
/* keep = jak bardzo łożysko broni swojego przepływu, gdy współczulny układ zwęża naczynia
   (1 = pełna autoregulacja: mózg i serce, niskie = oddaje krew: skóra, nerki, trzewia) */

/* ---------- krzywa dysocjacji hemoglobiny ---------- */
/* Severinghaus 1979: wysycenie z prężności tlenu (standardowe pH 7,40 i 37 °C) */
const satOf = p => { if (p <= 0) return 0; const x = Math.max(.01, p); return 1 / (23400 / (x * x * x + 150 * x) + 1); };
/* odwrotnie: prężność z wysycenia (bisekcja, bo wzór jest niewymierny) */
const po2Of = s => { let lo = 0, hi = 700; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; satOf(m) < s ? lo = m : hi = m; } return (lo + hi) / 2; };
/* przesunięcie krzywej (efekt Bohra): pH, temperatura, CO2 i 2,3-BPG zmieniają P50.
   Severinghaus: log P50 rośnie o 0,48 na jednostkę spadku pH i o 0,024 na stopień wzrostu temperatury. */
const shift = (ph, temp, bpg = 1) => Math.pow(10, .48 * (REF.ph - ph) + .024 * (temp - 37) + .18 * (bpg - 1));
/* Tlenek węgla nie tylko zajmuje hemoglobinę: krzywa pozostałej przesuwa się w lewo
   (Roughton i Darling, Am J Physiol 1944), więc tkankom trudniej odebrać tlen i właśnie dlatego
   zatrucie jest groźniejsze niż niedokrwistość o tej samej pojemności tlenowej.
   Przybliżamy to obniżeniem P50 o połowę udziału karboksyhemoglobiny: oddaje kierunek i rząd
   wielkości zjawiska, nie jest dopasowaniem do danych pomiarowych. */
const coShift = co => 1 - .5 * clamp(co || 0, 0, .8);
const sat = (p, ph = REF.ph, temp = 37, bpg = 1, co = 0) => {
  const s = satOf(p / (shift(ph, temp, bpg) * coShift(co)));
  return co > 0 ? s * (1 - co) : s;   // tlenek węgla zajmuje część hemoglobiny
};
/* zawartość tlenu we krwi (ml O2 na 100 ml krwi): związany z hemoglobiną + rozpuszczony */
const content = (hb, s, p) => 1.34 * hb * s + .003 * p;

/* ---------- stan ustalony: iteracja punktu stałego ---------- */
/* p = zaburzenia pierwotne danego stanu; zwraca komplet liczb opisujących ustrój */
const solve = p => {
  const c = { ...REF, ...p };
  const kg = c.kg, scale = kg / REF.kg;
  /* wielkości pierwotne */
  const volFrac = c.vol / (REF.vol * scale);                 // ile zostało krwi
  const hbRel = c.hb / REF.hb;
  let hr = c.hr, svr = c.svr, contr = c.contr, ven = c.ven, rr = c.rr, vt = c.vt;
  let va = 4.2 * scale;                                       // wentylacja pęcherzykowa (l/min) — wielkość regulowana
  let sym = 0;                                                // napęd współczulny: -1 (spoczynek) … +1 (maksimum)
  const fixedHr = c.hrFixed, fixedRr = c.rrFixed;             // stany, w których rytm lub oddech nie podlega odruchom
  let st = {};
  for (let it = 0; it < 240; it++) {
    /* --- serce jako pompa --- */
    /* napełnianie: objętość krwi, napięcie żył, czas rozkurczu i podatność komory */
    const rrSec = 60 / Math.max(20, hr), fill = clamp(rrSec / .833, .3, 1.35);
    /* Tylko część krwi rozpiera naczynia i tworzy ciśnienie napełniania (objętość czynna hemodynamicznie).
       Reszta wypełnia biernie żyły. Dlatego utrata 15% krwi jest jeszcze dobrze znoszona, a 40% już nie:
       ubywa jej z puli czynnej, która jest kilkakrotnie mniejsza. Skurcz żył przesuwa krew z puli biernej do czynnej. */
    const U = c.unstr == null ? .46 : c.unstr;
    const stressed = clamp((volFrac - U / ven) / (1 - U), 0, 2.4);
    /* fill = o ile mniej krwi dopływa do lewej komory mimo prawidłowej objętości krążącej
       (zatorowość płucna: krew nie przechodzi przez płuca; tamponada: worek nie pozwala się napełnić).
       Zmniejszamy napełnianie, a nie sam wyrzut, żeby objętość późnorozkurczowa, zalegająca
       i wyrzutowa zawsze się zgadzały: EDV − ESV = SV. */
    const pre = stressed * (c.fill == null ? 1 : c.fill) * Math.pow(fill, .45) * (c.tamp ? .42 : 1);
    const edv = clamp(REF.edvMax * scale * pre * .8, 28 * scale, REF.edvMax * scale * 1.22);
    /* opróżnianie: kurczliwość i obciążenie następcze (im wyższe ciśnienie, tym trudniej wyrzucić) */
    const after = st.map ? Math.pow(clamp(st.map / 93, .55, 2.4), c.afterSens == null ? .35 : c.afterSens) : 1;
    const ef = clamp(.58 * contr * (1 + .5 * sym * (c.ino === 0 ? 0 : 1)) / after, .06, .82);
    const esv = Math.max(REF.esvMin * scale * (c.ino === 0 ? 1.6 : 1), edv * (1 - ef));
    const sv = Math.max(0, edv - esv);
    const co = hr * sv / 1000;                                 // l/min
    /* --- naczynia: średnie ciśnienie z rzutu i oporu --- */
    const rap = clamp(2 + 7 * (volFrac * ven - 1) + (c.rapAdd || 0), -2, 26);
    const map = Math.max(8, co * (17.5 / scale) * svr + rap);
    /* --- odruch z baroreceptorów --- */
    /* Błąd ciśnienia steruje współczulnym napędem. mapset = ciśnienie, którego broni odruch:
       podczas wysiłku ośrodki ruchowe przestawiają go w górę, dlatego tętno rośnie mimo wyższego ciśnienia. */
    const want = clamp(((c.mapset || 93) - map) / 26, -1, 1) * (c.baro == null ? 1 : c.baro);
    const drive = clamp(want + (c.sym || 0), -1, 1.75);
    sym += (drive - sym) * .35;
    if (!fixedHr) hr += (clamp(REF.hr * (1 + 1.02 * sym) * (c.hrMul || 1), c.hrMin || 34, c.hrMax || 200) - hr) * .35;
    if (c.svrFixed == null) svr += ((c.svr || 1) * (1 + .55 * clamp(sym, -.6, 1.6)) - svr) * .3;
    ven += ((c.ven || 1) * (1 + .18 * clamp(sym, -.6, 1.6)) - ven) * .3;
    contr += ((c.contr || 1) - contr) * .5;
    /* --- płuca: wentylacja i wymiana gazowa --- */
    const vd = c.vd * (c.vdMul || 1);
    const vo2 = c.vo2 * (1 + (c.temp - REF.temp) * .1);        // gorączka podnosi zapotrzebowanie
    const vco2 = vo2 * c.rq;
    const paco2 = clamp(.863 * vco2 / va, 12, 130);
    const pAo2 = c.fio2 * (c.patm - 47) - paco2 / c.rq;
    /* przeciek i zaburzenia stosunku wentylacji do przepływu obniżają PaO2 względem pęcherzykowego */
    const shuntF = clamp(c.shunt, 0, .7);
    const sAlv = sat(Math.max(1, pAo2), c.ph, c.temp, c.bpg, c.cohb);
    const cAlv = content(c.hb, sAlv, Math.max(1, pAo2));
    /* zawartość mieszana: część krwi omija pęcherzyki (równanie przecieku Berggrena) */
    const ero = Math.max(.02, vo2 / Math.max(.2, co * 10));    // ubytek zawartości na przejściu przez tkanki (ml/dl)
    let cao2 = (cAlv - shuntF * ero / (1 - shuntF * .999)) || cAlv;
    cao2 = clamp(cao2, .4, cAlv);
    const sao2 = clamp((cao2 - .003 * pAo2) / (1.34 * c.hb), .05, 1);
    /* prężność z wysycenia: najpierw wracamy do wysycenia wolnej hemoglobiny, potem cofamy przesunięcie krzywej */
    const po2From = sx => po2Of(clamp(sx / (1 - (c.cohb || 0)), .01, .995)) * shift(c.ph, c.temp, c.bpg) * coShift(c.cohb);
    const pao2 = Math.min(pAo2, po2From(sao2));
    /* --- transport tlenu: podaż, zużycie, krew żylna (zasada Ficka) --- */
    const do2 = co * cao2 * 10;                                // ml O2/min
    /* Tkanki nie wyciągną z krwi wszystkiego: oddawanie tlenu ustaje, gdy prężność w kapilarze spadnie
       do około 15 mmHg (wysycenie ~20%). To granica wyciągania, poza którą rusza metabolizm beztlenowy. */
    const cMin = content(c.hb, sat(15, c.ph, c.temp, c.bpg, c.cohb), 15);
    const used0 = Math.min(vo2, Math.max(0, (cao2 - cMin) * co * 10));
    const used = used0;
    const cvo2 = Math.max(cMin * .9, cao2 - used / Math.max(.2, co * 10));
    const svo2 = clamp((cvo2 - .003 * 40) / (1.34 * c.hb), .02, 1);
    const pvo2 = po2From(svo2);
    const er = clamp(used / Math.max(1, do2), 0, 1);
    /* niedobór tlenu → metabolizm beztlenowy → mleczany i kwasica */
    const debt = clamp((vo2 - used0) / Math.max(1, vo2));
    const lac = clamp(c.lac + debt * 14, .4, 20);
    const ph = c.phFixed != null ? c.phFixed : clamp(REF.ph - .09 * (lac - 1) / 4 - .008 * (paco2 - 40) + (c.phAdd || 0), 6.75, 7.65);
    /* --- odruch z chemoreceptorów: CO2 silnie, O2 dopiero poniżej ~60 mmHg --- */
    /* Regulowana jest wentylacja pęcherzykowa, bo to ona ustala PaCO2. Oddychanie płytkie i szybkie
       przy tej samej wentylacji minutowej daje mniejszą pęcherzykową, bo przestrzeń martwa zabiera stałą porcję. */
    /* co2set = prężność CO2, której broni ośrodek oddechowy. Na dużej wysokości nerki wydalają wodorowęglany,
       pH płynu mózgowo-rdzeniowego wraca do normy i próg się obniża — dlatego po aklimatyzacji PaCO2 bywa 13 mmHg. */
    /* Sterowanie oddechem ma dwie części, tak jak w ustroju: wyprzedzającą (ile CO2 produkują mięśnie)
       i sprzężenie zwrotne z chemoreceptorów (błąd prężności CO2, niedotlenienie, kwasica). Sama pętla
       zwrotna nie wystarcza: przy wysiłku wentylacja rośnie dziesięciokrotnie prawie bez wzrostu PaCO2. */
    const co2set = c.co2set || 40, gain = c.gain == null ? .5 : c.gain;
    const hypox = clamp((60 - pao2) / 30) * 1.4 * (c.hypoxGain == null ? 1 : c.hypoxGain), acid = clamp((REF.ph - ph) / .18) * 1.2;
    const vaNeed = .863 * vco2 / co2set;                       // wentylacja pęcherzykowa utrzymująca próg
    /* pobudzenie współczulne samo przyspiesza oddech: dlatego w krwotoku oddech jest szybki,
       zanim jeszcze pojawi się kwasica, a prężność CO2 bywa wtedy prawidłowa albo obniżona */
    const corr = clamp(1 + gain * (paco2 - co2set) / 4 + hypox + acid + .62 * clamp(sym, 0, 2), .1, 5);
    if (!fixedRr) {
      va += (clamp(vaNeed * corr, .08, 115 * scale) - va) * .14;   // tłumienie: bez niego pętla oscyluje
      rr = clamp(REF.rr * Math.pow(Math.max(.05, va / (4.42 * scale)), .42) * (c.rrMul || 1), c.rrMin || 6, c.rrMax || 48);
      vt = va * 1000 / rr + vd;
      const vtMax = (c.vtMax || 2600) * scale;                 // przy wysiłku objętość oddechowa sięga połowy pojemności życiowej
      if (vt > vtMax) { vt = vtMax; va = rr * (vt - vd) / 1000; }      // ograniczona podatność płuc i klatki
      if (vt < vd * 1.08) { vt = vd * 1.08; va = rr * (vt - vd) / 1000; }
    } else { rr = c.rr; vt = c.vt; va = c.vaFix != null ? c.vaFix * scale : Math.max(.05, rr * Math.max(0, vt - vd) / 1000); }
    /* --- narządy: rozdział rzutu --- */
    const flows = {}; let sum = 0;
    for (const [k, b] of Object.entries(BEDS)) {
      const squeeze = 1 - (1 - b.keep) * clamp(sym, 0, 1.6) * .8;
      const w = b.f * squeeze * ((c.beds && c.beds[k]) || 1);
      flows[k] = w; sum += w;
    }
    for (const k in flows) flows[k] = flows[k] / sum * co * 1000;   // ml/min
    /* --- nerki: filtracja zależy od przepływu przez nerkę i od ciśnienia --- */
    /* Autoregulacja trzyma filtrację na stałym poziomie między 80 a 180 mmHg, ale gdy współczulny układ
       zwęży tętniczkę doprowadzającą (wysiłek, wstrząs), przepływ nerkowy spada i filtracja razem z nim. */
    const auto = clamp((map - 45) / 35, 0, 1) * (1 - .12 * clamp((map - 180) / 60));
    const gfr = clamp(125 * auto * Math.pow(clamp(flows.kidney / (1050 * scale), .05, 1.5), .75) * (c.gfr == null ? 1 : c.gfr), 0, 170);
    /* diureza: dopiero filtrat ponad resorpcję cewkową staje się moczem (1,5 l/dobę ≈ 63 ml/h) */
    const urine = clamp((gfr - 57) * .93 * (c.urine == null ? 1 : c.urine), 0, 240);   // ml/h
    st = { hr, sv, co, edv, esv, ef, map, rap, svr, sym, ven, contr, rr, vt, vd, va, ve: rr * vt / 1000,
      cohb: c.cohb || 0,
      paco2, pAo2, pao2, sao2, cao2, do2, vo2: used, vo2need: vo2, cvo2, svo2, pvo2, er, lac, ph, debt,
      flows, gfr, urine, temp: c.temp, glu: c.glu, hb: c.hb, aa: pAo2 - pao2, shunt: shuntF, scale, c };
  }
  /* ciśnienie skurczowe i rozkurczowe: z objętości wyrzutowej i podatności tętnic (przybliżenie) */
  const camp = (c.cArt == null ? 1 : c.cArt), pp = clamp(st.sv / (1.6 * camp * st.scale) * clamp(st.hr / 72, .7, 1.5) ** -.3, 4, 95);
  st.sys = Math.round(st.map + pp * .62); st.dia = Math.round(st.map - pp * .38); st.pp = Math.round(pp);
  st.etco2 = Math.round(clamp(st.paco2 - (2 + 26 * clamp(1 - st.co / 5, 0, .95) + (c.dead || 0)), 2, 90));
  st.spo2 = Math.round(clamp(st.sao2 * 100, 30, 100));
  /* pulsoksymetr świeci dwiema długościami fali i nie odróżnia karboksyhemoglobiny od tlenowej:
     przy zatruciu tlenkiem węgla pokazuje wartość prawidłową mimo groźnego niedoboru tlenu */
  st.spo2sensor = Math.round(clamp((st.sao2 + st.cohb) * 100, 30, 100));
  st.perf = clamp(st.do2 / 1000);
  return st;
};

/* ---------- przebiegi w czasie: uderzenia serca i oddechy ---------- */
/* Model stanu ustalonego daje liczby; tu powstają z nich krzywe, które widać na pasku i w animacji.
   Wszystko jest funkcją czasu, więc działa zatrzymanie, zwalnianie i przewijanie. */
const DT = .004;
const make = (cfg, variant) => {
  const c = { ...cfg, ...variant }, p = { ...(cfg.p || {}), ...((variant && variant.p) || {}) };
  const S = solve(p);
  const span = c.span || 12;                                   // długość pętli (s)
  const hr = S.hr, rrSec = 60 / hr, br = 60 / S.rr;
  /* --- rytm serca: pętla ma całkowitą liczbę uderzeń i oddechów, żeby zapis nie skakał --- */
  const nb = Math.max(4, Math.round(span / rrSec)), nr = Math.max(1, Math.round(span / br));
  const T = nb * rrSec, bt = T / nb, brt = T / nr;
  const arr = c.arr || 0, afib = !!c.afib;                     // niemiarowość oddechowa, migotanie przedsionków
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const beats = []; let t = 0;
  for (let k = 0; t < T + 2 * bt; k++) {
    const phase = TAU * t / brt;
    const jit = afib ? (rnd() * .72 - .3) : arr * Math.sin(phase) * .14;
    const prev = beats.length ? t - beats[beats.length - 1].t : bt;
    beats.push({ t, prev, k });
    t += bt * (1 + jit);
  }
  beats.forEach((b, i) => { b.next = i + 1 < beats.length ? beats[i + 1].t - b.t : bt; if (!b.prev) b.prev = b.next; });
  /* objętość wyrzutowa pojedynczego uderzenia zależy od czasu napełniania (dlatego w migotaniu tętno bywa niepełne) */
  for (const b of beats) {
    const f = clamp(Math.pow(b.prev / bt, .55), .34, 1.3);
    b.sv = S.sv * f; b.edv = S.edv * clamp(Math.pow(b.prev / bt, .4), .4, 1.2); b.esv = b.edv - b.sv;
    b.es = b.t + .06; b.ee = b.es + Math.min(.33, .28 * clamp(Math.pow(b.prev / bt, .4), .55, 1.2)); b.re = b.ee + .07;
  }
  /* --- ciśnienie tętnicze: model Windkessela, całkowany krok po kroku --- */
  /* Jednostki trzymane konsekwentnie: ciśnienie w mm Hg, przepływ w ml/s,
     opór w mm Hg·s/ml, podatność tętnic w ml/mm Hg (u dorosłego około 1,1). */
  const N = Math.ceil((T + 2 * bt) / DT) + 2, Pr = new Float32Array(N), Vl = new Float32Array(N), Fl = new Float32Array(N);
  const coMls = Math.max(.8, S.co * 1000 / 60);
  /* Model trójelementowy: opór charakterystyczny aorty (Zc) szeregowo przed układem opór–podatność.
     Bez niego fala jest zbyt symetryczna i ciśnienie średnie wypada w połowie między skurczowym a rozkurczowym;
     u człowieka leży znacznie niżej, bo szczyt skurczowy jest krótki i ostry. */
  const Rtot = Math.max(.08, (S.map - S.rap) / coMls);
  const Zc = Math.min(Rtot * .45, .055 / Math.max(.4, S.scale));
  const Rp = Math.max(.04, Rtot - Zc), Cp = 2 * (c.p && c.p.cArt != null ? c.p.cArt : 1) * S.scale;
  const EJI = .4215;                                           // pole pod krzywą wyrzutu, żeby całka z przepływu dała objętość wyrzutową
  let P = S.map;
  /* dwa przebiegi: pierwszy rozgrzewa model, drugi zapisuje stan ustalony (inaczej na początku zapisu widać narastanie) */
  for (let pass = 0; pass < 2; pass++) {
    let j = 0, cur = null;
    for (let i = 0; i < N; i++) {
      const tt = i * DT;
      while (j < beats.length && tt >= beats[j].es) cur = beats[j++];
      let q = 0;
      if (cur && tt >= cur.es && tt <= cur.ee) {               // wyrzut: kształt zbliżony do krzywej przepływu w aorcie
        const u = (tt - cur.es) / (cur.ee - cur.es);
        q = cur.sv * (u < .32 ? ease(u / .32) : Math.pow(1 - (u - .32) / .68, 1.6)) / ((cur.ee - cur.es) * EJI);
      }
      P += ((q - (P - S.rap) / Rp) / Cp) * DT;
      if (pass) { Pr[i] = P + Zc * q; Fl[i] = q; }
      /* objętość lewej komory: wyrzut i napełnianie */
      const b = cur;
      if (!pass || !b) { if (pass) Vl[i] = S.edv; continue; }
      if (tt < b.es) Vl[i] = b.edv;
      else if (tt <= b.ee) Vl[i] = b.edv - b.sv * (1 - Math.pow(1 - (tt - b.es) / (b.ee - b.es), 1.7));
      else { const nx = Math.min(1, (tt - b.ee) / Math.max(.06, b.next - (b.ee - b.t))); Vl[i] = lerp(b.esv, b.edv, ease(nx)); }
    }
  }
  /* ciśnienie skurczowe i rozkurczowe odczytane z przebiegu, a nie dopisane obok:
     dzięki temu tabliczka liczb i zapis na pasku pokazują to samo */
  let lo = Infinity, hi = -Infinity;
  for (let i = (N * .25) | 0; i < N - 2; i++) { if (Pr[i] < lo) lo = Pr[i]; if (Pr[i] > hi) hi = Pr[i]; }
  if (hi > lo + 2) { S.sys = Math.round(hi); S.dia = Math.round(lo); S.pp = Math.round(hi - lo); }
  const at = (A, x) => { const u = clamp(x / DT, 0, N - 1.001), i = u | 0; return A[i] + (A[i + 1] - A[i]) * (u - i); };
  /* --- oddech: objętość płuc i kapnogram --- */
  const ie = c.ie || .45;                                       // udział wdechu w cyklu
  const lung = x => { const u = ((x % brt) + brt) % brt / brt; return u < ie ? ease(u / ie) : 1 - ease((u - ie) / (1 - ie)); };
  const capno = x => { const u = ((x % brt) + brt) % brt / brt, ex = (u - ie) / (1 - ie);
    if (u < ie) return u < .04 ? S.etco2 * (1 - u / .04) : 0;    // wdech: zapis spada do zera
    if (ex < .12) return S.etco2 * ease(ex / .12) * .92;         // faza I i II: wypiera się przestrzeń martwa
    return S.etco2 * (.92 + .08 * (ex - .12) / .88); };          // faza III: plateau pęcherzykowe
  /* --- fala tętna: biegnie od serca obwodowo, dlatego na palcu widać ją później --- */
  const pulse = (x, delay = .18) => { const y = at(Pr, Math.max(0, x - delay)); return clamp((y - S.dia) / Math.max(4, S.sys - S.dia)); };
  /* --- krople krwi: ile ich płynie w danym łożysku --- */
  const beat = x => { let i = 0; while (i + 1 < beats.length && beats[i + 1].t <= x) i++; return beats[i]; };
  return { c, p, S, T, bt, brt, beats, Pr, Vl, Fl, at, N,
    press: x => at(Pr, x), vol: x => at(Vl, x), flow: x => at(Fl, x), lung, capno, pulse, beat,
    /* tętno wyczuwalne: słabe wyrzuty nie dają fali na tętnicy */
    pulseBeats: beats.filter(b => b.sv > Math.max(8, S.sv * .42)),
  };
};

window.PHYSIO = { REF, BEDS, solve, make, sat, satOf, po2Of, content, shift, clamp, ramp, ease, lerp, hump, DT };
})();
