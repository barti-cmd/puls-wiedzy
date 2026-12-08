/* Leki w karetce (zestaw ratownika medycznego) – ampułki, stężenia, dawki w ALS.
   Dawki podane tylko dla leków z algorytmów ALS / zaburzeń rytmu; pozostałe: wg ChPL i protokołów. */
(() => {
const D = [
  { id: "adrenalina", name: "Adrenalina", inn: "Epinephrinum", mg: 1, ml: 1, color: "#f4e7b0", sim: true, group: "ALS",
    dose: "Zatrzymanie krążenia: 1 mg i.v./i.o. (nierozcieńczona lub rozcieńczona do 10 ml), co 3–5 min. W rytmie do defibrylacji po 3. wyładowaniu, w PEA/asystolii jak najszybciej.",
    note: "Często rozcieńcza się 1 mg do 10 ml NaCl 0,9% (0,1 mg/ml)." },
  { id: "amiodaron", name: "Amiodaron", inn: "Amiodaroni hydrochloridum", mg: 150, ml: 3, color: "#f6ecc4", sim: true, group: "ALS", diluent: "g5",
    dose: "Zatrzymanie krążenia: 300 mg po 3. wyładowaniu, 150 mg po 5. Tachyarytmia z tętnem: 300 mg w 10–60 min (niestabilny: 10–20 min).",
    note: "Rozcieńczaj w 5% glukozie (np. 300 mg do 20 ml), nie w NaCl 0,9%." },
  { id: "atropina", name: "Atropina", inn: "Atropini sulfas", mg: 1, ml: 1, color: "#eef3f6", sim: true, group: "ALS",
    dose: "Bradykardia z objawami zagrożenia życia: 0,5 mg i.v., można powtarzać do łącznie 3 mg.", note: "Nie jest zalecana w zatrzymaniu krążenia." },
  { id: "adenozyna", name: "Adenozyna", inn: "Adenosinum", mg: 6, ml: 2, color: "#eef3f6", sim: true, group: "ALS",
    dose: "Częstoskurcz z wąskimi QRS, miarowy: 6 mg szybko i.v., jeśli bez efektu 12 mg, potem 18 mg.", note: "Podaj nierozcieńczoną, szybkim bolusem, do dużej żyły i od razu przepłucz 20 ml NaCl 0,9%. Uprzedź pacjenta o nieprzyjemnym uczuciu." },
  { id: "magnez", name: "Siarczan magnezu 20%", inn: "Magnesii sulfas", mg: 2000, ml: 10, color: "#eef3f6", sim: true, group: "ALS", unit: "g",
    dose: "Torsades de pointes: 2 g i.v. w 10 min.", note: "Ampułka 10 ml roztworu 20% zawiera 2 g." },
  { id: "lidokaina", name: "Lidokaina 2%", inn: "Lidocaini hydrochloridum", mg: 40, ml: 2, color: "#eef3f6", sim: true, group: "ALS",
    dose: "Zatrzymanie krążenia, gdy brak amiodaronu: 100 mg po 3. wyładowaniu, 50 mg po 5.", note: "2% = 20 mg/ml." },
  { id: "glukoza20", name: "Glukoza 20%", inn: "Glucosum", mg: 2000, ml: 10, color: "#f1f5f2", group: "Metaboliczne", unit: "g", dose: "Hipoglikemia: wg protokołu.", note: "20% = 200 mg/ml." },
  { id: "glukagon", name: "Glukagon", inn: "Glucagoni hydrochloridum", mg: 1, ml: 1, color: "#eef3f6", group: "Metaboliczne", dose: "Hipoglikemia bez dostępu dożylnego: i.m. wg protokołu.", note: "Proszek + rozpuszczalnik 1 ml." },
  { id: "bikarbonat", name: "Wodorowęglan sodu 8,4%", inn: "Natrii hydrogenocarbonas", mg: 20, ml: 20, color: "#eef3f6", group: "Metaboliczne", unit: "mmol", dose: "Nie rutynowo w zatrzymaniu krążenia; rozważ m.in. w hiperkaliemii i zatruciu trójpierścieniowymi lekami przeciwdepresyjnymi.", note: "8,4% = 1 mmol/ml." },
  { id: "furosemid", name: "Furosemid", inn: "Furosemidum", mg: 20, ml: 2, color: "#eef3f6", group: "Krążenie", dose: "Obrzęk płuc: wg protokołu." },
  { id: "heparyna", name: "Heparyna", inn: "Heparinum natricum", mg: 25000, ml: 5, color: "#eef3f6", group: "Krążenie", unit: "j.m.", dose: "Ostry zespół wieńcowy: wg protokołu.", note: "5000 j.m./ml." },
  { id: "salbutamol_inj", name: "Salbutamol (iniekcja)", inn: "Salbutamolum", mg: .5, ml: 1, color: "#eef3f6", group: "Oddech", unit: "µg", dose: "Wg protokołu (np. ciężki skurcz oskrzeli, hiperkaliemia)." },
  { id: "deksametazon", name: "Deksametazon", inn: "Dexamethasoni phosphas", mg: 8, ml: 2, color: "#eef3f6", group: "Przeciwalergiczne i sterydy", dose: "Wg ChPL." },
  { id: "hydrokortyzon", name: "Hydrokortyzon", inn: "Hydrocortisonum", mg: 100, ml: 2, color: "#f6f6ee", group: "Przeciwalergiczne i sterydy", dose: "Wg ChPL (np. anafilaksja, astma).", note: "Proszek do rozpuszczenia, po przygotowaniu 2 ml." },
  { id: "klemastyna", name: "Klemastyna", inn: "Clemastinum", mg: 2, ml: 2, color: "#eef3f6", group: "Przeciwalergiczne i sterydy", dose: "Wg ChPL." },
  { id: "hydroksyzyna", name: "Hydroksyzyna", inn: "Hydroxyzinum", mg: 100, ml: 2, color: "#eef3f6", group: "Uspokajające i przeciwdrgawkowe", dose: "Wg ChPL." },
  { id: "morfina", name: "Morfina", inn: "Morphini sulfas", mg: 10, ml: 1, color: "#eef3f6", group: "Przeciwbólowe", dose: "Wg protokołu, dawkowanie miareczkowane.", note: "Zwykle rozcieńcza się do 10 ml (1 mg/ml)." },
  { id: "fentanyl", name: "Fentanyl", inn: "Fentanylum", mg: .1, ml: 2, color: "#eef3f6", group: "Przeciwbólowe", unit: "µg", dose: "Wg protokołu.", note: "0,1 mg/2 ml = 50 µg/ml." },
  { id: "ketoprofen", name: "Ketoprofen", inn: "Ketoprofenum", mg: 100, ml: 2, color: "#f4efc8", group: "Przeciwbólowe", dose: "Wg ChPL." },
  { id: "metamizol", name: "Metamizol", inn: "Metamizolum natricum", mg: 1000, ml: 2, color: "#f6f0cf", group: "Przeciwbólowe", unit: "g", dose: "Wg ChPL." },
  { id: "paracetamol_iv", name: "Paracetamol (wlew)", inn: "Paracetamolum", mg: 1000, ml: 100, color: "#f2f6f8", group: "Przeciwbólowe", unit: "g", form: "wlew", dose: "Wg ChPL, wlew 15 min." },
  { id: "drotaweryna", name: "Drotaweryna", inn: "Drotaverini hydrochloridum", mg: 40, ml: 2, color: "#f1ecc6", group: "Przeciwbólowe", dose: "Wg ChPL." },
  { id: "midazolam", name: "Midazolam", inn: "Midazolamum", mg: 5, ml: 1, color: "#eef3f6", group: "Uspokajające i przeciwdrgawkowe", dose: "Wg protokołu (np. drgawki, sedacja do kardiowersji)." },
  { id: "diazepam", name: "Diazepam", inn: "Diazepamum", mg: 10, ml: 2, color: "#f3efd2", group: "Uspokajające i przeciwdrgawkowe", dose: "Wg protokołu." },
  { id: "klonazepam", name: "Klonazepam", inn: "Clonazepamum", mg: 1, ml: 1, color: "#eef3f6", group: "Uspokajające i przeciwdrgawkowe", dose: "Drgawki: wg protokołu.", note: "Przed podaniem zwykle rozcieńcza się rozpuszczalnikiem z opakowania." },
  { id: "nalokson", name: "Nalokson", inn: "Naloxoni hydrochloridum", mg: .4, ml: 1, color: "#eef3f6", group: "Odtrutki", unit: "µg", dose: "Wg protokołu, miareczkowany." },
  { id: "flumazenil", name: "Flumazenil", inn: "Flumazenilum", mg: .5, ml: 5, color: "#eef3f6", group: "Odtrutki", dose: "Wg protokołu." },
  { id: "metoklopramid", name: "Metoklopramid", inn: "Metoclopramidum", mg: 10, ml: 2, color: "#eef3f6", group: "Przeciwwymiotne", dose: "Wg ChPL." },
  { id: "ondansetron", name: "Ondansetron", inn: "Ondansetronum", mg: 4, ml: 2, color: "#eef3f6", group: "Przeciwwymiotne", dose: "Wg ChPL." },
  { id: "traneksamowy", name: "Kwas traneksamowy", inn: "Acidum tranexamicum", mg: 500, ml: 5, color: "#eef3f6", group: "Krążenie", dose: "Urazy z krwawieniem: wg protokołu." },
  /* poza strzykawką: tabletki, nebulizacje, aerozole, wziewne, płyny */
  { id: "asa", name: "Kwas acetylosalicylowy", inn: "Acidum acetylsalicylicum", form: "tabl", pack: "tabletka 300 mg", group: "Krążenie", dose: "Ostry zespół wieńcowy: tabletka do rozgryzienia, wg protokołu." },
  { id: "klopidogrel", name: "Klopidogrel", inn: "Clopidogrelum", form: "tabl", pack: "tabletka 75 mg", group: "Krążenie", dose: "Ostry zespół wieńcowy: wg protokołu." },
  { id: "tikagrelor", name: "Tikagrelor", inn: "Ticagrelorum", form: "tabl", pack: "tabletka 90 mg", group: "Krążenie", dose: "Ostry zespół wieńcowy: wg protokołu." },
  { id: "nitro", name: "Nitrogliceryna", inn: "Glyceroli trinitras", form: "aer", pack: "aerozol 0,4 mg/dawkę", group: "Krążenie", dose: "Ból wieńcowy, obrzęk płuc: podjęzykowo, jeśli nie ma hipotensji (ciśnienie skurczowe powyżej 90 mmHg)." },
  { id: "kaptopryl", name: "Kaptopryl", inn: "Captoprilum", form: "tabl", pack: "tabletka 12,5 / 25 mg", group: "Krążenie", dose: "Stany nagłe w nadciśnieniu: wg protokołu." },
  { id: "salbutamol_neb", name: "Salbutamol (nebulizacja)", inn: "Salbutamolum", form: "neb", pack: "2,5 mg / 2,5 ml do nebulizacji", group: "Oddech", dose: "Skurcz oskrzeli: nebulizacja wg protokołu." },
  { id: "budezonid", name: "Budezonid (nebulizacja)", inn: "Budesonidum", form: "neb", pack: "zawiesina 0,5 mg/ml do nebulizacji", group: "Oddech", dose: "Wg protokołu (np. astma, krup)." },
  { id: "metoksyfluran", name: "Metoksyfluran", inn: "Methoxyfluranum", form: "inh", pack: "inhalator 3 ml", group: "Przeciwbólowe", dose: "Ból urazowy u przytomnego pacjenta: samodzielna inhalacja, wg ChPL." },
  { id: "ibuprofen", name: "Ibuprofen", inn: "Ibuprofenum", form: "tabl", pack: "tabletka / zawiesina", group: "Przeciwbólowe", dose: "Wg ChPL." },
  { id: "paracetamol_po", name: "Paracetamol (doustnie / doodbytniczo)", inn: "Paracetamolum", form: "tabl", pack: "tabletka / czopek", group: "Przeciwbólowe", dose: "Wg ChPL." },
  { id: "diazepam_rect", name: "Diazepam (wlewka doodbytnicza)", inn: "Diazepamum", form: "rect", pack: "wlewka 5 / 10 mg", group: "Uspokajające i przeciwdrgawkowe", dose: "Drgawki bez dostępu dożylnego: wg protokołu." },
  { id: "lidokaina_zel", name: "Lidokaina (żel)", inn: "Lidocaini hydrochloridum", form: "zel", pack: "żel 2%", group: "Przeciwbólowe", dose: "Znieczulenie miejscowe, np. przed cewnikowaniem." },
  { id: "nacl_500", name: "NaCl 0,9% (wlew)", inn: "Natrii chloridum", form: "wlew", pack: "500 ml", group: "Płyny", dose: "Wypełnienie łożyska naczyniowego, rozpuszczalnik." },
  { id: "pwe", name: "Płyn wieloelektrolitowy izotoniczny", inn: "Płyn zbilansowany", form: "wlew", pack: "500 ml", group: "Płyny", dose: "Hipowolemia, wstrząs: bolus wg protokołu, ocena po każdym." },
  { id: "g5_500", name: "Glukoza 5% (wlew)", inn: "Glucosum", form: "wlew", pack: "250 / 500 ml", group: "Płyny", dose: "Rozpuszczalnik (np. amiodaron), wg protokołu." },
  { id: "mannitol", name: "Mannitol 15%", inn: "Mannitolum", form: "wlew", pack: "100 ml", group: "Płyny", dose: "Wg protokołu (wskazania neurologiczne)." },
  { id: "tlen", name: "Tlen medyczny", inn: "Oxygenium", form: "gaz", pack: "butla", group: "Oddech", dose: "Cel SpO₂ 94–98% (w POChP 88–92%); w zawale tylko przy SpO₂ poniżej 90%. W symulatorze: pole „Tlenoterapia”." },
];
const DILUENTS = { nacl: "NaCl 0,9%", g5: "Glukoza 5%" };
const BY = Object.fromEntries(D.map(d => [d.id, d]));
/* zapis dawki: mg albo g/µg zależnie od leku */
const fmt = (mg, id) => {
  const u = (BY[id] && BY[id].unit) || "mg", n = v => (Math.round(v * 100) / 100).toString().replace(".", ",");
  if (u === "j.m.") return `${n(mg)} j.m.`; if (u === "mmol") return `${n(mg)} mmol`;
  if (u === "g") return mg >= 1000 ? `${n(mg / 1000)} g` : `${n(mg)} mg`;
  if (u === "µg") return mg < 1 ? `${n(mg * 1000)} µg` : `${n(mg)} mg`;
  return `${n(mg)} mg`;
};
const conc = d => d.mg / d.ml;
const FORMS = { inj: "ampułka", wlew: "wlew", tabl: "doustnie", aer: "aerozol", neb: "nebulizacja", inh: "wziewnie", rect: "doodbytniczo", zel: "żel", gaz: "gaz" };
const injectable = d => !d.form || d.form === "inj";
window.DRUGS = { list: D, by: BY, DILUENTS, fmt, conc, FORMS, injectable };
})();
