/* Symulator patologii (zakładka EKG): ustawienia i opisy 37 rytmów z Atlasu oraz obsługa ekranu. Silnik: basics-sim.js. */
(() => {
/* miejsca na podpisy wokół serca */
const TL = [88, 26, "end"], TR = [352, 22, "start"], ML = [64, 346, "end"], BR = [402, 444, "start"], BO = [140, 479, "middle"];
const SA = [120, 149], AV = [190, 252], co = (s, slot, p) => [s, ...slot, ...p];

/* k = siła skurczu, R = opór naczyń, at = praca przedsionków, kind = zespół QRS, zones = chore strefy, ov = nakładki, co = podpisy,
   lead = odprowadzenie na pasku, ld = co widać w odprowadzeniach, el / me / ek / im = prąd, skurcz, zapis, znaczenie, s = zdanie przy tempie rzeczywistym */
const P = {
nsr: { co: [co("węzeł zatokowy nadaje rytm", TL, SA), co("węzeł AV zwalnia impuls", ML, AV), co("obie komory kurczą się razem", BR, [366, 412])],
  s: "Zdrowe serce: każdy impuls przechodzi całą drogę i każde uderzenie daje tętno.",
  el: "Węzeł zatokowy wysyła 60–100 impulsów na minutę. Każdy przechodzi przez przedsionki, węzeł AV, pęczek Hisa i obie odnogi.",
  me: "Przedsionki kurczą się tuż przed komorami i dopychają do nich krew. Potem obie komory kurczą się razem.",
  ek: "Przed każdym QRS stoi jednakowy załamek P, odstęp PQ jest stały, a QRS wąski.",
  im: "To wzorzec. Przy każdej patologii możesz włączyć porównanie i zobaczyć zdrowe serce obok chorego." },
sbrady: { R: 1.42, co: [co("węzeł zatokowy działa za wolno", TL, SA)],
  s: "Droga impulsu jest prawidłowa, tylko impulsów jest za mało.",
  el: "Węzeł zatokowy wysyła mniej niż 60 impulsów na minutę. Droga impulsu jest prawidłowa.",
  me: "Przerwy między skurczami są długie, więc komory napełniają się mocniej i jeden wyrzut jest większy. Przy bardzo wolnym rytmie to nie wystarcza i do narządów płynie mniej krwi.",
  ek: "Prawidłowe P przed każdym QRS, tylko rzadziej.",
  im: "U sportowców i we śnie bywa normą. Jest groźna, gdy powoduje spadek ciśnienia, omdlenie, ból w klatce lub duszność." },
stachy: { R: .8, co: [co("węzeł zatokowy przyspiesza", TL, SA)],
  s: "Serce bije szybko, ale w prawidłowej kolejności. Rozkurcz jest krótszy.",
  el: "Węzeł zatokowy wysyła ponad 100 impulsów na minutę, bo organizm potrzebuje większego przepływu krwi.",
  me: "Skraca się głównie rozkurcz. Komory mają mniej czasu na napełnienie, a mięsień zużywa więcej tlenu.",
  ek: "P przed każdym QRS. Przy szybkim rytmie P zbliża się do poprzedniego załamka T.",
  im: "To objaw, a nie choroba. Szukaj przyczyny: gorączka, ból, odwodnienie, krwawienie, lęk, niedotlenienie." },
sarr: { co: [co("rytm faluje razem z oddechem", TL, SA)],
  s: "Przy wdechu serce przyspiesza, przy wydechu zwalnia. To norma.",
  el: "Przy wydechu nerw błędny zwalnia węzeł zatokowy, przy wdechu jego wpływ słabnie i rytm przyspiesza.",
  me: "Kolejność skurczów jest prawidłowa. Zmienia się tylko czas napełniania, więc kolejne wyrzuty różnią się nieznacznie.",
  ek: "Załamki P są jednakowe, odstęp PQ stały, a odstępy RR płynnie się wydłużają i skracają.",
  im: "Zjawisko prawidłowe, częste u dzieci i młodych osób. Nie wymaga leczenia." },
af: { at: "af", k: .85, fill: 2.4, R: 1.2, lead: "V1", dur: 1.15, win: 2, co: [co("chaotyczne fale w przedsionkach", TR, [366, 158]), co("węzeł AV przepuszcza tylko część impulsów", ML, AV)],
  v: [{ n: "Szybka praca komór", o: { rate: 128 } }, { n: "Wolniejsza praca komór", o: { rate: 78 }, k: 1.1, fill: 1.1, R: 1.15, s: "Węzeł AV przepuszcza mniej fal. Komory mają więcej czasu na napełnienie, więc prawie każde uderzenie daje tętno." }],
  s: "Przedsionki drżą, a komory biją nierówno. Każdy wyrzut ma inną siłę.",
  el: "Po przedsionkach krąży naraz wiele chaotycznych fal, 350–600 na minutę. Węzeł AV przepuszcza tylko część z nich, w nieregularnych odstępach.",
  me: "Przedsionki drżą zamiast się kurczyć, więc nie dopychają krwi do komór. Komory napełniają się raz dłużej, raz krócej. Po krótkiej przerwie wyrzut bywa tak słaby, że nie czuć go na tętnicy.",
  ek: "Brak załamków P, linia podstawowa faluje, a każdy odstęp RR jest inny.",
  im: "W uszku lewego przedsionka krew zalega i może powstać skrzeplina, a z niej udar mózgu. Długo utrzymujący się szybki rytm osłabia serce." },
afl: { at: "fl", aAmp: .42, k: .8, fill: 2.7, R: 1.3, dur: 1.15, win: 2, lead: "III", ov: ["flutter"], co: [co("jedna fala krąży w prawym przedsionku", TL, [62, 196]), co("węzeł AV przepuszcza tylko część fal", ML, AV)],
  v: [{ n: "Przewodzenie 2:1", o: { ratio: 2 } }, { n: "Przewodzenie 3:1", o: { ratio: 3 }, k: .94, fill: 2.1, R: 1.2 }, { n: "Przewodzenie 4:1", o: { ratio: 4 }, k: 1, fill: 1.3, R: 1.2 }],
  s: "Fala krąży w kółko po prawym przedsionku, a węzeł AV wybiera, które okrążenia przejdą do komór.",
  el: "Jedna fala krąży w prawym przedsionku około 300 razy na minutę: w górę przegrodą, w dół ścianą boczną i z powrotem przez cieśń przy zastawce trójdzielnej. Węzeł AV przepuszcza co drugie, trzecie albo czwarte okrążenie.",
  me: "Przedsionki kurczą się bardzo szybko i płytko, więc słabo dopychają krew. Przy przewodzeniu 2:1 komory biją około 150/min i nie zdążą się dobrze napełnić.",
  ek: "W II, III i aVF fale F jak zęby piły. Rytm komór jest zwykle miarowy.",
  im: "Przy przewodzeniu 1:1 komory mogą przyspieszyć do około 300/min i serce przestaje skutecznie pompować. Tak jak w migotaniu przedsionków rośnie ryzyko udaru." },
svt: { at: "av", svt: 1, k: .72, fill: 3.6, R: 1.36, node: 1, win: 1.4, ov: ["avnrt"], co: [co("impuls krąży w okolicy węzła AV", ML, [182, 252])],
  s: "Impuls krąży w małej pętli i przy każdym okrążeniu pobudza całe serce.",
  el: "Tu pokazana jest najczęstsza postać u dorosłych (AVNRT): impuls krąży w małej pętli w okolicy węzła AV. Przy każdym okrążeniu pobudza komory w dół i przedsionki w górę niemal w tej samej chwili.",
  me: "Przedsionki kurczą się, gdy zastawki do komór są już zamknięte. Krew cofa się do żył, a na szyi widać tętnienie. Komory nie zdążą się napełnić, więc wyrzut jest mały.",
  ek: "Rytm 150–220/min, równy jak od linijki. QRS wąskie, a P schowane w QRS albo tuż za nim.",
  im: "Zaczyna się i kończy nagle. Zabiegi pobudzające nerw błędny lub adenozyna przerywają pętlę w węźle AV. Pacjent niestabilny wymaga kardiowersji." },
avb1: { co: [co("węzeł AV przewodzi za wolno", ML, AV)],
  s: "Każdy impuls dochodzi do komór, tylko czeka w węźle AV za długo.",
  el: "Każdy impuls dochodzi do komór, ale od początku załamka P do QRS mija ponad 200 ms. Najczęściej zwalnia go węzeł AV.",
  me: "Komory kurczą się prawidłowo. Przedsionki kończą skurcz wcześniej niż zwykle, więc przy bardzo długim PQ gorzej dopychają krew.",
  ek: "Każde P ma swój QRS, a odstęp PQ jest stały i dłuższy niż jedna duża kratka.",
  im: "Zwykle łagodny. Sprawdź leki zwalniające węzeł AV i obserwuj, czy blok się nie pogłębia." },
mob1: { o: { }, loop: 1, dur: 1.5, win: 2, block: [[214, 262, 1]], co: [co("węzeł AV co kilka uderzeń zatrzymuje impuls", ML, AV)],
  s: "Coraz dłuższe czekanie w węźle AV, aż jeden impuls nie przejdzie.",
  el: "Węzeł AV przewodzi z każdym uderzeniem wolniej, aż jeden impuls w ogóle nie przejdzie. Po przerwie węzeł odpoczywa i cykl zaczyna się od nowa.",
  me: "Po zablokowanym impulsie przedsionki się kurczą, a komory nie. Mają za to więcej czasu na napełnienie, więc następny wyrzut jest mocniejszy.",
  ek: "Odstęp PQ wydłuża się z uderzenia na uderzenie, aż po jednym z P nie ma QRS.",
  im: "Blok leży zwykle w samym węźle AV i rzadko przechodzi w całkowity. Leczy się go, gdy daje objawy." },
mob2: { kind: "rbbb", cut: "R", stop: "his", loop: 1, dur: 1.5, win: 2, lead: "II", block: [[229, 269, 1], [252, 340]], co: [co("blok poniżej węzła AV", ML, [222, 268]), co("prawa odnoga nie przewodzi", BO, [250, 348])],
  s: "Impulsy przechodzą bez opóźnienia, aż nagle któryś nie dojdzie do komór.",
  el: "Uszkodzenie leży poniżej węzła AV: w pęczku Hisa lub jego odnogach. Impulsy przechodzą z tym samym opóźnieniem, aż któryś nagle nie przejdzie.",
  me: "Komory opuszczają całe uderzenia. Ciśnienie w tętnicy opada aż do następnego skurczu.",
  ek: "Odstęp PQ jest stały, a po jednym z P nie ma QRS. Zespoły często są szerokie, tutaj w kształcie bloku prawej odnogi.",
  im: "Może nagle przejść w blok całkowity lub asystolię. Zwykle potrzebny jest stymulator." },
avb3: { o: { wide: "lbbb" }, diss: 1, dur: 1.5, win: 2.4, R: 1.5, ectK: 1, block: [[214, 262, 1]], co: [co("impulsy z przedsionków nie przechodzą", TL, AV), co("ognisko zastępcze w komorze", ML, [118, 348])],
  s: "Przedsionki i komory biją niezależnie, każde w swoim tempie.",
  el: "Żaden impuls z przedsionków nie dochodzi do komór. Komory pobudza własne, wolne ognisko zastępcze.",
  me: "Przedsionki i komory pracują niezależnie. Komory biją rzadko, za to dużą objętością. Czasem przedsionki kurczą się przy zamkniętych zastawkach i krew cofa się do żył szyjnych.",
  ek: "Załamki P i zespoły QRS mają osobne, równe tempo. Gdy ognisko leży w komorze, QRS są szerokie, 20–40/min.",
  im: "Ognisko zastępcze może w każdej chwili zawieść: grozi omdlenie i asystolia. Potrzebna jest stymulacja serca." },
vt: { o: { wide: "rbbb" }, at: "free", free: 92, ectK: 1, k: .42, fill: 2.8, R: 1.36, win: 1.4, ov: ["scar"], zones: [{ n: "scar", k: .1, tint: "scar", dead: .08 }], co: [co("fala krąży wokół blizny", BR, [398, 366])],
  v: [{ n: "Z tętnem" }, { n: "Bez tętna", k: .06, s: "Zapis jest regularny, ale serce prawie nie tłoczy krwi. To zatrzymanie krążenia." }],
  s: "Fala krąży wokół blizny i omija układ przewodzący. Komory kurczą się po kawałku.",
  el: "Tu fala krąży wokół blizny w ścianie lewej komory. Rozchodzi się powoli, od komórki do komórki, z pominięciem układu przewodzącego.",
  me: "Ściany kurczą się jedna po drugiej zamiast razem, a komory nie mają czasu się napełnić. Przedsionki biją własnym rytmem.",
  ek: "Szybki, miarowy rytm z szerokimi, jednakowymi zespołami QRS.",
  im: "Najpierw sprawdź tętno. Bez tętna: uciśnięcia i defibrylacja. Z tętnem, ale z objawami niestabilności: kardiowersja." },
vf: { vf: 1, at: "none", R: 1, win: 2, say: "Komory tylko drżą. Nie ma wyrzutu i nie ma tętna.", co: [co("kilka wirujących fal naraz", BR, [372, 424]), co("zastawki prawie stoją, krew nie płynie", TR, [264, 238])],
  s: "Komory tylko drżą. Nie ma wyrzutu i nie ma tętna.",
  el: "Po komorach krąży naraz kilka wirujących fal. Zderzają się, rozpadają i tworzą nowe, około 300 razy na minutę.",
  me: "Każdy fragment ściany kurczy się w innej chwili, więc serce tylko drży. Krew nie płynie, a pacjent traci przytomność w ciągu kilkunastu sekund.",
  ek: "Falista linia o zmiennej wysokości, bez załamków P, zespołów QRS i załamków T.",
  im: "Zatrzymanie krążenia. Natychmiast uciśnięcia klatki piersiowej i jak najszybsza defibrylacja." },
tdp: { at: "free", free: 90, ectK: 1, k: .06, win: 2.4, dur: 1.4, say: "Źródło fali wędruje po komorach, a skurcze są zbyt płytkie, żeby dać tętno.", co: [co("źródło fali wędruje po komorach", BR, [374, 420])],
  s: "Źródło fali wędruje po komorach, a skurcze są zbyt płytkie, żeby dać tętno.",
  el: "Na tle długiego QT rusza szybka seria pobudzeń. Ich źródło wędruje po komorach, więc kierunek fali stale się obraca.",
  me: "Skurcze są bardzo szybkie i płytkie. Ciśnienie gwałtownie spada, pacjent mdleje.",
  ek: "Szerokie zespoły 200–250/min. Ich wysokość rośnie i maleje jak wrzeciono, a oś skręca wokół linii podstawowej.",
  im: "Może sam ustąpić albo przejść w migotanie komór. Podaje się siarczan magnezu, uzupełnia potas i odstawia leki wydłużające QT. Bez tętna: defibrylacja." },
pvc: { o: { wide: "lbbb" }, loop: 1, ectK: .6, dur: 1.4, win: 2.4, co: [co("ognisko w prawej komorze", ML, [118, 348])],
  v: [{ n: "Ognisko w prawej komorze" }, { n: "Ognisko w lewej komorze", o: { wide: "rbbb" }, co: [co("ognisko w lewej komorze", BR, [402, 300])] }],
  s: "Co kilka uderzeń komora rusza za wcześnie, prawie pusta. Potem jest przerwa.",
  el: "Ognisko w komorze wysyła impuls za wcześnie. Fala idzie powoli, od komórki do komórki. Następny impuls z węzła zatokowego nie wywołuje skurczu, bo mięsień jeszcze nie jest gotowy.",
  me: "Komory kurczą się, zanim się napełnią, więc wyrzut jest słaby i czasem nie daje tętna. W przerwie napełniają się mocniej, a następne uderzenie pacjent czuje jako mocne.",
  ek: "Przedwczesny, szeroki QRS bez P, załamek T w przeciwną stronę, a po nim przerwa wyrównawcza.",
  im: "Pojedyncze u zdrowych osób zwykle nie są groźne. Liczne albo przy chorobie serca wymagają diagnostyki." },
bigem: { o: { wide: "rbbb" }, per: 2, ectK: .66, R: 1.12, dur: 1.4, win: 2.4, co: [co("ognisko w lewej komorze", BR, [402, 300])],
  s: "Co drugie uderzenie jest przedwczesne i słabe. Monitor liczy więcej niż palec na tętnicy.",
  el: "Po każdym prawidłowym pobudzeniu odzywa się ognisko w komorze. Pary powtarzają się w stałym wzorze.",
  me: "Co drugi skurcz trafia na prawie pustą komorę i daje słaby wyrzut. Na tętnicy możesz naliczyć tylko połowę uderzeń, które pokazuje monitor.",
  ek: "Na przemian wąski QRS z załamkiem P i szeroki, przedwczesny QRS bez P.",
  im: "Policz tętno ręcznie. Sprawdź potas, magnez, leki (np. digoksynę) i objawy niedokrwienia." },
junc: { o: { p: "after" }, at: "av", node: 1, k: 1.08, R: 1.5, dur: 1.4, win: 2, co: [co("rytm nadaje złącze AV", ML, AV), co("węzeł zatokowy milczy", TL, SA)],
  v: [{ n: "P za QRS" }, { n: "P przed QRS", o: { p: "before" }, k: 1, R: 1.34 }, { n: "P niewidoczne", o: { p: "none" } }],
  s: "Rytm nadaje złącze AV. Przedsionki i komory kurczą się prawie razem.",
  el: "Węzeł zatokowy milczy albo jest za wolny, więc rytm przejmuje złącze AV. Impuls idzie w dół do komór i jednocześnie wstecz do przedsionków.",
  me: "Przedsionki kurczą się razem z komorami albo tuż przed nimi, więc nie zdążą dopchnąć krwi. Wyrzut jest mniejszy.",
  ek: "Wąskie QRS, 40–60/min. Załamków P nie widać albo są odwrócone, tuż przed QRS lub tuż za nim.",
  im: "To rytm zastępczy, który chroni przed asystolią. Nie tłum go lekami. Szukaj przyczyny: leki, niedokrwienie, choroba węzła zatokowego." },
paced: { o: { rate: 70 }, at: "none", ectK: 1, k: .96, R: 1.28, win: 2, dur: 1.2, ov: ["lead"], co: [co("elektroda stymulatora", TL, [114, 34]), co("fala rusza z koniuszka prawej komory", BO, [280, 440])],
  v: [{ n: "Stymulacja skuteczna" }, { n: "Brak przechwycenia", gen: "avb3", o: { pacer: { rate: 70 }, wide: "lbbb" }, at: "sinus", diss: 1, ectK: 1, R: 1.5, dur: 1.5, win: 2.4, block: [[214, 262, 1]], co: [co("iglica nie pobudza mięśnia", BO, [280, 440]), co("ognisko zastępcze w komorze", ML, [118, 348])], s: "Stymulator wysyła impulsy, ale serce na nie nie odpowiada. Komory biją własnym, wolnym rytmem." }],
  s: "Impuls ze stymulatora rusza z koniuszka prawej komory i omija odnogi.",
  el: "Elektroda w koniuszku prawej komory wysyła impuls. Fala idzie od niej przez mięsień, z pominięciem odnóg. Przedsionki w tym przykładzie nie pracują.",
  me: "Najpierw kurczy się okolica koniuszka i przegroda, a ściana boczna lewej komory na końcu. Skurcz jest mniej zgrany, ale daje tętno.",
  ek: "Cienka, pionowa iglica, a tuż za nią szeroki QRS.",
  im: "Po każdej iglicy ma być QRS i tętno. Iglica bez QRS oznacza brak przechwycenia: sprawdź elektrodę i zwiększ natężenie stymulacji." },
asys: { at: "none", noise: .012, vs0: 1, win: 2, say: "Serce stoi. Nie ma prądu, skurczu ani tętna.", co: [co("żadne ognisko nie wysyła impulsów", TL, SA), co("krew nie płynie", BR, [340, 380])],
  s: "Serce stoi. Nie ma prądu, skurczu ani tętna.",
  el: "Żadne ognisko nie wysyła impulsów. Mięsień pozostaje w spoczynku.",
  me: "Komory i przedsionki się nie kurczą. Krew stoi, ciśnienie w tętnicy spada prawie do zera.",
  ek: "Prawie płaska linia. Upewnij się, że elektrody są podłączone, a wzmocnienie nie jest za małe.",
  im: "Zatrzymanie krążenia, rytm nie do defibrylacji. Uciśnięcia klatki piersiowej, jak najwcześniej adrenalina i szukanie odwracalnych przyczyn (4H4T)." },
stemi_inf: { k: .82, R: 1.18, lead: "aVF", ld: { II: "ST ↑", III: "ST ↑", aVF: "ST ↑", aVL: "ST ↓" }, ov: ["rca"], zones: [{ n: "inf", k: -.18, tint: "mi", dead: .3 }], co: [co("zamknięta prawa tętnica wieńcowa", TL, [152, 285]), co("ściana dolna się nie kurczy", BO, [200, 432])],
  s: "Ściana dolna nie dostaje krwi i przestaje się kurczyć.",
  el: "Zamknięta tętnica, zwykle prawa wieńcowa, odcina krew od ściany dolnej. Niedokrwione komórki mają inne napięcie niż zdrowe, więc płynie między nimi prąd uszkodzenia. To on unosi odcinek ST.",
  me: "Ściana dolna przestaje się kurczyć, a w czasie skurczu może się nawet uwypuklać. Zdrowe ściany muszą nadrobić jej pracę.",
  ek: "Uniesienie ST w II, III i aVF, lustrzane obniżenie w aVL.",
  im: "Liczy się czas do otwarcia tętnicy. Zapisz V4R: przy zawale prawej komory nitrogliceryna może gwałtownie obniżyć ciśnienie. Możliwa jest bradykardia i blok AV." },
stemi_ant: { k: .56, R: 1.2, lead: "V3", ld: { V1: "ST ↑", V2: "ST ↑", V3: "ST ↑", V4: "ST ↑", V5: "ST ↑" }, ov: ["lad"], zones: [{ n: "ant", k: -.2, tint: "mi", dead: .3 }], co: [co("zamknięta gałąź przednia zstępująca", TR, [264, 304]), co("koniuszek i przegroda się nie kurczą", BO, [306, 446])],
  s: "Koniuszek i przegroda nie dostają krwi. Lewa komora traci dużą część siły.",
  el: "Zamknięta gałąź przednia zstępująca odcina krew od ściany przedniej, koniuszka i większości przegrody. Prąd uszkodzenia unosi odcinek ST w odprowadzeniach przedsercowych.",
  me: "Przestaje pracować duża część lewej komory. Wyrzut wyraźnie spada, a krew zalega w płucach.",
  ek: "Uniesienie ST w V1–V4, najwyższe zwykle w V2–V3.",
  im: "To zawał dużego obszaru: grozi wstrząs kardiogenny, obrzęk płuc i VF. Liczy się czas do otwarcia tętnicy." },
stemi_lat: { k: .76, R: 1.16, lead: "I", ld: { I: "ST ↑", aVL: "ST ↑", V5: "ST ↑", V6: "ST ↑", III: "ST ↓", aVF: "ST ↓" }, ov: ["lcx"], zones: [{ n: "lat", k: -.18, tint: "mi", dead: .3 }], co: [co("zamknięta gałąź okalająca", TR, [370, 230]), co("ściana boczna się nie kurczy", BR, [404, 384])],
  s: "Ściana boczna lewej komory nie dostaje krwi i przestaje się kurczyć.",
  el: "Zamknięta gałąź okalająca albo jej odgałęzienie odcina krew od ściany bocznej lewej komory. Prąd uszkodzenia płynie w lewą stronę.",
  me: "Ściana boczna przestaje się kurczyć, a przegroda i koniuszek pracują dalej. Wyrzut jest mniejszy.",
  ek: "Uniesienie ST w I, aVL, V5 i V6, lustrzane obniżenie w III i aVF.",
  im: "Bywa słabo widoczny w 12 odprowadzeniach. Przy bólu w klatce i obniżeniu ST w V1–V3 zapisz też V7–V9." },
lbbb: { wide: { lbbb: "lbbb" }, cut: "L", flash: 1, k: .84, R: 1.14, lead: "V6", block: [[254, 312]], co: [co("lewa odnoga nie przewodzi", ML, [246, 312]), co("ściana boczna kurczy się na końcu", BR, [408, 372])],
  ld: { I: "szeroki R", aVL: "szeroki R", V5: "szeroki R", V6: "szeroki R", V1: "głęboki S", V2: "głęboki S" },
  s: "Prawa komora rusza pierwsza, a lewa dostaje sygnał okrężną drogą.",
  el: "Lewa odnoga nie przewodzi. Prawa komora pobudza się normalnie, a do lewej fala przechodzi powoli przez przegrodę, od komórki do komórki.",
  me: "Przegroda rusza pierwsza, a ściana boczna dopiero około 100 ms później. Ściany lewej komory nie pracują razem, więc część siły się marnuje.",
  ek: "QRS 120 ms lub szerszy: szeroki, zazębiony R w I, aVL i V6, głęboki S w V1.",
  im: "Często towarzyszy chorobie lewej komory i utrudnia rozpoznanie zawału. W niewydolności serca z szerokim QRS pomaga stymulacja resynchronizująca (CRT)." },
rbbb: { kind: "rbbb", cut: "R", k: .98, lead: "V1", block: [[252, 340]], co: [co("prawa odnoga nie przewodzi", BO, [250, 348]), co("prawa komora kurczy się później", ML, [122, 358])],
  ld: { V1: "rSR′", V2: "rSR′", I: "szeroki S", V6: "szeroki S" },
  s: "Lewa komora pracuje normalnie, a prawa dostaje sygnał z opóźnieniem.",
  el: "Prawa odnoga nie przewodzi. Lewa komora pobudza się normalnie, a do prawej fala dochodzi przez mięsień, z opóźnieniem.",
  me: "Prawa komora kurczy się trochę później niż lewa. Dlatego drugi ton serca bywa wyraźnie rozdwojony. Rzut serca jest zwykle prawidłowy.",
  ek: "rSR′ („uszy królika”) w V1–V2 i szeroki S w I oraz V6.",
  im: "Bywa u zdrowych osób. Nowy blok z dusznością nasuwa zatorowość płucną, a z bólem w klatce zawał." },
hyperk: { kind: "hyperk", k: .82, R: 1.36, aAmp: .55, aW: .5, lead: "V3", zones: [{ n: "all", tint: "pale" }], tintA: "pale", co: [co("fala idzie wolniej przez cały mięsień", BR, [396, 384]), co("przedsionki słabo pobudzone", TL, [66, 190])],
  ld: { II: "wysoki T", III: "wysoki T", aVF: "wysoki T", V2: "wysoki T", V3: "wysoki T", V4: "wysoki T", V5: "wysoki T", V6: "wysoki T" },
  s: "Nadmiar potasu zwalnia przewodzenie w całym sercu.",
  el: "Nadmiar potasu we krwi zmienia napięcie spoczynkowe komórek i wyłącza część kanałów sodowych. Fala pobudzenia biegnie wolniej, a powrót komórek do spoczynku przyspiesza.",
  me: "Przedsionki pobudzają się słabo, a komory wolniej niż zwykle. Im wyższy potas, tym gorzej kurczy się serce, aż może się zatrzymać.",
  ek: "Wysokie, wąskie, spiczaste T, niskie P, a potem coraz szerszy QRS.",
  im: "Stan zagrożenia życia: może przejść w VF lub asystolię. Wapń dożylnie chroni serce, insulina z glukozą i salbutamol obniżają potas." },
wpw: { kind: "wpw", k: 1.08, R: 1.06, lead: "II", ov: ["kentR"], co: [co("dodatkowa droga (pęczek Kenta)", ML, [98, 306])],
  ld: { I: "fala delta", II: "fala delta", aVF: "fala delta", V4: "fala delta", V5: "fala delta", V6: "fala delta" },
  s: "Impuls schodzi do komór dwiema drogami naraz: zwykłą i dodatkową.",
  el: "Dodatkowe pasmo mięśnia łączy przedsionek z komorą. Impuls omija nim węzeł AV i rusza w komorze wcześniej, a po chwili dołącza fala idąca zwykłą drogą. Tutaj pasmo leży po prawej stronie serca.",
  me: "Fragment komory przy dodatkowej drodze rusza trochę wcześniej. Skurcz całego serca pozostaje skuteczny.",
  ek: "Krótki PQ, łagodny początek QRS (fala delta) i szerszy QRS.",
  im: "Droga dodatkowa może zamknąć pętlę i wywołać częstoskurcz. W migotaniu przedsionków z preekscytacją nie podawaj leków hamujących węzeł AV (adenozyna, werapamil, beta-bloker, digoksyna) ani dożylnego amiodaronu." },
nstemi: { k: .74, R: 1.2, lead: "V5", ld: { I: "ST ↓", II: "ST ↓", V4: "ST ↓", V5: "ST ↓", V6: "ST ↓", aVR: "ST ↑" }, ov: ["ladn", "lcxn"], zones: [{ n: "sub", k: .5, tint: "isch", dead: .5 }], co: [co("zwężone tętnice wieńcowe", TR, [352, 233]), co("niedokrwiona warstwa przy jamie komory", BR, [366, 356])],
  s: "Krew dopływa, ale za mało. Cierpi warstwa mięśnia najbliżej jamy lewej komory.",
  el: "Tętnice wieńcowe są zwężone i krwi jest za mało. Najbardziej cierpi warstwa podwsierdziowa, położona najbliżej jamy lewej komory. Prąd uszkodzenia obniża odcinek ST.",
  me: "Niedokrwione ściany kurczą się słabiej i wolniej się rozluźniają, dlatego może pojawić się duszność.",
  ek: "Obniżenie ST w I, II i V4–V6 z ujemnym T, uniesienie ST w aVR.",
  im: "Ostry zespół wieńcowy: troponina, leczenie i pilna konsultacja. Rozlane obniżenie ST z uniesieniem w aVR sugeruje chorobę pnia lewej tętnicy lub kilku naczyń." },
brugada: { lead: "V1", zones: [{ n: "rvot", tint: "rvot" }], co: [co("droga odpływu prawej komory", TL, [214, 200])],
  ld: { V1: "łukowate ST", V2: "łukowate ST" },
  s: "Serce wygląda i kurczy się prawidłowo. Wada tkwi w prądach komórek.",
  el: "U części chorych przyczyną jest wada kanałów sodowych. Zaburzenie najbardziej widać w drodze odpływu prawej komory: komórki przewodzą tam z opóźnieniem i nierówno wracają do spoczynku.",
  me: "Między napadami serce kurczy się zupełnie prawidłowo. Dlatego choroby nie widać w tętnie ani zwykle w echu serca.",
  ek: "W V1–V2 łukowate uniesienie ST o co najmniej 2 mm, które przechodzi w ujemny T.",
  im: "Grozi nagłe VF, często we śnie lub w gorączce. Zbijaj gorączkę, unikaj leków blokujących kanały sodowe i skieruj do kardiologa." },
lqt: { qt: 1.55, R: 1.12, lead: "II", dur: 1.25, co: [co("komory za długo wracają do spoczynku", BR, [392, 390])],
  ld: { II: "długi QT", V2: "długi QT", V3: "długi QT", V4: "długi QT", V5: "długi QT" },
  s: "Komory długo pozostają pobudzone. Porównaj, kiedy gaśnie żółta fala.",
  el: "Komórki komór wracają do spoczynku za późno, bo zbyt słabo wypływa z nich potas albo za długo wpływa sód lub wapń. Na rysunku żółty kolor utrzymuje się dłużej.",
  me: "Skurcz wygląda prawidłowo. Zagrożenie tkwi w prądzie: w czasie wydłużonego powrotu może paść nowe pobudzenie.",
  ek: "Koniec załamka T wypada za połową odstępu RR. QTc powyżej 470 ms u mężczyzn i 480 ms u kobiet.",
  im: "Grozi torsades de pointes. Sprawdź leki wydłużające QT, potas i magnez. Postać wrodzona wymaga opieki kardiologa." },
pe: { shape: "pe", k: .62, fill: 2.1, R: 1.16, lead: "III", ov: ["clotPA"], zones: [{ n: "rvfw", k: .25 }], co: [co("skrzeplina w tętnicy płucnej", TR, [352, 118]), co("prawa komora rozdęta", ML, [112, 362]), co("przegroda wypchnięta w lewo", BO, [284, 380])],
  ld: { I: "głęboki S", III: "Q i ujemny T", V1: "ujemny T", V2: "ujemny T", V3: "ujemny T" },
  s: "Prawa komora tłoczy krew przeciw skrzeplinie i się rozdyma.",
  el: "Impuls idzie zwykłą drogą, a węzeł zatokowy przyspiesza. Przeciążona prawa komora zmienia kierunek wektora serca.",
  me: "Skrzeplina zwęża lub zamyka drogę do płuc. Prawa komora się rozdyma i słabo kurczy, a przegrodę spycha w lewo. Do lewej komory dopływa mniej krwi, więc spada ciśnienie.",
  ek: "Najczęściej tachykardia zatokowa. Możliwe S w I, Q i ujemne T w III (S1Q3T3) oraz ujemne T w V1–V3.",
  im: "Prawidłowe EKG nie wyklucza zatorowości. Spadek ciśnienia lub wstrząs oznacza wysokie ryzyko i zwykle leczenie trombolityczne." },
perik: { k: .93, R: .92, ld: { I: "ST ↑", II: "ST ↑", aVF: "ST ↑", V2: "ST ↑", V3: "ST ↑", V4: "ST ↑", V5: "ST ↑", V6: "ST ↑", aVR: "ST ↓" }, lead: "II", ov: ["peri"], zones: [{ n: "peri", tint: "peri" }], co: [co("zapalony worek osierdziowy", BR, [400, 384])],
  s: "Zapalenie obejmuje worek wokół całego serca. Skurcz jest zwykle prawidłowy.",
  el: "Impuls biegnie prawidłowo. Zapalenie drażni cienką warstwę mięśnia pod osierdziem na całym obwodzie serca, dlatego ST unosi się prawie wszędzie.",
  me: "Skurcz jest zwykle prawidłowy. Gdy w worku osierdziowym zbierze się dużo płynu, uciska serce i nie pozwala mu się napełnić (tamponada).",
  ek: "Rozlane, wklęsłe uniesienie ST i obniżenie PR. W aVR odwrotnie.",
  im: "Ból zmniejsza się po pochyleniu do przodu. Groźne objawy to spadek ciśnienia, wypełnione żyły szyjne i ciche tony serca." },
hypoth: { kind: "hypoth", qt: 1.3, k: .78, R: 1.75, noise: .024, cold: 1, shiver: 1, lead: "V5", dur: 1.5, zones: [{ n: "all", tint: "cold" }], tintA: "cold", co: [co("wychłodzony mięsień przewodzi wolniej", BR, [396, 384]), co("węzeł zatokowy zwalnia", TL, SA)],
  ld: { I: "fala J", II: "fala J", aVF: "fala J", V5: "fala J", V6: "fala J" },
  s: "Zimne serce bije wolno, a każda faza trwa dłużej.",
  el: "Zimno zwalnia węzeł zatokowy i przewodzenie. Komórki przy powierzchni serca zaczynają wracać do spoczynku wcześniej niż położone głębiej, co wiąże się z falą J (Osborna).",
  me: "Serce kurczy się rzadko i powoli, więc tłoczy znacznie mniej krwi. Wychłodzone tkanki potrzebują też mniej tlenu.",
  ek: "Bradykardia, garb na końcu QRS, długie odstępy PQ i QT. Linia drży od dreszczy.",
  im: "Zimne serce łatwo przechodzi w VF, dlatego przenoś pacjenta ostrożnie i poziomo. Tętna szukaj do 1 minuty. Resuscytacja może się udać nawet po długim czasie." },
digox: { qt: .85, lead: "V5", ld: { I: "nieckowate ST", II: "nieckowate ST", aVF: "nieckowate ST", V4: "nieckowate ST", V5: "nieckowate ST", V6: "nieckowate ST" }, k: 1.06, R: 1.14, co: [co("węzeł AV zwolniony przez lek", ML, AV), co("komory szybciej wracają do spoczynku", BR, [392, 390])],
  s: "Lek zwalnia węzeł AV i wzmacnia skurcz komór.",
  el: "Digoksyna nasila działanie nerwu błędnego, więc węzeł AV przewodzi wolniej. W komórkach komór skraca czas powrotu do spoczynku.",
  me: "W komórkach mięśnia gromadzi się więcej wapnia, dlatego skurcz jest nieco silniejszy.",
  ek: "Nieckowate obniżenie ST, niskie T i krótki QT, często dłuższy PQ.",
  im: "Taki zapis świadczy o przyjmowaniu leku, a nie o zatruciu. Zatrucie podejrzewaj przy nudnościach, zaburzeniach widzenia, bradykardii, blokach i licznych pobudzeniach dodatkowych." },
nsr_inf: { kind: "inf", shape: "inf", child: 1, lead: "V1", co: [co("ściana prawej komory jeszcze gruba", ML, [116, 356])],
  s: "Serce niemowlęcia bije około dwa razy szybciej niż u dorosłego. To norma.",
  el: "Droga impulsu jest taka sama jak u dorosłego, tylko krótsza. Dlatego odstęp PQ i QRS trwają krócej.",
  me: "Małe serce mieści mało krwi i słabo zwiększa jeden wyrzut. Żeby dostarczyć dość tlenu, musi bić szybko. Prawa komora jest po życiu płodowym jeszcze gruba.",
  ek: "110–160/min, oś przesunięta w prawo, wysoki R w V1.",
  im: "U dziecka zawsze porównuj częstość z normą dla wieku. To, co u dorosłego jest tachykardią, tutaj jest prawidłowe." },
stachy_inf: { kind: "inf", shape: "inf", child: 1, R: .92, k: .98, co: [co("węzeł zatokowy przyspiesza", TL, SA)],
  s: "Węzeł zatokowy przyspiesza z powodu gorączki, bólu lub odwodnienia.",
  el: "Węzeł zatokowy przyspiesza, bo organizm potrzebuje więcej tlenu. Każdy impuls idzie prawidłową drogą.",
  me: "Rozkurcz jest bardzo krótki, więc jeden wyrzut się zmniejsza. Rzut serca utrzymuje głównie częstość.",
  ek: "P przed każdym QRS. Częstość zmienia się płynnie, na przykład z płaczem, i zwykle nie przekracza 220/min.",
  im: "Lecz przyczynę: gorączka, odwodnienie, ból, wstrząs. Nie zwalniaj rytmu lekami." },
svt_inf: { kind: "inf", shape: "inf", child: 1, at: "kent", k: .66, fill: 2, R: 1.0, win: 1.2, ov: ["kentL", "avrt"], co: [co("dodatkowa droga: tędy impuls wraca", TR, [386, 226]), co("w dół przez węzeł AV", ML, AV)],
  s: "Impuls krąży między przedsionkami a komorami, w dół węzłem AV i z powrotem drogą dodatkową.",
  el: "U niemowląt najczęściej istnieje dodatkowa droga między przedsionkiem a komorą (AVRT). Impuls schodzi do komór węzłem AV, wraca drogą dodatkową i zaczyna kolejne okrążenie.",
  me: "Komory prawie nie mają czasu na napełnienie. Po wielu godzinach serce słabnie i rozwija się niewydolność.",
  ek: "220–300/min, wąskie QRS, bez widocznych P. Częstość się nie zmienia, nawet gdy dziecko płacze.",
  im: "Niemowlę bywa tylko blade, senne i nie chce jeść. Lód na twarz, potem adenozyna. We wstrząsie kardiowersja." },
brady_neo: { kind: "inf", shape: "inf", child: 1, k: .62, R: 1.3, hypox: 1, zones: [{ n: "all", tint: "hypox" }], tintA: "hypox", co: [co("niedotleniony mięsień kurczy się słabo", BR, [396, 384]), co("węzeł zatokowy zwalnia z braku tlenu", TL, SA)],
  s: "Brak tlenu zwalnia i osłabia serce noworodka.",
  el: "Niedotleniony węzeł zatokowy wysyła coraz mniej impulsów. Droga przewodzenia jest prawidłowa.",
  me: "Mięsień bez tlenu kurczy się słabo, a serce noworodka prawie nie umie zwiększyć jednego wyrzutu. Gdy zwalnia, przepływ krwi spada razem z częstością.",
  ek: "Prawidłowe P i wąskie QRS, ale mniej niż 100/min. Alarmowo poniżej 60/min.",
  im: "Najważniejsza jest skuteczna wentylacja, zaczynając od 5 oddechów rozprężających. Gdy mimo niej tętno jest poniżej 60/min, zacznij uciśnięcia." },
};

/* ---------- komentarz na żywo ---------- */
const VSAY = { norm: "Impuls biegnie odnogami, obie komory pobudzają się razem", lbbb: "Prawa komora już pobudzona, do lewej fala idzie przez przegrodę", rbbb: "Lewa komora już pobudzona, do prawej fala idzie przez mięsień", wpw: "Dodatkowa droga pobudza komorę wcześniej, reszta dołącza po chwili",
  hyperk: "Fala powoli obejmuje komory", hypoth: "Fala powoli obejmuje wychłodzone komory", focR: "Fala rusza z prawej komory i idzie od komórki do komórki", focL: "Fala rusza z lewej komory i idzie od komórki do komórki", focA: "Fala rusza z koniuszka prawej komory i omija odnogi" };
const say = (M, t) => {
  const c = M.c; if (c.say) return c.say; const v = M.vs[M.vAt(t)], a = M.as[M.aAt(t)], ea = a ? t - a.on : 9, r = v ? v.sv / (c.child ? .74 : 1) : 0;
  /* najbliższe zdarzenie: krótkich faz nie zapowiadamy, żeby napis nie migał */
  const vn = M.vs[M.vAt(t) + 1], an = M.as[M.aAt(t) + 1], nx = Math.min(vn ? vn.on : 1e9, an && an.kind === "sinus" && !an.hid ? an.on : 1e9);
  if (a && a.cut && !a.hid && a.kind === "sinus" && M.c.block && ea > .1 && ea < .45 && !(v && t < (c.diss ? v.es : v.re))) return c.stop === "his" ? "Impuls utknął poniżej węzła AV, komory go nie dostaną" : "Impuls utknął w węźle AV, komory go nie dostaną";
  if (v) {
    if (t < v.es && ((t - v.on) * 1000 < v.dur + 10 || v.es - v.on - v.dur / 1000 < .04)) return c.svt ? "Impuls z pętli pobudza naraz komory i przedsionki" : c.node && v.kind === "norm" ? "Złącze AV pobudza komory, a wstecz przedsionki" : VSAY[v.kind] || VSAY.norm;
    if (t < v.es) return "Zastawki zamknięte, ciśnienie w komorach rośnie";
    if (t < v.ee) return c.zones && c.zones.some(z => z.k < 0) ? "Wyrzut: chora ściana nie bierze w nim udziału" : r < .42 ? "Słaby wyrzut: komory były prawie puste" : r < .72 ? "Wyrzut mniejszy niż zwykle" : r > 1.1 ? "Mocny wyrzut: komory zdążyły się dobrze napełnić" : "Wyrzut krwi do aorty i płuc";
    if (t < v.re) return "Koniec wyrzutu, komory się rozluźniają";
  }
  if (M.mode === "af") return "Komory się napełniają, a przedsionki tylko drżą";
  if (M.mode === "fl") return "Fala dalej krąży w przedsionku, komory się napełniają";
  if (a && a.kind === "sinus" && !a.hid) { if (ea < (a.to == null ? .1 : .06) && !(v && v.re > a.on + .03)) return "Pobudzenie przedsionków"; if (a.to != null && t < M.vs[a.to].on) return (M.vs[a.to].on - a.on > .23 && ea > .16) ? "Impuls czeka w węźle AV dłużej niż zwykle" : "Przedsionki się kurczą, impuls czeka w węźle AV"; }
  if (v && (t - v.re < .14 || nx - v.re < .2)) return nx - v.re < .05 ? "Koniec wyrzutu, komory się rozluźniają" : "Szybkie napełnianie komór";
  if (v && t - v.on > 1.15 && nx - v.on > 1.35) return "Długa przerwa: komory się napełniają, ciśnienie w tętnicy opada";
  return "Wolne napełnianie i cisza elektryczna";
};

window.startPatho = (root, RH, GROUPS) => {
  const sec = root.querySelector("#ekg-patologie"); if (!sec || !window.HEARTSIM) return;
  const { animate, fluid, reserve, reduce, tx } = BASICS, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const q = s => sec.querySelector(s), qa = s => [...sec.querySelectorAll(s)], list = RH.filter(r => P[r.slug] && EKG.has(r.slug)), BY = Object.fromEntries(list.map(r => [r.slug, r]));
  const press = (sel, on) => qa(sel).forEach(b => b.setAttribute("aria-pressed", String(on(b))));
  let slug = null, vi = 0, M = null, N = null, NI = null, lead = "II", time = 0, turn = 0, t2 = 0, speed = 1, playing = false, wake = () => {}, cmp = false, labMode = "co", H2 = null, geo = null, css = null, started = false;
  const H = HEARTSIM.mount(q("[data-ps-heart]")), now = q("[data-ps-now]"); let txt = "", nowW = 0;
  const model = (s, v) => { const c = P[s], vr = c.v && c.v[v]; return HEARTSIM.make({ lead: "II", ...c, slug: s, name: BY[s] ? BY[s].name : s }, vr ? { ...vr, o: { ...c.o, ...vr.o } } : null); };
  const healthy = () => P[slug].child ? NI || (NI = model("nsr_inf", 0)) : N || (N = model("nsr", 0));

  /* ---------- wybór ---------- */
  const groups = GROUPS.map((g, i) => [g, list.filter(r => r.group === i)]).filter(([, l]) => l.length);
  q("[data-ps-groups]").innerHTML = groups.map(([g], i) => `<button type="button" data-g="${i}" aria-pressed="false">${esc(g)}</button>`).join("");
  q("[data-ps-select]").innerHTML = groups.map(([g, l]) => `<optgroup label="${esc(tx(g))}">${l.map(r => `<option value="${r.slug}">${esc(r.name)}</option>`).join("")}</optgroup>`).join("");
  let gi = 0; const chips = i => { gi = i; press("[data-g]", b => +b.dataset.g === i); q("[data-ps-chips]").innerHTML = groups[i][1].map(r => `<button type="button" data-s="${r.slug}" aria-pressed="${r.slug === slug}">${esc(r.name)}</button>`).join(""); };

  /* ---------- pasek: EKG, drabinka przewodzenia, ciśnienie ---------- */
  const box = q("[data-ps-strip]"), cv = document.createElement("canvas"), g = cv.getContext("2d"); box.append(cv);
  const colors = () => { const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim(); css = { paper: v("--paper"), gs: v("--grid-s"), gb: v("--grid-b"), tr: v("--trace"), fg: v("--fg"), mut: v("--mut"), line: v("--line"), sur: v("--surface"), acc: v("--acc"), pulse: v("--pulse") || v("--bad"), bad: v("--bad"), fb: v("--fb") || "sans-serif", fd: v("--fd") || "sans-serif" }; };
  const layout = W => { if (!M) return; if (now.offsetWidth !== nowW) sentences();
    const base = W < 430 ? 2.6 : W < 640 ? 3.3 : 4.4, dur = Math.min(base * 1.75, base * (M.c.dur || 1)), hE = Math.round(clampN(W * .4, 138, 216)), hL = 66, hP = 62, r = Math.min(2, devicePixelRatio || 1), Hh = hE + hL + hP + 12;
    const mm = W / (dur * 25), d = HEARTSIM.trace(M, lead), i0 = Math.round(M.t0 * 500), i1 = Math.round(M.t1 * 500); let mn = 0, mx = 0; for (let i = i0; i < i1; i++) { if (d[i] < mn) mn = d[i]; if (d[i] > mx) mx = d[i]; }
    let mv = 10 * mm; const need = (mx - mn) * mv + 34; let gain = 1; if (need > hE) { gain = .5; mv *= .5; } const by = 24 + mx * mv + (hE - 24 - 8 - (mx - mn) * mv) * .5;
    geo = { W, dur, mm, mv, gain, by, hE, y1: hE + 6, hL, y2: hE + hL + 12, hP, Hh, now: W * .6, r, d }; cv.width = Math.round(W * r); cv.height = Math.round(Hh * r); cv.style.width = W + "px"; cv.style.height = Hh + "px"; strip(); };
  const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
  const strip = () => {
    if (!geo || !M) return; if (!css) colors(); const { W, dur, mm, mv, by, hE, y1, hL, y2, hP, Hh, now, r, d } = geo, a0 = time - now / W * dur, L = M.t1 - M.t0, xs = t => now + (t - time) / dur * W;
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, Hh); g.lineJoin = "round"; g.lineCap = "round";
    /* papier */
    g.save(); g.beginPath(); if (g.roundRect) g.roundRect(0, 0, W, hE, 10); else g.rect(0, 0, W, hE); g.clip(); g.fillStyle = css.paper; g.fillRect(0, 0, W, hE);
    const k0 = Math.floor((a0 + turn) / .04), grid = (n, c) => { g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); for (let k = k0 - (k0 % n); k * .04 < a0 + turn + dur; k += n) { const x = xs(k * .04 - turn); g.moveTo(x, 0); g.lineTo(x, hE); } for (let y = by % (mm * n); y < hE; y += mm * n) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); };
    if (mm >= 2.4) grid(1, css.gs); grid(5, css.gb);
    g.restore();
    /* na końcu pętli zapis zawija się do jej początku: pasek płynie bez skoku */
    const parts = [-L, 0, L].map(sh => [sh, Math.max(0, xs(M.t0 + sh)), Math.min(W, xs(M.t1 + sh))]).filter(p => p[2] - p[1] > .01), each = (fn, h, r0) => { for (const [sh, xa, xb] of parts) { g.save(); g.beginPath(); if (r0 && g.roundRect && parts.length === 1) g.roundRect(0, 0, W, h, r0); else g.rect(xa, 0, xb - xa, h); g.clip(); fn(time - sh, t => xs(t + sh), a0 - sh, a0 - sh + dur); g.restore(); } };
    each((time, X, tA, tB) => {
    const line = (a, b) => { g.beginPath(); for (let i = Math.max(0, Math.floor(a * 500)), e = Math.min(d.length - 1, Math.ceil(b * 500)), s = 1; i <= e; i++) { const x = X(i / 500), y = by - d[i] * mv; s ? g.moveTo(x, y) : g.lineTo(x, y); s = 0; } g.stroke(); };
    g.strokeStyle = css.tr; g.lineWidth = 2; g.globalAlpha = .32; line(time, tB); g.globalAlpha = 1; line(tA, time); }, hE, 10);
    g.font = `700 14px ${css.fd}`; const nm = lead, w0 = g.measureText(nm).width; g.fillStyle = css.paper; g.globalAlpha = .8; g.fillRect(6, 5, w0 + 74, 20); g.globalAlpha = 1; g.fillStyle = css.tr; g.fillText(nm, 10, 20); g.font = `600 10.5px ${css.fb}`; g.globalAlpha = .75; g.fillText(geo.gain === 1 ? "10 mm/mV" : "5 mm/mV", 16 + w0, 19.5); g.globalAlpha = 1;
    /* drabinka: przedsionki, węzeł AV, komory */
    const hA = 17, hN = 26, hV = 17, yA = y1 + 3, yN = yA + hA, yV = yN + hN, yE = yV + hV, seg = (x0, y0, x1, yy, c, w, al) => { g.globalAlpha = al; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, yy); g.stroke(); g.globalAlpha = 1; };
    g.strokeStyle = css.line; g.lineWidth = 1; g.beginPath(); for (const y of [yA, yN, yV, yE]) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    const m = M.mode;
    each((time, X, tA, tB) => { const lim = t => t > time ? .3 : 1;
    if (m === "af") { g.strokeStyle = css.acc; g.lineWidth = 1.6; for (const [a, b, al] of [[tA, time, 1], [time, tB, .3]]) { g.globalAlpha = al; g.beginPath(); for (let k = Math.floor(a / .02); k * .02 <= b; k++) { const t = k * .02, y = yA + hA / 2 + 6 * Math.sin(39 * t) * Math.cos(26 * t + Math.sin(3 * t)); k * .02 < a + .02 ? g.moveTo(X(t), y) : g.lineTo(X(t), y); } g.stroke(); } g.globalAlpha = 1; }
    else for (let i = Math.max(0, M.aAt(tA - .5)); i < M.as.length && M.as[i].on < tB; i++) { const a = M.as[i], al = lim(a.on), x = X(a.on), back = a.kind === "av" || a.kind === "kent";
      if (back) { seg(x + 8, yA, x, yN, css.acc, 2.4, al); continue; }
      seg(x, yA, x + 5, yN, css.acc, 2.4, al * (a.hid ? .55 : 1)); if (a.hid) continue;
      if (a.to != null) seg(x + 5, yN, X(M.vs[a.to].on), yV, css.mut, 1.8, lim(M.vs[a.to].on)); else if (m === "fl" || a.cut) { const xe = X(a.on + (m === "fl" ? .05 : M.c.stop === "his" ? .15 : .11)), ye = yN + hN * (m === "fl" ? .45 : .58); seg(x + 5, yN, xe, ye, css.mut, 1.8, al); seg(xe - 5, ye, xe + 5, ye, css.bad, 2.6, al); } }
    if (M.c.vf) { g.strokeStyle = css.pulse; g.lineWidth = 1.6; for (const [a, b, al] of [[tA, time, 1], [time, tB, .3]]) { g.globalAlpha = al; g.beginPath(); for (let k = Math.floor(a / .02); k * .02 <= b; k++) { const t = k * .02, y = yV + hV / 2 + 6 * Math.sin(30 * t) * Math.cos(11 * t + 2 * Math.sin(2 * t)); k * .02 < a + .02 ? g.moveTo(X(t), y) : g.lineTo(X(t), y); } g.stroke(); } g.globalAlpha = 1; }
    for (let i = Math.max(0, M.vAt(tA - .5)); i < M.vs.length && M.vs[i].on < tB; i++) { const v = M.vs[i], x = X(v.on), al = lim(v.on), foc = !v.av;
      if (foc) { seg(x + 7, yV, x, yE - 4, css.pulse, 2.6, al); g.globalAlpha = al; g.fillStyle = css.pulse; g.beginPath(); g.arc(x, yE - 4, 3.6, 0, 7); g.fill(); g.globalAlpha = 1; } else seg(x, yV, x + 5, yE, css.pulse, 2.6, al);
      if (m === "af") seg(x - 9, yN, x, yV, css.mut, 1.8, al);
      if (m === "av" || m === "kent") { const x0 = X(v.on - .03), yy = yN + hN * .5; if (m === "av" || M.c.svt) { seg(x0, yy, x, yV, css.mut, 1.8, al); const k = M.as.find(z => z.on > v.on - .14 && z.on < v.on + .2); if (k) seg(x0, yy, X(k.on), yN, css.mut, 1.8, al); g.globalAlpha = al; g.fillStyle = css.mut; g.beginPath(); g.arc(x0, yy, 3.2, 0, 7); g.fill(); g.globalAlpha = 1; } else { const p = M.as[M.aAt(v.on)]; if (p) seg(X(p.on), yN, x, yV, css.mut, 1.8, al); const n = M.as[M.aAt(v.on) + 1]; if (n) seg(x + 5, yV, X(n.on), yN, css.acc, 1.8, al); } } }
    for (const s of M.spikes) if (s > tA && s < tB) seg(X(s), yV + 1, X(s), yE - 1, css.fg, 1.6, lim(s) * .7); }, Hh);
    /* ciśnienie w tętnicy */
    const Y = p => y2 + hP - 4 - clampN(p * (M.c.child ? .72 : 1), 0, 150) / 150 * (hP - 8);
    g.strokeStyle = css.line; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y2 + hP - 4); g.lineTo(W, y2 + hP - 4); g.stroke();
    each((time, X, tA, tB) => { const pr = (a, b) => { g.beginPath(); for (let i = Math.max(0, Math.floor(a / .012)), s = 1; i * .012 <= b; i++) { const t = i * .012, y = Y(M.at(M.Pr, t)); s ? g.moveTo(X(t), y) : g.lineTo(X(t), y); s = 0; } g.stroke(); };
    g.strokeStyle = css.pulse; g.lineWidth = 2.2; g.globalAlpha = .32; pr(time, tB); g.globalAlpha = 1; pr(tA, time); }, Hh);
    /* podpisy wierszy */
    g.font = `600 11px ${css.fb}`; const lb = (s, y) => { const t = tx(s), w = g.measureText(t).width; g.globalAlpha = .86; g.fillStyle = css.sur; g.fillRect(0, y - 10, w + 8, 14); g.globalAlpha = 1; g.fillStyle = css.fg; g.fillText(t, 2, y + 1); };
    lb("Przedsionki", yA + 12); lb("Węzeł AV", yN + 17); lb("Komory", yV + 12); lb("Ciśnienie w tętnicy", y2 + 9);
    /* kursor */
    g.strokeStyle = css.fg; g.lineWidth = 1.5; g.beginPath(); g.moveTo(now, 0); g.lineTo(now, Hh); g.stroke();
    const dot = y => { g.fillStyle = css.pulse; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(now, y, 5, 0, 7); g.fill(); g.stroke(); }; dot(by - d[clampN(Math.round(time * 500), 0, d.length - 1)] * mv); dot(Y(M.at(M.Pr, time)));
  };

  /* ---------- 12 odprowadzeń ---------- */
  const ORDER = ["I", "II", "III", "aVR", "aVL", "aVF", "V1", "V2", "V3", "V4", "V5", "V6"];
  const grid12 = () => {
    const win = M.c.win || 1.1, W = 150, Hh = 100, u = W / (win * 25), first = M.vs.length > 12 ? M.vs.find(v => v.on > M.t0 + .1) : null, s0 = first ? first.on - .3 : 8, nz = cmp && slug !== "nsr" && slug !== "nsr_inf" && M.vs.length > 12 ? healthy() : null, nf = nz && nz.vs.find(v => v.on > nz.t0 + .1);
    let gb = ""; for (let x = 0; x <= W; x += 5 * u) gb += `M${x.toFixed(1)} 0V${Hh}`;
    q("[data-ps-12]").innerHTML = ORDER.map(l => {
      const cut = (X, a) => { const d = HEARTSIM.trace(X, l), o = []; for (let t = 0; t <= win; t += .004) o.push(d[clampN(Math.round((a + t) * 500), 0, d.length - 1)]); return o; }, d = cut(M, s0), e = nz ? cut(nz, nf.r - (first.r - s0)) : null, all = e ? d.concat(e) : d, mx = Math.max(.3, ...all), mn = Math.min(-.3, ...all), k = Math.min(10 * u, (Hh - 30) / (mx - mn)), by = 22 + mx * k + (Hh - 30 - (mx - mn) * k) / 2;
      const pt = a => "M" + a.map((v, i) => `${(i * .004 * 25 * u).toFixed(1)} ${(by - v * k).toFixed(1)}`).join("L"); let gh = ""; for (let y = by % (5 * u); y < Hh; y += 5 * u) gh += `M0 ${y.toFixed(1)}H${W}`;
      const cap = (M.c.ld || {})[l] || "";
      return `<button type="button" data-l="${l}" aria-pressed="${l === lead}" class="${cap ? "hit" : ""}"><b>${l}</b><svg viewBox="0 0 ${W} ${Hh}" aria-hidden="true"><path d="${gb}${gh}" class="ek-gb"/>${e ? `<path d="${pt(e)}" class="ek-tr ps-ghost"/>` : ""}<path d="${pt(d)}" class="ek-tr"/></svg><small>${cap || "&nbsp;"}</small></button>`; }).join("");
    q("[data-ps-12]").classList.toggle("nocap", !M.c.ld);
    q("[data-ps-ghost]").hidden = !nz;
  };

  /* ---------- opis i liczby ---------- */
  const describe = () => {
    const r = BY[slug], c = M.c, s = M.stat, h = healthy().stat, co = Math.round(s.co / h.co * 100), sc = c.child ? .72 : 1, none = !s.pulse, weak = !none && (co < 58 || s.sys < 95), miss = !none && s.pulse < s.v * .93;
    q("[data-ps-name]").textContent = r.name; q("[data-ps-en]").textContent = r.name_en; q("[data-ps-en]").hidden = tx(r.name) === r.name_en; q("[data-ps-cap1]").textContent = r.name; q("[data-ps-cap2]").textContent = c.child ? "Zdrowe serce niemowlęcia" : "Zdrowe serce";
    const b = q("[data-ps-badge]"); b.className = "ps-badge " + (none ? "bad" : weak || miss ? "warn" : "ok"); b.textContent = none ? "Brak tętna" : miss ? "Tętno niepełne" : weak ? "Tętno słabe" : "Tętno obecne";
    const at = M.mode === "af" ? "350–600" : c.vf ? "–" : M.mode === "free" ? String(s.a) : s.a ? String(s.a) : "0", v = c.vf ? "chaos" : String(s.v);
    q("[data-ps-num]").innerHTML = [["Przedsionki", at, at === "–" ? "" : "/min"], ["Komory", v, c.vf ? "" : "/min"], ["Tętno na tętnicy", none ? "brak" : s.pulse, none ? "" : "/min"], ["Ciśnienie", none ? "brak" : `${Math.round(s.sys * sc)}/${Math.round(s.dia * sc)}`, none ? "" : "mm Hg"]].map(([a, x, u]) => `<div><dt>${a}</dt><dd><b>${x}</b>${u ? ` <span>${u}</span>` : ""}</dd></div>`).join("") + `<div class="w"><dt>Przepływ krwi (zdrowe serce = 100%)</dt><dd><b>${co}%</b><i><i style="width:${Math.min(100, co / 1.5).toFixed(1)}%"></i><em></em></i></dd></div>`;
    q("[data-ps-text]").innerHTML = [["Prąd", c.el], ["Skurcz i krew", c.me], ["Zapis EKG", c.ek], ["Znaczenie", c.im]].map(([a, t]) => `<div><h4>${a}</h4><p>${t}</p></div>`).join("");
    const vb = q("[data-ps-var]"), vs = P[slug].v; vb.hidden = !vs; vb.innerHTML = vs ? vs.map((x, i) => `<button type="button" data-vi="${i}" aria-pressed="${i === vi}">${x.n}</button>`).join("") : "";
    q("[data-ps-atlas]").dataset.atlas = slug; q("[data-ps-select]").value = slug;
    const i = list.indexOf(r), step = (el, k) => { const o = list[(i + k + list.length) % list.length]; el.dataset.s = o.slug; el.title = tx(o.name); el.setAttribute("aria-label", `${tx(k < 0 ? "Poprzednia" : "Następna")}: ${tx(o.name)}`); }; step(q("[data-ps-prev]"), -1); step(q("[data-ps-next]"), 1);
  };

  /* ---------- ruch ---------- */
  /* miejsce na najdłuższe zdanie tej patologii */
  const sentences = () => { const l = [M.c.s]; for (let t = M.t0; t < Math.min(M.t1, M.t0 + 8); t += .04) l.push(say(M, t)); reserve(now, l); nowW = now.offsetWidth; txt = ""; };
  const paint = () => {
    H.set(time); if (cmp && H2) H2.set(t2); strip();
    const s = playing && speed >= 1 ? M.c.s : say(M, time); if (s !== txt) { txt = s; now.textContent = s; }
    if (!playing) { box.setAttribute("aria-valuenow", Math.round((time - M.t0) * 1000)); box.setAttribute("aria-valuetext", `${((time - M.t0)).toFixed(2)} s: ${tx(txt)}`); }
  };
  const wrap = (t, m) => { const L = m.t1 - m.t0; return t >= m.t1 ? t - L : t < m.t0 ? t + L : t; };
  const move = d => { const n = wrap(time + d, M); turn += time + d - n; time = n; if (cmp) { const m = healthy(); t2 = wrap(t2 + d, m); } };
  const dimming = () => { H.tempo(playing ? speed : 0); if (H2) H2.tempo(playing ? speed : 0); };
  const btn = q("[data-ps-play]"), play = on => { playing = on; q("[data-ps-playtxt]").textContent = on ? "Zatrzymaj" : "Odtwórz"; q("[data-ps-i1]").toggleAttribute("hidden", on); q("[data-ps-i2]").toggleAttribute("hidden", !on); dimming(); if (M) paint(); wake(); };
  const second = () => { const el = q("[data-ps-heart2]"); q(".ps-hearts").classList.toggle("two", cmp); q(".ps-main").classList.toggle("cmp", cmp); el.closest("figure").hidden = !cmp; if (!cmp) return; if (!H2) { H2 = HEARTSIM.mount(el); H2.blood(q("[data-ps-blood]").checked); H2.vector(q("[data-ps-vec]").checked); } const m = healthy(); H2.load(m); t2 = m.t0 + .3; dimming(); H2.set(t2); };
  const relabel = () => { H.labels(labMode); if (H2) H2.labels(labMode === "co" ? "" : labMode); press("[data-ps-lab]", b => b.dataset.psLab === labMode); };
  const show = (s, v = 0, keep) => {
    slug = s; vi = v; M = model(s, v); if (!keep) lead = M.c.lead; time = M.t0 + .02; turn = 0;
    const k = groups.findIndex(([, l]) => l.some(r => r.slug === s)); chips(k);
    H.load(M); dimming(); if (cmp) second(); relabel(); describe(); grid12(); sentences(); box.setAttribute("aria-valuemin", 0); box.setAttribute("aria-valuemax", Math.round((M.t1 - M.t0) * 1000)); if (box.clientWidth) layout(Math.round(box.clientWidth)); paint();
  };
  window.PATHO = { open(s) { if (!P[s]) return; show(s); }, get model() { return M; }, seek(t) { play(false); time = M.t0 + t; turn = 0; paint(); } };
  sec.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.s) { const top = b.closest("[data-ps-chips]"); show(d.s); if (top) { const n = q(`[data-ps-chips] [data-s="${d.s}"]`); if (n) n.focus({ preventScroll: true }); } }
    else if (d.g) { chips(+d.g); show(groups[+d.g][1][0].slug); q(`[data-g="${d.g}"]`).focus({ preventScroll: true }); }
    else if (d.vi) { show(slug, +d.vi, true); q(`[data-vi="${d.vi}"]`).focus({ preventScroll: true }); }
    else if (d.l) { lead = d.l; press("[data-l]", x => x.dataset.l === lead); layout(geo.W); }
    else if (d.psLab != null) { labMode = d.psLab; relabel(); }
    else if (d.psSpeed) { speed = +d.psSpeed; press("[data-ps-speed]", x => x === b); play(true); }
  });
  btn.addEventListener("click", () => play(!playing));
  q("[data-ps-select]").addEventListener("change", e => show(e.target.value));
  q("[data-ps-blood]").addEventListener("change", e => { H.blood(e.target.checked); if (H2) H2.blood(e.target.checked); paint(); });
  q("[data-ps-vec]").addEventListener("change", e => { H.vector(e.target.checked); if (H2) H2.vector(e.target.checked); paint(); });
  q("[data-ps-cmp]").addEventListener("change", e => { cmp = e.target.checked; second(); relabel(); grid12(); paint(); });
  /* pasek: przeciąganie i klawiatura */
  let drag = null; box.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, on: false }; });
  box.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x; if (!drag.on && Math.abs(dx) > 4) { drag.on = true; box.setPointerCapture(e.pointerId); play(false); } if (drag.on) { drag.x = e.clientX; move(-dx / geo.W * geo.dur); paint(); } });
  const up = () => { drag = null; }; box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  box.tabIndex = 0; box.setAttribute("role", "slider"); box.setAttribute("aria-label", tx("Zapis EKG w czasie. Strzałki przesuwają o 20 ms, Page Up i Page Down o jedno uderzenie"));
  box.addEventListener("keydown", e => { const beat = k => { const i = M.vAt(time + (k > 0 ? .001 : -.03)) + (k > 0 ? 1 : 0), v = M.vs[i]; return v ? v.on - time : k * .5; }, d = { ArrowLeft: -.02, ArrowRight: .02, PageUp: 0, PageDown: 0 }[e.key]; if (d != null) { e.preventDefault(); play(false); move(e.key === "PageDown" ? beat(1) : e.key === "PageUp" ? beat(-1) : d); paint(); } else if (e.key === " ") { e.preventDefault(); play(!playing); } });
  const recolor = () => { css = null; if (M) strip(); }; new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  show(window.__patho && P[window.__patho] ? window.__patho : "af"); fluid(box, layout); document.fonts.ready.then(() => { sentences(); paint(); }); fluid(q("[data-ps-heart]"), () => H.set(time));
  wake = animate(q(".ps-main"), dt => { if (playing) { move(dt * speed / 1000); paint(); } });
  play(!reduce.matches);
};
window.PATHO_SLUGS = Object.keys(P);
})();
