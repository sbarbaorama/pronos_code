// Link "nuova scommessa" di BankBet: stesso formato di core/bankbet.py (url) e core/bolletta_mista.py.
import { nomeEsito } from "./sistema.js";
import { totalOdds, riepilogo, importo, arrotondaQuota, quotaPunto } from "./slip.js";

export const DEFAULT_URL = "https://sbarbaorama.github.io/bankbet/";
export const MAX_GAMBE = 20; // BankBet legge solo le prime 20

// Come urllib.parse.quote: lascia solo lettere, cifre e _.-~/
export function quote(s) {
  return encodeURIComponent(String(s))
    .replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())
    .replace(/%2F/g, "/");
}

export function buildUrl(params, base = DEFAULT_URL) {
  const clean = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== "");
  const qs = clean.map(([k, v]) => `${quote(k)}=${quote(v)}`).join("&");
  return (base || DEFAULT_URL).split("#")[0] + "#new?" + qs;
}

const dd = (n) => String(n).padStart(2, "0");
const unici = (a) => [...new Set(a.filter(Boolean))];

// Parametri per la multipla scelta nell'app; la quota totale resta vuota se manca una quota. Con una gamba sola BankBet
// ignora "legs": si manda una singola con mercato e scelta.
export function slipParams(legs, now = new Date(), puntata = null) {
  const total = totalOdds(legs), known = total !== null, r = riepilogo(legs), st = importo(puntata);
  const oggi = `${now.getFullYear()}-${dd(now.getMonth() + 1)}-${dd(now.getDate())}`;
  const sports = unici(legs.map((l) => l.sp));
  const note = [known ? "" : legs.length === 1 ? "quota da inserire" : "quota da inserire per qualche evento",
    st ? `puntata prevista ${st.toFixed(2).replace(".", ",")} €` : ""].filter(Boolean).join(" · ");
  const uno = legs.length === 1 ? legs[0] : null;
  return {
    src: "pronos",
    sport: sports.length === 1 && legs.every((l) => l.sp) ? sports[0] : "Misto",
    ev: uno ? uno.e : `Multipla ${dd(now.getDate())}/${dd(now.getMonth() + 1)} (${legs.length} eventi)`,
    comp: uno ? uno.l || "" : unici(legs.map((l) => l.m)).join(" + "),
    mkt: uno ? uno.m : "",
    sel: uno ? uno.s : "",
    odds: known ? quotaPunto(total) : "",
    stake: st ? st.toFixed(2) : "",
    prob: r.prob === null ? "" : String(Math.round(r.prob * 10) / 10),
    date: legs.map((l) => String(l.q || "").slice(0, 10)).filter(Boolean).sort()[0] || oggi,
    tags: uno ? "singola app" : "multipla app",
    note,
    legs: uno ? "" : JSON.stringify(legs.map((l) => ({ e: l.e, m: l.m, s: l.s, o: Number(l.o) > 1 ? arrotondaQuota(l.o) : 0, ...(sports.length > 1 && l.sp ? { sp: l.sp } : {}) }))),
  };
}

// Mercato e scelta di un pronostico del sistema con i nomi di BankBet, che dal risultato finale segna da solo gli esiti.
function sceltaSistema(m, id) {
  if (id[0] === "M") return { m: `Multi esiti ${id[1]}`, s: id.slice(3).replaceAll(" / ", "/") };
  if (id[0] === "T") return { m: "Multigol", s: nomeEsito(m, id) };
  if (id[0] === "C") return { m: "Corner", s: nomeEsito(m, id) };
  if (id === "GG" || id === "NG") return { m: "Goal/No goal", s: nomeEsito(m, id) };
  if (/^[OU]/.test(id)) return { m: "Over/Under", s: nomeEsito(m, id) };
  if (id === "P") return { m: "Pari/Dispari", s: "Pari" };
  return { m: id.length === 1 ? "1X2" : "Doppia chance", s: id }; // 1, X, 2, 1X, X2, 12
}
// Una bolletta del metodo girevole: gambe = [{m, id, quota, stimata}], n = numero della bolletta su tante, euro = puntata, prob = probabilita'.
export function girevoleParams(gambe, n, tante, euro, prob) {
  const legs = gambe.map(({ m, id, quota }) => { const x = sceltaSistema(m, id); return { e: m.partita, m: x.m, s: x.s, o: quota, q: m.quando, sp: "Calcio", l: m.lega }; });
  const p = slipParams(legs, new Date(), euro), giorno = p.date;
  return { ...p, book: "Sisal", ev: `Girevole ${giorno.slice(8, 10)}/${giorno.slice(5, 7)}, bolletta ${n} di ${tante}`, prob: String(Math.round(prob * 1000) / 10), tags: "girevole app",
    note: gambe.some((g) => g.stimata) ? "alcune quote sono stimate: correggile con quelle di Sisal" : "" };
}
// Parametri per un sistema: gambe = [{m, ids, quote}], cent = euro a colonna, stimata(m, id) = quota non del bookmaker, vincere = probabilita' di
// almeno una colonna. Una quota mancante parte come 0 e si scrive in BankBet.
export function sistemaParams(gambe, cent, { stimata = () => false, vincere = null, now = new Date() } = {}) {
  const giorno = gambe.map((g) => g.m.giorno).filter(Boolean).sort()[0] || `${now.getFullYear()}-${dd(now.getMonth() + 1)}-${dd(now.getDate())}`;
  return {
    src: "pronos", sport: "Calcio", book: "Sisal", mkt: "Sistema", tags: "sistema app", date: giorno,
    ev: `Sistema ${giorno.slice(8, 10)}/${giorno.slice(5, 7)} (${gambe.length} partite)`,
    comp: unici(gambe.map((g) => g.m.lega)).join(" + "),
    note: vincere === null ? "" : `probabilità di almeno una colonna ${Math.round(vincere * 100)}%`,
    col: String(cent),
    sis: JSON.stringify(gambe.map(({ m, ids, quote: q }) => ({ e: m.partita, q: m.quando.slice(0, 16),
      p: ids.map((id, k) => ({ ...sceltaSistema(m, id), o: q[k] > 1 ? q[k] : 0, ...(q[k] > 1 && stimata(m, id) ? { x: 1 } : {}) })) }))),
  };
}
// I pareggi in una scommessa sola: un sistema con una X per partita, in cui ogni colonna prende k partite (su = k); se le prende tutte la colonna e' una
// e diventa una multipla. gambe = [{m, quota, stimata}], euro = puntata di ogni colonna, vincere = probabilita' di almeno una colonna.
export function pareggiParams(gambe, euro, vincere, k = 2) {
  const nome = (giorno, come) => `Pareggi ${giorno.slice(8, 10)}/${giorno.slice(5, 7)} (${gambe.length} partite${come})`;
  if (k >= gambe.length) { const p = girevoleParams(gambe.map((g) => ({ ...g, id: "X" })), 1, 1, euro, vincere); return { ...p, ev: nome(p.date, " insieme"), tags: "pareggi app" }; }
  const p = sistemaParams(gambe.map(({ m, quota }) => ({ m, ids: ["X"], quote: [quota] })), euro, { stimata: (m) => gambe.find((g) => g.m === m).stimata });
  return { ...p, ev: nome(p.date, k === 2 ? " a coppie" : ` a gruppi di ${k}`), tags: "pareggi app", note: `probabilità di almeno una colonna ${Math.round(vincere * 100)}%`, su: String(k) };
}
// Una bolletta di soli multi esiti: con una scelta per partita e' una multipla, altrimenti un sistema. gambe come sistemaParams, euro = puntata o euro a colonna.
export function multiParams(gambe, euro, { stimata, vincere }) {
  if (gambe.some((g) => g.ids.length > 1)) { const p = sistemaParams(gambe, euro, { stimata, vincere }); return { ...p, ev: p.ev.replace(/^Sistema/, "Multi esiti"), tags: "multi esiti app" }; }
  const p = girevoleParams(gambe.map(({ m, ids, quote: q }) => ({ m, id: ids[0], quota: q[0], stimata: stimata(m, ids[0]) })), 1, 1, euro, vincere), g = p.date;
  return { ...p, ev: `Multi esiti ${g.slice(8, 10)}/${g.slice(5, 7)} (${gambe.length} partite)`, tags: "multi esiti app" };
}
// I risultati in set della pallavolo in una scommessa sola, come i pareggi. gambe = [{m, id: "3-0", quota, stimata}]: le quote non scritte
// partono vuote e si mettono in BankBet.
export function setParams(gambe, euro, vincere, k = 2) {
  const l = gambe.map((g) => ({ ...g, o: g.stimata ? 0 : g.quota })), giorno = l.map((g) => g.m.giorno).sort()[0];
  const ev = `Set pallavolo ${giorno.slice(8, 10)}/${giorno.slice(5, 7)} (${l.length} partite${k >= l.length ? " insieme" : k === 2 ? " a coppie" : ` a gruppi di ${k}`})`, tags = "set app";
  if (k >= l.length) return { ...slipParams(l.map(({ m, id, o }) => ({ e: m.partita, m: "Risultato esatto", s: id, o, q: m.quando, sp: "Pallavolo", l: m.lega })), new Date(), euro), ev, tags, prob: String(Math.round(vincere * 1000) / 10) };
  return { src: "pronos", sport: "Pallavolo", mkt: "Sistema", tags, date: giorno, ev, comp: unici(l.map((g) => g.m.lega)).join(" + "), note: `probabilità di almeno una colonna ${Math.round(vincere * 100)}%`,
    col: String(euro), sis: JSON.stringify(l.map(({ m, id, o }) => ({ e: m.partita, q: m.quando.slice(0, 16), p: [{ m: "Risultato esatto", s: id, o }] }))), su: String(k) };
}
