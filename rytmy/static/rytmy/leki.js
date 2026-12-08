/* Leki: tabela leków z zestawu i ćwiczenia z przygotowania strzykawki. */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = v => (Math.round(v * 100) / 100).toString().replace(".", ",");
const TASKS = [
  { drug: "adrenalina", dose: 1, total: 10, dil: "nacl", text: "Przygotuj adrenalinę 1 mg rozcieńczoną do 10 ml NaCl 0,9% (0,1 mg/ml)." },
  { drug: "adrenalina", dose: 1, text: "Nabierz adrenalinę 1 mg bez rozcieńczania." },
  { drug: "amiodaron", dose: 300, total: 20, dil: "g5", text: "Przygotuj amiodaron 300 mg w 20 ml 5% glukozy." },
  { drug: "amiodaron", dose: 150, text: "Nabierz amiodaron 150 mg (druga dawka w zatrzymaniu krążenia)." },
  { drug: "atropina", dose: .5, text: "Nabierz atropinę 0,5 mg." },
  { drug: "adenozyna", dose: 6, text: "Nabierz adenozynę 6 mg (pierwsza dawka, bez rozcieńczania)." },
  { drug: "adenozyna", dose: 12, text: "Nabierz adenozynę 12 mg (druga dawka)." },
  { drug: "magnez", dose: 2000, text: "Nabierz siarczan magnezu 2 g." },
  { drug: "lidokaina", dose: 100, text: "Nabierz lidokainę 100 mg (roztwór 2%)." },
  { drug: "morfina", dose: 10, total: 10, dil: "nacl", text: "Rozcieńcz morfinę 10 mg do 10 ml NaCl 0,9% (1 mg/ml)." },
  { drug: "fentanyl", dose: .05, text: "Nabierz fentanyl 50 µg." },
  { drug: "midazolam", dose: 5, total: 5, dil: "nacl", text: "Rozcieńcz midazolam 5 mg do 5 ml NaCl 0,9% (1 mg/ml)." },
  { drug: "nalokson", dose: .4, total: 10, dil: "nacl", text: "Rozcieńcz nalokson 0,4 mg do 10 ml NaCl 0,9% (40 µg/ml)." },
  { drug: "ketoprofen", dose: 100, text: "Nabierz ketoprofen 100 mg." },
];
window.startLeki = root => {
  const $ = s => root.querySelector(s);
  const ORDER = ["ALS", "Krążenie", "Oddech", "Metaboliczne", "Przeciwbólowe", "Uspokajające i przeciwdrgawkowe", "Przeciwalergiczne i sterydy", "Przeciwwymiotne", "Odtrutki", "Płyny"];
  const groups = [...new Set(DRUGS.list.map(d => d.group))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  $("[data-l-table]").innerHTML = groups.map(g => `<h3 class="l-g">${esc(g)}</h3><div class="l-rows">${DRUGS.list.filter(d => d.group === g).map(d => `
    <article class="l-row"><div class="l-amp ${DRUGS.injectable(d) ? "" : "f-" + d.form}" style="--liq:${d.color || "#eef3f6"}" aria-hidden="true"><i></i></div>
      <div><h4>${esc(d.name)} <small>${esc(d.inn)}</small> <span class="formb">${DRUGS.FORMS[d.form || "inj"]}</span></h4><p class="l-c mono">${DRUGS.injectable(d) ? `${DRUGS.fmt(d.mg, d.id)} / ${num(d.ml)} ml · ${DRUGS.fmt(d.mg / d.ml, d.id)}/ml` : esc(d.pack || "")}${d.form === "wlew" && d.mg ? ` · ${DRUGS.fmt(d.mg, d.id)}` : ""}</p><p>${esc(d.dose)}</p>${d.note ? `<p class="mut">${esc(d.note)}</p>` : ""}</div></article>`).join("")}</div>`).join("");
  let task = null, n = 0, good = 0;
  const fbEl = $("[data-l-fb]");
  const nextTask = () => { task = TASKS[Math.floor(Math.random() * TASKS.length)]; $("[data-l-task]").textContent = task.text; fbEl.innerHTML = ""; fbEl.className = "l-fb"; };
  new Syringe($("[data-l-syringe]"), { giveLabel: "Sprawdź strzykawkę", keep: true, onGive: g => {
    const d = DRUGS.by[task.drug], errs = [];
    if (g.drug !== task.drug) errs.push(`W strzykawce jest ${DRUGS.by[g.drug].name}, a zadanie dotyczy leku ${d.name}.`);
    else {
      const dose = g.drugMl * DRUGS.conc(d);
      if (Math.abs(dose - task.dose) > task.dose * .03 + 1e-6) errs.push(`Dawka: ${DRUGS.fmt(dose, d.id)}, a miało być ${DRUGS.fmt(task.dose, d.id)} (to ${num(task.dose / DRUGS.conc(d))} ml leku).`);
      if (task.dil && g.diluent !== task.dil) errs.push(`Rozpuszczalnik: ${g.diluent ? DRUGS.DILUENTS[g.diluent] : "brak"}, a miało być ${DRUGS.DILUENTS[task.dil]}.`);
      if (!task.dil && g.diluent) errs.push("Ten lek miał być nierozcieńczony.");
      if (task.total && Math.abs(g.totalMl - task.total) > .05) errs.push(`Objętość końcowa: ${num(g.totalMl)} ml, a miało być ${num(task.total)} ml.`);
    }
    n++; if (!errs.length) good++;
    fbEl.className = "l-fb " + (errs.length ? "bad" : "ok");
    fbEl.innerHTML = (errs.length ? `<b>Do poprawy</b><ul>${errs.map(e => `<li>${esc(e)}</li>`).join("")}</ul>` : `<b>Dobrze przygotowane.</b> ${esc(g.label)}`) + `<p class="mut">Wynik: ${good}/${n}</p>`;
  } });
  $("[data-l-next]").onclick = nextTask; nextTask();
};
})();
/* Kalkulator dawek według masy ciała (dzieci) – wartości z wytycznych ALS/PLS, do nauki */
(() => {
const n1 = v => (Math.round(v * 100) / 100).toString().replace(".", ",");
window.startCalc = root => {
  const $ = s => root.querySelector(s), age = $("[data-c-age]"), kg = $("[data-c-kg]"), out = $("[data-c-out]");
  const est = a => a < 1 ? 7 : a <= 10 ? (a + 4) * 2 : a <= 14 ? Math.round(3 * a + 7) : 70;
  age.oninput = () => { if (age.value !== "") kg.value = est(+age.value); calc(); };
  kg.oninput = calc;
  function calc() {
    const A = parseFloat(age.value), K = parseFloat(kg.value); if (!(K > 0)) { out.innerHTML = '<p class="mut">Wpisz wiek albo masę ciała.</p>'; return; }
    const adult = K >= 40 || A >= 14, row = (k, v, sub = "") => `<tr><th scope="row">${k}</th><td><b>${v}</b>${sub ? `<br><span class="mut">${sub}</span>` : ""}</td></tr>`;
    const adr = Math.min(1, .01 * K), amio = Math.min(300, 5 * K), ad1 = Math.min(6, .1 * K), ad2 = Math.min(12, .2 * K), atr = Math.max(.1, Math.min(.5, .02 * K));
    const im = A >= 12 || K >= 40 ? .5 : A >= 6 ? .3 : .15;
    out.innerHTML = `<table class="crit calc"><tbody>
      ${adult ? row("Adrenalina w NZK", "1 mg i.v./i.o.", "co 3–5 min") : row("Adrenalina w NZK", `${n1(adr)} mg i.v./i.o.`, `10 µg/kg · rozcieńczona 1 mg/10 ml (0,1 mg/ml): ${n1(adr / .1)} ml`)}
      ${adult ? row("Defibrylacja", "co najmniej 150 J (dwufazowo)") : row("Defibrylacja", `${Math.round(4 * K)} J`, "4 J/kg (nie więcej niż dla dorosłego)")}
      ${adult ? row("Amiodaron w NZK", "300 mg, potem 150 mg") : row("Amiodaron w NZK", `${Math.round(amio)} mg`, `5 mg/kg po 3. wyładowaniu · ${n1(amio / 50)} ml roztworu 50 mg/ml`)}
      ${adult ? row("Adenozyna (SVT)", "6 mg → 12 mg → 18 mg") : row("Adenozyna (SVT)", `${n1(ad1)} mg, potem ${n1(ad2)} mg`, `0,1 mg/kg, potem 0,2 mg/kg · ${n1(ad1 / 3)} ml / ${n1(ad2 / 3)} ml (3 mg/ml)`)}
      ${adult ? row("Atropina (bradykardia)", "0,5 mg, do 3 mg") : row("Atropina (bradykardia)", `${n1(atr)} mg`, "20 µg/kg (min. 0,1 mg, maks. 0,5 mg)")}
      ${row("Adrenalina i.m. (anafilaksja)", `${n1(im)} mg i.m.`, "dorośli i dzieci powyżej 12 l.: 0,5 mg · 6–12 l.: 0,3 mg · poniżej 6 l.: 0,15 mg; powtórz po 5 min")}
      ${adult ? row("Kardiowersja", "AF: maksymalna energia od razu; trzepotanie, SVT: 70–120 J; VT: 120–150 J") : row("Kardiowersja", `${Math.round(K)} J, potem ${Math.round(2 * K)} J`, "1 J/kg, potem 2 J/kg")}
      ${adult ? row("Hipoglikemia", "wg protokołu (glukoza 20% i.v.)") : row("Hipoglikemia", `${n1(.2 * K)} g glukozy`, `0,2 g/kg · glukoza 20%: ${n1(K)} ml (1 ml/kg)`)}
      ${adult ? row("Płyny we wstrząsie", "bolus 500 ml, ocena po każdym") : row("Płyny we wstrząsie", `${Math.round(10 * K)} ml`, "bolus 10 ml/kg płynu zbilansowanego, ocena po każdym")}
      ${!adult && A >= 1 ? row("Rurka dotchawicza", `${n1(A / 4 + 3.5)} mm (z mankietem)`, "wzór: wiek/4 + 3,5") : ""}
      ${!adult ? row("RKO", "15:2, 100–120/min, głębokość 1/3 klatki", "zacznij od 5 oddechów ratowniczych") : row("RKO", "30:2, 100–120/min, 5–6 cm")}
    </tbody></table>`;
  }
  calc();
};
})();
