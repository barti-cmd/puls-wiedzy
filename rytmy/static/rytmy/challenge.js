/* Wyzwanie tygodnia: te same 10 pasków dla wszystkich w danym tygodniu. W Django ranking z serwera, w wersji jednoplikowej – najlepszy wynik lokalnie. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const isoWeek = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); const y = d.getFullYear(), w1 = new Date(y, 0, 4);
  return `${y}-W${String(1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7)).padStart(2, "0")}`; };
const seeded = str => { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

window.startChallenge = (root, RH, judge, cfg) => {
  if (!root || !window.EKG) return;
  const server = cfg && cfg.submit, week = server ? cfg.week : isoWeek();
  let slugs = server ? cfg.slugs : (() => { const r = seeded("pulswiedzy-" + week), pool = RH.filter(x => x.basic && EKG.has(x.slug)).map(x => x.slug).sort(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, 10); })();
  slugs = slugs.filter(s => EKG.has(s));
  const NAME = Object.fromEntries(RH.map(r => [r.slug, r.name]));
  const names = RH.filter(r => r.basic).map(r => r.name);
  let i = 0, ans = [], t0 = 0, scope = null, board = server ? cfg.board || [] : [];
  const best = () => store.get("ekg-chal", {})[week];
  const boardHTML = () => board.length ? `<ol class="ch-board">${board.map((b, k) => `<li><span class="mono">${k + 1}.</span><b>${esc(b.nick)}</b><span class="mono">${b.score}/${b.total} · ${mmss(b.seconds)}</span></li>`).join("")}</ol>` : `<p class="mut">Ranking jest pusty – bądź pierwszy.</p>`;
  const intro = () => {
    const b = best();
    root.innerHTML = `<div class="sum-head"><div><h3 class="ct" data-ic="quiz">Wyzwanie tygodnia <small>${week} · te same ${slugs.length} pasków dla wszystkich</small></h3></div>${b ? `<span class="label">Twój najlepszy: <span class="mono">${b.score}/${b.total} · ${mmss(b.sec)}</span></span>` : ""}</div>
      <p class="mut">Rozpoznaj rytmy bez podpowiedzi. Liczy się liczba trafień, przy remisie czas. Nowy zestaw w każdy poniedziałek.</p>
      ${server ? `<div class="ch-cols"><div><span class="label">Ranking tygodnia</span>${boardHTML()}</div></div>` : ""}
      <div class="actions"><button type="button" class="btn" data-ch-go>${b ? "Spróbuj jeszcze raz" : "Start"}</button></div>`;
    root.querySelector("[data-ch-go]").onclick = () => { i = 0; ans = []; t0 = Date.now(); strip(); };
  };
  const strip = () => {
    root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="quiz">Wyzwanie tygodnia <small>pasek ${i + 1}/${slugs.length}</small></h3><span class="label">Czas: <span class="mono" data-ch-clock>0:00</span></span></div>
      <div class="monitor"><div class="cv" data-ch-scope></div></div>
      <form class="ask" data-ch-form autocomplete="off"><label class="label" for="chAns">Jaki to rytm?</label><div class="ask-row"><input id="chAns" class="inp" list="chNames" required><datalist id="chNames">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist><button class="btn" type="submit">${i + 1 < slugs.length ? "Dalej →" : "Zakończ"}</button></div></form>`;
    scope = new EKG.Scope(root.querySelector("[data-ch-scope]"), { style: "paper", channels: [{ type: "ecg", lead: "II" }] }); scope.set(EKG.build(slugs[i]));
    const clk = setInterval(() => { const c = root.querySelector("[data-ch-clock]"); if (!c) return clearInterval(clk); c.textContent = mmss(Math.round((Date.now() - t0) / 1000)); }, 1000);
    root.querySelector("[data-ch-form]").onsubmit = e => { e.preventDefault(); clearInterval(clk); ans.push(root.querySelector("#chAns").value.trim()); i++; i < slugs.length ? strip() : finish(); };
    root.querySelector("#chAns").focus({ preventScroll: true });
  };
  const show = (res, sec, extra) => {
    const score = res.filter(r => r.ok).length, all = store.get("ekg-chal", {}), b = all[week];
    if (!b || score > b.score || (score === b.score && sec < b.sec)) { all[week] = { score, total: res.length, sec }; store.set("ekg-chal", all); }
    root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="quiz">Wyzwanie tygodnia <small>${week}</small></h3></div>
      <p class="fb ${score >= 8 ? "ok" : "near"}"><b>${score}/${res.length} w ${mmss(sec)}.</b>${extra || ""}</p>
      <table class="crit"><tbody>${res.map((r, k) => `<tr><th scope="row">${k + 1}. ${esc(r.name)}</th><td><span class="dot ${r.ok ? "ok" : "bad"}"></span>${r.ok ? "dobrze" : `Twoja odpowiedź: ${esc(r.answer || "–")}`}</td></tr>`).join("")}</tbody></table>
      ${server ? `<div><span class="label">Ranking tygodnia</span>${boardHTML()}</div>` : ""}
      <div class="actions"><button type="button" class="btn alt" data-ch-back>Wróć</button></div>`;
    root.querySelector("[data-ch-back]").onclick = intro;
    dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "challenge", score } }));
  };
  const finish = async () => {
    const sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
    if (!server) return show(slugs.map((s, k) => ({ slug: s, name: NAME[s] || s, answer: ans[k], ok: judge(ans[k], s).kind === "ok" })), sec);
    let nick = cfg.nick;
    if (!nick) { nick = (prompt("Pseudonim do rankingu:", "") || "").trim().slice(0, 40) || "Anonim"; cfg.nick = nick; }
    try {
      const csrf = (document.querySelector("meta[name=csrf-token]") || {}).content || "";
      const r = await fetch(cfg.submit, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf }, body: JSON.stringify({ answers: ans, seconds: sec, nick }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
      board = j.board; show(j.results, sec, j.place ? (window.I18N && I18N.lang === "en" ? ` Place ${j.place} of ${j.of} this week.` : ` Miejsce ${j.place} z ${j.of} w tym tygodniu.`) : "");
    } catch (e) { show(slugs.map((s, k) => ({ slug: s, name: NAME[s] || s, answer: ans[k], ok: judge(ans[k], s).kind === "ok" })), sec, " Nie udało się zapisać wyniku w rankingu (brak połączenia)."); }
  };
  intro();
};
})();
