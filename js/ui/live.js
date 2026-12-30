// Scheda Live: le partite delle scommesse di BankBet (bankbet.json) in diretta. La pagina e' quella di BankBet, copiata uguale in
// js/bankbet/ (diretta, live, calc, sistema): qui ci sono solo i collegamenti con questa app. Le modifiche si fanno in bankbet/js e si ricopiano.
import { $, esc, state, repo, fmtN, fmtEuro, vuoto, scheletro } from "./base.js";
import * as LV from "../bankbet/live.js";
import { daSeguire, elenco } from "../bankbet/diretta.js";
import { scommesseDiProva } from "../registro.js";

// Le scommesse vere, da BankBet, e le giocate dei piani di prova, che stanno solo qui.
const scommesse = () => [...(state.cassa?.bets || []).filter((b) => !state.cassa.deleted?.[b.id]), ...scommesseDiProva(state.masaniello, state.indiceEsiti)];
const pronta = () => !!state.cassa || state.masaniello.length > 0;
// Quante giocate aperte ci sono per oggi, per il richiamo nella pagina Oggi.
export const daSeguireOggi = () => daSeguire(scommesse()).filter(({ b, domani }) => !domani && (!b.status || b.status === "pending")).length;

// Orario e sport di una partita dai pronostici della VM: servono a non confondere partite con nomi simili o lo stesso club in due sport.
let note = { pron: null, partite: null, l: elenco() };
function conosciute() {
  if (note.pron !== state.pron || note.partite !== state.partiteTutte) {
    note = { pron: state.pron, partite: state.partiteTutte, l: elenco() };
    for (const p of state.partiteTutte) note.l.metti(p.partita, p.quando, p.sport, p.lega);
    for (const pr of Object.values(state.pron?.progetti || {})) for (const it of pr?.pronostici || []) { note.l.metti(it.evento, it.quando, it.sport, it.comp); for (const s of it.selezioni || []) note.l.metti(s.evento, s.quando, it.sport); }
  }
  return note.l;
}

const attiva = () => state.vista === "live";
LV.init({
  esc, money: fmtEuro, fmtOdds: (v) => fmtN(v), getBets: scommesse, orario: (...a) => conosciute().orario(...a), sport: (...a) => conosciute().sport(...a), comp: (...a) => conosciute().comp(...a), contoSeg: () => "", statuses: { half_won: "Mezza vinta", half_lost: "Mezza persa", cashout: "Cashout" },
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
  if (el?.dataset.action === "live-scegli") { LV.scegli(el); renderLive(); }
  if (el?.dataset.action === "live-vista") { LV.ui.vista = el.dataset.vista; renderLive(); }
});
