/* Atlas: zapis wybranego rytmu w dowolnym odprowadzeniu, wydruk 12-odprowadzeniowy i postępowanie. */
(() => {
window.startAtlas = (root, slug, { algoUrl }) => {
  const $ = s => root.querySelector(s);
  const leadSel = $("[data-a-lead]");
  leadSel.innerHTML = Object.keys(EKG.LEADS).map(l => `<option${l === "II" ? " selected" : ""}>${l}</option>`).join("");
  const scope = new EKG.Scope($("[data-a-scope]"), { style: "paper", channels: [{ type: "ecg", lead: "II" }],
    onCal: ms => { $("[data-a-cal]").textContent = ms == null ? "Przeciągnij po zapisie, żeby zmierzyć odstęp." : `${ms} ms · ${(ms / 40).toFixed(1).replace(".", ",")} małych kratek${ms > 150 ? ` · jako RR: ${Math.round(60000 / ms)}/min` : ""}`; } });
  const playBtn = $("[data-a-play]");
  const label = () => { playBtn.textContent = scope.playing ? "Zatrzymaj" : "Wznów zapis"; };
  playBtn.onclick = () => { scope.playing = !scope.playing; label(); scope.draw(); }; label();
  leadSel.onchange = () => scope.setLead(leadSel.value);
  const show = () => {
    const s = EKG.build(slug), r = EKG.rateOf(s); scope.set(s);
    EKG.draw12($("[data-a-12]"), s); $("[data-a-rate]").textContent = r ? `ok. ${r}/min` : "nie do policzenia";
  };
  $("[data-a-new]").onclick = show;
  const states = [...new Set(CLIN.STATES[slug] || ["stable"])];
  $("[data-a-mgmt]").innerHTML = states.map(st => mgmtHTML(slug, st, algoUrl)).join("");
  show();
};
})();
