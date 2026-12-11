// Tipi di scommessa da includere, sport per sport: {Calcio: ["1X2"], Pallavolo: ["Testa a testa"], Basket: []}.
// Sport assente = tutti i tipi; elenco vuoto = sport escluso. I nomi dei mercati si confrontano senza maiuscole.

const n = (s) => String(s ?? "").trim().toLowerCase();

export const ok = (tipi, r) => {
  const l = tipi?.[r.sport];
  return !Array.isArray(l) || l.some((m) => n(m) === n(r.mercato));
};
export const conTipi = (pool, tipi) => (tipi && Object.keys(tipi).length ? pool.filter((r) => ok(tipi, r)) : pool);

// Ordine fisso dei mercati (filtri e scheda della partita): prima l'esito, poi gol, corner, punti e set; gli altri in fondo.
export const ORDINE_MERCATI = ["1X2", "Testa a testa", "Vincente", "Doppia chance", "Over/Under", "Goal/No Goal", "Multigol", "Primo tempo", "Risultato esatto",
  "Corner", "Handicap", "Punti squadra", "Totale punti", "Handicap set", "Totale set"];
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
