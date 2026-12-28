/* Quiz na monitorze-defibrylatorze. Silnik (engine) losuje pasek i sprawdza odpowiedź:
   lokalnie (wersja jednoplikowa) albo przez API Django. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ALGO_NAME = { nzk: "Zatrzymanie krążenia", brady: "Bradykardia", tachy: "Tachykardia", nls: "Noworodek (NLS)" };
window.mgmtHTML = (slug, state, algoUrl) => {
  const m = CLIN.management(slug, state);
  return `<div class="mgmt"><div class="res-top"><h3>${esc(m.title)}</h3><span class="chip st-${state}">${CLIN.STATE_NAME[state]}</span></div><ol>${m.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>${m.algo ? `<a class="algo-link" href="${algoUrl(m.algo)}">Algorytm: ${ALGO_NAME[m.algo]} →</a>` : ""}</div>`;
};

window.startQuiz = (root, engine, opts) => {
  const $ = id => root.querySelector("#" + id);
  let slug = null, sig = null, state = "stable", done = false, busy = false, level = opts.level || "basic";
  // induced = true, gdy błędne wyładowanie wywołało zatrzymanie krążenia (na monitorze VF zamiast rytmu z quizu)
  let induced = false;
  const patient = (st, text) => { $("patient").innerHTML = `<span class="chip st-${st}">${CLIN.STATE_NAME[st]}</span> ${esc(text)}`; };
  const restore = msg => {
    induced = false; device.setCase(sig, { perfused: CLIN.perfused(state), ctx: state === "arrest" ? "BRAK TĘTNA" : "", keepTime: true });
    patient(state, ctxText); if (msg) decide("ok", msg);
  };
  const device = new Device(root.querySelector("[data-devwrap]"), { pacer: false, onAction: (t, d) => {
    if (!slug) return;
    const curSlug = induced ? "vf" : slug, curState = induced ? "arrest" : state;
    if (t === "shock") {
      const j = CLIN.judgeShock(curSlug, curState, d);
      if (curState !== "arrest" && j.verdict === "bad") {
        induced = true;
        device.setCase(EKG.build("vf"), { perfused: false, ctx: "BRAK TĘTNA", keepTime: true });
        patient("arrest", "Po wyładowaniu: nieprzytomny, nie oddycha, brak tętna.");
        decide("bad", `${j.msg} ${CLIN.ARREST_MSG}`, true);
        return;
      }
      if (induced && j.verdict === "ok") {
        if (Math.random() < .6) { restore(`${j.msg} Wyładowanie skuteczne: wraca rytm z tętnem. Na monitorze znów rytm z quizu.`); return; }
        decide("ok", `${j.msg} Migotanie się utrzymuje: 2 min RKO i kolejne wyładowanie.`, true); return;
      }
      decide(j.verdict, j.msg, induced);
    }
    if (t === "syncfail") decide("warn", curState === "arrest" ? "W tym rytmie defibrylator nie znajdzie QRS. W zatrzymaniu krążenia wyłącz SYNC." : "Defibrylator nie wykrył QRS. Sprawdź odprowadzenie i rozmiar zapisu.", induced);
  } });
  const decide = (v, msg, withRestore) => {
    const el = $("decision"); el.hidden = false; el.className = "decision " + v;
    el.innerHTML = `<b>${{ ok: "Dobra decyzja", warn: "Uwaga", bad: "Błąd" }[v]}</b> <span>${esc(msg)}</span>${withRestore ? '<button type="button" class="btn alt restore">Przywróć zapis sprzed wyładowania</button>' : ""}`;
    const r = el.querySelector(".restore"); if (r) r.onclick = () => restore("Zapis przywrócony. Rozpoznaj rytm sprzed wyładowania.");
  };
  let ctxText = "";
  const fb = (cls, text) => { $("fb").className = "fb " + cls; $("fb").textContent = text; };
  const lock = on => ["answer", "check", "hintBtn", "reveal"].forEach(id => $(id).disabled = on);
  const rateText = () => { const r = EKG.rateOf(sig); return r ? `ok. ${r}/min` : "nie do policzenia"; };
  const names = list => { const ul = $("names"); ul.textContent = ""; list.forEach(n => { const li = document.createElement("li"); li.textContent = n; ul.append(li); }); };

  const next = async lvl => {
    if (busy) return; busy = true;
    try {
      const j = await engine.next(lvl);
      if (j.names) names(j.names);
      slug = j.slug; state = CLIN.stateFor(slug); sig = EKG.build(slug); done = false;
      const ctx = CLIN.context(slug, state); ctxText = ctx.text; induced = false;
      device.setCase(sig, { perfused: CLIN.perfused(state), ctx: state === "arrest" ? "BRAK TĘTNA" : "" });
      patient(state, ctx.text);
      $("qNo").textContent = j.nr; $("answer").value = ""; lock(false); $("decision").hidden = true;
      $("hintBtn").textContent = "Podpowiedź"; $("hints").innerHTML = ""; fb("", "");
      $("res").hidden = true; $("resEmpty").hidden = false;
    } catch (e) { fb("bad", e.message); }
    busy = false;
  };
  const finish = j => {
    done = true; lock(true); dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "quiz" } }));
    $("res").innerHTML = j.html + mgmtHTML(slug, state, opts.algoUrl); $("res").hidden = false; $("resEmpty").hidden = true;
    const r = $("res").querySelector("[data-rate]"); if (r) r.textContent = rateText();
    if (j.weak !== undefined) $("weakBox").innerHTML = j.weak;
    if (j.score) { $("sOk").textContent = `${j.score.ok}/${j.score.total}`; $("sStreak").textContent = j.score.streak; }
  };
  /* ---------- egzamin: 20 pasków, bez podpowiedzi, jedna odpowiedź na pasek ---------- */
  let exam = null;
  const EXAM_N = 20;
  const examShow = () => {
    slug = exam.list[exam.i]; state = CLIN.stateFor(slug); sig = EKG.build(slug); induced = false; ctxText = CLIN.context(slug, state).text;
    device.setCase(sig, { perfused: CLIN.perfused(state), ctx: state === "arrest" ? "BRAK TĘTNA" : "", slug }); patient(state, ctxText);
    $("qNo").textContent = `${exam.i + 1}/${EXAM_N}`; $("answer").value = ""; $("answer").disabled = false; $("check").disabled = false; fb("", ""); $("decision").hidden = true; $("answer").focus({ preventScroll: true });
    $("examBar").querySelector("[data-ex-prog]").style.width = `${100 * exam.i / EXAM_N}%`;
  };
  const examStart = async () => {
    const pool = await engine.pool(level), list = [];
    while (list.length < EXAM_N) { const c = pool[Math.floor(Math.random() * pool.length)]; if (c !== list[list.length - 1] || pool.length === 1) list.push(c); }
    exam = { list, i: 0, answers: [], t0: Date.now() }; root.classList.add("exam-on"); $("examBtn").textContent = "Zakończ egzamin"; $("examBar").hidden = false; $("res").hidden = true; $("resEmpty").hidden = false; $("hints").innerHTML = "";
    examShow();
  };
  const examFinish = async () => {
    const sec = Math.round((Date.now() - exam.t0) / 1000), answers = exam.answers; exam = null; root.classList.remove("exam-on"); $("examBar").hidden = true; $("examBtn").textContent = "Egzamin: 20 pasków";
    await next();
    try {
      const r = await engine.grade(answers, sec, level);
      $("res").hidden = false; $("resEmpty").hidden = true;
      $("res").innerHTML = `<div class="sum-head"><div><span class="label">Egzamin</span><h3>${r.score}/${r.total} poprawnych</h3><p class="mut">Czas: ${Math.floor(sec / 60)} min ${sec % 60} s</p></div><div class="score-ring ${r.score / r.total >= .7 ? "ok" : r.score / r.total >= .5 ? "warn" : "bad"}" style="--p:${Math.round(100 * r.score / r.total)}"><b>${Math.round(100 * r.score / r.total)}%</b><small>${r.score / r.total >= .9 ? "bardzo dobrze" : r.score / r.total >= .7 ? "zaliczone" : "do powtórki"}</small></div></div>
        <table class="crit exam-t"><tbody>${r.results.map((x, i) => `<tr><th scope="row">${i + 1}. ${esc(x.name)}</th><td><span class="dot ${x.ok ? "ok" : "bad"}"></span>${esc(x.answer || "(brak)")}</td></tr>`).join("")}</tbody></table>`;
      fb(r.score / r.total >= .7 ? "ok" : "near", `Egzamin zakończony: ${r.score}/${r.total}.`);
    } catch (err) { fb("bad", err.message); }
  };
  $("examBtn").onclick = () => { if (exam) examFinish(); else examStart(); };

  $("ask").addEventListener("submit", async e => {
    e.preventDefault();
    if (exam) { exam.answers.push({ slug, answer: $("answer").value }); exam.i++; if (exam.i >= EXAM_N) examFinish(); else examShow(); return; }
    if (done) { await next(); $("answer").focus(); return; }
    try {
      const j = await engine.check($("answer").value);
      fb({ ok: "ok", near: "near", empty: "near" }[j.kind] || "bad", j.message);
      if (j.kind === "ok") finish(j); else $("answer").select();
    } catch (err) { fb("bad", err.message); }
  });
  $("hintBtn").onclick = async () => {
    try {
      const j = await engine.hint();
      const li = document.createElement("li"); li.innerHTML = "<b></b><span></span>";
      li.querySelector("b").textContent = j.label;
      li.querySelector("span").textContent = j.value ?? (EKG.rateOf(sig) ? `Komory ok. ${EKG.rateOf(sig)}/min` : "Nie da się policzyć zespołów QRS");
      $("hints").append(li);
      $("hintBtn").textContent = j.n < j.of ? `Podpowiedź (${j.n}/${j.of})` : "Brak kolejnych podpowiedzi";
      if (j.n >= j.of) $("hintBtn").disabled = true;
    } catch (err) { fb("bad", err.message); }
  };
  $("reveal").onclick = async () => { try { const j = await engine.reveal(); fb("near", j.message); finish(j); } catch (err) { fb("bad", err.message); } };
  $("next").onclick = () => next().then(() => $("answer").focus({ preventScroll: true }));
  root.querySelectorAll("[data-lvl]").forEach(b => b.onclick = () => {
    level = b.dataset.lvl; root.querySelectorAll("[data-lvl]").forEach(x => x.setAttribute("aria-pressed", x === b)); next(level);
  });
  root.querySelectorAll("[data-lvl]").forEach(x => x.setAttribute("aria-pressed", x.dataset.lvl === level));
  next(opts.initialLevel);
};
})();
