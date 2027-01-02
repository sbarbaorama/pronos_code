// I piani Masaniello e i cicli con soldi veri dentro BankBet (bankbet.json): ogni giocata diventa una sua scommessa, con il conto scelto, e ogni
// piano una sua scheda. BankBet tiene la cassa e i risultati, qui si rileggono. I piani «per prova» non ci vanno. Funzioni pure.
// Si scrive come fa la VM quando chiude le scommesse: record con un id fisso e updatedAt, che BankBet unisce ai suoi (bankbet/js/store.js, merge).
import { slipParams } from "./bankbet.js";
import { scriviQuota } from "./slip.js";
import { profitto } from "./cassa.js";
import { conto, esitiGambe, esitoGiocata, nomeBase, senzaGiocata } from "./masaniello.js";
import { infoCiclo } from "./cicli.js";

const cent = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
export const idScommessa = (g) => `pr-${g.id}`;
export const idPiano = (p) => `pr-${p.id}`;
const vera = (p) => !p.prova;
const elenco = (doc, k) => (Array.isArray(doc?.[k]) ? doc[k] : []);
export const scommessaDi = (doc, g) => elenco(doc, "bets").find((b) => b.id === idScommessa(g)) || null;

const giorno = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const numero = (v) => String(v).replace(".", ",");

// La scommessa di una giocata, con i campi del modulo di BankBet; le selezioni sono quelle che la VM sa chiudere.
export function scommessa(p, g, ora = new Date()) {
  const s = slipParams(g.gambe, ora, g.euro), n = g.gambe.length, t = ora.getTime(), esito = g.x || "pending";
  return {
    id: idScommessa(g), createdAt: t, updatedAt: t, date: s.date, sport: s.sport, competition: s.comp, event: n > 1 ? `${p.nome} ${s.date.slice(8, 10)}/${s.date.slice(5, 7)} (${n} partite)` : s.ev,
    market: n > 1 ? "Multipla" : s.mkt, selection: n > 1 ? `${n} selezioni` : s.sel, bookmaker: p.conto || "", odds: g.o, stake: g.euro, prob: g.p || "", closingOdds: "",
    strategy: p.tipo === "ciclo" ? "cycle" : "masaniello", masanielloId: p.tipo === "ciclo" ? "" : idPiano(p), cycleId: p.tipo === "ciclo" ? idPiano(p) : "", confidence: "",
    status: esito, payout: "", settledDate: esito === "pending" ? "" : giorno(ora), tags: p.tipo === "ciclo" ? "ciclo app" : "masaniello app", notes: `piano ${p.nome}`, freebet: false,
    legs: n > 1 ? g.gambe.map((x) => ({ event: x.e, market: x.m, selection: x.s, odds: x.o || "", status: esito === "won" ? "won" : "pending", ref: "", ...(s.sport === "Misto" && x.sp ? { sport: x.sp } : {}) })) : [], sistema: null, source: "pronos", ref: "",
  };
}

// Le giocate dei piani «per prova» nella forma delle scommesse di BankBet, solo per la scheda Live: non si salvano da nessuna parte.
export const scommesseDiProva = (piani, indice = new Map()) => piani.filter((p) => p.prova && !p.chiuso).flatMap((p) => p.giocate.map((g) => {
  const b = scommessa(p, g), esiti = esitiGambe(g, indice), status = esitoGiocata(g, indice) || "pending";
  return { ...b, prova: true, bookmaker: p.nome, status, settledDate: status === "pending" ? "" : g.gambe.map((x) => String(x.q || "").slice(0, 10)).sort().at(-1),
    legs: b.legs.map((l, k) => ({ ...l, status: esiti[k] || "pending" })) };
}));

const quote = (p) => `quote da ${scriviQuota(p.qMin)} a ${scriviQuota(p.qMax)}`;
const dettaglio = (p) => (p.variante === "obiettivo" ? `fino a ${numero(p.arrivo)} €` : `${p.passi} vincite di fila${p.variante === "ritiro" ? `, ritiro dopo ${p.ritiro}` : p.variante === "parte" ? `, ${numero(p.parte)}% dell'utile da parte` : ""}`);
const descrizione = (p) => (p.tipo === "ciclo" ? `${infoCiclo(p)[0]}, ${p.ciclo === "ladder" ? `base ${numero(p.base)} €, ${dettaglio(p)}` : `unità ${numero(p.base)} €`}`
  : p.tipo === "cassetti" ? `${p.tipi.length} cassetti, ${p.ck} prese su ${p.cn} ciascuno` : `${nomeBase(p)}, ${p.k} prese su ${p.n}`) + `, ${quote(p)}`;
// La scheda del piano: capital = soldi versati; il resto BankBet lo calcola dalle scommesse collegate.
function scheda(p, indice) {
  const k = conto(p, indice), s = { id: idPiano(p), da: "pronos", name: p.nome, descr: descrizione(p), conto: p.conto || "", capital: k.versato, stato: k.finito ? (k.cassetti.length > 1 ? "finito" : k.cassetti[0].stato) : "", closed: !!p.chiuso };
  // type, base e budget servono alle versioni di BankBet che non conoscono i piani di Pronos
  return p.tipo === "ciclo" ? { ...s, type: p.ciclo, base: p.base, budget: k.versato } : s;
}
const uguale = (a, b) => Object.keys(b).every((k) => a[k] === b[k]);

// Porta in BankBet tutto quello che manca dei piani veri. Rifarlo non aggiunge niente: torna lo stesso documento se e' gia' a posto.
export function allinea(doc, piani, indice = new Map(), ora = new Date()) {
  const via = doc?.deleted || {}, t = ora.getTime();
  const bets = [...elenco(doc, "bets")], ids = new Set(bets.map((b) => b.id)), out = { masaniello: [...elenco(doc, "masaniello")], cycles: [...elenco(doc, "cycles")] };
  let nuovo = false;
  for (const p of piani.filter(vera)) {
    for (const g of p.giocate) if (!ids.has(idScommessa(g)) && !via[idScommessa(g)]) { bets.push(scommessa(p, g, ora)); nuovo = true; }
    const l = out[p.tipo === "ciclo" ? "cycles" : "masaniello"], s = scheda(p, indice), i = l.findIndex((x) => x.id === s.id);
    if (via[s.id] || (i >= 0 && uguale(l[i], s))) continue;
    if (i >= 0) l[i] = { ...l[i], ...s, updatedAt: t }; else l.push({ ...s, createdAt: t, updatedAt: t });
    nuovo = true;
  }
  return nuovo ? { version: 1, transactions: [], deleted: {}, ...doc, bets, ...out } : doc;
}

const suScommessa = (doc, g, fn) => ({ ...doc, bets: elenco(doc, "bets").map((b) => (b.id === idScommessa(g) ? fn(b) : b)) });
// Un esito segnato a mano in Pronos; "" = torna in corso, e lo chiudera' la VM.
export const segnaScommessa = (doc, g, esito, ora = new Date()) => suScommessa(doc, g, (b) => ({ ...b, status: esito || "pending", payout: "", settledDate: esito ? b.settledDate || giorno(ora) : "", updatedAt: ora.getTime(),
  legs: (b.legs || []).map((l) => ({ ...l, status: esito === "won" ? "won" : esito === "void" ? "void" : "pending" })) }));
export const togliScommessa = (doc, g, ora = new Date()) => ({ ...doc, bets: elenco(doc, "bets").filter((b) => b.id !== idScommessa(g)), deleted: { ...doc?.deleted, [idScommessa(g)]: ora.getTime() } });

// I risultati come li tiene BankBet: esito, puntata, quota e incasso veri. Una scommessa eliminata la' sparisce anche dal piano.
// u = guadagno in euro, solo quando non e' quello che viene da puntata e quota (incasso scritto a mano, cashout, mezza vincita).
export function daBankbet(piani, doc) {
  if (!doc) return piani;
  const per = new Map(elenco(doc, "bets").map((b) => [b.id, b])), via = doc.deleted || {};
  let nuovo = false;
  const l = piani.map((p) => {
    if (!vera(p)) return p;
    let q = p;
    for (const g of p.giocate) {
      const b = per.get(idScommessa(g));
      if (!b) { if (via[idScommessa(g)]) q = senzaGiocata(q, g.id); continue; }
      const { x, u, ...resto } = g, st = b.status || "pending", n = { ...resto, euro: Number(b.stake) || g.euro, o: Number(b.odds) > 1 ? Number(b.odds) : g.o };
      if (st !== "pending") {
        const utile = cent(profitto(b)), solito = { won: cent(n.euro * (n.o - 1)), lost: -n.euro, void: 0 }[st];
        n.x = solito === undefined ? (utile > 0 ? "won" : utile < 0 ? "lost" : "void") : st;
        if (utile !== solito) n.u = utile;
      }
      if (["euro", "o", "x", "u"].some((k) => n[k] !== g[k])) q = { ...q, giocate: q.giocate.map((y) => (y.id === g.id ? n : y)) };
    }
    if (q !== p) nuovo = true;
    return q;
  });
  return nuovo ? l : piani;
}
