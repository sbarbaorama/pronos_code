// Il tennis nell'app: i file che la VM scrive nella cartella tennis/ tradotti nelle scelte della multipla e nei pronostici dell'archivio.
import { quotaOra, giocabili, ordina } from "./tennis/calc.js";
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
export function scelteDi(p) {
  const quando = quandoTennis(p.inizio), base = { sport: "Tennis", partita: `${p.gioca.nome} - ${p.contro.nome}`, quando, giorno: quando.slice(0, 10), lega: lega(p.tour, p.torneo) };
  const una = (che, selezione, prob, quota = null) => ({ ...base, che, mercato: MERCATO[che], selezione, prob: pct(prob), quota });
  return [una("vince", p.gioca.nome, p.p, Math.round(quotaOra(p) * 100) / 100), ...["set", "game"].flatMap((che) => { const s = p.tot?.scelte?.[che]; return s ? [una(che, totale(che, s), s[2])] : []; })];
}
export const daGiocare = (doc, adesso = new Date(), tour = "") => ordina(giocabili(doc, secondi(adesso), tour), "ora");

// I pronostici passati come un progetto di pronostici.json: cosi' archivio, tabelle ed esiti delle bollette salvate valgono anche qui.
const ESITO = { vinto: "won", perso: "lost", rimborsato: "void" };
export function progettoTennis(doc, { da = "", mese = "" } = {}) {
  const pronostici = (doc?.archivio?.righe || []).map((r) => {
    const quando = quandoTennis(r.inizio), una = (che, selezione, prob, quota, esito) => ({ chiave: che, mercato: MERCATO[che], selezione, prob: pct(prob), quota, esito: ESITO[esito] || null });
    return { tipo: "singola", sport: "Tennis", quando, giorno: quando.slice(0, 10), evento: `${r.gioca} - ${r.contro}`, comp: lega(r.tour, r.torneo), risultato: r.punti || "",
      scelte: [una("vince", r.gioca, r.p, r.quota, r.esito), ...["set", "game"].flatMap((che) => (r[che] ? [una(che, totale(che, r[che]), r[che][2], null, r[che][3])] : []))] };
  }).filter((x) => x.giorno >= da && x.giorno.startsWith(mese));
  return { pronostici };
}
export const conTennis = (doc, tennis, quali) => { const p = progettoTennis(tennis, quali); return p.pronostici.length ? { ...doc, progetti: { ...doc?.progetti, tennis: p } } : doc; };
