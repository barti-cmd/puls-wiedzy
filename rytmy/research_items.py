"""Narzędzia badawcze: test wstępny/końcowy (wersje A i B) oraz kwestionariusz SUS.

Część EKG: w obu wersjach te same 12 kategorii rytmów, inna kolejność i inne (losowo generowane) zapisy.
Część ALS: po 10 pytań jednokrotnego wyboru na wersję, opartych na Wytycznych ERC 2025 (zaawansowane zabiegi resuscytacyjne u dorosłych;
polskie tłumaczenie Polskiej Rady Resuscytacji). Terminologia zgodna z tłumaczeniem PRR.
UWAGA: przed badaniem pytania musi zatwierdzić ekspert (trafność treściowa) – patrz protokół.
"""

ECG_A = ["sbrady", "af", "vt", "avb1", "nsr", "svt", "asys", "mob2", "afl", "vf", "stachy", "avb3"]
ECG_B = ["af", "avb3", "nsr", "vf", "mob2", "stachy", "svt", "asys", "avb1", "sbrady", "vt", "afl"]

ALS_A = [
    ("Jaka jest zalecana głębokość uciśnięć klatki piersiowej u dorosłego?",
     ["3–4 cm", "5–6 cm", "7–8 cm", "Co najmniej 8 cm"], 1),
    ("Z jaką częstością uciska się klatkę piersiową u dorosłego?",
     ["60–80/min", "80–100/min", "100–120/min", "120–140/min"], 2),
    ("Kiedy po raz pierwszy podaje się adrenalinę u pacjenta w migotaniu komór?",
     ["Natychmiast po rozpoznaniu zatrzymania krążenia", "Po 1. defibrylacji", "Po 3. defibrylacji", "Po 5. defibrylacji"], 2),
    ("Jaką dawkę amiodaronu podaje się po 3. nieskutecznej defibrylacji?",
     ["150 mg", "300 mg", "450 mg", "600 mg"], 1),
    ("Kiedy należy podać pierwszą dawkę adrenaliny w asystolii?",
     ["Jak najszybciej po uzyskaniu dostępu naczyniowego", "Po 2 minutach RKO", "Po 3. pętli RKO", "Nie podaje się jej"], 0),
    ("Jaki jest stosunek uciśnięć do oddechów przed zaawansowanym zabezpieczeniem drożności dróg oddechowych?",
     ["15:2", "30:2", "30:1", "Uciśnięcia ciągłe, 10 oddechów/min"], 1),
    ("Jak długa może być przerwa w uciśnięciach klatki piersiowej związana z defibrylacją?",
     ["Poniżej 5 s", "Około 10 s", "15–20 s", "Do 30 s"], 0),
    ("Która z przyczyn należy do grupy „4T”?",
     ["Hipoksja", "Hipowolemia", "Odma prężna", "Hipotermia"], 2),
    ("Nagły, wyraźny wzrost EtCO₂ w trakcie RKO najczęściej wskazuje na:",
     ["Intubację przełyku", "Powrót spontanicznego krążenia (ROSC)", "Hiperwentylację", "Rozłączenie układu oddechowego"], 1),
    ("Lekiem pierwszego wyboru w bradykardii z objawami zagrożenia życia jest:",
     ["Adenozyna 6 mg", "Atropina 500 µg i.v.", "Amiodaron 300 mg", "Metoprolol 5 mg"], 1),
]

ALS_B = [
    ("Z jaką częstością wentyluje się pacjenta po zaawansowanym zabezpieczeniu drożności dróg oddechowych (uciśnięcia ciągłe)?",
     ["6/min", "10/min", "16/min", "20/min"], 1),
    ("Kiedy podaje się drugą dawkę amiodaronu (150 mg) w VF/pVT?",
     ["Po 3. defibrylacji", "Po 4. defibrylacji", "Po 5. defibrylacji", "Drugiej dawki się nie podaje"], 2),
    ("Jak często powtarza się adrenalinę podczas resuscytacji?",
     ["Co 1–2 min", "Co 3–5 min", "Co 8–10 min", "Tylko raz"], 1),
    ("Jaka powinna być energia pierwszego wyładowania defibrylatora dwufazowego (fala inna niż impulsowa)?",
     ["50 J", "100 J", "Co najmniej 150 J", "4 J/kg"], 2),
    ("Częstoskurcz z szerokimi zespołami QRS, pacjent ma tętno i jest we wstrząsie. Co należy zrobić?",
     ["Podać adenozynę", "Wykonać zsynchronizowaną kardiowersję elektryczną", "Wykonać wyładowanie niezsynchronizowane", "Obserwować pacjenta"], 1),
    ("Który dostęp naczyniowy należy w pierwszej kolejności próbować uzyskać u dorosłego z zatrzymaniem krążenia?",
     ["Doszpikowy od razu", "Dożylny; doszpikowy, gdy 2 próby dożylne będą nieskuteczne", "Dotchawiczy", "Centralny żylny"], 1),
    ("Które rytmy zatrzymania krążenia są rytmami do defibrylacji?",
     ["Asystolia i PEA", "VF i VT bez tętna", "Bradykardia i blok przedsionkowo-komorowy III stopnia", "Każdy rytm zatrzymania krążenia"], 1),
    ("Która z przyczyn należy do grupy „4H”?",
     ["Tamponada serca", "Odma prężna", "Hiperkaliemia", "Zatorowość płucna"], 2),
    ("Jaki jest docelowy zakres SpO₂ po powrocie spontanicznego krążenia (ROSC)?",
     ["85–88%", "90–92%", "94–98%", "100%"], 2),
    ("Stabilny hemodynamicznie, miarowy częstoskurcz z wąskimi zespołami QRS. Co należy zrobić najpierw?",
     ["Kardiowersja elektryczna", "Stymulacja nerwu błędnego (np. zmodyfikowana próba Valsalvy)", "Amiodaron 300 mg", "Adrenalina 1 mg"], 1),
]

SUS = [
    "Myślę, że chciał(a)bym często korzystać z tej platformy.",
    "Platforma wydała mi się niepotrzebnie skomplikowana.",
    "Platforma była łatwa w użyciu.",
    "Myślę, że do korzystania z platformy potrzebował(a)bym pomocy osoby znającej się na technice.",
    "Funkcje platformy były dobrze ze sobą połączone.",
    "W platformie było zbyt wiele niespójności.",
    "Myślę, że większość osób bardzo szybko nauczy się korzystać z tej platformy.",
    "Korzystanie z platformy było bardzo uciążliwe.",
    "Czułem(-am) się bardzo pewnie, korzystając z platformy.",
    "Musiałem(-am) nauczyć się wielu rzeczy, zanim zacząłem(-ęłam) sprawnie korzystać z platformy.",
]

FORMS = {"A": (ECG_A, ALS_A), "B": (ECG_B, ALS_B)}

CONSENT = """Zapraszamy do udziału w badaniu, które sprawdza, czy platforma Puls Wiedzy pomaga w nauce rozpoznawania zaburzeń rytmu serca i postępowania według zaawansowanych zabiegów resuscytacyjnych (ALS).

Przebieg: najpierw wypełnisz test wstępny (ok. 15 minut). Następnie przez okres nauki będziesz korzystać z materiałów przypisanych Twojej grupie – grupę wybiera losowo program komputerowy. Na koniec wypełnisz test końcowy i krótką ankietę o łatwości korzystania z platformy (ok. 20 minut). Platforma zapisuje Twoje wyniki testów oraz liczbę i rodzaj wykonanych ćwiczeń.

Udział jest dobrowolny i nie ma wpływu na zaliczenie przedmiotu ani na oceny. Możesz wycofać się w każdej chwili bez podawania przyczyny – Twoje dane badawcze zostaną wtedy usunięte.

Dane analizuje się wyłącznie zbiorczo, pod numerem uczestnika (np. P014), bez imienia, nazwiska i nazwy konta. Administratorem danych jest kierownik badania. Szczegółowe informacje, w tym o Twoich prawach wynikających z RODO, zawiera informacja dla uczestnika, którą otrzymasz od prowadzącego."""
