// Pareggi a girare: la X delle partite con il pareggio piu' probabile, in tutti i gruppi possibili di 2, 3, 4 o 5 partite (4 partite a coppie = 6 colonne).
// Funzioni pure, usate da js/ui/pareggi.js e js/multiesiti.js. Le partite sono quelle di partiteSistema() in js/sistema.js.
// Su 493 partite chiuse dal 12 al 28 dicembre 2026: con la X almeno al 28% (119 partite) i pareggi previsti erano il 30%, usciti il 35%.
export const QUANTI = [3, 4, 5, 6, 7, 8]; // partite
export const PER_COLONNA = [2, 3, 4, 5];
export const X_MIN = 0.28; // da qui in su una partita e' adatta alla scheda
export const X_PROBABILE = 0.3; // da qui in su i multi esiti seguono il pareggio
export const pX = (m) => m.es.X.p;
export const pareggioProbabile = (m) => Boolean(m.unica) && pX(m) >= X_PROBABILE;

// La stessa probabilita' secondo le quote Bet365, tolto il margine; null se ne manca una.
export function pXBook(m) {
  const q = ["1", "X", "2"].map((s) => m.es?.[s]?.q);
  return q.every((x) => x > 1) ? 1 / q[1] / q.reduce((a, x) => a + 1 / x, 0) : null;
}
// Le partite con tutte le quote, dalla X piu' probabile; quelle sotto X_MIN si possono aggiungere solo a mano.
export const perX = (partite) => partite.filter((m) => m.unica && m.es.X.q > 1).sort((a, b) => pX(b) - pX(a) || b.es.X.q - a.es.X.q);
export const adattaX = (m) => pX(m) >= X_MIN;

// Le colonne: tutti i gruppi di k fra n partite, come indici. gruppi(3, 2) = [[0, 1], [0, 2], [1, 2]].
export function gruppi(n, k, da = 0) {
  if (!k) return [[]];
  return Array.from({ length: Math.max(0, n - da) }, (_, i) => da + i).flatMap((a) => gruppi(n, k - 1, a + 1).map((g) => [a, ...g]));
}
export const nomeGruppi = (k) => (k === 2 ? "coppie" : `gruppi di ${k}`);

// I conti. gambe = [{m, quota}], euro = puntata di ogni colonna, k = partite in ogni colonna. Le partite sono indipendenti: si contano tutti i
// casi (pareggio si' o no). con = {2: {min, max, p}, 3: ...}, quanto si incassa con quel numero di pareggi e quanto e' probabile che escano;
// gambe con p (js/set.js): vale quella al posto della X. torna = quanto rientra in media per ogni euro giocato, tornaBook = lo stesso con le probabilita' di Bet365.
export function contiPareggi(gambe, euro, k = 2) {
  const prob = (g) => g.p ?? pX(g.m);
  const n = gambe.length, l = n < 2 ? [] : gruppi(n, k), spesa = l.length * euro, con = {};
  const quota = l.map((c) => c.reduce((a, i) => a * gambe[i].quota, 1)), maschera = l.map((c) => c.reduce((a, i) => a | (1 << i), 0));
  let vincere = 0, riprendere = 0, torna = 0, max = 0;
  for (let caso = 0; caso < 2 ** n; caso++) {
    const quanti = gambe.filter((_, i) => (caso >> i) & 1).length, p = gambe.reduce((a, g, i) => a * ((caso >> i) & 1 ? prob(g) : 1 - prob(g)), 1);
    const incasso = maschera.reduce((a, x, i) => a + ((caso & x) === x ? quota[i] : 0), 0) * euro;
    if (l.length && quanti >= k) { vincere += p; const c = con[quanti]; con[quanti] = c ? { min: Math.min(c.min, incasso), max: Math.max(c.max, incasso), p: c.p + p } : { min: incasso, max: incasso, p }; }
    if (l.length && incasso >= spesa - 1e-9) riprendere += p;
    torna += p * incasso;
    max = Math.max(max, incasso);
  }
  const book = gambe.map((g) => pXBook(g.m)), noto = l.length && !book.includes(null);
  const tornaBook = noto ? l.reduce((a, c, i) => a + c.reduce((b, j) => b * book[j], quota[i]), 0) / l.length : null;
  return { tornaBook, colonne: l, spesa, vincere, riprendere, max, con, torna: spesa ? torna / spesa : null };
}
// Testo da copiare: le partite e come si giocano.
export const testoPareggi = (gambe, k = 2) => `Pareggi (X), ${k >= gambe.length ? "tutti insieme" : k === 2 ? "tutte le coppie" : `tutti i gruppi di ${k}`}:\n${gambe.map((g) => `${g.m.partita}: X`).join("\n")}`;
