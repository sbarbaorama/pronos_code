// Pareggi a coppie: la X delle partite con il pareggio piu' probabile, giocata in tutte le coppie possibili (4 partite = 6 doppie).
// Funzioni pure, usate da js/ui/pareggi.js e js/multiesiti.js. Le partite sono quelle di partiteSistema() in js/sistema.js.
// Su 493 partite chiuse dal 12 al 28 dicembre 2026: con la X almeno al 28% (119 partite) i pareggi previsti erano il 30%, usciti il 35%.
export const QUANTI = [3, 4, 5];
export const X_MIN = 0.28; // da qui in su una partita e' adatta alla scheda
export const X_PROBABILE = 0.3; // da qui in su i multi esiti seguono il pareggio
export const pX = (m) => m.es.X.p;
export const pareggioProbabile = (m) => Boolean(m.unica) && pX(m) >= X_PROBABILE;

// La stessa probabilita' secondo le quote Bet365, tolto il margine; null se ne manca una.
export function pXBook(m) {
  const q = ["1", "X", "2"].map((s) => m.es[s]?.q);
  return q.every((x) => x > 1) ? 1 / q[1] / q.reduce((a, x) => a + 1 / x, 0) : null;
}
// Le partite con tutte le quote, dalla X piu' probabile; quelle sotto X_MIN si possono aggiungere solo a mano.
export const perX = (partite) => partite.filter((m) => m.unica && m.es.X.q > 1).sort((a, b) => pX(b) - pX(a) || b.es.X.q - a.es.X.q);
export const adattaX = (m) => pX(m) >= X_MIN;

// Le coppie: [[0, 1], [0, 2], ...], indici delle partite.
export const coppie = (n) => Array.from({ length: n }, (_, a) => Array.from({ length: n - a - 1 }, (__, k) => [a, a + k + 1])).flat();

// I conti. gambe = [{m, quota}], euro = puntata di ogni coppia. Le partite sono indipendenti: si contano tutti i casi (pareggio si' o no).
// con = {2: [min, max], 3: [min, max]}, quanto si incassa con 2 o 3 pareggi; torna = quanto rientra in media per ogni euro giocato,
// tornaBook = lo stesso con le probabilita' di Bet365.
export function contiPareggi(gambe, euro) {
  const n = gambe.length, l = coppie(n), spesa = l.length * euro, con = {};
  let vincere = 0, riprendere = 0, torna = 0, max = 0;
  for (let caso = 0; caso < 2 ** n; caso++) {
    const x = gambe.map((_, k) => Boolean((caso >> k) & 1)), quanti = x.filter(Boolean).length;
    const p = gambe.reduce((a, g, k) => a * (x[k] ? pX(g.m) : 1 - pX(g.m)), 1);
    const incasso = l.reduce((a, [i, j]) => a + (x[i] && x[j] ? gambe[i].quota * gambe[j].quota : 0), 0) * euro;
    if (quanti >= 2) { vincere += p; con[quanti] = con[quanti] ? [Math.min(con[quanti][0], incasso), Math.max(con[quanti][1], incasso)] : [incasso, incasso]; }
    if (l.length && incasso >= spesa - 1e-9) riprendere += p;
    torna += p * incasso;
    max = Math.max(max, incasso);
  }
  const book = gambe.map((g) => pXBook(g.m)), noto = l.length && !book.includes(null);
  const tornaBook = noto ? l.reduce((a, [i, j]) => a + book[i] * gambe[i].quota * book[j] * gambe[j].quota, 0) / l.length : null;
  return { tornaBook, coppie: l, spesa, vincere, riprendere, max, con, torna: spesa ? torna / spesa : null };
}
// Testo da copiare: le partite e le coppie.
export const testoPareggi = (gambe) => `Pareggi (X), tutte le coppie:\n${gambe.map((g) => `${g.m.partita}: X`).join("\n")}`;
