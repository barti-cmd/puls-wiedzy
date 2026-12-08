/* Logika kliniczna: stan pacjenta, postępowanie, ocena decyzji i reakcja rytmu w symulatorze.
   Skrót na podstawie wytycznych ERC 2021/2025 (ALS i zaburzenia rytmu w okresie okołozatrzymaniowym). */
(() => {
const pick = a => a[Math.floor(Math.random() * a.length)];
const SHOCKABLE = new Set(["vf", "vt", "tdp"]);
const TACHY = new Set(["af", "afl", "svt", "vt", "tdp"]);
const BRADY = new Set(["sbrady", "avb3", "mob2", "mob1", "junc"]);

/* jakie stany pacjenta mają sens dla danego rytmu */
const STATES = {
  vf: ["arrest"], asys: ["arrest"], tdp: ["arrest", "unstable"], vt: ["arrest", "unstable", "stable"],
  svt: ["unstable", "stable", "stable"], af: ["unstable", "stable", "stable"], afl: ["unstable", "stable", "stable"],
  sbrady: ["unstable", "stable"], avb3: ["unstable", "stable"], mob2: ["unstable", "stable"], junc: ["unstable", "stable"],
  stemi_inf: ["stable", "unstable"], stemi_ant: ["stable", "unstable"], stemi_lat: ["stable"], lbbb: ["stable"], rbbb: ["stable"], hyperk: ["stable", "unstable"], wpw: ["stable"],
  nsr_inf: ["stable"], stachy_inf: ["stable"], svt_inf: ["stable", "unstable"], brady_neo: ["unstable"],
  nstemi: ["stable", "unstable"], brugada: ["stable"], lqt: ["stable"], pe: ["stable", "unstable"], perik: ["stable"], hypoth: ["stable", "unstable"], digox: ["stable"],
  nsr: ["stable"], stachy: ["stable"], sarr: ["stable"], avb1: ["stable"], mob1: ["stable"], pvc: ["stable"], bigem: ["stable"], paced: ["stable"],
};
const STATE_NAME = { arrest: "Zatrzymanie krążenia", unstable: "Z tętnem, niestabilny", stable: "Z tętnem, stabilny" };
const ADVERSE = [
  ["wstrząs", "BP 76/42, blady, spocony, splątany"],
  ["omdlenie", "przed chwilą stracił przytomność na kilka sekund"],
  ["niedokrwienie", "silny ból w klatce piersiowej, obniżenia ST"],
  ["niewydolność serca", "duszność, trzeszczenia u podstawy płuc"],
];
const stateFor = slug => pick(STATES[slug] || ["stable"]);
const context = (slug, state) => {
  if (state === "arrest") return { text: "Nieprzytomny, nie oddycha prawidłowo, brak tętna. Trwa RKO.", adverse: null };
  if (state === "unstable") { const a = pick(ADVERSE); return { text: `Przytomny, ${a[1]}.`, adverse: a[0] }; }
  return { text: pick(["Przytomny, BP 128/78, bez dolegliwości.", "Przytomny, BP 134/82, czuje kołatanie serca.", "Przytomny, BP 118/74, rozmawia swobodnie."]), adverse: null };
};
const perfused = state => state !== "arrest";
/* parametry pacjenta zgodne z rytmem i opisem (ciśnienie z opisu „BP 120/80”, jeśli jest) */
const vitals = (slug, state, ctx = {}) => {
  const r = (a, b) => Math.round(a + Math.random() * (b - a)), text = typeof ctx === "string" ? ctx : ctx.text || "", adv = ctx.adverse;
  const v = { glu: r(92, 138), temp: Math.round((36.4 + Math.random() * .7) * 10) / 10, lung: "normal", heart: "normal", perf: "good" };
  if (state === "arrest") return { ...DEF, ...v, sbp: null, dia: null, spo2: null, rr: 0, lung: "none", heart: "none", perf: "none", gcs: { e: 1, v: 1, m: 1 }, pupils: "dilated", airway: "none" };
  let sbp = r(118, 138), dia = r(70, 86), spo2 = r(95, 99), rr = r(13, 17);
  if (state === "unstable") {
    if (adv === "wstrząs" || /wstrząs|blady, spocony/.test(text)) { sbp = r(72, 84); dia = r(40, 50); spo2 = r(90, 94); rr = r(22, 28); v.perf = "poor"; }
    else if (adv === "niewydolność serca" || /duszność|trzeszczenia/.test(text)) { sbp = r(92, 104); dia = r(56, 66); spo2 = r(84, 89); rr = r(26, 32); v.lung = "crackles"; }
    else if (adv === "omdlenie") { sbp = r(88, 98); dia = r(50, 60); }
    else if (adv === "niedokrwienie") { sbp = r(100, 118); dia = r(60, 72); spo2 = r(93, 96); rr = r(18, 22); }
    else { sbp = r(80, 92); dia = r(45, 55); spo2 = r(91, 95); v.perf = "poor"; }
  }
  if (slug && slug.startsWith("stemi")) spo2 = Math.min(spo2, r(93, 97));
  if (["nsr_inf", "stachy_inf", "svt_inf"].includes(slug)) { v.kg = 7; v.age = 0.5; sbp = r(78, 94); dia = r(45, 58); rr = r(30, 40); if (slug === "stachy_inf") v.temp = Math.round(r(386, 396)) / 10; if (slug === "svt_inf" && state === "unstable") { v.perf = "poor"; sbp = r(56, 64); dia = r(30, 38); } }
  if (slug === "brady_neo") { v.kg = 3.4; v.age = 0; sbp = r(38, 46); dia = r(20, 26); spo2 = r(58, 68); rr = r(0, 6); v.perf = "poor"; }
  if (slug === "pe") { spo2 = Math.min(spo2, r(86, 91)); rr = Math.max(rr, r(24, 30)); }
  if (slug === "hypoth") { v.temp = Math.round(r(270, 315)) / 10; rr = Math.min(rr, r(7, 10)); v.perf = "poor"; }
  if (slug === "perik") v.temp = Math.round(r(375, 384)) / 10;
  const m = /(?:BP|RR) (\d+)\/(\d+)/.exec(text); if (m) { sbp = +m[1]; dia = +m[2]; if (sbp < 85) v.perf = "poor"; }
  const sat = /SpO₂ (\d+)/.exec(text); if (sat) spo2 = +sat[1];
  return { ...DEF, ...v, sbp, dia, spo2, rr, gcs: state === "unstable" && v.perf === "poor" ? { e: 3, v: 4, m: 6 } : { e: 4, v: 5, m: 6 } };
};

/* postępowanie: tytuł, kroki, który algorytm */
const management = (slug, state) => {
  if (state === "arrest") {
    if (SHOCKABLE.has(slug)) return { algo: "nzk", title: "Zatrzymanie krążenia – rytm do defibrylacji", steps: [
      "Defibrylacja: 1 wyładowanie, dwufazowo co najmniej 150 J, bez synchronizacji.",
      "Od razu RKO 30:2 przez 2 minuty, bez sprawdzania rytmu po wyładowaniu.",
      "Po 3. wyładowaniu: adrenalina 1 mg i.v./i.o. oraz amiodaron 300 mg.",
      "Adrenalina 1 mg co 3–5 min. Po 5. wyładowaniu amiodaron 150 mg.",
      "Szukaj odwracalnych przyczyn (4H i 4T).",
    ] };
    return { algo: "nzk", title: "Zatrzymanie krążenia – rytm nie do defibrylacji", steps: [
      slug === "asys" ? "Asystolia: sprawdź elektrody i wzmocnienie (ROZMIAR)." : "Rytm z zespołami QRS, ale bez tętna: aktywność elektryczna bez tętna (PEA).",
      "RKO 30:2, nie defibryluj.",
      "Adrenalina 1 mg i.v./i.o. jak najszybciej, potem co 3–5 min.",
      "Ocena rytmu co 2 min. Szukaj odwracalnych przyczyn (4H i 4T).",
    ] };
  }
  if (slug === "tdp") return { algo: "tachy", title: "Torsades de pointes z tętnem", steps: [
    "Siarczan magnezu 2 g i.v. w 10 min.", "Odstaw leki wydłużające QT, wyrównaj potas i magnez.",
    "Przy pogorszeniu lub utracie tętna: defibrylacja bez synchronizacji.", "Wezwij specjalistę." ] };
  if (TACHY.has(slug) && state === "unstable") {
    const e = { af: "maksymalna energia defibrylatora od razu (np. 200 J)", afl: "70–120 J", svt: "70–120 J", vt: "120–150 J" }[slug];
    return { algo: "tachy", title: "Tachyarytmia z objawami zagrożenia życia", steps: [
      "Kardiowersja zsynchronizowana (SYNC) w sedacji lub znieczuleniu.",
      `Energia pierwszego wyładowania: ${e}. Do 3 prób.`,
      "Jeśli nieskuteczna: amiodaron 300 mg i.v. w 10–20 min i kolejna próba kardiowersji.",
    ] };
  }
  if (slug === "vt") return { algo: "tachy", title: "Częstoskurcz z szerokimi QRS, miarowy, stabilny", steps: [
    "Monitoruj, 12-odprowadzeniowe EKG, dostęp i.v.", "Amiodaron 300 mg i.v. w 10–60 min (potem 900 mg/24 h).",
    "Wezwij specjalistę. Bądź gotów do kardiowersji, gdyby pojawiły się objawy zagrożenia życia." ] };
  if (slug === "svt") return { algo: "tachy", title: "Częstoskurcz z wąskimi QRS, miarowy, stabilny", steps: [
    "Próby wagalne (np. zmodyfikowany manewr Valsalvy).", "Adenozyna 6 mg i.v. szybko z przepłukaniem; jeśli bez efektu 12 mg, potem 18 mg.",
    "Monitoruj EKG w trakcie podania. Jeśli to trzepotanie przedsionków: kontrola częstości (np. beta-bloker)." ] };
  if (slug === "afl") return { algo: "tachy", title: "Trzepotanie przedsionków, stabilne", steps: [
    "Kontrola częstości komór: beta-bloker (lub diltiazem).", "Adenozyna nie przerwie trzepotania, ale przejściowy blok odsłoni fale F.",
    "Rozważ leczenie przeciwkrzepliwe; kardiowersję planuj ze specjalistą." ] };
  if (slug === "af") return { algo: "tachy", title: "Migotanie przedsionków, stabilne", steps: [
    "Kontrola częstości: beta-bloker lub diltiazem; przy niewydolności serca digoksyna lub amiodaron.",
    "Jeśli trwa ponad 48 h: leczenie przeciwkrzepliwe przed kardiowersją.", "Szukaj przyczyny (infekcja, elektrolity, tarczyca, alkohol)." ] };
  if (BRADY.has(slug) && state === "unstable") return { algo: "brady", title: "Bradykardia z objawami zagrożenia życia", steps: [
    "Atropina 500 µg i.v., powtarzaj co 3–5 min do łącznie 3 mg.",
    "Jeśli bez efektu: izoprenalina 5 µg/min lub adrenalina 2–10 µg/min i.v.",
    "Stymulacja przezskórna, gdy leki nie działają lub ryzyko asystolii jest duże.",
    "Wezwij specjalistę: stymulacja przezżylna.",
  ] };
  if (BRADY.has(slug)) {
    const risk = slug === "avb3" || slug === "mob2";
    return { algo: "brady", title: risk ? "Bradykardia bez objawów, ale z ryzykiem asystolii" : "Bradykardia bez objawów zagrożenia życia", steps: risk ? [
      `${slug === "avb3" ? "Blok III stopnia" : "Blok Mobitz II"} to czynnik ryzyka asystolii.`, "Przygotuj stymulację przezskórną (elektrody na klatkę), wezwij specjalistę.", "Monitoruj i obserwuj." ] : [
      "Obserwuj, monitoruj, szukaj przyczyny (leki, elektrolity, niedokrwienie, hipotermia).", "Leczenie, gdy pojawią się objawy zagrożenia życia." ] };
  }
  if (slug.startsWith("stemi")) {
    const wall = { stemi_inf: "ściany dolnej (II, III, aVF; odbicie w aVL)", stemi_ant: "ściany przedniej (V1–V4)", stemi_lat: "ściany bocznej (I, aVL, V5–V6; odbicie w II, III, aVF)" }[slug];
    return { algo: null, title: `Zawał z uniesieniem ST ${wall}`, steps: [
      "12-odprowadzeniowe EKG i jak najszybszy transport do ośrodka z pracownią hemodynamiki (PCI), z wcześniejszym powiadomieniem.",
      "Kwas acetylosalicylowy, leczenie przeciwbólowe i przeciwkrzepliwe wg protokołu; tlen tylko gdy SpO₂ poniżej 90%.",
      slug === "stemi_inf" ? "W zawale ściany dolnej sprawdź prawą komorę (V4R). Ostrożnie z nitratami przy hipotensji." : "Nitrogliceryna, jeśli nie ma hipotensji i przeciwwskazań.",
      "Monitoruj: zagrożenie migotaniem komór – defibrylator gotowy, elektrody na klatkę.",
    ] };
  }
  if (slug === "hyperk") return { algo: null, title: "Hiperkaliemia", steps: [
    "Wysokie, wąskie, symetryczne („namiotowe”) T, spłaszczone P, poszerzenie QRS.",
    "Zagrożenie bradykardią, VF i asystolią: monitoruj, przygotuj stymulację.",
    "Leczenie wg protokołu: ochrona serca (sole wapnia), przesunięcie potasu do komórek (insulina z glukozą, salbutamol), usunięcie potasu (dializa).",
  ] };
  if (slug === "wpw") return { algo: "tachy", title: "Zespół WPW (preekscytacja)", steps: [
    "Krótki PR, fala delta, poszerzony QRS.", "W migotaniu przedsionków z preekscytacją nie podawaj adenozyny, digoksyny, werapamilu ani diltiazemu.",
    "Niestabilny: kardiowersja. Skieruj do elektrofizjologa." ] };
  if (slug === "nsr_inf") return { algo: null, title: "Rytm prawidłowy dla wieku", steps: [
    "Normy częstości: noworodek 110–160/min, niemowlę 100–160/min, 1–2 lata 90–150/min, 2–5 lat 80–140/min, 5–12 lat 70–120/min.",
    "U niemowląt fizjologiczny prawogram i wysoki R w V1 (przewaga prawej komory) – to nie przerost.", "Oceniaj zawsze z wiekiem i stanem dziecka (ABCDE)." ] };
  if (slug === "stachy_inf") return { algo: null, title: "Tachykardia zatokowa u dziecka", steps: [
    "Szukaj przyczyny: gorączka, odwodnienie, ból, niepokój, wstrząs, niedotlenienie.", "Lecz przyczynę: tlen, płyny 10 ml/kg we wstrząsie, leki przeciwgorączkowe.",
    "Nie podawaj adenozyny i nie wykonuj kardiowersji – to nie SVT." ] };
  if (slug === "svt_inf") return { algo: "tachy", title: "SVT u niemowlęcia", steps: [
    "Stabilne: próby wagalne – u niemowląt worek z lodem i wodą na twarz na 10–15 s.",
    "Adenozyna 0,1 mg/kg (maks. 6 mg) szybko i.v./i.o. z przepłukaniem, potem 0,2 mg/kg (maks. 12 mg).",
    "Niestabilne (wstrząs, zaburzenia świadomości): kardiowersja zsynchronizowana 1 J/kg, potem 2 J/kg, w sedacji." ] };
  if (slug === "brady_neo") return { algo: "nls", title: "Bradykardia u noworodka", steps: [
    "Osusz, ogrzej, udrożnij drogi oddechowe (głowa w pozycji neutralnej).", "5 oddechów rozprężających (2–3 s każdy), u donoszonych powietrzem; potem wentylacja 30/min.",
    "Oceniaj tętno co 30 s. HR poniżej 60/min mimo skutecznej wentylacji przez 30 s: uciśnięcia 3:1, tlen 100%.", "Dostęp (żyła pępowinowa / i.o.), adrenalina 10–30 µg/kg." ] };
  if (slug === "nstemi") return { algo: null, title: "Ostry zespół wieńcowy bez uniesienia ST", steps: [
    "12 odprowadzeń, powtarzaj EKG przy zmianie bólu; monitor i defibrylator w gotowości.",
    "Kwas acetylosalicylowy, leczenie przeciwbólowe i przeciwkrzepliwe wg protokołu; tlen tylko gdy SpO₂ poniżej 90%.",
    "Obniżenie ST w wielu odprowadzeniach z uniesieniem w aVR – możliwe zwężenie pnia lub wielu naczyń: pilny kontakt z ośrodkiem kardiologicznym.",
    "Niestabilny (wstrząs, nawracający ból, arytmie) – pilna koronarografia." ] };
  if (slug === "brugada") return { algo: null, title: "Zespół Brugadów", steps: [
    "Łukowate uniesienie ST w V1–V2 z ujemnym T. Zapytaj o omdlenia i nagłe zgony w rodzinie.",
    "Obniżaj gorączkę (paracetamol) – gorączka nasila zmiany i ryzyko VF.", "Monitoruj, defibrylator w gotowości, kieruj do kardiologa (rozważa ICD)." ] };
  if (slug === "lqt") return { algo: null, title: "Wydłużony odstęp QT", steps: [
    "Zmierz QT i policz QTc (Bazett: QT/√RR). Powyżej 500 ms – duże ryzyko torsades de pointes.",
    "Odstaw leki wydłużające QT, wyrównaj potas i magnez.", "Monitoruj. Torsades: siarczan magnezu 2 g i.v., bez tętna – defibrylacja." ] };
  if (slug === "pe") return { algo: null, title: "Podejrzenie zatorowości płucnej", steps: [
    "Tachykardia, duszność, spadek SpO₂ – tlen, dostęp i.v., ocena ryzyka (ciśnienie, prawa komora).",
    "Niestabilny (wstrząs): leczenie trombolityczne wg protokołu; w zatrzymaniu krążenia rozważ trombolizę i przedłuż RKO.",
    "Prawidłowe EKG nie wyklucza zatorowości." ] };
  if (slug === "perik") return { algo: null, title: "Ostre zapalenie osierdzia", steps: [
    "Ból w klatce zmienny z oddechem i pozycją (ulga w pochyleniu do przodu), często po infekcji, tarcie osierdziowe.",
    "Odróżnij od STEMI: uniesienie ST rozlane, wklęsłe, bez odbić lustrzanych; obniżenie PR.",
    "Leczenie wg protokołu (NLPZ, kolchicyna); szukaj płynu w osierdziu – ryzyko tamponady." ] };
  if (slug === "hypoth") return { algo: null, title: "Hipotermia", steps: [
    "Zmierz temperaturę głęboką. Delikatne przenoszenie – wychłodzone serce łatwo przechodzi w VF.",
    "Izolacja od zimna, ogrzewanie, ciepłe płyny i.v.", "W zatrzymaniu krążenia: poniżej 30 °C maks. 3 defibrylacje, wstrzymaj adrenalinę; transport do ośrodka z ECMO." ] };
  if (slug === "digox") return { algo: null, title: "Działanie digoksyny", steps: [
    "Nieckowate obniżenie ST to efekt terapeutyczny, nie wymaga leczenia.",
    "Zatrucie podejrzewaj przy nudnościach, zaburzeniach widzenia, bradykardii, blokach, PVC i częstoskurczach – sprawdź potas i stężenie leku.",
    "Ciężkie zatrucie: przeciwciała antydigoksynowe wg protokołu." ] };
  if (slug === "lbbb") return { algo: null, title: "Blok lewej odnogi pęczka Hisa", steps: [
    "QRS 120 ms lub więcej, szeroki R w I, aVL, V5–V6, głębokie S w V1.", "Nowy blok lewej odnogi z bólem w klatce: postępuj jak w zawale z uniesieniem ST." ] };
  if (slug === "rbbb") return { algo: null, title: "Blok prawej odnogi pęczka Hisa", steps: [
    "rSR' w V1–V2, szerokie S w I i V6.", "Sam w sobie zwykle nie wymaga leczenia. Nowy, z dusznością: pomyśl o zatorowości płucnej." ] };
  const calm = {
    nsr: ["Rytm prawidłowy. Oceń pacjenta (ABCDE).", "Brak tętna przy tym zapisie to PEA: RKO i adrenalina."],
    stachy: ["Lecz przyczynę: ból, gorączka, hipowolemia, krwawienie, niepokój.", "Nie wykonuj kardiowersji tachykardii zatokowej."],
    sarr: ["Zwykle wariant normy. Nie wymaga leczenia."],
    avb1: ["Zwykle nie wymaga leczenia. Sprawdź leki zwalniające przewodzenie."],
    mob1: ["Często łagodny (np. w nocy, u sportowców). Obserwuj.", "Przy objawach zagrożenia życia postępuj jak w bradykardii."],
    pvc: ["Zwykle bez leczenia. Sprawdź potas i magnez, wyklucz niedokrwienie."],
    bigem: ["Zwykle bez leczenia. Sprawdź elektrolity i leki (np. digoksyna)."],
    paced: ["Sprawdź, czy każda iglica ma zespół QRS (uchwycenie) i czy jest tętno."],
  }[slug] || ["Oceń pacjenta (ABCDE) i obserwuj."];
  return { algo: null, title: "Postępowanie", steps: calm };
};

const ARREST_MSG = "Pacjent stracił tętno: wyładowanie wywołało migotanie komór. Zacznij RKO i defibryluj (bez SYNC, co najmniej 150 J).";
const ENERGY = { af: [200, 360], afl: [70, 360], svt: [70, 360], vt: [120, 360] };

/* ocena wyładowania: {verdict: ok|warn|bad, msg} */
const judgeShock = (slug, state, { energy, sync, kg }) => {
  const ped = kg && kg < 40;
  if (state === "arrest") {
    if (ped && SHOCKABLE.has(slug) && !sync) { const t = 4 * kg; return energy < t * .7 ? { verdict: "warn", msg: `Dziecko ${kg} kg: ${energy} J to za mało. U dzieci 4 J/kg ≈ ${Math.round(t)} J.` } : energy > Math.max(t * 1.5, t + 30) ? { verdict: "warn", msg: `Dziecko ${kg} kg: ${energy} J to dużo. U dzieci 4 J/kg ≈ ${Math.round(t)} J (nie więcej niż dawka dla dorosłego).` } : { verdict: "ok", msg: `Dobrze: ${energy} J ≈ 4 J/kg. Od razu RKO 15:2 przez 2 minuty.` }; }
    if (!SHOCKABLE.has(slug)) return { verdict: "bad", msg: slug === "asys" ? "Asystolia to rytm nie do defibrylacji. Wróć do RKO i podaj adrenalinę." : "To PEA: rytm nie do defibrylacji. RKO i adrenalina 1 mg." };
    if (sync) return { verdict: "bad", msg: "W zatrzymaniu krążenia nie synchronizuj: defibrylator może nie znaleźć QRS i wyładowanie się opóźni." };
    if (energy < 150) return { verdict: "warn", msg: `Wyładowanie ${energy} J to za mało. Pierwsze wyładowanie dwufazowe: co najmniej 150 J.` };
    return { verdict: "ok", msg: `Dobrze: defibrylacja ${energy} J. Teraz od razu RKO przez 2 minuty.` };
  }
  if (slug === "tdp") return sync ? { verdict: "warn", msg: "W polimorficznym VT synchronizacja bywa zawodna. Przy niestabilności defibrylacja bez SYNC." } : { verdict: energy >= 150 ? "ok" : "warn", msg: energy >= 150 ? "Przy niestabilnym polimorficznym VT wyładowanie bez synchronizacji jest właściwe." : "Użyj energii jak do defibrylacji (co najmniej 150 J)." };
  if (!sync) return { verdict: "bad", msg: "Wyładowanie bez synchronizacji u pacjenta z tętnem może trafić w załamek T i wywołać migotanie komór. Włącz SYNC." };
  if (!TACHY.has(slug)) return { verdict: "bad", msg: "Ten rytm nie jest wskazaniem do kardiowersji." };
  if (state === "stable") return { verdict: "warn", msg: "Pacjent jest stabilny: najpierw leczenie farmakologiczne, kardiowersja raczej planowo ze specjalistą." };
  if (ped) { const t1 = kg, t2 = 2 * kg; return energy > t2 * 1.6 ? { verdict: "warn", msg: `Dziecko ${kg} kg: kardiowersja 1 J/kg (≈ ${t1} J), kolejne 2 J/kg (≈ ${t2} J). ${energy} J to za dużo.` } : { verdict: "ok", msg: `Kardiowersja u dziecka: ${energy} J (zalecane 1 J/kg, potem 2 J/kg).` }; }
  const [lo] = ENERGY[slug];
  if (energy < lo) return { verdict: "warn", msg: `Kardiowersja zsynchronizowana, ale energia ${energy} J jest niska. Zalecane: od ${lo} J${slug === "af" ? " (najwyższa dostępna)" : ""}.` };
  return { verdict: "ok", msg: `Dobrze: kardiowersja zsynchronizowana ${energy} J.` };
};

/* podanie leku ze strzykawki: d = {drug, doseMg, diluent, shocks, atropineMg, amioN, adenoN}
   zwraca {verdict, msg, to?, state?, adr?} – efekt rytmu tylko przy właściwej dawce */
const near = (a, b, t = .1) => Math.abs(a - b) <= b * t + 1e-9;
const ROUTE = { iv: "i.v.", io: "i.o.", im: "i.m." };
/* dawki u dzieci (kg): adrenalina 10 µg/kg, amiodaron 5 mg/kg, adenozyna 0,1 → 0,2 mg/kg, atropina 20 µg/kg (0,1–0,5 mg) */
const pedDrug = (id, mg, slug, state, d, pre) => {
  const kg = d.vit.kg, within = (t, tol = .25) => Math.abs(mg - t) <= t * tol + 1e-9, fx = (v, i) => window.DRUGS ? DRUGS.fmt(v, i) : `${v} mg`;
  if (id === "adrenalina" && state === "arrest") { const t = Math.min(1, .01 * kg); return within(t) ? { verdict: "ok", adr: true, msg: `${pre}: dobrze, 10 µg/kg (${fx(t, id)}). Kolejna dawka co 3–5 min.` } : { verdict: "bad", msg: `${pre}: zła dawka dla ${kg} kg. Adrenalina 10 µg/kg = ${fx(t, id)}.` }; }
  if (id === "amiodaron" && state === "arrest" && SHOCKABLE.has(slug)) { const t = Math.min(300, 5 * kg); return (d.shocks || 0) < 3 ? { verdict: "warn", msg: `${pre}: amiodaron po 3. wyładowaniu.` } : within(t) ? { verdict: "ok", msg: `${pre}: dobrze, 5 mg/kg (${Math.round(t)} mg).` } : { verdict: "bad", msg: `${pre}: zła dawka. Amiodaron 5 mg/kg = ${Math.round(t)} mg.` }; }
  if (id === "adenozyna" && state !== "arrest") { const n = d.adenoN || 1, t = n === 1 ? Math.min(6, .1 * kg) : Math.min(12, .2 * kg); if (!within(t, .3)) return { verdict: mg < t ? "warn" : "bad", msg: `${pre}: dla ${kg} kg ${n === 1 ? "0,1 mg/kg" : "0,2 mg/kg"} = ${String(Math.round(t * 10) / 10).replace(".", ",")} mg.` }; return slug === "svt" && Math.random() < .7 ? { verdict: "ok", msg: `${pre}: krótka pauza, potem rytm zatokowy.`, to: "nsr", state: "stable" } : { verdict: "ok", msg: `${pre}: ${slug === "svt" ? "bez efektu, następna dawka 0,2 mg/kg." : "brak wskazań w tym rytmie."}` }; }
  if (id === "atropina" && state !== "arrest") { const t = Math.max(.1, Math.min(.5, .02 * kg)); return within(t, .3) ? { verdict: "ok", msg: `${pre}: 20 µg/kg. ${BRADY.has(slug) ? "U dzieci bradykardia to zwykle niedotlenienie – najpierw tlen i wentylacja." : ""}`, ...(BRADY.has(slug) && Math.random() < .5 ? { to: "nsr", state: "stable" } : {}) } : { verdict: "bad", msg: `${pre}: dla ${kg} kg atropina 20 µg/kg = ${String(Math.round(t * 100) / 100).replace(".", ",")} mg.` }; }
  return null;
};
/* stany nagłe niekardiologiczne (v.cond) */
const condDrug = (id, mg, route, v, state, pre) => {
  const c = v.cond, kg = v.kg || 75, R = ROUTE[route] || "i.v.";
  if (!c || state === "arrest") return null;
  if (c === "anaph") {
    if (id === "adrenalina") {
      const t = kg >= 40 ? .5 : (v.age || 10) >= 6 ? .3 : .15;
      if (route !== "im") return { verdict: "bad", msg: `${pre} ${R}: w anafilaksji adrenalinę podaje się domięśniowo (przednio-boczna część uda). Dożylnie tylko we wlewie, przez doświadczony zespół.` };
      if (Math.abs(mg - t) > t * .25) return { verdict: "bad", msg: `${pre} i.m.: zła dawka. Anafilaksja: ${String(t).replace(".", ",")} mg i.m. (${kg >= 40 ? "dorosły" : "dziecko"}), można powtórzyć po 5 min.` };
      return { verdict: "ok", msg: `${pre} i.m.: świsty i obrzęk zmniejszają się, ciśnienie rośnie. Jeśli bez poprawy – powtórz po 5 min.`, dv: { sbp: 26, dia: 14, spo2: 6, rr: -6 }, set: { lung: "normal", perf: "good", airway: "open", condDone: true } };
    }
    if (["hydrokortyzon", "deksametazon", "klemastyna"].includes(id)) return { verdict: v.condDone ? "ok" : "warn", msg: `${pre} ${R}: leczenie drugiej linii${v.condDone ? "" : " – najpierw adrenalina i.m."}.` };
  }
  if (c === "opioid" && id === "nalokson") return { verdict: "ok", msg: `${pre} ${R}: oddech przyspiesza, źrenice się poszerzają, pacjent się wybudza. Naloksonu działa krócej niż opioid – obserwuj.`, dv: { rr: 9, spo2: 10 }, set: { pupils: "normal", gcs: { e: 3, v: 4, m: 6 }, airway: "open", condDone: true } };
  if (c === "seizure" && ["midazolam", "diazepam", "klonazepam"].includes(id)) return { verdict: "ok", msg: `${pre} ${R}: drgawki ustępują. Ułóż bezpiecznie, monitoruj oddech, zmierz glikemię.`, set: { seizing: false, gcs: { e: 2, v: 2, m: 5 }, condDone: true }, dv: { spo2: 4 } };
  if (c === "asthma" && id === "magnez") return { verdict: "ok", msg: `${pre} i.v. w 20 min: lek dodatkowy w ciężkiej astmie.`, dv: { spo2: 2 } };
  if (c === "asthma" && ["hydrokortyzon", "deksametazon"].includes(id)) return { verdict: "ok", msg: `${pre} ${R}: steryd – działa po kilku godzinach, ale jest potrzebny.` };
  if (c === "bleed" && id === "traneksamowy") return { verdict: mg >= 900 ? "ok" : "warn", msg: `${pre} ${R}: ${mg >= 900 ? "dobrze – kwas traneksamowy w ciągu 3 h od urazu." : "w urazie z krwotokiem zwykle 1 g."}`, set: { condDone: true } };
  if (c === "hypo" && id === "glukagon") return null;
  return null;
};
const giveDrug = (slug, state, d) => {
  const id = d.drug, mg = d.doseMg, ok = p => Math.random() < p, F = window.DRUGS ? DRUGS.fmt(mg, id) : `${mg} mg`;
  const name = window.DRUGS && DRUGS.by[id] ? DRUGS.by[id].name : id, pre = `${name} ${F}`, route = d.route || "iv";
  d.vit = d.vit || {};
  const cd = condDrug(id, mg, route, d.vit, state, pre); if (cd) return cd;
  if (route === "im" && !["glukagon", "nalokson", "midazolam", "ketoprofen", "metamizol", "klemastyna", "hydroksyzyna", "deksametazon", "salbutamol_inj", "morfina", "metoklopramid", "adrenalina"].includes(id)) return { verdict: "warn", msg: `${pre} i.m.: ten lek podaje się dożylnie/doszpikowo.` };
  if (route === "im" && id === "adrenalina") return { verdict: state === "arrest" ? "bad" : "warn", msg: state === "arrest" ? `${pre} i.m.: w zatrzymaniu krążenia adrenalina i.v./i.o.` : `${pre} i.m.: adrenalina domięśniowo jest lekiem w anafilaksji – tu brak jej objawów.` };
  if (d.vit.kg && d.vit.kg < 40) { const pd = pedDrug(id, mg, slug, state, d, pre); if (pd) return pd; }
  if (id === "adrenalina") {
    if (state === "arrest") {
      if (mg < .9 || mg > 1.1) return { verdict: "bad", msg: `${pre}: zła dawka. W zatrzymaniu krążenia podaje się 1 mg.` };
      if (SHOCKABLE.has(slug) && (d.shocks || 0) < 3) return { verdict: "warn", adr: true, msg: `${pre}: w rytmie do defibrylacji adrenalinę podaje się po 3. wyładowaniu (było: ${d.shocks || 0}).` };
      return { verdict: "ok", adr: true, msg: `${pre} i.v./i.o. Kolejna dawka za 3–5 min.` };
    }
    return { verdict: "bad", msg: `${pre}: bolus adrenaliny podaje się tylko w zatrzymaniu krążenia (w bradykardii: wlew 2–10 µg/min). U pacjenta z tętnem grozi to groźną tachyarytmią.` };
  }
  if (id === "atropina") {
    if (state === "arrest") return { verdict: "bad", msg: `${pre}: atropina nie jest zalecana w zatrzymaniu krążenia.` };
    if (!BRADY.has(slug)) return { verdict: "bad", msg: `${pre}: atropina nie ma tu wskazań.` };
    if (mg > 1.05) return { verdict: "bad", msg: `${pre}: za duża pojedyncza dawka. Podaje się 0,5 mg i powtarza do 3 mg.` };
    if (mg < .45) return { verdict: "warn", msg: `${pre}: za mała dawka, bez efektu. Zalecane 0,5 mg.` };
    if ((d.atropineMg || 0) > 3.05) return { verdict: "warn", msg: `${pre}: łącznie ponad 3 mg atropiny. Następny krok: wlew izoprenaliny/adrenaliny albo stymulacja.` };
    const tot = String(Math.round((d.atropineMg || mg) * 100) / 100).replace(".", ",");
    if ((slug === "sbrady" || slug === "junc") && ok(.65)) return { verdict: "ok", msg: `${pre}: częstość wzrosła (łącznie ${tot} mg).`, to: "nsr", state: "stable" };
    return { verdict: "ok", msg: `${pre} podana (łącznie ${tot} mg), bez wyraźnej poprawy.${slug === "avb3" || slug === "mob2" ? " W bloku z szerokimi QRS atropina często nie działa: przygotuj stymulację." : ""}` };
  }
  if (id === "amiodaron" || id === "lidokaina") {
    const n = d[id === "amiodaron" ? "amioN" : "lidoN"] || 1, want = id === "amiodaron" ? (n === 1 ? 300 : 150) : (n === 1 ? 100 : 50);
    const dil = id === "amiodaron" && d.diluent === "nacl" ? " Uwaga: amiodaron rozcieńcza się w 5% glukozie." : "";
    if (state === "arrest") {
      if (!SHOCKABLE.has(slug)) return { verdict: "bad", msg: `${pre}: brak wskazań w PEA/asystolii.` };
      if ((d.shocks || 0) < 3) return { verdict: "warn", msg: `${pre}: podaje się po 3. wyładowaniu (było: ${d.shocks || 0}).${dil}` };
      if (!near(mg, want)) return { verdict: "bad", msg: `${pre}: zła dawka. Teraz ${want} mg${n === 1 ? " (pierwsza dawka)" : " (druga dawka, po 5. wyładowaniu)"}.${dil}` };
      return { verdict: dil ? "warn" : "ok", msg: `${pre} i.v./i.o.${id === "lidokaina" ? " (alternatywa dla amiodaronu)" : ""}.${dil}` };
    }
    if (id === "lidokaina") return { verdict: "warn", msg: `${pre}: w tym algorytmie lekiem z wyboru jest amiodaron.` };
    if (slug === "tdp") return { verdict: "bad", msg: `${pre}: amiodaron wydłuża QT i może pogorszyć torsades. Podaj magnez.` };
    if (!TACHY.has(slug)) return { verdict: "bad", msg: `${pre}: amiodaron nie ma tu wskazań.` };
    if (!near(mg, 300)) return { verdict: "bad", msg: `${pre}: zła dawka. U pacjenta z tętnem 300 mg w 10–60 min.${dil}` };
    return { verdict: dil ? "warn" : "ok", msg: `${pre} we wlewie 10–60 min.${dil}`, ...((slug === "vt" ? ok(.45) : ok(.25)) ? { to: "nsr", state: "stable" } : {}) };
  }
  if (id === "adenozyna") {
    if (state === "arrest") return { verdict: "bad", msg: `${pre}: adenozyna nie ma zastosowania w zatrzymaniu krążenia.` };
    const n = d.adenoN || 1, want = [6, 12, 18][Math.min(2, n - 1)];
    const dil = d.diluent ? " Adenozynę podaje się nierozcieńczoną, szybkim bolusem z przepłukaniem 20 ml NaCl – rozcieńczona rozkłada się, zanim dotrze do serca." : "";
    if (mg < want * .9) return { verdict: "warn", msg: `${pre}: za mała dawka, bez efektu. Teraz ${want} mg.${dil}` };
    if (mg > 18.5) return { verdict: "bad", msg: `${pre}: za duża dawka (maks. pojedynczo 18 mg).` };
    if (slug === "svt") { if (!dil && ok([.4, .7, .8][Math.min(2, n - 1)])) return { verdict: "ok", msg: `${pre}: krótka pauza na monitorze, potem rytm zatokowy.`, to: "nsr", state: "stable" }; return { verdict: dil ? "warn" : "ok", msg: `${pre}: bez efektu.${n < 3 ? ` Następna dawka: ${[12, 18][n - 1]} mg.` : " Rozważ kardiowersję lub leczenie specjalistyczne."}${dil}` }; }
    if (slug === "afl") return { verdict: "ok", msg: `${pre}: przejściowy blok odsłania fale trzepotania. Rytm nie ustępuje: kontrola częstości.`, to: "afl", ratio: 4 };
    if (slug === "af") return { verdict: "warn", msg: `${pre}: w migotaniu przedsionków adenozyna nie pomoże (przy preekscytacji jest niebezpieczna).` };
    if (slug === "vt") return { verdict: "warn", msg: `${pre}: szeroki, miarowy częstoskurcz leczy się jak VT – amiodaron.` };
    return { verdict: "bad", msg: `${pre}: adenozyna nie ma tu wskazań.` };
  }
  if (id === "magnez") {
    if (!near(mg, 2000)) return { verdict: slug === "tdp" ? "bad" : "warn", msg: `${pre}: ${slug === "tdp" ? "zła dawka. W torsades 2 g w 10 min." : "magnez ma wskazanie głównie w torsades de pointes."}` };
    if (slug === "tdp") return ok(.6) ? { verdict: "ok", msg: `${pre}: torsades ustępują.`, to: "nsr", state: state === "arrest" ? "stable" : state } : { verdict: "ok", msg: `${pre} podany. Jeśli brak tętna: defibrylacja.` };
    return { verdict: "warn", msg: `${pre}: magnez ma wskazanie głównie w torsades de pointes i hipomagnezemii.` };
  }
  return otherInj(id, slug, state, d, pre);
};
/* pozostałe leki z ampułek: wskazania zależne od stanu pacjenta (d.vit = parametry) */
const otherInj = (id, slug, state, d, pre) => {
  const v = d.vit || {}, arrest = state === "arrest", stemi = slug.startsWith("stemi"), low = v.sbp != null && v.sbp < 90;
  const pain = ["morfina", "fentanyl", "ketoprofen", "metamizol", "drotaweryna", "paracetamol_iv"];
  if (arrest && id !== "bikarbonat") return { verdict: "bad", msg: `${pre}: nie w zatrzymaniu krążenia. Skup się na RKO, defibrylacji i adrenalinie.` };
  if (id === "furosemid") { if (low) return { verdict: "bad", msg: `${pre}: hipotensja – furosemid może ją pogłębić.` }; if (v.lung === "crackles") return { verdict: "ok", msg: `${pre}: obrzęk płuc – diureza, duszność się zmniejsza.`, dv: { spo2: 3, rr: -3 } }; return { verdict: "warn", msg: `${pre}: brak objawów przewodnienia.` }; }
  if (id === "heparyna") return stemi || slug === "lbbb" ? { verdict: "ok", msg: `${pre}: ostry zespół wieńcowy, wg protokołu.` } : { verdict: "warn", msg: `${pre}: brak wskazań w tym stanie.` };
  if (id === "salbutamol_inj") return v.lung === "wheeze" ? { verdict: "ok", msg: `${pre}: skurcz oskrzeli się zmniejsza.`, set: { lung: "normal" }, dv: { spo2: 4, rr: -4 } } : slug === "hyperk" ? { verdict: "ok", msg: `${pre}: przesuwa potas do komórek.` } : { verdict: "warn", msg: `${pre}: brak wskazań, nasila tachykardię.` };
  if (id === "bikarbonat") return slug === "hyperk" ? { verdict: "ok", msg: `${pre}: hiperkaliemia – wg protokołu.` } : { verdict: "warn", msg: `${pre}: nie podaje się rutynowo w zatrzymaniu krążenia (rozważ w hiperkaliemii lub zatruciu lekami trójpierścieniowymi).` };
  if (pain.includes(id)) return low && (id === "morfina" || id === "fentanyl") ? { verdict: "warn", msg: `${pre}: hipotensja – opioidy mogą obniżyć ciśnienie.`, dv: { sbp: -6 } } : { verdict: stemi ? "ok" : "info", msg: `${pre}: przeciwbólowo wg protokołu${stemi ? " (ból wieńcowy)" : ""}. Bez wpływu na rytm.` };
  if (["midazolam", "diazepam", "klonazepam"].includes(id)) return TACHY.has(slug) && state === "unstable" ? { verdict: "ok", msg: `${pre}: sedacja przed kardiowersją.` } : { verdict: "info", msg: `${pre}: działanie uspokajające/przeciwdrgawkowe. Obserwuj oddech.`, dv: { rr: -2 } };
  if (id === "nalokson" || id === "flumazenil") return { verdict: "warn", msg: `${pre}: odtrutka – w tym przypadku nie ma zatrucia.` };
  return { verdict: "info", msg: `${pre}: podano wg protokołu. Bez wpływu na rytm.` };
};
/* leki poza strzykawką: tabletki, nebulizacje, aerozol, wziewne, płyny */
const giveOther = (id, slug, state, v = {}) => {
  const name = window.DRUGS && DRUGS.by[id] ? DRUGS.by[id].name : id, arrest = state === "arrest", stemi = slug.startsWith("stemi"), low = v.sbp != null && v.sbp < 90;
  if (v.cond === "asthma" && id === "salbutamol_neb") return { verdict: "ok", msg: `${name}: świsty się zmniejszają, oddech łatwiejszy. Można powtarzać; dodaj steryd.`, set: { lung: "normal", condDone: true }, dv: { spo2: 6, rr: -8 } };
  if (v.cond === "anaph" && id === "salbutamol_neb") return { verdict: v.condDone ? "ok" : "warn", msg: `${name}: pomaga na skurcz oskrzeli, ale ${v.condDone ? "to lek dodatkowy." : "najpierw adrenalina i.m.!"}`, dv: { spo2: 2 } };
  if (v.cond === "bleed" && ["nacl_500", "pwe"].includes(id)) return { verdict: "ok", msg: `${name} 500 ml: w krwotoku dąż do ciśnienia skurczowego ok. 80–90 mmHg (hipotensja permisywna), nie więcej. Najważniejsze: zatamować krwawienie.`, dv: { sbp: 10, dia: 5 } };
  if (v.cond === "edema" && id === "nitro" && !low) return { verdict: "ok", msg: `${name}: duszność się zmniejsza, ciśnienie spada.`, dv: { sbp: -20, dia: -10, spo2: 4, rr: -4 }, set: { condDone: true } };
  if (["nacl_500", "pwe"].includes(id)) {
    if (v.lung === "crackles") return { verdict: "bad", msg: `${name} 500 ml: przewodnienie – obrzęk płuc się nasila.`, dv: { spo2: -3, rr: 3 } };
    if (arrest) return { verdict: "info", msg: `${name} 500 ml: w PEA rozważ przy podejrzeniu hipowolemii; nie opóźniaj RKO.` };
    if (low || v.perf === "poor") return { verdict: "ok", msg: `${name} 500 ml: ciśnienie rośnie. Oceń ponownie po bolusie.`, dv: { sbp: 12, dia: 6 }, set: (v.sbp || 0) + 12 >= 90 ? { perf: "good" } : {} };
    return { verdict: "warn", msg: `${name}: brak cech hipowolemii – płyny tylko na podtrzymanie dostępu.` };
  }
  if (arrest) return { verdict: "bad", msg: `${name}: nie w zatrzymaniu krążenia.` };
  if (["asa", "klopidogrel", "tikagrelor"].includes(id)) return stemi || slug === "lbbb" ? { verdict: "ok", msg: `${name}: ostry zespół wieńcowy, wg protokołu.` } : { verdict: "warn", msg: `${name}: brak cech ostrego zespołu wieńcowego.` };
  if (id === "nitro") {
    if (low) return { verdict: "bad", msg: `${name}: hipotensja – przeciwwskazana.`, dv: { sbp: -12 } };
    if (slug === "stemi_inf") return { verdict: "warn", msg: `${name}: zawał ściany dolnej – możliwy zawał prawej komory (sprawdź V4R), ciśnienie może gwałtownie spaść.`, dv: { sbp: -18 } };
    if (stemi || v.lung === "crackles") return { verdict: "ok", msg: `${name}: ból/duszność się zmniejsza.`, dv: v.lung === "crackles" ? { spo2: 2, sbp: -8 } : { sbp: -8 } };
    return { verdict: "warn", msg: `${name}: brak wskazań.`, dv: { sbp: -8 } };
  }
  if (id === "kaptopryl") return (v.sbp || 0) > 180 ? { verdict: "ok", msg: `${name}: ciśnienie spada stopniowo.`, dv: { sbp: -20, dia: -8 } } : { verdict: (v.sbp || 0) < 120 ? "bad" : "warn", msg: `${name}: ciśnienie nie jest wysokie – brak wskazań.` };
  if (id === "salbutamol_neb" || id === "budezonid") return v.lung === "wheeze" ? { verdict: "ok", msg: `${name}: ${id === "budezonid" ? "działa przeciwzapalnie (efekt po czasie)" : "świsty się zmniejszają, oddech łatwiejszy"}.`, ...(id === "salbutamol_neb" ? { set: { lung: "normal" }, dv: { spo2: 4, rr: -4 } } : {}) } : slug === "hyperk" && id === "salbutamol_neb" ? { verdict: "ok", msg: `${name}: przesuwa potas do komórek.` } : { verdict: "warn", msg: `${name}: brak skurczu oskrzeli.` };
  if (id === "metoksyfluran") return state === "unstable" ? { verdict: "warn", msg: `${name}: tylko u przytomnego, stabilnego pacjenta z bólem urazowym.` } : { verdict: "info", msg: `${name}: przeciwbólowo (ból urazowy). Bez wpływu na rytm.` };
  if (id === "tlen") return { verdict: "info", msg: "Tlen ustawiasz w polu „Tlenoterapia” przy pacjencie." };
  if (id === "mannitol") return { verdict: "warn", msg: `${name}: wskazania neurologiczne – w tym przypadku brak.` };
  return { verdict: "info", msg: `${name}: podano wg protokołu. Bez wpływu na rytm.` };
};

/* reakcja rytmu w symulatorze; zwraca {to?, state?, ratio?, msg, verdict} */
const simulate = (action, slug, state, d = {}) => {
  const ok = p => Math.random() < p;
  if (action === "shock") {
    const j = judgeShock(slug, state, d);
    if (state === "arrest" && SHOCKABLE.has(slug) && !d.sync) {
      if (ok(d.energy >= 150 ? .4 : .2)) return { ...j, to: pick(["nsr", "stachy"]), state: "stable", msg: j.msg + " Po 2 min RKO: rytm z zespołami QRS i tętnem – powrót spontanicznego krążenia (ROSC). Oceń ABCDE, 12-odprowadzeniowe EKG." };
      return { ...j, msg: j.msg + " Rytm się utrzymuje." };
    }
    // błędne wyładowanie u pacjenta z tętnem: zatrzymanie krążenia (migotanie komór)
    if (state !== "arrest" && j.verdict === "bad") return { ...j, to: "vf", state: "arrest", msg: j.msg + " " + ARREST_MSG };
    if (state !== "arrest" && TACHY.has(slug) && (d.sync || slug === "tdp")) {
      const good = slug === "tdp" ? d.energy >= 150 : d.energy >= ENERGY[slug][0];
      if (ok(good ? .75 : .35)) return { ...j, to: "nsr", state: "stable", msg: j.msg + " Kardiowersja skuteczna: rytm zatokowy." };
      return { ...j, msg: j.msg + " Bez efektu. Możesz powtórzyć (do 3 prób), potem amiodaron 300 mg." };
    }
    return j;
  }
  if (action === "pace") {
    if (!d.on) return { verdict: "ok", msg: "Stymulacja wyłączona.", pacer: null };
    const indicated = BRADY.has(slug) || slug === "asys";
    if (d.ma < d.threshold) return { verdict: "warn", msg: `Iglice bez zespołów QRS: brak uchwycenia przy ${d.ma} mA. Zwiększaj natężenie.`, pacer: { rate: d.rate, capture: false } };
    return { verdict: indicated && state !== "arrest" ? "ok" : "warn", msg: indicated ? `Uchwycenie przy ${d.ma} mA: po każdej iglicy szeroki QRS. Sprawdź tętno (uchwycenie mechaniczne).` : "Uchwycenie jest, ale ten rytm nie wymaga stymulacji.", pacer: { rate: d.rate, capture: true } };
  }
  if (action === "drug") return giveDrug(slug, state, d);
  if (action === "rko") {
    if (state !== "arrest") return { verdict: "bad", msg: "Pacjent ma tętno: nie uciskaj klatki piersiowej." };
    return { verdict: "ok", msg: "RKO 30:2. Po 2 minutach ocena rytmu." };
  }
  return { verdict: "warn", msg: "" };
};

/* stany nagłe: nadpisanie parametrów pacjenta */
const COND = {
  anaph: { name: "Anafilaksja", v: { sbp: 76, dia: 40, rr: 28, spo2: 88, lung: "wheeze", perf: "poor", airway: "stridor", rash: true, gcs: { e: 4, v: 4, m: 6 } } },
  hypo: { name: "Hipoglikemia", v: { glu: 32, gcs: { e: 2, v: 2, m: 4 }, rr: 16, sweat: true } },
  opioid: { name: "Zatrucie opioidami", v: { rr: 5, spo2: 80, pupils: "pin", gcs: { e: 1, v: 2, m: 4 }, airway: "snore" } },
  asthma: { name: "Zaostrzenie astmy", v: { rr: 32, spo2: 87, lung: "wheeze", gcs: { e: 4, v: 4, m: 6 } } },
  edema: { name: "Obrzęk płuc", v: { sbp: 172, dia: 98, rr: 30, spo2: 84, lung: "crackles", gcs: { e: 4, v: 5, m: 6 } } },
  seizure: { name: "Drgawki", v: { seizing: true, gcs: { e: 1, v: 2, m: 4 }, spo2: 89, rr: 22 } },
  bleed: { name: "Krwotok pourazowy", v: { sbp: 82, dia: 48, perf: "poor", bleeding: true, gcs: { e: 4, v: 4, m: 6 }, rr: 24 } },
};
const DEF = { kg: 75, age: 55, gcs: { e: 4, v: 5, m: 6 }, pupils: "normal", airway: "open" };
window.CLIN = { COND, DEF, ROUTE, ENERGY, giveOther, vitals, ARREST_MSG, STATES, STATE_NAME, stateFor, context, perfused, management, judgeShock, simulate, giveDrug, SHOCKABLE, TACHY, BRADY };
})();
