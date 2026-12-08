/* Zdarzenie masowe: segregacja START (dorośli) i JumpSTART (dzieci) na czas. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const EN = () => !!(window.I18N && I18N.lang === "en");
const L = (pl, en) => EN() ? en : pl;
const COL = [["green", "Zielony", "Green"], ["yellow", "Żółty", "Yellow"], ["red", "Czerwony", "Red"], ["black", "Czarny", "Black"]].map(([k, p, e]) => [k, p, e]);
const cname = k => { const c = COL.find(x => x[0] === k); return L(c[1], c[2]); };
/* opis: kto, chodzi, oddech, krążenie, świadomość */
const V = [
  { who: "Mężczyzna ok. 30 lat, rana przedramienia", en: "Man, about 30, forearm wound", walk: true, rr: 18, pulse: true, crt: 1, obeys: true },
  { who: "Kobieta ok. 50 lat, ból kostki", en: "Woman, about 50, ankle pain", walk: true, rr: 20, pulse: true, crt: 1, obeys: true },
  { who: "Mężczyzna ok. 45 lat, uwięziony w aucie", en: "Man, about 45, trapped in a car", walk: false, rr: 36, pulse: true, crt: 1, obeys: true },
  { who: "Kobieta ok. 70 lat, złamanie uda", en: "Woman, about 70, fractured femur", walk: false, rr: 24, pulse: true, crt: 1, obeys: true },
  { who: "Mężczyzna ok. 25 lat, uraz głowy", en: "Man, about 25, head injury", walk: false, rr: 22, pulse: true, crt: 1, obeys: false },
  { who: "Kobieta ok. 35 lat, blada, spocona", en: "Woman, about 35, pale and sweaty", walk: false, rr: 26, pulse: false, crt: 4, obeys: true },
  { who: "Mężczyzna ok. 60 lat, nie oddycha", en: "Man, about 60, not breathing", walk: false, apnea: "dead", obeys: false },
  { who: "Mężczyzna ok. 40 lat, nie oddycha", en: "Man, about 40, not breathing", walk: false, apnea: "airway", obeys: false },
  { who: "Kobieta ok. 28 lat, rana brzucha", en: "Woman, about 28, abdominal wound", walk: false, rr: 28, pulse: true, crt: 3, obeys: true },
  { who: "Mężczyzna ok. 55 lat, oparzenie ręki", en: "Man, about 55, burnt hand", walk: true, rr: 22, pulse: true, crt: 1, obeys: true },
  { who: "Mężczyzna ok. 33 lat, ból kręgosłupa, nie może wstać", en: "Man, about 33, back pain, cannot stand up", walk: false, rr: 18, pulse: true, crt: 1, obeys: true },
  { who: "Dziewczynka ok. 6 lat, płacze, chodzi", en: "Girl, about 6, crying, walking", child: true, walk: true, rr: 28, pulse: true, avpu: "A" },
  { who: "Chłopiec ok. 4 lat, leży, nie oddycha", en: "Boy, about 4, lying, not breathing", child: true, walk: false, apnea: "breaths", obeys: false },
  { who: "Dziewczynka ok. 3 lat, leży, nie oddycha", en: "Girl, about 3, lying, not breathing", child: true, walk: false, apnea: "nopulse", obeys: false },
  { who: "Chłopiec ok. 7 lat, leży", en: "Boy, about 7, lying", child: true, walk: false, rr: 52, pulse: true, avpu: "V" },
  { who: "Dziewczynka ok. 5 lat, leży", en: "Girl, about 5, lying", child: true, walk: false, rr: 30, pulse: true, avpu: "A" },
  { who: "Chłopiec ok. 8 lat, leży", en: "Boy, about 8, lying", child: true, walk: false, rr: 26, pulse: true, avpu: "U" },
];
const describe = v => {
  const out = [L(`Chodzi: ${v.walk ? "tak" : "nie"}.`, `Walking: ${v.walk ? "yes" : "no"}.`)];
  if (v.apnea === "dead") out.push(L("Nie oddycha, po udrożnieniu dróg oddechowych nadal nie oddycha.", "Not breathing; still not breathing after the airway is opened."));
  else if (v.apnea === "airway") out.push(L("Nie oddycha, po udrożnieniu dróg oddechowych zaczyna oddychać.", "Not breathing; starts breathing once the airway is opened."));
  else if (v.apnea === "breaths") out.push(L("Nie oddycha, po udrożnieniu nadal nie. Tętno obwodowe jest – po 5 oddechach ratowniczych zaczyna oddychać.", "Not breathing, still not after opening the airway. Peripheral pulse present – starts breathing after 5 rescue breaths."));
  else if (v.apnea === "nopulse") out.push(L("Nie oddycha, po udrożnieniu nadal nie. Brak tętna obwodowego.", "Not breathing, still not after opening the airway. No peripheral pulse."));
  else out.push(L(`Oddech: ${v.rr}/min.`, `Respiratory rate: ${v.rr}/min.`));
  if (!v.apnea) {
    const avpu = { A: ["przytomne (A)", "alert (A)"], V: ["reaguje na głos (V)", "responds to voice (V)"], P: ["reaguje na ból (P)", "responds to pain (P)"], U: ["nie reaguje (U)", "unresponsive (U)"] }[v.avpu];
    if (v.child) out.push(L(`Tętno obwodowe: ${v.pulse ? "wyczuwalne" : "niewyczuwalne"}. AVPU: ${avpu[0]}.`, `Peripheral pulse: ${v.pulse ? "present" : "absent"}. AVPU: ${avpu[1]}.`));
    else out.push(L(`Tętno na tętnicy promieniowej: ${v.pulse ? "jest" : "brak"}, nawrót kapilarny ${v.crt} s. Wykonuje polecenia: ${v.obeys ? "tak" : "nie"}.`, `Radial pulse: ${v.pulse ? "present" : "absent"}, capillary refill ${v.crt} s. Obeys commands: ${v.obeys ? "yes" : "no"}.`));
  }
  return out.join(" ");
};
const correct = v => {
  if (v.walk) return ["green", L("Chodzi – zielony (o ile nie ma innych pilnych objawów, zostaje w punkcie zbiórki).", "Walking – green (unless other urgent signs; stays at the collection point).")];
  if (v.child) {
    if (v.apnea === "airway") return ["red", L("JumpSTART: oddech po udrożnieniu – czerwony.", "JumpSTART: breathing after airway opening – red.")];
    if (v.apnea === "breaths") return ["red", L("JumpSTART: dziecko z tętnem – 5 oddechów ratowniczych, po nich oddycha – czerwony.", "JumpSTART: child with a pulse – 5 rescue breaths, then breathing – red.")];
    if (v.apnea) return ["black", L("JumpSTART: bez oddechu i bez tętna – czarny.", "JumpSTART: no breathing and no pulse – black.")];
    if (v.rr < 15 || v.rr > 45) return ["red", L(`JumpSTART: oddech ${v.rr}/min (poza 15–45) – czerwony.`, `JumpSTART: respiratory rate ${v.rr}/min (outside 15–45) – red.`)];
    if (!v.pulse) return ["red", L("JumpSTART: brak tętna obwodowego – czerwony.", "JumpSTART: no peripheral pulse – red.")];
    if (v.avpu === "U" || v.avpu === "P") return ["red", L("JumpSTART: AVPU P (nieadekwatnie) lub U – czerwony.", "JumpSTART: AVPU P (inappropriate) or U – red.")];
    return ["yellow", L("JumpSTART: oddech 15–45/min, tętno jest, AVPU A lub V – żółty.", "JumpSTART: respiratory rate 15–45/min, pulse present, AVPU A or V – yellow.")];
  }
  if (v.apnea === "airway") return ["red", L("START: oddycha dopiero po udrożnieniu – czerwony.", "START: breathes only after airway opening – red.")];
  if (v.apnea) return ["black", L("START: nie oddycha mimo udrożnienia dróg oddechowych – czarny.", "START: not breathing despite airway opening – black.")];
  if (v.rr > 30) return ["red", L(`START: oddech ${v.rr}/min (powyżej 30) – czerwony.`, `START: respiratory rate ${v.rr}/min (above 30) – red.`)];
  if (!v.pulse || v.crt > 2) return ["red", L("START: brak tętna na promieniowej lub nawrót kapilarny powyżej 2 s – czerwony.", "START: no radial pulse or capillary refill over 2 s – red.")];
  if (!v.obeys) return ["red", L("START: nie wykonuje poleceń – czerwony.", "START: does not obey commands – red.")];
  return ["yellow", L("START: oddech do 30/min, krążenie i świadomość prawidłowe, ale nie chodzi – żółty.", "START: respiratory rate up to 30/min, circulation and consciousness normal, but cannot walk – yellow.")];
};

window.startTriage = root => {
  if (!root) return;
  let list = [], pick = {}, t0 = 0, timer = null;
  const $ = s => root.querySelector(s);
  const render = () => {
    root.innerHTML = `<div class="sum-head"><div><h3 class="ct" data-ic="kid">${L("Zdarzenie masowe – segregacja", "Mass-casualty incident – triage")} <small>${L("START dla dorosłych, JumpSTART dla dzieci", "START for adults, JumpSTART for children")}</small></h3></div><span class="label">${L("Czas", "Time")}: <span class="mono" data-tr-clock>0:00</span></span></div>
      <p class="mut">${L(`Wypadek autobusu, ${list.length} poszkodowanych. Nadaj każdemu kolor. Na jednego poszkodowanego masz ok. 30 s.`, `Bus crash, ${list.length} casualties. Give each one a colour. You have about 30 s per casualty.`)}</p>
      <ol class="tr-list">${list.map((v, i) => `<li class="tr-v" data-tr-i="${i}"><div><b>${i + 1}. ${esc(L(v.who, v.en))}</b><p>${esc(describe(v))}</p></div><div class="tr-cols" role="group" aria-label="${L("Kolor", "Colour")}">${COL.map(([k]) => `<button type="button" class="tr-c ${k}" data-tr-c="${k}" aria-pressed="false">${cname(k)}</button>`).join("")}</div><p class="tr-why" hidden></p></li>`).join("")}</ol>
      <div class="actions"><button type="button" class="btn" data-tr-end>${L("Zakończ segregację", "Finish triage")}</button><button type="button" class="btn alt" data-tr-new>${L("Nowe zdarzenie", "New incident")}</button></div><div data-tr-res></div>`;
    root.querySelectorAll("[data-tr-c]").forEach(b => b.onclick = () => { const li = b.closest("[data-tr-i]"); if (li.classList.contains("done")) return; pick[li.dataset.trI] = b.dataset.trC; li.querySelectorAll("[data-tr-c]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    $("[data-tr-new]").onclick = start;
    $("[data-tr-end]").onclick = end;
  };
  const start = () => {
    list = V.slice().sort(() => Math.random() - .5).slice(0, 10); pick = {}; render(); t0 = Date.now();
    clearInterval(timer); timer = setInterval(() => { const el = $("[data-tr-clock]"); if (!el) return clearInterval(timer); const s = Math.round((Date.now() - t0) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 1000);
  };
  const end = () => {
    clearInterval(timer); const sec = Math.round((Date.now() - t0) / 1000); let ok = 0, under = 0, over = 0;
    const rank = { green: 0, yellow: 1, red: 2, black: 3 };
    list.forEach((v, i) => {
      const [c, why] = correct(v), my = pick[i], li = root.querySelector(`[data-tr-i="${i}"]`), good = my === c; li.classList.add("done", good ? "ok" : "bad");
      if (good) ok++; else if (my && rank[my] < rank[c] && c !== "black") under++; else if (my) over++;
      const w = li.querySelector(".tr-why"); w.hidden = false; w.textContent = `${good ? L("Dobrze.", "Correct.") : L(`Twój kolor: ${my ? cname(my) : "brak"}. Poprawnie: ${cname(c)}.`, `Your colour: ${my ? cname(my) : "none"}. Correct: ${cname(c)}.`)} ${why}`;
    });
    const pct = Math.round(100 * ok / list.length);
    $("[data-tr-res]").innerHTML = `<p class="fb ${pct >= 80 ? "ok" : "near"}">${L(`<b>${ok}/${list.length} poprawnie (${pct}%) w ${Math.floor(sec / 60)} min ${sec % 60} s.</b> Niedoszacowanie: ${under}, przeszacowanie: ${over}. Niedoszacowanie (za łagodny kolor) jest groźniejsze – ciężko ranny czeka za długo.`, `<b>${ok}/${list.length} correct (${pct}%) in ${Math.floor(sec / 60)} min ${sec % 60} s.</b> Under-triage: ${under}, over-triage: ${over}. Under-triage (too mild a colour) is more dangerous – a critically injured casualty waits too long.`)}</p>`;
    const hist = store.get("ekg-triage", []); hist.push({ ok, n: list.length, sec, at: Date.now() }); store.set("ekg-triage", hist.slice(-30));
    dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "triage", score: pct } }));
  };
  start();
};
})();
