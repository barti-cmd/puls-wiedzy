/* Strzykawka do samodzielnego nabierania leku:
   1) wybierz ampułkę, 2) wybierz strzykawkę, 3) nabierz lek (przeciągnij tłok), 4) opcjonalnie dopełnij rozpuszczalnikiem, 5) podaj.
   new Syringe(el, { drugs: [ids] | null, onGive({drug, doseMg, ml, totalMl, diluent, conc}), giveLabel, task }) */
(() => {
const SIZES = [2, 5, 10, 20];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = v => (Math.round(v * 100) / 100).toString().replace(".", ",");

class Syringe {
  constructor(el, o = {}) {
    this.el = el; this.o = o; this.ids = o.drugs || DRUGS.list.filter(DRUGS.injectable).map(d => d.id);
    this.reset(); this.render();
  }
  reset() { this.drug = null; this.amps = 0; this.size = 10; this.drugMl = 0; this.totalMl = 0; this.diluent = null; this.phase = "drug"; }
  get avail() { return this.drug ? this.amps * this.drug.ml : 0; }
  get dose() { return this.drug ? this.drugMl * DRUGS.conc(this.drug) : 0; }
  render() {
    const groups = [...new Set(this.ids.map(id => DRUGS.by[id].group))];
    this.el.innerHTML = `
      <div class="sy">
        <div class="sy-tray" role="listbox" aria-label="Ampułki">${groups.map(g => `<div class="sy-g"><span class="label">${g}</span><div class="sy-amps">${this.ids.filter(id => DRUGS.by[id].group === g).map(id => { const d = DRUGS.by[id]; return `<button type="button" class="amp" data-amp="${id}" style="--liq:${d.color}"><i aria-hidden="true"></i><b>${esc(d.name)}</b><span>${DRUGS.fmt(d.mg, id)}/${num(d.ml)} ml</span></button>`; }).join("")}</div></div>`).join("")}</div>
        <div class="sy-work">
          <div class="sy-head">
            <div class="sy-step" data-sy-info>Wybierz ampułkę z tacy.</div>
            <div class="seg sy-sizes" role="group" aria-label="Strzykawka">${SIZES.map(s => `<button type="button" data-size="${s}" aria-pressed="${s === this.size}">${s} ml</button>`).join("")}</div>
          </div>
          <svg class="sy-svg" data-sy-svg viewBox="0 0 640 120" role="img" aria-label="Strzykawka"></svg>
          <div class="sy-ctrl">
            <label for="syVol" class="label" data-sy-lbl>Objętość leku</label>
            <input type="range" id="syVol" data-sy-range min="0" max="10" step="0.1" value="0" disabled>
            <span class="mono" data-sy-out>0 ml</span>
          </div>
          <div class="sy-btns">
            <button type="button" class="btn alt" data-sy="amp" disabled>Otwórz kolejną ampułkę</button>
            <button type="button" class="btn alt" data-sy="nacl" disabled>Dopełnij NaCl 0,9%</button>
            <button type="button" class="btn alt" data-sy="g5" disabled>Dopełnij glukozą 5%</button>
            <button type="button" class="btn alt" data-sy="clear">Wylej i zacznij od nowa</button>
          </div>
          <div class="sy-label" data-sy-label hidden></div>
          <div class="sy-give">
            <label for="syRoute" class="label">Droga</label><select id="syRoute" data-sy-route><option value="iv">i.v.</option><option value="io">i.o.</option><option value="im">i.m.</option></select>
            <label for="syGive" class="label">Podaj</label>
            <input id="syGive" data-sy-givemL type="number" min="0" step="0.1" inputmode="decimal" placeholder="całość">
            <span class="label">ml</span>
            <button type="button" class="btn" data-sy="give" disabled>${esc(this.o.giveLabel || "Podaj i.v.")}</button>
          </div>
        </div>
      </div>`;
    const q = s => this.el.querySelector(s); this.q = q;
    this.el.addEventListener("click", e => {
      const a = e.target.closest("[data-amp]"); if (a) return this.pick(a.dataset.amp);
      const sz = e.target.closest("[data-size]"); if (sz) return this.setSize(+sz.dataset.size);
      const b = e.target.closest("[data-sy]"); if (b) this.act(b.dataset.sy);
    });
    q("[data-sy-range]").addEventListener("input", e => this.setVol(+e.target.value));
    // przeciąganie tłoka
    const svg = q("[data-sy-svg]"); let drag = false;
    const fromX = e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 640; return (x - this.x0) / this.len * this.size; };
    svg.addEventListener("pointerdown", e => { if (!this.drug) return; drag = true; svg.setPointerCapture(e.pointerId); this.setVol(fromX(e)); });
    svg.addEventListener("pointermove", e => { if (drag) this.setVol(fromX(e)); });
    svg.addEventListener("pointerup", () => drag = false); svg.addEventListener("pointercancel", () => drag = false);
    this.draw(); this.sync();
  }
  pick(id) {
    if (this.drug && this.drug.id === id) { this.act("amp"); return; }
    this.reset(); this.drug = DRUGS.by[id]; this.amps = 1;
    this.el.querySelectorAll("[data-amp]").forEach(b => b.setAttribute("aria-selected", b.dataset.amp === id));
    this.sync(); this.draw();
  }
  setSize(s) {
    this.size = s; if (this.totalMl > s) { this.totalMl = s; this.drugMl = Math.min(this.drugMl, s); }
    this.el.querySelectorAll("[data-size]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.size === s));
    this.sync(); this.draw();
  }
  setVol(v) {
    v = Math.round(Math.max(0, Math.min(this.size, v)) * 10) / 10;
    if (this.phase === "drug") { this.drugMl = Math.min(v, this.avail); this.totalMl = this.drugMl; }
    else this.totalMl = Math.max(this.drugMl, v);
    this.sync(); this.draw();
  }
  act(k) {
    if (k === "amp" && this.drug) { this.amps++; this.sync(); }
    if ((k === "nacl" || k === "g5") && this.drugMl > 0) { this.phase = "dil"; this.diluent = k; this.sync(); }
    if (k === "clear") { const d = this.drug && this.drug.id; this.reset(); if (d) this.pick(d); else { this.sync(); this.draw(); } }
    if (k === "give" && this.drugMl > 0) {
      const want = parseFloat(String(this.q("[data-sy-givemL]").value).replace(",", "."));
      const ml = want > 0 ? Math.min(want, this.totalMl) : this.totalMl, c = this.dose / this.totalMl;
      const r = { route: this.q("[data-sy-route]").value, drug: this.drug.id, doseMg: Math.round(c * ml * 1000) / 1000, ml, totalMl: this.totalMl, drugMl: this.drugMl, diluent: this.diluent, conc: c, label: this.labelText() };
      this.o.onGive && this.o.onGive(r);
      if (!this.o.keep) { const id = this.drug.id; this.reset(); this.q("[data-sy-givemL]").value = ""; this.pick(id); }
    }
  }
  labelText() { if (!this.drug) return ""; const c = this.dose / (this.totalMl || 1); return `${this.drug.name} ${DRUGS.fmt(this.dose, this.drug.id)} / ${num(this.totalMl)} ml${this.diluent ? ` (${DRUGS.DILUENTS[this.diluent]})` : ""} · ${DRUGS.fmt(c, this.drug.id)}/ml`; }
  sync() {
    const q = this.q, d = this.drug, r = q("[data-sy-range]");
    r.disabled = !d; r.max = this.size; r.value = this.phase === "drug" ? this.drugMl : this.totalMl;
    q("[data-sy-lbl]").textContent = this.phase === "drug" ? "Nabierz lek" : `Dopełnij: ${DRUGS.DILUENTS[this.diluent]}`;
    q("[data-sy-out]").textContent = `${num(this.phase === "drug" ? this.drugMl : this.totalMl)} ml`;
    q('[data-sy="amp"]').disabled = !d; q('[data-sy="nacl"]').disabled = q('[data-sy="g5"]').disabled = !(d && this.drugMl > 0 && this.drugMl < this.size);
    q('[data-sy="give"]').disabled = !(d && this.drugMl > 0);
    q("[data-sy-info]").innerHTML = !d ? "Wybierz ampułkę z tacy." :
      `<b>${esc(d.name)}</b> ${DRUGS.fmt(d.mg, d.id)}/${num(d.ml)} ml · otwarte ampułki: <b>${this.amps}</b> (${num(this.avail)} ml, ${DRUGS.fmt(this.avail * DRUGS.conc(d), d.id)})` +
      (this.drugMl > this.avail - .001 && this.phase === "drug" && this.drugMl > 0 ? ` · <span class="warnc">ampułka pusta – otwórz kolejną</span>` : "");
    const L = q("[data-sy-label]"); L.hidden = !(d && this.drugMl > 0); L.textContent = this.labelText();
  }
  draw() {
    const svg = this.q("[data-sy-svg]"), S = this.size, x0 = 70, len = 430, y = 38, h = 44; this.x0 = x0; this.len = len;
    const fx = v => x0 + v / S * len, d = this.drug, tot = this.totalMl, liq = d ? d.color : "#ddd";
    const major = S <= 2 ? .5 : S <= 5 ? 1 : S <= 10 ? 1 : 5, minor = S <= 2 ? .1 : S <= 5 ? .2 : S <= 10 ? .2 : 1;
    let ticks = ""; for (let v = 0; v <= S + 1e-9; v += minor) { const big = Math.abs(v / major - Math.round(v / major)) < 1e-6, X = fx(v).toFixed(1); ticks += `<line x1="${X}" y1="${y}" x2="${X}" y2="${y + (big ? 14 : 8)}" class="tk"/>`; if (big) ticks += `<text x="${X}" y="${y - 6}" class="tl">${num(v)}</text>`; }
    const fillW = fx(tot) - x0, mixed = this.diluent && tot > this.drugMl;
    svg.innerHTML = `
      <defs><linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#cfd8de" stop-opacity=".6"/></linearGradient></defs>
      <line x1="8" y1="${y + h / 2}" x2="44" y2="${y + h / 2}" class="needle"/>
      <rect x="44" y="${y + h / 2 - 6}" width="26" height="12" rx="2" class="hub"/>
      <rect x="${x0}" y="${y}" width="${fillW}" height="${h}" fill="${liq}" opacity="${mixed ? .55 : .9}"/>
      ${mixed ? `<rect x="${x0}" y="${y}" width="${fillW}" height="${h}" fill="url(#glass)" opacity=".35"/>` : ""}
      <rect x="${x0}" y="${y}" width="${len}" height="${h}" rx="4" class="barrel"/>
      <rect x="${x0}" y="${y}" width="${len}" height="${h}" rx="4" fill="url(#glass)" opacity=".35"/>
      <g class="plunger" transform="translate(${fx(tot)},0)">
        <rect x="0" y="${y + 2}" width="10" height="${h - 4}" rx="2" class="rubber"/>
        <rect x="10" y="${y + h / 2 - 4}" width="${len + 40 - (fx(tot) - x0)}" height="8" class="rod"/>
        <rect x="${len + 40 - (fx(tot) - x0) + 6}" y="${y - 6}" width="8" height="${h + 12}" rx="3" class="thumb"/>
      </g>
      <rect x="${x0 + len}" y="${y - 10}" width="8" height="${h + 20}" rx="2" class="flange"/>
      ${ticks}
      <text x="${x0 + len / 2}" y="${y + h + 32}" class="cap">${S} ml</text>`;
  }
}
window.Syringe = Syringe;
})();
