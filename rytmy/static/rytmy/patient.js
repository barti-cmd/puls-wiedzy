/* Pacjent: rysunek z klikalnymi miejscami, osłuchiwanie (dźwięk na głośniku), ciśnienie, glikemia, temperatura,
   pulsoksymetr i tlenoterapia. new Patient(el, { device, onLog(verdict, what, msg), onEvent(type, data) }) */
(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = v => String(v).replace(".", ",");

/* ---------- miejsca na rysunku (współrzędne w viewBox 320 x 640) ---------- */
const SITES = {
  aort: { x: 138, y: 188, kind: "heart", label: "Zastawka aortalna", sub: "II międzyżebrze, prawy brzeg mostka", s1: .6, s2: 1, mur: 1 },
  pulm: { x: 182, y: 188, kind: "heart", label: "Zastawka płucna", sub: "II międzyżebrze, lewy brzeg mostka", s1: .6, s2: .9, mur: .7 },
  tric: { x: 170, y: 246, kind: "heart", label: "Zastawka trójdzielna", sub: "IV międzyżebrze, lewy brzeg mostka", s1: 1, s2: .6, mur: .5 },
  mitr: { x: 200, y: 272, kind: "heart", label: "Zastawka mitralna (koniuszek)", sub: "V międzyżebrze, linia środkowo-obojczykowa lewa", s1: 1.1, s2: .5, mur: .6 },
  lru: { x: 112, y: 160, kind: "lung", side: "r", label: "Płuco prawe – góra", sub: "pod obojczykiem" },
  llu: { x: 208, y: 160, kind: "lung", side: "l", label: "Płuco lewe – góra", sub: "pod obojczykiem" },
  lrl: { x: 108, y: 302, kind: "lung", side: "r", label: "Płuco prawe – dół", sub: "linia pachowa" },
  lll: { x: 212, y: 302, kind: "lung", side: "l", label: "Płuco lewe – dół", sub: "linia pachowa" },
};
const GCS = {
  e: { 4: "oczy otwarte samoistnie", 3: "otwiera oczy na głos", 2: "otwiera oczy na ból", 1: "nie otwiera oczu" },
  v: { 5: "odpowiada logicznie, zorientowany", 4: "odpowiada, ale jest splątany", 3: "mówi pojedyncze, nieadekwatne słowa", 2: "wydaje niezrozumiałe dźwięki", 1: "brak odpowiedzi słownej" },
  m: { 6: "spełnia polecenia", 5: "lokalizuje ból (sięga ręką do bodźca)", 4: "cofa kończynę na ból", 3: "zgięcie patologiczne na ból", 2: "wyprost patologiczny na ból", 1: "brak reakcji ruchowej" },
};
const ABCDE_HTML = `${[["a", "A – drogi oddechowe"], ["b", "B – oddychanie"], ["c", "C – krążenie"], ["d", "D – stan neurologiczny"], ["e", "E – ekspozycja"]].map(([k, n]) => `<div class="abc"><button type="button" class="btn alt" data-abc="${k}">${n}</button><p data-abc-out="${k}"></p></div>`).join("")}
  <div class="gcs" data-gcs-box hidden><b>Skala Glasgow (GCS)</b><p data-gcs-desc class="mut"></p>
  <div class="gcs-sel">${[["e", "Oczy", 4], ["v", "Mowa", 5], ["m", "Ruch", 6]].map(([k, n, mx]) => `<label>${n}<select data-gcs="${k}"><option value="">–</option>${Array.from({ length: mx }, (_, i) => mx - i).map(x => `<option value="${x}">${x} – ${GCS[k][x]}</option>`).join("")}</select></label>`).join("")}</div>
  <button type="button" class="btn" data-gcs-check>Sprawdź GCS</button><p data-gcs-res class="gcs-res"></p></div>`;
const SAMPLE_Q = [["S", "Objawy"], ["A", "Alergie"], ["M", "Leki"], ["P", "Choroby przewlekłe"], ["L", "Ostatni posiłek"], ["E", "Co się stało"]];
const SAMPLE_DEF = { S: "Źle się czuję od rana, kołacze mi serce.", A: "Nie mam uczuleń.", M: "Leki na nadciśnienie.", P: "Nadciśnienie od kilku lat.", L: "Śniadanie o ósmej.", E: "Siedziałem w domu i nagle zrobiło mi się słabo." };
const SAMPLE_COND = {
  anaph: { S: "Duszę się, wszystko swędzi, puchną mi usta.", A: "Nie wiedziałem… orzechy jadłem pierwszy raz.", M: "Żadnych.", P: "Astma w dzieciństwie.", L: "Kanapka z masłem orzechowym 15 minut temu.", E: "Zaraz po zjedzeniu kanapki." },
  hypo: { S: "(żona) Był spocony, mówił bez sensu, potem przestał odpowiadać.", A: "(żona) Nie ma uczuleń.", M: "(żona) Insulina, rano wziął normalną dawkę.", P: "(żona) Cukrzyca typu 1.", L: "(żona) Nie zjadł śniadania.", E: "(żona) Wrócił z biegania i usiadł na kanapie." },
  opioid: { S: "(kolega) Był senny, potem przestał reagować.", A: "(kolega) Nie wiem.", M: "(kolega) Bierze coś przeciwbólowego, chyba oksykodon.", P: "(kolega) Problemy z narkotykami.", L: "(kolega) Nie wiem.", E: "(kolega) Znalazłem go na klatce schodowej." },
  asthma: { S: "Du… szę… się…", A: "Kot.", M: "Inhalator – dziś sześć razy, nie pomaga.", P: "Astma.", L: "Obiad.", E: "Sprzątałem strych." },
  edema: { S: "Duszność, nie mogę leżeć, kaszlę różową plwociną.", A: "Brak.", M: "Leki na serce, ale furosemidu nie brałem od tygodnia.", P: "Niewydolność serca, nadciśnienie.", L: "Słona kolacja.", E: "Obudziłem się w nocy, nie mogłem złapać powietrza." },
  seizure: { S: "(świadek) Upadł i trzęsie się od 6 minut.", A: "(świadek) Nie wiem.", M: "(rodzina) Leki na padaczkę – odstawił je.", P: "(rodzina) Padaczka.", L: "(świadek) Nie wiem.", E: "(świadek) Stał w kolejce w sklepie i nagle upadł." },
  bleed: { S: "Strasznie boli noga, krew leci.", A: "Brak.", M: "Nie biorę.", P: "Zdrowy.", L: "Obiad o 14.", E: "Wypadek motocyklowy, 20 minut temu." },
};
const AIR = [["tilt", "Odgięcie głowy, uniesienie żuchwy"], ["opa", "Rurka ustno-gardłowa"], ["bvm", "Wentylacja workiem z maską"], ["sga", "Maska krtaniowa / i-gel"], ["ett", "Intubacja"], ["check", "Sprawdź położenie rurki"], ["remove", "Usuń przyrząd"]];
const AIRN = { tilt: "Odgięcie głowy", opa: "Rurka ustno-gardłowa", bvm: "Worek samorozprężalny z maską", sga: "Nadgłośniowe urządzenie (i-gel)", ett: "Rurka dotchawicza" };
const AIRMSG = { tilt: "Drogi oddechowe udrożnione rękoczynem.", opa: "Rurka założona, język nie zapada się.", bvm: "Wentylacja 10/min z tlenem 15 l/min.", sga: "Założone. W czasie RKO uciskaj bez przerw, wentylacja 10/min.", ett: "Rurka w tchawicy. Uciskaj bez przerw, wentylacja 10/min." };
const TOOLS = {
  tq: { x: 132, y: 476, label: "Opaska uciskowa na udo" },
  cuff: { x: 241, y: 206, label: "Zmierz ciśnienie (mankiet)" },
  ox: { x: 61, y: 446, label: "Pulsoksymetr na palec" },
  glu: { x: 259, y: 446, label: "Zmierz glikemię (glukometr)" },
  temp: { x: 160, y: 34, label: "Zmierz temperaturę" },
};
const LUNG = { normal: "Szmer pęcherzykowy prawidłowy", crackles: "Trzeszczenia u podstaw (np. obrzęk płuc)", wheeze: "Świsty wydechowe (np. astma, POChP)", absent_r: "Brak szmeru po prawej (np. odma)", absent_l: "Brak szmeru po lewej (np. odma)", none: "Brak oddechu" };
const HEART = { normal: "Tony serca prawidłowe", murmur: "Szmer skurczowy (np. stenoza aortalna)", none: "Brak tonów serca" };
const O2 = { none: ["Bez tlenu", 0], cann: ["Kaniula donosowa 2–4 l/min", 3], mask: ["Maska prosta 6–10 l/min", 5], res: ["Maska z rezerwuarem 15 l/min", 9] };

/* ---------- dźwięk osłuchiwania (Web Audio) ---------- */
/* iPhone: przełącznik wyciszenia wycisza Web Audio; cichy element <audio> i audioSession przełączają na tryb „odtwarzanie” */
const silentWav = () => { const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true); b.fill(128, 44);
  let s = ""; b.forEach(x => s += String.fromCharCode(x)); return "data:audio/wav;base64," + btoa(s); };
window.unlockAudio = () => {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
  if (!window.__silentAudio) { try { const a = new Audio(silentWav()); a.loop = true; a.setAttribute("playsinline", ""); a.play().catch(() => {}); window.__silentAudio = a; } catch (e) {} }
};

class Stetho {
  constructor(p) { this.p = p; this.ac = null; this.site = null; this.vol = 1; }
  init() {
    unlockAudio();
    if (this.ac) { if (this.ac.state !== "running") this.ac.resume(); return; }
    const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
    // dźwięki „podniesione” do pasma, które odtworzy też mały głośnik telefonu; kompresor wyrównuje głośność
    this.out = ac.createGain(); this.out.gain.value = this.vol; this.comp = ac.createDynamicsCompressor(); this.comp.threshold.value = -24; this.comp.ratio.value = 6;
    this.boost = ac.createGain(); this.boost.gain.value = .85; this.an = ac.createAnalyser(); this.an.fftSize = 1024;
    this.lim = ac.createDynamicsCompressor(); this.lim.threshold.value = -2; this.lim.knee.value = 0; this.lim.ratio.value = 20; this.lim.attack.value = .001;
    this.out.connect(this.comp).connect(this.boost).connect(this.lim).connect(this.an); this.an.connect(ac.destination);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
  }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  ok() { return this.ac && this.ac.state === "running"; }
  burst(t, { f = 150, dur = .12, vol = .8 } = {}) { // ton serca: krótkie „łup”: drganie + szum w paśmie
    const ac = this.ac, g = ac.createGain(), o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + dur); o2.type = "triangle"; o2.frequency.value = f * 2; g2.gain.value = .45;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); o2.connect(g2).connect(g); g.connect(this.out); o.start(t); o2.start(t); o.stop(t + dur + .02); o2.stop(t + dur + .02);
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = this.noise; bp.type = "bandpass"; bp.frequency.value = f * 2.4; bp.Q.value = 1.4;
    ng.gain.setValueAtTime(.0001, t); ng.gain.exponentialRampToValueAtTime(vol * .7, t + .006); ng.gain.exponentialRampToValueAtTime(.0001, t + dur * .7);
    n.connect(bp).connect(ng).connect(this.out); n.start(t, Math.random()); n.stop(t + dur);
  }
  murmur(t0, t1, vol) { // szmer skurczowy narastająco-zanikający
    const ac = this.ac, n = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = this.noise; bp.type = "bandpass"; bp.frequency.value = 520; bp.Q.value = .9;
    const mid = (t0 + t1) / 2; g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(vol, mid); g.gain.linearRampToValueAtTime(.0001, t1);
    n.connect(bp).connect(g).connect(this.out); n.start(t0, Math.random()); n.stop(t1 + .02);
  }
  click(t, vol) { // trzeszczenie
    const ac = this.ac, n = ac.createBufferSource(), hp = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = this.noise; hp.type = "bandpass"; hp.frequency.value = 1400; hp.Q.value = 1; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .014);
    n.connect(hp).connect(g).connect(this.out); n.start(t, Math.random() * 1.5); n.stop(t + .016);
  }
  breath(t, per, lungVol, cond) { // jeden oddech: wdech głośniejszy, wydech cichszy
    const ac = this.ac, n = ac.createBufferSource(), bp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain();
    const ins = per * .38, ex = per * .5;
    n.buffer = this.noise; n.loop = true; bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = .55; lp.type = "lowpass"; lp.frequency.value = 1600;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(lungVol * .5, t + ins * .7); g.gain.linearRampToValueAtTime(lungVol * .12, t + ins);
    g.gain.linearRampToValueAtTime(lungVol * .22, t + ins + ex * .25); g.gain.linearRampToValueAtTime(.0001, t + ins + ex);
    n.connect(bp).connect(lp).connect(g).connect(this.out); n.start(t, Math.random()); n.stop(t + ins + ex + .05);
    if (cond === "crackles" && lungVol > .05) for (let i = 0; i < 10; i++) this.click(t + ins * (.45 + Math.random() * .55), .8 * lungVol);
    if (cond === "wheeze" && lungVol > .05) [520, 690].forEach((f, k) => {
      const o = ac.createOscillator(), og = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); o.type = "triangle"; o.frequency.value = f; lfo.frequency.value = 6 + k; lg.gain.value = 9; lfo.connect(lg).connect(o.frequency);
      og.gain.setValueAtTime(.0001, t + ins); og.gain.linearRampToValueAtTime(.16 * lungVol, t + ins + ex * .2); og.gain.linearRampToValueAtTime(.0001, t + ins + ex * .9);
      o.connect(og).connect(this.out); o.start(t + ins); lfo.start(t + ins); o.stop(t + ins + ex); lfo.stop(t + ins + ex);
    });
  }
  test() { this.init(); const t = this.ac.currentTime + .05; for (let k = 0; k < 3; k++) { this.burst(t + k * .8, { f: 150, vol: .9 }); this.burst(t + k * .8 + .3, { f: 210, dur: .09, vol: .8 }); } }
  start(siteId) {
    this.init(); this.stop(); const site = SITES[siteId]; this.site = siteId; this.seen = new Set(); this.nextBreath = this.ac.currentTime + .2;
    this.iv = setInterval(() => this.schedule(site), 60); this.draw();
  }
  stop() { clearInterval(this.iv); this.iv = null; this.site = null; cancelAnimationFrame(this.raf); }
  schedule(site) {
    const P = this.p, ac = this.ac, now = ac.currentTime, v = P.vit;
    // serce: tony zsynchronizowane z zapisem EKG na monitorze
    const heartVol = site.kind === "heart" ? 1 : .22;
    if (v.heart !== "none" && P.mechanical() && P.device.sig && P.device.scope.playing) {
      const sig = P.device.sig, T = EKG.TOTAL, st = P.device.scope.time, tNow = ((st % T) + T) % T;
      for (const b of sig.beats) {
        let dt = b - tNow; if (dt < -T / 2) dt += T; if (dt < 0 || dt > .3) continue;
        const key = Math.round((st + dt) * 100); if (this.seen.has(key)) continue; this.seen.add(key);
        const rr = 60 / Math.max(30, EKG.liveRate(sig, st) || 70), sys = Math.min(.34, .16 + .2 * Math.sqrt(rr)), t1 = now + dt + .03;
        this.burst(t1, { f: 150, dur: .12, vol: .9 * heartVol * (site.s1 || .8) });
        this.burst(t1 + sys, { f: 210, dur: .09, vol: .8 * heartVol * (site.s2 || .8) });
        if (v.heart === "murmur") this.murmur(t1 + .06, t1 + sys - .03, .45 * heartVol * (site.mur || .5));
      }
      if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-100));
    }
    // płuca
    const rr = v.rr || 0;
    if (rr > 0 && v.lung !== "none" && now + .3 > this.nextBreath) {
      const per = 60 / rr; let lv = site.kind === "lung" ? 1 : .2;
      if ((v.lung === "absent_r" && site.side === "r") || (v.lung === "absent_l" && site.side === "l")) lv = .03;
      const cond = v.lung === "crackles" && site.kind === "lung" && !/góra/.test(site.label) ? "crackles" : v.lung === "crackles" ? "normal" : v.lung;
      this.breath(Math.max(now, this.nextBreath), per, lv, cond); this.nextBreath = Math.max(now, this.nextBreath) + per;
    }
  }
  draw() { // podgląd fali dźwięku (gdy głośnik jest cicho albo dla niesłyszących)
    const cv = this.p.q("[data-p-wave]"); if (!cv || !this.site) return;
    const c = cv.getContext("2d"), W = cv.width = cv.clientWidth * 2, H = cv.height = cv.clientHeight * 2, a = new Float32Array(this.an.fftSize);
    const loop = () => { if (!this.site) { c.clearRect(0, 0, W, H); return; } this.an.getFloatTimeDomainData(a); c.clearRect(0, 0, W, H); c.strokeStyle = getComputedStyle(cv).color; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < a.length; i++) { const x = i / a.length * W, y = H / 2 - a[i] * H * .9; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); this.raf = requestAnimationFrame(loop); };
    loop();
  }
}

/* ---------- rysunek pacjenta (oryginalna ilustracja, widok z góry na noszach) ---------- */
const SVG = `
<svg viewBox="0 0 320 640" class="pt-svg" aria-hidden="true">
  <rect x="18" y="6" width="284" height="628" rx="28" class="pt-bed"/>
  <rect x="32" y="18" width="256" height="604" rx="22" class="pt-mattress"/>
  <rect x="96" y="22" width="128" height="52" rx="20" class="pt-pillow"/>
  <g class="pt-legs">
    <path d="M108 418 L152 418 L148 604 Q130 618 112 604 Z" class="pt-pants"/>
    <path d="M168 418 L212 418 L208 604 Q190 618 172 604 Z" class="pt-pants"/>
    <ellipse cx="130" cy="612" rx="18" ry="11" class="pt-shoe"/><ellipse cx="190" cy="612" rx="18" ry="11" class="pt-shoe"/>
  </g>
  <g class="pt-arm-l">
    <path d="M98 148 Q74 158 70 200 L62 330 L86 334 L98 222 Z" class="pt-shirt"/>
    <path d="M62 328 L86 332 L80 414 L56 410 Z" class="pt-skin"/>
    <ellipse cx="66" cy="428" rx="14" ry="19" class="pt-skin"/>
    <path d="M58 440 L56 452 M64 444 L63 458 M70 444 L71 456 M76 438 L79 448" class="pt-finger"/>
  </g>
  <g class="pt-arm-r">
    <path d="M222 148 Q246 158 250 200 L258 330 L234 334 L222 222 Z" class="pt-shirt"/>
    <path d="M258 328 L234 332 L240 414 L264 410 Z" class="pt-skin"/>
    <ellipse cx="254" cy="428" rx="14" ry="19" class="pt-skin"/>
    <path d="M262 440 L264 452 M256 444 L257 458 M250 444 L249 456 M244 438 L241 448" class="pt-finger"/>
  </g>
  <g class="pt-chest">
    <path d="M96 150 Q96 130 118 126 L202 126 Q224 130 224 150 L218 330 Q216 414 160 422 Q104 414 102 330 Z" class="pt-skin"/>
    <path d="M96 150 Q93 136 104 130 L126 128 L122 420 L106 412 Q101 380 102 330 Z" class="pt-shirt"/>
    <path d="M224 150 Q227 136 216 130 L194 128 L198 420 L214 412 Q219 380 218 330 Z" class="pt-shirt"/>
    <path d="M124 142 Q140 150 156 146 M196 142 Q180 150 164 146" class="pt-line"/>
    <path d="M160 148 L160 292" class="pt-line faint"/>
    <path d="M128 200 Q160 210 192 200 M126 236 Q160 248 194 236 M128 270 Q160 284 192 270" class="pt-line faint"/>
    <circle cx="134" cy="226" r="3" class="pt-nip"/><circle cx="186" cy="226" r="3" class="pt-nip"/>
    <circle cx="160" cy="366" r="3" class="pt-nip"/>
    <path d="M102 414 L218 414 L216 426 L104 426 Z" class="pt-belt"/>
  </g>
  <rect x="146" y="108" width="28" height="26" class="pt-skin"/>
  <g class="pt-head">
    <ellipse cx="117" cy="78" rx="7" ry="12" class="pt-skin"/><ellipse cx="203" cy="78" rx="7" ry="12" class="pt-skin"/>
    <ellipse cx="160" cy="74" rx="42" ry="50" class="pt-skin"/>
    <path d="M118 70 Q114 20 160 18 Q206 20 202 70 Q198 42 160 38 Q122 42 118 70 Z" class="pt-hair"/>
    <path d="M134 62 Q143 58 152 62 M168 62 Q177 58 186 62" class="pt-brow"/>
    <g class="pt-eyes-open"><ellipse cx="144" cy="74" rx="6" ry="3.6" class="pt-eyew"/><ellipse cx="176" cy="74" rx="6" ry="3.6" class="pt-eyew"/><circle cx="144" cy="74" class="pt-pupil"/><circle cx="176" cy="74" class="pt-pupil"/></g>
    <g class="pt-eyes-closed"><path d="M137 75 Q144 80 151 75 M169 75 Q176 80 183 75" class="pt-brow"/></g>
    <path d="M160 78 Q155 92 162 94" class="pt-line"/>
    <path d="M147 104 Q160 110 173 104" class="pt-lips"/>
  </g>
  <g class="pt-elec">${[[118, 150], [202, 150], [118, 330], [202, 330], [152, 236], [168, 236], [180, 250], [192, 264], [206, 266], [218, 268]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5"/><circle cx="${x}" cy="${y}" r="1.6" class="c"/>`).join("")}</g>
  <g class="pt-pads"><rect x="104" y="148" width="38" height="50" rx="7"/><rect x="200" y="252" width="38" height="50" rx="7" transform="rotate(-14 219 277)"/></g>
  <g class="pt-o2-cann"><path d="M117 84 Q128 98 155 95 M203 84 Q192 98 165 95"/></g>
  <g class="pt-o2-mask"><ellipse cx="160" cy="98" rx="22" ry="17"/></g>
  <g class="pt-o2-res"><ellipse cx="160" cy="140" rx="15" ry="20"/></g>
  <g class="pt-cuff"><rect x="228" y="176" width="27" height="62" rx="6"/><path d="M241 238 Q246 280 270 300" /></g>
  <g class="pt-ox"><rect x="52" y="440" width="19" height="16" rx="4"/><circle cx="61" cy="448" r="2.4" class="led"/></g>
  <g class="pt-glu"><rect x="262" y="448" width="42" height="26" rx="5"/><rect x="266" y="452" width="34" height="13" rx="2" class="lcd"/></g>
  <g class="pt-therm"><rect x="128" y="28" width="64" height="12" rx="6"/></g>
  <g class="pt-rash">${[[132, 170], [176, 182], [150, 214], [196, 228], [126, 262], [170, 288], [140, 318], [190, 334], [118, 214], [204, 300]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${6 + (x % 5)}" ry="${4 + (y % 4)}"/>`).join("")}</g>
  <g class="pt-bleed"><path d="M116 470 Q128 458 142 470 Q150 486 136 494 Q118 498 114 484 Z"/><path d="M128 494 Q126 520 132 548" /></g>
  <g class="pt-tq"><rect x="108" y="440" width="46" height="12" rx="4"/><rect x="146" y="436" width="10" height="20" rx="2"/></g>
  <g class="pt-opa"><path d="M150 102 Q160 112 170 102" /></g>
  <g class="pt-bvm"><ellipse cx="160" cy="96" rx="25" ry="20"/><path d="M160 76 L160 50"/><ellipse cx="160" cy="34" rx="14" ry="20" class="bag"/></g>
  <g class="pt-tube"><path d="M160 104 L160 132 Q170 150 196 150"/><rect x="152" y="98" width="16" height="10" rx="3"/></g>
  <g class="pt-cpr"><ellipse cx="160" cy="282" rx="22" ry="15"/><ellipse cx="160" cy="276" rx="18" ry="12" class="top"/><path d="M174 290 L232 360 L250 344 L186 276 Z"/></g>
</svg>`;

class Patient {
  constructor(el, o = {}) {
    this.el = el; this.device = o.device; this.log = o.onLog || (() => {}); this.ev = o.onEvent || (() => {});
    this.vit = { sbp: 124, dia: 78, spo2: 97, rr: 14, glu: 110, temp: 36.6, lung: "normal", heart: "normal", perf: "good", kg: 75, age: 55, gcs: { e: 4, v: 5, m: 6 }, pupils: "normal", airway: "open" };
    this.airwayDev = null; this.tq = false;
    this.o2 = "none"; this.spo2Now = 97; this.probe = true; this.perfused = true; this.state = "stable"; this.cpr = false;
    this.stetho = new Stetho(this); this.render();
    setInterval(() => this.tick(), 1000);
  }
  q(s) { return this.el.querySelector(s); }
  mechanical() { return this.perfused && this.state !== "arrest"; }
  render() {
    const hs = (id, p, cls, label) => `<button type="button" class="pt-hot ${cls}" data-hot="${id}" style="left:${p.x / 3.2}%;top:${p.y / 6.4}%" aria-label="${esc(label)}" title="${esc(label)}"></button>`;
    this.el.innerHTML = `
      <div class="pt">
        <div class="pt-figure">
          <div class="pt-stage" data-p-stage>${SVG}
            ${Object.entries(SITES).map(([id, s]) => hs(id, s, s.kind, `Osłuchaj: ${s.label}`)).join("")}
            ${Object.entries(TOOLS).map(([id, s]) => hs(id, s, "tool t-" + id, s.label)).join("")}
          </div>
          <p class="pt-legend"><span><i class="lg heart"></i>serce</span><span><i class="lg lung"></i>płuca</span><span><i class="lg tool"></i>badanie</span><span>· „prawe/lewe” = strona pacjenta</span></p>
        </div>
        <div class="pt-side">
          <div class="pt-tabs" role="tablist">${[["exam", "Badanie"], ["abcde", "ABCDE"], ["sample", "Wywiad SAMPLE"], ["air", "Drogi oddechowe"]].map(([k, n], i) => `<button type="button" role="tab" data-ptab="${k}" aria-selected="${!i}">${n}</button>`).join("")}</div>
          <div data-ptp="abcde" hidden class="pt-abcde">${ABCDE_HTML}</div>
          <div data-ptp="sample" hidden class="pt-sample"><p class="mut">Zadaj pytanie – odpowiada pacjent albo świadek.</p><div class="pt-qs">${SAMPLE_Q.map(([k, q]) => `<button type="button" class="btn alt" data-sq="${k}"><b>${k}</b> ${q}</button>`).join("")}</div><ol class="pt-ans" data-p-ans></ol></div>
          <div data-ptp="air" hidden class="pt-air"><p class="pt-airst" data-p-airst></p><div class="pt-qs">${AIR.map(([k, n]) => `<button type="button" class="btn alt" data-air="${k}">${n}</button>`).join("")}</div><p class="note">Wentylacja workiem, maską krtaniową albo rurką jest potrzebna do kapnografii w czasie RKO. Po intubacji sprawdź położenie rurki: brak CO₂ na kapnografii = rurka w przełyku.</p></div>
          <div data-ptp="exam" class="pt-exam">
          <div class="pt-steth" data-p-steth>
            <div class="pt-steth-h"><span class="label">Stetoskop</span><button type="button" class="btn-ghost" data-p-stop disabled>Zatrzymaj</button></div>
            <p data-p-listen class="pt-listen">Kliknij punkt na klatce piersiowej, żeby osłuchać. Najlepiej w słuchawkach.</p>
            <canvas class="pt-wave" data-p-wave></canvas>
            <div class="pt-audio"><button type="button" class="btn-ghost" data-p-test>Test dźwięku</button><label class="pt-vol" for="ptVol">Głośność<input id="ptVol" type="range" min="0.2" max="3" step="0.1" value="1.2" data-p-vol></label></div>
            <p class="pt-snd mut" data-p-snd>Nic nie słychać? Podgłośnij telefon, wyłącz tryb cichy i spróbuj „Test dźwięku”. Na głośniku telefonu najlepiej słychać przy dużej głośności, w słuchawkach – wyraźnie.</p>
            <div class="pt-quick">${Object.entries(SITES).map(([id, s]) => `<button type="button" class="chipbtn ${s.kind}" data-hot="${id}">${esc(s.label.replace("Zastawka ", "").replace(" (koniuszek)", ""))}</button>`).join("")}</div>
          </div>
          <div class="pt-meas">
            <button type="button" class="meas" data-hot="cuff"><span class="label">Ciśnienie</span><b data-p-bp>–</b><small>mankiet → wynik na monitorze</small></button>
            <button type="button" class="meas" data-hot="glu"><span class="label">Glikemia</span><b data-p-glu>–</b><small>glukometr, mg/dl</small></button>
            <button type="button" class="meas" data-hot="temp"><span class="label">Temperatura</span><b data-p-temp>–</b><small>termometr, °C</small></button>
            <button type="button" class="meas" data-hot="ox"><span class="label">Pulsoksymetr</span><b data-p-ox>założony</b><small>kliknij, żeby zdjąć / założyć</small></button>
          </div>
          <label class="pt-o2"><span class="label">Tlenoterapia</span><select data-p-o2>${Object.entries(O2).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
          <details class="pt-edit"><summary>Ustaw parametry pacjenta</summary>
            <div class="pt-grid">
              <label>SpO₂ bez tlenu (%)<input type="number" data-pe="spo2" min="50" max="100"></label>
              <label>Ciśnienie skurczowe<input type="number" data-pe="sbp" min="40" max="250"></label>
              <label>Ciśnienie rozkurczowe<input type="number" data-pe="dia" min="20" max="150"></label>
              <label>Oddechy/min<input type="number" data-pe="rr" min="0" max="50"></label>
              <label>Glikemia (mg/dl)<input type="number" data-pe="glu" min="10" max="600"></label>
              <label>Temperatura (°C)<input type="number" data-pe="temp" min="30" max="43" step="0.1"></label>
              <label>Płuca<select data-pe="lung">${Object.entries(LUNG).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
              <label>Serce<select data-pe="heart">${Object.entries(HEART).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
              <label>Masa ciała (kg)<input type="number" data-pe="kg" min="3" max="200"></label>
              <label>Wiek (lata)<input type="number" data-pe="age" min="0" max="110"></label>
            </div>
          </details>
          </div>
        </div>
      </div>`;
    this.el.addEventListener("click", e => {
      const b = e.target.closest("[data-hot]"); if (b) this.act(b.dataset.hot);
      const t = e.target.closest("[data-ptab]"); if (t) { this.el.querySelectorAll("[data-ptab]").forEach(x => x.setAttribute("aria-selected", x === t)); this.el.querySelectorAll("[data-ptp]").forEach(x => x.hidden = x.dataset.ptp !== t.dataset.ptab); }
      const a = e.target.closest("[data-abc]"); if (a) this.assess(a.dataset.abc);
      const q = e.target.closest("[data-sq]"); if (q) this.ask(q.dataset.sq);
      const w = e.target.closest("[data-air]"); if (w) this.airway(w.dataset.air);
      if (e.target.closest("[data-gcs-check]")) this.checkGcs();
    });
    this.q("[data-p-stop]").onclick = () => this.stopListen();
    this.q("[data-p-test]").onclick = () => { this.stetho.test(); setTimeout(() => this.sndState(), 300); if (!this.stetho.site) { this.stetho.site = "__test"; this.stetho.draw(); setTimeout(() => { if (this.stetho.site === "__test") this.stetho.stop(); }, 2600); } };
    this.q("[data-p-vol]").oninput = e => this.stetho.setVol(+e.target.value); this.stetho.vol = 1.2;
    this.q("[data-p-o2]").onchange = e => this.setO2(e.target.value);
    this.el.querySelectorAll("[data-pe]").forEach(inp => inp.onchange = () => {
      const k = inp.dataset.pe, v = inp.tagName === "SELECT" ? inp.value : parseFloat(inp.value);
      if (k === "spo2") this.vit.spo2 = v; else this.vit[k] = v; this.ev("param", { k, v }); this.paint();
    });
    this.paint();
  }
  /* nowy przypadek albo zmiana stanu */
  setCase({ state, perfused, vit, keep }) {
    this.state = state; this.perfused = perfused;
    if (vit && !keep) { this.vit = { ...vit }; this.spo2Now = vit.spo2 || 0; this.q("[data-p-glu]").textContent = "–"; this.q("[data-p-temp]").textContent = "–"; this.q("[data-p-bp]").textContent = "–"; }
    if (vit && keep) Object.assign(this.vit, vit);
    if (vit && !keep) { this.airwayDev = null; this.tq = false; this.el.querySelectorAll("[data-abc-out]").forEach(x => x.textContent = ""); const an = this.q("[data-p-ans]"); if (an) an.innerHTML = ""; this.el.querySelectorAll("[data-gcs]").forEach(x => x.value = ""); const gr = this.q("[data-gcs-res]"); if (gr) gr.textContent = ""; }
    this.el.querySelectorAll("[data-pe]").forEach(inp => { const v = this.vit[inp.dataset.pe]; inp.value = v == null ? "" : v; });
    this.paint(); this.syncOx(); this.airStatus();
  }
  get ventilating() { return ["bvm", "sga", "ett"].includes(this.airwayDev); }
  /* ---------- ocena ABCDE ---------- */
  assess(k) {
    const v = this.vit, arrest = this.state === "arrest" || !this.perfused, hr = this.device && this.device.sig ? EKG.liveRate(this.device.sig, this.device.scope.time) : null;
    const airTxt = { open: "Drożne, pacjent mówi.", snore: "Chrapanie – częściowa niedrożność (język opada). Udrożnij: odgięcie głowy, rurka ustno-gardłowa.", stridor: "Świst krtaniowy, obrzęk warg i języka – zagrożenie niedrożnością!", none: "Brak oddechu." };
    let out = "";
    if (k === "a") out = this.airwayDev && this.airwayDev !== "tilt" ? `Zabezpieczone: ${AIRN[this.airwayDev] || this.airwayDev}.` : (v.airway === "snore" && this.airwayDev === "tilt" ? "Po odgięciu głowy drożne – utrzymuj albo załóż rurkę ustno-gardłową." : airTxt[arrest ? "none" : v.airway || "open"]);
    if (k === "b") out = arrest || !v.rr ? "Brak oddechu – rozpocznij RKO / wentylację." : `Oddech ${v.rr}/min, SpO₂ ${this.probe ? Math.round(this.spo2Now) + "%" : "– załóż pulsoksymetr"}. Osłuchowo: ${LUNG[v.lung] || "–"}. ${v.rr < 8 ? "Bradypnoe – wentyluj workiem!" : v.rr > 25 ? "Tachypnoe." : ""}`;
    if (k === "c") out = arrest ? "Brak tętna na tętnicy szyjnej." : `Tętno ${hr ? hr + "/min" : "–"}, ${v.perf === "poor" ? "nawrót kapilarny powyżej 3 s, skóra blada, chłodna, spocona" : "nawrót kapilarny poniżej 2 s, skóra ciepła"}. ${this.q("[data-p-bp]").textContent !== "–" ? `Ciśnienie: ${this.q("[data-p-bp]").textContent}.` : "Zmierz ciśnienie."}${v.bleeding && !this.tq ? " Masywne krwawienie z rany uda!" : ""}`;
    if (k === "d") out = `${v.seizing ? "Uogólnione drgawki toniczno-kloniczne! " : ""}Źrenice: ${{ normal: "równe, reagują na światło", pin: "szpilkowate, wąskie", dilated: "szerokie, bez reakcji na światło", unequal: "nierówne" }[v.pupils || "normal"]}. ${this.q("[data-p-glu]").textContent !== "–" ? `Glikemia: ${this.q("[data-p-glu]").textContent} mg/dl.` : "Zmierz glikemię."} Oceń GCS poniżej.`;
    if (k === "e") out = `${v.rash ? "Pokrzywka i rumień na tułowiu. " : ""}${v.bleeding ? (this.tq ? "Opaska uciskowa na udzie, krwawienie zatrzymane. " : "Rana uda z obfitym krwawieniem – załóż opaskę uciskową (kliknij udo). ") : ""}${this.q("[data-p-temp]").textContent !== "–" ? `Temperatura ${this.q("[data-p-temp]").textContent} °C.` : "Zmierz temperaturę."}${!v.rash && !v.bleeding ? " Bez widocznych obrażeń i wysypki." : ""}`;
    this.q(`[data-abc-out="${k}"]`).textContent = out; this.log("info", `Ocena ${k.toUpperCase()}`, out); this.ev("abcde", { k });
    if (k === "d") this.q("[data-gcs-box]").hidden = false;
    if (k === "d") this.q("[data-gcs-desc]").innerHTML = arrest ? "Brak reakcji na ból." : `Obserwujesz: <b>${GCS.e[v.gcs.e]}</b>, <b>${GCS.v[v.gcs.v]}</b>, <b>${GCS.m[v.gcs.m]}</b>.`;
  }
  checkGcs() {
    const g = this.vit.gcs || { e: 4, v: 5, m: 6 }, sel = k => +this.q(`[data-gcs="${k}"]`).value, arrest = this.state === "arrest" || !this.perfused, t = arrest ? { e: 1, v: 1, m: 1 } : g;
    const ok = sel("e") === t.e && sel("v") === t.v && sel("m") === t.m, sum = t.e + t.v + t.m;
    const msg = ok ? `Dobrze: GCS ${sum} (E${t.e} V${t.v} M${t.m}).${sum <= 8 ? " GCS 8 lub mniej – zagrożenie drożności dróg oddechowych." : ""}` : `Nie do końca. Poprawnie: E${t.e} V${t.v} M${t.m} = ${sum} pkt.`;
    this.q("[data-gcs-res]").textContent = msg; this.q("[data-gcs-res]").className = "gcs-res " + (ok ? "okc" : "warnc"); this.log(ok ? "ok" : "warn", "GCS", msg); this.ev("gcs", { ok, verdict: ok ? "ok" : "warn", what: "GCS" });
  }
  /* ---------- wywiad SAMPLE ---------- */
  ask(k) {
    const v = this.vit, conscious = !(this.state === "arrest" || !this.perfused) && (v.gcs ? v.gcs.v : 5) >= 4;
    const src = v.sample || SAMPLE_COND[v.cond] || SAMPLE_DEF, a = src[k] || "–", who = conscious ? "Pacjent" : "Świadek";
    const li = document.createElement("li"); li.innerHTML = `<b>${k} – ${SAMPLE_Q.find(x => x[0] === k)[1]}</b><span>${who}: „${esc(a)}”</span>`; this.q("[data-p-ans]").prepend(li); this.ev("sample", { k });
  }
  /* ---------- drogi oddechowe ---------- */
  airway(k) {
    const v = this.vit, arrest = this.state === "arrest" || !this.perfused, conscious = !arrest && (v.gcs ? v.gcs.e + v.gcs.v + v.gcs.m : 15) > 8;
    if (k === "remove") { this.airwayDev = null; this.log("info", "Drogi oddechowe", "Usunięto przyrząd."); }
    else if (k === "check") {
      if (this.airwayDev === "ett_eso") { this.log("bad", "Rurka", "Brak CO₂ na kapnografii: rurka w przełyku! Usuń ją, wentyluj workiem i zaintubuj ponownie."); this.airwayDev = null; }
      else if (this.airwayDev === "ett") this.log("ok", "Rurka", "Fala CO₂ na kapnografii, szmer nad obiema płucami – rurka w tchawicy.");
      else this.log("info", "Rurka", "Nie ma rurki do sprawdzenia.");
    } else {
      if ((k === "opa" || k === "sga" || k === "ett") && conscious) { this.log("bad", AIRN[k], "Pacjent przytomny (zachowane odruchy) – nie zakładaj przyrządu, grozi wymiotami i skurczem krtani."); this.ev("airway", { k, verdict: "bad", what: AIRN[k] }); return; }
      if (k === "ett" && Math.random() < .25) { this.airwayDev = "ett_eso"; this.log("info", AIRN.ett, "Rurka założona. Sprawdź położenie (kapnografia, osłuchiwanie)."); }
      else { this.airwayDev = k; this.log(k === "bvm" && !arrest && v.rr >= 10 ? "warn" : "ok", AIRN[k], AIRMSG[k] + (k === "bvm" && !arrest && v.rr >= 10 ? " Pacjent oddycha wydolnie – wspomaganie zwykle niepotrzebne, wystarczy tlen." : "")); }
      if (v.airway === "snore" && ["tilt", "opa", "sga", "ett", "bvm"].includes(k)) v.airway = "open";
    }
    this.ev("airway", { k, dev: this.airwayDev, vent: this.ventilating || this.airwayDev === "ett_eso" });
    this.airStatus(); this.paint();
  }
  airStatus() { const el = this.q("[data-p-airst]"); if (el) el.innerHTML = `Teraz: <b>${this.airwayDev ? (this.airwayDev === "ett_eso" ? AIRN.ett : AIRN[this.airwayDev]) : "bez przyrządów"}</b>${this.ventilating ? " · wentylacja ok. 10/min" : ""}`; }
  setCpr(on) { this.cpr = on; this.paint(); }
  setPads(on) { this.pads = on; this.paint(); }
  setSedated(on) { this.sedated = on; this.paint(); }
  setO2(k, silent) {
    const prev = this.o2; this.o2 = k; this.q("[data-p-o2]").value = k; this.paint(); if (silent) return;
    if (k !== "none" && prev === "none" && this.vit.spo2 >= 94 && this.state !== "arrest") this.log("warn", "Tlen", `${O2[k][0]}: SpO₂ bez tlenu ${this.vit.spo2}%. Tlen podaje się przy niskiej saturacji (cel 94–98%); w zawale serca tylko poniżej 90%.`);
    else this.log("info", "Tlen", O2[k][0]);
    this.ev("o2", { k });
  }
  /* saturacja dąży do wartości docelowej po podaniu tlenu */
  tick() {
    if (this.state === "arrest" || !this.perfused || this.vit.spo2 == null) return;
    const apnoea = (this.vit.rr || 0) < 8, vent = this.ventilating ? (apnoea ? 14 : 2) : this.airwayDev === "ett_eso" ? -6 : 0;
    const target = Math.max(60, Math.min(99, this.vit.spo2 + O2[this.o2][1] * (this.vit.spo2 < 90 ? 1 : .5) * (apnoea && !this.ventilating ? .3 : 1) + vent));
    this.spo2Now += Math.sign(target - this.spo2Now) * Math.min(.6, Math.abs(target - this.spo2Now)); this.syncOx();
  }
  syncOx() {
    if (!this.device) return;
    const perf = !this.perfused || this.state === "arrest" ? "none" : this.vit.perf || "good";
    this.device.setOx({ probe: this.probe, spo2: Math.round(this.spo2Now * 10) / 10, perf });
  }
  act(id) {
    if (SITES[id]) { if (this.stetho.site === id) this.stopListen(); else this.listen(id); return; }
    if (id === "cuff") return this.measureBP();
    if (id === "tq") { if (!this.vit.bleeding) { this.log("warn", "Opaska uciskowa", "Brak krwawienia z kończyny – opaska niepotrzebna."); return; } this.tq = true; this.vit.condDone = true; this.log("ok", "Opaska uciskowa", "Założona powyżej rany, krwawienie zatrzymane. Zapisz godzinę założenia!"); this.ev("tq", { verdict: "ok", what: "opaska" }); this.paint(); return; }
    if (id === "ox") { this.probe = !this.probe; this.q("[data-p-ox]").textContent = this.probe ? "założony" : "zdjęty"; this.syncOx(); this.paint(); this.log("info", "Pulsoksymetr", this.probe ? "Czujnik założony na palec." : "Czujnik zdjęty."); return; }
    if (id === "glu") return this.measure("glu", 5, () => { const g = Math.round(this.vit.glu); this.q("[data-p-glu]").textContent = g < 20 ? "LO" : g; const low = g < 70, high = g > 250; this.log(low || high ? "warn" : "info", "Glikemia", `${g} mg/dl${low ? " – hipoglikemia: leczenie wg protokołu (np. glukoza 20% i.v.)." : high ? " – hiperglikemia." : " – prawidłowa."}`); this.ev("glu", { v: g }); });
    if (id === "temp") return this.measure("temp", 3, () => { const t = this.vit.temp; this.q("[data-p-temp]").textContent = num(t.toFixed(1)); this.log(t < 35 || t >= 38 ? "warn" : "info", "Temperatura", `${num(t.toFixed(1))} °C${t < 35 ? " – hipotermia." : t >= 38 ? " – gorączka." : ""}`); this.ev("temp", { v: t }); });
  }
  measure(kind, sec, done) {
    if (this.busy && this.busy[kind]) return; this.busy = this.busy || {}; this.busy[kind] = true; this.paint();
    const el = this.q(kind === "glu" ? "[data-p-glu]" : "[data-p-temp]"); let n = sec; el.textContent = `${n}…`;
    const iv = setInterval(() => { n--; if (n > 0) el.textContent = `${n}…`; }, 1000);
    setTimeout(() => { clearInterval(iv); this.busy[kind] = false; done(); this.paint(); }, sec * 1000);
  }
  measureBP() {
    if (this.cuffBusy) return; this.cuffBusy = true; this.paint();
    const v = this.vit, ok = this.perfused && this.state !== "arrest" && v.sbp;
    const res = ok ? { sys: Math.round(v.sbp + (Math.random() - .5) * 6), dia: Math.round(v.dia + (Math.random() - .5) * 4) } : null;
    this.q("[data-p-bp]").textContent = "pomiar…";
    if (this.device) this.device.runNibp(res);
    setTimeout(() => { this.cuffBusy = false; this.q("[data-p-bp]").textContent = res ? `${res.sys}/${res.dia}` : "brak"; this.paint();
      this.log(res ? (res.sys < 90 ? "warn" : "info") : "bad", "Ciśnienie", res ? `${res.sys}/${res.dia} mmHg${res.sys < 90 ? " – hipotensja." : ""}` : "Brak pomiaru: nie wyczuwasz tętna? Sprawdź oddech i tętno, rozważ RKO."); this.ev("bp", res || {}); }, 5000);
  }
  listen(id) {
    const s = SITES[id]; this.stetho.start(id); this.q("[data-p-stop]").disabled = false;
    const v = this.vit, what = s.kind === "heart" ? (!this.mechanical() || v.heart === "none" ? HEART.none : HEART[v.heart]) : (v.rr === 0 || v.lung === "none" || this.state === "arrest" ? LUNG.none : LUNG[v.lung]);
    this.q("[data-p-listen]").innerHTML = `<b>${esc(s.label)}</b> <span class="mut">· ${esc(s.sub)}</span>`;
    this.el.querySelectorAll("[data-hot]").forEach(b => b.classList.toggle("on", b.dataset.hot === id));
    this.lastHeard = what; this.ev("listen", { site: id }); this.paint(); setTimeout(() => this.sndState(), 300);
  }
  sndState() { const el = this.q("[data-p-snd]"); if (this.stetho.ac && this.stetho.ac.state !== "running") { el.textContent = "Przeglądarka zablokowała dźwięk. Dotknij jeszcze raz przycisku albo punktu na klatce."; el.classList.add("warnc"); } }
  stopListen() { this.stetho.stop(); this.q("[data-p-stop]").disabled = true; this.el.querySelectorAll("[data-hot]").forEach(b => b.classList.remove("on")); this.q("[data-p-listen]").textContent = "Kliknij punkt na klatce piersiowej, żeby osłuchać. Najlepiej w słuchawkach."; this.paint(); }
  /* wygląd: kolor skóry, oczy, oddech, sprzęt na pacjencie */
  paint() {
    const st = this.q("[data-p-stage]"); if (!st) return; const v = this.vit, arrest = this.state === "arrest" || !this.perfused;
    const cyan = !arrest && this.spo2Now < 88, pale = !arrest && v.perf === "poor";
    st.dataset.skin = arrest ? "arrest" : cyan ? "cyan" : pale ? "pale" : "ok";
    st.classList.toggle("eyes-closed", arrest || this.sedated || this.state === "unstable" && v.perf === "poor" && v.sbp < 80);
    st.style.setProperty("--rr", v.rr > 0 && !arrest ? `${(60 / v.rr).toFixed(2)}s` : "0s");
    st.classList.toggle("breathing", v.rr > 0 && !arrest); st.classList.toggle("cpr", !!this.cpr);
    st.classList.toggle("pads", !!this.pads); st.classList.toggle("ox-on", !!this.probe);
    st.classList.toggle("cuff-on", !!this.cuffBusy || this.q("[data-p-bp]").textContent !== "–"); st.classList.toggle("cuff-busy", !!this.cuffBusy);
    st.classList.toggle("glu-on", !!(this.busy && this.busy.glu)); st.classList.toggle("temp-on", !!(this.busy && this.busy.temp));
    st.dataset.o2 = this.o2; st.dataset.pupils = arrest ? "dilated" : v.pupils || "normal";
    st.classList.toggle("rash", !!v.rash); st.classList.toggle("bleed", !!v.bleeding && !this.tq); st.classList.toggle("tq-on", !!this.tq); st.classList.toggle("has-bleed", !!v.bleeding);
    st.classList.toggle("seizing", !!v.seizing && !arrest); st.classList.toggle("child", (v.kg || 75) < 40);
    st.dataset.air = this.airwayDev || "";
  }
}
window.Patient = Patient; window.PT = { LUNG, HEART, O2, AIRN, GCS };
})();
