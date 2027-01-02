// Il tennis nell'app: i file che la VM scrive nella cartella tennis/ tradotti nelle scelte della multipla e nei pronostici dell'archivio.
import { quotaOra, giocabili, ordina, seiLinee } from "./tennis/calc.js";
import { torneoDi } from "./tennis/tornei.js";

export const FILE_TENNIS = "tennis/pronostici.json";
const secondi = (d) => Math.floor(d.getTime() / 1000);
// Ora italiana come negli altri report: «2027-01-02 18:30».
export const quandoTennis = (ts) => new Date(ts * 1000).toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 16);
const pct = (p) => Math.round(p * 1000) / 10;
export const totale = (che, [linea, lato]) => `${lato === "o" ? "Over" : "Under"} ${linea} ${che}`;
const MERCATO = { vince: "Testa a testa", set: "Totale set", game: "Totale game" };
const lega = (tour, t) => { const { nome, cat } = torneoDi(t, tour); return /^(CUP|FIN|SLAM)$/.test(cat) ? nome : `${tour} ${nome}${cat === "CH" ? " Challenger" : ""}`; };

// Le scelte di una partita: chi vince (con la quota vista), set e game (senza: la quota del bookmaker si scrive nella multipla).
const fabbrica = (p) => {
  const quando = quandoTennis(p.inizio), base = { sport: "Tennis", partita: `${p.gioca.nome} - ${p.contro.nome}`, quando, giorno: quando.slice(0, 10), lega: lega(p.tour, p.torneo) };
  return (che, selezione, prob, quota = null) => ({ ...base, che, mercato: MERCATO[che], selezione, prob: pct(prob), quota });
};
export function scelteDi(p) {
  const una = fabbrica(p);
  return [una("vince", p.gioca.nome, p.p, Math.round(quotaOra(p) * 100) / 100), ...["set", "game"].flatMap((che) => { const s = p.tot?.scelte?.[che]; return s ? [una(che, totale(che, s), s[2])] : []; })];
}
// Tutte le linee che si possono giocare su set o game, da un lato («o» over, «u» under).
export function lineeDi(p, che, lato) {
  const una = fabbrica(p), l = p.tot?.[che] ?? [];
  return (che === "game" ? seiLinee(l) : l).map(([n, q]) => ({ ...una(che, totale(che, [n, lato]), lato === "o" ? q : 1 - q), linea: n }));
}
export const daGiocare = (doc, adesso = new Date(), tour = "") => ordina(giocabili(doc, secondi(adesso), tour), "ora");

// I pronostici passati come un progetto di pronostici.json: cosi' archivio, tabelle ed esiti delle bollette salvate valgono anche qui.
const ESITO = { vinto: "won", perso: "lost", rimborsato: "void" };
// L'esito di tutte le linee dal punteggio («6-4 7-6»), solo se la partita e' finita davvero: serve alle bollette con una linea diversa da quella consigliata.
export function esitiLinee(punti) {
  const set = [...String(punti || "").matchAll(/(\d+)-(\d+)/g)].map((x) => [Number(x[1]), Number(x[2])]), finito = ([a, b]) => Math.max(a, b) >= 6 && (Math.abs(a - b) >= 2 || Math.max(a, b) === 7);
  const vinti = set.filter(([a, b]) => a > b).length, max = Math.max(vinti, set.length - vinti);
  if (!set.length || !set.every(finito) || max < 2 || max * 2 <= set.length) return [];
  const game = set.reduce((t, [a, b]) => t + a + b, 0), una = (che, n, tot, lato) => ({ mercato: MERCATO[che], selezione: totale(che, [n, lato]), esito: (tot > n) === (lato === "o") ? "won" : "lost" });
  return ["o", "u"].flatMap((lato) => [2.5, 3.5, 4.5].map((n) => una("set", n, set.length, lato)).concat(Array.from({ length: 50 }, (_, i) => una("game", i + 12.5, game, lato))));
}
export function progettoTennis(doc, { da = "", mese = "", linee = false } = {}) {
  const pronostici = (doc?.archivio?.righe || []).map((r) => {
    const quando = quandoTennis(r.inizio), una = (che, selezione, prob, quota, esito) => ({ chiave: che, mercato: MERCATO[che], selezione, prob: pct(prob), quota, esito: ESITO[esito] || null });
    return { tipo: "singola", sport: "Tennis", quando, giorno: quando.slice(0, 10), evento: `${r.gioca} - ${r.contro}`, comp: lega(r.tour, r.torneo), risultato: r.punti || "",
      scelte: [una("vince", r.gioca, r.p, r.quota, r.esito), ...["set", "game"].flatMap((che) => (r[che] ? [una(che, totale(che, r[che]), r[che][2], null, r[che][3])] : [])), ...(linee && ESITO[r.esito] && r.esito !== "rimborsato" ? esitiLinee(r.punti) : [])] };
  }).filter((x) => x.giorno >= da && x.giorno.startsWith(mese));
  return { pronostici };
}
export const conTennis = (doc, tennis, quali) => { const p = progettoTennis(tennis, quali); return p.pronostici.length ? { ...doc, progetti: { ...doc?.progetti, tennis: p } } : doc; };
