/* Ekran kursanta: symulator sterowany przez prowadzącego (sala), działania wracają do prowadzącego. */
(() => {
const C = JSON.parse(document.getElementById("room-cfg").textContent);
const csrf = document.querySelector("meta[name=csrf-token]").content;
const status = t => { const el = document.querySelector("[data-e-status]"); if (el) el.textContent = t; };
const send = (type, d = {}) => fetch(C.urls.event, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
  body: JSON.stringify({ type, verdict: d.verdict || "", score: d.score, title: d.title, text: JSON.stringify(d).slice(0, 200) }) }).catch(() => {});
const sim = startSim(document.getElementById("v-sim"), { rhythms: C.rhythms, groups: C.groups, algoUrl: a => C.algos + "#al-" + a, remote: { onEvent: send } });
let version = -1;
const poll = async () => {
  try {
    const r = await fetch(C.urls.state, { credentials: "same-origin" }); const j = await r.json();
    if (j.version !== version) { version = j.version; const s = j.state || {}; if (s.slug) { sim.set(s.slug, s.state || "stable", { ctx: s.ctx, pt: s.pt }); sim.artifacts(s.art || {}); } }
    status("połączono");
  } catch (e) { status("brak połączenia – ponawiam…"); }
};
poll(); setInterval(poll, 1000);
})();
