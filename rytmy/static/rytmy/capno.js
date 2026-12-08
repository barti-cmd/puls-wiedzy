/* Kapnografia: wzorce krzywej EtCO₂ do rozpoznawania (karta w Treningu). */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
/* kształt jednego oddechu: ph 0..1 → 0..1 */
const breath = (ph, shape) => {
  if (shape === "shark") return ph < .5 ? (1 - Math.exp(-ph / .16)) / (1 - Math.exp(-.5 / .16)) : ph < .56 ? 1 - (ph - .5) / .06 : 0;
  const v = ph < .06 ? ph / .06 : ph < .55 ? .92 + .08 * (ph - .06) / .49 : ph < .6 ? 1 - (ph - .55) / .05 : 0;
  if (shape === "cleft" && ph > .3 && ph < .38) return v - .28 * Math.sin((ph - .3) / .08 * Math.PI);
  return v;
};
window.CAPNO = { breath };
const PAT = [
  { k: "normal", name: "Prawidłowa kapnografia", f: t => 38 * breath((t % (60 / 14)) / (60 / 14)), why: "Prostokątne fale, plateau ok. 35–45 mmHg, linia bazowa na zerze, ok. 12–16 oddechów/min." },
  { k: "shark", name: "Skurcz oskrzeli (płetwa rekina)", f: t => 46 * breath((t % 3) / 3, "shark"), why: "Wolno narastająca, skośna faza wydechowa bez wyraźnego plateau – utrudniony wydech (astma, POChP). Leczenie: leki rozszerzające oskrzela; przy wentylacji – niższa częstość i dłuższy wydech." },
  { k: "eso", name: "Rurka w przełyku / rozłączenie układu", f: t => t < 2.2 ? 14 * breath((t % 1.1) / 1.1) * (1 - t / 2.2) : 0, why: "Po intubacji 1–2 małe fale (CO₂ z żołądka), potem płaska linia. Usuń rurkę, wentyluj workiem i zaintubuj ponownie. Płaska linia nagle w trakcie – rozłączenie albo wysunięcie rurki." },
  { k: "hypo", name: "Hipowentylacja", f: t => 60 * breath((t % 10) / 10), why: "Rzadkie oddechy z wysokim EtCO₂ (powyżej 45 mmHg) – np. zatrucie opioidami, sedacja, zmęczenie. Wspomóż oddech, rozważ nalokson." },
  { k: "hyper", name: "Hiperwentylacja", f: t => 22 * breath((t % 2) / 2), why: "Częste oddechy z niskim EtCO₂ (poniżej 35 mmHg) – lęk, ból, kwasica, albo zbyt szybka wentylacja workiem. W NZK i po ROSC unikaj hiperwentylacji." },
  { k: "cprgood", name: "RKO dobrej jakości", f: t => 18 * breath((t % 6) / 6) + 2.5 * Math.max(0, Math.sin(2 * Math.PI * t * 110 / 60)) ** 2, why: "EtCO₂ ok. 15–20 mmHg podczas uciskania, drobne drgania od uciśnięć. Wartość poniżej 10 mmHg sugeruje słabą jakość RKO." },
  { k: "cprpoor", name: "RKO złej jakości / zmęczony ratownik", f: t => 7 * breath((t % 6) / 6) + 1.5 * Math.max(0, Math.sin(2 * Math.PI * t * 110 / 60)) ** 2, why: "EtCO₂ poniżej 10 mmHg w trakcie RKO – popraw głębokość i częstość uciśnięć, zmień osobę uciskającą, sprawdź wentylację." },
  { k: "rosc", name: "Powrót krążenia (ROSC)", f: t => (t < 5 ? 16 : 16 + Math.min(28, (t - 5) * 14)) * breath((t % 6) / 6) + (t < 5 ? 2.5 * Math.max(0, Math.sin(2 * Math.PI * t * 110 / 60)) ** 2 : 0), why: "Nagły wzrost EtCO₂ w trakcie RKO (często powyżej 40 mmHg) – sprawdź tętno przy najbliższej ocenie rytmu." },
  { k: "rebreath", name: "Ponowne wdychanie CO₂", f: t => 6 + 34 * breath((t % 4.3) / 4.3), why: "Linia bazowa nie wraca do zera – wdychasz wydychany CO₂. Sprawdź zawór wydechowy, przestrzeń martwą, wymień filtr lub układ." },
  { k: "cleft", name: "Szczelina w plateau (własny wysiłek oddechowy)", f: t => 38 * breath((t % 4.3) / 4.3, "cleft"), why: "Wcięcie w plateau – pacjent próbuje oddychać przy wentylacji mechanicznej (zanika zwiotczenie, płytka sedacja). Oceń sedację i synchronizację z respiratorem." },
];

window.startCapno = root => {
  if (!root) return;
  root.innerHTML = `<div class="sum-head"><h3 class="ct" data-ic="ecg12">Kapnografia <small>rozpoznaj krzywą EtCO₂</small></h3><span class="label">Wynik: <span class="mono" data-c-score>0/0</span></span></div>
    <canvas class="capno-cv" data-c-cv aria-label="Krzywa kapnografii"></canvas>
    <div class="choices" data-c-opts></div>
    <div class="fb" data-c-fb role="status" aria-live="polite"></div>
    <div class="actions"><button type="button" class="btn alt" data-c-next>Następna krzywa →</button></div>`;
  const $ = s => root.querySelector(s), cv = $("[data-c-cv]");
  let cur = null, done = false;
  const draw = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.max(260, r.width), H = 170;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#04100c"; c.fillRect(0, 0, W, H);
    const L = 34, top = 14, bot = H - 22, y = v => bot - (bot - top) * Math.min(v, 70) / 70, span = 12;
    c.font = "10px ui-monospace, monospace"; c.fillStyle = "rgba(200,255,220,.55)"; c.strokeStyle = "rgba(120,255,170,.12)";
    [0, 20, 40, 60].forEach(v => { c.beginPath(); c.moveTo(L, y(v)); c.lineTo(W - 6, y(v)); c.stroke(); c.fillText(v, 6, y(v) + 3); });
    c.fillText("EtCO₂ mmHg", L + 4, 11); c.fillText(`${span} s`, W - 34, H - 6);
    c.strokeStyle = "#f5f5f0"; c.lineWidth = 2; c.beginPath();
    for (let px = 0; px <= W - 6 - L; px++) { const t = px / (W - 6 - L) * span, v = cur.f(t); px ? c.lineTo(L + px, y(v)) : c.moveTo(L, y(v)); }
    c.stroke();
  };
  const score = () => { const s = store.get("ekg-capno", { n: 0, ok: 0 }); $("[data-c-score]").textContent = `${s.ok}/${s.n}`; };
  const next = () => {
    done = false; const prev = cur; do cur = PAT[Math.floor(Math.random() * PAT.length)]; while (cur === prev);
    const opts = [cur, ...PAT.filter(p => p !== cur).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5);
    $("[data-c-opts]").innerHTML = opts.map(o => `<button type="button" class="choice" data-c-o="${o.k}">${esc(o.name)}</button>`).join("");
    $("[data-c-fb]").className = "fb"; $("[data-c-fb]").textContent = "";
    root.querySelectorAll("[data-c-o]").forEach(b => b.onclick = () => {
      if (done) return; done = true; const ok = b.dataset.cO === cur.k;
      root.querySelectorAll("[data-c-o]").forEach(x => { x.disabled = true; if (x.dataset.cO === cur.k) x.classList.add("ok"); else if (x === b) x.classList.add("bad"); });
      $("[data-c-fb]").className = "fb " + (ok ? "ok" : "bad"); $("[data-c-fb]").innerHTML = `<b>${ok ? "Dobrze!" : "Nie tym razem."} ${esc(cur.name)}.</b> ${esc(cur.why)}`;
      const s = store.get("ekg-capno", { n: 0, ok: 0 }); s.n++; if (ok) s.ok++; store.set("ekg-capno", s); score();
      dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "train", sub: "capno" } }));
    });
    draw();
  };
  $("[data-c-next]").onclick = next;
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (cur && cv.isConnected) draw(); }, 150); });
  score(); next();
};
})();
