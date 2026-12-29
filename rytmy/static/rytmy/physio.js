/* Fizjologia człowieka: rozdziały zakładki (krążenie, oddychanie, transport tlenu, regulacja)
   i uruchomienie symulatora stanów. Wzorzec jak w zakładce EKG: szablon ma tylko atrybuty data-*,
   cała logika jest tutaj, a rysunki przeliczają się przy zmianie szerokości (BASICS.fluid). */
(() => {
const { clamp, lerp, sat, po2Of, shift, content, solve, REF } = window.PHYSIO;
const f1 = n => n.toFixed(1);
/* separator dziesiętny: po polsku przecinek, po angielsku kropka */
const comma = s => window.I18N && I18N.lang === "en" ? String(s) : String(s).replace(".", ",");
const tx = s => window.I18N ? I18N.tx(s) : s;

/* ---------- 1. krążenie: kaskada ciśnień i rozdział rzutu ---------- */
/* [odcinek, ciśnienie skurczowe, rozkurczowe (albo średnie), opis] */
/* [odcinek, skurczowe, rozkurczowe (albo średnie), opis, podpis osi] */
const CASC = [
  ["aorta", 120, 80, "Tętnica sprężysta. Przy skurczu rozciąga się i magazynuje krew, a w rozkurczu oddaje ją dalej.", "aorta"],
  ["tętnice", 118, 78, "Przewodzą krew prawie bez spadku ciśnienia: ich opór jest mały.", "tętnice"],
  ["tętniczki", 70, 45, "Główny opór krążenia. To tutaj układ współczulny decyduje, ile krwi dostanie każdy narząd.", "tętniczki"],
  ["naczynia włosowate", 32, 15, "Jedyne miejsce wymiany. Ściana ma grubość jednej komórki, a przepływ jest powolny.", "włosowate"],
  ["żyłki", 15, 12, "Zbierają krew z naczyń włosowatych.", "żyłki"],
  ["żyły", 10, 8, "Zbiornik krwi: mieszczą około 65% całej objętości przy niskim ciśnieniu.", "żyły"],
  ["żyła główna", 6, 4, "Doprowadza krew do prawego przedsionka.", "ż. główna"],
  ["prawy przedsionek", 4, 2, "Ciśnienie bliskie zeru: to ono wyznacza kres powrotu żylnego.", "przedsionek"],
];
const cascade = root => {
  const fig = root.querySelector("[data-fz-casc]"), info = root.querySelector("[data-fz-cascinfo]");
  if (!fig) return;
  let sel = 3;
  const draw = W => {
    const H = Math.round(clamp(W * .42, 190, 290)), pad = 34, bw = (W - pad - 12) / CASC.length, base = H - 34, top = 16;
    const Y = p => base - p / 130 * (base - top);
    let bars = "", line = "", line2 = "";
    CASC.forEach(([n, s, d], i) => {
      const x = pad + i * bw, cx = x + bw / 2;
      bars += `<g class="fz-cb${i === sel ? " on" : ""}" data-ci="${i}"><rect x="${f1(x + 1)}" y="${f1(top)}" width="${f1(bw - 2)}" height="${f1(base - top)}" class="hit"/>` +
        `<rect x="${f1(x + bw * .17)}" y="${f1(Y(s))}" width="${f1(bw * .66)}" height="${f1(Y(d) - Y(s))}" rx="3" class="cbar"/></g>`;
      line += (i ? "L" : "M") + f1(cx) + " " + f1(Y(s));
      line2 += (i ? "L" : "M") + f1(cx) + " " + f1(Y(d));
    });
    let grid = "", lbl = "";
    for (let p = 0; p <= 120; p += 40) { grid += `M${pad - 4} ${f1(Y(p))}H${W}`; lbl += `<text x="${pad - 8}" y="${f1(Y(p) + 4)}" text-anchor="end" class="ax">${p}</text>`; }
    /* Skrajne podpisy przyciągamy do krawędzi, inaczej najdłuższy z nich ("przedsionek")
       wystaje poza wykres. Gdy na jedno pole przypada mniej niż 72 px, podpisy nachodziłyby
       na siebie, więc układamy je naprzemiennie w dwóch rzędach: każdy dostaje dwa razy
       więcej miejsca w poziomie. */
    const two = bw < 72;
    const names = CASC.map(([n, , , , sh], i) => { const cx = pad + i * bw + bw / 2;
      const an = i === 0 ? "start" : i === CASC.length - 1 ? "end" : "middle";
      const px = i === 0 ? Math.min(cx, pad) : i === CASC.length - 1 ? W - 2 : cx;
      const ty = two ? (i % 2 ? H - 4 : H - 19) : H - 16;
      return `<text x="${f1(px)}" y="${ty}" text-anchor="${an}" class="nm${i === sel ? " on" : ""}" data-ci="${i}">${tx(sh || n)}</text>`; }).join("");
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tx("Spadek ciśnienia krwi od aorty do prawego przedsionka")}">
<path d="${grid}" class="fz-grid"/>${lbl}
<path d="${line}" class="fz-ln sys"/><path d="${line2}" class="fz-ln dia"/>
${bars}${names}<text x="4" y="12" class="ax">mm Hg</text></svg>`;
  };
  const pick = i => { sel = i; const [n, s, d, t] = CASC[i];
    info.innerHTML = `<h4>${n}</h4><p class="fz-big"><b class="mono">${s === d ? s : s + "/" + d}</b> <span>mm Hg</span></p><p>${t}</p>`;
    fig.querySelectorAll("[data-ci]").forEach(e => e.classList.toggle("on", +e.dataset.ci === i)); };
  fig.addEventListener("click", e => { const n = e.target.closest("[data-ci]"); if (n) pick(+n.dataset.ci); });
  window.BASICS.fluid(fig, w => { draw(w); pick(sel); });
};

/* rozdział rzutu serca: spoczynek a wysiłek, prosto z modelu */
const EX = { vo2: 2600, rq: .95, sym: .9, mapset: 112, ven: 1.6, svr: .3, contr: 1.5, beds: { muscle: 13, skin: 2.6 }, temp: 38.2 };
const BEDS = [["brain", "mózg"], ["heart", "serce"], ["gut", "wątroba i jelita"], ["kidney", "nerki"], ["muscle", "mięśnie"], ["skin", "skóra"], ["rest", "pozostałe"]];
const share = root => {
  const box = root.querySelector("[data-fz-share]"); if (!box) return;
  const a = solve({}), b = solve(EX);
  const mx = Math.max(...BEDS.map(([k]) => Math.max(a.flows[k], b.flows[k])));
  box.innerHTML = `<table class="crit fz-share"><thead><tr><th scope="col">Narząd</th><th scope="col">Spoczynek</th><th scope="col">Wysiłek</th><th scope="col"></th></tr></thead><tbody>${
    BEDS.map(([k, n]) => { const x = a.flows[k], y = b.flows[k];
      return `<tr><th scope="row">${n}</th><td class="mono">${Math.round(x)} <small>ml/min</small><br><small class="mut">${Math.round(x / (a.co * 1000) * 100)}%</small></td>` +
        `<td class="mono">${Math.round(y)} <small>ml/min</small><br><small class="mut">${Math.round(y / (b.co * 1000) * 100)}%</small></td>` +
        `<td class="fz-tb"><i class="a" style="width:${(x / mx * 100).toFixed(1)}%"></i><i class="b" style="width:${(y / mx * 100).toFixed(1)}%"></i></td></tr>`; }).join("")
  }<tr class="sum"><th scope="row">Razem</th><td class="mono">${a.co.toFixed(1)} <small>l/min</small></td><td class="mono">${b.co.toFixed(1)} <small>l/min</small></td><td></td></tr></tbody></table>`;
};

/* ---------- 2. oddychanie: wentylacja pęcherzykowa ---------- */
const vent = root => {
  const out = root.querySelector("[data-fz-vent]"); if (!out) return;
  const rrEl = root.querySelector("[data-fz-vrr]"), vtEl = root.querySelector("[data-fz-vvt]");
  const calc = () => {
    const rr = +rrEl.value, vt = +vtEl.value, vd = 150;
    const ve = rr * vt / 1000, va = rr * Math.max(0, vt - vd) / 1000, vdm = rr * Math.min(vt, vd) / 1000;
    const vco2 = REF.vo2 * REF.rq;                                   // 205 ml/min, jak w silniku
    const paco2 = va > .05 ? clamp(.863 * vco2 / va, 8, 140) : 140;
    const kind = paco2 > 50 ? ["bad", "kwasica oddechowa"] : paco2 > 45 ? ["warn", "hipowentylacja"] : paco2 < 32 ? ["warn", "hiperwentylacja"] : ["ok", "prawidłowo"];
    const part = x => (x / Math.max(ve, .1) * 100).toFixed(1);
    out.innerHTML = `<div class="fz-vbar" role="img" aria-label="${tx("Udział przestrzeni martwej w wentylacji")}"><i class="d" style="width:${part(vdm)}%"></i><i class="a" style="width:${part(va)}%"></i></div>
<dl class="fz-vnum">
<div><dt>Wentylacja minutowa</dt><dd><b class="mono">${comma(ve.toFixed(1))}</b> <span>l/min</span></dd></div>
<div><dt>Przestrzeń martwa</dt><dd><b class="mono">${comma(vdm.toFixed(1))}</b> <span>l/min</span></dd></div>
<div><dt>Wentylacja pęcherzykowa</dt><dd><b class="mono">${comma(va.toFixed(1))}</b> <span>l/min</span></dd></div>
<div class="${kind[0]}"><dt>Prężność CO₂ we krwi</dt><dd><b class="mono">${Math.round(paco2)}</b> <span>mm Hg</span> <em>${kind[1]}</em></dd></div>
</dl>`;
    rrEl.setAttribute("aria-valuetext", `${rr} ${tx("na minutę")}`); vtEl.setAttribute("aria-valuetext", `${vt} ${tx("mililitrów")}`);
    root.querySelector("[data-fz-vrrv]").textContent = rr; root.querySelector("[data-fz-vvtv]").textContent = vt;
  };
  /* przykład jest wciśnięty tylko dopóki oba suwaki stoją tam, gdzie je ustawił */
  const markPresets = () => root.querySelectorAll("[data-fz-vset]").forEach(x =>
    x.setAttribute("aria-pressed", String(x.dataset.fzVset === rrEl.value + "," + vtEl.value)));
  const onMove = () => { calc(); markPresets(); };
  rrEl.addEventListener("input", onMove); vtEl.addEventListener("input", onMove); calc(); markPresets();
  /* przyciski z gotowymi przykładami */
  root.querySelectorAll("[data-fz-vset]").forEach(b => b.addEventListener("click", () => {
    const [r, v] = b.dataset.fzVset.split(","); rrEl.value = r; vtEl.value = v; calc(); markPresets();
  }));
};

/* ---------- 3. transport tlenu: krzywa dysocjacji ---------- */
const curve = root => {
  const fig = root.querySelector("[data-fz-curve]"); if (!fig) return;
  const phEl = root.querySelector("[data-fz-ph]"), tEl = root.querySelector("[data-fz-temp]"), out = root.querySelector("[data-fz-p50]");
  let geo = null;
  const draw = W => {
    const H = Math.round(clamp(W * .66, 228, 338)), l = 46, r = 14, tp = 28, b = 34;
    const X = p => l + p / 110 * (W - l - r), Y = s => H - b - s * (H - b - tp);
    geo = { W, H, X, Y, l, r, tp, b };
    paint();
  };
  const paint = () => {
    if (!geo) return; const { W, H, X, Y, l, b, tp } = geo;
    const ph = +phEl.value / 100, tm = +tEl.value / 10;
    const f = p => sat(p, ph, tm);
    const line = (fn, cls) => { let d = ""; for (let p = 0; p <= 110; p += 1.5) d += (d ? "L" : "M") + f1(X(p)) + " " + f1(Y(fn(p))); return `<path d="${d}" class="${cls}"/>`; };
    let grid = "", ax = "";
    for (let s = 0; s <= 100; s += 25) { grid += `M${l - 4} ${f1(Y(s / 100))}H${W - 10}`; ax += `<text x="${l - 8}" y="${f1(Y(s / 100) + 4)}" text-anchor="end" class="ax">${s}</text>`; }
    for (let p = 0; p <= 100; p += 20) { grid += `M${f1(X(p))} ${tp}V${H - b + 4}`; ax += `<text x="${f1(X(p))}" y="${H - b + 18}" text-anchor="middle" class="ax">${p}</text>`; }
    const p50 = po2Of(.5) * shift(ph, tm);
    /* punkty: krew tętnicza (95 mmHg) i mieszana żylna (40 mmHg) */
    const pts = [[95, "tętnicza", 1], [40, "żylna", 0]].map(([p, n, up]) => {
      const s = f(p), x = X(p), y = Y(s);
      return `<g class="fz-pt"><circle cx="${f1(x)}" cy="${f1(y)}" r="5.5"/><text x="${f1(x + (up ? -8 : 10))}" y="${f1(y + (up ? -10 : 18))}" text-anchor="${up ? "end" : "start"}">${tx(n)} ${Math.round(s * 100)}%</text></g>`;
    }).join("");
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tx("Krzywa dysocjacji hemoglobiny: wysycenie w zależności od prężności tlenu")}">
<path d="${grid}" class="fz-grid"/>${ax}
${line(p => sat(p, REF.ph, 37), "fz-ref")}
${line(f, "fz-cv")}
<path d="M${f1(X(p50))} ${f1(Y(.5))}V${H - b}M${l} ${f1(Y(.5))}H${f1(X(p50))}" class="fz-p50"/>
<circle cx="${f1(X(p50))}" cy="${f1(Y(.5))}" r="4" class="fz-p50d"/>
${pts}
<text x="2" y="13" class="ax">${tx("wysycenie")} %</text><text x="${W - 10}" y="${H - 4}" text-anchor="end" class="ax">${tx("prężność tlenu")} mm Hg</text></svg>`;
    const dir = p50 > 27.4 ? ["w prawo", "hemoglobina łatwiej oddaje tlen tkankom"] : p50 < 26 ? ["w lewo", "hemoglobina mocniej trzyma tlen"] : ["", "położenie prawidłowe"];
    out.innerHTML = `<p><b>P50 = ${comma(p50.toFixed(1))} mm Hg</b>${dir[0] ? ` · ${tx("przesunięcie")} <b>${dir[0]}</b>` : ""}</p><p class="mut">${dir[1]}.</p>`;
    root.querySelector("[data-fz-phv]").textContent = comma(ph.toFixed(2));
    root.querySelector("[data-fz-tempv]").textContent = comma(tm.toFixed(1));
    phEl.setAttribute("aria-valuetext", `pH ${comma(ph.toFixed(2))}`); tEl.setAttribute("aria-valuetext", `${comma(tm.toFixed(1))} ${tx("stopni")}`);
  };
  /* przykład jest wciśnięty tylko dopóki oba suwaki stoją tam, gdzie je ustawił:
     po ręcznym przesunięciu żaden nie jest już aktualny */
  const markPresets = () => root.querySelectorAll("[data-fz-bohr]").forEach(x =>
    x.setAttribute("aria-pressed", String(x.dataset.fzBohr === phEl.value + "," + tEl.value)));
  const onMove = () => { paint(); markPresets(); };
  phEl.addEventListener("input", onMove); tEl.addEventListener("input", onMove);
  root.querySelectorAll("[data-fz-bohr]").forEach(b2 => b2.addEventListener("click", () => {
    const [p, t] = b2.dataset.fzBohr.split(","); phEl.value = p; tEl.value = t; paint(); markPresets();
  }));
  markPresets();
  window.BASICS.fluid(fig, draw);
};

/* zawartość i podaż tlenu */
const deliver = root => {
  const out = root.querySelector("[data-fz-do2]"); if (!out) return;
  const hbEl = root.querySelector("[data-fz-hb]"), saEl = root.querySelector("[data-fz-sa]"), coEl = root.querySelector("[data-fz-co]");
  const calc = () => {
    const hb = +hbEl.value / 10, sa = +saEl.value / 100, cot = +coEl.value / 10;
    const pao2 = po2Of(Math.min(.995, sa)), ca = content(hb, sa, pao2), do2 = cot * ca * 10, vo2 = 250;
    const er = clamp(vo2 / Math.max(1, do2)), cv = Math.max(.5, ca - vo2 / (cot * 10)), sv = clamp((cv - .12) / (1.34 * hb));
    const k = do2 < 500 ? "bad" : do2 < 750 ? "warn" : "ok";
    out.innerHTML = `<dl class="fz-vnum">
<div><dt>Zawartość tlenu we krwi tętniczej</dt><dd><b class="mono">${comma(ca.toFixed(1))}</b> <span>ml/100 ml</span></dd></div>
<div class="${k}"><dt>Podaż tlenu (DO₂)</dt><dd><b class="mono">${Math.round(do2)}</b> <span>ml/min</span></dd></div>
<div><dt>Zużycie tlenu (VO₂)</dt><dd><b class="mono">${vo2}</b> <span>ml/min</span></dd></div>
<div class="${er > .6 ? "warn" : ""}"><dt>Wyciąganie tlenu</dt><dd><b class="mono">${Math.round(er * 100)}</b> <span>%</span></dd></div>
<div class="${sv < .5 ? "warn" : ""}"><dt>Wysycenie krwi żylnej</dt><dd><b class="mono">${Math.round(sv * 100)}</b> <span>%</span></dd></div>
</dl><p class="fz-eq mono">DO₂ = ${comma(cot.toFixed(1))} l/min × (1,34 × ${comma(hb.toFixed(1))} × ${Math.round(sa * 100)}% ) × 10 = <b>${Math.round(do2)} ml/min</b></p>
<p class="note">${do2 < 500 ? "Podaż tlenu poniżej 500 ml/min: tkanki zaczynają przechodzić na metabolizm beztlenowy i rośnie mleczan." : "Zdrowy ustrój zużywa tylko jedną czwartą dostarczanego tlenu. Ta rezerwa pozwala przetrwać niedokrwistość i spadek rzutu serca."}</p>`;
    root.querySelector("[data-fz-hbv]").textContent = comma(hb.toFixed(1));
    root.querySelector("[data-fz-sav]").textContent = Math.round(sa * 100);
    root.querySelector("[data-fz-cov]").textContent = comma(cot.toFixed(1));
  };
  [hbEl, saEl, coEl].forEach(e => e.addEventListener("input", calc)); calc();
};

/* ---------- 4. regulacja: progi glikemiczne ---------- */
/* Progi hormonalne i próg objawów: Schwartz, Clutter, Shah, Cryer, J Clin Invest 1987;79:777–781.
   Spadek wydzielania insuliny tam nie był mierzony — zakres 80–85 mg/dl pochodzi z późniejszych prac Cryera.
   Czwarty element to napis na osi, gdy różni się od położenia punktu. */
const GLU = [
  [83, "Spada wydzielanie insuliny", "Pierwsza i najczulsza obrona. Trzustka przestaje podawać insulinę, zanim pojawi się cokolwiek innego.", "80–85"],
  [69, "Adrenalina", "Pobudza rozkład glikogenu i uwalnianie glukozy z wątroby. Odpowiada za drżenie, poty i kołatanie serca."],
  [68, "Glukagon", "Najważniejszy hormon podnoszący glikemię. Działa na wątrobę w ciągu minut."],
  [66, "Hormon wzrostu", "Działa wolniej, liczy się przy dłużej trwającym niedocukrzeniu."],
  [58, "Kortyzol", "Wspiera wytwarzanie glukozy w wątrobie, działa przez godziny."],
  [53, "Pierwsze objawy", "Dopiero teraz chory cokolwiek czuje. Wszystkie hormonalne mechanizmy obrony ruszyły wcześniej."],
];
const gluc = root => {
  const fig = root.querySelector("[data-fz-glu]"); if (!fig) return;
  const draw = W => {
    /* rm: pas po prawej na podpis wartości, który stoi za kropką — bez niego
       dwa najniższe progi wychodziły poza wykres i były ucinane */
    const rowH = 42, H = GLU.length * rowH + 36, l = Math.min(190, W * .42), rm = 86;
    const X = v => l + (100 - v) / 55 * (W - l - rm);
    const rows = GLU.map(([v, n, t, d], i) => { const y = 22 + i * rowH;
      return `<g class="fz-gr"><text x="0" y="${y + 4}" class="nm">${n}</text>` +
        `<line x1="${f1(l)}" y1="${f1(y)}" x2="${f1(X(v))}" y2="${f1(y)}" class="rail"/>` +
        `<circle cx="${f1(X(v))}" cy="${f1(y)}" r="6"/>` +
        `<text x="${f1(X(v) + 12)}" y="${f1(y + 4)}" class="val mono">${d || v} mg/dl</text></g>`; }).join("");
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tx("Kolejność uruchamiania obrony przed niedocukrzeniem")}">
<text x="${f1(l)}" y="10" class="ax">100</text><text x="${f1(X(45))}" y="10" text-anchor="middle" class="ax">45 mg/dl</text>
${rows}</svg>`;
  };
  window.BASICS.fluid(fig, draw);
  const info = root.querySelector("[data-fz-gluinfo]");
  if (info) info.innerHTML = GLU.map(([v, n, t, d]) => `<div><b>${n} <span class="mono">${d || v} mg/dl</span></b><p>${t}</p></div>`).join("");
};

/* ---------- nawigacja rozdziałów ---------- */
const nav = root => {
  const links = [...root.querySelectorAll(".fz-nav a")], secs = links.map(a => root.querySelector(a.getAttribute("href")));
  let cur = -2;
  const mark = () => { if (!root.offsetParent) return; let k = -1;
    secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) k = i; });
    if (k === cur) return; cur = k;
    links.forEach((a, i) => i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    if (k >= 0) { const n = links[k].parentNode; n.scrollTo({ left: links[k].offsetLeft - (n.clientWidth - links[k].offsetWidth) / 2, behavior: window.BASICS.reduce.matches ? "auto" : "smooth" }); } };
  const head = document.querySelector("body > header");
  if (head) new ResizeObserver(() => root.style.setProperty("--ekg-top", head.offsetHeight + "px")).observe(head);
  addEventListener("scroll", mark, { passive: true }); mark();
};

window.startPhysio = root => {
  if (!window.PHYSIO || !window.BASICS) return;
  nav(root); cascade(root); share(root); vent(root); curve(root); deliver(root); gluc(root);
  if (window.startPhysioSim) startPhysioSim(root, { start: window.__physio });
};
})();
