/* Porównywarka: dwa rytmy obok siebie, kryteria z wyróżnionymi różnicami i wskazówka, jak je odróżnić. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const PAIRS = [
  ["af", "afl", "AF: brak fal przedsionkowych, odstępy RR całkowicie nieregularne. Trzepotanie: „zęby piły” ok. 300/min w II, III, aVF, komory często równo 150/min (2:1) albo 75/min (4:1)."],
  ["vt", "svt", "Najpierw szerokość QRS. Szybki, miarowy rytm z szerokimi QRS traktuj jak VT, dopóki nie udowodnisz inaczej (za VT: dysocjacja AV, pobudzenia przewiedzione i zsumowane). SVT ma wąskie QRS, bez widocznych P."],
  ["mob1", "mob2", "Wenckebach: PR wydłuża się z każdym pobudzeniem, aż QRS wypada; po przerwie PR jest najkrótszy. Mobitz II: PR stały, QRS wypada nagle – ryzyko bloku całkowitego."],
  ["mob2", "avb3", "W Mobitz II część załamków P jest przewiedziona ze stałym PR. W bloku III° żadne P nie jest przewiedzione: PR „pływa”, P i QRS mają własne, niezależne tempo."],
  ["avb1", "mob1", "W bloku I° każde P ma swój QRS, tylko PR jest stale dłuższy niż 200 ms. W Wenckebachu PR rośnie, aż jeden QRS wypada."],
  ["stemi_ant", "perik", "STEMI: uniesienie ST w odprowadzeniach jednej tętnicy, wypukłe, z obniżeniem lustrzanym. Zapalenie osierdzia: uniesienie rozlane, wklęsłe, bez odbić (poza aVR), z obniżeniem PR."],
  ["nstemi", "digox", "Niedokrwienie: poziome obniżenie ST, często ujemne T i uniesienie ST w aVR. Digoksyna: nieckowate, opadające ST („wąs Salvadora Dalego”), krótki QT, często wolniejszy rytm."],
  ["vf", "tdp", "VF to chaos bez powtarzalnego wzoru. Torsades de pointes: szerokie zespoły, których amplituda rośnie i maleje wrzecionowato, jakby skręcały się wokół linii – zwykle na tle wydłużonego QT."],
  ["sbrady", "junc", "Bradykardia zatokowa: prawidłowe P przed każdym QRS. Rytm węzłowy: brak P albo P odwrócone tuż przed lub tuż za QRS, PR krótki."],
  ["lbbb", "rbbb", "LBBB: w V1 szeroki, głęboki zespół ujemny, w V6 szeroki, karbowany R. RBBB: rSR' („uszy królika”) w V1–V2 i szerokie S w I oraz V6."],
  ["hyperk", "stemi_ant", "Hiperkaliemia: wysokie, wąskie, symetryczne („namiotowe”) T w wielu odprowadzeniach, spłaszczone P, poszerzanie QRS. W zawale T są szerokie, z uniesieniem ST w obszarze jednej tętnicy."],
  ["pe", "stemi_inf", "Zatorowość: tachykardia zatokowa, S1Q3T3, ujemne T w V1–V3 (przeciążenie prawej komory). Zawał dolny: uniesienie ST w II, III, aVF z obniżeniem w aVL."],
  ["nsr", "sarr", "Niemiarowość zatokowa: załamki P identyczne i przed każdym QRS, ale odstępy RR zmieniają się falami z oddechem."],
  ["pvc", "bigem", "Pojedyncze PVC pojawiają się nieregularnie na tle rytmu zatokowego. W bigeminii co drugi zespół jest dodatkowy – stały wzór."],
  ["lqt", "hypoth", "Oba mają długi QT. W hipotermii dochodzi wolny rytm, garb na końcu QRS (fala Osborna) i drżenie linii od dreszczy."],
  ["wpw", "lbbb", "Oba mają szerokie QRS. W WPW PR jest krótki, a QRS zaczyna się łagodną falą delta. W LBBB PR jest prawidłowy, a szeroki zespół ma typowy kształt w V1 i V6."],
];
const ROWS = [["Częstość", "rate"], ["Miarowość", "regularity"], ["Załamki P", "p_waves"], ["Odstęp PR", "pr"], ["Zespoły QRS", "qrs"]];

window.startCompare = (root, RH) => {
  const BY = Object.fromEntries(RH.map(r => [r.slug, r]));
  const ok = RH.filter(r => EKG.has(r.slug));
  const opts = ok.map(r => `<option value="${r.slug}">${esc(r.name)}</option>`).join("");
  root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="atlas">Porównaj dwa rytmy <small>obok siebie, z różnicami</small></h3>
      <div class="a-tools"><label class="label" for="cmpLead">Odprowadzenie</label><select id="cmpLead" data-cmp-lead>${Object.keys(EKG.LEADS).map(l => `<option${l === "II" ? " selected" : ""}>${l}</option>`).join("")}</select></div></div>
    <div class="cmp-pairs"><span class="label">Klasyczne pułapki</span>${PAIRS.map(([a, b], i) => BY[a] && BY[b] ? `<button type="button" class="chip-btn" data-pair="${i}">${esc(BY[a].name.replace(/ \(.*\)/, ""))} / ${esc(BY[b].name.replace(/ \(.*\)/, ""))}</button>` : "").join("")}</div>
    <div class="cmp-grid">${["a", "b"].map(k => `<div class="cmp-col"><select data-cmp-sel="${k}" aria-label="Rytm ${k === "a" ? "pierwszy" : "drugi"}">${opts}</select><div class="monitor"><div class="cv" data-cmp-scope="${k}"></div></div><p class="mut mono" data-cmp-m="${k}"></p></div>`).join("")}</div>
    <div data-cmp-tip></div>
    <div class="tw-scroll"><table class="crit cmp-table"><thead><tr><th></th><th data-cmp-h="a"></th><th data-cmp-h="b"></th></tr></thead><tbody data-cmp-body></tbody></table></div>`;
  const $ = s => root.querySelector(s);
  const scopes = {}, meas = {};
  ["a", "b"].forEach(k => { scopes[k] = new EKG.Scope($(`[data-cmp-scope="${k}"]`), { style: "paper", channels: [{ type: "ecg", lead: "II" }] }); });
  const fmt = m => [m.rate ? `${m.rate}/min` : "częstość: –", m.pr ? `PR ${m.pr} ms` : "PR –", m.qrs ? `QRS ${m.qrs} ms` : "", m.qt ? `QT ${m.qt} ms` : "", m.axis != null ? `oś ${m.axis}°` : ""].filter(Boolean).join(" · ");
  const draw = () => {
    const a = $('[data-cmp-sel="a"]').value, b = $('[data-cmp-sel="b"]').value;
    [["a", a], ["b", b]].forEach(([k, s]) => { const sig = EKG.build(s); scopes[k].set(sig); meas[k] = EKG.measure(sig); $(`[data-cmp-m="${k}"]`).textContent = fmt(meas[k]); $(`[data-cmp-h="${k}"]`).textContent = BY[s].name; });
    $("[data-cmp-body]").innerHTML = ROWS.map(([lab, f]) => { const diff = BY[a][f] !== BY[b][f]; return `<tr class="${diff ? "diff" : ""}"><th scope="row">${lab}</th><td>${esc(BY[a][f])}</td><td>${esc(BY[b][f])}</td></tr>`; }).join("")
      + `<tr><th scope="row">Jak rozpoznać</th><td>${esc(BY[a].tip)}</td><td>${esc(BY[b].tip)}</td></tr>`;
    const p = PAIRS.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
    $("[data-cmp-tip]").innerHTML = p ? `<div class="cmp-tip"><span class="label">Jak odróżnić</span><p>${esc(p[2])}</p></div>` : a === b ? `<p class="mut">Wybierz dwa różne rytmy.</p>` : "";
    root.querySelectorAll("[data-pair]").forEach(x => x.setAttribute("aria-pressed", PAIRS[+x.dataset.pair] === p));
  };
  root.querySelectorAll("[data-cmp-sel]").forEach(s => s.onchange = draw);
  $("[data-cmp-lead]").onchange = e => ["a", "b"].forEach(k => scopes[k].setLead(e.target.value));
  root.querySelectorAll("[data-pair]").forEach(x => x.onclick = () => { const [a, b] = PAIRS[+x.dataset.pair]; $('[data-cmp-sel="a"]').value = a; $('[data-cmp-sel="b"]').value = b; draw(); });
  $('[data-cmp-sel="a"]').value = "af"; $('[data-cmp-sel="b"]').value = "afl"; draw();
};
})();
