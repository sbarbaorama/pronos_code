// Bollette salvate nel repo dati (bollette_salvate.json), da inviare a BankBet in un secondo momento.
import { finita } from "./model.js";
import { totalOdds, gambaPulita, importo } from "./slip.js";

export const FILE_SALVATE = "bollette_salvate.json";
const dd = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}T${dd(d.getHours())}:${dd(d.getMinutes())}`;

export const nomeDefault = (legs, now = new Date()) =>
  `Multipla ${dd(now.getDate())}/${dd(now.getMonth() + 1)} · ${legs.length} ${legs.length === 1 ? "evento" : "eventi"}`;

// Nome da mostrare: quelli automatici salvati in passato dicevano "gambe".
export const nomeBolletta = (b) => String(b.nome || "").replace(/^(Multipla .+ · )(\d+) gamb[ae]$/, (_, p, n) => `${p}${n} ${n === "1" ? "evento" : "eventi"}`);

// Una bolletta: copia delle gambe, quota totale (null se manca una quota), data di creazione e di invio, puntata se c'e'.
export function nuovaBolletta(legs, nome, now = new Date(), id = `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`, puntata = null) {
  const gambe = legs.map(gambaPulita);
  const b = { id, nome: String(nome || "").trim() || nomeDefault(legs, now), creata: iso(now), gambe, quota: totalOdds(gambe), inviata: null };
  if (importo(puntata)) b.puntata = importo(puntata);
  return b;
}

const elenco = (d) => (Array.isArray(d?.bollette) ? d.bollette : []);

export async function caricaSalvate(repo) {
  return elenco((await repo.getJson(FILE_SALVATE))?.data);
}

// Rilegge il file, applica la modifica e riscrive: le bollette salvate da un altro dispositivo restano.
async function modifica(repo, fn, messaggio) {
  const doc = await repo.modificaJson(FILE_SALVATE, (d) => ({ versione: 1, bollette: fn(elenco(d)) }), messaggio);
  return doc.bollette;
}
const aggiorna = (repo, id, fn, messaggio) => modifica(repo, (l) => l.map((b) => (b.id === id ? fn(b) : b)), messaggio);

export const salvaBolletta = (repo, b) => modifica(repo, (l) => [...l.filter((x) => x.id !== b.id), b], `bolletta salvata: ${b.nome}`);
export const eliminaBolletta = (repo, id) => modifica(repo, (l) => l.filter((b) => b.id !== id), "bolletta eliminata");
export const segnaInviata = (repo, id, now = new Date()) =>
  aggiorna(repo, id, (b) => ({ ...b, inviata: iso(now) }), "bolletta inviata a BankBet");

// Bolletta salvata con gli stessi eventi (stessa partita, mercato e scelta, in qualunque ordine); null se non c'e'.
export function stessaBolletta(salvate, legs) {
  const k = (l) => `${l.e}|${l.m}|${l.s}`.toLowerCase(), mia = legs.map(k).sort().join("\n");
  return [...salvate].reverse().find((b) => b.gambe.length === legs.length && b.gambe.map(k).sort().join("\n") === mia) || null;
}

// Stato di una bolletta con il suo esito (vedi conEsiti): "chiusa" se l'esito c'e', "daSegnare" se tutte le partite sono
// finite ma l'esito non si sa, altrimenti "aperta" (anche quando manca l'orario di una partita).
export const statoBolletta = (b, adesso = new Date()) =>
  (b.esito ? "chiusa" : b.gambe.length && b.gambe.every((g) => finita(g.q, adesso)) ? "daSegnare" : "aperta");

// Esito di una gamba segnato a mano: "won", "lost", "void" oppure "" per tornare all'esito automatico.
export const segnaEsito = (repo, id, n, esito) => aggiorna(repo, id, (b) => ({ ...b, gambe: b.gambe.map((g, i) => {
  if (i !== n) return g;
  const { x, ...resto } = g;
  return esito ? { ...resto, x: esito } : resto;
}) }), "esito di un evento");
