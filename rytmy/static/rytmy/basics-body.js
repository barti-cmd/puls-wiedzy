/* EKG od podstaw: miejsca przyklejania elektrod. Sylwetka w stylu ilustracji pacjenta z symulatora.
   Układ rysunku: x = 0 to środek mostka, prawa strona pacjenta jest po lewej stronie patrzącego. */
(() => {
const tx = s => window.I18N ? I18N.tx(s) : s;   // atrybuty wstawianych SVG tłumaczymy od razu
const Y4 = 208, Y5 = 241;   // wysokość IV międzyżebrza przy mostku i V międzyżebrza w linii środkowo-obojczykowej
/* id: [kolor, x, y, kod AHA, nazwa, miejsce (krótko), jak znaleźć, uwaga] */
const EL = {
  R: ["r", -170, 392, "RA", "Prawa ręka", "Prawy nadgarstek", "Wewnętrzna strona przedramienia, tuż nad nadgarstkiem. Wybierz miejsce bez kości i ścięgien.", "Nie myl z lewą ręką. Zamiana odwraca zapis w odprowadzeniu I."],
  L: ["y", 170, 392, "LA", "Lewa ręka", "Lewy nadgarstek", "Wewnętrzna strona przedramienia, na tej samej wysokości co po prawej.", "Ręce leżą luźno wzdłuż tułowia. Drżenie mięśni zakłóca zapis."],
  F: ["g", 48, 758, "LL", "Lewa noga", "Nad lewą kostką", "Wewnętrzna strona goleni, kilka centymetrów nad kostką.", "Od niej zależą odprowadzenia II, III i aVF, czyli ściana dolna."],
  N: ["k", -48, 758, "RL", "Prawa noga", "Nad prawą kostką", "Wewnętrzna strona goleni, kilka centymetrów nad kostką.", "To elektroda odniesienia. Nie tworzy odprowadzenia, ale bez niej zapis jest pełen zakłóceń."],
  V1: ["r", -15, Y4, "V1", "IV międzyżebrze, prawy brzeg mostka", "IV międzyżebrze przy prawym brzegu mostka", "Przesuń palec od wcięcia nad mostkiem w dół, aż wyczujesz poprzeczne zgrubienie: to kąt mostka. Obok leży II żebro, a pod nim II międzyżebrze. Zejdź jeszcze o dwa międzyżebrza.", "Najczęstszy błąd to naklejenie za wysoko, w II lub III międzyżebrzu."],
  V2: ["y", 15, Y4, "V2", "IV międzyżebrze, lewy brzeg mostka", "IV międzyżebrze przy lewym brzegu mostka", "Dokładnie naprzeciwko V1, po drugiej stronie mostka.", "V1 i V2 leżą na tej samej wysokości, tuż przy mostku, a nie nad brodawkami."],
  V3: ["g", 32.5, (Y4 + Y5) / 2, "V3", "W połowie drogi między V2 a V4", "W połowie między V2 a V4", "Najpierw naklej V4, a potem V3 w środku odcinka między V2 a V4.", "Może wypaść na żebrze. To prawidłowe miejsce."],
  V4: ["b", 50, Y5, "V4", "V międzyżebrze, linia środkowo-obojczykowa", "V międzyżebrze w linii środkowo-obojczykowej lewej", "Znajdź środek lewego obojczyka i poprowadź od niego pionową linię w dół, do V międzyżebrza. Zwykle wyczujesz tam uderzenie koniuszkowe.", "Nie kieruj się brodawką sutkową. U kobiet naklej elektrodę pod piersią."],
  V5: ["k", 72, Y5, "V5", "Linia pachowa przednia, wysokość V4", "Linia pachowa przednia na wysokości V4", "Linia schodzi pionowo od przedniego fałdu pachy. Przejdź od V4 poziomo w bok.", "Trzymaj poziom V4. Nie idź wzdłuż żebra, bo ono skręca w górę."],
  V6: ["v", 88.5, Y5, "V6", "Linia pachowa środkowa, wysokość V4", "Linia pachowa środkowa na wysokości V4", "Linia schodzi pionowo ze środka dołu pachowego. Odsuń rękę pacjenta, żeby ją zobaczyć.", "V4, V5 i V6 leżą na jednej poziomej linii."],
  V3R: ["x", -32.5, (Y4 + Y5) / 2, "V3R", "W połowie drogi między V1 a V4R", "W połowie między V1 a V4R", "Lustrzane odbicie V3.", "Użyj przewodu V3 i podpisz wydruk: V3R."],
  V4R: ["x", -50, Y5, "V4R", "V międzyżebrze, linia środkowo-obojczykowa prawa", "V międzyżebrze w linii środkowo-obojczykowej prawej", "Lustrzane odbicie V4.", "Najważniejsze z prawych odprowadzeń. Uniesienie ST od 0,5 mm (u mężczyzn przed 30. rokiem życia od 1 mm) przemawia za zawałem prawej komory."],
  V5R: ["x", -72, Y5, "V5R", "Linia pachowa przednia prawa, wysokość V4R", "Linia pachowa przednia prawa", "Lustrzane odbicie V5.", "Użyj przewodu V5 i podpisz wydruk: V5R."],
  V6R: ["x", -88.5, Y5, "V6R", "Linia pachowa środkowa prawa, wysokość V4R", "Linia pachowa środkowa prawa", "Lustrzane odbicie V6.", "Użyj przewodu V6 i podpisz wydruk: V6R."],
  V7: ["x", -84, Y5, "V7", "Linia pachowa tylna lewa, wysokość V6", "Linia pachowa tylna lewa", "Linia schodzi od tylnego fałdu pachy.", "Użyj przewodu V4 i podpisz wydruk: V7."],
  V8: ["x", -52, Y5, "V8", "Pod kątem dolnym lewej łopatki, wysokość V6", "Pod dolnym kątem lewej łopatki", "Wyczuj najniższy punkt łopatki i zostań na wysokości V6.", "Użyj przewodu V5 i podpisz wydruk: V8."],
  V9: ["x", -17, Y5, "V9", "Przy lewym brzegu kręgosłupa, wysokość V6", "Przy lewym brzegu kręgosłupa", "Tuż obok kręgosłupa, na tej samej wysokości co V6, V7 i V8.", "Użyj przewodu V6 i podpisz wydruk: V9."],
};
const COL = { r: "czerwona", y: "żółta", g: "zielona", k: "czarna", b: "brązowa", v: "fioletowa" };
const CHEST = ["V1", "V2", "V3", "V4", "V5", "V6"], LIMB = ["R", "L", "F", "N"];
const VIEW = {
  chest: { box: [-114, 100, 228, 228], on: CHEST, list: [...CHEST, ...LIMB], sel: "V1" },
  limb: { box: [-420, -4, 840, 840], on: [...LIMB, ...CHEST], list: [...LIMB, ...CHEST], sel: "R" },
  right: { box: [-114, 100, 228, 228], on: ["V1", "V2", "V3R", "V4R", "V5R", "V6R"], list: ["V3R", "V4R", "V5R", "V6R"], sel: "V4R", note: ["Kiedy je zrobić", "W zawale ściany dolnej (uniesienie ST w II, III i aVF), żeby sprawdzić, czy obejmuje prawą komorę. Wtedy nitrogliceryna może gwałtownie obniżyć ciśnienie."] },
  back: { box: [-114, 100, 228, 228], on: ["V7", "V8", "V9"], list: ["V7", "V8", "V9"], sel: "V8", back: 1, note: ["Kiedy je zrobić", "Gdy widzisz obniżenie ST w V1–V3, zwłaszcza z wysokim R. Może to być lustrzany obraz zawału ściany tylnej. W V7–V9 znaczenie ma już uniesienie ST o 0,5 mm (u mężczyzn przed 40. rokiem życia od 1 mm)."] },
};

/* połówki rysunku odbijane w pionie */
const both = s => `${s}<g transform="scale(-1 1)">${s}</g>`;
const RIB = [[17, 157, 36, 160, 47, 146], [11, 172, 45, 176, 76, 158], [11, 187, 46, 198, 80, 175], [11, 201, 48, 219, 84, 194], [11, 214, 48, 238, 86, 214], [11, 225, 50, 258, 87, 236], [10, 233, 46, 278, 87, 258], [34, 262, 56, 298, 85, 281], [50, 284, 64, 316, 82, 303]];
const rib = ([x, y, cx, cy, ex, ey]) => { const mx = .25 * x + .5 * cx + .25 * ex, my = .25 * y + .5 * cy + .25 * ey; return `<path d="M${x} ${y}Q${(x + cx) / 2} ${(y + cy) / 2} ${mx} ${my}" class="bd-cart"/><path d="M${mx} ${my}Q${(cx + ex) / 2} ${(cy + ey) / 2} ${ex} ${ey}" class="bd-rib"/>`; };
const ARM = '<path d="M80 147C108 143 124 158 128 186C134 224 143 262 153 296C164 330 174 368 181 404L161 410C149 378 137 340 129 304C117 268 103 238 95 206Z" class="pt-skin"/><path d="M160 402C156 424 160 440 168 452L172 464M181 400C190 418 191 434 186 450L184 466M168 452L166 440M179 468L178 448" class="bd-none"/><path d="M160 406C154 422 157 440 165 452C172 460 184 458 187 446C191 430 188 416 181 400Z" class="pt-skin"/><path d="M160 416C152 422 150 432 152 440M167 453L169 466M174 457L176 470M181 456L184 467" class="pt-finger"/><path d="M134 300Q143 303 152 298" class="pt-line faint"/>';
const LEG = '<path d="M89 500C89 560 80 606 74 648C76 690 70 740 60 788L38 788C33 740 27 690 29 648C22 600 15 550 13 500Z" class="pt-skin"/><path d="M37 780C28 800 27 818 40 823L68 823C76 814 66 798 61 780Z" class="pt-skin"/><path d="M42 636Q52 644 64 636M44 654Q53 660 62 654" class="pt-line faint"/><path d="M44 823V816M50 823V815M56 823V815M62 823V816" class="pt-line faint"/>';
const SHORT = '<path d="M-1 394H86C91 432 94 474 91 520L10 520L4 452L-1 446Z" class="pt-pants"/>';
const TORSO = '<path d="M-1 104H21C21 126 25 135 42 140C64 146 88 144 101 156C109 172 101 190 94 206C93 222 90 236 89 250C86 278 80 302 79 326C78 350 83 374 87 398H-1Z" class="bd-skin"/><path d="M21 112C21 126 25 135 42 140C64 146 88 144 101 156M94 206C93 222 90 236 89 250C86 278 80 302 79 326C78 350 83 374 87 398" class="bd-edge"/>';
const HEAD = '<ellipse cx="-37" cy="66" rx="6.5" ry="11" class="pt-skin"/><ellipse cx="37" cy="66" rx="6.5" ry="11" class="pt-skin"/><ellipse cx="0" cy="62" rx="37" ry="45" class="pt-skin"/>';
const FACE = '<path d="M-37 58Q-41 14 0 12Q41 14 37 58Q33 34 0 30Q-33 34 -37 58Z" class="pt-hair"/><path d="M-23 51Q-15 47 -7 51M7 51Q15 47 23 51" class="pt-brow"/><ellipse cx="-14" cy="62" rx="5.4" ry="3.3" class="pt-eyew"/><ellipse cx="14" cy="62" rx="5.4" ry="3.3" class="pt-eyew"/><circle cx="-14" cy="62" r="2.3" class="bd-pup"/><circle cx="14" cy="62" r="2.3" class="bd-pup"/><path d="M0 65Q-4 77 2 79" class="pt-line"/><path d="M-11 88Q0 93 11 88" class="pt-lips"/>';
const STERN = '<path d="M-20 149Q-9 154 0 150Q9 154 20 149L15 166Q11 171 11 174L12 216Q12 232 5 240L2 254H-2L-5 240Q-12 232 -12 216L-11 174Q-11 171 -15 166Z" class="bd-stern"/><path d="M-12 172H12" class="bd-angle"/>';
const HEART = '<path d="M-10 176C-24 184 -29 206 -24 224C-20 236 -6 240 10 243C28 247 44 251 50 245C56 236 46 212 34 196C28 184 20 176 12 170L6 160H-6Z" class="bd-heart"/><path d="M-20 160V186M4 172C0 156 8 148 18 152" class="bd-ves"/><path d="M14 184C20 206 32 226 47 242" class="bd-heartl"/>';
const FRONT = `<g>${both(LEG)}${both(SHORT)}${both(ARM)}<path d="M-20 96H20V124H-20Z" class="bd-skin"/>${both(TORSO)}${HEAD}${FACE}
<path d="M-20 100Q0 116 20 100" class="pt-line faint"/>${both('<path d="M15 148C36 138 60 146 95 144" class="bd-clav"/><path d="M9 223C20 234 48 238 64 226C78 215 89 204 96 188" class="pt-line"/><path d="M8 262C30 270 54 292 64 320" class="pt-line faint"/><circle cx="51" cy="214" r="3.6" class="bd-nip"/><path d="M79 372Q50 400 26 404" class="pt-line faint"/>')}<path d="M0 262V332" class="pt-line faint"/><path d="M-3 340Q0 345 3 340" class="pt-line"/>
<g data-k="heart">${HEART}</g><g data-k="ribs">${both(RIB.map(rib).join("") + '<path d="M16 149C36 139 62 147 97 143" class="bd-bone"/>')}${STERN}</g></g>`;
const SCAP = '<path d="M32 166C50 158 74 156 92 158C84 166 80 176 76 190C70 206 60 222 53 228C46 218 36 196 32 166Z" class="bd-scap"/><path d="M33 174C52 172 74 166 90 160" class="bd-scapl"/>';
const BRIB = [170, 184, 198, 212, 226, 240, 254, 268, 282].map((y, i) => `<path d="M7 ${y - 8}Q48 ${y - 10} ${i < 2 ? 78 : 86} ${y + 16}" class="bd-rib thin"/>`).join("");
const BACK = `<g>${both(LEG)}${both(SHORT)}${both(ARM)}<path d="M-20 96H20V124H-20Z" class="bd-skin"/>${both(TORSO)}${HEAD}<path d="M-38 74Q-44 12 0 10Q44 12 38 74Q30 100 0 102Q-30 100 -38 74Z" class="pt-hair"/>
<path d="M0 118V384" class="pt-line"/>${both('<path d="M36 236C52 232 66 236 84 220" class="pt-line faint"/>')}
<g data-k="ribs">${both(BRIB + SCAP)}${Array.from({ length: 15 }, (_, i) => `<rect x="-5.5" y="${134 + i * 12}" width="11" height="9" rx="3" class="bd-stern"/>`).join("")}</g></g>`;

const txt = (x, y, s, a = "start", c = "") => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
const GUIDE = {
  chest: s => `<path d="M${s * 50} 143V268M${s * 72} 204V288M${s * 88.5} 206V304M${s * 50} ${Y5}H${s * 96}" class="bd-gl"/><circle cx="${s * 50}" cy="143" r="2" class="bd-gd"/>${txt(s * 50, 134, "połowa obojczyka", "middle")}${txt(s * 69, 290, "linia pachowa przednia", s > 0 ? "end" : "start")}${txt(s * 85.5, 306, "linia pachowa środkowa", s > 0 ? "end" : "start")}
<path d="M${-s * 44} 150L${-s * 11} 171" class="bd-gp"/><circle cx="${-s * 11}" cy="171.5" r="1.8" class="bd-gd"/>${txt(-s * 46, 150, "kąt mostka", s > 0 ? "end" : "start")}
${[["II", 184], ["III", 199], ["IV", 215], ["V", 232]].map(([n, y]) => `<g data-ics="${n}"><circle cx="${-s * 36}" cy="${y - 1.5}" r="6.4" class="bd-ics"/>${txt(-s * 36, y + .8, n, "middle", "ics")}</g>`).join("")}`,
  back: `<path d="M-84 200V296M-53 228V276M-96 ${Y5}H-4" class="bd-gl"/>${txt(-81, 298, "linia pachowa tylna")}<path d="M-53 228L-74 262" class="bd-none"/><circle cx="53" cy="228" r="1.8" class="bd-gd"/><path d="M53 228L66 262" class="bd-gp"/>${txt(66, 270, "dolny kąt łopatki", "middle")}`,
};

window.startElectrodes = root => {
  const q = s => root.querySelector(s), qa = s => [...root.querySelectorAll(s)];
  const fig = q("[data-bd-fig]"), info = q("[data-bd-info]"), list = q("[data-bd-list]");
  const node = id => { const [c, x, y] = EL[id]; return `<g class="bd-el c-${c}" data-el="${id}" role="button" tabindex="0" aria-label="${id}: ${tx(EL[id][5])}" transform="translate(${x} ${y})"><g data-sc><circle r="21" class="hit"/><circle r="15" class="ring"/><circle r="13" class="dot"/><text y="${id.length > 2 ? 3.6 : 4.4}"${id.length > 2 ? ' class="s"' : ""}>${id}</text></g></g>`; };
  fig.innerHTML = `<svg viewBox="-114 100 228 228" role="group" aria-label="${tx("Sylwetka z miejscami przyklejania elektrod")}"><g data-side="front">${FRONT}</g><g data-side="back" hidden>${BACK}</g>
<g data-g="chest" class="bd-guide">${GUIDE.chest(1)}</g><g data-g="right" class="bd-guide" hidden>${GUIDE.chest(-1)}</g><g data-g="back" class="bd-guide" hidden>${GUIDE.back}</g>
<path data-half class="bd-half" d="M15 ${Y4}L50 ${Y5}"/>${Object.keys(EL).map(node).join("")}</svg><p class="bd-sides"><span data-sl></span><span data-sr></span></p>`;
  const svg = fig.querySelector("svg"), box = VIEW.chest.box.slice();
  let view = "chest", sel = "V1", raf = 0;
  const scale = () => { const w = svg.clientWidth || 480, k = box[2] / w * (w < 400 ? .82 : 1); svg.querySelectorAll("[data-sc]").forEach(n => n.setAttribute("transform", `scale(${(k * (view === "limb" && CHEST.includes(n.parentNode.dataset.el) ? .46 : 1)).toFixed(4)})`)); svg.style.setProperty("--u", (box[2] / w).toFixed(4)); };
  const zoom = to => {
    cancelAnimationFrame(raf); const from = box.slice(), t0 = performance.now(), dur = matchMedia("(prefers-reduced-motion: reduce)").matches || !fig.offsetParent ? 0 : 650;
    const step = now => { const u = dur ? Math.min(1, (now - t0) / dur) : 1, e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; to.forEach((v, i) => { box[i] = from[i] + (v - from[i]) * e; }); svg.setAttribute("viewBox", box.map(n => n.toFixed(2)).join(" ")); scale(); if (u < 1) raf = requestAnimationFrame(step); };
    step(t0);
  };
  const pick = id => {
    sel = id; const [c, , , aha, name, , how, warn] = EL[id], v = VIEW[view];
    info.innerHTML = `<h3><i class="ekg-dot c-${c}">${id}</i><span>${name}</span></h3><dl><dt>Jak znaleźć</dt><dd>${how}</dd><dt>Uwaga</dt><dd>${warn}</dd>${COL[c] ? `<dt>Przewód</dt><dd><span>${COL[c]}</span>, <span>oznaczenie</span> ${id}${id[0] === "V" ? " (C" + id[1] + ")" : ""}${aha !== id ? `; <span>w systemie AHA</span> ${aha}` : ""}</dd>` : ""}</dl>`;
    svg.querySelectorAll("[data-el]").forEach(n => { n.classList.toggle("on", n.dataset.el === id); }); const n = svg.querySelector(`[data-el="${id}"]`); if (document.activeElement !== n) n.parentNode.append(n);
    list.querySelectorAll("[data-el]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.el === id)));
    const ics = { V1: ["II", "III", "IV"], V2: ["II", "III", "IV"], V4: ["IV", "V"], V4R: ["IV", "V"] }[id] || []; svg.querySelectorAll("[data-ics]").forEach(g => g.classList.toggle("on", ics.includes(g.dataset.ics)));
    svg.querySelector("[data-half]").toggleAttribute("hidden", !(id === "V3" || id === "V3R") || view === "limb"); svg.querySelector("[data-half]").setAttribute("transform", id === "V3R" ? "scale(-1 1)" : "");
  };
  const show = (v, id) => {
    view = v; const V = VIEW[v];
    svg.querySelector('[data-side="front"]').toggleAttribute("hidden", !!V.back); svg.querySelector('[data-side="back"]').toggleAttribute("hidden", !V.back);
    svg.querySelectorAll("[data-el]").forEach(n => { n.toggleAttribute("hidden", !V.on.includes(n.dataset.el)); n.classList.toggle("dim", v === "right" && (n.dataset.el === "V1" || n.dataset.el === "V2") || v === "limb" && CHEST.includes(n.dataset.el)); });
    svg.querySelectorAll("[data-g]").forEach(g => g.toggleAttribute("hidden", g.dataset.g !== v)); svg.dataset.view = v;
    fig.querySelector("[data-sl]").textContent = V.back ? "lewa strona pacjenta" : "prawa strona pacjenta"; fig.querySelector("[data-sr]").textContent = V.back ? "prawa strona pacjenta" : "lewa strona pacjenta";
    qa("[data-bd-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.bdView === v)));
    list.innerHTML = `${V.note ? `<p class="tip"><b>${V.note[0]}.</b> <span>${V.note[1]}</span></p>` : ""}<ul>${V.list.map(k => `<li><button type="button" data-el="${k}" aria-pressed="false"><i class="ekg-dot c-${EL[k][0]}">${k}</i><span>${EL[k][5]}</span></button></li>`).join("")}</ul>`;
    zoom(V.box); pick(id || V.sel);
  };
  const go = id => { if (!VIEW[view].on.includes(id) || view === "chest" && LIMB.includes(id) || view === "limb" && CHEST.includes(id) || view === "right" && !VIEW.right.list.includes(id)) show(LIMB.includes(id) ? "limb" : "chest", id); else pick(id); };
  qa("[data-bd-view]").forEach(b => b.addEventListener("click", () => show(b.dataset.bdView)));
  svg.addEventListener("click", e => { const g = e.target.closest("[data-el]"); if (g) go(g.dataset.el); });
  svg.addEventListener("keydown", e => { const g = e.target.closest("[data-el]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(g.dataset.el); } });
  list.addEventListener("click", e => { const b = e.target.closest("[data-el]"); if (b) { const id = b.dataset.el; go(id); const nb = list.querySelector(`[data-el="${id}"]`); if (nb) nb.focus({ preventScroll: true }); if (innerWidth < 900) q("[data-bd-fig]").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); } });
  const layer = (sel, k) => { const f = () => svg.classList.toggle("no-" + k, !q(sel).checked); q(sel).addEventListener("change", f); f(); };
  layer("[data-bd-ribs]", "ribs"); layer("[data-bd-lines]", "lines"); layer("[data-bd-heart]", "heart");
  new ResizeObserver(scale).observe(svg); show("chest");
};
})();
