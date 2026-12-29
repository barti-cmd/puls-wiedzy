/* EKG od podstaw: oś czasu PQRST zsynchronizowana z sercem, papier EKG i kalkulator częstości. */
(() => {
const NS = "http://www.w3.org/2000/svg", B = window.BEAT, RR = B.RR;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
/* separator dziesiętny: po polsku przecinek, po angielsku kropka */
const comma = n => window.I18N && I18N.lang === "en" ? String(n) : String(n).replace(".", ",");

/* pętla animacji tylko wtedy, gdy element jest widoczny na ekranie */
const animate = (el, fn) => {
  let vis = false, raf = 0, last = 0;
  const step = now => { raf = 0; if (!vis || !el.offsetParent) return; const dt = Math.min(60, now - last); last = now; fn(dt); raf = requestAnimationFrame(step); };
  const wake = () => { if (vis && !raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; wake(); }, { rootMargin: "80px" }).observe(el);
  return wake;
};
/* stałe miejsce na zmieniające się zdanie: strona nie podskakuje, gdy tekst ma raz jedną, a raz dwie linijki */
const reserve = (el, list) => { el.style.minHeight = ""; let h = 0; for (const s of new Set(list)) { el.textContent = tx(s); h = Math.max(h, Math.ceil(el.getBoundingClientRect().height)); } if (h) el.style.minHeight = h + "px"; };
/* rysowanie zależne od szerokości kontenera */
const fluid = (el, draw) => { let w = 0, id = 0; new ResizeObserver(() => { const n = Math.round(el.clientWidth); if (n && n !== w) { w = n; cancelAnimationFrame(id); id = requestAnimationFrame(() => draw(w)); } }).observe(el); };   // rysowanie w następnej klatce: bez pętli ResizeObserver w Safari
/* atrybuty wstawianych SVG tłumaczymy od razu (obserwator tłumaczeń ich nie obejmuje) */
const tx = s => window.I18N ? I18N.tx(s) : s;
window.BASICS = { animate, fluid, reserve, reduce, tx };

/* ---------- opisy faz ---------- */
const PH = {
  P: { n: "Załamek P", at: 60, r: [0, 100], el: "Impuls z węzła zatokowego obejmuje najpierw prawy, potem lewy przedsionek.", me: "Pod koniec załamka P przedsionki zaczynają się kurczyć i dopychają do komór ostatnie 20–30% krwi.", no: "Do 120 ms szerokości i do 2,5 mm wysokości. Dodatni w I i II, ujemny w aVR.", bad: ["Gdy go brakuje, a rytm jest niemiarowy: ", "migotanie przedsionków", "af"] },
  PQ: { n: "Odcinek PQ", at: 128, r: [100, 160], el: "Impuls czeka w węźle AV, a potem szybko przechodzi pęczkiem Hisa i odnogami. To zbyt mały prąd, żeby poruszyć zapis.", me: "Przedsionki kończą skurcz. Dzięki opóźnieniu komory zdążą się napełnić.", no: "Leży na linii podstawowej. To punkt odniesienia, gdy oceniasz odcinek ST.", bad: ["Obniżony w wielu odprowadzeniach: ", "zapalenie osierdzia", "perik"] },
  Q: { n: "Załamek Q", at: 173, r: [160, 184], el: "Pierwsza pobudza się przegroda, od strony lewej do prawej. Fala na chwilę oddala się od odprowadzenia II, więc zapis schodzi w dół.", me: "Komory są pełne i jeszcze się nie kurczą. Zastawki mitralna i trójdzielna właśnie się zamykają.", no: "Wąski (poniżej 40 ms) i płytki (mniej niż 1/4 wysokości R). Często w ogóle go nie widać.", bad: ["Szeroki i głęboki Q bywa śladem po zawale. Zobacz ", "zawał ściany dolnej", "stemi_inf"] },
  R: { n: "Załamek R", at: 200, r: [184, 217], el: "Fala obejmuje koniuszek i ściany komór. Lewa komora jest najgrubsza, dlatego przeważa kierunek w lewo i w dół, prosto w stronę odprowadzenia II.", me: "Rusza skurcz komór. Zamykają się zastawki mitralna i trójdzielna, słychać pierwszy ton serca.", no: "Rośnie od V1 do V5. W V3 lub V4 zwykle zrównuje się z załamkiem S.", bad: ["Szeroki, zazębiony R w I i V6: ", "blok lewej odnogi", "lbbb"] },
  S: { n: "Załamek S", at: 232, r: [217, 250], el: "Na końcu pobudzają się części komór przy podstawie serca. Fala zawraca w górę i do tyłu.", me: "Wszystkie zastawki są zamknięte. Ciśnienie w komorach szybko rośnie, a objętość się nie zmienia.", no: "Najgłębszy w V1–V2, w V6 mały albo niewidoczny.", bad: ["Szeroki S w I i V6: ", "blok prawej odnogi", "rbbb"] },
  ST: { n: "Odcinek ST", at: 310, r: [250, 345], el: "Całe komory są pobudzone, więc nie ma między nimi różnicy napięć i zapis wraca do linii podstawowej. Początek odcinka to punkt J.", me: "Otwierają się zastawki aortalna i pnia płucnego. Komory wyrzucają krew do aorty i płuc.", no: "Na poziomie linii podstawowej, potem łagodnie przechodzi w załamek T.", bad: ["Uniesienie w sąsiednich odprowadzeniach: ", "zawał z uniesieniem ST", "stemi_ant"] },
  T: { n: "Załamek T", at: 462, r: [345, 530], el: "Komory wracają do spoczynku (repolaryzacja). Włókna pobudzone na końcu wracają pierwsze, dlatego T ma zwykle ten sam kierunek co QRS.", me: "Kończy się wyrzut i zaczyna rozkurcz. Tuż po załamku T zamykają się zastawki aortalna i pnia płucnego, słychać drugi ton serca.", no: "Niesymetryczny: wolniej rośnie, szybciej opada. Dodatni poza aVR, w V1 może być ujemny.", bad: ["Wysoki, wąski i spiczasty: ", "hiperkaliemia", "hyperk"] },
  U: { n: "Załamek U", at: 592, r: [545, 640], el: "Mała fala tuż po T, nie zawsze widoczna. Jej pochodzenie nie jest do końca wyjaśnione.", me: "Komory się rozluźniają przy zamkniętych zastawkach. Za chwilę otworzą się zastawki mitralna i trójdzielna.", no: "Najlepiej widać go w V2–V3. Ma kierunek T i najwyżej 1/4 jego wysokości.", bad: ["Wyraźny U pojawia się w hipokaliemii. Porównaj z zapisem ", "zespołu długiego QT", "lqt"] },
  TP: { n: "Odcinek TP", at: 715, r: [640, 833], el: "Cisza elektryczna między uderzeniami. To najpewniejsza linia podstawowa (izoelektryczna).", me: "Zastawki mitralna i trójdzielna są otwarte. Krew sama wpływa do komór: teraz trafia do nich 70–80% objętości.", no: "Im szybszy rytm, tym krótszy odcinek TP i mniej czasu na napełnienie komór.", bad: ["Przy bardzo szybkim rytmie znika: ", "częstoskurcz nadkomorowy", "svt"] },
  PR: { n: "Odstęp PQ (PR)", iv: 1, at: 80, r: [0, 160], el: "Od początku załamka P do początku zespołu QRS. Obejmuje pobudzenie przedsionków i przejście przez węzeł AV.", me: "Tyle czasu mija od pobudzenia przedsionków do pobudzenia komór.", no: "120–200 ms, czyli 3–5 małych kratek. Tutaj: 160 ms.", bad: ["Powyżej 200 ms: ", "blok AV I stopnia", "avb1"] },
  QRS: { n: "Zespół QRS", iv: 1, at: 200, r: [160, 250], el: "Od początku Q do końca S. Pobudzenie obu komór.", me: "W tym czasie przedsionki wracają do spoczynku. Ich repolaryzacja jest słaba i ginie w zespole QRS.", no: "Poniżej 120 ms, czyli mniej niż 3 małe kratki. Tutaj: 90 ms.", bad: ["Szeroki QRS i szybki rytm: ", "częstoskurcz komorowy", "vt"] },
  QT: { n: "Odstęp QT", iv: 1, at: 345, r: [160, 530], el: "Od początku QRS do końca załamka T. Pobudzenie komór i ich powrót do spoczynku.", me: "Odpowiada w przybliżeniu skurczowi komór.", no: "Zależy od częstości, dlatego liczy się QTc = QT / √RR. Tutaj: 370 / √0,833 ≈ 405 ms.", bad: ["Wydłużony grozi torsade de pointes: ", "zespół długiego QT", "lqt"] },
  RR: { n: "Odstęp RR", iv: 1, at: 200, r: [200, 1033], el: "Od szczytu jednego załamka R do szczytu następnego. Czas jednego cyklu serca.", me: "Z odstępu RR liczysz częstość rytmu: 60 000 podziel przez RR w milisekundach.", no: "60–100/min to 600–1000 ms, czyli 3–5 dużych kratek. Tutaj: 833 ms, czyli 72/min.", bad: ["Za każdym razem inny: ", "migotanie przedsionków", "af"] },
};
const CHIPS = ["P", "PQ", "Q", "R", "S", "ST", "T", "U", "TP"], IVS = ["PR", "QRS", "QT", "RR"], IVN = { PR: "PQ (PR)" };
/* krótki komentarz „na żywo” */
const NOW = [[0, 60, "Pobudzenie przedsionków"], [60, 160, "Przedsionki się kurczą, impuls czeka w węźle AV"], [160, 205, "Pobudzenie komór"], [205, 255, "Pierwszy ton. Ciśnienie w komorach rośnie"], [255, 380, "Wyrzut krwi do aorty i płuc"], [380, 545, "Koniec wyrzutu, komory wracają do spoczynku"], [545, 625, "Drugi ton. Komory się rozluźniają"], [625, 760, "Szybkie napełnianie komór"], [760, RR, "Wolne napełnianie i cisza elektryczna"]];

const heart = root => {
  const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
  const H = HEART.mount(q("[data-hb-heart]")); H.labels("anat");
  const box = q("[data-hb-line]"), info = q("[data-hb-info]"), chips = q("[data-hb-chips]"), now = q("[data-hb-now]");
  let time = 60, playing = false, speed = .2, sel = "P", geo = null, wake = () => {};
  chips.innerHTML = [...CHIPS.map(k => [k, k]), ...IVS.map(k => [k, IVN[k] || k, 1])].map(([k, n, iv]) => `<button type="button" data-ph="${k}" aria-pressed="false"${iv ? ' class="iv"' : ""} aria-label="${tx(PH[k].n)}">${n}</button>`).join("");
  const T0 = -60, T1 = 1120, wrapC = t => { const c = B.cyc(t); return c > RR + T0 ? c - RR : c; };

  const draw = W => {
    reserve(now, NOW.map(n => n[2])); nowTxt = "";
    const X = t => (t - T0) / (T1 - T0) * W, mm = X(40) - X(0), top = 26, base = Math.round(43 + mm * 10.8), ph = Math.round(base + mm * 2.6 + 26), ivH = 19, paperH = ph + ivH * 3 + 6;
    const tr = [["Skurcz przedsionków", [[60, 170, "Skurcz", "c"], [60 + RR, 170 + RR, "", "c"]]], ["Komory", [[-60, 205, "", "f"], [205, 255, "", "i"], [255, 545, "Wyrzut", "c"], [545, 625, "", "i"], [625, 205 + RR, "Napełnianie", "f"], [205 + RR, 255 + RR, "", "i"], [255 + RR, T1, "", "c"]]],
      ["Zastawki mitralna i trójdzielna", [[-60, 205, "", "o"], [625, 205 + RR, "Otwarte", "o"]]], ["Zastawki aortalna i pnia płucnego", [[255, 545, "Otwarte", "o"], [255 + RR, T1, "", "o"]]]];
    const rowH = 38, y0 = paperH + 8, Hh = y0 + rowH * tr.length + 40, f = n => n.toFixed(1);
    let gs = "", gb = ""; for (let i = 0, x = X(-40); x < W; x += mm, i++) (i % 5 === 1 ? gb += `M${f(x)} 0V${paperH}` : gs += `M${f(x)} 0V${paperH}`);
    for (let i = -40; i < 40; i++) { const y = base - i * mm; if (y > 0 && y < paperH) (i % 5 === 0 ? gb += `M0 ${f(y)}H${W}` : gs += `M0 ${f(y)}H${W}`); }
    const curve = (a, b) => { let d = ""; for (let t = a; t <= b; t += 2) d += (d ? "L" : "M") + f(X(t)) + " " + f(base - B.lead("II", t) * 10 * mm); return d; };
    const y = t => base - B.lead("II", t) * 10 * mm, mk = { P: [50, y(50) - 9], Q: [168, y(173) + 17], R: [200, y(200) - 8], S: [240, y(232) + 17], T: [462, y(462) - 9], U: [592, y(592) - 9] };
    const iv = (k, i) => { const [a, b] = PH[k].r, yy = ph + ivH * i + 9, ms = b - a; return `<g class="ek-iv" data-ph="${k}"><rect x="${f(X(a) - 6)}" y="${yy - 9}" width="${f(X(b) - X(a) + 116)}" height="${ivH}" class="hit"/><path d="M${f(X(a))} ${yy - 5}v10M${f(X(b))} ${yy - 5}v10M${f(X(a))} ${yy}H${f(X(b))}"/><text x="${f(X(b) + 8)}" y="${yy + 4}">${IVN[k] || k} ${ms} ms</text></g>`; };
    const hit = CHIPS.map(k => { const [a, b] = PH[k].r; return `<rect data-ph="${k}" class="hit" x="${f(X(a))}" y="${top}" width="${f(X(b) - X(a))}" height="${ph - top}"/>`; }).join("");
    box.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" width="${W}" height="${Hh}" role="img" aria-label="${tx("Zapis odprowadzenia II z zaznaczonymi załamkami P, Q, R, S, T i U oraz czasem skurczu i pracy zastawek")}">
<defs><clipPath id="ekPap"><rect width="${W}" height="${paperH}" rx="10"/></clipPath></defs>
<g clip-path="url(#ekPap)"><rect width="${W}" height="${paperH}" class="ek-pap"/><path d="${gs}" class="ek-gs"/><path d="${gb}" class="ek-gb"/><rect data-band y="0" height="${paperH}" class="ek-band"/>
<rect x="${f(X(T0 + RR))}" y="0" width="${W}" height="${paperH}" class="ek-veil"/></g>
<path d="${curve(T0 + RR, T1)}" class="ek-tr next"/><path d="${curve(T0, T0 + RR)}" class="ek-tr"/>
<g class="ek-iv rr" data-ph="RR"><rect x="${f(X(200))}" y="0" width="${f(X(1033) - X(200))}" height="24" class="hit"/><path d="M${f(X(200))} 9v9M${f(X(1033))} 9v9M${f(X(200))} 13H${f(X(616) - 42)}M${f(X(616) + 42)} 13H${f(X(1033))}"/><text x="${f(X(616))}" y="17" text-anchor="middle" class="on">RR 833 ms</text></g>
${Object.entries(mk).map(([k, [t, yy]]) => `<text x="${f(X(t))}" y="${f(yy)}" text-anchor="middle" class="ek-w" data-w="${k}">${k}</text>`).join("")}
<circle cx="${f(X(250))}" cy="${f(y(250))}" r="3.2" class="ek-j"/><text x="${f(X(254) + 3)}" y="${f(y(250) + (W < 520 ? 16 : -9))}" class="ek-js">J</text><text x="${f(X(322))}" y="${f(base - 9)}" text-anchor="middle" class="ek-w s" data-w="ST">ST</text>
${["PR", "QRS", "QT"].map(iv).join("")}${hit}
${tr.map(([n, bars], i) => { const yy = y0 + rowH * i; return `<text x="0" y="${yy + 11}" class="ek-tl">${n}</text><path d="M0 ${yy + 24}H${W}" class="ek-rail"/>${bars.map(([a, b, s, c]) => { const xa = Math.max(0, X(a)), xb = Math.min(W, X(b)); return `<rect x="${f(xa)}" y="${yy + 16}" width="${f(xb - xa)}" height="16" rx="4" class="ek-b ${c}${a >= T0 + RR ? " next" : ""}"/>${s && xb - xa > 46 ? `<text x="${f((xa + xb) / 2)}" y="${yy + 28}" text-anchor="middle" class="ek-bt ${c}">${s}</text>` : ""}`; }).join("")}`; }).join("")}
<text x="0" y="${y0 + rowH * 4 + 11}" class="ek-tl">Tony serca</text><path d="M0 ${y0 + rowH * 4 + 25}H${W}" class="ek-rail"/>
${[[205, "I ton"], [545, "II ton"], [205 + RR, ""]].map(([t, s]) => { const x = X(t), yy = y0 + rowH * 4 + 25; let d = `M${f(x)} ${yy}`; for (let i = 0; i <= 26; i++) d += `L${f(x + i * W / 760)} ${f(yy + Math.sin(i * 1.9) * 9 * Math.exp(-i / 9))}`; return `<path d="${d}" class="ek-snd"/>${s ? `<text x="${f(x + 26 * W / 760 + 5)}" y="${yy - 4}" class="ek-tl b">${s}</text>` : ""}`; }).join("")}
<g data-cur class="ek-cur"><path d="M0 0V${Hh}"/><circle r="5"/></g></svg>`;
    geo = { X, y, W }; band(); paint();
  };
  const band = () => { const [a, b] = PH[sel].r, r = box.querySelector("[data-band]"); if (r && geo) { r.setAttribute("x", geo.X(a)); r.setAttribute("width", geo.X(b) - geo.X(a)); } box.querySelectorAll("[data-w],.ek-iv").forEach(n => n.classList.toggle("on", (n.dataset.w || n.dataset.ph) === sel)); };
  let nowTxt = "";
  const paint = () => {
    H.set(time);
    const c = B.cyc(time), s = NOW.find(n => c >= n[0] && c < n[1])[2]; if (s !== nowTxt) { nowTxt = s; now.textContent = s; }
    if (!geo) return; const t = wrapC(time), cur = box.querySelector("[data-cur]"); cur.setAttribute("transform", `translate(${geo.X(t).toFixed(1)} 0)`); cur.lastElementChild.setAttribute("cy", geo.y(t).toFixed(1));
    if (!playing) { box.setAttribute("aria-valuenow", Math.round(t)); box.setAttribute("aria-valuetext", `${Math.round(t)} ms: ${tx(nowTxt)}`); }
  };
  const select = (k, jump) => {
    sel = k; const p = PH[k];
    info.innerHTML = `<h3>${p.n}</h3><dl><dt>Prąd</dt><dd>${p.el}</dd><dt>Ruch</dt><dd>${p.me}</dd><dt>Norma</dt><dd>${p.no}</dd></dl><p class="ekg-see"><span>${p.bad[0]}</span><a href="#atlas" data-atlas="${p.bad[2]}">${p.bad[1]}</a></p>`;
    chips.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ph === k)));
    if (jump) { play(false); time = p.at; paint(); }
    band();
  };
  const btn = q("[data-hb-play]"), txt = q("[data-hb-playtxt]"), ip = q("[data-ico-play]"), is = q("[data-ico-pause]");
  const play = on => { playing = on; txt.textContent = on ? "Zatrzymaj" : "Odtwórz"; ip.toggleAttribute("hidden", on); is.toggleAttribute("hidden", !on); wake(); };
  const labels = m => { H.labels(m); qa("[data-hb-lab]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.hbLab === m))); };
  btn.addEventListener("click", () => play(!playing));
  qa("[data-hb-speed]").forEach(b => b.addEventListener("click", () => { speed = +b.dataset.hbSpeed; qa("[data-hb-speed]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); if (!playing) play(true); }));
  qa("[data-hb-lab]").forEach(b => b.addEventListener("click", () => labels(b.dataset.hbLab)));
  q("[data-hb-blood]").addEventListener("change", e => H.blood(e.target.checked));
  q("[data-hb-vec]").addEventListener("change", e => { H.vector(e.target.checked); paint(); });
  root.addEventListener("click", e => { const b = e.target.closest("#ekg-serce [data-ph]"); if (b && !dragged) select(b.dataset.ph, true); });
  q("[data-hb-steps]").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; play(false); time = +b.dataset.t; if (b.dataset.l) labels(b.dataset.l); paint(); const r = q(".ekg-heart").getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .5) q(".ekg-heart").scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" }); });
  /* przeciąganie kursora po zapisie */
  let drag = false, dragged = false, x0 = 0;
  const at = e => { const r = box.getBoundingClientRect(); return Math.max(T0, Math.min(T0 + RR - 1, T0 + (e.clientX - r.left) / r.width * (T1 - T0))); };
  box.addEventListener("pointerdown", e => { if (e.button) return; drag = true; dragged = false; x0 = e.clientX; });
  box.addEventListener("pointermove", e => { if (!drag) return; if (!dragged && Math.abs(e.clientX - x0) > 4) { dragged = true; box.setPointerCapture(e.pointerId); play(false); } if (dragged) { time = at(e); paint(); } });
  const up = () => { drag = false; setTimeout(() => { dragged = false; }, 0); }; box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  box.tabIndex = 0; box.setAttribute("role", "slider"); box.setAttribute("aria-label", tx("Oś czasu. Strzałki w lewo i w prawo przesuwają kursor")); box.setAttribute("aria-valuemin", T0); box.setAttribute("aria-valuemax", T0 + RR - 1); box.setAttribute("aria-valuenow", Math.round(time));
  box.addEventListener("keydown", e => { const d = { ArrowLeft: -10, ArrowRight: 10 }[e.key]; if (d) { e.preventDefault(); play(false); time += d; paint(); } else if (e.key === " ") { e.preventDefault(); play(!playing); } });
  fluid(box, draw); document.fonts.ready.then(() => { if (geo) draw(geo.W); }); select("P");
  wake = animate(q(".ekg-heart"), dt => { if (playing) { time += dt * speed; paint(); } });
  play(!reduce.matches);
};

/* ---------- papier EKG ---------- */
const paper = root => {
  const fig = root.querySelector("[data-pp-fig]"), out = root.querySelector("[data-pp-rate]"), rng = root.querySelector("[data-pp-range]");
  fluid(fig, W => {
    const sm = W < 460, nx = sm ? 30 : 45, m = W / nx, ny = sm ? 40 : 30, H = Math.round(ny * m), f = n => n.toFixed(1); let gs = "", gb = "";
    for (let i = 0; i <= nx; i++) (i % 5 ? gs += `M${f(i * m)} 0V${H}` : gb += `M${f(i * m)} 0V${H}`); for (let i = 0; i <= ny; i++) (i % 5 ? gs += `M0 ${f(i * m)}H${W}` : gb += `M0 ${f(i * m)}H${W}`);
    const by = ny - 5, base = by * m, x0 = 7 * m, tr = []; for (let t = -40; t <= (nx - 9) * 40; t += 4) tr.push(`${f(x0 + (t + 40) / 40 * m)} ${f(base - B.lead("II", t) * 10 * m)}`);
    /* opis obok zaznaczonej kratki: x, y w mm */
    const tag = (x, y, w, s, t) => `<g transform="translate(${f(x * m)} ${f(y * m)})"><rect width="${w}" height="38" rx="8" class="pp-box"/><text x="10" y="16" class="pp-t">${s}</text><text x="10" y="31" class="pp-s">${t}</text></g>`;
    const big = sm ? [5, 5] : [10, 5], small = sm ? [9, 13] : [30, 7];
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${tx("Papier EKG w powiększeniu: mała kratka 1 mm, duża kratka 5 mm, cecha 10 mm")}"><defs><clipPath id="ppC"><rect width="${W}" height="${H}" rx="10"/></clipPath></defs><g clip-path="url(#ppC)"><rect width="${W}" height="${H}" class="ek-pap"/><path d="${gs}" class="ek-gs"/><path d="${gb}" class="ek-gb"/></g>
<path d="M0 ${f(base)}H${f(m)}V${f(base - 10 * m)}H${f(6 * m)}V${f(base)}H${f(x0)}" class="ek-tr"/><path d="M${tr.join("L")}" class="ek-tr"/>
<g class="pp-mark"><rect x="${f(big[0] * m)}" y="${f(big[1] * m)}" width="${f(5 * m)}" height="${f(5 * m)}"/><rect x="${f(small[0] * m)}" y="${f(small[1] * m)}" width="${f(m)}" height="${f(m)}"/></g>
${tag(big[0] + 5.6, big[1] + .8, 136, "Duża kratka: 5 mm", "200 ms · 0,5 mV")}${tag(small[0] + 1.6, small[1] - 1.2, 132, "Mała kratka: 1 mm", "40 ms · 0,1 mV")}${tag(.7, by + .8, 118, "Cecha: 10 mm", "1 mV")}</svg>`;
  });
  const rate = () => {
    const n = +rng.value, hr = Math.round(300 / n), W = 460, u = 50, k = n * u, x1 = (W - k) / 2, H = 96, base = 74; let g = ""; for (let x = x1 % u; x < W; x += u) g += `M${x.toFixed(1)} 0V${H}`; for (let y = base % u; y < H; y += u) g += `M0 ${y}H${W}`;
    const q = x => `L${(x - 5).toFixed(1)} ${base}l2.5 5l4 -52l4 60l3 -13`, name = hr < 60 ? "bradykardia" : hr > 100 ? "tachykardia" : "częstość prawidłowa";
    out.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect width="${W}" height="${H}" rx="8" class="ek-pap"/><path d="${g}" class="ek-gb"/><path d="M0 ${base}${q(x1)}${q(x1 + k)}L${W} ${base}" class="ek-tr"/><path d="M${x1.toFixed(1)} 12H${(x1 + k).toFixed(1)}M${x1.toFixed(1)} 7v10M${(x1 + k).toFixed(1)} 7v10" class="pp-rr"/></svg><p class="ekg-eq"><span class="mono">300 : ${comma(n.toFixed(1))} = </span><b class="mono">${hr}/min</b> <span class="ekg-hr ${hr < 60 || hr > 100 ? "warn" : "ok"}">${name}</span></p>`;
    rng.setAttribute("aria-valuetext", `${comma(n.toFixed(1))} kratki, ${hr} na minutę`);
  };
  rng.addEventListener("input", rate); rate();
};

/* podświetlenie bieżącego rozdziału */
const nav = root => {
  const links = [...root.querySelectorAll(".ekg-nav a")], secs = links.map(a => root.querySelector(a.getAttribute("href"))); let cur = -2;
  const mark = () => { if (!root.offsetParent) return; let k = -1; secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) k = i; }); if (k === cur) return; cur = k; links.forEach((a, i) => i === k ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")); if (k >= 0) { const n = links[k].parentNode; n.scrollTo({ left: links[k].offsetLeft - (n.clientWidth - links[k].offsetWidth) / 2, behavior: reduce.matches ? "auto" : "smooth" }); } };
  const head = document.querySelector("body > header");
  if (head) new ResizeObserver(() => root.style.setProperty("--ekg-top", head.offsetHeight + "px")).observe(head);
  addEventListener("scroll", mark, { passive: true }); mark();
};

window.startBasics = (root, RH, GROUPS) => { nav(root); heart(root); if (window.startElectrodes) startElectrodes(root); if (window.startLeads) startLeads(root); paper(root); if (window.startPatho) startPatho(root, RH, GROUPS); };
})();
