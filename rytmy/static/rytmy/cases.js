/* Przypadek tygodnia: historia, 12 odprowadzeń, pytanie, wyjaśnienie krok po kroku i pułapka. Archiwum wcześniejszych. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const CASES = [
  { slug: "perik", title: "Ból w klatce po przeziębieniu", story: "Mężczyzna, 24 lata. Od wczoraj kłujący ból za mostkiem, silniejszy na wdechu i na leżąco, lżejszy po pochyleniu do przodu. Tydzień temu infekcja górnych dróg oddechowych. BP 124/76, 38,1 °C.",
    q: "Co najbardziej prawdopodobnie widzisz w EKG?", opts: [["Zawał ściany przedniej – pilnie do PCI", 0], ["Ostre zapalenie osierdzia", 1], ["Wczesna repolaryzacja – nic nie robić", 0]],
    steps: ["Uniesienie ST jest w prawie wszystkich odprowadzeniach – nie pasuje do jednej tętnicy.", "ST jest wklęsłe, bez obniżeń lustrzanych (poza aVR).", "Obniżenie odcinka PR w wielu odprowadzeniach, uniesienie PR w aVR.", "Ból zależny od oddechu i pozycji, gorączka, młody wiek – pasuje do zapalenia osierdzia."],
    trap: "Zapalenie osierdzia bywa mylone ze STEMI. Odwrotny błąd jest groźniejszy: przy wątpliwościach (odbicia lustrzane, wypukłe ST, ból typowo wieńcowy) traktuj jak zawał." },
  { slug: "pe", title: "Duszność po długim locie", story: "Kobieta, 46 lat, wróciła z Azji 3 dni temu. Nagła duszność i ból w klatce przy wdechu, łydka lewa obrzęknięta. BP 104/68, SpO₂ 89%, tętno 120/min.",
    q: "Jak interpretujesz zapis w tej sytuacji?", opts: [["Zawał ściany dolnej", 0], ["Zmiany typowe dla przeciążenia prawej komory – podejrzenie zatorowości", 1], ["Prawidłowe EKG – wyklucza zatorowość", 0]],
    steps: ["Tachykardia zatokowa – najczęstsza zmiana w zatorowości.", "S1Q3T3: głębokie S w I, Q i ujemne T w III.", "Ujemne T w V1–V3 – przeciążenie prawej komory.", "Do tego czynniki ryzyka: lot, obrzęk łydki, hipoksja."],
    trap: "Prawidłowe EKG nie wyklucza zatorowości, a S1Q3T3 występuje tylko u części chorych. Decyduje obraz kliniczny i skale ryzyka." },
  { slug: "hyperk", title: "Pacjent dializowany z osłabieniem", story: "Mężczyzna, 68 lat, dializowany 3 × w tygodniu, opuścił ostatnią dializę. Od rana osłabienie, mrowienie rąk. Tętno 52/min, BP 150/90.",
    q: "Co jest najpilniejsze?", opts: [["Hiperkaliemia – monitor, przygotuj stymulację, leczenie wg protokołu (wapń, insulina z glukozą, salbutamol, dializa)", 1], ["Zawał ściany przedniej – ASA i transport do PCI", 0], ["Bradykardia zatokowa – atropina i obserwacja w domu", 0]],
    steps: ["Wysokie, wąskie, symetryczne („namiotowe”) T w wielu odprowadzeniach.", "Spłaszczone załamki P, poszerzający się QRS.", "Wolna akcja serca – hiperkaliemia może przejść w bradykardię, VF lub asystolię.", "Wywiad: opuszczona dializa."],
    trap: "Hiperkaliemia może udawać zawał, bloki i VT. U chorych dializowanych z „dziwnym” EKG zawsze pomyśl o potasie." },
  { slug: "brugada", title: "Omdlenie w gorączce", story: "Mężczyzna, 31 lat, gorączka 39,4 °C od dwóch dni, rano omdlenie w łazience. Ojciec zmarł nagle w wieku 40 lat. Teraz bez dolegliwości, BP 118/72.",
    q: "Co widzisz i co z tym zrobić?", opts: [["Blok prawej odnogi – nic pilnego", 0], ["Wzorzec Brugadów (typ 1) – obniż gorączkę, monitoruj, pilny kardiolog", 1], ["Zawał ściany przedniej – tromboliza", 0]],
    steps: ["W V1–V2 łukowate („kopulaste”) uniesienie ST przechodzące w ujemne T.", "Gorączka nasila obraz i ryzyko VF.", "Omdlenie i nagły zgon w rodzinie – czerwone flagi.", "Postępowanie: leki przeciwgorączkowe, monitorowanie, defibrylator w gotowości, kardiolog (ICD)."],
    trap: "Brugada łatwo przeoczyć jako „niezupełny blok prawej odnogi”. Szukaj kształtu ST w V1–V2 i pytaj o omdlenia i nagłe zgony w rodzinie." },
  { slug: "digox", title: "Nudności u starszej pani", story: "Kobieta, 82 lata, migotanie przedsionków i niewydolność serca, leczona m.in. digoksyną. Od 3 dni nudności, brak apetytu, „żółte widzenie”. Tętno 54/min.",
    q: "Jak to interpretujesz?", opts: [["Zmiany po digoksynie, a objawy sugerują zatrucie – sprawdź potas i stężenie leku", 1], ["Ostry zawał bez uniesienia ST – PCI", 0], ["Nic istotnego – leki przeciwwymiotne", 0]],
    steps: ["Nieckowate, opadające obniżenie ST („wąs Salvadora Dalego”) – efekt digoksyny.", "Krótki QT, niskie T.", "Objawy pozasercowe (nudności, zaburzenia widzenia) i bradykardia – podejrzenie zatrucia.", "Ryzyko: bloki, częstoskurcze, hiperkaliemia przy ciężkim zatruciu."],
    trap: "Sam obraz ST to efekt leku, nie zatrucie. Zatrucie rozpoznajesz po objawach i zaburzeniach rytmu – nie po samym „wąsie”." },
  { slug: "hypoth", title: "Wyciągnięty z jeziora", story: "Mężczyzna, 55 lat, wpadł do jeziora w listopadzie, w wodzie ok. 40 min. Senny, nie dreszczy, skóra zimna. Temperatura 28,9 °C, tętno 40/min.",
    q: "Na co szczególnie uważać?", opts: [["Gwałtowne ruchy mogą wywołać VF – delikatne przenoszenie, ogrzewanie, ośrodek z ECMO", 1], ["Szybko rozgrzać w gorącej kąpieli", 0], ["Bradykardia – od razu atropina i stymulacja", 0]],
    steps: ["Wolny rytm, wydłużony PR i QT.", "Garb na końcu QRS – fala J (Osborna).", "Drżenie linii izoelektrycznej.", "Poniżej 30 °C serce jest drażliwe – ryzyko VF przy przenoszeniu."],
    trap: "Bradykardia w hipotermii jest fizjologiczna – atropina i stymulacja zwykle nie pomagają. Lecz ogrzewaniem." },
  { slug: "wpw", title: "Kołatania u młodego sportowca", story: "Mężczyzna, 22 lata, od kilku lat napady szybkiego bicia serca, które same ustępują. Teraz bez dolegliwości, przyszedł na badanie przed zawodami.",
    q: "Co jest kluczowe w tym zapisie?", opts: [["Krótki PR i fala delta – preekscytacja (WPW)", 1], ["Blok lewej odnogi", 0], ["Przerost lewej komory", 0]],
    steps: ["PR poniżej 120 ms.", "Początek QRS łagodnie „rozmyty” – fala delta.", "QRS przez to poszerzony.", "Napady kołatania – częstoskurcz z udziałem drogi dodatkowej."],
    trap: "W migotaniu przedsionków z preekscytacją nie podawaj adenozyny, digoksyny, werapamilu ani diltiazemu – mogą wywołać VF." },
  { slug: "nstemi", title: "Ból w spoczynku, który wraca", story: "Mężczyzna, 71 lat, cukrzyca, nadciśnienie. Od rana trzy epizody ucisku za mostkiem w spoczynku, po 10–15 min ustępują. Teraz ból od 20 min, BP 146/88.",
    q: "Co robisz?", opts: [["To ostry zespół wieńcowy bez uniesienia ST – leczenie wg protokołu i pilny kontakt z ośrodkiem kardiologicznym", 1], ["Brak uniesienia ST = brak zawału, wracamy do domu", 0], ["Tylko leki przeciwbólowe i obserwacja", 0]],
    steps: ["Poziome obniżenie ST w wielu odprowadzeniach (I, II, V4–V6).", "Uniesienie ST w aVR.", "Ujemne T.", "Nawracający ból spoczynkowy – niestabilny obraz."],
    trap: "Brak uniesienia ST nie wyklucza zawału. Rozlane obniżenia ST z uniesieniem w aVR mogą oznaczać zwężenie pnia lewej tętnicy wieńcowej." },
  { slug: "lqt", title: "Omdlenie po nowym antybiotyku", story: "Kobieta, 58 lat, od 3 dni bierze antybiotyk makrolidowy na zapalenie płuc, do tego lek przeciwwymiotny. Dziś dwa krótkie omdlenia. Potas 3,1 mmol/l.",
    q: "Co grozi pacjentce?", opts: [["Torsades de pointes – odstaw leki wydłużające QT, wyrównaj potas i magnez, monitoruj", 1], ["Nic – omdlenie z odwodnienia", 0], ["Zawał – PCI", 0]],
    steps: ["Zmierz QT i policz QTc – tu wyraźnie ponad 500 ms.", "Leki wydłużające QT: makrolidy, niektóre przeciwwymiotne, przeciwpsychotyczne.", "Hipokaliemia nasila ryzyko.", "Omdlenia – możliwe krótkie epizody torsades."],
    trap: "Licz QTc, a nie tylko QT. Przy szybkim rytmie „normalny” QT może dawać wydłużony QTc." },
  { slug: "svt_inf", title: "Niemowlę, które nie chce jeść", story: "Niemowlę, 4 miesiące, od kilku godzin niespokojne, blade, nie chce jeść. Brak gorączki. Tętno trudne do policzenia, bardzo szybkie.",
    q: "Co to za rytm i co robisz?", opts: [["SVT – lód na twarz, potem adenozyna 0,1 mg/kg", 1], ["Tachykardia zatokowa z gorączki – paracetamol", 0], ["Prawidłowe tętno niemowlęcia", 0]],
    steps: ["Ponad 220/min, rytm sztywny, bez zmienności.", "Brak widocznych załamków P.", "Wąskie QRS.", "Brak przyczyny tachykardii zatokowej (gorączki, odwodnienia)."],
    trap: "U niemowląt objawy SVT są niespecyficzne: niepokój, bladość, kłopot z jedzeniem. Po wielu godzinach może dojść do niewydolności serca." },
];
const week = () => { const d = new Date(), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() * 53 + Math.ceil(((t - y0) / 864e5 + 1) / 7); };

window.startCases = (root, RH) => {
  const BY = Object.fromEntries(RH.map(r => [r.slug, r]));
  const list = CASES.filter(c => BY[c.slug] && EKG.has(c.slug));
  const cur = week() % list.length;
  let done = store.get("ekg-cases", {}), i = cur;
  const show = () => {
    const c = list[i], prev = done[c.slug];
    root.innerHTML = `<div class="sum-head"><div><span class="label">${i === cur ? "Przypadek tygodnia" : "Przypadek z archiwum"}</span><h3>${esc(c.title)}</h3></div>
        <select class="case-sel" data-case-sel aria-label="Wybierz przypadek">${list.map((x, k) => `<option value="${k}"${k === i ? " selected" : ""}>${k === cur ? "★ " : ""}${esc(x.title)}${done[x.slug] ? (done[x.slug].ok ? " ✓" : " ✗") : ""}</option>`).join("")}</select></div>
      <p>${esc(c.story)}</p>
      <div class="twelve"><div class="tw-head"><span class="label">12 odprowadzeń · 25 mm/s · 10 mm/mV</span></div><div class="tw-scroll"><canvas data-case-12></canvas></div></div>
      <p class="case-q"><b>${esc(c.q)}</b></p>
      <div class="choices" data-case-opts>${c.opts.map(([t], k) => `<button type="button" class="choice" data-case-o="${k}">${esc(t)}</button>`).join("")}</div>
      <div class="case-exp" data-case-exp hidden><span class="label">Krok po kroku</span><ol>${c.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
        <div class="cmp-tip"><span class="label">Pułapka</span><p>${esc(c.trap)}</p></div><p class="mut">Rozpoznanie: <b>${esc(BY[c.slug].name)}</b> · <a href="#atlas" data-atlas="${c.slug}">zobacz w atlasie</a></p></div>`;
    EKG.draw12(root.querySelector("[data-case-12]"), EKG.build(c.slug));
    root.querySelector("[data-case-sel]").onchange = e => { i = +e.target.value; show(); };
    const reveal = k => { root.querySelectorAll("[data-case-o]").forEach((b, n) => { b.disabled = true; if (c.opts[n][1]) b.classList.add("ok"); else if (n === k) b.classList.add("bad"); }); root.querySelector("[data-case-exp]").hidden = false; };
    root.querySelectorAll("[data-case-o]").forEach(b => b.onclick = () => { const k = +b.dataset.caseO, ok = !!c.opts[k][1];
      if (!done[c.slug]) { done[c.slug] = { ok, at: Date.now() }; store.set("ekg-cases", done); dispatchEvent(new CustomEvent("ekg:done", { detail: { kind: "train" } })); }
      reveal(k); });
    if (prev) { const k = c.opts.findIndex(o => o[1]); reveal(prev.ok ? k : -1); }
  };
  show();
};
})();
