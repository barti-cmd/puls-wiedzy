/* EKG od podstaw: co widzi każde z 12 odprowadzeń. Wektor serca (BEAT.vec) rzutowany na oś wybranego odprowadzenia. */
(() => {
const B = window.BEAT, LAYOUT = ["I", "aVR", "V1", "V4", "II", "aVL", "V2", "V5", "III", "aVF", "V3", "V6"];
const DEG = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 }, HDEG = { V1: 115, V2: 95, V3: 76, V4: 56, V5: 32, V6: 8 };
const WALL = {
  inf: { n: "Ściana dolna", s: "Dolna", l: ["II", "III", "aVF"], a: "Zwykle prawa tętnica wieńcowa, rzadziej gałąź okalająca.", m: "Zmiany lustrzane: aVL i I. Przy uniesieniu ST dołóż V4R." },
  lat: { n: "Ściana boczna", s: "Boczna", l: ["I", "aVL", "V5", "V6"], a: "Gałąź okalająca albo gałąź diagonalna.", m: "Zmiany lustrzane: II, III i aVF." },
  sep: { n: "Przegroda", s: "Przegroda", l: ["V1", "V2"], a: "Gałąź przednia zstępująca.", m: "Obniżenie ST w V1–V3: sprawdź ścianę tylną w V7–V9." },
  ant: { n: "Ściana przednia", s: "Przednia", l: ["V3", "V4"], a: "Gałąź przednia zstępująca.", m: "Często zajęta razem z przegrodą, wtedy zmiany są w V1–V4." },
  avr: { n: "Podstawa serca", s: "Podstawa", l: ["aVR"], a: "Uniesienie ST w aVR i rozległe obniżenie w innych odprowadzeniach: pomyśl o zwężeniu pnia lewej tętnicy wieńcowej albo kilku tętnic naraz.", m: "Patrzy od góry i od prawej, do wnętrza lewej komory." },
};
const of = l => Object.keys(WALL).find(k => WALL[k].l.includes(l));
/* bieguny, prawidłowy obraz, na co uważać */
const INFO = {
  I: ["lewa ręka (+), prawa ręka (−)", "P, QRS i T dodatnie. Często małe q.", "Wszystko odwrócone? Najpierw sprawdź, czy nie zamieniono elektrod na rękach."],
  II: ["lewa noga (+), prawa ręka (−)", "Wyraźny załamek P i wysoki R, bo pobudzenie biegnie prawie wzdłuż tej osi.", "Najlepsze do oceny rytmu, dlatego drukuje się je jako długi pasek."],
  III: ["lewa noga (+), lewa ręka (−)", "Zmienny. Mały Q i ujemny T tylko w III mogą być prawidłowe.", "Uniesienie ST wyższe w III niż w II wskazuje raczej na prawą tętnicę wieńcową."],
  aVR: ["prawa ręka (+), średnia z lewej ręki i lewej nogi (−)", "P, QRS i T ujemne, bo pobudzenie ucieka od tego punktu.", "Dodatni QRS w aVR: zamienione elektrody, częstoskurcz komorowy albo zatrucie lekami trójpierścieniowymi."],
  aVL: ["lewa ręka (+), średnia z prawej ręki i lewej nogi (−)", "Niski QRS, bo pobudzenie biegnie prawie w poprzek tej osi.", "Obniżenie ST w aVL bywa pierwszym, lustrzanym śladem zawału ściany dolnej."],
  aVF: ["lewa noga (+), średnia z obu rąk (−)", "P i QRS dodatnie.", "Razem z odprowadzeniem I pozwala szybko ocenić oś serca."],
  V1: ["elektroda V1 (+), średnia z trzech kończyn (−)", "Małe r i głębokie S (rS). T może być ujemny, a P dwufazowy.", "Tu najlepiej widać blok prawej odnogi (rSR′) i załamki P."],
  V2: ["elektroda V2 (+), średnia z trzech kończyn (−)", "Małe r, głębokie S, dodatni T.", "Obniżenie ST z wysokim R może oznaczać zawał ściany tylnej."],
  V3: ["elektroda V3 (+), średnia z trzech kończyn (−)", "R i S podobnej wysokości. To strefa przejściowa.", "R nie rośnie od V1 do V4? Sprawdź elektrody i pomyśl o przebytym zawale ściany przedniej."],
  V4: ["elektroda V4 (+), średnia z trzech kończyn (−)", "R wyższy od S. Elektroda leży blisko koniuszka.", "W zawale ściany przedniej uniesienie ST bywa tu największe."],
  V5: ["elektroda V5 (+), średnia z trzech kończyn (−)", "Małe q, wysoki R, małe S.", "Bardzo wysoki R w V5–V6 razem z głębokim S w V1 sugeruje przerost lewej komory."],
  V6: ["elektroda V6 (+), średnia z trzech kończyn (−)", "Małe q i wysoki R, prawie bez S.", "Szeroki, zazębiony R bez q: blok lewej odnogi."],
};
const f = n => n.toFixed(1), rad = d => d * Math.PI / 180;
const eye = (ux, uy) => `<path d="M-17 0Q0 -15 17 0Q0 15 -17 0Z" class="ld-eye"/><g transform="translate(${(-ux * 4).toFixed(1)} ${(-uy * 1.6).toFixed(1)})"><circle r="6" class="ld-iris"/><circle r="2.6" class="ld-pup"/></g>`;

/* ---------- płaszczyzna czołowa ---------- */
const C = 210, FY = 196, FR = 138;
const frontal = () => {
  const end = (d, r) => [C + Math.cos(rad(d)) * r, FY + Math.sin(rad(d)) * r];
  const T = { R: end(-150, 158), L: end(-30, 158), F: end(90, 158) };
  return `<path d="M168 20C168 40 150 50 120 56C78 64 60 84 52 130L22 250L52 258L84 150C92 210 96 250 92 330L98 412H322L328 330C324 250 328 210 336 150L368 258L398 250L368 130C360 84 342 64 300 56C270 50 252 40 252 20Z" class="ld-body"/>
<path d="M${f(T.R[0])} ${f(T.R[1])}L${f(T.L[0])} ${f(T.L[1])}L${f(T.F[0])} ${f(T.F[1])}Z" class="ld-tri"/>
<circle cx="${C}" cy="${FY}" r="${FR}" class="ld-circ"/>${Object.entries(DEG).map(([l, d]) => { const a = end(d, FR), b = end(d + 180, FR); return `<path d="M${f(b[0])} ${f(b[1])}L${f(a[0])} ${f(a[1])}" class="ld-ax" data-ax="${l}"/>`; }).join("")}
<g transform="translate(${C} ${FY})"><path d="M-34 -46C-56 -32 -58 10 -40 32C-16 50 34 68 60 60C70 42 54 -4 28 -38C8 -52 -18 -54 -34 -46Z" class="ld-heart"/><path d="M-6 -46C4 -20 26 24 56 58" class="ld-sept"/>
<path d="M-40 32C-16 50 34 68 58 61" class="ld-wall" data-wall="inf"/><path d="M62 50C62 24 48 -12 28 -38" class="ld-wall" data-wall="lat"/><path d="M-41 -40C-26 -53 -4 -56 14 -48" class="ld-wall" data-wall="avr"/></g>
${Object.entries(DEG).map(([l, d]) => { const p = end(d, FR + 21); return `<g data-lead="${l}" class="ld-lab"><circle cx="${f(p[0])}" cy="${f(p[1])}" r="19"/><text x="${f(p[0])}" y="${f(p[1] + 4.5)}" text-anchor="middle">${l}</text></g>`; }).join("")}`;
};
/* ---------- płaszczyzna pozioma: widok z góry, przód na dole ---------- */
const HX = 241, HY = 188, RX = 176, RY = 128, EX = 210, EYC = 176;
const hit = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)), ox = (HX - EX) / RX, oy = (HY - EYC) / RY, dx = c / RX, dy = s / RY, a = dx * dx + dy * dy, b = 2 * (ox * dx + oy * dy), q = ox * ox + oy * oy - 1; return (-b + Math.sqrt(b * b - 4 * a * q)) / (2 * a); };
const arc = (cx, cy, r, a, b) => `M${f(cx + r * Math.cos(rad(a)))} ${f(cy + r * Math.sin(rad(a)))}A${r} ${r} 0 0 1 ${f(cx + r * Math.cos(rad(b)))} ${f(cy + r * Math.sin(rad(b)))}`;
const horizontal = () => `<ellipse cx="${EX}" cy="${EYC}" rx="${RX}" ry="${RY}" class="ld-body"/><ellipse cx="${EX}" cy="${EYC}" rx="${RX - 13}" ry="${RY - 13}" class="ld-chest"/>
<path d="M190 82C130 70 62 112 58 178C58 232 104 274 158 276C176 262 160 236 158 206C156 160 194 130 190 82Z" class="ld-lung"/><path d="M230 82C290 70 358 112 362 178C362 226 336 256 306 268C318 236 316 176 284 152C254 136 226 122 230 82Z" class="ld-lung"/>
<rect x="192" y="288" width="36" height="13" rx="5" class="ld-bone"/><circle cx="210" cy="72" r="19" class="ld-bone"/><path d="M210 53V36M193 62L176 48M227 62L244 48" class="ld-bone l"/><circle cx="238" cy="103" r="9" class="ld-aorta"/>
<path d="M196 156C168 172 162 214 186 242C206 256 240 258 260 246C232 244 206 214 214 170C212 158 204 152 196 156Z" class="ld-rv"/><circle cx="246" cy="198" r="37" class="ld-lv"/><circle cx="246" cy="198" r="21" class="ld-cav"/>
<path d="${arc(246, 198, 37, 112, 212)}" class="ld-wall" data-wall="sep"/><path d="${arc(246, 198, 37, 38, 106)}" class="ld-wall" data-wall="ant"/><path d="${arc(246, 198, 37, -48, 32)}" class="ld-wall" data-wall="lat"/>
${Object.entries(HDEG).map(([l, d]) => { const r = hit(d), c = Math.cos(rad(d)), s = Math.sin(rad(d)); return `<path d="M${f(HX - c * 92)} ${f(HY - s * 92)}L${f(HX + c * r)} ${f(HY + s * r)}" class="ld-ax" data-ax="${l}"/><g data-lead="${l}" class="ld-lab"><circle cx="${f(HX + c * (r + 6))}" cy="${f(HY + s * (r + 6))}" r="16.5"/><text x="${f(HX + c * (r + 6))}" y="${f(HY + s * (r + 6) + 4.5)}" text-anchor="middle">${l}</text></g>`; }).join("")}
<text x="210" y="16" text-anchor="middle" class="ld-dir">tył (kręgosłup)</text><text x="66" y="350" text-anchor="middle" class="ld-dir">prawa strona</text><text x="366" y="350" text-anchor="middle" class="ld-dir">lewa strona</text>`;

window.startLeads = root => {
  const q = s => root.querySelector(s), { animate, fluid, reduce, tx } = window.BASICS;
  const grid = q("[data-ld-grid]"), fig = q("[data-ld-fig]"), one = q("[data-ld-one]"), info = q("[data-ld-info]"), walls = q("[data-ld-walls]"), btn = q("[data-ld-play]");
  let sel = "II", time = 196, playing = !reduce.matches, geo = null, wake = () => {};
  const T0 = -70, T1 = 640;
  const curve = (l, a, b, x, y0, k) => { let d = ""; for (let t = a; t <= b; t += 3) d += (d ? "L" : "M") + f(x(t)) + " " + f(y0 - B.lead(l, t) * k); return d; };
  grid.innerHTML = LAYOUT.map(l => `<button type="button" data-lead="${l}" class="w-${of(l)}" aria-pressed="false"><span data-cell="${l}"></span><b>${l}</b> <small>${WALL[of(l)].s}</small></button>`).join("");
  let dots = [], cell = null;
  const cells = w => {
    const W = Math.floor((w - (w < 440 ? 15 : 24)) / 4) - 2, H = Math.round(Math.max(82, W * .92)), X = t => (t - T0) / (T1 - T0) * W, k = H * .31, base = H * .57, mm = X(40) - X(0);
    let s = ""; for (let x = X(0) % (mm * 5); x < W; x += mm * 5) s += `M${f(x)} 0V${H}`; for (let y = base % (k / 2); y < H; y += k / 2) s += `M0 ${f(y)}H${W}`;
    grid.querySelectorAll("[data-cell]").forEach(n => { const l = n.dataset.cell; n.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><rect width="${W}" height="${H}" class="ek-pap"/><path d="${s}" class="ek-gb"/><path d="${curve(l, T0, T1, X, base, k)}" class="ek-tr"/><circle r="${W < 100 ? 3.6 : 4.6}" class="ld-dot" data-dot="${l}"/></svg>`; });
    dots = [...grid.querySelectorAll("[data-dot]")]; cell = { X, base, k };
  };
  walls.innerHTML = Object.entries(WALL).map(([k, w]) => `<div class="w-${k}" data-w="${k}"><h4>${w.n}</h4><p class="ekg-wl">${w.l.map(l => `<button type="button" data-lead="${l}">${l}</button>`).join("")}</p><p>${w.a}</p><p class="mut">${w.m}</p></div>`).join("");

  const build = () => {
    const h = sel[0] === "V", ox = h ? HX : C, oy = h ? HY : FY, d = h ? HDEG[sel] : DEG[sel], R = h ? hit(d) + 42 : FR + 58, ux = Math.cos(rad(d)), uy = Math.sin(rad(d)), K = h ? 96 : 112;
    const xy = t => { const v = B.vec(t); return [v[0] * K, (h ? v[2] : v[1]) * K]; };
    let loop = ""; for (let t = 160; t <= 250; t += 2) { const p = xy(t); loop += (loop ? "L" : "M") + f(ox + p[0]) + " " + f(oy + p[1]); }
    const back = h ? 92 : FR, ex = ox + ux * R, ey = oy + uy * R;
    fig.innerHTML = `<svg viewBox="${h ? "-12 0 460 384" : "-14 0 448 412"}" role="img" aria-label="${tx(h ? "Przekrój klatki piersiowej z góry z odprowadzeniami V1–V6" : "Trójkąt Einthovena i osie odprowadzeń kończynowych")}" class="w-${of(sel)}">${h ? horizontal() : frontal()}
<path d="M${f(ox - ux * back)} ${f(oy - uy * back)}L${f(ox + ux * (h ? hit(d) - 10 : FR + 2))} ${f(oy + uy * (h ? hit(d) - 10 : FR + 2))}" class="ld-sel"/><path d="${loop}" class="ld-loop"/>
<path data-perp class="ld-perp"/><path data-proj class="ld-proj"/><g data-arrow class="hb-vec"><path class="o"/><path class="i"/></g>
<g transform="translate(${f(ex)} ${f(ey)})">${eye(ux, uy)}</g><text x="${f(ox - ux * (back + 13))}" y="${f(oy - uy * (back + 13) + 6)}" text-anchor="middle" class="ld-sgn">−</text><text x="${f(ox + ux * (R - (h ? 18 : 15)) - uy * 22)}" y="${f(oy + uy * (R - (h ? 18 : 15)) + ux * 22 + 6)}" text-anchor="middle" class="ld-sgn">+</text></svg>`;
    fig.querySelectorAll("[data-wall]").forEach(n => n.classList.add("w-" + n.dataset.wall)); fig.querySelectorAll("[data-wall]").forEach(n => n.classList.toggle("on", n.dataset.wall === of(sel)));
    fig.querySelectorAll("[data-lead]").forEach(n => n.classList.toggle("on", n.dataset.lead === sel));
    const svg = fig.firstElementChild; geo = { xy, ox, oy, ux, uy, perp: svg.querySelector("[data-perp]"), proj: svg.querySelector("[data-proj]"), arr: svg.querySelector("[data-arrow]") };
    q("[data-ld-name]").textContent = sel; q("[data-ld-plane]").textContent = h ? "Klatka piersiowa widziana z góry, przód na dole" : "Widok z przodu, płaszczyzna czołowa";
    q("[data-ld-cap]").textContent = "Czarna strzałka to chwilowy kierunek pobudzenia. Kolorowy odcinek na osi to jej rzut, czyli dokładnie to, co rysuje pisak.";
  };
  let ow = 0;
  const strip = w => { if (w) ow = w; if (!ow) return; const h = 118, x = t => (t + 70) / 833 * ow, m = x(40) - x(0), k = 44, lo = Math.min(...Array.from({ length: 131 }, (_, i) => B.lead(sel, 140 + i))), y0 = Math.min(74, h - 11 + lo * k);   // głęboki zespół (aVR) mieści się w pasku
     let s = ""; for (let i = x(-40) % (m * 5); i < ow; i += m * 5) s += `M${f(i)} 0V${h}`; for (let i = y0 % (k / 2); i < h; i += k / 2) s += `M0 ${f(i)}H${ow}`;
    one.innerHTML = `<svg viewBox="0 0 ${ow} ${h}" width="${ow}" height="${h}" class="w-${of(sel)}" aria-hidden="true"><rect width="${ow}" height="${h}" rx="10" class="ek-pap"/><path d="${s}" class="ek-gb"/><path d="M0 ${y0}H${ow}" class="ld-zero"/><path d="${curve(sel, -70, 763, x, y0, k)}" class="ek-tr"/><path data-bar class="ld-bar"/><circle data-pt r="6" class="ld-dot big"/></svg>`; one.geo = { x, y0, k }; };
  const paint = () => {
    const t = B.cyc(time), tw = t > 763 ? t - B.RR : t;
    dots.forEach(n => { const on = tw >= T0 && tw <= T1; n.style.opacity = on ? 1 : 0; if (on) { n.setAttribute("cx", f(cell.X(tw))); n.setAttribute("cy", f(cell.base - B.lead(n.dataset.dot, t) * cell.k)); } });
    if (geo) { const [vx, vy] = geo.xy(t), L = Math.hypot(vx, vy), { ox, oy, ux, uy } = geo, p = vx * ux + vy * uy, x1 = ox + vx, y1 = oy + vy, fx = ox + ux * p, fy = oy + uy * p;
      const vis = L > 5; geo.arr.style.display = geo.perp.style.display = geo.proj.style.display = vis ? "" : "none";
      if (vis) { const nx = vx / L, ny = vy / L, h = Math.min(14, L * .5), w = h * .55, bx = x1 - nx * h, by = y1 - ny * h, d = `M${f(ox)} ${f(oy)}L${f(bx)} ${f(by)}M${f(x1)} ${f(y1)}L${f(bx - ny * w)} ${f(by + nx * w)}L${f(bx + ny * w)} ${f(by - nx * w)}Z`; [...geo.arr.children].forEach(n => n.setAttribute("d", d)); geo.perp.setAttribute("d", `M${f(x1)} ${f(y1)}L${f(fx)} ${f(fy)}`); geo.proj.setAttribute("d", `M${f(ox)} ${f(oy)}L${f(fx)} ${f(fy)}`); } }
    if (one.geo) { const { x, y0, k } = one.geo, y = y0 - B.lead(sel, t) * k; const c = one.querySelector("[data-pt]"); c.setAttribute("cx", f(x(tw))); c.setAttribute("cy", f(y)); one.querySelector("[data-bar]").setAttribute("d", `M${f(x(tw))} ${y0}V${f(y)}`); }
  };
  const pick = l => {
    sel = l; const w = WALL[of(l)], i = INFO[l], h = l[0] === "V";
    info.innerHTML = `<h3>${h ? "Odprowadzenie przedsercowe" : "Odprowadzenie kończynowe"} ${l}</h3><dl><dt>Bieguny</dt><dd>${i[0]}</dd><dt>Pokazuje</dt><dd><span>${w.n}</span>${h ? "" : `, <span>kąt</span> ${String(DEG[l]).replace("-", "−")}°`}</dd><dt>Prawidłowo</dt><dd>${i[1]}</dd><dt>Zwróć uwagę</dt><dd>${i[2]}</dd></dl>`;
    grid.querySelectorAll("[data-lead]").forEach(b => { b.setAttribute("aria-pressed", String(b.dataset.lead === l)); b.classList.toggle("kin", of(b.dataset.lead) === of(l)); });
    walls.querySelectorAll("[data-w]").forEach(d => d.classList.toggle("on", d.dataset.w === of(l)));
    build(); strip(); paint();
  };
  const click = e => { const b = e.target.closest("[data-lead]"); if (b) pick(b.dataset.lead); };
  grid.addEventListener("click", click); fig.addEventListener("click", click);
  walls.addEventListener("click", e => { click(e); if (e.target.closest("[data-lead]")) q(".ekg-leads").scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth", block: "start" }); });
  const label = () => { btn.textContent = playing ? "Zatrzymaj" : "Odtwórz"; }; btn.addEventListener("click", () => { playing = !playing; label(); wake(); }); label();
  fluid(grid, w => { cells(w); paint(); }); fluid(one, w => { strip(w); paint(); }); pick("II");
  wake = animate(q(".ekg-leads"), dt => { if (!playing) return; const t = B.cyc(time); time += dt * (t > 150 && t < 260 ? .045 : t < 530 ? .16 : .5); paint(); }); wake();
};
})();
