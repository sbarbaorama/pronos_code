// Service worker: l'app si apre anche offline e si aggiorna da sola (prima la rete, poi la cache).
// Le risposte di GitHub non passano di qui; l'ultimo feed sta in "pronos-code-dati", scritto da js/cache.js.
// Il prefisso e' solo di questa app: sullo stesso dominio ce ne sono altre, con le loro cache.
const PREFISSO = "pronos-code-";
const CACHE = `${PREFISSO}v147`;
const DATI = `${PREFISSO}dati`;
const SHELL = ["./", "index.html", "css/app.css", "css/tennis.css", "js/app.js", "js/tema.js", "js/model.js", "js/repo.js", "js/slip.js", "js/bankbet.js", "js/apri.js",
  "js/builder.js", "js/classifiche.js", "js/alias.js", "js/dati.js", "js/salvate.js", "js/cache.js", "js/preferiti.js", "js/consenso.js",
  "js/auto.js", "js/larghezze.js", "js/tipi.js", "js/oggi.js", "js/strategia.js", "js/abbina.js", "js/bandiere.js", "js/tutte.js", "js/meteo.js", "js/commento.js", "js/analisi.js", "js/esperienza.js", "js/statistiche.js", "js/live.js", "js/segui.js", "js/arbitri.js", "js/ui/arbitro.js", "js/mercati.js", "js/linee.js", "js/favorite.js", "js/sistema.js", "js/girevole.js", "js/multiesiti.js", "js/pareggi.js", "js/set.js", "js/cassa.js", "js/combinate.js", "js/masaniello.js", "js/cicli.js", "js/registro.js", "js/ui/tutte.js", "js/ui/meteo.js", "js/ui/colonne.js", "js/ui/strategia.js", "js/storico.js", "js/archivio.js", "js/ui/archivio.js", "js/ui/base.js", "js/ui/multipla.js", "js/ui/sezione.js", "js/ui/costruttore.js", "js/ui/sistema.js", "js/ui/girevole.js", "js/ui/multiesiti.js", "js/ui/pareggi.js", "js/ui/set.js", "js/ui/cassa.js", "js/ui/combinate.js", "js/ui/masaniello.js", "js/ui/live.js", "js/ui/segui.js", "js/bankbet/live.js", "js/bankbet/diretta.js", "js/bankbet/calc.js", "js/bankbet/sistema.js", "js/ui/classifiche.js",
  "js/ui/pagine.js", "js/menu.js", "js/tennis.js", "js/tennis/calc.js", "js/tennis/tornei.js", "js/tennis/foto.js", "js/tennis/pagine.js", "js/ui/tennis.js", "js/loghi.js", "js/maglia.js", "js/ui/logo.js", "js/ui/squadre.js", "js/leghe.js", "js/ui/leghe.js", "manifest.webmanifest", "icons/icon-64.png", "icons/icon-192.png",
  "img/pallone-calcio.webp", "img/pallone-basket.webp", "img/pallone-volley.webp", "img/pallone-tennis.webp", "img/scena-calcio.webp", "img/scena-basket.webp", "img/scena-volley.webp", "img/scena-tennis.webp",
  "fonts/archivo-latin.woff2", "fonts/archivo-latin-ext.woff2", "fonts/archivo-narrow-latin.woff2", "fonts/archivo-narrow-latin-ext.woff2", "fonts/twemoji-flags.woff2"];
// Le icone grandi (512, apple-touch) le scarica il sistema quando installa l'app: non serve rifarlo a ogni versione.

// "reload" salta la cache HTTP del browser: GitHub Pages tiene i file 10 minuti e si mescolerebbero due versioni.
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFISSO) && k !== CACHE && k !== DATI).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function rispondi(req) {
  const naviga = req.mode === "navigate";
  try {
    const r = await fetch(naviga ? req : new Request(req, { cache: "no-cache" }));
    if (r.ok) {
      const copia = r.clone();
      caches.open(CACHE).then((c) => c.put(naviga ? "./" : req, copia)).catch(() => {});
    }
    return r;
  } catch {
    const c = await caches.open(CACHE);
    return (await c.match(naviga ? "./" : req, { ignoreSearch: true })) || (naviga && (await c.match("index.html"))) || Response.error();
  }
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "GET" && url.origin === self.location.origin) e.respondWith(rispondi(e.request));
});
