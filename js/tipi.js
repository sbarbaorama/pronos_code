// Tipi di scommessa da includere, sport per sport: {Calcio: ["1X2"], Pallavolo: ["Testa a testa"], Basket: []}.
// Sport assente = tutti i tipi; elenco vuoto = sport escluso. I nomi dei mercati si confrontano senza maiuscole.

const n = (s) => String(s ?? "").trim().toLowerCase();

export const ok = (tipi, r) => {
  const l = tipi?.[r.sport];
  return !Array.isArray(l) || l.some((m) => n(m) === n(r.mercato));
};
// Mercati in prova: le proposte automatiche (consigli, bollette, Masaniello) li usano solo se si scelgono per nome.
export const IN_PROVA = ["cartellini"];
export const inProva = (r, tipi) => IN_PROVA.includes(n(r.mercato)) && !(Array.isArray(tipi?.[r.sport]) && ok(tipi, r));
export const conTipi = (pool, tipi) => (tipi && Object.keys(tipi).length ? pool.filter((r) => ok(tipi, r)) : pool);

// Ordine fisso dei mercati (filtri e scheda della partita): prima l'esito, poi gol, corner, punti e set; gli altri in fondo.
export const ORDINE_MERCATI = ["1X2", "Testa a testa", "Vincente", "Doppia chance", "Over/Under", "Goal/No Goal", "Multigol", "Squadra segna", "Combo", "Handicap gol", "Rimborso se pari", "Primo tempo", "Risultato esatto",
  ...[1, 2, 3, 4, 5].map((x) => `Multi esiti ${x}`),
  "Corner", "Cartellini", "Handicap", "Punti squadra", "Totale punti", "Handicap set", "Totale set", "Totale game"];
export const posMercato = (m) => { const i = ORDINE_MERCATI.findIndex((x) => n(x) === n(m)); return i < 0 ? 99 : i; };

// Mercati di ogni sport con il numero di scelte, nell'ordine fisso e poi dal piu' frequente: {Calcio: [["1X2", 40], ...]}.
export function mercatiPerSport(pool) {
  const per = new Map();
  for (const r of pool) {
    if (!r.sport || !r.mercato) continue;
    if (!per.has(r.sport)) per.set(r.sport, new Map());
    const m = per.get(r.sport);
    m.set(r.mercato, (m.get(r.mercato) || 0) + 1);
  }
  return Object.fromEntries([...per].map(([s, m]) => [s, [...m].sort((a, b) => posMercato(a[0]) - posMercato(b[0]) || b[1] - a[1] || a[0].localeCompare(b[0], "it"))]));
}

// Nuovi tipi dopo un clic: "tutti" o "nessuno" per lo sport, oppure un mercato acceso o spento. L'originale non cambia.
export function cambia(tipi, sport, cosa) {
  const { [sport]: cur, ...resto } = tipi || {};
  if (cosa === "tutti") return resto;
  if (cosa === "nessuno") return { ...resto, [sport]: [] };
  const l = Array.isArray(cur) ? cur : [];
  const nuova = l.some((m) => n(m) === n(cosa)) ? l.filter((m) => n(m) !== n(cosa)) : [...l, cosa];
  return nuova.length ? { ...resto, [sport]: nuova } : resto; // spento l'ultimo: si torna a tutti
}

// Testo breve: "Calcio: 1X2 · Pallavolo: Testa a testa · Basket escluso"; "" se non c'e' nessuna scelta.
export const descrivi = (tipi) => Object.entries(tipi || {}).map(([s, l]) => (l.length ? `${s}: ${l.join(", ")}` : `${s} escluso`)).join(" · ");

// --- esiti: dentro un mercato, quali selezioni tenere ---------------------------------------------------------
// {"Calcio|Over/Under": ["Over 2.5"], "Calcio|Corner": ["Under"]}: chiave assente = tutti gli esiti del mercato.
// L'esito e' la selezione resa confrontabile tra partite: il segno al posto del nome della squadra, Over/Under senza
// la linea dove la linea cambia da partita a partita (corner, punti del basket).
const squadre = (r) => String(r.partita ?? "").split(" - ").map((t) => t.trim());
const segno = (r, sel) => { const [c, o] = squadre(r); return sel === c ? "1 (casa)" : sel === o ? "2 (ospite)" : /^(x|pareggio)$/i.test(sel) ? "X (pareggio)" : null; };
const lato = (sel) => (/(^|\s)over\b/i.test(sel) ? "Over" : /(^|\s)under\b/i.test(sel) ? "Under" : null);
const handicap = (sel) => { const m = /\s([+-])\d/.exec(sel); return m ? (m[1] === "-" ? "Favorita (−)" : "Sfavorita (+)") : null; };
export function esitoDi(r) {
  const sel = String(r.selezione ?? "").trim(), m = n(r.mercato);
  if (!sel) return null;
  if (m === "1x2" || m === "testa a testa" || m === "vincente") return segno(r, sel) ?? sel;
  if (m === "corner" || m === "cartellini" || m === "totale punti" || m === "totale game" || m === "punti squadra") return lato(sel) ?? sel;
  if (m === "handicap") return handicap(sel) ?? sel;
  if (m === "handicap set") { const h = /([+-]\d+(?:\.\d+)?) set$/.exec(sel); return h ? `${h[1].startsWith("-") ? "Favorita" : "Sfavorita"} ${h[1]}` : sel; }
  return sel;
}
export const chiaveEsiti = (sport, mercato) => `${sport}|${mercato}`;
// esiti scelti di un mercato (chiave confrontata senza maiuscole), o undefined
export const esitiScelti = (esiti, sport, mercato) => { const k = n(chiaveEsiti(sport, mercato)); return Object.entries(esiti || {}).find(([x]) => n(x) === k)?.[1]; };
export const esitoOk = (esiti, r) => {
  const l = esitiScelti(esiti, r.sport, r.mercato);
  if (!Array.isArray(l) || !l.length) return true;
  const e = esitoDi(r);
  return e === null || l.some((x) => n(x) === n(e));
};

// Esiti di un mercato con il numero di scelte, dal piu' frequente: [["Over 2.5", 30], ...].
export function esitiDi(pool, sport, mercato) {
  const c = new Map();
  for (const r of pool) if (r.sport === sport && n(r.mercato) === n(mercato)) { const e = esitoDi(r); if (e !== null) c.set(e, (c.get(e) || 0) + 1); }
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "it", { numeric: true }));
}

// Nuovi esiti dopo un clic su un esito (acceso/spento) o su "tutti". L'originale non cambia.
export function cambiaEsito(esiti, sport, mercato, cosa) {
  const kk = n(chiaveEsiti(sport, mercato)), resto = Object.fromEntries(Object.entries(esiti || {}).filter(([x]) => n(x) !== kk));
  const k = Object.keys(esiti || {}).find((x) => n(x) === kk) ?? chiaveEsiti(sport, mercato), cur = esitiScelti(esiti, sport, mercato);
  if (cosa === "tutti") return resto;
  const l = Array.isArray(cur) ? cur : [];
  const nuova = l.some((x) => n(x) === n(cosa)) ? l.filter((x) => n(x) !== n(cosa)) : [...l, cosa];
  return nuova.length ? { ...resto, [k]: nuova } : resto;
}
export const descriviEsiti = (esiti) => Object.entries(esiti || {}).filter(([, l]) => l.length).map(([k, l]) => `${k.split("|")[1]}: ${l.join(", ")}`).join(" · ");
