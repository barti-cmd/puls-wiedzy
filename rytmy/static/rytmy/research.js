/* Test badawczy (wstępny/końcowy): 12 zapisów EKG + 10 pytań ALS, bez podpowiedzi i bez informacji o poprawności. */
(() => {
const root = document.getElementById("rtest"), C = JSON.parse(document.getElementById("rtest-cfg").textContent);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const csrf = (document.querySelector("meta[name=csrf-token]") || {}).content || "";
const KEY = "ekg-rtest-" + C.submit;  // odpowiedzi w toku – przetrwają odświeżenie strony
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch (e) { return null; } };
const save = st => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
let st = load() || { i: 0, ecg: [], als: [], t0: 0 };
const N = C.ecg.length + C.als.length;
const bar = () => `<div class="rt-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${st.i}"><span style="width:${100 * st.i / N}%"></span></div>`;

const intro = () => {
  root.innerHTML = `<h3 class="ct" data-ic="quiz">Zanim zaczniesz</h3>
    <ul class="plain rt-rules"><li>Część 1: <b>${C.ecg.length} zapisów EKG</b> – wpisz nazwę rytmu (lista podpowiada nazwy).</li>
    <li>Część 2: <b>${C.als.length} pytań z ALS</b> – jedna poprawna odpowiedź.</li>
    <li>Bez podpowiedzi i bez sprawdzania odpowiedzi w trakcie. Nie korzystaj z notatek ani innych stron.</li>
    <li>Jeśli nie znasz odpowiedzi, wpisz „nie wiem” i przejdź dalej. Do poprzednich pytań nie można wrócić.</li></ul>
    <div class="actions"><button class="btn" type="button" data-go>Rozpocznij</button></div>`;
  root.querySelector("[data-go]").onclick = () => { st.t0 = Date.now(); save(st); step(); };
};

const step = () => {
  if (st.i < C.ecg.length) return ecg();
  if (st.i < N) return als();
  send();
};

const ecg = () => {
  const k = st.i;
  root.innerHTML = `${bar()}<div class="sum-head"><h3 class="ct" data-ic="quiz">Część 1 · EKG <small>${k + 1}/${C.ecg.length}</small></h3></div>
    <div class="monitor"><div class="cv" data-scope></div></div>
    <form class="ask" data-f autocomplete="off"><label class="label" for="rAns">Jaki to rytm?</label>
    <div class="ask-row"><input id="rAns" class="inp" list="rNames" required><datalist id="rNames">${C.names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
    <button class="btn" type="submit">Dalej →</button></div></form>`;
  const sc = new EKG.Scope(root.querySelector("[data-scope]"), { style: "paper", channels: [{ type: "ecg", lead: "II" }] });
  sc.set(EKG.build(C.ecg[k]));
  const inp = root.querySelector("#rAns");
  inp.focus({ preventScroll: true });
  root.querySelector("[data-f]").onsubmit = e => { e.preventDefault(); st.ecg[k] = inp.value.trim(); st.i++; save(st); step(); };
};

const als = () => {
  const k = st.i - C.ecg.length, q = C.als[k];
  root.innerHTML = `${bar()}<div class="sum-head"><h3 class="ct" data-ic="algo">Część 2 · ALS <small>${k + 1}/${C.als.length}</small></h3></div>
    <form data-f><fieldset class="rt-q"><legend>${esc(q.q)}</legend>
    ${q.o.map((o, j) => `<label class="rt-opt"><input type="radio" name="a" value="${j}" required><span>${esc(o)}</span></label>`).join("")}
    </fieldset><div class="actions"><button class="btn" type="submit">${k + 1 < C.als.length ? "Dalej →" : "Zakończ test"}</button></div></form>`;
  root.querySelector("[data-f]").onsubmit = e => { e.preventDefault(); const v = root.querySelector("input[name=a]:checked"); st.als[k] = v ? +v.value : -1; st.i++; save(st); step(); };
};

const send = async () => {
  root.innerHTML = `${bar()}<p class="mut">Zapisuję…</p>`;
  try {
    const r = await fetch(C.submit, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
      body: JSON.stringify({ ecg: st.ecg, als: st.als, seconds: Math.round((Date.now() - st.t0) / 1000) }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Błąd serwera.");
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    root.innerHTML = `<h3 class="ct" data-ic="res">Zapisano – dziękujemy</h3><p>Wynik: <b class="mono">${j.score}/${j.total}</b>.
      ${C.phase === "pre" ? "Omówienie odpowiedzi dostaniesz po zakończeniu badania." : "To był ostatni test."}</p>
      <div class="actions"><a class="btn" href="${C.back}">Wróć do badania</a></div>`;
  } catch (e) {
    root.innerHTML = `<p class="fb bad">${esc(e.message || "Brak połączenia.")} Odpowiedzi są zachowane w tej karcie.</p><div class="actions"><button class="btn" type="button" data-retry>Spróbuj ponownie</button></div>`;
    root.querySelector("[data-retry]").onclick = send;
  }
};

st.t0 ? step() : intro();
})();
