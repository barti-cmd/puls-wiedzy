/* Ścieżka nauki „Ratownik – 4 tygodnie”: moduły odblokowywane po kolei, postęp z zdarzeń ekg:done. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const KEY = "ekg-path";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } };
const save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
const SCN = (ids, min) => d => d.kind === "scn" && (!ids || ids.includes(d.id)) && (d.score || 0) >= (min || 70);
const W = [
  { t: "Tydzień 1 – podstawy EKG", goal: "Rozpoznajesz podstawowe rytmy i mierzysz odstępy.", tasks: [
    { k: "q1", l: "Odpowiedz na 20 pytań w quizie", n: 20, m: d => d.kind === "quiz", go: "quiz" },
    { k: "t1", l: "Wykonaj 6 zadań z pomiarów lub opisu zapisu", n: 6, m: d => d.kind === "train" && !d.sub, go: "trening" },
    { k: "f1", l: "Przejrzyj 20 fiszek", n: 20, m: d => d.kind === "flash", go: "fiszki" } ] },
  { t: "Tydzień 2 – zaburzenia rytmu i ALS", goal: "Prowadzisz resuscytację i leczysz tachy- oraz bradyarytmie.", tasks: [
    { k: "s2a", l: "Zalicz NZK (min. 70 pkt): „Nagłe zatrzymanie krążenia” lub „NZK – 4H/4T”", n: 1, m: SCN(["asys-vf", "nzk-4h4t"]), go: "symulator" },
    { k: "s2b", l: "Zalicz scenariusz tachykardii (SVT, AF, VT z tętnem, długie QT)", n: 2, m: SCN(["svt", "af-cv", "vt-cv", "tdp"]), go: "symulator" },
    { k: "s2c", l: "Zalicz „Zasłabnięcie w domu” (blok III°)", n: 1, m: SCN(["avb3"]), go: "symulator" },
    { k: "q2", l: "Odpowiedz na 20 kolejnych pytań w quizie", n: 20, m: d => d.kind === "quiz", go: "quiz" } ] },
  { t: "Tydzień 3 – stany nagłe i uraz", goal: "Działasz w zawale, wstrząsie, urazie i u dzieci; przekazujesz pacjenta.", tasks: [
    { k: "s3a", l: "Zalicz „Ból w klatce piersiowej” (STEMI)", n: 1, m: SCN(["stemi-vf"]), go: "symulator" },
    { k: "s3b", l: "Zalicz 2 scenariusze urazowe", n: 2, m: SCN(["bleed", "tbi", "burn", "polytrauma"]), go: "symulator" },
    { k: "s3c", l: "Zalicz scenariusz pediatryczny lub noworodkowy", n: 1, m: SCN(["peds-arrest", "peds-svt", "nls", "birth"]), go: "symulator" },
    { k: "c3", l: "Rozpoznaj 6 krzywych kapnografii", n: 6, m: d => d.kind === "train" && d.sub === "capno", go: "trening" },
    { k: "b3", l: "Przekaż pacjenta SBAR (min. 3/4)", n: 2, m: d => d.kind === "sbar" && d.score >= 3, go: "symulator" } ] },
  { t: "Tydzień 4 – egzamin", goal: "Sprawdzasz się na czas, bez podpowiedzi.", tasks: [
    { k: "o4", l: "Zalicz 2 egzaminy praktyczne OSCE (min. 70 pkt)", n: 2, m: d => d.kind === "scn" && d.osce && d.score >= 70, go: "symulator" },
    { k: "r4", l: "Segregacja w zdarzeniu masowym (min. 80%)", n: 2, m: d => d.kind === "triage" && d.score >= 80, go: "trening" },
    { k: "q4", l: "Odpowiedz na 30 pytań w quizie", n: 30, m: d => d.kind === "quiz", go: "quiz" } ] },
];
const weekDone = (st, w) => w.tasks.every(t => (st[t.k] || 0) >= t.n);
const unlocked = st => { let i = 0; while (i < W.length - 1 && weekDone(st, W[i])) i++; return i; };

addEventListener("ekg:done", e => {
  const d = e.detail || {}, st = load(); if (!st.on) return;
  const u = unlocked(st); let ch = false;
  W[u].tasks.forEach(t => { if ((st[t.k] || 0) < t.n && t.m(d)) { st[t.k] = (st[t.k] || 0) + 1; ch = true; } });
  if (ch) { save(st); dispatchEvent(new CustomEvent("ekg:path")); }
});

window.startPath = root => {
  if (!root) return;
  const render = () => {
    const st = load(), u = unlocked(st), all = W.flatMap(w => w.tasks), pct = Math.round(100 * all.reduce((a, t) => a + Math.min(1, (st[t.k] || 0) / t.n), 0) / all.length);
    if (!st.on) {
      root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="algo">Ścieżka nauki: Ratownik – 4 tygodnie</h3></div>
        <p class="mut">Cztery moduły: podstawy EKG, ALS, stany nagłe i uraz, egzamin. Kolejny tydzień otwiera się po wykonaniu zadań z poprzedniego. Postęp liczy się sam, gdy ćwiczysz w quizie, symulatorze i treningu.</p>
        <div class="actions"><button type="button" class="btn" data-p-on>Rozpocznij ścieżkę</button></div>`;
      root.querySelector("[data-p-on]").onclick = () => { save({ on: Date.now() }); render(); };
      return;
    }
    const fin = W.every(w => weekDone(st, w));
    root.innerHTML = `<div class="sum-head"><div><h3 class="ct" data-ic="algo">Ścieżka nauki: Ratownik – 4 tygodnie <small>${fin ? "ukończona" : `jesteś w tygodniu ${u + 1}`}</small></h3></div><span class="label">Postęp <span class="mono">${pct}%</span></span></div>
      <div class="pth-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
      <ol class="pth">${W.map((w, i) => { const done = weekDone(st, w), lock = i > u && !done; return `<li class="pth-w${done ? " done" : ""}${lock ? " lock" : ""}${i === u && !fin ? " cur" : ""}">
        <details${i === u && !fin ? " open" : ""}><summary><b>${esc(w.t)}</b><span class="label">${done ? "zaliczony" : lock ? "zablokowany" : "w toku"}</span></summary>
        <p class="mut">${esc(w.goal)}</p>
        <ul>${w.tasks.map(t => { const n = Math.min(t.n, st[t.k] || 0); return `<li class="${n >= t.n ? "ok" : ""}"><span class="dot ${n >= t.n ? "ok" : ""}"></span><span>${esc(t.l)}</span><span class="mono">${n}/${t.n}</span>${!lock && n < t.n ? `<a class="btn alt sm" href="#${t.go}">Przejdź</a>` : ""}</li>`; }).join("")}</ul></details></li>`; }).join("")}</ol>
      ${fin ? `<p class="fb ok"><b>Gratulacje – ścieżka ukończona.</b> Utrzymuj formę: przypadek tygodnia i egzaminy OSCE.</p>` : ""}
      <div class="actions"><button type="button" class="btn alt" data-p-reset>Zacznij od nowa</button></div>`;
    root.querySelector("[data-p-reset]").onclick = () => { if (confirm("Wyzerować postęp ścieżki?")) { save({}); render(); } };
  };
  addEventListener("ekg:path", render);
  render();
};
})();
