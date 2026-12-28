/* Symulator: rytm i stan pacjenta, defibrylator, stymulator, RKO, artefakty, leki ze strzykawki i scenariusze.
   opts.remote (tryb instruktora): {onEvent(type, data)} – zdarzenia kursanta trafiają do prowadzącego. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
window.startSim = (root, { rhythms, groups, algoUrl, remote }) => {
  const $ = s => root.querySelector(s);
  const sel = $("[data-s-rhythm]"), stSel = $("[data-s-state]"), log = $("[data-s-log]");
  const NAME = Object.fromEntries(rhythms.map(r => [r.slug, r.name]));
  if (sel) sel.innerHTML = groups.map((g, gi) => `<optgroup label="${g}">${rhythms.filter(r => r.group === gi).map(r => `<option value="${r.slug}">${esc(r.name)}</option>`).join("")}</optgroup>`).join("");
  let slug = "vf", state = "arrest", rosc = false, sig = null, pacer = null, ratio = null, counts = {}, threshold = 60, t0 = Date.now(), lastAdr = null, metro = null, ctxText = "", vit = null, patient = null;
  /* nowe parametry pacjenta (glikemia i temperatura zostają, chyba że to nowy przypadek) */
  const newVit = (ctx, fresh, ex = {}) => {
    const v = CLIN.vitals(slug, state, ctx || { text: ctxText });
    if (vit && !fresh) { v.glu = vit.glu; v.temp = vit.temp; v.kg = vit.kg; v.age = vit.age; v.sample = vit.sample; if (!ex.cond && vit.cond && !vit.condDone && state !== "arrest") ex = { ...ex, cond: vit.cond }; }
    if (ex.cond && CLIN.COND[ex.cond] && state !== "arrest") Object.assign(v, JSON.parse(JSON.stringify(CLIN.COND[ex.cond].v)), { cond: ex.cond });
    if (ex.kg) v.kg = ex.kg; if (ex.age != null) v.age = ex.age; if (ex.sample) v.sample = ex.sample; if (ex.vit) Object.assign(v, ex.vit);
    vit = v; if (patient) patient.setCase({ state, perfused: CLIN.perfused(state), vit }); syncResp();
  };
  /* oddech -> kapnografia (hipowentylacja = wysokie EtCO2, wolny oddech) */
  const syncResp = () => device.setVent({ lowRR: !!(vit && state !== "arrest" && vit.rr < 8 && !(patient && patient.ventilating)), bronch: !!(vit && state !== "arrest" && vit.lung === "wheeze") });
  const journal = [];
  const runner = window.ScenarioRunner ? new ScenarioRunner({
    setRhythm: (s, st, o = {}) => { slug = s; state = st; rosc = !!o.rosc; ctxText = o.ctx || ""; ratio = null; if (s !== "paced") { pacer = null; device.resetPacer(); } if (sel) { sel.value = s; fillStates(); stSel.value = st; } newVit({ text: ctxText }, !!o.fresh, { cond: o.cond, kg: o.kg, age: o.age, sample: o.sample, vit: o.vit }); rebuild(true); },
    log: (v, w, m) => entry(v, w, m), counts: () => counts,
    task: (t, ctx, choices) => { const el = $("[data-scn-task]"); if (!el) return; el.hidden = !t; const osce = runner && runner.osce; if (t) el.innerHTML = osce ? `<span class="label">Egzamin praktyczny · pozostało <span class="mono" data-osce-clock>${mmss(Math.max(0, osceLeft))}</span></span><p>${esc(ctx || "")}</p>${choices ? `<div class="choices">${choices.map(c => `<button type="button" class="choice" data-scn-choice="${c.id}">${esc(c.label)}</button>`).join("")}</div>` : ""}` : `<span class="label">Zadanie</span><p>${esc(t)}</p>${ctx ? `<p class="mut">${esc(ctx)}</p>` : ""}${choices ? `<div class="choices">${choices.map(c => `<button type="button" class="choice" data-scn-choice="${c.id}">${esc(c.label)}</button>`).join("")}</div>` : ""}`;
      el.querySelectorAll("[data-scn-choice]").forEach(b => b.onclick = () => { if (b.disabled || !runner || !runner.active) return; const st = runner.st, c = (st.choices || []).find(x => x.id === b.dataset.scnChoice); if (!c) return;
        b.disabled = true; b.classList.add(c.ok ? "ok" : "bad"); entry(c.ok ? "ok" : "bad", "Decyzja", `${c.label}: ${c.msg}`); if (remote) remote.onEvent("choice", { id: c.id, verdict: c.ok ? "ok" : "bad" }); runner.ev("choice", { id: c.id, verdict: c.ok ? "ok" : "bad", what: c.label }); }); },
    summary: r => showSummary(r),
    eventsOn: () => { const c = $("[data-s-events]"); return !c || c.checked; },
    fx: (k, on) => { if (k === "leadoff") { device.setArtifacts({ leadoff: on }); const c = root.querySelector('[data-art="leadoff"]'); if (c) c.checked = on; } },
    event: ev => showEvent(ev),
  }) : null;

  const device = new Device($("[data-devwrap]"), { pacer: true, pads: false, onAction: (type, d) => {
    if (remote && type !== "cpr") remote.onEvent(type, d);
    if (type === "shock") {
      counts.shocks = (counts.shocks || 0) + 1;
      // kardiowersja: przytomny pacjent bez sedacji
      if (state !== "arrest" && !counts.sedation) { entry("warn", "Sedacja", "Wyładowanie u przytomnego pacjenta bez sedacji/analgezji – podaj np. midazolam lub fentanyl przed kardiowersją."); if (runner && runner.active) runner.ev("sedation", { verdict: "warn", what: "brak sedacji" }); }
      if (d.sync && state !== "arrest") counts.cv = (counts.cv || 0) + 1;
      const r = CLIN.simulate("shock", slug, state, { ...d, shocks: counts.shocks, kg: vit && vit.kg }); say(d.sync ? "Kardiowersja wykonana" : "Wyładowanie wykonane. Wracamy do uciskania.");
      apply(r, `${d.sync ? "Kardiowersja" : "Wyładowanie"} ${d.energy} J${d.sync ? ` (próba ${counts.cv})` : ` (${counts.shocks}.)`}`, "shock", d);
      if (d.sync && state !== "arrest" && CLIN.TACHY.has(slug) && counts.cv >= 3) entry("warn", "Kardiowersja", "3 nieskuteczne próby: amiodaron 300 mg i.v. w 10–20 min, potem ponowna kardiowersja.");
      cvUpdate();
    }
    if (type === "nopads") entry("warn", "Elektrody", "Najpierw naklej elektrody do defibrylacji (przycisk „Naklej elektrody” albo na rysunku pacjenta).");
    if (type === "sync") cvUpdate();
    if (type === "syncfail") entry("warn", "SYNC", state === "arrest" ? "Defibrylator nie znalazł QRS. W zatrzymaniu krążenia wyłącz SYNC." : "Nie wykryto QRS do synchronizacji.");
    if (type === "pace") { const r = CLIN.simulate("pace", slug, state, { ...d, threshold }); pacer = r.pacer || null; entry(r.verdict, `Stymulator ${d.on ? `${d.rate}/min, ${d.ma} mA` : "wył."}`, r.msg); rebuild(true); if (runner) runner.ev("pace", { ...d, capture: !!(pacer && pacer.capture), verdict: r.verdict }); }
    if (type === "twelve" && runner) runner.ev("twelve", {});

    if (type === "nibp" && patient) patient.measureBP();
    if (type === "cprCycle") entry("info", "Cykl RKO", "Minęły 2 minuty: przerwij uciskanie, oceń rytm, zmień osobę uciskającą.");
    if (type === "aedResult") entry(d.shock ? "warn" : "info", "AED", d.shock ? "Zalecane wyładowanie." : "Wyładowanie niezalecane.");
  } });

  const ptEl = $("[data-s-patient]");
  if (ptEl && window.Patient) patient = new Patient(ptEl, { device, onLog: (v, w, m) => entry(v, w, m), onEvent: (t, d) => {
    if (remote && ["bp", "glu", "temp", "listen", "o2", "airway", "abcde", "gcs", "sample", "tq"].includes(t)) remote.onEvent("pt_" + t, d);
    if (t === "airway") { device.setVent({ vent: !!d.vent && d.dev !== "ett_eso", eso: d.dev === "ett_eso" }); syncResp(); }
    if (runner && runner.active && ["airway", "abcde", "gcs", "sample", "tq", "bp", "glu", "temp"].includes(t)) runner.ev(t, d);
  } });
  device.setVent({ vent: false });
  /* komunikaty głosowe zespołu (syntezator mowy) */
  const say = t => { const c = $("[data-s-voice]"); if (!c || !c.checked || !window.speechSynthesis || !device.sound) return; try { const en = window.I18N && I18N.lang === "en"; const u = new SpeechSynthesisUtterance(en ? I18N.tx(t) : t); u.lang = en ? "en-GB" : "pl-PL"; speechSynthesis.speak(u); } catch (e) {} };
  const time = () => mmss((Date.now() - t0) / 1000);
  const entry = (v, what, msg) => {
    journal.push({ t: time(), v, what, msg });
    const li = document.createElement("li"); li.className = v;
    li.innerHTML = `<span class="mono">${time()}</span><b></b><span></span>`; li.querySelector("b").textContent = what; li.querySelector("span:last-child").textContent = msg;
    log.prepend(li);
  };
  const status = () => {
    const now = $("[data-s-now]"); if (now) now.innerHTML = `<span class="chip st-${state}">${CLIN.STATE_NAME[state]}</span> ${esc(ctxText)}`;
    const mg = $("[data-s-mgmt]"); if (mg) mg.innerHTML = mgmtHTML(slug, state, algoUrl);
  };
  const rebuild = keep => {
    sig = EKG.build(slug, { pacer: pacer && device.pacer.on ? pacer : null, ratio });
    const captured = pacer && pacer.capture && device.pacer.on;
    device.setCase(sig, { perfused: CLIN.perfused(state) || (captured && state !== "arrest"), ctx: state === "arrest" ? "BRAK TĘTNA" : "", keepTime: keep, slug, rosc });
    if (patient) patient.setCase({ state, perfused: CLIN.perfused(state) || (captured && state !== "arrest"), keep: true });
    if (state !== "arrest" && device.cpr) toggleCpr(false, true);
    status();
  };
  const apply = (r, what, evType, evData = {}) => {
    entry(r.verdict, what, r.msg);
    if (runner && runner.active) { runner.ev(evType || "other", { ...evData, ...r, verdict: r.verdict, what }); if (runner.stId === "__induced" && slug !== "vf") { slug = "vf"; state = "arrest"; ctxText = "Zatrzymanie krążenia po wyładowaniu."; newVit(); rebuild(true); } return; }
    if (r.to && (r.to !== slug || r.ratio)) { slug = r.to; ratio = r.ratio || null; if (r.state) state = r.state; rosc = state !== "arrest" && r.to === "nsr"; pacer = null; device.resetPacer(); if (sel) { sel.value = slug; fillStates(); stSel.value = state; } ctxText = ""; newVit(CLIN.context(slug, state)); rebuild(true); }
    else if (r.state && r.state !== state) { state = r.state; if (stSel) stSel.value = state; ctxText = ""; newVit(CLIN.context(slug, state)); rebuild(true); }
    status();
  };
  const fillStates = () => { if (!stSel) return; const allowed = [...new Set(CLIN.STATES[sel.value] || ["stable"])]; stSel.innerHTML = allowed.map(s => `<option value="${s}">${CLIN.STATE_NAME[s]}</option>`).join(""); };
  const start = (s, st, why, keepLog) => {
    slug = s; state = st; rosc = false; pacer = null; ratio = null; counts = {}; lastAdr = null; const cx = CLIN.context(s, st); ctxText = cx.text; newVit(cx, true); if (patient) { patient.setO2("none", true); patient.setPads(false); patient.setSedated(false); } setPads(false); threshold = 50 + 10 * Math.floor(Math.random() * 4); t0 = Date.now(); device.resetPacer(); device.resetCpr(); toggleCpr(false, true);
    if (sel) { sel.value = slug; fillStates(); stSel.value = state; }
    if (!keepLog) log.innerHTML = ""; rebuild(false);
    journal.length = 0; device.setVent({ vent: false, eso: false }); syncResp();
    entry("info", "Start", `${why}${ctxText}`);
  };
  if (sel) {
    sel.onchange = () => { if (runner) runner.stop(); fillStates(); start(sel.value, stSel.value, ""); };
    stSel.onchange = () => { if (runner) runner.stop(); start(sel.value, stSel.value, ""); };
  }
  const rnd = $("[data-s-random]"); if (rnd) rnd.onclick = () => { if (runner) runner.stop(); const r = rhythms[Math.floor(Math.random() * rhythms.length)].slug; start(r, CLIN.stateFor(r), "Losowy przypadek. "); };

  /* RKO z metronomem 110/min */
  const cprBtn = $("[data-s-cpr]");
  const toggleCpr = (on, silent) => {
    if (!on && lucasOn && state !== "arrest") { lucasOn = false; dispatchEvent(new Event("pw:lucas-off")); entry("info", "Uciskanie mechaniczne", "Powrót krążenia – urządzenie zatrzymane."); }
    if (on && state !== "arrest") { entry("bad", "RKO", "Pacjent ma tętno: nie uciskaj klatki piersiowej."); if (runner) runner.ev("cpr", { verdict: "bad", what: "RKO z tętnem" }); return; }
    device.setCpr(on); if (patient) patient.setCpr(on); if (cprBtn) { cprBtn.setAttribute("aria-pressed", on); cprBtn.textContent = on ? "Przerwij uciskanie" : "Rozpocznij uciskanie (RKO)"; }
    clearInterval(metro); metro = null; if (on && window.DEVSND && device.sound && $("[data-s-metro]") && $("[data-s-metro]").checked) metro = setInterval(() => DEVSND.tick(), 545);
    if (remote && !silent) remote.onEvent("cpr", { on });
  };
  if (cprBtn) cprBtn.onclick = () => toggleCpr(!device.cpr);
  root.querySelectorAll("[data-art]").forEach(c => c.onchange = () => device.setArtifacts({ [c.dataset.art]: c.checked }));

  /* przypomnienie o adrenalinie */
  setInterval(() => {
    if (runner) runner.tick(device.cpr);
    if (state !== "arrest") { device.remind(""); return; }
    const shockable = CLIN.SHOCKABLE.has(slug);
    if (lastAdr === null) device.remind(!shockable || (counts.shocks || 0) >= 3 ? "PODAJ ADRENALINĘ 1 MG" : "", "bad");
    else { const el = (Date.now() - lastAdr) / 1000; device.remind(el >= 180 ? `ADRENALINA ${mmss(el)} TEMU · KOLEJNA DAWKA` : `ADRENALINA ${mmss(el)} TEMU`, el >= 180 ? "bad" : ""); }
  }, 1000);

  /* leki ze strzykawki */
  const syr = $("[data-s-syringe]");
  let SYR = null;
  if (syr) new Syringe(syr, SYR = { giveLabel: "Podaj pacjentowi i.v./i.o.", onGive: g => {
    if (g.drug === "glukoza20" || g.drug === "glukagon") { // hipoglikemia
      const low = vit && vit.glu < 70, label = `${DRUGS.by[g.drug].name} ${DRUGS.fmt(g.doseMg, g.drug)} (${String(g.ml).replace(".", ",")} ml)`;
      if (low) { vit.glu = Math.round(vit.glu + (g.drug === "glukagon" ? 40 * g.doseMg : g.doseMg / 1000 * 4.5)); const woke = vit.cond === "hypo" && vit.glu >= 70; if (woke) Object.assign(vit, { gcs: { e: 4, v: 4, m: 6 }, sweat: false, condDone: true }); patient && patient.setCase({ state, perfused: CLIN.perfused(state), vit, keep: true }); entry("ok", label, woke ? "Pacjent się wybudza, odpowiada. Zmierz glikemię ponownie i podaj węglowodany doustnie, gdy połyka." : "Glukoza podana. Zmierz glikemię ponownie za kilka minut."); if (runner && runner.active) runner.ev("drug", { drug: g.drug, verdict: "ok", what: label }); }
      else entry("warn", label, vit && vit.glu != null ? "Glikemia nie jest niska – brak wskazań do glukozy. Najpierw zmierz glikemię." : "Najpierw zmierz glikemię.");
      if (remote) remote.onEvent("drug", { drug: g.drug, dose: g.doseMg, verdict: low ? "ok" : "warn" }); return;
    }
    if (["midazolam", "diazepam", "klonazepam", "fentanyl", "morfina"].includes(g.drug) && state !== "arrest") { counts.sedation = true; if (patient && ["midazolam", "diazepam", "klonazepam"].includes(g.drug)) patient.setSedated(true); setTimeout(cvUpdate, 50); }
    if (g.drug === "atropina") counts.atropineMg = Math.round(((counts.atropineMg || 0) + g.doseMg) * 100) / 100;
    if (g.drug === "amiodaron") counts.amioN = (counts.amioN || 0) + 1;
    if (g.drug === "lidokaina") counts.lidoN = (counts.lidoN || 0) + 1;
    if (g.drug === "adenozyna") counts.adenoN = (counts.adenoN || 0) + 1;
    const r = CLIN.simulate("drug", slug, state, { ...g, ...counts, vit: vit || {} }); applyVit(r); say(`${DRUGS.by[g.drug].name} ${DRUGS.fmt(g.doseMg, g.drug)} podana`);
    if (r.adr) lastAdr = Date.now();
    apply(r, `${DRUGS.by[g.drug].name} ${DRUGS.fmt(g.doseMg, g.drug)} (${String(g.ml).replace(".", ",")} ml)`, "drug", { ...g, adr: r.adr });
    if (remote) remote.onEvent("drug", { drug: g.drug, dose: g.doseMg, verdict: r.verdict });
  } });

  /* zmiany parametrów pacjenta po leku (dv = zmiana, set = nowa wartość) */
  function applyVit(r) {
    if (r && r.set && vit) Object.assign(vit, r.set);
    if (r && (r.dv || r.set)) setTimeout(syncResp, 0);
    if (!vit || (!r.dv && !r.set)) return;
    Object.entries(r.dv || {}).forEach(([k, d]) => { if (vit[k] != null) vit[k] = Math.max(0, Math.round((vit[k] + d) * 10) / 10); });
    Object.assign(vit, r.set || {}); if (vit.spo2 != null) vit.spo2 = Math.min(99, vit.spo2);
    if (patient) patient.setCase({ state, perfused: CLIN.perfused(state), vit, keep: true });
  }
  const oth = $("[data-s-other]");
  if (oth) {
    oth.innerHTML = DRUGS.list.filter(d => !DRUGS.injectable(d) || d.form === "wlew").map(d => `<button type="button" class="btn alt drugx f-${d.form}" data-oth="${d.id}" title="${esc(d.pack || "")}">${esc(d.name)}<small>${esc(d.pack || DRUGS.FORMS[d.form])}</small></button>`).join("");
    oth.addEventListener("click", e => {
      const b = e.target.closest("[data-oth]"); if (!b) return; const id = b.dataset.oth, d = DRUGS.by[id];
      if (id === "paracetamol_iv") { const r = CLIN.simulate("drug", slug, state, { drug: id, doseMg: 1000, vit: vit || {} }); entry(r.verdict, `${d.name} 1 g`, r.msg); applyVit(r); return; }
      const r = CLIN.giveOther(id, slug, state, vit || {}); entry(r.verdict, d.name, r.msg); applyVit(r);
      if (runner && runner.active) runner.ev("drug", { drug: id, verdict: r.verdict, what: d.name });
      if (remote) remote.onEvent("drug", { drug: id, dose: 0, verdict: r.verdict });
    });
  }

  /* zdarzenia losowe: baner z wyborem reakcji */
  function showEvent(ev) {
    const el = $("[data-scn-event]"); if (!el) return;
    if (!ev) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; entry("warn", "Zdarzenie", ev.text); if (window.DEVSND && device.sound) try { DEVSND.disarm(); } catch (e) {}
    el.innerHTML = `<div class="ev-head"><span class="ev-dot"></span><b>Zdarzenie!</b> ${esc(ev.text)}</div><div class="choices">${ev.opts.map((o, i) => `<button type="button" class="choice" data-ev="${i}">${esc(o.t)}</button>`).join("")}</div>`;
    el.querySelectorAll("[data-ev]").forEach(b => b.onclick = () => { if (!runner) return; const o = runner.resolveEv(+b.dataset.ev); if (!o) return;
      b.disabled = true; b.classList.add(o.ok ? "ok" : "bad"); entry(o.ok ? "ok" : "bad", "Zdarzenie", `${o.t}: ${o.msg}`); if (remote) remote.onEvent("event", { id: ev.id, verdict: o.ok ? "ok" : "bad" });
      if (o.ok) { el.querySelectorAll("[data-ev]").forEach(x => x.disabled = true); setTimeout(() => { if (!runner.curEv) showEvent(null); }, 1400); } });
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* teletransmisja EKG: decyzja kardiologa dyżurnego */
  const TELE = {
    stemi_inf: ["ok", "Kardiolog: STEMI ściany dolnej. Transport bezpośrednio do pracowni hemodynamiki z pominięciem SOR. Wykonaj V4R, ostrożnie z nitratami. Leki przeciwpłytkowe i heparyna wg protokołu."],
    stemi_ant: ["ok", "Kardiolog: STEMI ściany przedniej. Transport bezpośrednio do pracowni hemodynamiki z pominięciem SOR, powiadamiam zespół. Leki wg protokołu."],
    stemi_lat: ["ok", "Kardiolog: STEMI ściany bocznej. Transport bezpośrednio do pracowni hemodynamiki. Leki wg protokołu."],
    nstemi: ["ok", "Kardiolog: rozlane obniżenia ST z uniesieniem w aVR – ostry zespół wieńcowy wysokiego ryzyka. Transport do ośrodka kardiologicznego, pilna koronarografia."],
    lbbb: ["ok", "Kardiolog: blok lewej odnogi. Przy typowym bólu wieńcowym i niestabilności – traktujemy jak STEMI, transport do pracowni hemodynamiki."],
    brugada: ["ok", "Kardiolog: wzorzec Brugadów typu 1. Obniż gorączkę, monitoruj, transport do ośrodka kardiologicznego."],
    lqt: ["ok", "Kardiolog: QTc wyraźnie wydłużony. Odstaw leki wydłużające QT, magnez, monitorowanie, transport na SOR z monitorem."],
    hyperk: ["ok", "Kardiolog: obraz hiperkaliemii. Leczenie wg protokołu, transport do szpitala z możliwością dializy."],
    pe: ["ok", "Kardiolog: cechy przeciążenia prawej komory – podejrzenie zatorowości. Transport na SOR, uprzedzam o pacjencie."],
    perik: ["ok", "Kardiolog: obraz zapalenia osierdzia, nie STEMI. Transport na SOR, echo serca."],
    avb3: ["ok", "Kardiolog: blok całkowity. Przygotuj stymulację przezskórną, transport do ośrodka ze stymulacją przezżylną."],
    mob2: ["ok", "Kardiolog: blok Mobitz II – ryzyko asystolii. Elektrody na klatkę, transport do ośrodka kardiologicznego."],
    vt: ["ok", "Kardiolog: częstoskurcz z szerokimi QRS – traktuj jak VT, leczenie wg algorytmu tachykardii."],
    wpw: ["ok", "Kardiolog: preekscytacja. Unikaj leków blokujących węzeł AV przy AF, konsultacja elektrofizjologiczna."],
  };
  const tb = $("[data-s-tele]"); if (tb) tb.onclick = () => {
    if (state === "arrest") { entry("warn", "Teletransmisja", "W zatrzymaniu krążenia nie wysyła się EKG – skup się na RKO i defibrylacji. Wyślij zapis po ROSC."); if (runner && runner.active) runner.ev("tele", { verdict: "warn", what: "Teletransmisja w NZK" }); return; }
    if (!device.padsOn) entry("info", "Teletransmisja", "Do 12 odprowadzeń zakłada się elektrody kończynowe i przedsercowe (V1–V6).");
    entry("info", "Teletransmisja", "Wysłano 12 odprowadzeń do ośrodka kardiologicznego. Oczekiwanie na odpowiedź…");
    setTimeout(() => { const [v, msg] = TELE[slug] || ["ok", "Kardiolog: zapis bez cech ostrego zespołu wieńcowego. Transport na SOR zgodnie ze stanem pacjenta."]; entry(v, "Teletransmisja", msg); if (remote) remote.onEvent("tele", { slug, verdict: v }); if (runner && runner.active) runner.ev("tele", { verdict: v, what: "Teletransmisja" }); }, 2500);
  };

  /* przekazanie pacjenta SBAR z oceną */
  const sbar = r => {
    const box = document.createElement("div"); box.className = "sbar";
    const v = vit || {}, pick = w => { const e = journal.filter(x => x.what === w).pop(); return e ? e.msg : ""; };
    const acts = journal.filter(x => ["ok", "warn"].includes(x.v) && !/Zdarzenie|Decyzja/.test(x.what)).slice(-5).map(x => x.what);
    const model = {
      S: `${r.who || "Pacjent"}. ${r.title}.`,
      B: ctxText || "Wywiad wg SAMPLE: objawy, choroby, leki, alergie, okoliczności.",
      A: `Stan: ${CLIN.STATE_NAME[state]}. ${pick("Ciśnienie") ? "BP " + pick("Ciśnienie").replace(/^[^0-9]*/, "") + ". " : ""}${vit && vit.spo2 ? "SpO₂ " + Math.round(vit.spo2) + "%. " : ""}Rytm: ${NAME[slug] || slug}. Wykonano: ${acts.join(", ") || "–"}.`,
      R: "Proszę o przejęcie pacjenta; potrzebna dalsza diagnostyka i leczenie zgodne z rozpoznaniem (np. PCI, tomografia, OIT).",
    };
    box.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="log">Przekazanie pacjenta (SBAR)</h3></div>
      <p class="mut">Przekaż pacjenta zespołowi SOR tak, jak powiedziałbyś to na głos. Strona sprawdzi, czy są najważniejsze elementy.</p>
      <div class="sbar-grid">${[["S", "Sytuacja – kto, co się dzieje teraz"], ["B", "Tło – wywiad, choroby, leki, okoliczności"], ["A", "Ocena – parametry, rytm, co zrobiono"], ["R", "Rekomendacja – czego potrzebujesz od przyjmujących"]].map(([k, l]) => `<label for="sbar${k}"><b>${k}</b> ${l}<textarea id="sbar${k}" rows="2" data-sbar="${k}"></textarea></label>`).join("")}</div>
      <div class="actions"><button type="button" class="btn" data-sbar-go>Oceń przekazanie</button></div><div data-sbar-out></div>`;
    box.querySelector("[data-sbar-go]").onclick = () => {
      const t = k => (box.querySelector(`[data-sbar="${k}"]`).value || "").trim(), low = k => t(k).toLowerCase();
      const res = [
        ["S", t("S").length >= 15 && /\d|mężczyzn|kobiet|dziec|pacjent|noworod/.test(low("S")), "Wiek lub kim jest pacjent i główny problem teraz."],
        ["B", t("B").length >= 15, "Wywiad: od kiedy, choroby, leki, alergie, okoliczności."],
        ["A", (t("A").match(/\d{2,3}\s*\/\s*\d{2,3}|spo|gcs|tętn|hr\b|glik|rytm|ekg/gi) || []).length >= 2 && /poda|wykon|defibr|kardiower|tlen|unieruch|opask|intub|wentyl|stymul/.test(low("A")), "Co najmniej dwa parametry (np. BP, SpO₂, GCS, rytm) i wykonane czynności."],
        ["R", /prosz|potrzeb|pci|hemodynam|tomograf|oit|konsult|przej|obserw|dializ|neurochir|centrum/.test(low("R")), "Czego oczekujesz: np. PCI, tomografia, OIT, konsultacja."],
      ];
      const pts = res.filter(x => x[1]).length;
      box.querySelector("[data-sbar-out]").innerHTML = `<p class="fb ${pts >= 3 ? "ok" : "near"}"><b>Przekazanie: ${pts}/4 elementów.</b></p>
        <table class="crit"><tbody>${res.map(([k, ok, tip]) => `<tr><th scope="row">${k}</th><td><span class="dot ${ok ? "ok" : "bad"}"></span>${ok ? "Jest." : esc(tip)}</td></tr>`).join("")}</tbody></table>
        <div class="cmp-tip"><span class="label">Przykładowe przekazanie</span><p><b>S:</b> ${esc(model.S)}<br><b>B:</b> ${esc(model.B)}<br><b>A:</b> ${esc(model.A)}<br><b>R:</b> ${esc(model.R)}</p></div>`;
      if (remote) remote.onEvent("sbar", { verdict: pts >= 3 ? "ok" : "warn", points: pts });
      dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "sbar", score: pts } }));
    };
    return box;
  };

  /* odwracalne przyczyny: USG, zabiegi, zgłoszenie przyczyny */
  const PROC = { usg: "USG przyłóżkowe", needle: "Odbarczenie odmy", pericard: "Nakłucie osierdzia", warm: "Ogrzewanie czynne", lysis: "Tromboliza" };
  const USG = { tension: "Brak objawu ślizgania opłucnej po prawej stronie – odma.", tamp: "Płyn w worku osierdziowym, zapadanie się prawej komory – tamponada.", pe: "Poszerzona prawa komora, przegroda spłaszczona – podejrzenie zatorowości.", hypovol: "Pusta, zapadająca się żyła główna dolna, małe jamy serca – hipowolemia." };
  root.querySelectorAll("[data-s-proc]").forEach(b => b.onclick = () => {
    const k = b.dataset.sProc, c = vit && vit.cause; let v = "info", msg;
    if (k === "usg") msg = (USG[c] || (state === "arrest" ? "Brak skurczów serca lub słabe ruchy ścian, bez płynu w osierdziu, ślizganie opłucnej obustronnie." : "Kurczliwość zachowana, bez płynu w osierdziu, bez odmy.")) + (state === "arrest" ? " Badanie w przerwie na ocenę rytmu – najwyżej 10 s." : "");
    if (k === "needle") { if (c === "tension") { v = "ok"; msg = "Syk uchodzącego powietrza – odma odbarczona (II międzyżebrze w linii środkowo-obojczykowej lub IV–V w pachowej). W NZK z urazem – torakostomia."; if (vit) vit.lung = "normal"; } else { v = "warn"; msg = "Brak cech odmy – zabieg niepotrzebny, ryzyko powikłań."; } }
    if (k === "pericard") { if (c === "tamp") { v = "ok"; msg = "Odbarczona krew z worka osierdziowego (w urazie – torakotomia ratunkowa w ośrodku)."; } else { v = "warn"; msg = "Brak płynu w osierdziu – nakłucie bez wskazań."; } }
    if (k === "warm") { v = c === "hypoth" ? "ok" : "info"; msg = c === "hypoth" ? "Ogrzewanie czynne: izolacja, ciepłe płyny, transport do ośrodka z ECMO. Temperatura rośnie." : "Ogrzewanie wdrożone."; if (vit && c === "hypoth") vit.temp = Math.max(vit.temp, 30.5); }
    if (k === "lysis") { if (c === "pe") { v = "ok"; msg = "Tromboliza (alteplaza) po decyzji lekarza – po podaniu RKO nawet 60–90 min."; } else { v = "bad"; msg = "Tromboliza bez wskazań – ryzyko krwawienia."; } }
    entry(v, PROC[k], msg); if (remote) remote.onEvent("proc", { k, verdict: v });
    if (runner && runner.active) runner.ev("proc", { k, verdict: v === "info" ? "ok" : v, what: PROC[k] });
  });
  const causeSel = $("[data-s-cause]");
  if (causeSel && window.CAUSES_4HT) { causeSel.innerHTML = `<option value="">wybierz przyczynę…</option>` + CAUSES_4HT.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join("");
    $("[data-s-cause-go]").onclick = () => { const k = causeSel.value; if (!k) return; entry("info", "Podejrzewana przyczyna", (CAUSES_4HT.find(x => x[0] === k) || [, k])[1]); if (remote) remote.onEvent("cause", { k }); if (runner && runner.active) runner.ev("cause", { k }); }; }

  /* scenariusze */
  let osceT = null, osceLeft = 0;
  const scSel = $("[data-scn-select]");
  if (scSel && runner) {
    scSel.innerHTML = SCENARIOS.map(s => `<option value="${s.id}">${esc(s.title)} – ${esc(s.who)}</option>`).join("");
    $("[data-scn-osce]").onclick = () => {
      const pool = SCENARIOS.filter(s => s.id !== "nls"), sc = pool[Math.floor(Math.random() * pool.length)];
      scSel.value = sc.id; $("[data-scn-sum]").hidden = true; start("nsr", "stable", "", false); log.innerHTML = "";
      runner.osce = true; osceLeft = 480; runner.start(sc.id);
      entry("info", "OSCE", "Egzamin praktyczny: 8 minut, bez podpowiedzi zadania. Działaj jak na stacji egzaminacyjnej i zakończ przyciskiem „Zakończ i oceń”.");
      clearInterval(osceT); osceT = setInterval(() => { if (!runner.active) { clearInterval(osceT); osceT = null; return; } osceLeft--; const c = $("[data-osce-clock]"); if (c) c.textContent = mmss(Math.max(0, osceLeft)); if (osceLeft <= 0) { clearInterval(osceT); osceT = null; runner.finish("Koniec czasu egzaminu."); } }, 1000);
    };
    $("[data-scn-start]").onclick = () => { runner.osce = false; $("[data-scn-sum]").hidden = true; start("nsr", "stable", "", false); log.innerHTML = ""; runner.start(scSel.value); };
    $("[data-scn-stop]").onclick = () => runner.active && runner.finish("Scenariusz zakończony przez Ciebie.");
  }
  /* elektrody i lista kontrolna kardiowersji */
  function setPads(on) { device.setPadsOn(on); if (patient) patient.setPads(on); const b = $("[data-s-pads]"); if (b) { b.setAttribute("aria-pressed", on); b.textContent = on ? "Elektrody naklejone" : "Naklej elektrody"; } cvUpdate(); }
  const padsBtn = $("[data-s-pads]"); if (padsBtn) padsBtn.onclick = () => { if (!device.padsOn) { setPads(true); entry("info", "Elektrody", "Elektrody naklejone: pod prawym obojczykiem i na koniuszku (przednio-boczne)."); if (remote) remote.onEvent("pads", {}); } };
  function cvUpdate() {
    const box = $("[data-cv]"); if (!box) return;
    const tachy = CLIN.TACHY.has(slug), [lo, hi] = (CLIN.ENERGY[slug] || [0, 0]), E = device.energy, cv = counts.cv || 0;
    const ind = state === "arrest" ? ["na", "Zatrzymanie krążenia: nie kardiowersja, tylko defibrylacja bez SYNC."] : !tachy ? ["bad", "Ten rytm nie jest wskazaniem do kardiowersji."] : slug === "tdp" ? ["warn", "Torsades: przy niestabilności wyładowanie bez SYNC (synchronizacja zawodzi)."] : state === "unstable" ? ["ok", "Niestabilna tachyarytmia: kardiowersja wskazana."] : ["warn", "Pacjent stabilny: najpierw leczenie farmakologiczne; kardiowersja planowo."];
    const items = [
      ["Wskazanie", ind[0], ind[1]],
      ["Elektrody naklejone", device.padsOn ? "ok" : "todo", device.padsOn ? "Pozycja przednio-boczna." : "Kliknij „Naklej elektrody”."],
      ["Sedacja / analgezja", state === "arrest" ? "na" : counts.sedation ? "ok" : "todo", counts.sedation ? "Podano." : "Np. midazolam albo fentanyl ze strzykawki (pacjent przytomny)."],
      ["SYNC włączony", device.sync ? "ok" : "todo", device.sync ? "Znaczniki nad QRS – wyładowanie trafi w załamek R." : "Naciśnij SYNC na defibrylatorze."],
      ["Energia", !lo ? "na" : E >= lo ? "ok" : "todo", lo ? `Ustawione ${E} J, zalecane ${slug === "af" ? "najwyższa dostępna (np. 200 J)" : `${lo}${hi && hi < 360 ? `–${hi}` : ""} J`}.` : "—"],
      ["Ładuj, odsuń się, wyładuj", cv >= 3 ? "bad" : cv ? "ok" : "todo", cv ? `Prób: ${cv}/3. Po każdej oceń rytm; bez efektu zwiększ energię.` : "Przycisk 2, potem 3 – defibrylator wyładuje się na najbliższym QRS."],
    ];
    if (cv >= 3) items.push(["Po 3 próbach", "todo", "Amiodaron 300 mg i.v. w 10–20 min i ponowna kardiowersja."]);
    box.innerHTML = items.map(([k, st, t]) => `<li class="cv-${st}"><i aria-hidden="true"></i><b>${esc(k)}</b><span>${esc(t)}</span></li>`).join("");
  }
  setInterval(cvUpdate, 1000);
  /* zespół: osoba uciskająca zmienia się co 2 minuty */
  let compSec = 0, compWarned = false, rescuer = 1;
  const rot = $("[data-s-rotate]"); if (rot) rot.onclick = () => { if (!device.cpr) return; rescuer = rescuer % 3 + 1; compSec = 0; compWarned = false; const n = ["Ty", "Ratownik 2", "Ratownik 3"][rescuer - 1]; $("[data-s-comp]").textContent = n; entry("ok", "Zmiana uciskającego", `Uciska: ${n}. Przerwa w uciskaniu jak najkrótsza (poniżej 5 s).`); say(`Zmiana. Uciska ${n}.`); };
  setInterval(() => { if (!device.cpr || lucasOn) return; compSec++; const el = $("[data-s-comptime]"); if (el) el.textContent = mmss(compSec); if (compSec >= 125 && !compWarned) { compWarned = true; entry("warn", "Zespół", "Ta sama osoba uciska ponad 2 minuty – zmęczenie obniża jakość uciśnięć. Zmień uciskającego przy ocenie rytmu."); if (runner && runner.active) runner.ev("rotate", { verdict: "warn", what: "brak zmiany uciskającego" }); } }, 1000);
  /* karta medycznych czynności ratunkowych (z dziennika) */
  const mcr = (title, note) => {
    const box = $("[data-s-mcrbox]"); if (!box) return;
    const now = new Date(), v = vit || {}, pick = w => { const e = journal.filter(x => x.what === w).pop(); return e ? `${e.msg} (${e.t})` : "nie mierzono"; };
    const acts = journal.filter(x => x.what !== "Start" && x.v !== "info" || /Tlen|Elektrody|Ocena|Drogi|Pulsoksymetr|Opaska|Rurka/.test(x.what));
    const lines = [`KARTA MEDYCZNYCH CZYNNOŚCI RATUNKOWYCH (ćwiczenie)`, `Data: ${now.toLocaleDateString("pl-PL")}, czas ćwiczenia ${time()}`, `Pacjent: ${v.age != null ? v.age + " l." : "wiek ?"}, ${v.kg ? v.kg + " kg" : "masa ?"}${v.cond && CLIN.COND[v.cond] ? `, ${CLIN.COND[v.cond].name}` : ""}`, `Wywiad: ${ctxText || "–"}`, `Rozpoznanie (ćwiczenie): ${title || NAME[slug] || slug} · stan: ${CLIN.STATE_NAME[state]}`, `Ciśnienie: ${pick("Ciśnienie")}`, `Glikemia: ${pick("Glikemia")}`, `Temperatura: ${pick("Temperatura")}`, `GCS: ${pick("GCS")}`, ``, `Czynności i leki:`, ...acts.map(x => `${x.t}  ${x.what}: ${x.msg}`), ``, `Stan przy przekazaniu: ${NAME[slug] || slug}, ${CLIN.STATE_NAME[state]}${note ? ". " + note : ""}`];
    box.hidden = false; box.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="res">Karta medycznych czynności ratunkowych</h3><button type="button" class="btn alt" data-mcr-copy>Kopiuj tekst</button></div><pre class="mcr">${esc(lines.join("\n"))}</pre><p class="note">Ćwiczebny wydruk z dziennika symulatora – nie jest dokumentem medycznym.</p>`;
    box.querySelector("[data-mcr-copy]").onclick = e => { const t = lines.join("\n"); navigator.clipboard && navigator.clipboard.writeText(t).then(() => e.target.textContent = "Skopiowano", () => { const r = document.createRange(); r.selectNodeContents(box.querySelector("pre")); getSelection().removeAllRanges(); getSelection().addRange(r); e.target.textContent = "Zaznaczono – skopiuj"; }); };
  };
  const mb = $("[data-s-mcr]"); if (mb) mb.onclick = () => { mcr(); $("[data-s-mcrbox]").scrollIntoView({ behavior: "smooth", block: "nearest" }); };
  const secs = t => { const [m, s] = t.split(":").map(Number); return m * 60 + s; };
  const timeline = () => {
    const ev = journal.filter(e => e.what !== "Start"), end = Math.max(1, (Date.now() - t0) / 1000, ...ev.map(e => secs(e.t)));
    const key = ev.filter(e => e.v !== "info" || /Elektrody|Ocena|Drogi|Tlen|RKO|Przyczyna|Podejrzewana|Decyzja|USG/.test(e.what));
    return `<div class="tl"><span class="label">Oś czasu</span><div class="tl-bar">${ev.map(e => `<i class="${e.v}" style="left:${(100 * secs(e.t) / end).toFixed(1)}%" title="${esc(`${e.t} ${e.what}: ${e.msg}`)}"></i>`).join("")}</div>
      <div class="tl-ax"><span>0:00</span><span>${mmss(end / 2)}</span><span>${mmss(end)}</span></div>
      <ol class="tl-list">${key.map(e => `<li class="${e.v}"><span class="mono">${e.t}</span> <b>${esc(e.what)}</b> ${esc(e.msg)}</li>`).join("")}</ol></div>`;
  };
  const showSummary = r => {
    const lvl = r.score >= 75 ? "ok" : r.score >= 50 ? "warn" : "bad";   // kolor koła i ocena dla prowadzącego
    if (runner && runner.osce) {
      const pass = r.score >= 70; r.rows.unshift(["Egzamin praktyczny (OSCE)", `${pass ? "ZALICZONY" : "NIEZALICZONY"} – próg 70 pkt, czas ${mmss(480 - Math.max(0, osceLeft))}`, pass ? "ok" : "bad"]); r.title = "OSCE: " + r.title;
      try { const h = JSON.parse(localStorage.getItem("ekg-osce") || "[]"); h.push({ t: r.title, s: r.score, at: Date.now() }); localStorage.setItem("ekg-osce", JSON.stringify(h.slice(-30))); } catch (e) {}
      clearInterval(osceT); osceT = null;
    } setTimeout(() => mcr(r.title, r.note), 0); dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "scn", score: r.score, id: r.id, osce: !!(runner && runner.osce) } })); if (remote) remote.onEvent("summary", { score: r.score, title: r.title, verdict: lvl });
    const el = $("[data-scn-sum]"); if (!el) return; el.hidden = false; $("[data-scn-task]").hidden = true;
    const grade = r.score >= 90 ? "bardzo dobrze" : r.score >= 75 ? "dobrze" : r.score >= 50 ? "do poprawy" : "powtórz scenariusz";
    el.innerHTML = `<div class="sum-head"><div><span class="label">Podsumowanie</span><h3>${esc(r.title)}</h3>${r.note ? `<p class="mut">${esc(r.note)}</p>` : ""}</div><div class="score-ring ${lvl}" style="--p:${r.score}"><b>${r.score}</b><small>${grade}</small></div></div>
      <table class="crit"><tbody>${r.rows.map(([k, v, c]) => `<tr><th scope="row">${esc(k)}</th><td><span class="dot ${c || ""}"></span>${esc(v)}</td></tr>`).join("")}</tbody></table>
      ${r.errors.length ? `<p class="mut">Błędne decyzje: ${esc(r.errors.join(", "))}. Szczegóły w dzienniku.</p>` : ""}${timeline()}
      <div class="actions"><button type="button" class="btn alt" data-print-rep>Drukuj raport / zapisz PDF</button></div>`;
    el.append(sbar(r));
    el.querySelector("[data-print-rep]").onclick = () => { setTimeout(() => {
      const h = document.documentElement, pr = document.createElement("div"), mb = $("[data-s-mcrbox]"); pr.id = "print-root";
      pr.innerHTML = `<h1>Raport ze scenariusza</h1><p class="mut">${new Date().toLocaleString("pl-PL")} · Puls Wiedzy (ćwiczenie)</p>` + el.innerHTML + (mb && !mb.hidden ? mb.innerHTML : "");
      document.body.append(pr); h.classList.add("print-rep");
      const off = () => { h.classList.remove("print-rep"); pr.remove(); removeEventListener("afterprint", off); }; addEventListener("afterprint", off); window.print(); setTimeout(() => { if (document.body.contains(pr)) off(); }, 60000); }, 50); };
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  /* sprzęt: respirator, ssak, pompa, dostęp i.o., uciskanie mechaniczne, unieruchomienie */
  let lucasOn = false, ioOn = false;
  const eqEl = $("[data-s-equip]");
  if (eqEl && window.startEquip) startEquip(eqEl, {
    vit: () => vit, state: () => state, slug: () => slug, patient: () => patient, device, entry,
    cpr: on => { if (on === undefined) return device.cpr; toggleCpr(on); },
    ev: (t, d) => { if (remote) remote.onEvent(t, d); if (runner && runner.active) runner.ev(t, d); },
    refresh: () => { if (patient && vit) patient.setCase({ state, perfused: CLIN.perfused(state), vit, keep: true }); syncResp(); },
    onSuction: () => { if (runner && runner.curEv && runner.curEv.id === "vomit") { const o = runner.resolveEv(0); if (o) { showEvent(null); return true; } } return false; },
    setIO: on => { ioOn = on; if (runner && runner.curEv && runner.curEv.id === "iv") { runner.resolveEv(0); showEvent(null); } },
    lucas: () => lucasOn, setLucas: on => { lucasOn = on; },
    give: g => SYR && SYR.onGive(g),
  });

  /* sterowanie z zewnątrz (tryb instruktora) */
  const api = {
    set(s, st, o = {}) { if (runner) runner.stop(); slug = s; state = st; rosc = !!o.rosc; ctxText = o.ctx || ""; pacer = null; ratio = null; if (sel) { sel.value = s; fillStates(); stSel.value = st; } device.resetPacer();
      const pt = o.pt || {}; newVit({ text: ctxText }, true, { cond: pt.cond, kg: +pt.kg || undefined, age: pt.age != null && pt.age !== "" ? +pt.age : undefined }); if (o.pt) { Object.entries(o.pt).forEach(([k, v]) => { if (v !== "" && v != null && !["cond", "kg", "age"].includes(k)) vit[k] = ["lung", "heart"].includes(k) ? v : +v; }); patient && patient.setCase({ state, perfused: CLIN.perfused(state), vit }); }
      rebuild(true); entry("info", "Prowadzący", `${NAME[s] || s} · ${CLIN.STATE_NAME[st]}${o.ctx ? ` · ${o.ctx}` : ""}`); },
    artifacts(a) { device.setArtifacts(a); root.querySelectorAll("[data-art]").forEach(c => { if (c.dataset.art in a) c.checked = !!a[c.dataset.art]; }); },
    device, get patient() { return patient; },
  };
  if (!remote) start("vf", "arrest", ""); else start("nsr", "stable", "");
  return api;
};
})();
