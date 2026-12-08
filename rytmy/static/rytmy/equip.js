/* Sprzęt w symulatorze: respirator, ssak, pompa strzykawkowa, dostęp doszpikowy, mechaniczne uciskanie, unieruchomienie.
   Plus kalkulator wlewów w zakładce Leki. Wartości orientacyjne do nauki. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const n1 = v => (Math.round(v * 10) / 10).toString().replace(".", ",");
const num = v => parseFloat(String(v).replace(",", "."));

const TABS = [["vent", "Respirator"], ["suct", "Ssak"], ["pump", "Pompa"], ["io", "Dostęp i.o."], ["lucas", "Uciskanie mechaniczne"], ["trauma", "Unieruchomienie"]];
const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;

window.startEquip = (root, ctx) => {
  const $ = s => root.querySelector(s);
  root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="oth">Sprzęt <small>respirator, ssak, pompa, dostęp i.o., uciskanie mechaniczne, unieruchomienie</small></h3></div>
  <div class="eq-tabs" role="tablist">${TABS.map(([k, l], i) => `<button type="button" role="tab" data-eq-tab="${k}" aria-selected="${i === 0}">${l}</button>`).join("")}</div>

  <div class="eq-pane" data-eq-pane="vent">
    <p class="mut" data-v-air></p>
    <div class="vent-dev" data-vdev>
      <div class="vd-top"><span class="vd-brand">Respirator transportowy <b>VT-2</b></span><span class="vd-leds" aria-hidden="true"><i data-led="red"></i><i data-led="yel"></i><i data-led="pwr" class="on"></i></span></div>
      <div class="vd-body">
        <div class="vd-screen">
          <div class="vd-head"><b data-vd-mode>IPPV</b><span data-vd-group>DOROSŁY</span><span data-vd-o2>O₂ 100%</span><span class="vd-state" data-vd-state>STANDBY</span></div>
          <canvas data-vd-wave aria-label="Krzywa ciśnienia w drogach oddechowych"></canvas>
          <div class="vd-alarm" data-vd-alarm role="status" aria-live="polite"></div>
          <div class="vd-meas"><span><small>Ppeak</small><b data-m="ppeak">--</b><i>cm H₂O</i></span><span><small>Pmean</small><b data-m="pmean">--</b><i>cm H₂O</i></span><span><small>MV</small><b data-m="mv">--</b><i>l/min</i></span><span><small>Vt</small><b data-m="vt">--</b><i>ml</i></span><span><small>f</small><b data-m="f">--</b><i>/min</i></span></div>
          <div class="vd-params" role="radiogroup" aria-label="Parametr do zmiany">
            <button type="button" data-vd-p="vt"><small>Vt ml</small><b></b></button><button type="button" data-vd-p="f"><small>f /min</small><b></b></button><button type="button" data-vd-p="peep"><small>PEEP</small><b></b></button><button type="button" data-vd-p="fio2"><small>FiO₂ %</small><b></b></button><button type="button" data-vd-p="pmax"><small>Pmax</small><b></b></button>
          </div>
        </div>
        <div class="vd-side">
          <div class="vd-group"><span class="vd-lbl">Tryb</span><div class="vd-btns">${[["ippv", "IPPV"], ["simv", "SIMV"], ["cpap", "CPAP"], ["cpr", "RKO"]].map(([k, l]) => `<button type="button" class="vd-key" data-vd-mode-k="${k}">${l}</button>`).join("")}</div></div>
          <div class="vd-group"><span class="vd-lbl">Szybki start</span><div class="vd-btns">${[["adult", "Dorosły"], ["child", "Dziecko"], ["infant", "Niemowlę"]].map(([k, l]) => `<button type="button" class="vd-key" data-vd-q="${k}">${l}</button>`).join("")}</div></div>
          <div class="vd-knobwrap"><button type="button" class="vd-key small" data-vd-dec aria-label="Zmniejsz">−</button><div class="vd-knob" data-vd-knob tabindex="0" role="slider" aria-label="Pokrętło"><i></i></div><button type="button" class="vd-key small" data-vd-inc aria-label="Zwiększ">+</button></div>
          <div class="vd-btns"><button type="button" class="vd-key go" data-v-on>Start / zatwierdź</button><button type="button" class="vd-key" data-v-off>Stop</button><button type="button" class="vd-key" data-vd-mute>Wycisz alarm</button></div>
        </div>
      </div>
    </div>
    <p class="note">Wybierz parametr na ekranie, zmień go pokrętłem (kółko myszy, strzałki, − i +), potem „Start / zatwierdź”. Vt 6–8 ml/kg należnej masy ciała. W zatrzymaniu krążenia: 10 oddechów/min, czas wdechu 1–2 s, FiO₂ 100%, PEEP 0–5, alarm ciśnienia szczytowego 60–70 cm H₂O, wyzwalanie wyłączone. Po ROSC: SpO₂ 94–98%, EtCO₂ 35–45 mmHg.</p>
  </div>

  <div class="eq-pane" data-eq-pane="suct" hidden>
    <div class="eq-grid">
      <label for="eqCath">Cewnik${sel("eqCath", [["yank", "Yankauer (sztywny) – jama ustna"], ["14", "Miękki 14 CH"], ["12", "Miękki 12 CH"], ["10", "Miękki 10 CH"], ["8", "Miękki 8 CH"], ["6", "Miękki 6 CH"]], "yank")}</label>
      <label for="eqSP">Siła ssania${sel("eqSP", [["80", "80 mmHg"], ["150", "150 mmHg"], ["200", "200 mmHg"], ["300", "300 mmHg"], ["400", "400 mmHg"]], "200")}</label>
      <label for="eqST">Czas jednego odsysania${sel("eqST", [["5", "5 s"], ["10", "10 s"], ["20", "20 s"]], "10")}</label>
    </div>
    <div class="actions"><button type="button" class="btn" data-s-go>Odsysaj</button></div>
    <p class="note">Dorośli do ok. 300 mmHg, dzieci 100–200 mmHg, noworodki 80–100 mmHg. Jedno odsysanie najwyżej 10–15 s (dzieci 5–10 s), przy rurce cewnik nie grubszy niż połowa jej średnicy.</p>
  </div>

  <div class="eq-pane" data-eq-pane="pump" hidden>
    <div class="eq-grid">
      <label for="eqDrug">Wlew${sel("eqDrug", [["amio", "Amiodaron – 900 mg / 24 h"], ["adr", "Adrenalina – 2–10 µg/min (bradykardia)"], ["mg", "Siarczan magnezu – 2 g w 10–20 min"]], "amio")}</label>
      <label for="eqMg">Lek w strzykawce (mg)<input id="eqMg" type="number" min="0" step="0.1" value="900"></label>
      <label for="eqMl">Objętość w strzykawce (ml)<input id="eqMl" type="number" min="1" max="60" value="50"></label>
      <label for="eqRate">Szybkość pompy (ml/h)<input id="eqRate" type="number" min="0" step="0.1" value="2"></label>
    </div>
    <p class="mut" data-p-hint></p>
    <div class="actions"><button type="button" class="btn" data-p-on>Uruchom pompę</button><button type="button" class="btn-ghost" data-p-off>Zatrzymaj</button></div>
    <div class="pump-screen" data-p-screen><span>Pompa zatrzymana</span></div>
    <div class="pump-task"><span class="label">Ćwiczenie: ustaw pompę</span><p data-p-task></p>
      <div class="row"><input type="number" id="eqTask" step="0.1" aria-label="Szybkość w ml/h" placeholder="ml/h"><button type="button" class="btn alt" data-p-check>Sprawdź</button><button type="button" class="btn-ghost" data-p-new>Inne</button></div><p data-p-res></p></div>
  </div>

  <div class="eq-pane" data-eq-pane="io" hidden>
    <div class="eq-grid">
      <label for="eqSite">Miejsce wkłucia${sel("eqSite", [["tib", "Bliższa nasada piszczeli (2 cm poniżej guzowatości, przyśrodkowo)"], ["hum", "Bliższa nasada kości ramiennej (guzek większy)"], ["dtib", "Dalsza nasada piszczeli (nad kostką przyśrodkową)"]], "tib")}</label>
      <label for="eqNeedle">Igła${sel("eqNeedle", [["15", "15 mm (różowa) – 3–39 kg"], ["25", "25 mm (niebieska) – od 3 kg"], ["45", "45 mm (żółta) – od 40 kg, gruba tkanka, kość ramienna"]], "25")}</label>
    </div>
    <div class="eq-checks">
      <label class="chk"><input type="checkbox" id="eqAsp"> Aspiracja: krew/szpik w strzykawce</label>
      <label class="chk"><input type="checkbox" id="eqFlush"> Przepłukanie 10 ml NaCl 0,9% bez oporu i obrzęku</label>
      <label class="chk"><input type="checkbox" id="eqLido"> Lidokaina 2% 40 mg przed płukaniem (pacjent przytomny)</label>
    </div>
    <div class="actions"><button type="button" class="btn" data-io-go>Załóż dostęp doszpikowy</button></div>
    <p class="note">Przeciwwskazania: złamanie tej kości, zakażenie skóry w miejscu wkłucia, dostęp i.o. w tej samej kości w ciągu 48 h, proteza stawu.</p>
  </div>

  <div class="eq-pane" data-eq-pane="lucas" hidden>
    <div class="eq-grid">
      <label for="eqLMode">Tryb${sel("eqLMode", [["302", "30:2 – bez zaawansowanych dróg oddechowych"], ["cont", "Ciągły + wentylacja 10/min – rurka lub maska krtaniowa"]], "302")}</label>
    </div>
    <div class="actions"><button type="button" class="btn" data-l-on>Załóż urządzenie do uciskania</button><button type="button" class="btn-ghost" data-l-off>Zdejmij</button></div>
    <p class="mut" data-l-st>Urządzenie niezałożone.</p>
    <p class="note">Zakładaj w dwóch krokach (płyta tylna, potem górna część) tak, by przerwa w uciskaniu była krótsza niż 10 s. Przydatne w transporcie, przy długiej resuscytacji i w pracowni hemodynamiki.</p>
  </div>

  <div class="eq-pane" data-eq-pane="trauma" hidden>
    <div class="eq-btns">${[["collar", "Kołnierz szyjny"], ["vacuum", "Nosze podbierakowe + materac próżniowy"], ["board", "Deska ortopedyczna"], ["ked", "Kamizelka KED (wydobycie z auta)"], ["splint", "Szyna na kończynę"], ["pelvis", "Pas miednicowy"], ["chestseal", "Opatrunek wentylowy na klatkę"]].map(([k, l]) => `<button type="button" class="btn alt" data-t-eq="${k}">${l}</button>`).join("")}</div>
    <p class="note">Kolejność cABCDE: najpierw masywny krwotok (opaska uciskowa – kliknij udo na rysunku pacjenta), potem drogi oddechowe z ochroną kręgosłupa szyjnego, oddech, krążenie.</p>
  </div>`;

  root.querySelectorAll("[data-eq-tab]").forEach(b => b.onclick = () => {
    root.querySelectorAll("[data-eq-tab]").forEach(x => x.setAttribute("aria-selected", x === b));
    root.querySelectorAll("[data-eq-pane]").forEach(p => p.hidden = p.dataset.eqPane !== b.dataset.eqTab);
    if (b.dataset.eqTab === "vent") airLine();
  });
  const log = (v, what, msg) => ctx.entry(v, what, msg);
  const vit = () => ctx.vit() || {};
  const kg = () => vit().kg || 75, age = () => vit().age != null ? vit().age : 40;
  const dev = () => { const p = ctx.patient(); return p ? p.airwayDev : null; };

  /* ---------- respirator VT-2 ---------- */
  let ventOn = false, muted = false, vsel = "vt", run = null, beepT = 0;
  const vs = { mode: "ippv", group: "adult", vt: 500, f: 10, peep: 5, fio2: 100, pmax: 35 };
  const LIM = { vt: [20, 1500, 10], f: [4, 60, 1], peep: [0, 20, 1], fio2: [21, 100, 5], pmax: [15, 70, 1] };
  const AIRN = { ett: "rurka dotchawicza", ett_eso: "rurka dotchawicza", sga: "maska krtaniowa / i-gel", bvm: "worek z maską", opa: "rurka ustno-gardłowa" };
  const GROUPN = { adult: "DOROSŁY", child: "DZIECKO", infant: "NIEMOWLĘ" };
  const airLine = () => { const d = dev(); $("[data-v-air]").textContent = d ? `Drogi oddechowe: ${AIRN[d] || d}.` : "Drogi oddechowe: bez przyrządów. Respirator wymaga rurki dotchawiczej albo maski krtaniowej (zakładka „Drogi oddechowe” pacjenta)."; };
  airLine();
  const recF = () => ctx.state() === "arrest" ? 10 : age() < 1 ? 30 : age() < 8 ? 22 : age() < 14 ? 18 : 14;
  const paint = () => {
    root.querySelectorAll("[data-vd-p]").forEach(b => { b.querySelector("b").textContent = vs[b.dataset.vdP]; b.setAttribute("aria-pressed", b.dataset.vdP === vsel); });
    root.querySelectorAll("[data-vd-mode-k]").forEach(b => b.setAttribute("aria-pressed", b.dataset.vdModeK === vs.mode));
    root.querySelectorAll("[data-vd-q]").forEach(b => b.setAttribute("aria-pressed", b.dataset.vdQ === vs.group));
    $("[data-vd-mode]").textContent = vs.mode === "cpr" ? "RKO" : vs.mode.toUpperCase(); $("[data-vd-group]").textContent = GROUPN[vs.group]; $("[data-vd-o2]").textContent = `O₂ ${vs.fio2}%`;
    const k = $("[data-vd-knob] i"), [lo, hi] = LIM[vsel]; k.style.transform = `rotate(${-135 + 270 * (vs[vsel] - lo) / (hi - lo)}deg)`;
    $("[data-vd-knob]").setAttribute("aria-valuetext", `${vsel} ${vs[vsel]}`);
  };
  const dirty = () => { if (ventOn) { $("[data-vd-state]").textContent = "ZMIANA – ZATWIERDŹ"; $("[data-vd-state]").className = "vd-state warn"; } };
  const step = dir => { const [lo, hi, st] = LIM[vsel], stp = vsel === "vt" && vs.vt < 150 ? 5 : st; vs[vsel] = Math.max(lo, Math.min(hi, Math.round((vs[vsel] + dir * stp) * 10) / 10)); paint(); dirty(); };
  root.querySelectorAll("[data-vd-p]").forEach(b => b.onclick = () => { vsel = b.dataset.vdP; paint(); });
  root.querySelectorAll("[data-vd-mode-k]").forEach(b => b.onclick = () => { vs.mode = b.dataset.vdModeK; if (vs.mode === "cpr") { vs.f = 10; vs.fio2 = 100; vs.peep = 0; vs.pmax = 60; } paint(); dirty(); });
  root.querySelectorAll("[data-vd-q]").forEach(b => b.onclick = () => {
    const g = b.dataset.vdQ, K = g === "adult" ? (kg() >= 40 ? kg() : 75) : g === "child" ? (kg() < 40 && kg() > 10 ? kg() : 20) : (kg() <= 10 ? kg() : 6);
    Object.assign(vs, { group: g, vt: Math.round(K * 7 / (K < 20 ? 5 : 10)) * (K < 20 ? 5 : 10), f: ctx.state() === "arrest" ? 10 : g === "adult" ? 14 : g === "child" ? 22 : 30, peep: 5, fio2: ctx.state() === "arrest" ? 100 : 60, pmax: g === "adult" ? 35 : 30 });
    if (vs.mode === "cpr" && ctx.state() !== "arrest") vs.mode = "ippv";
    paint(); dirty(); log("info", "Respirator", `Szybki start ${GROUPN[g].toLowerCase()}: Vt ${vs.vt} ml (ok. 7 ml/kg dla ${K} kg), f ${vs.f}/min, PEEP 5, FiO₂ ${vs.fio2}%.`);
  });
  $("[data-vd-dec]").onclick = () => step(-1); $("[data-vd-inc]").onclick = () => step(1);
  const knob = $("[data-vd-knob]");
  knob.addEventListener("wheel", e => { e.preventDefault(); step(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  knob.addEventListener("keydown", e => { if (["ArrowUp", "ArrowRight"].includes(e.key)) { e.preventDefault(); step(1); } if (["ArrowDown", "ArrowLeft"].includes(e.key)) { e.preventDefault(); step(-1); } if (e.key === "Enter") $("[data-v-on]").click(); });
  let drag = null; knob.addEventListener("pointerdown", e => { drag = e.clientY; knob.setPointerCapture(e.pointerId); });
  knob.addEventListener("pointermove", e => { if (drag === null) return; const d = drag - e.clientY; if (Math.abs(d) >= 8) { step(d > 0 ? 1 : -1); drag = e.clientY; } });
  knob.addEventListener("pointerup", () => drag = null);
  /* krzywa ciśnienia */
  const cv = $("[data-vd-wave]"), cx = cv.getContext("2d");
  const live = { ppeak: 0, peep: 5, f: 10, mode: "ippv", cpr: false };
  let t0 = performance.now();
  const P = t => {
    if (!ventOn) return 0;
    if (live.mode === "cpap") return live.peep + 1.2 * Math.sin(2 * Math.PI * t / 4);
    const T = 60 / live.f, ti = T / 3, x = t % T;
    let p = x < ti ? live.peep + (live.ppeak - live.peep) * (1 - Math.exp(-x / (ti * .22))) * (x > ti * .7 ? .93 : 1) : live.peep + (live.ppeak * .93 - live.peep) * Math.exp(-(x - ti) / (T * .08));
    if (live.cpr) p += 6 * Math.max(0, Math.sin(2 * Math.PI * t * 100 / 60)) ** 3;
    return p;
  };
  const draw = now => {
    run = null;
    if (root.querySelector('[data-eq-pane="vent"]').hidden || !cv.isConnected) return;
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.max(200, r.width), H = Math.max(100, r.height);
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    const top = 6, bot = H - 14, scale = 50, y = p => bot - (bot - top) * Math.min(p, scale) / scale;
    cx.strokeStyle = "rgba(255,210,80,.12)"; cx.lineWidth = 1; cx.font = "10px ui-monospace, monospace"; cx.fillStyle = "rgba(255,220,140,.55)";
    [0, 10, 20, 30, 40].forEach(v => { cx.beginPath(); cx.moveTo(26, y(v)); cx.lineTo(W, y(v)); cx.stroke(); cx.fillText(v, 4, y(v) + 3); });
    cx.fillText("Paw cm H₂O", 30, 12);
    if (live.ppeak && ventOn) { cx.setLineDash([4, 4]); cx.strokeStyle = "rgba(255,90,90,.5)"; cx.beginPath(); cx.moveTo(26, y(+vs.pmax)); cx.lineTo(W, y(+vs.pmax)); cx.stroke(); cx.setLineDash([]); }
    const span = 8, t = (now - t0) / 1000, sweep = (t % span) / span * (W - 26);
    cx.strokeStyle = "#ffd24d"; cx.lineWidth = 2; cx.beginPath();
    for (let px = 0; px <= W - 26; px += 2) { if (Math.abs(px - sweep) < 10) { cx.stroke(); cx.beginPath(); continue; } const tt = px <= sweep ? t - (sweep - px) / (W - 26) * span : t - span + (px - sweep) / (W - 26) * span; const yy = y(P(Math.max(0, tt))); px === 0 || Math.abs(px - sweep) < 12 ? cx.moveTo(26 + px, yy) : cx.lineTo(26 + px, yy); }
    cx.stroke();
    if (ventOn && $("[data-vd-alarm]").textContent && !muted && ctx.device.sound && now - beepT > 1600 && window.DEVSND) { beepT = now; try { DEVSND.tick(); } catch (e) {} }
    run = requestAnimationFrame(draw);
  };
  const kick = () => { if (!run) run = requestAnimationFrame(draw); };
  root.querySelector('[data-eq-tab="vent"]').addEventListener("click", kick);
  const meas = o => Object.entries(o).forEach(([k, v]) => { const el = root.querySelector(`[data-m="${k}"]`); if (el) el.textContent = v; });
  const alarm = (txt, lvl) => { const a = $("[data-vd-alarm]"); a.textContent = txt || ""; a.className = "vd-alarm" + (txt ? " " + lvl : ""); root.querySelector('[data-led="red"]').classList.toggle("on", !!txt && lvl === "hi"); root.querySelector('[data-led="yel"]').classList.toggle("on", !!txt && lvl === "mid"); if (txt) muted = false; };
  $("[data-vd-mute]").onclick = () => { muted = true; log("info", "Respirator", "Alarm wyciszony na 2 minuty – usuń przyczynę."); };
  paint(); kick();
  $("[data-v-on]").onclick = () => {
    airLine();
    const d = dev(), v = vit(), st = ctx.state(), K = kg();
    const mode = vs.mode === "cpr" ? "ippv" : vs.mode, Vt = +vs.vt, f = +vs.f, peep = +vs.peep, fio2 = +vs.fio2, pmax = +vs.pmax, label = vs.mode === "cpr" ? "RKO" : vs.mode.toUpperCase();
    if (!["ett", "ett_eso", "sga"].includes(d)) { alarm("BRAK PODŁĄCZENIA DO PACJENTA", "hi"); log("bad", "Respirator", "Respirator podłącza się do rurki dotchawiczej albo maski krtaniowej. Najpierw zabezpiecz drogi oddechowe."); ctx.ev("vent", { verdict: "bad", what: "Respirator bez zabezpieczenia dróg oddechowych" }); return; }
    if (d === "ett_eso") { ventOn = true; Object.assign(live, { ppeak: peep + 3, peep, f, mode, cpr: false }); meas({ ppeak: peep + 3, pmean: peep + 1, mv: "0,0", vt: 0, f }); alarm("ROZŁĄCZENIE / NISKA OBJĘTOŚĆ", "hi"); kick(); log("bad", "Respirator", "Alarm: brak CO₂ i niska objętość wydechowa – rurka w przełyku! Odłącz, wentyluj workiem i zaintubuj ponownie."); ctx.ev("vent", { verdict: "bad", what: "Wentylacja przez rurkę w przełyku" }); return; }
    if (mode === "cpap" && (st === "arrest" || (v.rr != null && v.rr < 8))) { alarm("BEZDECH", "hi"); log("bad", "Respirator", "CPAP wymaga wydolnego własnego oddechu. Przy bezdechu lub w NZK użyj trybu IPPV."); ctx.ev("vent", { verdict: "bad", what: "CPAP bez własnego oddechu" }); return; }
    const vtkg = Vt / K, C = Math.max(8, K * .7) * (v.cond === "edema" ? .6 : 1), res = v.cond === "asthma" || v.lung === "wheeze" ? 14 : 4;
    const cprNow = st === "arrest" && ctx.cpr();
    const ppeak = mode === "cpap" ? peep + 2 : Math.round(peep + Vt / C + res + (cprNow ? 8 : 0)), mv = mode === "cpap" ? (v.rr || 14) * Vt / 1000 : Vt * f / 1000;
    const issues = []; let verdict = "ok";
    if (vs.mode === "cpr" && st !== "arrest") { issues.push("Tryb RKO tylko w zatrzymaniu krążenia – pacjent ma tętno, wybierz IPPV lub SIMV."); verdict = "warn"; }
    if (st === "arrest" && vs.mode !== "cpr" && mode !== "cpap") issues.push("W zatrzymaniu krążenia wygodniej użyć trybu RKO (10/min, FiO₂ 100%, PEEP 0–5, Pmax 60–70, bez wyzwalania).");
    if (vtkg > 8.5) { issues.push(`Vt ${n1(vtkg)} ml/kg – za dużo, ryzyko urazu płuc (zalecane 6–8 ml/kg).`); verdict = "warn"; }
    if (vtkg < 5) { issues.push(`Vt ${n1(vtkg)} ml/kg – za mało, hipowentylacja.`); verdict = "warn"; }
    if (st === "arrest" && f > 12) { issues.push("W zatrzymaniu krążenia 10 oddechów/min – hiperwentylacja zmniejsza powrót żylny i przepływ wieńcowy."); verdict = "warn"; }
    if (st === "arrest" && peep > 5) { issues.push("W zatrzymaniu krążenia PEEP 0–5 cm H₂O – wyższy utrudnia powrót żylny."); verdict = "warn"; }
    if (cprNow && pmax < 60) issues.push("Podczas uciśnięć ustaw alarm ciśnienia szczytowego na 60–70 cm H₂O, inaczej uciśnięcia przerywają oddechy.");
    if (st === "arrest" && fio2 < 100) { issues.push("W zatrzymaniu krążenia FiO₂ 100%."); verdict = "warn"; }
    if (st !== "arrest" && mode !== "cpap" && Math.abs(f - recF()) > recF() * .45) { issues.push(`Częstość ${f}/min odbiega od zalecanej dla wieku (ok. ${recF()}/min).`); verdict = "warn"; }
    if ((v.cond === "asthma" || v.lung === "wheeze") && f > 12) { issues.push("Skurcz oskrzeli: niższa częstość i dłuższy wydech, inaczej narasta auto-PEEP."); verdict = "warn"; }
    if (peep > 10 && v.sbp && v.sbp < 90) { issues.push("Wysoki PEEP przy hipotensji dodatkowo obniża ciśnienie."); verdict = "warn"; }
    const lowMv = mv < (K < 40 ? K * .1 : 4);
    if (ppeak > pmax) { issues.push(`Ciśnienie szczytowe ${ppeak} cm H₂O przekracza limit ${pmax} – oddech przerwany. Sprawdź rurkę (zagięcie, wydzielina), odmę, skurcz oskrzeli.`); verdict = "warn"; }
    ventOn = true; t0 = performance.now();
    Object.assign(live, { ppeak: Math.min(ppeak, pmax), peep, f, mode, cpr: cprNow });
    meas({ ppeak: Math.min(ppeak, pmax), pmean: Math.round(peep + (Math.min(ppeak, pmax) - peep) * .4), mv: n1(mv), vt: ppeak > pmax ? Math.round(Vt * pmax / ppeak) : Vt, f: mode === "cpap" ? (v.rr || 14) : f });
    alarm(ppeak > pmax ? "WYSOKIE CIŚNIENIE" : lowMv ? "NISKA WENTYLACJA MINUTOWA" : "", ppeak > pmax ? "hi" : "mid");
    $("[data-vd-state]").textContent = "WENTYLACJA"; $("[data-vd-state]").className = "vd-state on";
    ctx.device.setVent({ vent: true, lowRR: lowMv });
    if (fio2 >= 60 && v.spo2 != null && v.spo2 < 94 && st !== "arrest") { v.spo2 = Math.min(97, v.spo2 + 6); ctx.refresh(); }
    kick();
    log(verdict, "Respirator", `${label}: Vt ${Vt} ml (${n1(vtkg)} ml/kg), f ${f}/min, PEEP ${peep}, FiO₂ ${fio2}% · Ppeak ${ppeak} cm H₂O, MV ${n1(mv)} l/min.${issues.length ? " " + issues.join(" ") : " Ustawienia prawidłowe."}`);
    ctx.ev("vent", { verdict, what: "Respirator" });
  };
  $("[data-v-off]").onclick = () => { if (!ventOn) return; ventOn = false; alarm("", ""); meas({ ppeak: "--", pmean: "--", mv: "--", vt: "--", f: "--" }); $("[data-vd-state]").textContent = "STANDBY"; $("[data-vd-state]").className = "vd-state"; log("info", "Respirator", "Respirator odłączony – wentyluj workiem."); };

  /* ---------- ssak ---------- */
  $("[data-s-go]").onclick = () => {
    const cath = $("#eqCath").value, p = num($("#eqSP").value), t = num($("#eqST").value), d = dev(), a = age(), v = vit();
    const issues = []; let verdict = "ok";
    const tube = d === "ett" || d === "ett_eso" || d === "sga";
    const ettSize = a < 1 ? 3.5 : a < 14 ? a / 4 + 3.5 : 7.5, maxCh = Math.floor(ettSize * 1.5);
    if (tube && cath === "yank") { issues.push("Przez rurkę odsysa się miękkim cewnikiem, nie sztywnym Yankauerem."); verdict = "warn"; }
    if (tube && cath !== "yank" && +cath > maxCh) { issues.push(`Cewnik ${cath} CH jest za gruby do rurki ok. ${n1(ettSize)} mm (maks. ok. ${maxCh} CH).`); verdict = "warn"; }
    if (!tube && cath !== "yank" && a >= 1) issues.push("W jamie ustnej szybszy jest sztywny cewnik Yankauera.");
    const pmax = a < 1 ? 100 : a < 14 ? 200 : 300;
    if (p > pmax) { issues.push(`Ssanie ${p} mmHg za silne dla wieku (maks. ok. ${pmax} mmHg) – uraz błony śluzowej.`); verdict = "warn"; }
    const tmax = a < 14 ? 10 : 15;
    if (t > tmax) { issues.push(`Odsysanie ${t} s za długie – spada saturacja. Najwyżej ${tmax} s, potem natlenianie.`); verdict = "warn"; if (v.spo2) { v.spo2 = Math.max(70, v.spo2 - 6); ctx.refresh(); } }
    const done = ctx.onSuction();
    log(verdict, "Ssak", `${cath === "yank" ? "Cewnik Yankauera" : `Cewnik ${cath} CH`}, ${p} mmHg, ${t} s: ${done ? "treść usunięta, drogi oddechowe drożne." : "odessano wydzielinę."}${issues.length ? " " + issues.join(" ") : ""}`);
    ctx.ev("suction", { verdict, what: "Ssak" });
  };

  /* ---------- pompa strzykawkowa ---------- */
  const PUMP = {
    amio: { name: "Amiodaron", mg: 900, ml: 50, unit: "mg/h", lo: 33.75, hi: 41.25, hint: "Cel: 900 mg na 24 h = 37,5 mg/h. Zwykle 900 mg w 50 ml 5% glukozy → ok. 2,1 ml/h." },
    adr: { name: "Adrenalina", mg: 1, ml: 50, unit: "µg/min", lo: 2, hi: 10, hint: "Cel: 2–10 µg/min. 1 mg w 50 ml = 20 µg/ml → 6–30 ml/h." },
    mg: { name: "Siarczan magnezu", mg: 2000, ml: 50, unit: "g/h", lo: 6, hi: 12, hint: "Cel: 2 g w 10–20 min = 6–12 g/h. 2 g w 50 ml → 150–300 ml/h." },
  };
  const pumpHint = () => { const p = PUMP[$("#eqDrug").value]; $("[data-p-hint]").textContent = p.hint; };
  $("#eqDrug").onchange = () => { const p = PUMP[$("#eqDrug").value]; $("#eqMg").value = p.mg; $("#eqMl").value = p.ml; $("#eqRate").value = ""; pumpHint(); };
  pumpHint();
  const doseRate = (k, mg, ml, rate) => { const c = mg / ml; return k === "adr" ? c * rate * 1000 / 60 : k === "mg" ? c * rate / 1000 : c * rate; };
  $("[data-p-on]").onclick = () => {
    const k = $("#eqDrug").value, p = PUMP[k], mg = num($("#eqMg").value), ml = num($("#eqMl").value), rate = num($("#eqRate").value), st = ctx.state(), slug = ctx.slug();
    if (!(mg > 0 && ml > 0 && rate > 0)) { log("warn", "Pompa", "Uzupełnij ilość leku, objętość i szybkość (ml/h)."); return; }
    const d = doseRate(k, mg, ml, rate), ok = d >= p.lo * .97 && d <= p.hi * 1.03;
    $("[data-p-screen]").innerHTML = `<span><small>Lek</small><b>${p.name}</b></span><span><small>Stężenie</small><b>${n1(mg / ml)} mg/ml</b></span><span><small>Szybkość</small><b>${n1(rate)} ml/h</b></span><span><small>Dawka</small><b>${n1(d)} ${p.unit}</b></span>`;
    let verdict = ok ? "ok" : "warn", msg = `${p.name}: ${n1(rate)} ml/h = ${n1(d)} ${p.unit}. ${ok ? "Dawka w zakresie." : `Poza zakresem (${n1(p.lo)}–${n1(p.hi)} ${p.unit}). ${p.hint}`}`;
    if (st === "arrest") { verdict = "bad"; msg += " W zatrzymaniu krążenia leki podaje się w bolusie, nie we wlewie."; }
    else if (k === "adr" && ok) { if (CLIN.BRADY.has(slug)) { const v = vit(); if (v.sbp) { v.sbp = Math.min(118, v.sbp + 16); v.dia = Math.min(70, (v.dia || 50) + 8); v.perf = "good"; ctx.refresh(); } msg += " Ciśnienie rośnie, pacjent lepiej ukrwiony."; } else { verdict = "warn"; msg += " Wlew adrenaliny ma wskazania głównie w objawowej bradykardii i wstrząsie."; } }
    else if (k === "mg" && ok) { if (slug === "tdp") { ctx.give({ drug: "magnez", doseMg: mg, ml: ml, drugMl: 10, totalMl: ml, route: "iv", diluent: "nacl" }); return log("ok", "Pompa", msg + " Magnez we wlewie."); } }
    else if (k === "amio" && ok) msg += " Wlew podtrzymujący po dawce nasycającej (np. po kardiowersji lub ROSC).";
    log(verdict, "Pompa", msg); ctx.ev("pump", { verdict, what: `Pompa: ${p.name}` });
  };
  $("[data-p-off]").onclick = () => { $("[data-p-screen]").innerHTML = "<span>Pompa zatrzymana</span>"; log("info", "Pompa", "Pompa zatrzymana."); };
  let task = null;
  const newTask = () => {
    const opts = [["adr", 1, 50, [2, 3, 4, 5, 6, 8, 10]], ["amio", 900, 50, [37.5]], ["amio", 600, 50, [25]], ["mg", 2000, 50, [6, 8, 12]], ["adr", 2, 50, [4, 5, 10]]];
    const [k, mg, ml, doses] = opts[Math.floor(Math.random() * opts.length)], dose = doses[Math.floor(Math.random() * doses.length)], c = mg / ml;
    const rate = k === "adr" ? dose * 60 / (c * 1000) : k === "mg" ? dose * 1000 / c : dose / c;
    task = { rate };
    $("[data-p-task]").textContent = `${PUMP[k].name}: ${mg >= 1000 ? n1(mg / 1000) + " g" : mg + " mg"} w ${ml} ml. Zlecenie: ${n1(dose)} ${PUMP[k].unit}. Ile ml/h ustawić?`;
    $("#eqTask").value = ""; $("[data-p-res]").textContent = "";
  };
  $("[data-p-new]").onclick = newTask; newTask();
  $("[data-p-check]").onclick = () => {
    const v = num($("#eqTask").value); if (!(v >= 0)) return;
    const ok = Math.abs(v - task.rate) <= Math.max(.15, task.rate * .05);
    $("[data-p-res]").className = ok ? "fb ok" : "fb bad";
    $("[data-p-res]").textContent = ok ? `Dobrze: ${n1(task.rate)} ml/h.` : `Nie. Poprawnie: ${n1(task.rate)} ml/h (dawka ÷ stężenie, z przeliczeniem jednostek na godzinę).`;
    dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "train" } }));
  };

  /* ---------- dostęp doszpikowy ---------- */
  $("[data-io-go]").onclick = () => {
    const site = $("#eqSite").value, needle = +$("#eqNeedle").value, K = kg(), v = vit(), conscious = ctx.state() !== "arrest" && v.gcs && (v.gcs.e + v.gcs.v + v.gcs.m) > 8;
    const asp = $("#eqAsp").checked, flush = $("#eqFlush").checked, lido = $("#eqLido").checked;
    const issues = []; let verdict = "ok";
    if (K >= 40 && needle === 15) { issues.push("Igła 15 mm jest za krótka dla dorosłego – użyj 25 mm (piszczel) albo 45 mm (kość ramienna)."); verdict = "bad"; }
    if (K < 40 && needle === 45 && site !== "hum") { issues.push("Igła 45 mm za długa dla dziecka – ryzyko przebicia kości na wylot."); verdict = "warn"; }
    if (site === "hum" && needle !== 45 && K >= 40) { issues.push("Do kości ramiennej u dorosłego zwykle igła 45 mm (gruba tkanka miękka)."); verdict = verdict === "bad" ? "bad" : "warn"; }
    if (!flush) { issues.push("Bez przepłukania 10 ml NaCl przepływ będzie słaby – zawsze przepłucz po założeniu."); verdict = verdict === "bad" ? "bad" : "warn"; }
    if (conscious && !lido) { issues.push("Pacjent przytomny: przed płukaniem podaj lidokainę 2% (40 mg u dorosłego, 0,5 mg/kg u dziecka) – płukanie jest bardzo bolesne."); verdict = verdict === "bad" ? "bad" : "warn"; }
    if (!asp) issues.push("Brak aspiracji nie wyklucza dobrego położenia, jeśli płukanie idzie bez oporu i obrzęku.");
    if (verdict === "bad") { log("bad", "Dostęp i.o.", issues.join(" ")); ctx.ev("io", { verdict, what: "Dostęp i.o." }); return; }
    ctx.setIO(true);
    log(verdict, "Dostęp i.o.", `${{ tib: "Bliższa nasada piszczeli", hum: "Kość ramienna", dtib: "Dalsza nasada piszczeli" }[site]}, igła ${needle} mm: dostęp działa – możesz podawać leki i płyny i.o.${issues.length ? " " + issues.join(" ") : ""}`);
    ctx.ev("io", { verdict, what: "Dostęp i.o." });
  };

  /* ---------- mechaniczne uciskanie ---------- */
  let lucasT = null;
  const lst = t => $("[data-l-st]").textContent = t;
  $("[data-l-on]").onclick = () => {
    if (ctx.lucas() || lucasT) return;
    if (ctx.state() !== "arrest") { log("bad", "Uciskanie mechaniczne", "Pacjent ma tętno – urządzenia do uciskania zakłada się tylko w zatrzymaniu krążenia."); ctx.ev("lucas", { verdict: "bad", what: "Uciskanie mechaniczne z tętnem" }); return; }
    const mode = $("#eqLMode").value, adv = ["ett", "sga"].includes(dev());
    ctx.cpr(false); lst("Zakładanie… przerwa w uciskaniu");
    log("info", "Uciskanie mechaniczne", "Płyta tylna pod plecy, potem część górna – przerwa w uciskaniu jak najkrótsza.");
    lucasT = setTimeout(() => {
      lucasT = null; if (ctx.state() !== "arrest") { lst("Urządzenie niezałożone."); return; }
      ctx.setLucas(true); ctx.cpr(true);
      const v = mode === "cont" && !adv ? "warn" : "ok";
      lst(`Pracuje: ${mode === "cont" ? "uciskanie ciągłe" : "30:2"}, 102/min, głębokość 5,3 cm.`);
      log(v, "Uciskanie mechaniczne", `Urządzenie pracuje (${mode === "cont" ? "ciągle" : "30:2"}), przerwa ok. 8 s.${v === "warn" ? " Uciskanie ciągłe tylko przy rurce lub masce krtaniowej – bez nich wybierz 30:2." : " Zespół może zająć się lekami, drogami oddechowymi i przyczyną."}`);
      ctx.ev("lucas", { verdict: v, what: "Uciskanie mechaniczne" });
    }, 8000);
  };
  $("[data-l-off]").onclick = () => { if (lucasT) { clearTimeout(lucasT); lucasT = null; } if (!ctx.lucas()) return; ctx.setLucas(false); lst("Urządzenie zdjęte."); log("info", "Uciskanie mechaniczne", "Urządzenie zdjęte – wróć do uciskania ręcznego, jeśli trwa NZK."); };
  window.addEventListener("pw:lucas-off", () => lst("Urządzenie zdjęte (powrót krążenia)."));

  /* ---------- unieruchomienie ---------- */
  const TR = {
    collar: ["spine", "Kołnierz założony po ocenie szyi, głowa w osi. Pamiętaj: kołnierz ogranicza ruch, ale nie zastępuje ręcznej stabilizacji przy przenoszeniu.", "Bez mechanizmu i objawów urazu kręgosłupa szyjnego kołnierz nie jest potrzebny."],
    vacuum: ["spine", "Nosze podbierakowe i materac próżniowy – najlepsze unieruchomienie całego ciała do transportu.", "Brak wskazań do unieruchomienia całego ciała."],
    board: [null, "", "Deska ortopedyczna służy do wydobycia i przeniesienia, nie do transportu – przełóż pacjenta na materac próżniowy."],
    ked: ["car", "Kamizelka KED – wydobycie z pojazdu z ochroną kręgosłupa.", "KED stosuje się przy wydobyciu z pojazdu w pozycji siedzącej."],
    splint: ["limb", "Szyna obejmuje stawy powyżej i poniżej złamania; sprawdź tętno i czucie obwodowo przed i po.", "Brak cech złamania kończyny."],
    pelvis: ["pelvis", "Pas miednicowy na wysokości krętarzy większych – zmniejsza objętość miednicy i krwawienie. Nie badaj sprężynowania miednicy.", "Brak mechanizmu ani objawów urazu miednicy."],
    chestseal: ["chest", "Opatrunek wentylowy na ranie klatki piersiowej. Obserwuj objawy odmy prężnej (duszność, poszerzone żyły szyjne, brak szmeru).", "Brak otwartej rany klatki piersiowej."],
  };
  root.querySelectorAll("[data-t-eq]").forEach(b => b.onclick = () => {
    const k = b.dataset.tEq, [need, okMsg, noMsg] = TR[k], v = vit(), tr = v.trauma || {}, p = ctx.patient();
    if (v.bleeding && p && !p.tq && k !== "pelvis") { log("warn", "Unieruchomienie", "Najpierw zatamuj masywny krwotok (c w cABCDE) – opaska uciskowa na udzie."); ctx.ev("equip", { k, verdict: "warn", what: "Kolejność cABCDE" }); return; }
    const ok = need && tr[need], verdict = ok ? "ok" : k === "board" && !tr.car ? "warn" : "info";
    log(verdict, b.textContent, ok ? okMsg : noMsg);
    if (ok) b.classList.add("done");
    ctx.ev("equip", { k, verdict: verdict === "info" ? "" : verdict, what: b.textContent });
  });
};

/* ---------- kalkulator wlewów (zakładka Leki) ---------- */
window.startInfCalc = root => {
  if (!root) return;
  root.innerHTML = `<h3 class="ct" data-ic="syr">Kalkulator wlewów <small>ml/h na pompie i krople/min</small></h3>
    <div class="calc-in inf-in">
      <label for="iDose">Zlecona dawka<input id="iDose" type="number" step="0.01" value="5"></label>
      <label for="iUnit">Jednostka<select id="iUnit"><option value="ugmin">µg/min</option><option value="ugkgmin">µg/kg/min</option><option value="mgh">mg/h</option><option value="mg24">mg/24 h</option><option value="gh">g/h</option></select></label>
      <label for="iKg">Masa ciała (kg)<input id="iKg" type="number" min="1" value="75"></label>
      <label for="iMg">Lek w strzykawce (mg)<input id="iMg" type="number" step="0.1" value="1"></label>
      <label for="iMl">Objętość (ml)<input id="iMl" type="number" min="1" value="50"></label>
    </div>
    <div data-i-out class="inf-out"></div>
    <h4>Wlew grawitacyjny</h4>
    <div class="calc-in inf-in">
      <label for="gVol">Objętość płynu (ml)<input id="gVol" type="number" min="1" value="500"></label>
      <label for="gMin">Czas (min)<input id="gMin" type="number" min="1" value="60"></label>
      <label for="gDf">Zestaw<select id="gDf"><option value="20">20 kropli/ml (standard)</option><option value="60">60 kropli/ml (mikro)</option><option value="15">15 kropli/ml</option></select></label>
    </div>
    <div data-g-out class="inf-out"></div>
    <p class="note">Sprawdzaj obliczenia z drugą osobą i z kartą leku. Kalkulator służy do nauki.</p>`;
  const $ = s => root.querySelector(s);
  const calc = () => {
    const dose = num($("#iDose").value), unit = $("#iUnit").value, K = num($("#iKg").value), mg = num($("#iMg").value), ml = num($("#iMl").value);
    const c = mg / ml; // mg/ml
    let mgh = { ugmin: dose * 60 / 1000, ugkgmin: dose * K * 60 / 1000, mgh: dose, mg24: dose / 24, gh: dose * 1000 }[unit];
    const ok = c > 0 && mgh >= 0 && isFinite(mgh);
    $("[data-i-out]").innerHTML = ok ? `<b class="mono">${n1(mgh / c)} ml/h</b><span class="mut">Stężenie ${n1(c * 1000)} µg/ml (${String(Math.round(c * 1000) / 1000).replace(".", ",")} mg/ml) · dawka ${n1(mgh)} mg/h · wzór: dawka [mg/h] ÷ stężenie [mg/ml]</span>` : `<span class="mut">Uzupełnij pola.</span>`;
    const vol = num($("#gVol").value), mins = num($("#gMin").value), df = num($("#gDf").value);
    $("[data-g-out]").innerHTML = vol > 0 && mins > 0 ? `<b class="mono">${Math.round(vol * df / mins)} kropli/min</b><span class="mut">${n1(vol / mins * 60)} ml/h · wzór: objętość × krople/ml ÷ minuty</span>` : "";
  };
  root.querySelectorAll("input,select").forEach(e => e.oninput = calc); calc();
};
})();
