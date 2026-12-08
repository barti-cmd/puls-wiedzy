/* Panel prowadzącego: ustawia rytm i pacjenta w sali, czyta dziennik kursanta. */
(() => {
const C = JSON.parse(document.getElementById("room-cfg").textContent);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const csrf = document.querySelector("meta[name=csrf-token]").content;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TY = { shock: "Wyładowanie", charge: "Ładowanie", drug: "Lek", cpr: "RKO", pads: "Elektrody", pace: "Stymulacja", analyze: "Analiza AED", sync: "SYNC", energy: "Energia",
  pt_bp: "Ciśnienie", pt_glu: "Glikemia", pt_temp: "Temperatura", pt_listen: "Osłuchiwanie", pt_o2: "Tlen", pt_airway: "Drogi oddechowe", pt_abcde: "ABCDE", pt_gcs: "GCS", pt_sample: "Wywiad SAMPLE", pt_tq: "Opaska uciskowa", summary: "Wynik scenariusza", choice: "Decyzja", proc: "Zabieg", cause: "Zgłoszona przyczyna", pt_temp: "Temperatura" };
$("[data-i-rhythm]").innerHTML = C.groups.map((g, gi) => { const rs = C.rhythms.filter(r => r.group === gi); return rs.length ? `<optgroup label="${g}">${rs.map(r => `<option value="${r.slug}">${esc(r.name)}</option>`).join("")}</optgroup>` : ""; }).join("");
const st = C.state || {};
$("[data-i-rhythm]").value = st.slug || "nsr"; $("[data-i-state]").value = st.state || "stable"; $("[data-i-ctx]").value = st.ctx || "";
$$("[data-i-art]").forEach(c => c.checked = !!(st.art || {})[c.dataset.iArt]);
$$("[data-i-pt]").forEach(el => { const v = (st.pt || {})[el.dataset.iPt]; if (v != null) el.value = v; });
const status = t => $("[data-i-status]").textContent = t;
$("[data-i-send]").onclick = async () => {
  const art = {}, pt = {};
  $$("[data-i-art]").forEach(c => art[c.dataset.iArt] = c.checked);
  $$("[data-i-pt]").forEach(el => { if (el.value !== "") pt[el.dataset.iPt] = el.value; });
  try {
    const r = await fetch(C.urls.set, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
      body: JSON.stringify({ slug: $("[data-i-rhythm]").value, state: $("[data-i-state]").value, ctx: $("[data-i-ctx]").value, art, pt }) });
    const j = await r.json(); status(r.ok ? `Wysłano (wersja ${j.version}) o ${new Date().toLocaleTimeString("pl-PL")}` : j.error);
  } catch (e) { status("Brak połączenia."); }
};
/* gotowe zestawy zajęć: kolejne przypadki do wysłania jednym kliknięciem */
const PRESETS = [
  ["Zajęcia 1: Bradykardie", [
    ["Bradykardia zatokowa, bez objawów", "sbrady", "stable", "68 l., zawroty głowy rano, BP 128/76."],
    ["Blok AV II° Mobitz II", "mob2", "stable", "74 l., osłabienie, BP 118/70 – ryzyko asystolii."],
    ["Blok całkowity z objawami", "avb3", "unstable", "79 l., omdlenie, BP 76/40, splątana."],
    ["Asystolia", "asys", "arrest", "Traci przytomność na noszach."]]],
  ["Zajęcia 2: Tachykardie", [
    ["SVT stabilny", "svt", "stable", "28 l., kołatanie serca od godziny, BP 120/78."],
    ["Migotanie przedsionków niestabilne", "af", "unstable", "71 l., BP 78/44, spocony, splątany."],
    ["VT z tętnem", "vt", "unstable", "66 l., ból w klatce, BP 82/50."],
    ["Torsades de pointes", "tdp", "unstable", "45 l., leki wydłużające QT, nawracające omdlenia."]]],
  ["Zajęcia 3: Zatrzymanie krążenia", [
    ["VF – defibrylacja", "vf", "arrest", "Nagłe zatrzymanie krążenia w sklepie, świadek RKO."],
    ["PEA", "nsr", "arrest", "Brak tętna mimo rytmu na monitorze – szukaj 4H/4T."],
    ["Asystolia", "asys", "arrest", "Po 10 min RKO świadka."],
    ["ROSC", "nsr", "stable", "Powrót krążenia, BP 98/60 – opieka poresuscytacyjna."]]],
  ["Zajęcia 4: Stany nagłe", [
    ["Anafilaksja", "stachy", "unstable", "34 l., po orzeszkach: obrzęk warg, świsty.", { cond: "anaph" }],
    ["Hipoglikemia", "stachy", "stable", "41 l., cukrzyk, nieprzytomny, spocony.", { cond: "hypo" }],
    ["Zatrucie opioidami", "sbrady", "stable", "27 l., nieprzytomny, oddycha rzadko.", { cond: "opioid" }],
    ["Krwotok z uda", "stachy", "unstable", "22 l., wypadek motocyklowy.", { cond: "bleed" }]]],
  ["Zajęcia 5: Zawały i 12 odprowadzeń", [
    ["STEMI ściany dolnej", "stemi_inf", "stable", "58 l., ból zamostkowy od 40 min."],
    ["STEMI ściany przedniej", "stemi_ant", "stable", "62 l., ból i duszność."],
    ["NSTE-ACS", "nstemi", "stable", "70 l., ból spoczynkowy, ustępuje i wraca."],
    ["Zapalenie osierdzia", "perik", "stable", "24 l., ból przy wdechu po infekcji."]]],
];
const presetSel = $("[data-i-preset]"), stepsEl = $("[data-i-steps]");
if (presetSel) {
  presetSel.innerHTML = PRESETS.map(([n], i) => `<option value="${i}">${esc(n)}</option>`).join("");
  const showSteps = () => { stepsEl.innerHTML = PRESETS[+presetSel.value][1].map(([l, sl, stt], i) => `<li><button type="button" class="choice" data-i-step="${i}"><b>${i + 1}. ${esc(l)}</b><small class="mut"> · ${esc((C.rhythms.find(r => r.slug === sl) || {}).name || sl)} · ${{ stable: "stabilny", unstable: "niestabilny", arrest: "NZK" }[stt]}</small></button></li>`).join("");
    stepsEl.querySelectorAll("[data-i-step]").forEach(b => b.onclick = () => { const [, sl, stt, ctx, pt = {}] = PRESETS[+presetSel.value][1][+b.dataset.iStep];
      $("[data-i-rhythm]").value = sl; $("[data-i-state]").value = stt; $("[data-i-ctx]").value = ctx;
      $$("[data-i-pt]").forEach(el => el.value = pt[el.dataset.iPt] != null ? pt[el.dataset.iPt] : ""); $$("[data-i-art]").forEach(c => c.checked = false);
      stepsEl.querySelectorAll("button").forEach(x => x.classList.toggle("ok", x === b)); $("[data-i-send]").click(); }); };
  presetSel.onchange = showSteps; showSteps();
}
const people = rows => { const tb = $("[data-i-people]"); if (!tb) return;
  tb.innerHTML = rows.length ? rows.map((p, i) => `<tr><td class="mono">${i + 1}</td><th scope="row"><span class="dot ${p.online ? "ok" : ""}" title="${p.online ? "połączony" : "rozłączony"}"></span>${esc(p.nick)}</th><td class="mono"><b>${p.points}</b></td><td class="mono">${p.ok}</td><td class="mono">${p.warn}</td><td class="mono">${p.bad}</td><td>${p.last ? `${esc(p.last.title)}: <b>${p.last.score}</b>` : "–"}</td></tr>`).join("")
    : `<tr><td colspan="7" class="mut">Nikt jeszcze nie dołączył.</td></tr>`; };
const describe = e => { try { const d = JSON.parse(e.text || "{}"); return Object.entries(d).filter(([, v]) => v !== null && v !== "" && typeof v !== "object").map(([k, v]) => `${k}: ${v}`).join(", "); } catch (x) { return e.text; } };
const poll = async () => {
  try {
    const r = await fetch(C.urls.events, { credentials: "same-origin" }); const j = await r.json();
    people(j.people || []);
    $("[data-i-log]").innerHTML = (j.events || []).slice().reverse().map(e => `<li class="${e.verdict || "info"}"><span class="mono">${esc(e.t)}</span> <b>${esc(e.who ? e.who + " · " : "")}${esc(TY[e.type] || e.type)}</b> ${esc(describe(e))}</li>`).join("") || `<li class="info">Czekam na działania kursanta…</li>`;
  } catch (e) {}
};
poll(); setInterval(poll, 2000);
})();
