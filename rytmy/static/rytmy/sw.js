/* Service worker: aplikacja działa offline (quiz lokalnie, symulator, EKG od podstaw, atlas, leki, fiszki). */
const VER = "ekg-e06302657a";
const PRE = ["/", "/offline/", "/manifest.webmanifest", "/static/rytmy/app-dj.js", "/static/rytmy/atlas-core.js", "/static/rytmy/basics-body.js", "/static/rytmy/basics-heart.js", "/static/rytmy/basics-leads.js", "/static/rytmy/basics-patho.js", "/static/rytmy/basics-sim.js", "/static/rytmy/basics.js", "/static/rytmy/capno.js", "/static/rytmy/cases.js", "/static/rytmy/challenge.js", "/static/rytmy/clinical.js", "/static/rytmy/compare.js", "/static/rytmy/device.js", "/static/rytmy/drugs.js", "/static/rytmy/ekg.js", "/static/rytmy/ekran.js", "/static/rytmy/en-dict.js", "/static/rytmy/equip.js", "/static/rytmy/flash.js", "/static/rytmy/i18n.js", "/static/rytmy/icon-192.png", "/static/rytmy/icon-512.png", "/static/rytmy/instruktor.js", "/static/rytmy/judge.js", "/static/rytmy/leki.js", "/static/rytmy/path.js", "/static/rytmy/patient.js", "/static/rytmy/physio-body.js", "/static/rytmy/physio-sim.js", "/static/rytmy/physio-states.js", "/static/rytmy/physio.js", "/static/rytmy/pulse.js", "/static/rytmy/quiz-core.js", "/static/rytmy/research.js", "/static/rytmy/scenarios.js", "/static/rytmy/sim.js", "/static/rytmy/style.css", "/static/rytmy/syringe.js", "/static/rytmy/theme.js", "/static/rytmy/train.js", "/static/rytmy/triage.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => Promise.all(PRE.map(u => c.add(new Request(u, { credentials: "same-origin" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin/")) return;   // dane zawsze z sieci
  if (url.pathname.startsWith("/static/")) {   // pliki statyczne: najpierw pamięć podręczna
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(req, cp)); return res; })));
    return;
  }
  if (req.mode === "navigate") {   // strony: najpierw sieć, bez sieci kopia albo strona offline
    e.respondWith(fetch(req).then(res => { if (url.pathname === "/") { const cp = res.clone(); caches.open(VER).then(c => c.put("/", cp)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (["/", "/atlas/", "/symulator/", "/ekg/", "/fizjologia/", "/leki/", "/fiszki/", "/algorytmy/", "/trening/"].some(p => url.pathname === p) || url.pathname.startsWith("/atlas/") ? caches.match("/") : caches.match("/offline/")))));
  }
});
