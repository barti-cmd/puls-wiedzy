/* Wersja Django: widoki Quiz / Symulator / EKG / Atlas / Algorytmy / Leki / Fiszki na #hash.
   Quiz pyta serwer (wyniki zapisują się w bazie); bez sieci przełącza się na silnik lokalny. */
(() => {
const CFG = JSON.parse(document.getElementById("app-cfg").textContent);
window.CHAL_CFG = CFG.challenge;
const RH = CFG.rhythms, judge = window.LOCAL ? window.LOCAL.judge : () => ({ kind: "unknown" });
const BY = Object.fromEntries(RH.map(r => [r.slug, r]));
const GROUPS = CFG.groups;
const HINTS = [["Częstość", null], ["Miarowość", "regularity"], ["Załamki P", "p_waves"], ["Odstęp PR", "pr"], ["Zespoły QRS", "qrs"]];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const criteria = r => `<table class="crit"><tbody>${[["Częstość", r.rate], ["Miarowość", r.regularity], ["Załamki P", r.p_waves], ["Odstęp PR", r.pr], ["Zespoły QRS", r.qrs]].map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table><p class="tip">${esc(r.tip)}</p>`;
const algoUrl = a => "#al-" + a;
const csrf = (document.querySelector("meta[name=csrf-token]") || {}).content || "";
const call = async (url, body) => {
  const r = await fetch(url, body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(j.error || "Błąd serwera.");
  return j;
};

/* silnik lokalny (offline) */
let cur = null, lvlLocal = CFG.level, nrLocal = 0;
const local = {
  async next(lvl) {
    if (lvl) lvlLocal = lvl;
    const pool = RH.filter(r => lvlLocal === "all" || r.basic), p = pool.filter(r => !cur || r.slug !== cur.slug);
    const r = p[Math.floor(Math.random() * p.length)]; cur = { slug: r.slug, tries: 0, hints: 0, done: false }; nrLocal++;
    return { slug: r.slug, nr: nrLocal, names: pool.map(x => x.name) };
  },
  done(solved) { cur.done = true; const r = BY[cur.slug]; return { html: `<div class="res-top"><h2>${esc(r.name)}</h2><span class="label">${esc(r.name_en)}</span></div>${criteria(r)}<p class="label" style="text-transform:none;letter-spacing:0">Częstość komór na tym pasku: <span class="mono" data-rate></span> · tryb offline – wynik nie zapisany</p>`, weak: document.getElementById("weakBox").innerHTML, score: null }; },
  async check(answer) {
    if (cur.done) throw new Error("Ten pasek jest już rozwiązany.");
    const v = judge(answer, cur.slug);
    if (v.kind === "empty") return { kind: "empty", message: "Wpisz nazwę rytmu, np. „rytm zatokowy”." };
    cur.tries++;
    if (v.kind === "ok") return { kind: "ok", message: `Dobrze! To ${lower(BY[cur.slug].name)}.`, ...local.done(true) };
    if (v.kind === "near") return { kind: "near", message: v.msg };
    if (v.kind === "bad" && BY[v.other]) return { kind: "bad", message: `To nie ${lower(BY[v.other].name)}. Spróbuj jeszcze raz albo weź podpowiedź.` };
    return { kind: "unknown", message: "Nie rozpoznaję tej nazwy. Spróbuj inaczej." };
  },
  async hint() { if (cur.hints >= HINTS.length) throw new Error("Brak kolejnych podpowiedzi."); const [label, f] = HINTS[cur.hints]; cur.hints++; return { n: cur.hints, of: HINTS.length, label, value: f ? BY[cur.slug][f] : null }; },
  async reveal() { return { kind: "reveal", message: `Odpowiedź: ${BY[cur.slug].name}.`, ...local.done(false) }; },
};
/* silnik serwerowy z przełączeniem na lokalny, gdy nie ma sieci */
let mode = "server";
const offlineMsg = () => { const fb = document.getElementById("fb"); if (fb) { fb.className = "fb near"; fb.textContent = "Brak połączenia – quiz działa offline, wyniki nie są zapisywane."; } };
const U = CFG.urls;
const engine = {
  async next(lvl) {
    try { const j = await call(U.strip + (lvl ? "?poziom=" + lvl : "")); mode = "server"; return j; }
    catch (e) { if (!(e instanceof TypeError)) throw e; mode = "local"; setTimeout(offlineMsg, 50); return local.next(lvl); }
  },
  check: a => mode === "local" ? local.check(a) : call(U.check, { answer: a }).catch(e => { throw e instanceof TypeError ? new Error("Brak połączenia. Kliknij „Następny pasek”.") : e; }),
  hint: () => mode === "local" ? local.hint() : call(U.hint, {}),
  reveal: () => mode === "local" ? local.reveal() : call(U.reveal, {}),
  async pool(lvl) { return CFG.pools[lvl] || CFG.pools.basic; },
  async grade(answers, sec, lvl) {
    try { return await call(U.exam, { answers, seconds: sec, level: lvl }); }
    catch (e) { if (!(e instanceof TypeError)) throw e; const results = answers.map(a => ({ slug: a.slug, name: BY[a.slug].name, answer: a.answer, ok: judge(a.answer, a.slug).kind === "ok" })); return { results, score: results.filter(x => x.ok).length, total: results.length }; }
  },
};

/* ---------- widoki ---------- */
const $ = id => document.getElementById(id);
startQuiz($("v-quiz"), engine, { level: CFG.level, algoUrl });
let simStarted = false;
const startSimOnce = () => { if (simStarted) return; simStarted = true; startSim($("v-sim"), { rhythms: RH, groups: GROUPS, algoUrl }); };

$("aList").innerHTML = GROUPS.map((g, gi) => { const rs = RH.filter(r => r.group === gi); return rs.length ? `<div><h3>${g}</h3><ul>${rs.map(r => `<li><a href="#atlas" data-atlas="${r.slug}">${esc(r.name)}</a></li>`).join("")}</ul></div>` : ""; }).join("");
let aSlug = CFG.atlas || "nsr";
const showAtlas = slug => {
  aSlug = slug; const r = BY[slug];
  $("aPatho").dataset.patho = slug; $("aPatho").parentNode.hidden = !(window.PATHO_SLUGS || []).includes(slug); $("aName").textContent = r.name; $("aEn").textContent = r.name_en; $("aCrit").innerHTML = criteria(r);
  document.querySelectorAll("#aList a").forEach(a => a.dataset.atlas === slug ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const old = $("aScope"), fresh = old.cloneNode(false); old.replaceWith(fresh);
  startAtlas($("v-atlas"), slug, { algoUrl });
};
/* z Atlasu do symulatora patologii w zakładce EKG */
document.addEventListener("click", e => { const a = e.target.closest("[data-patho]"); if (a) { window.__patho = a.dataset.patho; if (window.PATHO) PATHO.open(a.dataset.patho); } });
/* z dowolnego miejsca do symulatora stanów w zakładce Fizjologia */
document.addEventListener("click", e => { const a = e.target.closest("[data-physio]"); if (a) { window.__physio = a.dataset.physio; if (window.PHYSIO_SIM) PHYSIO_SIM.open(a.dataset.physio); } });
document.addEventListener("click", e => { const a = e.target.closest("[data-atlas]"); if (a) { aSlug = a.dataset.atlas; if (location.hash === "#atlas") { e.preventDefault(); showAtlas(aSlug); scrollTo({ top: 0 }); } } });

const VIEWS = { quiz: "v-quiz", symulator: "v-sim", ekg: "v-ekg", fizjologia: "v-fiz", atlas: "v-atlas", algorytmy: "v-algo", leki: "v-leki", fiszki: "v-flash", trening: "v-train" };
let flashStarted = false, lekiStarted = false, trainStarted = false, ekgStarted = false, fizStarted = false, atlasShown = null;
const route = () => {
  /* bez sieci pod każdym adresem jest kopia strony głównej, więc widok wynika wtedy z adresu, np. /ekg/ */
  const seg = location.pathname.split("/")[1], h = location.hash.slice(1) || (VIEWS[seg] ? seg : CFG.start) || "quiz"; const v = h.startsWith("al-") ? "algorytmy" : h.startsWith("ekg-") ? "ekg" : h.startsWith("fz-") ? "fizjologia" : (VIEWS[h] ? h : "quiz");
  Object.entries(VIEWS).forEach(([k, id]) => $(id).hidden = k !== v);
  document.querySelectorAll(".tabs a").forEach(a => a.dataset.v === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (v === "symulator") startSimOnce();
  if (v === "leki" && !lekiStarted) { lekiStarted = true; startLeki($("v-leki")); startCalc($("v-leki").querySelector("[data-calc]")); if (window.startInfCalc) startInfCalc($("v-leki").querySelector("[data-inf]")); }
  if (v === "fiszki" && !flashStarted) { flashStarted = true; startFlash($("v-flash"), RH); }
  if (v === "trening" && !trainStarted) { trainStarted = true; startTrain($("v-train"), RH, judge); }
  if (v === "ekg" && !ekgStarted) { ekgStarted = true; startBasics($("v-ekg"), RH, GROUPS); }
  if (v === "fizjologia" && !fizStarted) { fizStarted = true; startPhysio($("v-fiz")); }
  if (v === "atlas" && atlasShown !== aSlug) { atlasShown = aSlug; showAtlas(aSlug); }
  if (v === "atlas" && !window.__cmp) { window.__cmp = true; startCompare(document.querySelector("#v-atlas [data-cmp]"), RH); }
  if (h.startsWith("al-") || h.startsWith("ekg-") || h.startsWith("fz-")) { const el = $(h); if (el) el.scrollIntoView(); } else scrollTo({ top: 0 });
};
addEventListener("hashchange", route); route();

/* badanie naukowe: aktywność uczestnika (tylko między testem wstępnym a końcowym) */
if (CFG.study_log) addEventListener("ekg:done", e => {
  const d = e.detail || {}, kind = d.kind === "train" && d.sub === "capno" ? "capno" : d.kind === "scn" && d.osce ? "osce" : d.kind;
  fetch(CFG.study_log, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
    body: JSON.stringify({ kind, score: typeof d.score === "number" ? Math.round(d.score) : null }) }).catch(() => {});
});
})();
