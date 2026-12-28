/* Trening: zadania pomiarowe (częstość, PR, QRS, QT/QTc, oś), pełny opis zapisu z oceną i ćwiczenie dnia. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const pick = a => a[Math.floor(Math.random() * a.length)];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- ćwiczenie dnia ---------- */
const GOALS = [["quiz", "Rozpoznaj 5 pasków", 5, "#quiz"], ["train", "3 zadania z pomiarów lub opisu", 3, "#trening"], ["scn", "1 scenariusz w symulatorze", 1, "#symulator"], ["flash", "10 fiszek", 10, "#fiszki"]];
const yesterday = () => { const y = new Date(); y.setDate(y.getDate() - 1); return `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`; };
const daily = () => { const d = store.get("ekg-daily", {}); if (d.day === today()) return { c: {}, ...d };
  return { day: today(), c: {}, streak: d.lastFull === yesterday() ? d.streak || 0 : 0, lastFull: d.lastFull, best: d.best || 0 }; };
const renderDaily = () => document.querySelectorAll("[data-daily]").forEach(el => {
  const d = daily(), all = GOALS.every(([k, , n]) => (d.c[k] || 0) >= n);
  el.innerHTML = `<div class="sum-head"><div><span class="label">Ćwiczenie dnia</span><h3>${all ? "Zrobione – brawo!" : "Codzienna porcja: ok. 15 minut"}</h3></div><div class="streak" title="Dni z rzędu z ukończonym ćwiczeniem"><b>${d.streak || 0}</b><small>dni z rzędu${d.best ? ` · rekord ${d.best}` : ""}</small></div></div>
    <div class="goals">${GOALS.map(([k, t, n, href]) => { const v = Math.min(n, d.c[k] || 0); return `<a class="goal${v >= n ? " done" : ""}" href="${href}"><span>${t}</span><span class="gbar"><i style="width:${100 * v / n}%"></i></span><span class="mono">${v}/${n}</span></a>`; }).join("")}</div>`;
});
addEventListener("ekg:done", e => {
  const d = daily(), k = e.detail && e.detail.kind; if (!k) return;
  const before = GOALS.every(([g, , n]) => (d.c[g] || 0) >= n);
  d.c[k] = (d.c[k] || 0) + 1;
  if (!before && GOALS.every(([g, , n]) => (d.c[g] || 0) >= n)) { d.streak = (d.streak || 0) + 1; d.lastFull = d.day; d.best = Math.max(d.best || 0, d.streak); }
  store.set("ekg-daily", d); renderDaily();
});
window.renderDaily = renderDaily;

/* ---------- prawdziwe cechy zapisów do pełnego opisu ---------- */
// m: miarowość (m/n), pr: n|long|short|na, qrs: w|s, st: 0|up|down (tablica = kilka poprawnych)
const D = {
  nsr: ["m", "n", "w", "0"], sbrady: ["m", "n", "w", "0"], stachy: ["m", "n", "w", "0"], sarr: ["n", "n", "w", "0"],
  af: ["n", "na", "w", "0"], afl: [["m", "n"], "na", "w", "0"], svt: ["m", "na", "w", "0"], avb1: ["m", "long", "w", "0"],
  mob1: ["n", ["long", "na"], "w", "0"], mob2: ["n", "n", ["s", "w"], "0"], avb3: [["m", "n"], "na", "s", "0"], vt: ["m", "na", "s", ["0", "down", "up"]],
  pvc: ["n", "n", ["w", "s"], "0"], bigem: ["n", "n", ["w", "s"], "0"], junc: ["m", ["na", "short"], "w", "0"], paced: ["m", "na", "s", ["0", "down", "up"]],
  stemi_inf: ["m", "n", "w", "up"], stemi_ant: ["m", "n", "w", "up"], stemi_lat: ["m", "n", "w", "up"], lbbb: ["m", "n", "s", ["0", "down", "up"]],
  rbbb: ["m", "n", "s", ["0", "down"]], hyperk: ["m", ["n", "long"], ["w", "s"], "0"], wpw: ["m", "short", ["s", "w"], "0"], nstemi: ["m", "n", "w", "down"],
  brugada: ["m", "n", ["w", "s"], "up"], lqt: ["m", "n", "w", "0"], pe: ["m", "n", "w", ["0", "down"]], perik: ["m", "n", "w", "up"],
  hypoth: ["m", "long", "w", "0"], nsr_inf: ["m", ["n", "short"], "w", "0"], stachy_inf: [["m", "n"], ["n", "short"], "w", "0"], svt_inf: ["m", "na", "w", "0"], brady_neo: ["m", ["n", "short"], "w", "0"], digox: ["m", ["long", "n"], "w", "down"],
};
const OPT = {
  m: [["m", "Miarowy"], ["n", "Niemiarowy"]],
  pr: [["n", "Prawidłowy (120–200 ms)"], ["long", "Wydłużony"], ["short", "Skrócony"], ["na", "Nie do oceny / brak P"]],
  qrs: [["w", "Wąskie (< 120 ms)"], ["s", "Szerokie (≥ 120 ms)"]],
  st: [["0", "Bez istotnych zmian"], ["up", "Uniesienie ST"], ["down", "Obniżenie ST"]],
  axis: [["n", "Prawidłowa (−30° do +90°)"], ["l", "Odchylona w lewo"], ["r", "Odchylona w prawo"], ["x", "Skrajna (nieokreślona)"]],
};
const axisCat = a => a == null ? null : a >= -30 && a <= 90 ? "n" : a < -30 && a >= -90 ? "l" : a > 90 && a <= 180 ? "r" : "x";
const axisOk = (a, v) => { if (a == null) return true; const c = axisCat(a); if (c === v) return true; const near = [-30, 90, -90, 180, -180].some(b => Math.abs(a - b) <= 12); return near && (axisCat(a + 12) === v || axisCat(a - 12) === v); };
const has = (x, v) => Array.isArray(x) ? x.includes(v) : x === v;
const lbl = (k, v) => (OPT[k].find(o => o[0] === v) || [, "?"])[1];
const lblAny = (k, x) => (Array.isArray(x) ? x : [x]).map(v => lbl(k, v)).join(" lub ");

window.startTrain = (root, RH, judge) => {
  const $ = s => root.querySelector(s);
  const BY = Object.fromEntries(RH.map(r => [r.slug, r]));
  let mode = store.get("ekg-train-mode", "measure"), sig = null, slug = null, m = null, task = null, done = false;
  const leadSel = $("[data-t-lead]");
  leadSel.innerHTML = Object.keys(EKG.LEADS).map(l => `<option${l === "II" ? " selected" : ""}>${l}</option>`).join("");
  const scope = new EKG.Scope($("[data-t-scope]"), { style: "paper", channels: [{ type: "ecg", lead: "II" }],
    onCal: ms => { $("[data-t-cal]").innerHTML = ms == null ? "Przeciągnij po zapisie, żeby zmierzyć odstęp." : `<b class="mono">${ms} ms</b> · ${(ms / 40).toFixed(1).replace(".", ",")} małych kratek${ms > 250 ? ` · jako RR: <b class="mono">${Math.round(60000 / ms)}/min</b>` : ""}`; } });
  scope.playing = false;
  leadSel.onchange = () => scope.setLead(leadSel.value);
  const fb = (cls, html) => { const el = $("[data-t-fb]"); el.className = "fb " + cls; el.innerHTML = html; };

  const MEAS = ["rate", "pr", "qrs", "qt", "axis"];
  const okFor = (t, s, mm) => ({ rate: mm.rate && D[s] && has(D[s][0], "m") && !["afl", "avb3", "junc"].includes(s), pr: mm.pr && has(D[s][1], mm.pr > 200 ? "long" : mm.pr < 120 ? "short" : "n") && !["avb3", "mob1", "mob2"].includes(s),
    qrs: !!mm.qrs && !["pvc", "bigem", "mob2"].includes(s), qt: mm.qt && !["vt", "paced", "lbbb", "af", "afl", "svt", "tdp", "hyperk", "avb3"].includes(s), axis: mm.axis != null && !["vt", "paced", "af"].includes(s) }[t]);
  const PROMPT = {
    rate: ["Zmierz częstość komór", "Policz duże kratki między dwoma zespołami QRS i podziel 300 przez tę liczbę (albo 1500 przez małe kratki). Możesz też zmierzyć RR suwakiem.", "/min"],
    pr: ["Zmierz odstęp PR", "Od początku załamka P do początku QRS. Prawidłowo 120–200 ms (3–5 małych kratek).", "ms"],
    qrs: ["Zmierz szerokość QRS", "Od początku do końca zespołu QRS, najlepiej w odprowadzeniu, gdzie jest najszerszy. Wąski: poniżej 120 ms.", "ms"],
    qt: ["Zmierz odstęp QT i policz QTc", "Od początku QRS do końca załamka T (najlepiej II lub V5). QTc wg Bazetta = QT / √RR (RR w sekundach).", "ms (QT)"],
    axis: ["Określ oś serca", "Spójrz na QRS w I i aVF: oba dodatnie – oś prawidłowa; I dodatni, aVF ujemny – zwykle w lewo (sprawdź II); I ujemny, aVF dodatni – w prawo.", ""],
  };
  const newCase = () => {
    done = false; fb("", "");
    for (let i = 0; i < 60; i++) {
      slug = pick(RH.filter(r => D[r.slug] && EKG.has(r.slug)).map(r => r.slug)); sig = EKG.build(slug); m = EKG.measure(sig);
      if (mode === "describe") break;
      const ts = MEAS.filter(t => okFor(t, slug, m)); if (ts.length) { task = pick(ts); break; }
    }
    scope.set(sig); EKG.draw12($("[data-t-12]"), sig);
    $("[data-t-cal]").textContent = "Przeciągnij po zapisie, żeby zmierzyć odstęp.";
    const f = $("[data-t-form]");
    if (mode === "measure") {
      const [t, help, unit] = PROMPT[task];
      $("[data-t-task]").innerHTML = `<span class="label">Zadanie</span><h3>${t}</h3><p class="mut">${help}</p>`;
      f.innerHTML = task === "axis" ? `<div class="t-opts" role="radiogroup">${OPT.axis.map(([v, l]) => `<label class="chk"><input type="radio" name="ax" value="${v}"> ${l}</label>`).join("")}</div><button class="btn" type="submit">Sprawdź</button>`
        : `<div class="row"><input type="number" inputmode="numeric" name="v" required min="1" max="2000" aria-label="${t}" placeholder="wynik"><span class="unit">${unit}</span><button class="btn" type="submit">Sprawdź</button></div>`;
    } else {
      $("[data-t-task]").innerHTML = `<span class="label">Zadanie</span><h3>Opisz cały zapis</h3><p class="mut">Jak na kartce z opisem EKG: rytm, częstość, miarowość, oś, PR, QRS, ST i rozpoznanie.</p>`;
      const sel = (k, name) => `<label>${name}<select name="${k}" required><option value="">wybierz…</option>${OPT[k].map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>`;
      f.innerHTML = `<div class="i-grid">${sel("m", "Miarowość")}<label>Częstość komór /min<input type="number" name="rate" min="0" max="350" required></label>${sel("axis", "Oś serca")}${sel("pr", "Odstęp PR")}${sel("qrs", "Zespoły QRS")}${sel("st", "Odcinek ST")}<label class="wide">Rozpoznanie<input name="dx" required placeholder="np. rytm zatokowy, zawał ściany dolnej…" autocomplete="off" spellcheck="false"></label></div><button class="btn" type="submit">Oceń opis</button>`;
    }
    const first = f.querySelector("input,select"); if (first && matchMedia("(pointer:fine)").matches) first.focus({ preventScroll: true });
  };
  const close = (ok, part) => { done = true; dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "train" } }));
    const st = store.get("ekg-train", { n: 0, ok: 0 }); st.n++; st.ok += ok ? 1 : 0; store.set("ekg-train", st);
    $("[data-t-score]").textContent = `${st.ok}/${st.n}`; $("[data-t-name]").innerHTML = `Na zapisie: <b>${esc(BY[slug].name)}</b>${part ? " · " + part : ""}`; };
  $("[data-t-form]").onsubmit = e => {
    e.preventDefault(); if (done) return;
    const f = new FormData(e.target);
    if (mode === "measure") {
      if (task === "axis") { const v = f.get("ax"); if (!v) return fb("near", "Wybierz jedną odpowiedź."); const ok = axisOk(m.axis, v);
        fb(ok ? "ok" : "bad", `${ok ? "Dobrze!" : "Nie tym razem."} Oś ok. <b>${m.axis}°</b> – ${lbl("axis", axisCat(m.axis)).toLowerCase()}.`); return close(ok); }
      const v = +f.get("v"); const truth = m[task];
      const tol = { rate: Math.max(6, truth * .1), pr: 40, qrs: 30, qt: 50 }[task], ok = Math.abs(v - truth) <= tol;
      let extra = "";
      if (task === "rate") extra = ` Metoda 300: RR ok. ${(60 / truth / .2).toFixed(1).replace(".", ",")} dużej kratki → 300 / ${(60 / truth / .2).toFixed(1).replace(".", ",")} ≈ ${truth}.`;
      if (task === "qt") { const qtc = Math.round(truth / Math.sqrt(m.rr)), my = Math.round(v / Math.sqrt(m.rr)); extra = ` RR = ${Math.round(m.rr * 1000)} ms, więc QTc (Bazett) = ${truth} / √${m.rr.toFixed(2).replace(".", ",")} ≈ <b>${qtc} ms</b>${qtc > 470 ? " – wydłużony" : qtc < 350 ? " – skrócony" : " – prawidłowy"}. Z Twojego QT wychodzi ${my} ms.`; }
      if (task === "pr") extra = truth > 200 ? " To wydłużony PR (blok AV I stopnia lub hipotermia, digoksyna)." : truth < 120 ? " Skrócony PR – pomyśl o preekscytacji." : " W normie.";
      if (task === "qrs") extra = truth >= 120 ? " QRS szeroki." : " QRS wąski.";
      fb(ok ? "ok" : "bad", `${ok ? "Dobrze!" : "Za daleko."} Wartość z zapisu: <b>${truth}</b> ${PROMPT[task][2].split(" ")[0]} (tolerancja ±${Math.round(tol)}).${extra}`);
      return close(ok);
    }
    const t = D[slug], rows = [], dx = judge(f.get("dx") || "", slug);
    const rateOk = m.rate == null ? true : Math.abs(+f.get("rate") - m.rate) <= Math.max(8, m.rate * .12);
    rows.push(["Miarowość", has(t[0], f.get("m")), lblAny("m", t[0])]);
    rows.push(["Częstość", rateOk, m.rate ? `ok. ${m.rate}/min` : "nie do policzenia"]);
    rows.push(["Oś", axisOk(m.axis, f.get("axis")), m.axis == null ? "nie do oceny" : `${m.axis}° – ${lbl("axis", axisCat(m.axis)).toLowerCase()}`]);
    rows.push(["PR", has(t[1], f.get("pr")), lblAny("pr", t[1]) + (m.pr ? ` (${m.pr} ms)` : "")]);
    rows.push(["QRS", has(t[2], f.get("qrs")), lblAny("qrs", t[2]) + (m.qrs ? ` (ok. ${m.qrs} ms)` : "")]);
    rows.push(["ST", has(t[3], f.get("st")), lblAny("st", t[3])]);
    rows.push(["Rozpoznanie", dx.kind === "ok", BY[slug].name + (dx.kind === "near" ? " (blisko – " + dx.msg + ")" : "")]);
    const pts = rows.filter(r => r[1]).length, pct = Math.round(100 * pts / rows.length);
    fb(pct >= 70 ? "ok" : "near", `<div class="sum-head"><b>Opis: ${pts}/${rows.length} pól poprawnie</b><div class="score-ring ${pct >= 70 ? "ok" : pct >= 50 ? "warn" : "bad"}" style="--p:${pct}"><b>${pct}%</b><small>${pct >= 85 ? "bardzo dobrze" : pct >= 70 ? "dobrze" : "do poprawy"}</small></div></div>
      <table class="crit"><tbody>${rows.map(([k, ok, v]) => `<tr><th scope="row">${k}</th><td><span class="dot ${ok ? "ok" : "bad"}"></span>${esc(v)}</td></tr>`).join("")}</tbody></table><p class="tip">${esc(BY[slug].tip)}</p>`);
    close(pct >= 70, `${pts}/${rows.length}`);
  };
  root.querySelectorAll("[data-t-mode] button").forEach(b => { b.setAttribute("aria-pressed", b.dataset.m === mode); b.onclick = () => { mode = b.dataset.m; store.set("ekg-train-mode", mode); root.querySelectorAll("[data-t-mode] button").forEach(x => x.setAttribute("aria-pressed", x === b)); newCase(); $("[data-t-name]").textContent = ""; }; });
  $("[data-t-next]").onclick = () => { newCase(); $("[data-t-name]").textContent = ""; };
  const st = store.get("ekg-train", { n: 0, ok: 0 }); $("[data-t-score]").textContent = `${st.ok}/${st.n}`;
  newCase(); renderDaily();
  if (window.startCases) startCases(root.querySelector("[data-case]"), RH);
  if (window.startPath) startPath(root.querySelector("[data-path]"));
  if (window.startChallenge) startChallenge(root.querySelector("[data-chal]"), RH, judge, window.CHAL_CFG);
  if (window.startCapno) startCapno(root.querySelector("[data-capno]"));
  if (window.startTriage) startTriage(root.querySelector("[data-triage]"));
};
})();
