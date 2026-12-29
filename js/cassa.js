// Puntata consigliata in Crea bolletta, conto per conto. I conti sono quelli di BankBet (bankbet.json, qui solo letto): ne ha uno ogni
// bookmaker con almeno un movimento, qualunque sia il nome. Funzioni pure.
// Percentuale fissa del saldo, meta' se probabilita' x quota e' sotto 1. Niente Kelly: sullo storico fino al 29/12/2026, 727 pronostici di calcio
// con probabilita' x quota fra 1 e 1,25 avrebbero portato 100 euro a 69 con Kelly pieno e a 97 con l'1% fisso.
import { MIN_BOLLETTA } from "./girevole.js";
import { MIN_SISTEMA } from "./sistema.js";

export const FILE_BANKBET = "bankbet.json";
export const PERCENTUALI = [0.5, 1, 2, 3];
export const TETTI = [3, 5, 10, 15];
export const REGOLE = { perc: 1, tetto: 5 }; // % del saldo per giocata e per giorno
const SOLA = 0.1; // se il minimo del bookmaker supera il tetto del giorno, e' ammesso come unica giocata fino a questa parte del saldo

const chiave = (s) => String(s ?? "").trim().toLowerCase();
const cent = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// Quanto entra o esce da una scommessa chiusa, come betProfit di bankbet/js/calc.js.
const colonneVinte = (s) => {
  const n = s.partite.length, t = Math.trunc(Number(s.taglia) || 0), k = t >= 1 && t < n ? t : n, somme = [1, ...Array(k).fill(0)];
  for (const p of s.partite) {
    const v = p.esiti.reduce((a, e) => a + (e.status === "won" ? Number(e.odds) || 0 : e.status === "void" ? 1 : 0), 0);
    for (let i = k; i > 0; i--) somme[i] += somme[i - 1] * v;
  }
  return somme[k] * (Number(s.colonna) || 0);
};
export function profitto(b) {
  const s = Number(b.stake) || 0, o = Number(b.odds) || 0, st = b.status, costo = b.freebet ? 0 : s, scritta = b.payout !== "" && b.payout != null && Number(b.payout) >= 0;
  if ((st === "won" || st === "half_won") && scritta) return Number(b.payout) - costo;
  if (st === "won") return b.sistema?.partite?.length ? colonneVinte(b.sistema) - s : s * (o - 1);
  if (st === "half_won") return (s / 2) * (o - 1);
  if (st === "cashout") return (Number(b.payout) || 0) - costo;
  return st === "lost" ? -costo : st === "half_lost" ? -costo / 2 : 0;
}
const isoGiorno = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// [{nome, saldo, inGioco, disponibile, oggi}], dal saldo piu' alto; oggi = quanto si e' puntato con le scommesse registrate oggi.
export function contiCassa(doc, adesso = new Date()) {
  const m = new Map(), oggi = isoGiorno(adesso);
  const conto = (nome) => { const k = chiave(nome); if (!m.has(k)) m.set(k, { nome: String(nome ?? "").trim(), saldo: 0, inGioco: 0, oggi: 0, mosso: false }); return m.get(k); };
  const muovi = (nome, v) => { const c = conto(nome); c.saldo += v; c.mosso = true; };
  for (const t of doc?.transactions || []) {
    const v = Number(t.amount) || 0;
    if (t.type === "transfer") { muovi(t.from, -v); muovi(t.to, v); } else muovi(t.bookmaker, t.type === "withdrawal" ? -v : v);
  }
  for (const b of doc?.bets || []) {
    const c = conto(b.bookmaker), s = b.freebet ? 0 : Number(b.stake) || 0;
    if (!b.status || b.status === "pending") c.inGioco += s; else c.saldo += profitto(b);
    if ((b.createdAt ? isoGiorno(new Date(b.createdAt)) : b.date) === oggi) c.oggi += s;
  }
  return [...m.values()].filter((c) => c.mosso && c.nome).map(({ mosso, ...c }) => ({ ...c, saldo: cent(c.saldo), inGioco: cent(c.inGioco), oggi: cent(c.oggi), disponibile: cent(c.saldo - c.inGioco) }))
    .sort((a, b) => b.saldo - a.saldo);
}

// Il minimo di una scommessa, dove lo si conosce (Sisal); per gli altri un centesimo.
export const minimoDi = (nome, sistema) => (chiave(nome) === "sisal" ? (sistema ? MIN_SISTEMA : MIN_BOLLETTA) : 0.01);

// Quanto puntare con un conto. pezzi = in quante parti uguali si divide la spesa (colonne o bollette); separate = i pezzi sono bollette diverse, ognuna
// con la sua percentuale e il suo minimo (altrimenti valgono per tutta la spesa); resa = probabilita' x quota, null se non si sa.
// {pezzo, spesa, motivo: "", "minimo" (alzata al minimo del bookmaker), "tetto", "piccolo" (minimo troppo alto per il conto), "vuoto"}; spesa 0 = non giocare.
export function consiglia(conto, { pezzi = 1, separate = 0, sistema = false, resa = null, regole = REGOLE } = {}) {
  const niente = (motivo) => ({ pezzo: 0, spesa: 0, motivo }), { saldo, disponibile, oggi } = conto;
  if (!(saldo > 0) || !(disponibile > 0)) return niente("vuoto");
  const volte = separate || 1, tetto = (saldo * regole.tetto) / 100, minimo = minimoDi(conto.nome, sistema) * volte;
  const voluta = (saldo * regole.perc * volte) / 100 / (resa !== null && resa >= 1 ? 1 : 2);
  const inBasso = Math.floor((voluta / pezzi) * 100 + 1e-6) / 100, pezzoMin = Math.ceil((minimo / pezzi) * 100 - 1e-6) / 100;
  let pezzo = Math.max(inBasso, pezzoMin), spesa = cent(pezzo * pezzi), motivo = pezzoMin > inBasso ? "minimo" : "";
  const resto = tetto - oggi;
  if (spesa > resto + 1e-9) {
    const ridotto = Math.floor((resto / pezzi) * 100 + 1e-6) / 100;
    if (ridotto >= pezzoMin) { pezzo = ridotto; spesa = cent(pezzo * pezzi); motivo = "tetto"; }
    else if (oggi > 0) return niente("tetto");
    else { pezzo = pezzoMin; spesa = cent(pezzo * pezzi); motivo = "minimo"; if (minimo > saldo * SOLA + 1e-9) return niente("piccolo"); }
  }
  return spesa > disponibile + 1e-9 ? niente("vuoto") : { pezzo, spesa, motivo };
}
