/* Monitor-defibrylator: ekran (EKG + pletyzmografia), energia, ładowanie, wyładowanie, SYNC, stymulator i dźwięki.
   new Device(wrapper, {pacer: bool, onAction(type, data)}) – wrapper zawiera fragment device.html */
(() => {
const ENERGIES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 50, 70, 100, 120, 150, 200, 250, 300, 360];
const MON_LEADS = ["II", "III", "aVF", "I", "aVL", "aVR", "V1", "V2", "V3", "V4", "V5", "V6"];
const GAINS = [.5, 1, 1.5, 2, 4];
const CHARGE_S = 2.8;

/* ---------- dźwięki (Web Audio, bez plików) ---------- */
let ac = null, master = null;
const audioOn = () => { // tylko po kliknięciu użytkownika
  if (window.unlockAudio) unlockAudio();
  try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); } if (ac.state === "suspended") ac.resume(); } catch (e) { ac = null; }
};
const ramp = (p, t, v) => p.exponentialRampToValueAtTime(Math.max(v, .0001), t);
const SND = {
  // krótki sygnał (QRS, klawisze)
  beep(f = 880, dur = .08, vol = .12, type = "sine") {
    if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); ramp(g.gain, t + .006, vol); ramp(g.gain, t + dur, .0001);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
  },
  // ładowanie kondensatora: narastający, lekko drżący pisk
  charge(dur = CHARGE_S) {
    if (!ac) return () => {}; const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(), o1 = ac.createOscillator(), o2 = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain();
    o1.type = "sawtooth"; o2.type = "triangle"; f.type = "lowpass"; f.frequency.setValueAtTime(900, t); ramp(f.frequency, t + dur, 5200); f.Q.value = 6;
    o1.frequency.setValueAtTime(220, t); ramp(o1.frequency, t + dur, 2300); o2.frequency.setValueAtTime(440, t); ramp(o2.frequency, t + dur, 4600);
    lfo.frequency.value = 22; lg.gain.value = 14; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    g.gain.setValueAtTime(.0001, t); ramp(g.gain, t + .2, .05); g.gain.setValueAtTime(.05, t + dur - .15); ramp(g.gain, t + dur, .07);
    o1.connect(f); o2.connect(f); f.connect(g).connect(master);
    [o1, o2, lfo].forEach(o => { o.start(t); o.stop(t + dur + .05); });
    return () => { try { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); ramp(g.gain, n + .08, .0001); [o1, o2, lfo].forEach(o => o.stop(n + .1)); } catch (e) {} };
  },
  // gotowość: ciągły, przerywany ton aż do wyładowania lub rozbrojenia
  ready() {
    if (!ac) return () => {}; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), mod = ac.createOscillator(), mg = ac.createGain();
    o.type = "square"; o.frequency.value = 1180; const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2600;
    mod.type = "square"; mod.frequency.value = 4; mg.gain.value = .025; g.gain.value = .025; mod.connect(mg); mg.connect(g.gain);
    o.connect(f).connect(g).connect(master); o.start(t); mod.start(t);
    return () => { try { const n = ac.currentTime; g.gain.cancelScheduledValues(n); mg.gain.value = 0; g.gain.setValueAtTime(.02, n); ramp(g.gain, n + .05, .0001); o.stop(n + .08); mod.stop(n + .08); } catch (e) {} };
  },
  // wyładowanie: głuchy „łup” + trzask + opadający pisk rozładowania
  shock() {
    if (!ac) return; const t = ac.currentTime, len = Math.floor(ac.sampleRate * .45), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = buf; bp.type = "lowpass"; bp.frequency.setValueAtTime(2400, t); ramp(bp.frequency, t + .3, 160);
    ng.gain.setValueAtTime(.9, t); ramp(ng.gain, t + .4, .0001); n.connect(bp).connect(ng).connect(master); n.start(t);
    const th = ac.createOscillator(), tg = ac.createGain(); th.type = "sine"; th.frequency.setValueAtTime(110, t); ramp(th.frequency, t + .35, 38);
    tg.gain.setValueAtTime(.0001, t); ramp(tg.gain, t + .01, .9); ramp(tg.gain, t + .42, .0001); th.connect(tg).connect(master); th.start(t); th.stop(t + .45);
    const cl = ac.createOscillator(), cg = ac.createGain(); cl.type = "square"; cl.frequency.value = 3200; cg.gain.setValueAtTime(.25, t); ramp(cg.gain, t + .025, .0001); cl.connect(cg).connect(master); cl.start(t); cl.stop(t + .03);
    const wh = ac.createOscillator(), wg = ac.createGain(); wh.type = "sine"; wh.frequency.setValueAtTime(2300, t + .05); ramp(wh.frequency, t + .7, 500);
    wg.gain.setValueAtTime(.0001, t + .05); ramp(wg.gain, t + .08, .035); ramp(wg.gain, t + .7, .0001); wh.connect(wg).connect(master); wh.start(t + .05); wh.stop(t + .72);
  },
  // rozbrojenie: krótki opadający ton
  disarm() {
    if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle";
    o.frequency.setValueAtTime(1400, t); ramp(o.frequency, t + .45, 260); g.gain.setValueAtTime(.08, t); ramp(g.gain, t + .5, .0001); o.connect(g).connect(master); o.start(t); o.stop(t + .52);
  },
  error() { this.beep(330, .22, .08, "square"); setTimeout(() => this.beep(262, .3, .08, "square"), 230); },
  tick() { this.beep(1000, .03, .06, "square"); },
  // mankiet NIBP: pompka, potem syk spuszczania powietrza
  nibp(dur = 5) {
    if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + dur * .45); f.type = "lowpass"; f.frequency.value = 600;
    g.gain.setValueAtTime(.0001, t); ramp(g.gain, t + .1, .05); g.gain.setValueAtTime(.05, t + dur * .45); ramp(g.gain, t + dur * .47, .0001);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur * .5);
    const len = Math.floor(ac.sampleRate * dur * .5), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(), hp = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = buf; hp.type = "highpass"; hp.frequency.value = 2500;
    ng.gain.setValueAtTime(.0001, t + dur * .5); ramp(ng.gain, t + dur * .55, .02); ramp(ng.gain, t + dur, .0001); n.connect(hp).connect(ng).connect(master); n.start(t + dur * .5);
  },
};
/* komunikaty głosowe AED (syntezator mowy przeglądarki, jeśli jest) */
const say = (text, on) => { if (!on || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const en = window.I18N && I18N.lang === "en"; const u = new SpeechSynthesisUtterance(en ? I18N.tx(text) : text); u.lang = en ? "en-GB" : "pl-PL"; u.rate = 1.02; speechSynthesis.speak(u); } catch (e) {} };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

class Device {
  constructor(wrap, o = {}) {
    this.wrap = wrap; this.on = o.onAction || (() => {});
    const q = s => wrap.querySelector(s); this.q = q;
    this.el = { hr: q("[data-hr]"), spo2: q("[data-spo2]"), heart: q("[data-heart]"), pbar: q("[data-pbar]"), msg: q("[data-msg]"), energy: q("[data-energy]"), emode: q("[data-emode]"), ebox: q("[data-energybox]"), cbar: q("[data-chargebar]"), clock: q("[data-clock]"), ctx: q("[data-ctx]"), cal: q("[data-calout]"), screen: q("[data-screen]"), twelve: q("[data-twelve]"), tw: q("[data-twcanvas]"), pbox: q("[data-pacebox]"), prate: q("[data-prate]"), pma: q("[data-pma]"), shockKey: q(".k-shock"),
      nibp: q("[data-nibp]"), nibpt: q("[data-nibpt]"), nibpm: q("[data-nibpm]"),
      co2: q("[data-co2]"), co2rr: q("[data-co2rr]"), cprbox: q("[data-cprbox]"), cprtime: q("[data-cprtime]"), cprcycle: q("[data-cprcycle]"), remind: q("[data-remind]"), mode: q("[data-mode]"), chargelbl: q("[data-chargelbl]") };
    this.padsOn = o.pads !== false;
    this.probe = true; this.perf = "good"; this.spo2Val = 97; this.nibpBusy = false;
    this.aed = false; this.cpr = false; this.cprT = 0; this.cycle = 1; this.slug = null; this.rosc = false; this.metro = false;
    this.e = ENERGIES.indexOf(200); this.charged = false; this.charging = false; this.sync = false; this.sound = true; this.lead = 0;
    this.pacer = { on: false, rate: 70, ma: 0 }; this.sig = null; this.perfused = true; this.spo2 = 97; this.stopCharge = this.stopReady = () => {};
    this.scope = new EKG.Scope(q("[data-scope]"), { style: "monitor", channels: [{ type: "ecg", lead: "II" }, { type: "pleth" }, { type: "co2" }], minH: 240,
      onCal: ms => { this.el.cal.textContent = ms == null ? "" : `↔ ${ms} ms${ms > 150 ? ` · ${Math.round(60000 / ms)}/min` : ""}`; } });
    this.scope.gain = 1.5;
    this.scope.onBeat = () => {
      this.el.heart.classList.add("beat"); setTimeout(() => this.el.heart.classList.remove("beat"), 150);
      if (this.perfused) { this.el.pbar.style.transition = "none"; this.el.pbar.style.height = "100%"; requestAnimationFrame(() => { this.el.pbar.style.transition = "height .6s ease-out"; this.el.pbar.style.height = "15%"; }); }
      if (this.sound && !this.charging && !this.charged) SND.beep(this.perfused ? 700 + (this.spo2 - 90) * 30 : 560, .07, .07);
    };
    if (o.pacer) q("[data-pacer]").hidden = false; else { const pl = q("[data-pled]"); if (pl) pl.hidden = true; }
    wrap.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (!b) return; audioOn(); this.key(b.dataset.k, b); });
    this.clock(); setInterval(() => this.clock(), 1000); setInterval(() => { this.numbers(); this.cprTick(); }, 1000);
    this.showEnergy();
  }
  clock() { this.el.clock.textContent = new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }); }
  numbers() {
    if (!this.sig) return;
    const hr = EKG.liveRate(this.sig, this.scope.time), show = hr && hr < 300;
    this.el.hr.textContent = show ? hr : "---";
    this.el.hr.parentElement.parentElement.classList.toggle("alarm", !show || hr > 120 || hr < 50);
    const sp = this.el.spo2.parentElement.parentElement, okSig = this.probe && this.perfused && hr && this.perf !== "none";
    this.el.spo2.textContent = okSig ? Math.round(this.spo2Val + (Math.random() - .5)) : "---";
    sp.classList.toggle("alarm", !!okSig && this.spo2Val < 90); sp.classList.toggle("weak", !!okSig && this.perf === "poor");
    if (okSig && this.spo2Val < 90 && this.sound && !this.charging && !this.charged && Date.now() % 3000 < 1000) SND.beep(980, .12, .06, "square");
    const c = this.scope.co2; this.el.co2.textContent = c.level ? Math.round(c.level + (Math.random() - .5) * 2) : "---"; this.el.co2rr.textContent = c.level ? c.rate : "--";
  }
  /* kapnografia: zależy od perfuzji i RKO */
  /* kapnografia: krążenie + wentylacja; rurka w przełyku = brak CO2 */
  updCo2() { const c = this.scope.co2, vent = this.vent !== false;
    if (this.eso) c.level = 0;
    else if (this.perfused) { c.level = this.rosc ? 44 : this.lowRR ? 58 : this.bronch ? 46 : 37; c.rate = this.lowRR ? 6 : this.bronch ? 20 : 14; }
    else if (this.cpr && vent) { c.level = 17; c.rate = 10; } else if (this.ventOn && !this.cpr) { c.level = 6; c.rate = 10; } else c.level = 0;
    c.shape = this.bronch && !this.eso ? "shark" : "normal";
    c.cpr = this.cpr && !this.perfused; }
  setVent({ vent, eso, lowRR, bronch }) { if (vent !== undefined) { this.vent = vent; this.ventOn = vent; } if (eso !== undefined) this.eso = eso; if (lowRR !== undefined) this.lowRR = lowRR; if (bronch !== undefined) this.bronch = bronch; this.updCo2(); this.numbers(); }
  setCpr(on) {
    this.cpr = on; this.scope.art.cpr = on; this.el.cprbox.hidden = !on && !this.cprT; this.updCo2();
    if (on && this.cprT >= 120) { this.cprT = 0; this.cycle++; }
    this.el.cprcycle.textContent = this.cycle; this.on("cpr", { on });
  }
  cprTick() {
    if (!this.cpr) return; this.cprT++; this.el.cprtime.textContent = mmss(this.cprT);
    if (this.cprT === 120) { this.msg("2 MINUTY RKO · PRZERWIJ UCISKANIE I OCEŃ RYTM", "warn"); if (this.sound) { SND.beep(1200, .15, .1); setTimeout(() => SND.beep(1200, .15, .1), 250); } say("Przerwij uciskanie. Ocena rytmu.", this.sound); this.on("cprCycle", { cycle: this.cycle }); }
  }
  resetCpr() { this.cpr = false; this.cprT = 0; this.cycle = 1; this.scope.art.cpr = false; this.el.cprbox.hidden = true; this.el.cprtime.textContent = "0:00"; this.el.cprcycle.textContent = "1"; this.updCo2(); }
  remind(text, cls = "") { this.el.remind.hidden = !text; this.el.remind.textContent = text || ""; this.el.remind.className = "s-remind " + cls; }
  /* pulsoksymetr: czujnik na palcu, wartość, perfuzja (good | poor | none) */
  setOx({ probe, spo2, perf } = {}) {
    if (probe !== undefined) this.probe = probe; if (spo2 !== undefined) this.spo2Val = spo2; if (perf !== undefined) this.perf = perf;
    this.scope.probe = this.probe; this.scope.plethAmp = this.perf === "poor" ? .3 : this.perf === "none" ? 0 : 1; this.spo2 = Math.round(this.spo2Val);
    const key = `${this.probe}-${this.perf}`; if (key !== this.oxKey && this.probe && this.perf === "poor") this.msg("SpO2: SŁABY SYGNAŁ – SŁABA PERFUZJA", "warn"); this.oxKey = key;
    this.scope.draw(); this.numbers();
  }
  /* pomiar NIBP: res = {sys, dia} albo null (brak pomiaru) */
  runNibp(res) {
    if (this.nibpBusy) return; this.nibpBusy = true; if (this.sound) SND.nibp(5);
    const box = this.el.nibp.parentElement.parentElement; box.classList.remove("alarm"); let p = 0; const t0 = Date.now();
    const iv = setInterval(() => { const s = (Date.now() - t0) / 1000; p = s < 2.3 ? Math.round(s / 2.3 * 170) : Math.max(0, Math.round(170 - (s - 2.3) / 2.6 * 120)); this.el.nibp.textContent = `${p}`; this.el.nibpm.textContent = "mmHg · pomiar…"; }, 120);
    setTimeout(() => {
      clearInterval(iv); this.nibpBusy = false;
      const t = new Date().toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }); this.el.nibpt.textContent = t;
      if (!res) { this.el.nibp.textContent = "---/---"; this.el.nibpm.textContent = "BRAK POMIARU"; box.classList.add("alarm"); this.msg("NIBP: BRAK POMIARU – SPRAWDŹ TĘTNO", "bad"); return; }
      const map = Math.round((res.sys + 2 * res.dia) / 3); this.el.nibp.textContent = `${res.sys}/${res.dia}`; this.el.nibpm.textContent = `mmHg · śr. ${map}`;
      box.classList.toggle("alarm", res.sys < 90 || res.sys > 180); this.on("nibpDone", res);
    }, 5000);
  }
  setArtifacts(a) { Object.assign(this.scope.art, a); this.scope.draw(); this.numbers(); }
  setCase(sig, { perfused = true, ctx = "", keepTime = false, slug = null, rosc = false } = {}) {
    this.sig = sig; this.perfused = perfused; this.slug = slug; this.rosc = rosc; this.spo2 = Math.round(93 + Math.random() * 6); this.updCo2();
    this.scope.perfused = perfused; this.scope.set(sig, keepTime); this.el.ctx.textContent = ctx;
    if (!perfused) this.el.pbar.style.height = "0";
    if (!keepTime) this.msg(""); this.numbers();
    if (!this.el.twelve.hidden) this.draw12();
  }
  msg(t, cls = "") { this.el.msg.textContent = t; this.el.msg.className = "s-text " + cls; }
  showEnergy() { this.el.energy.textContent = ENERGIES[this.e]; this.el.emode.textContent = this.sync ? "SYNC" : "DEFIB"; this.el.ebox.classList.toggle("sync", this.sync); }
  setState(s) { this.el.ebox.dataset.state = s; this.el.shockKey.classList.toggle("armed", s === "ready"); }
  disarm(t = "ROZBROJONO") {
    if (!this.charged && !this.charging) return;
    if (!t) t = "ROZBROJONO";
    clearTimeout(this.tCharge); clearTimeout(this.tAuto); this.stopCharge(); this.stopReady();
    this.charged = this.charging = false; this.setState(""); this.el.cbar.style.transition = "none"; this.el.cbar.style.width = "0";
    this.msg(t, "warn"); if (this.sound) SND.disarm();
  }
  draw12() { EKG.draw12(this.el.tw, this.sig, Math.max(0, (this.scope.time % EKG.TOTAL) - 10)); }
  fire() {
    const j = ENERGIES[this.e]; this.charged = false; clearTimeout(this.tAuto); this.stopReady(); this.setState("");
    this.el.cbar.style.transition = "none"; this.el.cbar.style.width = "0";
    this.el.screen.classList.remove("flash"); void this.el.screen.offsetWidth; this.el.screen.classList.add("flash");
    this.wrap.querySelector(".defib").classList.remove("jolt"); void this.wrap.offsetWidth; this.wrap.querySelector(".defib").classList.add("jolt");
    this.scope.mark(`${j} J`); this.msg(this.aed ? "WYŁADOWANIE WYKONANE · ROZPOCZNIJ RKO" : `WYŁADOWANIE ${j} J`, "ok"); if (this.sound) SND.shock();
    if (this.aed) setTimeout(() => say("Wyładowanie wykonane. Rozpocznij resuscytację.", this.sound), 600);
    this.on("shock", { energy: j, sync: this.sync });
  }
  startCharge(onReady) {
    if (this.charging || this.charged) return;
    this.charging = true; const j = ENERGIES[this.e]; if (!onReady) this.msg(`ŁADOWANIE ${j} J`, "warn"); this.setState("charging");
    const bar = this.el.cbar; bar.style.transition = "none"; bar.style.width = "0"; void bar.offsetWidth; bar.style.transition = `width ${CHARGE_S}s linear`; bar.style.width = "100%";
    if (this.sound) this.stopCharge = SND.charge();
    this.tCharge = setTimeout(() => {
      this.charging = false; this.charged = true; this.setState("ready"); if (onReady) onReady(); else this.msg(`NAŁADOWANO ${j} J · NACIŚNIJ WYŁADOWANIE`, "warn");
      if (this.sound) this.stopReady = SND.ready();
      this.tAuto = setTimeout(() => this.disarm("ROZBROJONO PO 60 S"), 60000);
    }, CHARGE_S * 1000);
  }
  key(k, b) {
    const s = this.scope;
    if (this.aed && ["eUp", "eDown", "sync"].includes(k)) { this.msg("TRYB AED: ENERGIA I SYNC USTAWIANE AUTOMATYCZNIE", "warn"); return; }
    if (k === "aed") { this.setAed(!this.aed); b.setAttribute("aria-pressed", this.aed); return; }
    if (k === "charge" && this.aed) { this.analyze(); return; }
    if (k === "eUp" || k === "eDown") { this.e = Math.max(0, Math.min(ENERGIES.length - 1, this.e + (k === "eUp" ? 1 : -1))); this.disarm("ZMIANA ENERGII – ROZBROJONO"); this.showEnergy(); if (this.sound) SND.beep(1500, .03, .05); return; }
    if (["charge", "pace"].includes(k) && !this.padsOn) { this.msg("PODŁĄCZ ELEKTRODY DO DEFIBRYLACJI / STYMULACJI", "bad"); if (this.sound) SND.error(); this.on("nopads", {}); return; }
    if (k === "charge") { this.startCharge(); return; }
    if (k === "shock") {
      if (!this.charged) { this.msg(this.charging ? "TRWA ŁADOWANIE" : "NAJPIERW NAŁADUJ (2)", "warn"); if (this.sound) SND.error(); return; }
      if (!this.sync) { this.fire(); return; }
      const now = s.time % EKG.TOTAL, next = this.sig.beats.map(x => x >= now ? x - now : x + EKG.TOTAL - now).filter(d => d < 2).sort((a, c) => a - c)[0];
      if (next === undefined) { this.msg("SYNC: NIE WYKRYTO QRS · WYŁADOWANIE WSTRZYMANE", "bad"); if (this.sound) SND.error(); this.on("syncfail", {}); return; }
      this.msg("SYNC: CZEKAM NA QRS…", "warn"); setTimeout(() => this.fire(), next * 1000); return;
    }
    if (k === "sync") { this.sync = !this.sync; s.sync = this.sync; b.setAttribute("aria-pressed", this.sync); this.wrap.querySelector('[data-led="sync"]').classList.toggle("on", this.sync); this.showEnergy(); s.draw(); if (this.sound) SND.beep(this.sync ? 1300 : 900, .05, .06); return; }
    if (this.sound && ["lead", "size", "grid", "freeze", "twelve", "pace", "rUp", "rDown", "mUp", "mDown"].includes(k)) SND.beep(1500, .03, .04);
    if (k === "nibp") { this.on("nibp", {}); return; }
    if (k === "lead") { this.lead = (this.lead + 1) % MON_LEADS.length; s.setLead(MON_LEADS[this.lead]); return; }
    if (k === "size") { const i = (GAINS.indexOf(s.gain) + 1) % GAINS.length; s.gain = GAINS[i]; s.draw(); return; }
    if (k === "grid") { s.grid = !s.grid; b.setAttribute("aria-pressed", s.grid); s.drawGrid(); return; }
    if (k === "sound") { this.sound = !this.sound; b.setAttribute("aria-pressed", this.sound); if (!this.sound) { this.stopCharge(); this.stopReady(); } else { SND.beep(880, .08); if (this.charged) this.stopReady = SND.ready(); } return; }
    if (k === "freeze") { s.playing = !s.playing; b.setAttribute("aria-pressed", !s.playing); s.draw(); return; }
    if (k === "twelve") { this.el.twelve.hidden = !this.el.twelve.hidden; if (!this.el.twelve.hidden) { this.draw12(); this.on("twelve", {}); this.el.twelve.scrollIntoView({ behavior: "smooth", block: "nearest" }); } return; }
    if (k === "twelveClose") { this.el.twelve.hidden = true; return; }
    if (k === "pace") { this.pacer.on = !this.pacer.on; b.setAttribute("aria-pressed", this.pacer.on); this.wrap.querySelector('[data-led="pace"]').classList.toggle("on", this.pacer.on); this.el.pbox.hidden = !this.pacer.on; this.showPacer(); this.on("pace", { ...this.pacer }); return; }
    if (["rUp", "rDown", "mUp", "mDown"].includes(k)) {
      const p = this.pacer;
      if (k === "rUp") p.rate = Math.min(170, p.rate + 10); if (k === "rDown") p.rate = Math.max(40, p.rate - 10);
      if (k === "mUp") p.ma = Math.min(200, p.ma + 10); if (k === "mDown") p.ma = Math.max(0, p.ma - 10);
      this.showPacer(); clearTimeout(this.tPace); if (p.on) this.tPace = setTimeout(() => this.on("pace", { ...p }), 500);
    }
  }
  setAed(on) {
    this.disarm(""); this.aed = on; this.el.mode.textContent = on ? "AED · DOROSŁY" : "RĘCZNY · DOROSŁY"; this.el.chargelbl.textContent = on ? "Analiza" : "Ładuj";
    if (on) { if (this.sync) this.key("sync", this.wrap.querySelector('[data-k="sync"]')); this.e = ENERGIES.indexOf(200); this.showEnergy(); this.msg("TRYB AED · NACIŚNIJ ANALIZA (2)", "warn"); say("Tryb A E D. Naciśnij analiza.", this.sound); }
    else this.msg("TRYB RĘCZNY");
  }
  /* AED: analiza rytmu i decyzja o wyładowaniu */
  get energy() { return ENERGIES[this.e]; }
  setPadsOn(on) { this.padsOn = on; if (on) this.msg("ELEKTRODY PODŁĄCZONE", "ok"); }
  analyze() {
    if (!this.padsOn) { this.msg("PODŁĄCZ ELEKTRODY", "bad"); say("Podłącz elektrody do klatki piersiowej pacjenta.", this.sound); return; }
    if (this.analyzing || this.charged || this.charging) return;
    if (this.cpr) { this.msg("WYKRYTO RUCH · PRZERWIJ UCISKANIE", "bad"); say("Wykryto ruch. Przerwij uciskanie klatki piersiowej.", this.sound); return; }
    if (this.scope.art.leadoff) { this.msg("SPRAWDŹ ELEKTRODY", "bad"); say("Sprawdź elektrody.", this.sound); return; }
    this.analyzing = true; this.msg("ANALIZA RYTMU · NIE DOTYKAJ PACJENTA", "warn"); say("Analizuję rytm serca. Nie dotykaj pacjenta.", this.sound); this.on("analyze", {});
    setTimeout(() => {
      this.analyzing = false;
      const hr = EKG.liveRate(this.sig, this.scope.time), shockable = this.slug === "vf" || this.slug === "tdp" || (this.slug === "vt" && (hr || 0) >= 150);
      if (!shockable) { this.msg("WYŁADOWANIE NIEZALECANE · ROZPOCZNIJ RKO", "ok"); say("Wyładowanie niezalecane. Rozpocznij resuscytację.", this.sound); this.on("aedResult", { shock: false }); return; }
      this.msg("ZALECANE WYŁADOWANIE · ŁADOWANIE", "warn"); say("Zalecane wyładowanie. Ładowanie.", this.sound); this.on("aedResult", { shock: true });
      this.startCharge(() => { this.msg("ODSUŃ SIĘ · NACIŚNIJ MIGAJĄCY PRZYCISK", "bad"); say("Odsuń się od pacjenta. Naciśnij migający przycisk.", this.sound); });
    }, 4500);
  }
  showPacer() { this.el.prate.textContent = this.pacer.rate; this.el.pma.textContent = `${this.pacer.ma} mA`; }
  resetPacer() { this.pacer = { on: false, rate: 70, ma: 0 }; const b = this.wrap.querySelector('[data-k="pace"]'); if (b) b.setAttribute("aria-pressed", false); const l = this.wrap.querySelector('[data-led="pace"]'); if (l) l.classList.remove("on"); this.el.pbox.hidden = true; this.showPacer(); }
}
window.Device = Device; window.DEVSND = SND;
})();
