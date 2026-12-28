/* Scenariusze z prowadzącym: etapy, zadania, zmiany rytmu, metryki i ocena na koniec. */
(() => {
const pick = a => a[Math.floor(Math.random() * a.length)];
/* odwracalne przyczyny NZK: jak wygląda pacjent i co usuwa przyczynę */
const CAUSES = {
  hypox: { name: "Hipoksja", who: "Mężczyzna, 58 lat", slug: "sbrady", ctx: "Zakrztusił się w restauracji, siny, po chwili stracił przytomność. Brak tętna, bradykardia na monitorze.", fix: (t, d) => t === "airway" && d.vent },
  hypovol: { name: "Hipowolemia", who: "Kobieta, 34 lata", slug: "stachy", ctx: "Potrącona przez samochód, bolesny i twardy brzuch, przed zatrzymaniem blada i bardzo szybkie tętno.", fix: (t, d, a) => t === "drug" && ["nacl_500", "pwe"].includes(d.drug) && (a.flags.fl = (a.flags.fl || 0) + 1) >= 2 },
  hyperk: { name: "Hiperkaliemia", who: "Mężczyzna, 66 lat", slug: "hyperk", ctx: "Dializowany, opuścił dwie ostatnie dializy, od rana bardzo osłabiony.", fix: (t, d) => t === "drug" && d.drug === "bikarbonat" },
  hypoth: { name: "Hipotermia", who: "Mężczyzna, 25 lat", slug: "vf", ctx: "Wyciągnięty z lodowatej rzeki po ok. 30 minutach.", vit: { temp: 27.4 }, fix: (t, d) => t === "proc" && d.k === "warm" },
  tension: { name: "Odma prężna", who: "Mężczyzna, 41 lat", slug: "stachy", ctx: "Upadek z rusztowania, przed zatrzymaniem narastająca duszność i poszerzone żyły szyjne.", vit: { lung: "absent_r" }, fix: (t, d) => t === "proc" && d.k === "needle" },
  tamp: { name: "Tamponada serca", who: "Mężczyzna, 29 lat", slug: "stachy", ctx: "Rana kłuta lewej strony klatki piersiowej, poszerzone żyły szyjne.", fix: (t, d) => t === "proc" && d.k === "pericard" },
  pe: { name: "Zatorowość płucna", who: "Kobieta, 52 lata", slug: "stachy", ctx: "Trzy tygodnie po operacji kolana, nagła duszność i ból w klatce tuż przed zatrzymaniem.", fix: (t, d) => t === "proc" && d.k === "lysis" },
  toxin: { name: "Toksyny (leki trójpierścieniowe)", who: "Kobieta, 23 lata", slug: "stachy", ctx: "Obok puste opakowania amitryptyliny, list pożegnalny.", fix: (t, d) => t === "drug" && d.drug === "bikarbonat" },
};
/* zdarzenia losowe w trakcie scenariusza: co się dzieje i jak zareagować */
const EVENTS = [
  { id: "vomit", when: a => a.st.state === "arrest" || a.flags.vent, text: "Pacjent wymiotuje – treść w jamie ustnej!", opts: [
    { t: "Odessij treść i obróć głowę na bok (w NZK – krótka przerwa w uciskaniu)", ok: true, msg: "Drogi oddechowe oczyszczone, można wentylować dalej." },
    { t: "Kontynuuj wentylację workiem", ok: false, msg: "Wtłoczysz treść do płuc – ryzyko zachłyśnięcia." },
    { t: "Załóż rurkę bez odsysania", ok: false, msg: "Bez odessania nie zobaczysz wejścia do krtani." }] },
  { id: "leadoff", fx: "leadoff", text: "Na monitorze nagle płaska linia w odprowadzeniu II!", opts: [
    { t: "Sprawdź pacjenta i elektrody – popraw odłączoną", ok: true, msg: "Elektroda była odklejona. Zapis wrócił." },
    { t: "To asystolia – podaj adrenalinę", ok: false, msg: "Najpierw sprawdź pacjenta, elektrody i wzmocnienie – płaska linia bywa artefaktem." },
    { t: "Zignoruj, to na pewno artefakt", ok: false, msg: "Nie zakładaj artefaktu bez sprawdzenia pacjenta." }] },
  { id: "o2", text: "Manometr butli tlenowej pokazuje prawie zero.", opts: [
    { t: "Przełącz na zapasową butlę lub instalację tlenową karetki", ok: true, msg: "Tlen podłączony z innego źródła." },
    { t: "Zwiększ przepływ do 15 l/min", ok: false, msg: "Tlen skończy się jeszcze szybciej." },
    { t: "Zdejmij maskę, pacjent sobie poradzi", ok: false, msg: "Ryzyko niedotlenienia." }] },
  { id: "iv", text: "Wenflon wypadł – nie masz dostępu naczyniowego.", opts: [
    { t: "Nowy dostęp i.v., a jeśli się nie uda – doszpikowy (i.o.)", ok: true, msg: "Dostęp doszpikowy założony w ciągu minuty." },
    { t: "Podawaj leki dotchawiczo", ok: false, msg: "Droga dotchawicza nie jest zalecana." },
    { t: "Wstrzymaj leki do przyjazdu do szpitala", ok: false, msg: "Opóźnienie leczenia." }] },
  { id: "battery", when: a => a.st.state === "arrest", text: "Defibrylator: NISKI POZIOM BATERII.", opts: [
    { t: "Inna osoba podłącza zasilanie lub wymienia baterię, RKO trwa", ok: true, msg: "Zasilanie podłączone bez przerwy w uciskaniu." },
    { t: "Przerwij RKO, żeby wymienić baterię", ok: false, msg: "Nie przerywaj uciśnięć – zrobi to inna osoba." }] },
  { id: "family", text: "Zdenerwowany członek rodziny krzyczy i odpycha ratownika.", opts: [
    { t: "Jedna osoba spokojnie rozmawia z rodziną; przy zagrożeniu – policja, bezpieczeństwo zespołu", ok: true, msg: "Rodzina się uspokaja, zespół pracuje dalej." },
    { t: "Odpowiedz podniesionym głosem i pracuj dalej", ok: false, msg: "Eskalacja konfliktu i ryzyko dla zespołu." }] },
];
const SC = [
  { id: "stemi-vf", title: "Ból w klatce piersiowej", who: "Mężczyzna, 58 lat", start: "start",
    stages: {
      start: { slug: "stemi_inf", state: "stable", ctx: "Ból zamostkowy od 40 minut, spocony, BP 132/84.", task: "Wykonaj 12-odprowadzeniowe EKG (przycisk 12 ODPR.) i oceń zapis.",
        on: { twelve: a => { if (a.flag("ecg")) return; a.log("ok", "12 odprowadzeń", "Uniesienia ST w II, III, aVF z odbiciem w aVL: zawał ściany dolnej. Pacjent wymaga PCI."); a.later(25, "vf"); } }, after: [70, "vf"] },
      vf: { slug: "vf", state: "arrest", ctx: "Nagle traci przytomność, nie oddycha.", task: "Zatrzymanie krążenia. Defibrylacja, RKO, adrenalina i amiodaron według algorytmu.",
        on: { shock: (a, d) => { if (d.verdict !== "ok") return; const n = ++a.m.goodShocks; if ((n >= 3 && a.c.amioN >= 1 && a.m.adr && Math.random() < .7) || n >= 6) a.go("rosc"); } } },
      rosc: { slug: "stemi_inf", state: "stable", rosc: true, ctx: "Powrót krążenia, BP 98/60, SpO₂ 94%.", task: "ROSC. Wykonaj 12-odprowadzeniowe EKG – potem scenariusz się zakończy.",
        on: { twelve: a => a.finish("Pacjent z ROSC i zawałem ściany dolnej w transporcie do PCI.") }, after: [90, "__finish"] },
    } },
  { id: "svt", title: "Kołatanie serca", who: "Kobieta, 29 lat", start: "start",
    stages: {
      start: { slug: "svt", state: "stable", ctx: "Kołatanie serca od godziny, BP 118/76, bez duszności.", task: "Rozpoznaj rytm i lecz według algorytmu tachykardii (strzykawka: przygotuj lek).",
        on: { drug: (a, d) => { if (d.drug === "adenozyna" && d.verdict !== "bad" && !d.diluent && d.doseMg >= 5.4 && (d.doseMg >= 10.8 || Math.random() < .4)) a.go("done"); } }, after: [300, "__finish"] },
      done: { slug: "nsr", state: "stable", ctx: "Rytm zatokowy, pacjentka czuje ulgę.", task: "Częstoskurcz przerwany. Zapisz 12 odprowadzeń i zakończ.", after: [20, "__finish"],
        on: { twelve: a => a.finish("Częstoskurcz nadkomorowy przerwany adenozyną.") } },
    } },
  { id: "avb3", title: "Zasłabnięcie w domu", who: "Kobieta, 76 lat", start: "start",
    stages: {
      start: { slug: "avb3", state: "unstable", ctx: "Zasłabnięcie, BP 78/40, splątana, blada.", task: "Bradykardia z objawami zagrożenia życia. Działaj według algorytmu bradykardii.",
        on: { pace: (a, d) => { if (d.capture) a.go("paced"); } }, after: [200, "asys"] },
      asys: { slug: "asys", state: "arrest", ctx: "Traci przytomność, brak tętna.", task: "Asystolia! RKO i adrenalina jak najszybciej.",
        tick: a => { if (a.m.adr && a.stageCpr() >= 60) a.go("again"); } },
      again: { slug: "avb3", state: "unstable", rosc: true, ctx: "Powrót krążenia, nadal blok całkowity, BP 70/40.", task: "Ryzyko ponownej asystolii: uruchom stymulację przezskórną.",
        on: { pace: (a, d) => { if (d.capture) a.go("paced"); } } },
      paced: { slug: "paced", state: "stable", ctx: "Uchwycenie elektryczne i mechaniczne, BP 108/64.", task: "Stymulacja skuteczna. Pacjentka do transportu na stymulację przezżylną.", after: [12, "__finish"] },
    } },
  { id: "asys-vf", title: "Nagłe zatrzymanie krążenia", who: "Mężczyzna, 64 lata", start: "start",
    stages: {
      start: { slug: "asys", state: "arrest", ctx: "Znaleziony nieprzytomny, bez oddechu.", task: "Rozpocznij RKO (przycisk RKO) i podaj adrenalinę jak najszybciej.",
        tick: a => { if (a.m.adr && a.stageCpr() >= 75) { a.log("warn", "Ocena rytmu", "Zmiana rytmu na monitorze!"); a.go("vf"); } } },
      vf: { slug: "vf", state: "arrest", ctx: "Przy ocenie rytmu: migotanie komór.", task: "Rytm do defibrylacji: wyładowanie i od razu RKO.",
        on: { shock: (a, d) => { if (d.verdict === "ok" && (++a.m.goodShocks >= 2 || Math.random() < .5)) a.go("rosc"); } } },
      rosc: { slug: "nsr", state: "stable", rosc: true, ctx: "Powrót krążenia, BP 104/62.", task: "ROSC: ABCDE, 12 odprowadzeń, transport.", after: [20, "__finish"],
        on: { twelve: a => a.finish("ROSC po asystolii i migotaniu komór.") } },
    } },
  { id: "af-cv", title: "Kołatanie i wstrząs – kardiowersja", who: "Mężczyzna, 71 lat", start: "start",
    stages: {
      start: { slug: "af", state: "unstable", ctx: "Kołatanie serca od 3 godzin, BP 78/44, blady, spocony, splątany.", task: "Niestabilne migotanie przedsionków. Naklej elektrody, podaj sedację, włącz SYNC, ustaw energię i wykonaj kardiowersję.",
        on: { shock: (a, d) => { if (!d.sync) return; const n = ++a.m.cv, good = d.energy >= 200, p = (good ? .55 : .2) + (a.c.amioN ? .3 : 0); if (Math.random() < p || (n >= 4 && a.c.amioN)) a.go("done"); else a.log("warn", "Kardiowersja", n < 3 ? "Bez efektu. Oceń rytm, rozważ wyższą energię i powtórz." : "3 próby bez efektu: amiodaron 300 mg w 10–20 min, potem kolejna próba."); } } },
      done: { slug: "nsr", state: "stable", rosc: true, ctx: "Rytm zatokowy 84/min, BP 112/70, pacjent się wybudza.", task: "Kardiowersja skuteczna. Monitoruj, oceń ABCDE, 12 odprowadzeń.", after: [15, "__finish"],
        on: { twelve: a => a.finish("Migotanie przedsionków skutecznie skardiowertowane.") } },
    } },
  { id: "vt-cv", title: "Częstoskurcz z szerokimi QRS z tętnem", who: "Kobieta, 66 lat", start: "start",
    stages: {
      start: { slug: "vt", state: "unstable", ctx: "Ból w klatce, BP 82/50, zimna skóra, przytomna.", task: "VT z tętnem i objawami zagrożenia życia: kardiowersja zsynchronizowana (zacznij od 120–150 J).",
        on: { shock: (a, d) => { if (!d.sync) return; const n = ++a.m.cv; if (Math.random() < (d.energy >= 120 ? .7 : .25) + (a.c.amioN ? .2 : 0)) a.go("done"); else a.log("warn", "Kardiowersja", n < 3 ? "Bez efektu – zwiększ energię i powtórz." : "Po 3 próbach: amiodaron 300 mg w 10–20 min, potem kolejna próba."); } }, after: [240, "arrest"] },
      arrest: { slug: "vt", state: "arrest", ctx: "Traci tętno!", task: "VT bez tętna: defibrylacja bez SYNC i RKO.", on: { shock: (a, d) => { if (d.verdict === "ok" && Math.random() < .6) a.go("done"); } } },
      done: { slug: "nsr", state: "stable", rosc: true, ctx: "Rytm zatokowy, BP 108/66.", task: "Rytm opanowany. 12 odprowadzeń, szukaj przyczyny (niedokrwienie, elektrolity).", after: [15, "__finish"],
        on: { twelve: a => a.finish("Częstoskurcz komorowy z tętnem przerwany kardiowersją.") } },
    } },
  /* ---------- stany nagłe niekardiologiczne (ocena ABCDE w podsumowaniu) ---------- */
  { id: "anaph", title: "Duszność po jedzeniu", who: "Mężczyzna, 34 lata", abcde: true, kg: 82, age: 34, start: "start",
    stages: {
      start: { slug: "stachy", state: "unstable", cond: "anaph", ctx: "Duszność, obrzęk warg, pokrzywka, BP 76/40.", task: "Oceń ABCDE i lecz anafilaksję. Jaki lek pierwszego rzutu i jaka droga podania?",
        on: { drug: (a, d) => { if (d.drug === "adrenalina" && d.verdict === "ok") a.go("better"); } }, after: [210, "arrest"] },
      better: { slug: "stachy", state: "stable", ctx: "Świsty mniejsze, BP 104/64, SpO₂ 95%.", vit: { sbp: 104, dia: 64, spo2: 95, lung: "normal", rash: true, gcs: { e: 4, v: 5, m: 6 } }, task: "Poprawa po adrenalinie. Płyny, leki drugiego rzutu, transport (ryzyko nawrotu).", after: [45, "__finish"] },
      arrest: { slug: "stachy", state: "arrest", ctx: "Traci przytomność – brak tętna (PEA).", task: "Zatrzymanie krążenia w anafilaksji: RKO, adrenalina 1 mg i.v., płyny.",
        tick: a => { if (a.m.adr && a.stageCpr() >= 60) a.go("rosc"); } },
      rosc: { slug: "stachy", state: "unstable", rosc: true, ctx: "Powrót krążenia, BP 84/50.", task: "ROSC. Kontynuuj leczenie anafilaksji, transport.", after: [25, "__finish"] },
    } },
  { id: "hypo", title: "Nieprzytomny cukrzyk", who: "Mężczyzna, 41 lat", abcde: true, kg: 78, age: 41, start: "start",
    stages: {
      start: { slug: "stachy", state: "stable", cond: "hypo", ctx: "Nieprzytomny na kanapie, spocony. Żona wezwała pomoc.", task: "Oceń ABCDE (pamiętaj o glikemii w D) i lecz przyczynę.",
        on: { drug: (a, d) => { if ((d.drug === "glukoza20" || d.drug === "glukagon") && d.verdict === "ok") a.go("better"); } } },
      better: { slug: "nsr", state: "stable", ctx: "Wybudza się, odpowiada logicznie.", task: "Pacjent przytomny. Zmierz glikemię ponownie, podaj węglowodany doustnie.", after: [40, "__finish"] },
    } },
  { id: "opioid", title: "Nieprzytomny na klatce schodowej", who: "Mężczyzna, 27 lat", abcde: true, kg: 70, age: 27, start: "start",
    stages: {
      start: { slug: "sbrady", state: "stable", cond: "opioid", ctx: "Nieprzytomny, oddycha rzadko, chrapie. Obok strzykawka.", task: "Udrożnij drogi oddechowe, wspomóż oddech, podaj odtrutkę.",
        on: { drug: (a, d) => { if (d.drug === "nalokson" && d.verdict === "ok") a.go("better"); } },
        tick: a => { if (a.stT > 150 && !a.flags.vent) a.go("arrest"); }, },
      arrest: { slug: "asys", state: "arrest", ctx: "Niedotlenienie – zatrzymanie krążenia (asystolia).", task: "RKO, wentylacja, adrenalina 1 mg; nalokson nie pomoże w zatrzymaniu.",
        tick: a => { if (a.m.adr && a.stageCpr() >= 75) a.go("rosc"); } },
      better: { slug: "nsr", state: "stable", ctx: "Oddycha 14/min, otwiera oczy.", task: "Obserwuj: nalokson działa krócej niż opioid. Transport.", after: [35, "__finish"] },
      rosc: { slug: "sbrady", state: "unstable", rosc: true, ctx: "Powrót krążenia, nadal bez własnego oddechu.", task: "ROSC: wentyluj, podaj nalokson, transport.", after: [25, "__finish"] },
    } },
  { id: "asthma", title: "Atak astmy", who: "Kobieta, 24 lata", abcde: true, kg: 60, age: 24, start: "start",
    stages: {
      start: { slug: "stachy", state: "stable", cond: "asthma", ctx: "Siedzi pochylona, mówi pojedynczymi słowami.", task: "Oceń ABCDE, podaj tlen i leki rozszerzające oskrzela (nebulizacja).",
        on: { drug: (a, d) => { if (d.drug === "salbutamol_neb" && d.verdict === "ok") a.go("better"); } } },
      better: { slug: "stachy", state: "stable", ctx: "Mówi pełnymi zdaniami, SpO₂ 94%.", task: "Poprawa. Steryd, kolejna nebulizacja w razie potrzeby, transport.", after: [40, "__finish"] },
    } },
  { id: "edema", title: "Duszność w nocy", who: "Mężczyzna, 78 lat", abcde: true, kg: 88, age: 78, start: "start",
    stages: {
      start: { slug: "af", state: "stable", cond: "edema", ctx: "Siedzi na brzegu łóżka, różowa pienista plwocina, BP 172/98.", task: "Oceń ABCDE (osłuchaj płuca!) i lecz obrzęk płuc.",
        on: { drug: (a, d) => { if (d.drug === "nitro" && d.verdict === "ok") a.flags.nitro = true; if (d.drug === "furosemid" && d.verdict === "ok") a.flags.furo = true; if (a.flags.nitro && (a.flags.furo || a.stT > 60)) a.go("better"); } } },
      better: { slug: "af", state: "stable", ctx: "Mniejsza duszność, BP 138/84, SpO₂ 93%.", vit: { sbp: 138, dia: 84, spo2: 93, lung: "crackles", rr: 22 }, task: "Poprawa. Pozycja siedząca, tlen, transport.", after: [35, "__finish"] },
    } },
  { id: "seizure", title: "Drgawki w sklepie", who: "Mężczyzna, 35 lat", abcde: true, kg: 80, age: 35, start: "start",
    stages: {
      start: { slug: "stachy", state: "stable", cond: "seizure", ctx: "Uogólnione drgawki od 6 minut.", task: "Zabezpiecz pacjenta, podaj lek przeciwdrgawkowy, zmierz glikemię.",
        on: { drug: (a, d) => { if (["midazolam", "diazepam", "klonazepam"].includes(d.drug) && d.verdict === "ok") a.go("better"); } } },
      better: { slug: "nsr", state: "stable", ctx: "Drgawki ustały, pacjent senny.", vit: { seizing: false, gcs: { e: 3, v: 3, m: 5 } }, task: "Ułożenie bezpieczne, tlen, glikemia, monitorowanie oddechu.", after: [40, "__finish"] },
    } },
  { id: "bleed", title: "Wypadek motocyklowy", who: "Mężczyzna, 22 lata", abcde: true, kg: 75, age: 22, start: "start",
    stages: {
      start: { slug: "stachy", state: "unstable", cond: "bleed", ctx: "Rana uda, obfite krwawienie, BP 82/48, blady.", task: "Zatamuj krwotok (opaska uciskowa na udzie), kwas traneksamowy, płyny do BP ok. 80–90.",
        on: { tq: a => a.flags.tq = true, drug: (a, d) => { if (d.drug === "traneksamowy") a.flags.txa = true; if (a.flags.tq && a.flags.txa) a.go("better"); } },
        tick: a => { if (a.flags.tq && a.flags.txa) a.go("better"); }, after: [240, "__finish"] },
      better: { slug: "stachy", state: "stable", ctx: "Krwawienie zatrzymane, BP 92/56.", vit: { sbp: 92, dia: 56, perf: "good" }, task: "Transport do centrum urazowego, zapisz godzinę opaski.", after: [30, "__finish"] },
    } },
  /* ---------- NZK z ukrytą odwracalną przyczyną (losowana przy starcie) ---------- */
  { id: "nzk-4h4t", title: "NZK – znajdź przyczynę (4H/4T)", who: "Dorosły, przyczyna losowa", make: () => {
    const k = pick(Object.keys(CAUSES)), c = CAUSES[k], hyp = k === "hypoth";
    return { cause: k, who: c.who, start: "start", stages: {
      start: { slug: c.slug, state: "arrest", ctx: c.ctx, vit: { cause: k, ...(c.vit || {}) },
        task: "Zatrzymanie krążenia. Prowadź RKO i ALS, a równolegle szukaj odwracalnej przyczyny: wywiad, osłuchiwanie, glikemia, temperatura, USG. Zgłoś przyczynę i ją usuń.",
        on: { any: (a, t, d) => {
          if (!a.flags.fixed && c.fix(t, d, a)) { a.flags.fixed = true; a.m.causeFixed = true; a.fixAt = a.stageCpr(); a.log("ok", "Przyczyna", `Usunięta odwracalna przyczyna: ${c.name.toLowerCase()}. Kontynuuj RKO.`); }
          if (hyp && t === "shock" && d.verdict === "ok") { const n = a.m.shocksH = (a.m.shocksH || 0) + 1;
            if (!a.flags.fixed && n === 4) a.log("warn", "Hipotermia", "Poniżej 30 °C najwyżej 3 defibrylacje – kolejne dopiero po ogrzaniu. Adrenalinę wstrzymaj."), a.m.warn++;
            if (a.flags.fixed && Math.random() < .7) a.go("rosc"); }
        } },
        tick: a => { if (!hyp && a.flags.fixed && a.m.adr && a.stageCpr() - a.fixAt >= 30) a.go("rosc"); } },
      rosc: { slug: hyp ? "sbrady" : "stachy", state: "unstable", rosc: true, ctx: "Powrót spontanicznego krążenia.", vit: { cause: null }, task: "ROSC. ABCDE, 12 odprowadzeń, leczenie przyczyny, transport.", after: [25, "__finish"],
        on: { twelve: a => a.finish(`Przyczyna: ${c.name}.`) } },
    } };
  } },
  /* ---------- kolejne stany nagłe: decyzje do kliknięcia w zadaniu ---------- */
  { id: "stroke", title: "Nagłe zaburzenia mowy", who: "Kobieta, 67 lat", abcde: true, kg: 72, age: 67, start: "start",
    sample: { S: "Od 50 minut bełkotliwa mowa, opadający kącik ust, słabość prawej ręki.", A: "Brak.", M: "Leki na nadciśnienie.", P: "Nadciśnienie, migotanie przedsionków (nie bierze leków).", L: "Śniadanie 3 h temu.", E: "Objawy zauważył mąż przy stole, dokładna godzina znana." },
    stages: { start: { slug: "af", state: "stable", ctx: "Opadający prawy kącik ust, niedowład prawej ręki, mowa niewyraźna. BP 178/96.", vit: { sbp: 178, dia: 96, gcs: { e: 4, v: 4, m: 6 } }, needs: ["glu", "sample"],
      task: "Oceń ABCDE, zmierz glikemię, zbierz wywiad (godzina zachorowania!) i podejmij decyzje.", next: "done",
      choices: [
        { id: "fast", label: "Skala FAST: twarz, ręka, mowa – dodatnia", ok: true, msg: "FAST dodatni – podejrzenie udaru." },
        { id: "time", label: "Ustal dokładną godzinę zachorowania", ok: true, msg: "Objawy od 50 min – pacjentka w oknie terapeutycznym." },
        { id: "center", label: "Transport do centrum udarowego z powiadomieniem", ok: true, msg: "Powiadomienie i transport do ośrodka z trombektomią / trombolizą." },
        { id: "bp", label: "Szybko obniż ciśnienie do 120/80", ok: false, msg: "Nie obniża się rutynowo ciśnienia w udarze w terenie – pogarsza perfuzję mózgu." },
        { id: "asa", label: "Podaj kwas acetylosalicylowy", ok: false, msg: "Nie podawaj ASA przed wykluczeniem krwotoku w tomografii." },
      ] },
      done: { slug: "af", state: "stable", ctx: "W drodze do centrum udarowego.", task: "Monitoruj, glikemia i ciśnienie, przekaż godzinę zachorowania.", after: [20, "__finish"] } } },
  { id: "tbi", title: "Uraz głowy po upadku", who: "Mężczyzna, 52 lata", abcde: true, kg: 84, age: 52, start: "start",
    stages: { start: { slug: "sbrady", state: "stable", ctx: "Upadek ze schodów, wymiotował, coraz bardziej senny. BP 172/90.", vit: { sbp: 172, dia: 90, rr: 10, spo2: 92, gcs: { e: 2, v: 2, m: 5 }, pupils: "unequal" }, needs: ["gcs"],
      task: "Oceń ABCDE i GCS, zabezpiecz drogi oddechowe i podejmij decyzje (bradykardia + nadciśnienie = triada Cushinga).", next: "done",
      choices: [
        { id: "spine", label: "Stabilizacja kręgosłupa szyjnego", ok: true, msg: "Stabilizacja – uraz mechanizmem upadku." },
        { id: "head", label: "Uniesienie głowy ok. 30°, głowa w osi", ok: true, msg: "Poprawia odpływ żylny z mózgu." },
        { id: "nohypo", label: "Unikaj hipoksji i hipotensji (SpO₂ ≥ 94%, skurczowe ≥ 110)", ok: true, msg: "Wtórne uszkodzenie mózgu – najważniejsze w terenie." },
        { id: "trauma", label: "Transport do szpitala z neurochirurgią", ok: true, msg: "Nierówne źrenice, GCS 9 – pilna tomografia i neurochirurgia." },
        { id: "sedate", label: "Głęboka sedacja bez zabezpieczenia oddechu", ok: false, msg: "Ryzyko bezdechu i hipoksji." },
      ] },
      done: { slug: "sbrady", state: "stable", ctx: "Transport, GCS monitorowany co 5 min.", task: "Kontroluj GCS, źrenice, ciśnienie i SpO₂.", after: [20, "__finish"] } } },
  { id: "burn", title: "Oparzenie w kuchni", who: "Mężczyzna, 38 lat", abcde: true, kg: 80, age: 38, start: "start",
    stages: { start: { slug: "stachy", state: "stable", ctx: "Oparzenie wrzącym olejem: cała prawa ręka i przód tułowia, pęcherze, silny ból.", vit: { sbp: 132, dia: 80, spo2: 97 },
      task: "Oceń ABCDE, oszacuj powierzchnię oparzenia (reguła dziewiątek) i podejmij decyzje.", next: "done",
      choices: [
        { id: "cool", label: "Chłodzenie letnią wodą 10–20 min", ok: true, msg: "Chłodzenie ogranicza głębokość oparzenia." },
        { id: "tbsa", label: "Powierzchnia ok. 27% (ręka 9% + przód tułowia 18%)", ok: true, msg: "Dobrze: 9% + 18% = 27% TBSA." },
        { id: "fluids", label: "Płyny i.v. (oparzenie ponad 15–20%)", ok: true, msg: "Płyny zbilansowane, dalej wg Parkland w szpitalu." },
        { id: "pain", label: "Leczenie przeciwbólowe (np. fentanyl, morfina)", ok: true, msg: "Silny ból – opioid i.v. wg protokołu." },
        { id: "ice", label: "Lód bezpośrednio na ranę", ok: false, msg: "Lód pogłębia uszkodzenie i wychładza." },
        { id: "blisters", label: "Przebij pęcherze", ok: false, msg: "Nie przebijaj pęcherzy – ryzyko zakażenia." },
      ] },
      done: { slug: "stachy", state: "stable", ctx: "Rany osłonięte, pacjent ogrzany.", task: "Unikaj wychłodzenia, transport do centrum leczenia oparzeń.", after: [20, "__finish"] } } },
  { id: "birth", title: "Poród w domu", who: "Kobieta, 31 lat, 39. tydzień", abcde: false, kg: 74, age: 31, start: "start",
    stages: { start: { slug: "stachy", state: "stable", ctx: "Skurcze co 2 minuty, parcie, widoczna główka.", vit: { sbp: 124, dia: 78 },
      task: "Poród postępuje – podejmij właściwe decyzje przy porodzie i po nim.", next: "done",
      choices: [
        { id: "prep", label: "Przygotuj zestaw porodowy, ciepłe ręczniki, ogrzej pomieszczenie", ok: true, msg: "Przygotowanie i ciepło dla noworodka." },
        { id: "head", label: "Kontroluj wyrzynanie główki, chroń krocze", ok: true, msg: "Powolne, kontrolowane wyrzynanie." },
        { id: "dry", label: "Osusz i ogrzej noworodka, oceń oddech i napięcie", ok: true, msg: "Noworodek krzyczy, różowieje." },
        { id: "cord", label: "Zaciśnij pępowinę po ok. 1 minucie", ok: true, msg: "Opóźnione zaciśnięcie pępowiny." },
        { id: "pull", label: "Pociągnij za pępowinę, żeby szybciej urodzić łożysko", ok: false, msg: "Nie ciągnij za pępowinę – ryzyko wynicowania macicy i krwotoku." },
        { id: "push", label: "Każ przestać przeć i zamknij nogi", ok: false, msg: "Nie hamuje się postępującego porodu." },
      ] },
      done: { slug: "nsr", state: "stable", ctx: "Urodził się zdrowy noworodek, łożysko w drodze.", task: "Kontroluj krwawienie (masaż macicy), ciepło matki i dziecka, transport.", after: [20, "__finish"] } } },
  { id: "hypoth-p", title: "Wychłodzony bezdomny", who: "Mężczyzna, 60 lat", abcde: true, kg: 66, age: 60, start: "start",
    stages: { start: { slug: "hypoth", state: "stable", ctx: "Znaleziony na przystanku w nocy, -8 °C, senny, drżenie ustało.", vit: { temp: 29.8, rr: 8, sbp: 92, dia: 58, gcs: { e: 2, v: 3, m: 5 } }, needs: ["temp"],
      task: "Oceń ABCDE (zmierz temperaturę!) i podejmij decyzje.", next: "done",
      choices: [
        { id: "gentle", label: "Delikatne przenoszenie w pozycji leżącej", ok: true, msg: "Gwałtowne ruchy mogą wywołać VF." },
        { id: "insul", label: "Zdejmij mokre ubranie, izolacja, ciepłe okrycia", ok: true, msg: "Bierne i czynne ogrzewanie zewnętrzne." },
        { id: "warmiv", label: "Ogrzane płyny i.v.", ok: true, msg: "Płyny ogrzane do 38–42 °C." },
        { id: "ecmo", label: "Transport do ośrodka z ECMO", ok: true, msg: "Hipotermia poniżej 30 °C z niestabilnością – ośrodek z ECMO." },
        { id: "rub", label: "Rozcieranie kończyn i gorąca kąpiel", ok: false, msg: "Rozcieranie i gwałtowne ogrzewanie kończyn grozi spadkiem temperatury wewnętrznej (afterdrop)." },
        { id: "walk", label: "Pacjent idzie sam do karetki", ok: false, msg: "Wysiłek grozi zaburzeniami rytmu – tylko na noszach." },
      ] },
      done: { slug: "hypoth", state: "stable", ctx: "W karetce, ogrzewanie trwa.", task: "Monitoruj rytm – ryzyko VF. Transport.", after: [20, "__finish"] } } },
  { id: "sepsis", title: "Gorączka i splątanie", who: "Kobieta, 74 lata", abcde: true, kg: 64, age: 74, start: "start",
    stages: { start: { slug: "stachy", state: "unstable", ctx: "Od 2 dni gorączka i pieczenie przy oddawaniu moczu, dziś splątana. BP 84/46.", vit: { temp: 39.4, sbp: 84, dia: 46, rr: 26, spo2: 91, perf: "poor", gcs: { e: 3, v: 4, m: 6 } }, needs: ["temp", "bp"],
      task: "Oceń ABCDE (temperatura, ciśnienie) i podejmij decyzje – podejrzenie sepsy.", next: "done",
      choices: [
        { id: "qsofa", label: "qSOFA: oddech ≥ 22, splątanie, skurczowe ≤ 100 – 3 pkt", ok: true, msg: "qSOFA 3/3 – wysokie ryzyko, podejrzenie sepsy." },
        { id: "o2", label: "Tlen do SpO₂ 94–98%", ok: true, msg: "Tlenoterapia." },
        { id: "fluids", label: "Płyny zbilansowane 500 ml i ponowna ocena", ok: true, msg: "Bolus płynów, ocena odpowiedzi." },
        { id: "notify", label: "Powiadom SOR: antybiotyk w ciągu godziny", ok: true, msg: "Szybkie posiewy i antybiotyk w szpitalu." },
        { id: "antipyr", label: "Tylko paracetamol i obserwacja w domu", ok: false, msg: "Sepsa z hipotensją wymaga leczenia szpitalnego." },
      ] },
      done: { slug: "stachy", state: "unstable", ctx: "Po płynach BP 96/58, nadal splątana.", vit: { sbp: 96, dia: 58 }, task: "Transport na SOR, monitorowanie.", after: [20, "__finish"] } } },
  { id: "nls", title: "Noworodek nie oddycha", who: "Noworodek, 39. tydzień, 3,4 kg", abcde: false, kg: 3.4, age: 0, start: "start",
    stages: { start: { slug: "brady_neo", state: "unstable", ctx: "Urodził się przed chwilą w domu: wiotki, nie oddycha, sinawy.", task: "Resuscytacja noworodka (NLS): podejmij kolejne decyzje.", next: "vent",
      choices: [
        { id: "dry", label: "Osusz, ogrzej, zdejmij mokry ręcznik, uruchom zegar", ok: true, msg: "Noworodek osuszony i okryty." },
        { id: "airway", label: "Głowa w pozycji neutralnej, udrożnij drogi oddechowe", ok: true, msg: "Drogi oddechowe drożne." },
        { id: "inflate", label: "5 oddechów rozprężających po 2–3 s, powietrzem", ok: true, msg: "Klatka piersiowa się unosi." },
        { id: "cpr152", label: "Od razu uciśnięcia 15:2", ok: false, msg: "U noworodka najpierw wentylacja – bradykardia wynika z niedotlenienia." },
        { id: "o2", label: "Od początku 100% tlenu", ok: false, msg: "U donoszonych zaczyna się od powietrza (21%), tlen zwiększa się według SpO₂." },
        { id: "slap", label: "Odwróć do góry nogami i klepnij w plecy", ok: false, msg: "Nie stosuje się – ryzyko urazu, bez korzyści." },
      ] },
      vent: { slug: "brady_neo", state: "unstable", ctx: "Klatka się unosi, HR nadal ok. 70/min.", task: "Wentylujesz 30/min. Co dalej?", next: "better",
        choices: [
          { id: "hr", label: "Oceniaj HR co 30 s (stetoskop, EKG, pulsoksymetr)", ok: true, msg: "HR rośnie powoli." },
          { id: "keep", label: "Kontynuuj skuteczną wentylację – HR powyżej 60/min", ok: true, msg: "Po 30 s HR 110/min, zaczyna oddychać." },
          { id: "adr", label: "Podaj adrenalinę przed uciśnięciami", ok: false, msg: "Adrenalina dopiero przy HR poniżej 60/min mimo wentylacji i uciśnięć." },
        ] },
      better: { slug: "nsr_inf", state: "stable", ctx: "Noworodek różowieje, płacze, HR 140/min.", vit: { kg: 3.4, age: 0, spo2: 88, rr: 44, sbp: 70, dia: 40, perf: "good" }, task: "Ogrzewanie, obserwacja, kontakt skóra do skóry z matką, transport.", after: [20, "__finish"] } } },
  { id: "polytrauma", title: "Upadek z rusztowania – uraz wielonarządowy", who: "Mężczyzna, 44 lata", abcde: true, kg: 86, age: 44, start: "start",
    stages: { start: { slug: "stachy", state: "unstable", ctx: "Upadek z 6 m na stalowe pręty: rana klatki piersiowej po prawej z zasysaniem powietrza, ból miednicy i karku. BP 84/52.",
      vit: { sbp: 84, dia: 52, spo2: 90, rr: 28, perf: "poor", lung: "absent_r", gcs: { e: 4, v: 4, m: 6 }, trauma: { spine: true, pelvis: true, chest: true } },
      task: "Uraz wielonarządowy: zaopatrz po kolei (cABCDE) i unieruchom do transportu – karta „Sprzęt” → Unieruchomienie. Rozważ dostęp i.o. i kwas traneksamowy.", equip: ["chestseal", "pelvis", "vacuum"], next: "better" },
      better: { slug: "stachy", state: "unstable", ctx: "Zaopatrzony i unieruchomiony, SpO₂ 94%, BP 92/58.", vit: { spo2: 94, sbp: 92, dia: 58 }, task: "Transport do centrum urazowego: tlen, płyny do BP ok. 80–90, kwas traneksamowy, ogrzewanie.", after: [30, "__finish"] } } },
  /* ---------- dzieci (dawki i energia na kg) ---------- */
  { id: "peds-arrest", title: "Dziecko po podtopieniu – NZK", who: "Chłopiec, 6 lat, 20 kg", abcde: false, kg: 20, age: 6, start: "start",
    stages: {
      start: { slug: "asys", state: "arrest", ctx: "Wyciągnięty z wody, nie oddycha.", task: "U dzieci najpierw 5 oddechów ratowniczych (worek z maską), potem RKO 15:2. Adrenalina 10 µg/kg.",
        tick: a => { if (a.m.adr && a.stageCpr() >= 60) { a.log("warn", "Ocena rytmu", "Zmiana rytmu!"); a.go("vf"); } } },
      vf: { slug: "vf", state: "arrest", ctx: "Migotanie komór.", task: "Defibrylacja 4 J/kg (≈ 80 J) i od razu RKO.",
        on: { shock: (a, d) => { if (d.verdict === "ok" && (++a.m.goodShocks >= 2 || Math.random() < .5)) a.go("rosc"); } } },
      rosc: { slug: "stachy", state: "stable", rosc: true, ctx: "Powrót krążenia.", task: "ROSC: tlen do SpO₂ 94–98%, unikaj hipertermii, transport.", after: [25, "__finish"] },
    } },
  { id: "peds-svt", title: "Dziecko z kołataniem serca", who: "Dziewczynka, 4 lata, 16 kg", abcde: false, kg: 16, age: 4, start: "start",
    stages: {
      start: { slug: "svt", state: "stable", ctx: "Blada, niespokojna, tętno bardzo szybkie, BP 96/60.", task: "Próby wagalne, potem adenozyna 0,1 mg/kg (≈ 1,6 mg), kolejna 0,2 mg/kg.",
        on: { drug: (a, d) => { if (d.drug === "adenozyna" && d.verdict === "ok" && (d.to === "nsr" || Math.random() < .5)) a.go("done"); } } },
      done: { slug: "nsr", state: "stable", ctx: "Rytm zatokowy 110/min.", task: "Monitoruj, 12 odprowadzeń, transport.", after: [25, "__finish"] },
    } },
  { id: "tdp", title: "Omdlenia u pacjentki z długim QT", who: "Kobieta, 45 lat", start: "start",
    stages: {
      start: { slug: "tdp", state: "unstable", ctx: "Nawracające omdlenia, przyjmuje leki wydłużające QT.", task: "Polimorficzny częstoskurcz z tętnem. Jaki lek? Przygotuj go w strzykawce.",
        on: { drug: (a, d) => { if (d.drug === "magnez" && d.verdict === "ok") a.go("done"); } }, after: [100, "arrest"] },
      arrest: { slug: "tdp", state: "arrest", ctx: "Traci tętno.", task: "Brak tętna: defibrylacja bez synchronizacji, RKO.",
        on: { shock: (a, d) => { if (d.verdict === "ok") a.go("done"); }, drug: (a, d) => { if (d.drug === "magnez" && d.verdict === "ok" && Math.random() < .5) a.go("done"); } } },
      done: { slug: "nsr", state: "stable", rosc: true, ctx: "Rytm zatokowy, QT wydłużony.", task: "Torsades ustąpiły. Wyrównaj elektrolity, odstaw leki wydłużające QT.", after: [15, "__finish"] },
    } },
];

class Runner {
  constructor(api) { this.api = api; this.sc = null; }
  get active() { return !!this.sc && !this.done; }
  start(id) {
    let sc = SC.find(s => s.id === id); if (!sc) return; if (sc.make) sc = { ...sc, ...sc.make() };
    this.sc = sc; this.done = false; this.t = 0; this.st = null; this.flags = {}; this.timers = [];
    this.stId = undefined; this.evN = 0; this.curEv = null; this.nextEv = 40 + Math.floor(Math.random() * 40); this.m = { ev: { n: 0, ok: 0 }, causeSaid: null, causeFixed: false, abc: new Set(), cv: 0, goodShocks: 0, adr: false, bad: 0, warn: 0, arrestS: 0, cprS: 0, vfStart: null, firstShock: null, arrestStart: null, nonShockStart: null, firstAdr: null, errors: [], good: new Set() };
    this.api.log("info", "Scenariusz", `${sc.title}. ${sc.who}.`);
    this.go(sc.start);
  }
  stop() { this.sc = null; this.done = true; this.api.task(null); if (this.api.event) this.api.event(null); }
  /* reakcja na zdarzenie losowe: zwraca wybraną opcję */
  resolveEv(i) {
    const e = this.curEv; if (!e) return null; const o = e.opts[i]; if (!o || e.tried.includes(i)) return null; e.tried.push(i);
    if (o.ok) { this.m.good.add("event:" + e.id); if (!e.late) this.m.ev.ok++; this.curEv = null; if (e.fx && this.api.fx) this.api.fx(e.fx, false); }
    else { this.m.bad++; this.m.errors.push(o.t); }
    return o;
  }
  go(id) {
    if (id === "__finish") return this.finish();
    const prev = this.stId, s = this.sc.stages[id]; this.stId = id; this.st = s; this.stT = 0; this.stCpr = 0; this.timers = this.timers.filter(x => x.keep);
    if (id === "__induced") return;
    this.api.setRhythm(s.slug, s.state, { ctx: s.ctx, rosc: s.rosc, cond: s.cond, vit: s.vit, kg: this.sc.kg, age: this.sc.age, sample: this.sc.sample, fresh: prev === undefined });
    this.api.task(s.task, `${this.sc.who}. ${s.ctx}`, s.choices ? s.choices.map(c => ({ id: c.id, label: c.label })) : null);
    if (s.state === "arrest" && this.m.arrestStart === null) this.m.arrestStart = this.t;
    if (s.slug === "vf" || s.slug === "tdp" && s.state === "arrest") { if (this.m.vfStart === null) this.m.vfStart = this.t; }
    if (s.state === "arrest" && !["vf", "vt", "tdp"].includes(s.slug) && this.m.nonShockStart === null) this.m.nonShockStart = this.t;
    void prev;
  }
  /* błędne wyładowanie u pacjenta z tętnem: VF, a po skutecznej defibrylacji powrót do etapu */
  induce() {
    this.back = this.stId; this.st = { slug: "vf", state: "arrest", task: "Twoje wyładowanie wywołało migotanie komór! Defibryluj bez SYNC i rozpocznij RKO." };
    this.stId = "__induced"; this.stT = 0; this.stCpr = 0; if (this.m.vfStart === null) this.m.vfStart = this.t; if (this.m.arrestStart === null) this.m.arrestStart = this.t;
    this.api.task(this.st.task, "Zatrzymanie krążenia po wyładowaniu.");
  }
  flag(k) { const had = this.flags[k]; this.flags[k] = true; return had; }
  later(s, stage) { this.timers.push({ at: this.t + s, stage }); }
  stageCpr() { return this.stCpr; }
  log(v, what, msg) { this.api.log(v, what, msg); }
  get c() { return this.api.counts(); }
  ev(type, d = {}) {
    if (!this.active) return;
    if (type === "abcde") this.m.abc.add(d.k);
    /* dobre działania (każde liczone raz): bez uwag, a zgłoszona przyczyna musi być trafna */
    if ((!d.verdict || d.verdict === "ok") && (type !== "cause" || d.k === this.sc.cause)) this.m.good.add(`${type}:${d.k || d.id || d.drug || ""}`);
    if (type === "airway" && d.vent) this.flags.vent = true;
    if (d.verdict === "bad") { this.m.bad++; this.m.errors.push(d.what || type); } else if (d.verdict === "warn") this.m.warn++;
    if (type === "shock" && d.verdict === "ok" && this.st.state === "arrest" && this.m.firstShock === null && this.m.vfStart !== null) this.m.firstShock = this.t - this.m.vfStart;
    if (type === "drug" && d.drug === "adrenalina" && (d.verdict === "ok" || d.adr)) { this.m.adr = true; if (this.m.firstAdr === null && this.m.nonShockStart !== null) this.m.firstAdr = this.t - this.m.nonShockStart; }
    if (type === "shock" && d.verdict === "bad" && this.st.state !== "arrest") { this.induce(); return "vf"; }
    if (this.stId === "__induced" && type === "shock" && d.verdict === "ok") { if (Math.random() < .7) { this.log("ok", "ROSC", "Defibrylacja skuteczna – wraca rytm sprzed wyładowania."); this.go(this.back); } return; }
    if (type === "cause") this.m.causeSaid = d.k;
    if (type === "equip" && d.verdict === "ok") this.flags["e_" + d.k] = true;
    if (this.st.equip && this.st.next && this.st.equip.every(k => this.flags["e_" + k])) { const nx = this.st.next; this.st = { ...this.st, next: null }; this.log("ok", "Zaopatrzenie", "Pacjent zaopatrzony i unieruchomiony do transportu."); this.go(nx); return; }
    this.flags["ev_" + type] = true;
    if (type === "choice" && this.st.choices) { const c = this.st.choices.find(x => x.id === d.id); if (c) { if (c.ok) this.flags["c_" + c.id] = true; } }
    if (this.st.choices && this.st.next && this.st.choices.every(c => !c.ok || this.flags["c_" + c.id]) && (this.st.needs || []).every(n => this.flags["ev_" + n])) { const nx = this.st.next; this.st = { ...this.st, next: null }; this.go(nx); return; }
    const any = this.st.on && this.st.on.any; if (any) any(this, type, d);
    const h = this.st.on && this.st.on[type]; if (h) h(this, d);
  }
  tick(cpr) {
    if (!this.active) return; this.t++; this.stT++;
    if (this.st.state === "arrest") { this.m.arrestS++; if (cpr) { this.m.cprS++; this.stCpr++; } }
    if (this.st.tick) this.st.tick(this);
    if (this.api.eventsOn && this.api.eventsOn() && !this.curEv && this.evN < 3 && this.t >= this.nextEv && this.stId !== "__induced") {
      const pool = EVENTS.filter(e => !e.when || e.when(this)); this.nextEv = this.t + 60 + Math.floor(Math.random() * 60);
      if (pool.length) { const e = pool[Math.floor(Math.random() * pool.length)]; this.curEv = { ...e, at: this.t, tried: [] }; this.evN++; this.m.ev.n++; if (e.fx && this.api.fx) this.api.fx(e.fx, true); this.api.event(this.curEv); }
    }
    if (this.curEv && !this.curEv.late && this.t - this.curEv.at > 30) { this.curEv.late = true; this.m.warn++; this.log("warn", "Zdarzenie", "Ponad 30 s bez reakcji na zdarzenie."); }
    if (this.st.after && this.stT >= this.st.after[0]) { const nx = this.st.after[1]; this.st = { ...this.st, after: null }; if (nx !== "__finish") this.log("warn", "Zmiana stanu", "Stan pacjenta się zmienia."); this.go(nx); return; }
    const due = this.timers.find(x => this.t >= x.at); if (due) { this.timers = this.timers.filter(x => x !== due); this.go(due.stage); }
  }
  finish(note) {
    if (this.done) return; this.done = true; const m = this.m; if (this.curEv && this.curEv.fx && this.api.fx) this.api.fx(this.curEv.fx, false); this.curEv = null; if (this.api.event) this.api.event(null);
    let score = 100, fin = true; const rows = [], good = m.good.size + (m.cprS ? 1 : 0);
    rows.push(["Czas scenariusza", `${Math.floor(this.t / 60)} min ${this.t % 60} s`, null]);
    rows.push(["Błędy / uwagi", `${m.bad} / ${m.warn}`, m.bad ? "bad" : m.warn ? "warn" : good ? "ok" : null]); score -= m.bad * 10 + m.warn * 4;
    if (m.arrestS) { const f = Math.round(100 * m.cprS / m.arrestS); rows.push(["Uciskanie w czasie zatrzymania krążenia", `${f}% (cel: ponad 80%)`, f >= 80 ? "ok" : f >= 60 ? "warn" : "bad"]); if (f < 80) score -= f < 60 ? 15 : 7; }
    if (m.vfStart !== null) { const v = m.firstShock; rows.push(["Pierwsze skuteczne wyładowanie w VF", v === null ? "brak" : `po ${v} s`, v === null ? "bad" : v <= 60 ? "ok" : v <= 120 ? "warn" : "bad"]); if (v === null || v > 60) score -= v === null || v > 120 ? 15 : 6; }
    if (m.nonShockStart !== null) { const v = m.firstAdr; rows.push(["Adrenalina w rytmie niedefibrylacyjnym", v === null ? "nie podano" : `po ${v} s`, v === null ? "bad" : v <= 180 ? "ok" : "warn"]); if (v === null || v > 180) score -= v === null ? 15 : 6; }
    if (this.sc.cause) { const ok = this.m.causeSaid === this.sc.cause; rows.push(["Rozpoznana przyczyna", ok ? CAUSES[this.sc.cause].name : `nie (było: ${CAUSES[this.sc.cause].name}${this.m.causeSaid ? `, zgłoszono: ${CAUSES[this.m.causeSaid] ? CAUSES[this.m.causeSaid].name : this.m.causeSaid}` : ""})`, ok ? "ok" : "bad"]); if (!ok) score -= 15;
      rows.push(["Przyczyna usunięta", this.m.causeFixed ? "tak" : "nie", this.m.causeFixed ? "ok" : "bad"]); if (!this.m.causeFixed) score -= 20; }
    if (this.st && this.sc.stages && Object.values(this.sc.stages).some(x => x.choices)) { const all = Object.values(this.sc.stages).flatMap(x => x.choices || []).filter(c => c.ok), got = all.filter(c => this.flags["c_" + c.id]).length;
      rows.push(["Właściwe decyzje", `${got}/${all.length}`, got === all.length ? "ok" : got >= all.length / 2 ? "warn" : "bad"]); score -= (all.length - got) * 6; }
    const eqAll = Object.values(this.sc.stages || {}).flatMap(x => x.equip || []);
    if (eqAll.length) { const got = eqAll.filter(k => this.flags["e_" + k]).length; rows.push(["Zaopatrzenie i unieruchomienie", `${got}/${eqAll.length}`, got === eqAll.length ? "ok" : got ? "warn" : "bad"]); score -= (eqAll.length - got) * 8; }
    if (m.ev.n) { rows.push(["Zdarzenia losowe", `${m.ev.ok}/${m.ev.n} opanowane od razu`, m.ev.ok === m.ev.n ? "ok" : m.ev.ok ? "warn" : "bad"]); score -= (m.ev.n - m.ev.ok) * 4; }
    /* ukończony = pacjent dotarł do etapu końcowego (nie startowego); przerwany traci 40 pkt, więc nie przekroczy progu OSCE (70) */
    if (this.sc.stages && this.st) { const cur = this.sc.stages[this.stId]; fin = !!cur && this.stId !== this.sc.start && !!cur.after && cur.after[1] === "__finish";
      rows.push(["Scenariusz doprowadzony do końca", fin ? "tak" : "nie – przerwany w trakcie", fin ? "ok" : "bad"]); if (!fin) score -= 40; }
    if (this.sc.abcde) { const n = m.abc.size; rows.push(["Ocena ABCDE", `${n}/5 elementów`, n >= 5 ? "ok" : n >= 3 ? "warn" : "bad"]); if (n < 5) score -= (5 - n) * 3; }
    /* przerwany scenariusz: punkty tylko za to, co zrobiono dobrze – po 10 za działanie */
    if (!fin) { rows.push(["Dobre działania", good ? `${good}` : "0 – bez dobrych działań nie ma punktów", good ? "warn" : "bad"]); score = Math.min(score, good * 10); }
    score = Math.max(0, Math.min(100, score));
    this.api.summary({ title: this.sc.title, who: this.sc.who, id: this.sc.id, note: note || "", score, rows, errors: m.errors });
  }
}
window.SCENARIOS = SC; window.ScenarioRunner = Runner; window.CAUSES_4HT = Object.entries(CAUSES).map(([k, c]) => [k, c.name]);
})();
