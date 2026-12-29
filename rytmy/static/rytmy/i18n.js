/* Wersja angielska interfejsu: menu, przyciski, nagłówki, etykiety, nazwy rytmów i leków.
   Teksty kliniczne (komunikaty, kryteria, opisy przypadków) pozostają po polsku. */
(() => {
const KEY = "ekg-lang";
const get = () => { try { return localStorage.getItem(KEY) || "pl"; } catch (e) { return "pl"; } };
const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
const lang = get();
const D = {
  "Autor: Bartłomiej Miłak": "Author: Bartłomiej Miłak",
  "Klinika": "Clinic", "Papier EKG": "ECG paper", "Zmień wygląd": "Change look",
  "EKG · ALS · leki · symulator": "ECG · ALS · drugs · simulator", "Nauka EKG, ALS i ratownictwa": "Learning ECG, ALS and emergency care", "Puls Wiedzy (ćwiczenie)": "Puls Wiedzy (exercise)",
  "Częst.": "Rate", "Monitor-defibrylator": "Monitor-defibrillator", "RĘCZNY · DOROSŁY": "MANUAL · ADULT", "STYMULATOR": "PACER", "Stym.": "Pacer",
  "Wybór energii": "Energy select", "Wydruk 12-odprowadzeniowy · 25 mm/s · 10 mm/mV": "12-lead printout · 25 mm/s · 10 mm/mV", "Zamknij": "Close", "Zasilanie": "Power", "· cykl": "· cycle", "Ładuj": "Charge",
  "BRAK TĘTNA": "NO PULSE", "PODAJ ADRENALINĘ 1 MG": "GIVE ADRENALINE 1 MG", "12 odprowadzeń · 25 mm/s · 10 mm/mV": "12 leads · 25 mm/s · 10 mm/mV", "Quiz": "Quiz", "Symulator": "Simulator", "Trening": "Practice", "Atlas": "Atlas",
  "Algorytmy": "Algorithms", "Leki": "Drugs", "Fiszki": "Flashcards", "Przełącz tryb ciemny": "Toggle dark mode", "Tryb ciemny / jasny": "Dark / light mode",
  "Podstawowe": "Basic", "Wszystkie": "All", "Egzamin: 20 pasków": "Exam: 20 strips", "Pasek": "Strip", "Trafione": "Correct", "Seria": "Streak",
  "Z tętnem, stabilny": "Pulse, stable", "Z tętnem, niestabilny": "Pulse, unstable", "Zatrzymanie krążenia": "Cardiac arrest",
  "Mniej energii": "Less energy", "Więcej energii": "More energy", "Wyładowanie": "Shock", "Odpr.": "Lead", "Rozmiar": "Size", "12 odpr.": "12-lead", "Siatka": "Grid",
  "Dźwięk": "Sound", "Zamroź": "Freeze", "Tryb AED": "AED mode", "Jaki to rytm?": "What rhythm is this?", "Sprawdź": "Check", "Podpowiedź": "Hint", "Pokaż odpowiedź": "Show answer",
  "Następny pasek →": "Next strip →", "Nie pamiętasz nazw? Pokaż listę rytmów": "Can't remember the names? Show the list", "np. migotanie przedsionków": "e.g. atrial fibrillation",
  "Scenariusz z oceną": "Graded scenario", "Scenariusz": "Scenario", "Rozpocznij scenariusz": "Start scenario", "Zakończ i oceń": "Finish and grade", "Albo wybierz rytm": "Or pick a rhythm",
  "Stan pacjenta": "Patient state", "Losowy przypadek": "Random case", "Stymulator": "Pacer", "Wolniej": "Slower", "Szybciej": "Faster", "Mniej mA": "Less mA", "Więcej mA": "More mA",
  "Kardiowersja krok po kroku": "Cardioversion step by step", "Pacjent": "Patient", "osłuchaj, zmierz, załóż sprzęt": "auscultate, measure, attach equipment",
  "Opaska uciskowa na udo": "Thigh tourniquet", "Zmierz ciśnienie (mankiet)": "Measure blood pressure (cuff)", "Pulsoksymetr na palec": "Finger pulse oximeter",
  "Zmierz glikemię (glukometr)": "Measure glucose (glucometer)", "Zmierz temperaturę": "Measure temperature", "Badanie": "Exam", "Wywiad SAMPLE": "SAMPLE history", "Drogi oddechowe": "Airway",
  "Stetoskop": "Stethoscope", "Zatrzymaj": "Stop", "Test dźwięku": "Sound test", "Głośność": "Volume", "aortalna": "aortic", "płucna": "pulmonary", "trójdzielna": "tricuspid", "mitralna": "mitral",
  "Płuco prawe – góra": "Right lung – upper", "Płuco lewe – góra": "Left lung – upper", "Płuco prawe – dół": "Right lung – lower", "Płuco lewe – dół": "Left lung – lower",
  "Ciśnienie": "Blood pressure", "mankiet → wynik na monitorze": "cuff → result on monitor", "Glikemia": "Glucose", "glukometr, mg/dl": "glucometer, mg/dl", "Temperatura": "Temperature",
  "termometr, °C": "thermometer, °C", "Pulsoksymetr": "Pulse oximeter", "kliknij, żeby zdjąć / założyć": "click to remove / attach", "Tlenoterapia": "Oxygen therapy", "Bez tlenu": "No oxygen",
  "Kaniula donosowa 2–4 l/min": "Nasal cannula 2–4 l/min", "Maska prosta 6–10 l/min": "Simple mask 6–10 l/min", "Maska z rezerwuarem 15 l/min": "Non-rebreather mask 15 l/min",
  "Ustaw parametry pacjenta": "Set patient parameters", "SpO₂ bez tlenu (%)": "SpO₂ on room air (%)", "Ciśnienie skurczowe": "Systolic pressure", "Ciśnienie rozkurczowe": "Diastolic pressure",
  "Oddechy/min": "Breaths/min", "Glikemia (mg/dl)": "Glucose (mg/dl)", "Temperatura (°C)": "Temperature (°C)", "Płuca": "Lungs", "Serce": "Heart", "Masa ciała (kg)": "Body weight (kg)", "Wiek (lata)": "Age (years)",
  "Szmer pęcherzykowy prawidłowy": "Normal vesicular breath sounds", "Trzeszczenia u podstaw (np. obrzęk płuc)": "Basal crackles (e.g. pulmonary oedema)", "Świsty wydechowe (np. astma, POChP)": "Expiratory wheeze (e.g. asthma, COPD)",
  "Brak szmeru po prawej (np. odma)": "Absent sounds on the right (e.g. pneumothorax)", "Brak szmeru po lewej (np. odma)": "Absent sounds on the left (e.g. pneumothorax)", "Brak oddechu": "Not breathing",
  "Tony serca prawidłowe": "Normal heart sounds", "Szmer skurczowy (np. stenoza aortalna)": "Systolic murmur (e.g. aortic stenosis)", "Brak tonów serca": "No heart sounds",
  "Odwracalne przyczyny – 4H i 4T": "Reversible causes – 4H and 4T", "szukaj, zgłoś, usuń": "find, report, fix", "USG przyłóżkowe": "Point-of-care ultrasound", "Odbarczenie odmy": "Needle decompression",
  "Nakłucie osierdzia": "Pericardiocentesis", "Ogrzewanie czynne": "Active rewarming", "Tromboliza": "Thrombolysis", "Twoja diagnoza": "Your diagnosis", "wybierz przyczynę…": "choose a cause…",
  "Hipoksja": "Hypoxia", "Hipowolemia": "Hypovolaemia", "Hipotermia": "Hypothermia", "Odma prężna": "Tension pneumothorax", "Tamponada serca": "Cardiac tamponade", "Zatorowość płucna": "Pulmonary embolism",
  "Toksyny (leki trójpierścieniowe)": "Toxins (tricyclic antidepressants)", "Hiperkaliemia": "Hyperkalaemia", "Zgłoś przyczynę": "Report cause", "Rozpocznij uciskanie (RKO)": "Start compressions (CPR)",
  "Zatrzymaj uciskanie": "Stop compressions", "RKO i elektrody": "CPR and pads", "uciskanie, metronom, teletransmisja, artefakty": "compressions, metronome, teletransmission, artefacts", "Naklej elektrody": "Attach pads", "Elektrody naklejone": "Pads attached", "Metronom 110/min": "Metronome 110/min", "Komunikaty głosowe zespołu": "Team voice prompts", "Uciska:": "Compressing:",
  "Zmiana uciskającego": "Swap compressor", "Artefakty:": "Artefacts:", "Odłączona elektroda": "Lead off", "Drżenie mięśni": "Muscle tremor", "Zakłócenia 50 Hz": "50 Hz interference",
  "Leki w ampułkach": "Ampoule drugs", "wybierz, nabierz, rozcieńcz i podaj": "pick, draw up, dilute and give", "Metaboliczne": "Metabolic", "Krążenie": "Circulation", "Oddech": "Breathing",
  "Przeciwalergiczne i sterydy": "Antiallergic and steroids", "Uspokajające i przeciwdrgawkowe": "Sedatives and anticonvulsants", "Przeciwbólowe": "Analgesics", "Odtrutki": "Antidotes", "Przeciwwymiotne": "Antiemetics",
  "Wybierz ampułkę z tacy.": "Pick an ampoule from the tray.", "Nabierz lek": "Draw up", "Otwórz kolejną ampułkę": "Open another ampoule", "Dopełnij NaCl 0,9%": "Top up with 0.9% NaCl", "Dopełnij glukozą 5%": "Top up with 5% glucose",
  "Wylej i zacznij od nowa": "Discard and start again", "Droga": "Route", "Podaj": "Give", "Podaj pacjentowi i.v./i.o.": "Give i.v./i.o.", "całość": "all", "Inne leki i płyny": "Other drugs and fluids",
  "tabletki, nebulizacje, aerozol, wlewy": "tablets, nebulisers, spray, infusions", "Dziennik": "Log", "Karta MCR": "Run sheet", "Ćwiczenie dnia": "Daily workout", "Codzienna porcja: ok. 15 minut": "Daily dose: about 15 minutes",
  "Zrobione – brawo!": "Done – well done!", "dni z rzędu": "days in a row", "Rozpoznaj 5 pasków": "Identify 5 strips", "3 zadania z pomiarów lub opisu": "3 measuring or reporting tasks", "1 scenariusz w symulatorze": "1 simulator scenario", "10 fiszek": "10 flashcards",
  "Trening z zapisem": "Practice with a tracing", "pomiary suwakiem i pełny opis EKG": "caliper measurements and full ECG report", "Pomiary": "Measurements", "Pełny opis": "Full report", "Zadanie": "Task",
  "Zmierz szerokość QRS": "Measure QRS width", "Zmierz odstęp PR": "Measure the PR interval", "Zmierz częstość komór": "Measure the ventricular rate", "Zmierz odstęp QT i policz QTc": "Measure QT and calculate QTc", "Określ oś serca": "Determine the cardiac axis",
  "Opisz cały zapis": "Report the whole ECG", "Odprowadzenie": "Lead", "Wynik:": "Score:", "Następne zadanie →": "Next task →", "Ściąga z pomiarów": "Measurement cheat sheet", "Częstość": "Rate", "Kratki": "Grid boxes", "Oś": "Axis",
  "wynik": "result", "Oceń opis": "Grade report", "Rozpoznanie": "Diagnosis", "Odcinek ST": "ST segment", "Oś serca": "Cardiac axis", "Częstość komór /min": "Ventricular rate /min", "wybierz…": "choose…",
  "Miarowy": "Regular", "Niemiarowy": "Irregular", "Prawidłowy (120–200 ms)": "Normal (120–200 ms)", "Wydłużony": "Prolonged", "Skrócony": "Short", "Nie do oceny / brak P": "Not assessable / no P waves",
  "Wąskie (< 120 ms)": "Narrow (< 120 ms)", "Szerokie (≥ 120 ms)": "Broad (≥ 120 ms)", "Bez istotnych zmian": "No significant change", "Uniesienie ST": "ST elevation", "Obniżenie ST": "ST depression",
  "Prawidłowa (−30° do +90°)": "Normal (−30° to +90°)", "Odchylona w lewo": "Left axis deviation", "Odchylona w prawo": "Right axis deviation", "Skrajna (nieokreślona)": "Extreme (indeterminate)",
  "Zatokowe": "Sinus", "Nadkomorowe": "Supraventricular", "Bloki przewodzenia": "Conduction blocks", "Komorowe": "Ventricular", "Inne": "Other", "Zmiany w 12 odprowadzeniach": "12-lead patterns",
  "Inny przykład": "Another example", "Miarowość": "Regularity", "Załamki P": "P waves", "Odstęp PR": "PR interval", "Zespoły QRS": "QRS complexes", "Częstość komór w tym przykładzie:": "Ventricular rate in this example:",
  "Postępowanie": "Management", "Bradykardia": "Bradycardia", "Tachykardia": "Tachycardia", "Po powrocie krążenia": "Post-ROSC", "Zatrzymanie krążenia u dorosłych (ALS)": "Adult cardiac arrest (ALS)",
  "Do defibrylacji": "Shockable", "VF, VT bez tętna": "VF, pulseless VT", "Nie do defibrylacji": "Non-shockable", "PEA, asystolia": "PEA, asystole", "W trakcie RKO": "During CPR", "Odwracalne przyczyny: 4H i 4T": "Reversible causes: 4H and 4T",
  "Tak": "Yes", "Nie: czy jest ryzyko asystolii?": "No: is there a risk of asystole?", "Tachykardia z tętnem": "Tachycardia with a pulse", "Tak: niestabilny": "Yes: unstable", "Trzepotanie, SVT": "Flutter, SVT",
  "VT z tętnem": "VT with a pulse", "Polimorficzny VT": "Polymorphic VT", "Nie: stabilny": "No: stable", "Po powrocie spontanicznego krążenia (ROSC)": "After return of spontaneous circulation (ROSC)", "Od razu": "Immediately", "Dalej": "Then",
  "Kalkulator dawek": "Dose calculator", "według wieku i masy ciała (dzieci)": "by age and weight (children)", "Adrenalina w NZK": "Adrenaline in arrest", "Defibrylacja": "Defibrillation", "Amiodaron w NZK": "Amiodarone in arrest",
  "Adenozyna (SVT)": "Adenosine (SVT)", "Atropina (bradykardia)": "Atropine (bradycardia)", "Adrenalina i.m. (anafilaksja)": "IM adrenaline (anaphylaxis)", "Kardiowersja": "Cardioversion", "Hipoglikemia": "Hypoglycaemia",
  "Płyny we wstrząsie": "Fluids in shock", "Rurka dotchawicza": "Endotracheal tube", "RKO": "CPR", "Ćwiczenie: przygotuj strzykawkę": "Exercise: prepare a syringe", "Inne zadanie": "Another task", "Sprawdź strzykawkę": "Check syringe",
  "Leki w karetce": "Ambulance drugs", "ampułki, tabletki, nebulizacje, aerozole, płyny": "ampoules, tablets, nebulisers, sprays, fluids", "Adrenalina": "Adrenaline", "Amiodaron": "Amiodarone", "Atropina": "Atropine",
  "Adenozyna": "Adenosine", "Siarczan magnezu 20%": "Magnesium sulfate 20%", "Lidokaina 2%": "Lidocaine 2%", "Furosemid": "Furosemide", "Heparyna": "Heparin", "Kwas traneksamowy": "Tranexamic acid",
  "Kwas acetylosalicylowy": "Aspirin", "Klopidogrel": "Clopidogrel", "Nitrogliceryna": "Nitroglycerin", "Kaptopryl": "Captopril", "Salbutamol (iniekcja)": "Salbutamol (injection)", "Salbutamol (nebulizacja)": "Salbutamol (nebuliser)",
  "Budezonid (nebulizacja)": "Budesonide (nebuliser)", "Glukoza 20%": "Glucose 20%", "Glukagon": "Glucagon", "Wodorowęglan sodu 8,4%": "Sodium bicarbonate 8.4%", "Morfina": "Morphine", "Metamizol": "Metamizole", "Drotaweryna": "Drotaverine",
  "Metoksyfluran": "Methoxyflurane", "Hydroksyzyna": "Hydroxyzine", "Klonazepam": "Clonazepam", "Deksametazon": "Dexamethasone", "Hydrokortyzon": "Hydrocortisone", "Klemastyna": "Clemastine", "Metoklopramid": "Metoclopramide",
  "Nalokson": "Naloxone", "Płyny": "Fluids", "Płyn zbilansowany": "Balanced crystalloid", "Płyn wieloelektrolitowy izotoniczny": "Isotonic balanced crystalloid", "Tlen medyczny": "Medical oxygen", "Paracetamol (wlew)": "Paracetamol (infusion)",
  "Paracetamol (doustnie / doodbytniczo)": "Paracetamol (oral / rectal)", "Diazepam (wlewka doodbytnicza)": "Diazepam (rectal tube)", "Lidokaina (żel)": "Lidocaine (gel)", "NaCl 0,9% (wlew)": "0.9% NaCl (infusion)", "Glukoza 5% (wlew)": "Glucose 5% (infusion)",
  "szybkie powtórki – częściej wracają te, których nie znasz": "quick reviews – cards you don't know come back more often", "Zacznij od nowa": "Start over", "Dzieci": "Children", "Ocena": "Assessment",
  "Pokaż odpowiedź ": "Show answer", "Wiedziałem": "I knew it", "Nie wiedziałem": "I didn't know", "nowe": "new", "słabo": "weak", "średnio": "fair", "dobrze": "good", "umiem": "mastered",
  "Oś czasu": "Timeline", "Podsumowanie": "Summary", "Drukuj raport / zapisz PDF": "Print report / save PDF", "Kopiuj tekst": "Copy text",
  "Dobre działania": "Correct actions", "0 – bez dobrych działań nie ma punktów": "0 – no correct actions, no points",
  "Moje wyniki": "My results", "Tryb instruktora": "Instructor mode", "Ekran kursanta (kod sali)": "Student screen (room code)", "Zaloguj": "Log in", "Załóż konto": "Sign up", "Wyloguj": "Log out",
};
const PARTS = { "Ból w klatce piersiowej": "Chest pain", "Kołatanie serca": "Palpitations", "Zasłabnięcie w domu": "Collapse at home", "Nagłe zatrzymanie krążenia": "Sudden cardiac arrest",
  "Kołatanie i wstrząs": "Palpitations and shock", "kardiowersja": "cardioversion", "Częstoskurcz z szerokimi QRS z tętnem": "Broad-complex tachycardia with a pulse", "Duszność po jedzeniu": "Breathless after eating",
  "Nieprzytomny cukrzyk": "Unconscious diabetic", "Nieprzytomny na klatce schodowej": "Unconscious in a stairwell", "Atak astmy": "Asthma attack", "Duszność w nocy": "Breathless at night", "Drgawki w sklepie": "Seizure in a shop",
  "Wypadek motocyklowy": "Motorbike crash", "NZK": "Cardiac arrest", "znajdź przyczynę (4H/4T)": "find the cause (4H/4T)", "Dorosły, przyczyna losowa": "Adult, random cause", "Nagłe zaburzenia mowy": "Sudden speech problems",
  "Uraz głowy po upadku": "Head injury after a fall", "Oparzenie w kuchni": "Kitchen burn", "Poród w domu": "Home birth", "Wychłodzony bezdomny": "Hypothermic rough sleeper", "Gorączka i splątanie": "Fever and confusion",
  "Dziecko po podtopieniu": "Child after drowning", "Dziecko z kołataniem serca": "Child with palpitations", "Omdlenia u pacjentki z długim QT": "Syncope with long QT" };
const RX = [[/^Mężczyzna, (\d+) lat[a]?$/, "Man, $1"], [/^Kobieta, (\d+) lat[a]?(, .*)?$/, "Woman, $1$2"], [/^Chłopiec, (\d+) lat[a]?, (\d+) kg$/, "Boy, $1, $2 kg"], [/^Dziewczynka, (\d+) lat[a]?, (\d+) kg$/, "Girl, $1, $2 kg"],
  [/^(\d+)\. tydzień$/, "week $1"], [/^Osłuchaj: (.*)$/, (m, x) => "Auscultate: " + (D[x] || x)], [/^Algorytm: (.*) →$/, (m, x) => "Algorithm: " + (D[x] || x) + " →"]];
let RN = {};
let FR = null, FD = {};
const buildFR = () => {
  const src = Object.assign({}, window.EN_DICT || {}, D);
  Object.assign(src, PARTS);
  Object.entries(RN).forEach(([p, e]) => { const ps = p.replace(/ \(.*\)/, ""), es = e.replace(/ \(.*\)/, ""); [[p, e], [ps, es]].forEach(([x, y]) => { src[x] = y; src[x.charAt(0).toLowerCase() + x.slice(1)] = y.charAt(0).toLowerCase() + y.slice(1); }); });
  FD = src;
  const keys = Object.keys(src).filter(k => k.length >= 3 || /[ąćęłńóśźż]/i.test(k)).sort((a, b) => b.length - a.length);
  const esc = k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  FR = keys.length ? new RegExp(keys.map(k => (/^[\p{L}\p{N}]/u.test(k) ? "(?<![\\p{L}\\p{N}])" : "") + esc(k) + (/[\p{L}\p{N}]$/u.test(k) ? "(?![\\p{L}\\p{N}])" : "")).join("|"), "gu") : null;
};
/* tłumaczenie dowolnego tekstu: najpierw całość, potem fragmenty (komunikaty sklejane z liczbami) */
const tx = s => { if (lang !== "en" || !s) return s; const t = tr(s.trim()); if (t) return s.replace(s.trim(), t); if (!FR) buildFR(); return FR ? s.replace(FR, m => FD[m] || m) : s; };
const tr = s => { if (lang === "en" && window.EN_DICT && window.EN_DICT[s] && window.EN_DICT[s] !== s) return window.EN_DICT[s]; const t = tr0(s); if (t && t !== s) return t; if (lang !== "en") return null;
  if (!FR) buildFR(); if (!FR) return null; const r = s.replace(FR, m => FD[m] || m); return r !== s ? r : null; };
const tr0 = s => {
  if (D[s]) return D[s]; if (RN[s]) return RN[s];
  for (const [re, to] of RX) if (re.test(s)) return s.replace(re, to);
  if (s.includes(" – ")) { const p = s.split(" – "), t = p.map(x => D[x] || PARTS[x] || RN[x] || RX.reduce((a, [re, to]) => re.test(a) ? a.replace(re, to) : a, x)); if (t.some((x, i) => x !== p[i])) return t.join(" – "); }
  return null;
};
const ATTR = ["placeholder", "aria-label", "title", "aria-valuetext"];
const walk = root => {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = it.nextNode())) { const raw = n.nodeValue, s = raw.trim(); if (!s || s.length > 4000 || n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) continue; const t = tr(s); if (t) n.nodeValue = raw.replace(s, t); }
  if (root.querySelectorAll) root.querySelectorAll("[placeholder],[aria-label],[title],[aria-valuetext]").forEach(el => ATTR.forEach(a => { const v = el.getAttribute(a); const t = v && tr(v.trim()); if (t) el.setAttribute(a, t); }));
};
const btn = () => document.querySelectorAll("[data-lang-toggle]").forEach(b => { b.textContent = lang === "en" ? "PL" : "EN"; b.title = lang === "en" ? "Polski" : "English"; b.setAttribute("aria-label", lang === "en" ? "Przełącz na polski" : "Switch to English"); });
document.addEventListener("click", e => { if (e.target.closest("[data-lang-toggle]")) { set(lang === "en" ? "pl" : "en"); location.reload(); } });
const init = () => {
  btn();
  if (lang !== "en") return;
  document.documentElement.lang = "en";
  const rh = (window.LOCAL && window.LOCAL.RH) || []; RN = Object.fromEntries(rh.filter(r => r.name_en).map(r => [r.name, r.name_en])); FR = null;
  walk(document.body);
  let busy = false;
  new MutationObserver(ms => { if (busy) return; busy = true; try { ms.forEach(m => { if (m.type === "characterData") { const s = m.target.nodeValue.trim(), t = s && tr(s); if (t) m.target.nodeValue = m.target.nodeValue.replace(s, t); } else m.addedNodes.forEach(x => { if (x.nodeType === 1) walk(x); else if (x.nodeType === 3) { const s = x.nodeValue.trim(), t = s && tr(s); if (t) x.nodeValue = x.nodeValue.replace(s, t); } }); }); } finally { busy = false; } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
window.I18N = { lang, tr, tx };
})();
