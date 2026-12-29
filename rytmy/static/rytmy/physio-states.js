/* Fizjologia człowieka: stany ustroju i symulator na modelu ciała.
   Każdy stan zmienia tylko wielkości pierwotne (p). Tętno, ciśnienie, wysycenie, kapnogram, diureza
   i rozdział krwi nie są wpisane — wylicza je model w physio-sim.js. Dzięki temu liczby są ze sobą zgodne:
   gdy spada objętość krwi, same pojawiają się tachykardia, zwężenie naczyń, skąpomocz i niskie EtCO2. */
(() => {
const { clamp, lerp, ease } = window.PHYSIO;
/* sześć miejsc na podpisy wokół sylwetki, żeby linie odniesienia się nie krzyżowały */
const TL = [100, 150, "end"], TR = [326, 150, "start"], ML = [92, 330, "end"], MR = [334, 330, "start"], BL = [96, 560, "end"], BR = [330, 560, "start"];
const co = (s, slot, p) => [s, ...slot, ...p];
const HEART = [228, 296], BRAIN = [210, 72], LUNG = [258, 250], KID = [268, 410], SKIN = [292, 340], GUT = [240, 452], MUS = [166, 660], VES = [197, 450];

/* p = zaburzenia pierwotne; co = podpisy; s = zdanie przy tempie rzeczywistym;
   me = mechanizm, ko = kompensacja, wi = co widać, zn = znaczenie; v = odmiany */
const P = {
/* ---------- spoczynek i sen ---------- */
rest: { group: 0, name: "Spoczynek", name_en: "Rest", sev: 0, p: {},
  co: [co("węzeł zatokowy nadaje rytm 60–100/min", TL, HEART), co("płuca wymieniają gazy 12 razy na minutę", TR, LUNG), co("nerki filtrują 125 ml osocza na minutę", MR, KID)],
  s: "Zdrowy ustrój w spoczynku: podaż tlenu czterokrotnie przewyższa zużycie.",
  me: "Serce tłoczy około 5 litrów krwi na minutę: 72 uderzenia po 70 ml. Płuca wentylują 6 litrów powietrza, z czego 4,2 litra dociera do pęcherzyków.",
  ko: "Nic nie trzeba kompensować. Układ współczulny i przywspółczulny równoważą się, a odruch z baroreceptorów trzyma ciśnienie średnie przy 93 mmHg.",
  wi: "Tętno miarowe, ciśnienie 120/80, wysycenie 97%, kapnogram z równym plateau przy 38 mmHg.",
  zn: "To punkt odniesienia. Przy każdym innym stanie włącz porównanie i zobacz, co się zmieniło." },
sleep: { group: 0, name: "Sen głęboki", name_en: "Deep sleep", sev: 0, p: { sym: -.35, vo2: 205, co2set: 44, mapset: 84, temp: 36.1 },
  co: [co("przewaga nerwu błędnego zwalnia serce", TL, HEART), co("próg CO2 przesunięty w górę", TR, BRAIN)],
  s: "W fazie wolnofalowej wszystko zwalnia: tętno, ciśnienie, oddech i przemiana materii.",
  me: "Nerw błędny przeważa nad układem współczulnym. Ośrodek oddechowy toleruje wyższą prężność dwutlenku węgla, więc oddech jest wolniejszy i płytszy.",
  ko: "Zużycie tlenu spada o 10–20%, więc mniejszy przepływ w zupełności wystarcza. Temperatura głęboka obniża się o pół stopnia.",
  wi: "Tętno niższe o 10–20 uderzeń, ciśnienie niższe o 10–15%, prężność CO2 wyższa o 3–7 mmHg, wysycenie może spaść o 1–2 punkty.",
  zn: "Dlatego zdarzenia niedokrwienne i napady astmy przypadają na noc i wczesny ranek: rezerwa jest wtedy najmniejsza." },
stand: { group: 0, name: "Pionizacja", name_en: "Standing up", sev: 0, p: { vol: 4300, ven: .9, sym: .3, mapset: 95 },
  co: [co("700 ml krwi zalega w nogach", BL, [168, 660]), co("powrót żylny spada, odruch przyspiesza serce", ML, HEART)],
  s: "Po wstaniu grawitacja ściąga krew do nóg i trzewi, a odruch w sekundę to nadrabia.",
  me: "Po pionizacji 500–1000 ml krwi przemieszcza się poniżej serca. Ciśnienie w prawym przedsionku spada z 5–6 mmHg niemal do zera, więc maleje napełnianie komór i objętość wyrzutowa.",
  ko: "Baroreceptory w zatoce szyjnej wykrywają spadek ciśnienia w ciągu jednego uderzenia. Tętno rośnie o 10–20/min, naczynia się zwężają, a pompa mięśniowa łydek wypycha krew z powrotem.",
  wi: "Przemijający spadek ciśnienia skurczowego i przyspieszenie tętna. Jeśli skurczowe spadnie o 20 mmHg i się nie podniesie, to hipotonia ortostatyczna.",
  zn: "Wzrost tętna poniżej 10/min przemawia za uszkodzeniem układu autonomicznego, a powyżej 30/min za hipowolemią albo zespołem POTS.",
  v: [{ n: "Zdrowa reakcja", sev: 0, p: {} }, { n: "Hipotonia ortostatyczna", sev: 1, p: { baro: .2, vol: 4100, ven: .82 }, s: "Bez odruchu ciśnienie spada i nie wraca: tak dochodzi do omdlenia." }] },

/* ---------- wysiłek i adaptacja ---------- */
exLight: { group: 1, name: "Wysiłek umiarkowany", name_en: "Moderate exercise", sev: 0, p: { vo2: 900, rq: .88, sym: .3, mapset: 100, ven: 1.3, svr: .52, contr: 1.25, beds: { muscle: 4.5, skin: 2 }, temp: 37.1 },
  co: [co("mięśnie zabierają większość rzutu", BL, MUS), co("naczynia mięśni rozszerzone, opór całkowity spada", MR, VES), co("skóra oddaje ciepło", BR, SKIN)],
  s: "Rzut serca podwojony, a ciśnienie prawie się nie zmienia: naczynia mięśni są szeroko otwarte.",
  me: "Pracujące mięśnie zużywają 3–4 razy więcej tlenu. Metabolity rozszerzają ich naczynia, więc opór obwodowy spada mimo pobudzenia współczulnego.",
  ko: "Rzut serca rośnie przez objętość wyrzutową (pompa mięśniowa zwiększa powrót żylny) i przez tętno. Wyciąganie tlenu z krwi rośnie z 25% do około 50%.",
  wi: "Ciśnienie skurczowe rośnie, rozkurczowe prawie się nie zmienia, więc amplituda się poszerza. Prężność CO2 pozostaje prawidłowa, bo wentylacja nadąża za produkcją.",
  zn: "Przepływ przez pracujący mięsień rośnie o 75–80 ml/min na każdy wat mocy." },
exHard: { group: 1, name: "Wysiłek bardzo ciężki", name_en: "Heavy exercise", sev: 1, p: { vo2: 2600, rq: .95, sym: .9, mapset: 112, ven: 1.6, svr: .3, contr: 1.5, beds: { muscle: 13, skin: 2.6 }, temp: 38.2, lac: 2.2 },
  co: [co("rzut serca blisko granicy", TL, HEART), co("wyciąganie tlenu sięga 80%", ML, VES), co("nerki i trzewia oddają krew mięśniom", MR, KID)],
  s: "Prawie cała krew idzie do mięśni, a tlen jest wyciągany z niej niemal do końca.",
  me: "Zapotrzebowanie na tlen rośnie dziesięciokrotnie. Rzut serca dochodzi do 15–20 l/min, wentylacja do 60 l/min i więcej.",
  ko: "Trzy mechanizmy naraz: wyższe tętno, większa objętość wyrzutowa i głębsze wyciąganie tlenu. Przepływ przez nerki i jelita spada, mózg i serce zachowują swój.",
  wi: "Tętno blisko maksymalnego, oddech 35–45/min. Gdy podaż tlenu przestaje wystarczać, rośnie stężenie mleczanu i oddech przyspiesza jeszcze bardziej.",
  zn: "Przepływ mózgowy rośnie do 60% maksymalnego poboru tlenu, a potem wraca do wartości wyjściowej: dlatego przy skrajnym wysiłku pogarsza się koordynacja.",
  v: [{ n: "190 W", p: {} }, { n: "430 W, blisko wyczerpania", sev: 1, p: { vo2: 3800, sym: 1.9, mapset: 113, beds: { muscle: 20, skin: 3 }, svr: .22, lac: 4.5, temp: 39 }, s: "Przy tej mocy zapas starcza na około trzy minuty." }] },
heat: { group: 1, name: "Wysiłek w upale", name_en: "Exercise in the heat", sev: 1, p: { vo2: 1500, rq: .9, sym: .55, mapset: 104, ven: 1.25, svr: .34, contr: 1.3, vol: 4500, beds: { muscle: 7, skin: 14 }, temp: 39.4, co2set: 36 },
  co: [co("skóra zabiera do 7 l/min na chłodzenie", BR, SKIN), co("pocenie odbiera objętość krwi", ML, VES), co("mięśnie i skóra rywalizują o krew", BL, MUS)],
  s: "Skóra i mięśnie walczą o tę samą krew, a pocenie zmniejsza jej objętość.",
  me: "Ciepło trzeba oddać przez skórę, więc jej przepływ rośnie z 300 ml/min do kilku litrów. Pot zabiera do 1–1,5 litra wody na godzinę.",
  ko: "Rzut serca rośnie o ponad litr ponad potrzeby mięśni. Gdy odwodnienie postępuje, objętość wyrzutowa spada i tętno rośnie, żeby to pokryć.",
  wi: "Tętno wyższe niż przy tej samej mocy w chłodzie, ciśnienie niższe, skóra zaczerwieniona i mokra.",
  zn: "Odwodnienie z hipertermią obniża pułap tlenowy o 16%, a wytrzymałość nawet o połowę." },
alt: { group: 1, name: "Duża wysokość", name_en: "High altitude", sev: 1, p: { patm: 405, co2set: 24, hb: 17, sym: .25, mapset: 96 },
  co: [co("rozrzedzone powietrze: mniej tlenu w pęcherzykach", TR, LUNG), co("chemoreceptory wymuszają hiperwentylację", TL, BRAIN)],
  s: "Powietrze ma ten sam skład, ale mniejsze ciśnienie, więc tlenu w pęcherzykach jest mniej.",
  me: "Na 5300 m ciśnienie barometryczne wynosi około 405 mmHg zamiast 760. Prężność tlenu w pęcherzykach spada o połowę.",
  ko: "Chemoreceptory kłębków szyjnych wymuszają hiperwentylację, co obniża prężność CO2. Nerki wydalają wodorowęglany, więc pH wraca do normy i hiperwentylacja może się utrzymać. Rośnie liczba krwinek.",
  wi: "Oddech szybszy i głębszy, wysycenie obniżone, prężność CO2 niska, pH początkowo zasadowe.",
  zn: "Na Evereście, na wysokości 8400 m podczas zejścia ze szczytu, zmierzono u wspinaczy prężność tlenu 24,6 mmHg i CO2 13,3 mmHg: wartości, przy których człowiek niezaaklimatyzowany traci przytomność.",
  v: [{ n: "5300 m, baza", sev: 1, p: {} },
    { n: "8400 m, po aklimatyzacji", sev: 2, p: { patm: 272, co2set: 13, hb: 19.3, shunt: .02, sym: .35 }, s: "Everest bez tlenu z butli: granica możliwości ustroju." },
    { n: "8400 m, bez aklimatyzacji", sev: 2, p: { patm: 272, hb: 15, shunt: .02, sym: .6 }, s: "Bez aklimatyzacji na tej wysokości podaż tlenu załamuje się w kilka minut." }] },

/* ---------- wstrząs ---------- */
hem: { group: 2, name: "Wstrząs krwotoczny", name_en: "Haemorrhagic shock", sev: 1, p: { vol: 3750, rrMul: 1.95, lac: 1.2 },
  co: [co("ubywa krwi czynnej hemodynamicznie", ML, VES), co("naczynia skóry i nerek zwężone", MR, KID), co("mózg i serce bronią swojego przepływu", TL, BRAIN)],
  s: "Dopóki zwężenie naczyń nadąża, ciśnienie jest prawidłowe. Spada dopiero po utracie jednej trzeciej krwi.",
  me: "Z łożyska ubywa krwi. Najpierw kurczy się pula czynna hemodynamicznie, czyli ta, która rozpiera naczynia i napełnia komory, a jest ona kilkakrotnie mniejsza niż cała objętość.",
  ko: "Odruch z baroreceptorów przyspiesza serce, zwęża tętniczki i żyły oraz przesuwa krew ze skóry, jelit i nerek do mózgu i serca. Do naczyń wchodzi płyn z przestrzeni międzykomórkowej.",
  wi: "Tachykardia i skąpomocz wyprzedzają spadek ciśnienia. Niskie EtCO2 zdradza mały przepływ płucny, a rosnący mleczan niedobór tlenu w tkankach.",
  zn: "Dlatego prawidłowe ciśnienie nie wyklucza krwotoku. Patrz na tętno, nawrót kapilarny, diurezę i EtCO2.",
  v: [{ n: "Klasa I: do 15%", sev: 0, p: { vol: 4250, rrMul: 1.1 }, s: "Utrata do 750 ml: tętno poniżej 100, ciśnienie prawidłowe, diureza zachowana." },
    { n: "Klasa II: 15–30%", sev: 1, p: { vol: 3750, rrMul: 1.95 }, s: "Utrata 750–1500 ml: tachykardia i wąska amplituda, ciśnienie jeszcze prawidłowe." },
    { n: "Klasa III: 30–40%", sev: 2, p: { vol: 3250, rrMul: 2.4, lac: 1.8 }, s: "Utrata 1500–2000 ml: ciśnienie zaczyna spadać, diureza śladowa." },
    { n: "Klasa IV: ponad 40%", sev: 2, p: { vol: 2700, rrMul: 2.8, lac: 4 }, s: "Utrata ponad 2000 ml: skrajna tachykardia, bardzo niskie ciśnienie, bezmocz." }] },
anaph: { group: 2, name: "Wstrząs anafilaktyczny", name_en: "Anaphylactic shock", sev: 2, p: { svr: .34, vol: 3900, shunt: .14, vdMul: 1.25, cArt: 1.35, rrMul: 1.5, mapset: 90 },
  co: [co("histamina rozszerza naczynia w całym ciele", ML, VES), co("osocze ucieka przez ścianę naczyń", MR, GUT), co("skurcz oskrzeli utrudnia wymianę gazową", TR, LUNG)],
  s: "Łożysko naczyniowe robi się za duże dla posiadanej krwi, a osocze dodatkowo z niego ucieka.",
  me: "Mediatory z komórek tucznych rozszerzają tętniczki i żyły oraz zwiększają przepuszczalność naczyń. W kilkanaście minut do tkanek przechodzi nawet 35% osocza. Jednocześnie kurczą się oskrzela i obrzmiewa krtań.",
  ko: "Serce przyspiesza i zwiększa rzut, ale nie da się wypełnić rozszerzonego łożyska. Odruchowe zwężenie naczyń jest zniesione przez mediatory.",
  wi: "Tachykardia, niskie ciśnienie z szeroką amplitudą, ciepła i zaczerwieniona skóra, świsty, obrzęk. Wysycenie żylne wysokie, bo tkanki nie zdążają odebrać tlenu z szybko płynącej krwi.",
  zn: "Adrenalina domięśniowo działa na oba mechanizmy naraz: zwęża naczynia i rozszerza oskrzela. Jest lekiem pierwszego rzutu, nie uzupełniającym." },
sepsis: { group: 2, name: "Wstrząs septyczny", name_en: "Septic shock", sev: 2, p: { svr: .42, vol: 4200, vo2: 310, temp: 39.2, lac: 3.2, cArt: 1.3, gfr: .45, rrMul: 1.8, mapset: 88 },
  co: [co("naczynia rozszerzone mimo pobudzenia współczulnego", ML, VES), co("tkanki nie potrafią zużyć dostarczonego tlenu", BL, MUS), co("filtracja kłębuszkowa spada", MR, KID)],
  s: "Krew płynie szybko i jest dobrze utlenowana, a mimo to tkanki głodują.",
  me: "Mediatory zapalne rozszerzają naczynia i uszkadzają śródbłonek. Rzut serca bywa podwyższony, ale przepływ w najmniejszych naczyniach jest nierównomierny, a mitochondria gorzej wykorzystują tlen.",
  ko: "Serce przyspiesza i zwiększa rzut. Przy dłużej trwającym wstrząsie dołącza się upośledzenie kurczliwości wywołane zapaleniem.",
  wi: "Ciepłe obwody, niskie ciśnienie, wysoki rzut, wysokie wysycenie krwi żylnej przy jednoczesnym wysokim mleczanie. To zestawienie odróżnia wstrząs septyczny od krwotocznego.",
  zn: "Wysokie wysycenie krwi żylnej nie znaczy, że tlenu jest dość. Oceniaj razem z mleczanem i diurezą." },
cardio: { group: 2, name: "Wstrząs kardiogenny", name_en: "Cardiogenic shock", sev: 2, p: { contr: .3, svr: 1, ven: 1.1, rapAdd: 11, lac: 3, rrMul: 1.7, afterSens: .8 },
  co: [co("mięsień sercowy nie wyrzuca krwi", TL, HEART), co("krew cofa się do płuc", TR, LUNG), co("naczynia zwężone, obciążenie serca jeszcze rośnie", MR, VES)],
  s: "Pompa zawodzi: przed sercem krew zalega, za sercem jej brakuje.",
  me: "Uszkodzony mięsień wyrzuca zbyt małą objętość. Krew zalega w komorze, rośnie ciśnienie w przedsionku i w naczyniach płucnych, więc osocze przechodzi do pęcherzyków.",
  ko: "Odruchowe zwężenie naczyń podnosi ciśnienie, ale zwiększa opór, z którym chore serce musi się zmierzyć. Kompensacja obraca się tu przeciwko choremu.",
  wi: "Zimna i wilgotna skóra, niskie ciśnienie z wąską amplitudą, zastój nad płucami, niskie wysycenie krwi żylnej, skąpomocz.",
  zn: "Odwrotnie niż we wstrząsie krwotocznym: tu płyny szkodzą. Serce potrzebuje odciążenia, nie dodatkowej objętości." },
pe: { group: 2, name: "Zatorowość płucna", name_en: "Pulmonary embolism", sev: 2, p: { fill: .55, vdMul: 2.1, rapAdd: 7, svr: 1.25, rrMul: 2.3, co2set: 33, lac: 2, shunt: .06 },
  co: [co("skrzeplina zamyka część łożyska płucnego", TR, LUNG), co("prawa komora nie przepycha krwi przez płuca", TL, HEART), co("lewa komora dostaje za mało krwi", ML, HEART)],
  s: "Płuca są wentylowane, ale krew nie ma którędy przez nie przepłynąć.",
  me: "Skrzeplina blokuje tętnice płucne. Prawa komora pracuje przeciwko wysokiemu oporowi i rozciąga się, a do lewej komory dopływa zbyt mało krwi.",
  ko: "Oddech przyspiesza, co obniża prężność CO2 we krwi. Prawa komora przerasta dopiero przy przewlekłym nadciśnieniu płucnym, w ostrym zatorze nie ma na to czasu.",
  wi: "Duszność i tachykardia przy prawidłowym osłuchiwaniu płuc. Charakterystyczne jest duże EtCO2-PaCO2: wentylowana przestrzeń martwa rośnie dwukrotnie.",
  zn: "Niskie EtCO2 przy szybkim oddechu i prawidłowym szmerze pęcherzykowym to sygnał alarmowy." },
tension: { group: 2, name: "Odma prężna", name_en: "Tension pneumothorax", sev: 2, p: { vol: 4600, ven: .48, rapAdd: 17, shunt: .3, svr: 1.02, rrMul: 2.2, lac: 2.4, vtMax: 700 },
  co: [co("powietrze uciska płuco i śródpiersie", TR, LUNG), co("ucisk na żyłę główną blokuje powrót krwi", ML, VES), co("komory nie mają się czym napełnić", TL, HEART)],
  s: "Rosnące ciśnienie w klatce zaciska żyły: do serca przestaje dopływać krew.",
  me: "Powietrze wchodzi do jamy opłucnej i nie może wyjść. Rośnie ciśnienie w klatce, zapada się płuco i przemieszcza śródpiersie, a żyły główne zostają zaciśnięte.",
  ko: "Odruch przyspiesza serce i zwęża naczynia, ale żadna kompensacja nie pomoże, dopóki krew nie może wrócić do serca.",
  wi: "Jednostronnie zniesiony szmer, przesunięta tchawica, poszerzone żyły szyjne, niskie ciśnienie. Wysycenie spada przez przeciek w zapadniętym płucu.",
  zn: "To rozpoznanie kliniczne, nie radiologiczne. Odbarczenie igłą wyprzedza zdjęcie." },

/* ---------- oddychanie ---------- */
asthma: { group: 3, name: "Napad astmy", name_en: "Asthma attack", sev: 1, p: { shunt: .16, vdMul: 1.3, rrMul: 1.9, vtMax: 760, vo2: 330, sym: .4, co2set: 35 },
  co: [co("skurcz oskrzeli zatrzymuje powietrze w płucach", TR, LUNG), co("mięśnie oddechowe zużywają coraz więcej tlenu", BL, MUS)],
  s: "Wdech jest możliwy, wydech już nie: powietrze zostaje w płucach.",
  me: "Oskrzela się kurczą, obrzmiewa błona śluzowa i gromadzi się śluz. Opór wydechowy rośnie, powietrze zostaje uwięzione, a płuca rozdymają się nawet do podwójnej czynnościowej pojemności zalegającej.",
  ko: "Oddech przyspiesza, włączają się mięśnie dodatkowe. Na początku hiperwentylacja obniża prężność CO2.",
  wi: "Świsty, wydłużony wydech, mowa pojedynczymi słowami. Prężność CO2 na początku niska.",
  zn: "Powrót prężności CO2 do wartości prawidłowej u chorego, który wcześniej hiperwentylował, oznacza zmęczenie mięśni oddechowych i zapowiada niewydolność. Cisza nad polami płucnymi to stan zagrożenia życia.",
  v: [{ n: "Napad umiarkowany", sev: 1, p: {} },
    { n: "Stan astmatyczny, zmęczenie", sev: 2, p: { shunt: .2, vdMul: 1.45, rrMul: 1.3, vtMax: 540, gain: .3, vo2: 400, sym: .75, co2set: 47 }, s: "Prężność CO2 wraca do normy i rośnie: to nie poprawa, to wyczerpanie." }] },
opioid: { group: 3, name: "Przedawkowanie opioidów", name_en: "Opioid overdose", sev: 2, p: { co2set: 72, gain: .12, hypoxGain: .3, rrMax: 8, vtMax: 420, sym: -.2 },
  co: [co("ośrodek oddechowy przestaje reagować na CO2", TL, BRAIN), co("oddech rzadki i płytki", TR, LUNG)],
  s: "Chory nie dusi się z braku powietrza: przestał odczuwać potrzebę oddychania.",
  me: "Opioidy znoszą wrażliwość ośrodka oddechowego na dwutlenek węgla. Oddech staje się rzadki i płytki, więc wentylacja pęcherzykowa spada wielokrotnie.",
  ko: "Pozostaje słaby napęd z chemoreceptorów obwodowych, pobudzanych niedotlenieniem. Dlatego podanie tlenu bez wspomagania oddechu może ten napęd wyłączyć.",
  wi: "Oddech 4–8/min, szpilkowate źrenice, sinica, narastająca prężność CO2 i kwasica oddechowa. Wysycenie spada późno, zwłaszcza przy tlenoterapii.",
  zn: "Najpierw wentylacja workiem samorozprężalnym, potem nalokson. Wysokie EtCO2 przy niskiej częstości oddechów to obraz typowy." },
hyperv: { group: 3, name: "Hiperwentylacja", name_en: "Hyperventilation", sev: 1, p: { co2set: 22, sym: .3, mapset: 96, rrMul: 2.2 },
  co: [co("nadmierna wentylacja wypłukuje CO2", TR, LUNG), co("zasadowica zwęża naczynia mózgu", TL, BRAIN)],
  s: "Tlenu nie przybywa, za to dwutlenku węgla gwałtownie ubywa.",
  me: "Szybki i głęboki oddech wypłukuje dwutlenek węgla. Prężność CO2 spada poniżej 25 mmHg, a pH rośnie powyżej 7,5.",
  ko: "Nerki zaczynają wydalać wodorowęglany, ale potrzebują na to godzin i dni. Doraźnie pomaga tylko zwolnienie oddechu.",
  wi: "Mrowienie wokół ust i w palcach, zawroty głowy, skurcz dłoni. Wysycenie prawidłowe, EtCO2 bardzo niskie.",
  zn: "Zasadowica zwęża naczynia mózgowe i obniża przepływ mózgowy, stąd zawroty głowy. Zmiana prężności CO2 o 1–2 mmHg już zmienia napięcie tych naczyń." },
edema: { group: 3, name: "Obrzęk płuc", name_en: "Pulmonary oedema", sev: 2, p: { shunt: .33, contr: .55, rapAdd: 8, svr: 1.25, rrMul: 2, vtMax: 620, vo2: 330, lac: 2 },
  co: [co("osocze przechodzi do pęcherzyków", TR, LUNG), co("lewa komora nie nadąża z wyrzutem", TL, HEART)],
  s: "Pęcherzyki wypełnia płyn, więc krew przepływa przez płuca nieutlenowana.",
  me: "Wysokie ciśnienie w przedsionku lewym przenosi się na naczynia włosowate płuc. Płyn przechodzi do przestrzeni międzykomórkowej, a potem do pęcherzyków, które przestają brać udział w wymianie gazowej.",
  ko: "Oddech przyspiesza, chory przyjmuje pozycję siedzącą. Zwiększa to wentylację części płuc, które jeszcze pracują.",
  wi: "Trzeszczenia u podstawy płuc, różowa pienista wydzielina, niskie wysycenie oporne na tlen. Duży przeciek to klasyczna przyczyna hipoksemii niepoddającej się tlenoterapii.",
  zn: "Tlen podany przez maskę nie podniesie wysycenia, gdy krew omija niewentylowane pęcherzyki. Potrzebne jest dodatnie ciśnienie w drogach oddechowych." },
apnea: { group: 3, name: "Bezdech", name_en: "Breath hold", sev: 1, p: { rrFixed: 1, rr: 0, vt: 0, vaFix: 3.1, shunt: .15, hrMul: .84, sym: .3 },
  co: [co("brak wentylacji: prężność CO2 rośnie", TR, LUNG), co("punkt przełamania wyznacza CO2, nie brak tlenu", TL, BRAIN)],
  s: "Przymus oddechu bierze się z narastania dwutlenku węgla, a nie z braku tlenu.",
  me: "Przy zatrzymanym oddechu zużycie tlenu trwa dalej, a dwutlenek węgla nie ma którędy ujść. Prężność tlenu spada do około 30 mmHg, a CO2 rośnie do około 60 mmHg w punkcie przełamania.",
  ko: "Odruch nurkowania zwalnia serce i zwęża naczynia obwodowe, oszczędzając tlen dla mózgu i serca. Przepływ mózgowy pozostaje niezmieniony aż do ostatniej piątej części bezdechu.",
  wi: "Narastający niepokój oddechowy, skurcze przepony, spadek wysycenia pod koniec.",
  zn: "Hiperwentylacja przed nurkowaniem opóźnia przymus oddechu, nie zwiększając zapasu tlenu: dlatego grozi utratą przytomności pod wodą." },

/* ---------- krew i przemiana materii ---------- */
anemia: { group: 4, name: "Niedokrwistość", name_en: "Anaemia", sev: 1, p: { hb: 7, sym: .3, contr: 1.12, svr: .72, mapset: 94 },
  co: [co("mało hemoglobiny: krew przenosi mało tlenu", ML, VES), co("serce nadrabia większym rzutem", TL, HEART)],
  s: "Wysycenie jest prawidłowe, a tlenu i tak brakuje: nie ma go na czym wieźć.",
  me: "Zawartość tlenu zależy przede wszystkim od hemoglobiny. Przy 7 g/dl spada o połowę, choć wysycenie pozostaje prawidłowe.",
  ko: "Rośnie rzut serca i wyciąganie tlenu z krwi. Krzywa dysocjacji przesuwa się w prawo, więc hemoglobina łatwiej oddaje tlen tkankom.",
  wi: "Bladość, tachykardia, szmer skurczowy, zmęczenie. Pulsoksymetr pokazuje wartość prawidłową, bo mierzy odsetek wysycenia, a nie ilość tlenu.",
  zn: "Pulsoksymetria nie wykrywa niedokrwistości ani zatrucia tlenkiem węgla. Trzeba myśleć o zawartości tlenu, nie o wysyceniu." },
coHb: { group: 4, name: "Zatrucie tlenkiem węgla", name_en: "Carbon monoxide poisoning", sev: 2, p: { cohb: .4, sym: .35, contr: 1.1, svr: .8, lac: 3, co2set: 38 },
  co: [co("tlenek węgla zajmuje miejsce tlenu", ML, VES), co("hemoglobina nie oddaje tlenu tkankom", BL, MUS)],
  s: "Krew jest pełna, ale nie tlenu, i w dodatku nie chce oddać tego, co wiezie.",
  me: "Powinowactwo hemoglobiny do tlenku węgla jest ponad 200 razy większe niż do tlenu. Zajęta hemoglobina nie przenosi tlenu, a pozostała trudniej go oddaje, bo krzywa dysocjacji przesuwa się w lewo.",
  ko: "Rzut serca rośnie, ale to nie wystarcza. Jedynym skutecznym działaniem jest wyparcie tlenku węgla tlenem w wysokim stężeniu.",
  wi: "Ból głowy, nudności, splątanie. Zwykły pulsoksymetr pokazuje wartości prawidłowe, bo nie odróżnia hemoglobiny tlenkowęglowej od tlenowej.",
  zn: "Prawidłowy odczyt pulsoksymetru u chorego z pożaru niczego nie wyklucza. Potrzebny jest pomiar karboksyhemoglobiny i tlen 100%." },
fever: { group: 4, name: "Gorączka", name_en: "Fever", sev: 1, p: { temp: 39.5, vo2: 330, sym: .35, svr: .78, mapset: 95, vol: 4700, co2set: 37 },
  co: [co("podwyższony próg termostatu w podwzgórzu", TL, BRAIN), co("przemiana materii i zużycie tlenu rosną", BL, MUS), co("skóra oddaje ciepło", BR, SKIN)],
  s: "Podwzgórze podnosi zadaną temperaturę, a ustrój posłusznie ją osiąga.",
  me: "Pirogeny przestawiają ośrodek termoregulacji na wyższą wartość. Dopóki ciało jej nie osiągnie, chory odczuwa zimno i drży, bo względem nowego progu jest wychłodzony.",
  ko: "Każdy stopień podnosi przemianę materii o około 10%, więc rośnie zużycie tlenu, tętno i wentylacja. Pocenie i rozszerzenie naczyń skóry zaczynają działać dopiero po osiągnięciu nowego progu.",
  wi: "Tachykardia, przyspieszony oddech, początkowo blada i zimna skóra z dreszczami, później gorąca i zaczerwieniona.",
  zn: "Dreszcze przy gorączce to nie dowód wychłodzenia, lecz osiągania nowego progu. Ogrzewanie chorego ich nie przerwie." },
hypo: { group: 4, name: "Hipotermia", name_en: "Hypothermia", sev: 2, p: { temp: 32.5, vo2: 150, hrMul: .62, contr: .72, svr: 1.45, gain: .5, co2set: 34, vol: 4600, urine: 1.9 },
  co: [co("spowolniona przemiana materii", BL, MUS), co("naczynia skóry zamknięte", BR, SKIN), co("serce wolne i mało kurczliwe", TL, HEART)],
  s: "Wszystko zwalnia: przemiana materii, serce i zużycie tlenu.",
  me: "Niska temperatura spowalnia wszystkie przemiany. Zużycie tlenu spada, przewodzenie w sercu się wydłuża, krzywa dysocjacji przesuwa się w lewo i hemoglobina gorzej oddaje tlen.",
  ko: "Drżenie zwiększa wytwarzanie ciepła 2–5 razy ponad przemianę podstawową, ale poniżej 32 °C ustaje. Naczynia skóry są zamknięte, co ogranicza straty.",
  wi: "Bradykardia, niskie ciśnienie, drżenie (ustaje poniżej 32 °C), zaburzenia świadomości, wielomocz z zimna. W EKG może pojawić się fala Osborna.",
  zn: "Mniejsze zużycie tlenu chroni mózg: dlatego w hipotermii resuscytację prowadzi się dłużej. Nikt nie jest martwy, dopóki nie jest ciepły i martwy." },
glu: { group: 4, name: "Hipoglikemia", name_en: "Hypoglycaemia", sev: 1, p: { glu: 45, sym: .38, mapset: 96, vo2: 270, temp: 36.3 },
  co: [co("mózg nie ma zapasu glukozy", TL, BRAIN), co("wyrzut adrenaliny: drżenie i poty", MR, SKIN)],
  s: "Mózg żyje z glukozy dostarczanej na bieżąco i nie ma z czego jej odłożyć.",
  me: "Mózg zużywa około 120 g glukozy na dobę i prawie nie magazynuje jej zapasu. Gdy stężenie we krwi spada, w ciągu minut brakuje mu paliwa.",
  ko: "Obrona włącza się stopniowo, zanim pojawią się objawy: wydzielanie insuliny spada już przy 80–85 mg/dl, adrenalina i glukagon ruszają przy 68–69 mg/dl, hormon wzrostu przy 66, kortyzol przy 58, a objawy pojawiają się dopiero przy 53 mg/dl.",
  wi: "Najpierw objawy z pobudzenia współczulnego: drżenie, poty, kołatanie, lęk. Potem z niedoboru glukozy w mózgu: splątanie, zaburzenia mowy, drgawki, śpiączka.",
  zn: "U chorego po wielu niedocukrzeniach progi hormonalne przesuwają się w dół i objawy ostrzegawcze zanikają. Taki chory traci przytomność bez zapowiedzi.",
  v: [{ n: "45 mg/dl: objawy", sev: 1, p: {} },
    { n: "30 mg/dl: neuroglikopenia", sev: 2, p: { glu: 30, sym: .52, vo2: 290 }, s: "Przy tym stężeniu dołączają się zaburzenia świadomości i drgawki." }] },
dka: { group: 4, name: "Kwasica ketonowa", name_en: "Diabetic ketoacidosis", sev: 2, p: { glu: 480, vol: 3900, phAdd: -.44, co2set: 21, rrMul: 2.1, sym: .5, lac: 2, urine: 2.4, temp: 36.4 },
  co: [co("brak insuliny: komórki nie mogą użyć glukozy", BL, MUS), co("glukoza w moczu zabiera wodę", MR, KID), co("oddech Kussmaula wydala CO2", TR, LUNG)],
  s: "Cukru jest w bród, ale bez insuliny komórki go nie wpuszczą i spalają tłuszcz.",
  me: "Bez insuliny komórki nie pobierają glukozy, więc wątroba rozkłada tłuszcze do ciał ketonowych. Są to kwasy, które obniżają pH krwi. Glukoza powyżej progu nerkowego wyciąga do moczu wodę i elektrolity.",
  ko: "Oddech Kussmaula, głęboki i szybki, wydala dwutlenek węgla i częściowo wyrównuje kwasicę. Nerki wydalają jony wodorowe, ale potrzebują na to czasu.",
  wi: "Odwodnienie, głęboki szybki oddech, zapach acetonu, bardzo niskie EtCO2 przy prawidłowym wysyceniu, wysoka glikemia.",
  zn: "Kwasica wygląda jak kompensowana, dopóki chory ma siłę oddychać. Spadek częstości oddechów przy utrzymującej się kwasicy to objaw skrajnie groźny." },
dehy: { group: 4, name: "Odwodnienie", name_en: "Dehydration", sev: 1, p: { vol: 4100, ven: .92, urine: .35, hb: 16.6, rrMul: 1.2 },
  co: [co("ubywa wody z osocza", ML, VES), co("nerki oszczędzają wodę", MR, KID)],
  s: "Objętość krwi spada, a nerki zatrzymują każdą kroplę wody.",
  me: "Przy utracie wody kurczy się objętość osocza. Krwinki pozostają, więc hematokryt i stężenie hemoglobiny rosną, mimo że krwi jest mniej.",
  ko: "Wazopresyna i układ renina-angiotensyna-aldosteron zatrzymują wodę i sód. Mocz jest zagęszczony, diureza mała, pojawia się pragnienie.",
  wi: "Suche śluzówki, zmniejszona elastyczność skóry, tachykardia przy pionizacji, mała ilość ciemnego moczu.",
  zn: "Rosnąca hemoglobina przy odwodnieniu maskuje niedokrwistość. Po nawodnieniu może się ona ujawnić." },
};

/* ---------- komentarz na żywo ---------- */
const say = (M, t) => {
  const c = M.c, S = M.S; if (!c.s && !c.say) return "";
  const b = M.beat(t), u = ((t % M.brt) + M.brt) % M.brt / M.brt, ie = c.ie || .45;
  const phase = t - b.t;
  if (S.rr < 1) return "Bezdech: wymiany gazowej nie ma, prężność CO2 rośnie";
  if (phase < b.es - b.t) return "Komory napięte, zastawki jeszcze zamknięte";
  if (phase < b.ee - b.t) return u < ie ? "Wyrzut krwi, równocześnie trwa wdech" : "Wyrzut krwi do aorty i tętnic płucnych";
  if (phase < b.re - b.t) return "Koniec wyrzutu, komory się rozluźniają";
  return u < ie ? "Napełnianie komór, przepona opada: wdech" : "Napełnianie komór, przepona unosi się: wydech";
};

/* ---------- interfejs ---------- */
window.startPhysioSim = (root, opts = {}) => {
  const sec = root.querySelector("#fz-symulator"); if (!sec || !window.PBODY) return;
  const { animate, fluid, reserve, reduce, tx } = window.BASICS;
  const esc = s => String(s).replace(/[&<>"]/g, x => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]));
  const q = s => sec.querySelector(s), qa = s => [...sec.querySelectorAll(s)];
  const press = (sel, on) => qa(sel).forEach(b => b.setAttribute("aria-pressed", String(on(b))));
  const GROUPS = ["Spoczynek i sen", "Wysiłek i adaptacja", "Wstrząs", "Oddychanie", "Krew i przemiana materii"];
  const keys = Object.keys(P), groups = GROUPS.map((g, i) => [g, keys.filter(k => P[k].group === i)]).filter(([, l]) => l.length);
  const nViews = keys.reduce((a, k) => a + (P[k].v ? P[k].v.length : 1), 0);
  sec.querySelectorAll("[data-fz-n]").forEach(n => { n.textContent = keys.length; });
  sec.querySelectorAll("[data-fz-nv]").forEach(n => { n.textContent = nViews; });

  let slug = "rest", vi = 0, M = null, N = null, time = 0, speed = 1, playing = false, cmp = false,
      labMode = "co", B2 = null, geo = null, css = null, wake = () => {}, txt = "", nowW = 0;
  const B = PBODY.mount(q("[data-fz-body]")), now = q("[data-fz-now]");
  const model = (s, v) => { const c = P[s], vr = c.v && c.v[v];
    return PHYSIO.make({ ...c, slug: s, p: { ...c.p } }, vr ? { ...vr, p: { ...c.p, ...vr.p } } : null); };
  const healthy = () => N || (N = model("rest", 0));

  /* --- wybór stanu --- */
  q("[data-fz-groups]").innerHTML = groups.map(([g], i) => `<button type="button" data-g="${i}" aria-pressed="false">${esc(g)}</button>`).join("");
  q("[data-fz-select]").innerHTML = groups.map(([g, l]) => `<optgroup label="${esc(tx(g))}">${l.map(k => `<option value="${k}">${esc(P[k].name)}</option>`).join("")}</optgroup>`).join("");
  const chips = i => { press("[data-g]", b => +b.dataset.g === i);
    q("[data-fz-chips]").innerHTML = groups[i][1].map(k => `<button type="button" data-s="${k}" aria-pressed="${k === slug}">${esc(P[k].name)}</button>`).join(""); };

  /* --- pasek: EKG, ciśnienie tętnicze, pletyzmogram, kapnogram --- */
  const box = q("[data-fz-strip]"), cv = document.createElement("canvas"), g = cv.getContext("2d"); box.append(cv);
  const colors = () => { const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim();
    css = { paper: v("--paper"), gs: v("--grid-s"), gb: v("--grid-b"), tr: v("--trace"), fg: v("--fg"), mut: v("--mut"), line: v("--line"),
      sur: v("--surface"), acc: v("--acc"), pulse: v("--pulse") || v("--bad"), ok: v("--ok"), warn: v("--warn"), bad: v("--bad"),
      fb: v("--fb") || "sans-serif", fd: v("--fd") || "sans-serif" }; };
  /* kształt zespołu PQRST: rysowany wprost z czasów uderzeń, więc częstość zawsze zgadza się z modelem */
  const ecgAt = (M2, t) => { const b = M2.beat(t), e = t - b.t, rr = b.next || M2.bt;
    const P1 = e > -.22 && e < -.08 ? .14 * Math.sin(Math.PI * (e + .22) / .14) : 0;
    const Q = e > -.02 && e < .01 ? -.1 * Math.sin(Math.PI * (e + .02) / .03) : 0;
    const R = e > .005 && e < .055 ? 1.05 * Math.sin(Math.PI * (e - .005) / .05) : 0;
    const Sw = e > .05 && e < .1 ? -.2 * Math.sin(Math.PI * (e - .05) / .05) : 0;
    const Tq = Math.min(.42, .16 + .2 * Math.sqrt(Math.min(rr, 1.4)));
    const T = e > .14 && e < Tq ? .26 * Math.sin(Math.PI * (e - .14) / (Tq - .14)) : 0;
    /* załamek P po poprzednim uderzeniu (gdy kursor wypadł tuż za nim) */
    const nx = b.t + (b.next || M2.bt), e2 = t - nx;
    const P2 = e2 > -.22 && e2 < -.08 ? .14 * Math.sin(Math.PI * (e2 + .22) / .14) : 0;
    return P1 + P2 + Q + R + Sw + T; };
  const clampN = (x, a, b) => Math.max(a, Math.min(b, x));
  const layout = W => { if (!M) return; if (now.offsetWidth !== nowW) sentences();
    const dur = W < 430 ? 4 : W < 640 ? 5.5 : 7.5, r = Math.min(2, devicePixelRatio || 1);
    const rows = [["EKG", 76], ["Ciśnienie tętnicze", 66], ["Fala tętna (pulsoksymetr)", 48], ["Kapnogram", 56]];
    const Hh = rows.reduce((a, b2) => a + b2[1], 0) + 14;
    geo = { W, dur, rows, Hh, r, now: W * .62 };
    cv.width = Math.round(W * r); cv.height = Math.round(Hh * r); cv.style.width = W + "px"; cv.style.height = Hh + "px"; strip(); };
  const strip = () => {
    if (!geo || !M) return; if (!css) colors();
    const { W, dur, rows, Hh, r, now: nx } = geo, S = M.S, a0 = time - nx / W * dur, b0 = a0 + dur;
    const X = t => nx + (t - time) / dur * W;
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, Hh); g.lineJoin = "round"; g.lineCap = "round";
    let y = 0;
    const band = (h, draw, paper) => {
      g.save(); g.beginPath(); if (g.roundRect) g.roundRect(0, y + 2, W, h - 8, 9); else g.rect(0, y + 2, W, h - 8); g.clip();
      g.fillStyle = paper ? css.paper : css.sur; g.fillRect(0, y + 2, W, h - 8);
      if (paper) { const mm = W / (dur * 25); g.strokeStyle = css.gb; g.lineWidth = 1; g.beginPath();
        for (let k = Math.floor(a0 / .2); k * .2 < b0; k++) { const x = X(k * .2); g.moveTo(x, y + 2); g.lineTo(x, y + h - 6); }
        for (let yy = y + 6; yy < y + h - 6; yy += mm * 5) { g.moveTo(0, yy); g.lineTo(W, yy); } g.stroke(); }
      draw(y, h); g.restore(); y += h; };
    /* wspólny rysownik krzywej: ciemna przeszłość, przygaszona przyszłość */
    const curve = (fn, y0, h, col, lw, pad) => {
      const run = (t0, t1, al) => { g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        for (let i = 0, n2 = Math.ceil((t1 - t0) / (dur / W / 1.2)); i <= n2; i++) { const t = t0 + (t1 - t0) * i / n2, v = fn(t), yy = y0 + h - pad - v * (h - pad * 2);
          i ? g.lineTo(X(t), yy) : g.moveTo(X(t), yy); } g.stroke(); g.globalAlpha = 1; };
      run(a0, time, 1); run(time, b0, .3); };
    const wrap = t => { const L = M.T; let x = t; while (x < 0) x += L; return x % L; };
    /* 1. EKG */
    band(rows[0][1], (y0, h) => { curve(t => clampN((ecgAt(M, wrap(t)) + .35) / 1.6, 0, 1), y0, h, css.tr, 2, 10); }, true);
    /* 2. ciśnienie tętnicze */
    band(rows[1][1], (y0, h) => {
      const lo = Math.min(40, S.dia - 12), hi = Math.max(150, S.sys + 12);
      curve(t => clampN((M.press(wrap(t)) - lo) / (hi - lo), 0, 1), y0, h, css.pulse, 2.2, 8);
      g.font = `600 10.5px ${css.fb}`; g.fillStyle = css.mut; g.textAlign = "right";
      g.fillText(Math.round(hi), W - 4, y0 + 14); g.fillText(Math.round(lo), W - 4, y0 + h - 10); g.textAlign = "left"; });
    /* 3. fala tętna z pulsoksymetru */
    band(rows[2][1], (y0, h) => { curve(t => M.pulse(wrap(t)) * .88 + .06, y0, h, css.acc, 2, 6); });
    /* 4. kapnogram */
    band(rows[3][1], (y0, h) => {
      curve(t => clampN(M.capno(wrap(t)) / 55, 0, 1), y0, h, css.ok || css.acc, 2.2, 8);
      g.strokeStyle = css.line; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath();
      const y40 = y0 + h - 8 - (40 / 55) * (h - 16); g.moveTo(0, y40); g.lineTo(W, y40); g.stroke(); g.setLineDash([]); });
    /* podpisy wierszy */
    y = 0; g.font = `600 11px ${css.fb}`;
    for (const [n, h] of rows) { const t = tx(n), w = g.measureText(t).width;
      g.globalAlpha = .88; g.fillStyle = css.sur; g.fillRect(2, y + 4, w + 8, 15); g.globalAlpha = 1;
      g.fillStyle = css.fg; g.fillText(t, 6, y + 15); y += h; }
    /* kursor */
    g.strokeStyle = css.fg; g.lineWidth = 1.5; g.beginPath(); g.moveTo(nx, 0); g.lineTo(nx, Hh); g.stroke();
  };

  /* --- liczby i narządy --- */
  /* separator dziesiętny jak w rozdziałach: po polsku przecinek, po angielsku kropka */
  const dec = x => window.I18N && I18N.lang === "en" ? String(x) : String(x).replace(".", ",");
  const NUM = [
    ["Tętno", s => Math.round(s.hr), "/min", s => s.hr < 50 || s.hr > 130 ? 2 : s.hr < 60 || s.hr > 100 ? 1 : 0],
    ["Ciśnienie", s => `${s.sys}/${s.dia}`, "mm Hg", s => s.map < 60 ? 2 : s.map < 70 || s.sys < 90 ? 1 : 0],
    /* przy zatruciu tlenkiem węgla pokazujemy to, co pokaże pulsoksymetr, i obok prawdę */
    ["Wysycenie krwi (SpO₂)", s => s.cohb > .02 ? s.spo2sensor : s.spo2, "%",
      s => s.cohb > .02 ? 2 : s.spo2 < 88 ? 2 : s.spo2 < 94 ? 1 : 0,
      /* liczba w osobnym węźle, żeby zdanie dało się przetłumaczyć w całości */
      s => s.cohb > .02 ? `czujnik myli się: naprawdę <i>${s.spo2}%</i>` : ""],
    ["Oddechy", s => Math.round(s.rr), "/min", s => s.rr < 8 || s.rr > 30 ? 2 : s.rr < 12 || s.rr > 20 ? 1 : 0],
    ["EtCO₂", s => s.etco2, "mm Hg", s => s.etco2 < 25 || s.etco2 > 55 ? 2 : s.etco2 < 35 || s.etco2 > 45 ? 1 : 0],
    ["Rzut serca", s => dec(s.co.toFixed(1)), "l/min", s => s.co < 3 ? 2 : s.co < 4 ? 1 : 0],
    ["Podaż tlenu (DO₂)", s => Math.round(s.do2), "ml/min", s => s.do2 < 500 ? 2 : s.do2 < 750 ? 1 : 0],
    ["Wysycenie krwi żylnej", s => Math.round(s.svo2 * 100), "%", s => s.svo2 < .5 ? 2 : s.svo2 < .65 ? 1 : 0],
    ["Mleczan", s => dec(s.lac.toFixed(1)), "mmol/l", s => s.lac > 4 ? 2 : s.lac > 2 ? 1 : 0],
    ["pH krwi", s => dec(s.ph.toFixed(2)), "", s => s.ph < 7.25 || s.ph > 7.55 ? 2 : s.ph < 7.35 || s.ph > 7.45 ? 1 : 0],
    ["Temperatura", s => dec(s.temp.toFixed(1)), "°C", s => s.temp < 35 || s.temp > 39 ? 2 : s.temp < 36 || s.temp > 37.8 ? 1 : 0],
    ["Diureza", s => Math.round(s.urine), "ml/h", s => s.urine < 20 ? 2 : s.urine < 40 ? 1 : 0],
  ];
  const BEDN = [["brain", "mózg"], ["heart", "serce"], ["gut", "wątroba i jelita"], ["kidney", "nerki"], ["muscle", "mięśnie"], ["skin", "skóra"]];
  const describe = () => {
    const c = M.c, S = M.S, h = healthy().S;
    q("[data-fz-name]").textContent = c.name; const en = q("[data-fz-en]");
    en.textContent = c.name_en || ""; en.hidden = !c.name_en || tx(c.name) === c.name_en;
    q("[data-fz-cap1]").textContent = c.name; q("[data-fz-cap2]").textContent = "Zdrowy spoczynek";
    /* ocena ogólna: czy podaż tlenu pokrywa zapotrzebowanie i czy środowisko wewnętrzne jest utrzymane */
    const auto = (S.do2 < 500 || S.map < 60 || S.spo2 < 85 || S.ph < 7.2 || S.ph > 7.58) ? 2
      : (S.do2 < 780 || S.map < 72 || S.spo2 < 93 || S.lac > 2.2 || S.ph < 7.31 || S.ph > 7.48) ? 1 : 0;
    const k2 = c.sev != null ? c.sev : auto;
    const b2 = q("[data-fz-badge]"); b2.className = "ps-badge " + ["ok", "warn", "bad"][k2];
    b2.textContent = ["Wyrównany", "Kompensacja na granicy", "Zagrożenie życia"][k2];
    q("[data-fz-num]").innerHTML = NUM.map(([n, f, u, st, note]) => { const k = st(S), cl = k === 2 ? " bad" : k === 1 ? " warn" : "";
      const nt = note && note(S);
      return `<div class="${cl.trim()}"><dt>${n}</dt><dd><b>${f(S)}</b>${u ? ` <span>${u}</span>` : ""}${nt ? `<em>${nt}</em>` : ""}</dd></div>`; }).join("");
    /* rozdział krwi: słupki względem spoczynku */
    q("[data-fz-bars]").innerHTML = BEDN.map(([k, n]) => { const v = S.flows[k], ref = h.flows[k], r = v / ref;
      const w = clamp(v / (ref * 2.6), .01, 1) * 100;
      return `<div${r < .6 ? ' class="low"' : r > 1.6 ? ' class="high"' : ""}><dt>${n}</dt><dd><i><i style="width:${w.toFixed(1)}%"></i></i><b>${Math.round(v)}</b><span>ml/min</span><em>${r < .97 || r > 1.03 ? (r > 1 ? "×" + dec(r.toFixed(1)) : "−" + Math.round((1 - r) * 100) + "%") : "bez zmian"}</em></dd></div>`; }).join("");
    q("[data-fz-text]").innerHTML = [["Mechanizm", c.me], ["Kompensacja", c.ko], ["Co widać", c.wi], ["Znaczenie", c.zn]]
      .map(([a, t]) => t ? `<div><h4>${a}</h4><p>${t}</p></div>` : "").join("");
    const vb = q("[data-fz-var]"), vs = P[slug].v; vb.hidden = !vs;
    vb.innerHTML = vs ? vs.map((x, i) => `<button type="button" data-vi="${i}" aria-pressed="${i === vi}">${x.n}</button>`).join("") : "";
    q("[data-fz-select]").value = slug;
    const i = keys.indexOf(slug), step = (el2, k) => { const o = keys[(i + k + keys.length) % keys.length];
      el2.dataset.s = o; el2.title = tx(P[o].name); el2.setAttribute("aria-label", `${tx(k < 0 ? "Poprzedni" : "Następny")}: ${tx(P[o].name)}`); };
    step(q("[data-fz-prev]"), -1); step(q("[data-fz-next]"), 1);
  };
  const callouts = () => { const c = M.c;
    B.marks(labMode === "co" ? PBODY.labelSVG((c.co || []).map(x => x)) : ""); };

  /* --- ruch --- */
  const sentences = () => { const l = [M.c.s]; for (let t = 0; t < Math.min(M.T, 9); t += .05) l.push(say(M, t)); reserve(now, l.filter(Boolean)); nowW = now.offsetWidth; txt = ""; };
  const paint = () => {
    B.set(time, M); if (cmp && B2) B2.set(time, healthy());
    strip();
    const s = playing && speed >= 1 ? M.c.s : (say(M, time) || M.c.s);
    if (s !== txt) { txt = s; now.textContent = s; }
    if (!playing) { box.setAttribute("aria-valuenow", Math.round(time * 1000)); box.setAttribute("aria-valuetext", `${time.toFixed(2)} s: ${tx(txt)}`); }
  };
  const move = d => { time = (time + d) % M.T; if (time < 0) time += M.T; };
  const btn = q("[data-fz-play]");
  const play = on => { playing = on; q("[data-fz-playtxt]").textContent = on ? "Zatrzymaj" : "Odtwórz";
    q("[data-fz-i1]").toggleAttribute("hidden", on); q("[data-fz-i2]").toggleAttribute("hidden", !on); if (M) paint(); wake(); };
  const second = () => { const el2 = q("[data-fz-body2]"); q(".fz-bodies").classList.toggle("two", cmp); q(".fz-main").classList.toggle("cmp", cmp);
    el2.closest("figure").hidden = !cmp; if (!cmp) return;
    if (!B2) { B2 = PBODY.mount(el2); B2.blood(q("[data-fz-blood]").checked); }
    B2.labels(labMode === "co" ? "" : labMode); B2.set(time, healthy()); };
  const relabel = () => { B.labels(labMode); if (B2) B2.labels(labMode === "co" ? "" : labMode); callouts(); press("[data-fz-lab]", b => b.dataset.fzLab === labMode); };
  const show = (s, v = 0) => {
    if (!P[s]) return; slug = s; vi = v; M = model(s, v); time = 0;
    const k = groups.findIndex(([, l]) => l.includes(s)); if (k >= 0) chips(k);
    relabel(); describe(); if (cmp) second(); sentences();
    box.setAttribute("aria-valuemin", 0); box.setAttribute("aria-valuemax", Math.round(M.T * 1000));
    if (box.clientWidth) layout(Math.round(box.clientWidth)); paint();
  };
  window.PHYSIO_SIM = { open(s) { if (P[s]) show(s); }, get model() { return M; } };

  sec.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.s) { show(d.s); const n = q(`[data-fz-chips] [data-s="${d.s}"]`); if (n) n.focus({ preventScroll: true }); }
    else if (d.g) { chips(+d.g); show(groups[+d.g][1][0]); q(`[data-g="${d.g}"]`).focus({ preventScroll: true }); }
    else if (d.vi) { show(slug, +d.vi); const n = q(`[data-vi="${d.vi}"]`); if (n) n.focus({ preventScroll: true }); }
    else if (d.fzLab != null) { labMode = d.fzLab; relabel(); }
    else if (d.fzSpeed) { speed = +d.fzSpeed; press("[data-fz-speed]", x => x === b); play(true); }
  });
  btn.addEventListener("click", () => play(!playing));
  q("[data-fz-select]").addEventListener("change", e => show(e.target.value));
  q("[data-fz-blood]").addEventListener("change", e => { B.blood(e.target.checked); if (B2) B2.blood(e.target.checked); paint(); });
  q("[data-fz-cmp]").addEventListener("change", e => { cmp = e.target.checked; second(); relabel(); paint(); });
  /* pasek: przeciąganie i klawiatura */
  let drag = null;
  box.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, on: false }; });
  box.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x;
    if (!drag.on && Math.abs(dx) > 4) { drag.on = true; box.setPointerCapture(e.pointerId); play(false); }
    if (drag.on) { drag.x = e.clientX; move(-dx / geo.W * geo.dur); paint(); } });
  const up = () => { drag = null; }; box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  box.tabIndex = 0; box.setAttribute("role", "slider");
  box.setAttribute("aria-label", tx("Zapis w czasie. Strzałki przesuwają o 20 ms, Page Up i Page Down o jedno uderzenie, Home i End na początek i koniec"));
  box.addEventListener("keydown", e => {
    const b = k => { const cur = M.beat(time); return k > 0 ? (cur.t + (cur.next || M.bt)) - time + .001 : -(time - cur.t + .001); };
    const d = { ArrowLeft: -.02, ArrowRight: .02, PageUp: 0, PageDown: 0 }[e.key];
    if (d != null) { e.preventDefault(); play(false); move(e.key === "PageDown" ? b(1) : e.key === "PageUp" ? b(-1) : d); paint(); }
    /* Home i End: początek i koniec zapisu — tego oczekuje się od elementu o roli suwaka */
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); play(false); time = e.key === "Home" ? 0 : M.T - .001; paint(); }
    else if (e.key === " ") { e.preventDefault(); play(!playing); } });
  const recolor = () => { css = null; if (M) strip(); };
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  show(opts.start && P[opts.start] ? opts.start : "rest");
  fluid(box, layout); document.fonts.ready.then(() => { sentences(); paint(); });
  wake = animate(q(".fz-main"), dt => { if (playing) { move(dt * speed / 1000); paint(); } });
  play(!reduce.matches);
};
window.PHYSIO_STATES = P;
})();
