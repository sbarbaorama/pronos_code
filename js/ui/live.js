// Scheda Live: le partite delle scommesse di BankBet (bankbet.json) in diretta. La pagina e' quella di BankBet, copiata uguale in
// js/bankbet/ (diretta, live, calc, sistema): qui ci sono solo i collegamenti con questa app. Le modifiche si fanno in bankbet/js e si ricopiano.
import { $, esc, state, repo, fmtN, fmtEuro, vuoto, scheletro } from "./base.js";
import * as LV from "../bankbet/live.js";
import { daSeguire } from "../bankbet/diretta.js";
import { scommesseDiProva } from "../registro.js";

// Le scommesse vere, da BankBet, e le giocate dei piani di prova, che stanno solo qui.
const scommesse = () => [...(state.cassa?.bets || []).filter((b) => !state.cassa.deleted?.[b.id]), ...scommesseDiProva(state.masaniello, state.indiceEsiti)];
const pronta = () => !!state.cassa || state.masaniello.length > 0;
// Quante giocate aperte ci sono per oggi, per il richiamo nella pagina Oggi.
export const daSeguireOggi = () => daSeguire(scommesse()).filter(({ b, domani }) => !domani && (!b.status || b.status === "pending")).length;

// L'orario di una partita dai pronostici della VM: serve a distinguere partite con nomi simili.
let orari = { pron: null, partite: null, per: new Map() };
const chiave = (e) => String(e ?? "").trim().toLowerCase().replace(/\s+/g, " ");
function orario(evento, giorno) {
  if (orari.pron !== state.pron || orari.partite !== state.partiteTutte) {
    orari = { pron: state.pron, partite: state.partiteTutte, per: new Map() };
    const metti = (e, q) => { if (!e || !/\d\d:\d\d/.test(q || "")) return; const k = chiave(e); if (!orari.per.has(k)) orari.per.set(k, new Set()); orari.per.get(k).add(String(q).slice(0, 16).replace("T", " ")); };
    for (const p of state.partiteTutte) metti(p.partita, p.quando);
    for (const pr of Object.values(state.pron?.progetti || {})) for (const it of pr?.pronostici || []) { metti(it.evento, it.quando); for (const s of it.selezioni || []) metti(s.evento, s.quando); }
  }
  return [...(orari.per.get(chiave(evento)) || [])].filter((q) => q.slice(0, 10) >= giorno).sort()[0] || "";
}

const attiva = () => state.vista === "live";
LV.init({
  esc, money: fmtEuro, fmtOdds: (v) => fmtN(v), getBets: scommesse, orario, contoSeg: () => "", statuses: { half_won: "Mezza vinta", half_lost: "Mezza persa", cashout: "Cashout" },
  chiusura: "Qui niente viene salvato: le scommesse e i loro esiti stanno in BankBet, le giocate di prova in Masaniello.",
  leggiFile: async (nome) => (repo().ready ? (await repo().getJson(nome))?.data ?? null : undefined),
  isActive: attiva, rerender: () => renderLive(),
});

export function renderLive() {
  if (pronta()) LV.render($("v-live"));
  else $("v-live").innerHTML = state.caricamento ? scheletro(6) : vuoto(state.cfg.token ? "Nessuna scommessa: BankBet non ha ancora salvato i suoi dati nel repository." : 'Per iniziare collega il repository in <button type="button" class="lk" data-az="impostazioni">Impostazioni</button>.');
}
// Si legge solo con la scheda aperta.
let conDati = false;
export function seguiLive() {
  const si = attiva() && pronta();
  if (si) LV.onShow(); else if (conDati) LV.onHide();
  conDati = si;
}
$("v-live").addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (el?.dataset.action === "live-aggiorna") LV.aggiorna();
  if (el?.dataset.action === "live-vista") { LV.ui.vista = el.dataset.vista; renderLive(); }
});
