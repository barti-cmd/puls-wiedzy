/* Fiszki z powtórkami (system pudełek Leitnera, postęp w tej przeglądarce) */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const FIX = [
  ["Leki", "Adrenalina w zatrzymaniu krążenia – dawka i odstęp?", "1 mg i.v./i.o. co 3–5 min. Rytm niedefibrylacyjny: jak najszybciej; rytm do defibrylacji: po 3. wyładowaniu."],
  ["Leki", "Amiodaron w zatrzymaniu krążenia?", "300 mg po 3. wyładowaniu, 150 mg po 5. wyładowaniu."],
  ["Leki", "Adenozyna w SVT – kolejne dawki?", "6 mg szybki bolus z przepłukaniem, potem 12 mg, potem 18 mg."],
  ["Leki", "Atropina w bradykardii z objawami?", "0,5 mg i.v., powtarzaj co 3–5 min do łącznie 3 mg."],
  ["Leki", "Lek z wyboru w torsades de pointes?", "Siarczan magnezu 2 g i.v. w 10 min."],
  ["Leki", "Adrenalina w anafilaksji u dorosłego?", "0,5 mg domięśniowo (przednio-boczna część uda), powtórz po 5 min, jeśli bez poprawy."],
  ["Leki", "Czego nie podawać w migotaniu przedsionków z preekscytacją (WPW)?", "Adenozyny, digoksyny, werapamilu, diltiazemu."],
  ["Leki", "W czym rozcieńcza się amiodaron?", "W 5% glukozie."],
  ["Leki", "Lidokaina w NZK – kiedy?", "Gdy nie ma amiodaronu: 100 mg po 3. wyładowaniu, 50 mg po 5."],
  ["Algorytmy", "Energia pierwszego wyładowania w VF u dorosłego?", "Dwufazowo co najmniej 150 J, potem od razu RKO przez 2 minuty."],
  ["Algorytmy", "Objawy zagrożenia życia w tachy- i bradyarytmii?", "Wstrząs, omdlenie, niedokrwienie mięśnia sercowego, niewydolność serca."],
  ["Algorytmy", "Energia kardiowersji: AF / trzepotanie i SVT / VT?", "AF: maksymalna energia od razu; trzepotanie i SVT: 70–120 J; VT z tętnem: 120–150 J (potem stopniowo więcej)."],
  ["Algorytmy", "Odwracalne przyczyny NZK – 4H?", "Hipoksja, hipowolemia, hipo-/hiperkaliemia i zaburzenia metaboliczne, hipotermia/hipertermia."],
  ["Algorytmy", "Odwracalne przyczyny NZK – 4T?", "Zakrzepica (wieńcowa/płucna), tamponada, toksyny, odma prężna."],
  ["Algorytmy", "Ryzyko asystolii w bradykardii?", "Niedawna asystolia, blok Mobitz II, blok całkowity z szerokimi QRS, pauza powyżej 3 s."],
  ["Algorytmy", "Docelowa saturacja po ROSC?", "94–98%."],
  ["Algorytmy", "Częstość i głębokość uciśnięć u dorosłego?", "100–120/min, 5–6 cm, stosunek 30:2."],
  ["Algorytmy", "Co oznacza brak fali CO₂ po intubacji?", "Rurka w przełyku (albo brak krążenia/wentylacji) – usuń i wentyluj workiem."],
  ["Algorytmy", "Kardiowersja: ile prób przed amiodaronem?", "Do 3 prób zsynchronizowanych, potem amiodaron 300 mg w 10–20 min i kolejna próba."],
  ["Algorytmy", "Uderzenie przedsercowe w ALS 2025?", "Nie jest już zalecane – usunięto je z wytycznych."],
  ["Algorytmy", "Wapń i wodorowęglan sodu w trakcie RKO?", "Nie rutynowo – tylko w szczególnych wskazaniach (np. hiperkaliemia, zatrucie lekami trójpierścieniowymi)."],
  ["Algorytmy", "Przyrząd nadgłośniowy – który preferować w NZK?", "i-gel (zamiast rurki krtaniowej)."],
  ["Algorytmy", "Migotanie komór oporne na defibrylację?", "Utrzymuje się po 3 wyładowaniach: sprawdź elektrodę boczną, rozważ ułożenie przednio-tylne. Podwójna defibrylacja sekwencyjna nie rutynowo."],
  ["Dzieci", "Adrenalina w NZK u dziecka?", "10 µg/kg i.v./i.o. (maks. 1 mg) co 3–5 min."],
  ["Dzieci", "Energia defibrylacji u dziecka?", "4 J/kg (nie więcej niż dla dorosłego)."],
  ["Dzieci", "Amiodaron w NZK u dziecka?", "5 mg/kg po 3. wyładowaniu (maks. 300 mg)."],
  ["Dzieci", "Adenozyna u dziecka?", "0,1 mg/kg (maks. 6 mg), potem 0,2 mg/kg (maks. 12 mg)."],
  ["Dzieci", "Bolus płynów u dziecka we wstrząsie?", "10 ml/kg płynu zbilansowanego, ocena po każdym bolusie."],
  ["Dzieci", "Szacunkowa masa dziecka 1–10 lat?", "(wiek + 4) × 2 kg."],
  ["Dzieci", "RKO u dziecka – od czego zacząć i jaki stosunek?", "5 oddechów ratowniczych, potem 15:2."],
  ["Ocena", "Skala GCS – zakresy E, V, M?", "Oczy 1–4, mowa 1–5, ruch 1–6; razem 3–15. GCS ≤ 8 – zagrożenie drożności dróg oddechowych."],
  ["Ocena", "Co oznacza SAMPLE?", "Objawy, Alergie, Leki, Przeszłość chorobowa, Ostatni posiłek, Zdarzenie."],
  ["Ocena", "Typowe objawy zatrucia opioidami?", "Bradypnoe, źrenice szpilkowate, zaburzenia świadomości."],
  ["Ocena", "Nawrót kapilarny – prawidłowo?", "Poniżej 2 sekund."],
];
window.startFlash = (root, RH) => {
  const $ = s => root.querySelector(s);
  const cards = FIX.map(([cat, q, a], i) => ({ id: "f" + i, cat, q, a })).concat((RH || []).map(r => ({ id: "r-" + r.slug, cat: "Rytmy", q: `Jak rozpoznać: ${r.name}?`, a: `${r.tip} Częstość: ${r.rate}. Miarowość: ${r.regularity}. QRS: ${r.qrs}.` })));
  let box = store.get("ekg-flash", {}), cat = "Wszystkie", cur = null;
  const cats = ["Wszystkie", ...new Set(cards.map(c => c.cat))];
  $("[data-f-cats]").innerHTML = cats.map(c => `<button type="button" data-fcat="${c}" aria-pressed="${c === cat}">${c}</button>`).join("");
  const pool = () => cards.filter(c => cat === "Wszystkie" || c.cat === cat);
  const stats = () => { const p = pool(), b = [1, 2, 3, 4, 5].map(k => p.filter(c => (box[c.id] || 1) === k).length); $("[data-f-stats]").innerHTML = b.map((n, i) => `<span class="fbox b${i + 1}" title="Pudełko ${i + 1}"><b>${n}</b><small>${["nowe", "słabo", "średnio", "dobrze", "umiem"][i]}</small></span>`).join(""); };
  const next = () => {
    const p = pool(), w = p.map(c => Math.pow(.35, (box[c.id] || 1) - 1)); let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (x > w[i]) x -= w[i++];
    let c = p[Math.min(i, p.length - 1)]; if (cur && c.id === cur.id && p.length > 1) c = p[(i + 1) % p.length]; cur = c;
    $("[data-f-cat]").textContent = c.cat; $("[data-f-q]").textContent = c.q; $("[data-f-a]").textContent = c.a; $("[data-f-a]").hidden = true;
    $("[data-f-show]").hidden = false; $("[data-f-rate]").hidden = true; stats();
  };
  root.addEventListener("click", e => {
    const c = e.target.closest("[data-fcat]"); if (c) { cat = c.dataset.fcat; root.querySelectorAll("[data-fcat]").forEach(b => b.setAttribute("aria-pressed", b === c)); next(); }
    if (e.target.closest("[data-f-show]")) { $("[data-f-a]").hidden = false; $("[data-f-show]").hidden = true; $("[data-f-rate]").hidden = false; }
    const r = e.target.closest("[data-f-knew]"); if (r && cur) { const k = box[cur.id] || 1; box[cur.id] = r.dataset.fKnew === "1" ? Math.min(5, k + 1) : 1; store.set("ekg-flash", box); dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "flash" } })); next(); }
  });
  $("[data-f-reset]").onclick = () => { box = {}; store.set("ekg-flash", box); next(); };
  next();
};
})();
