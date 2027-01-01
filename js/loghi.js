// I loghi delle squadre: dal nome al posto nel foglio dei loghi. Le immagini stanno solo nel repository privato
// (loghi.json, creato da strumenti/loghi.py): questo codice e' pubblico e i loghi sono dei club.
import { norm, pulisciLega } from "./alias.js";

const senzaAccenti = (t) => norm(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/ł/g, "l").replace(/ø/g, "o").replace(/\s+/g, " ");
// «Trento Women» usa il logo di «Trento» se il suo non c'e'.
const senzaSesso = (t) => t.replace(/ (women|w|f|\(f\)|\(w\)|femminile|men|m)$/, "");
export const chiaveLogo = (t) => senzaAccenti(t);

export const FILE_LOGHI = "loghi.json";
const VUOTE = { colonne: 1, calcio: {}, basket: {}, volley: {} };
let LOGHI = VUOTE, foglio = "";

// Mette in uso il documento {aggiornate, colonne, calcio, basket, volley, foglio}: il foglio e' un'immagine webp in base64 con tutti i loghi.
export function impostaLoghi(doc, radice = globalThis.document?.documentElement) {
  if (foglio) URL.revokeObjectURL(foglio);
  foglio = "";
  LOGHI = doc?.foglio ? { ...VUOTE, ...doc } : VUOTE;
  if (!doc?.foglio) { radice?.style.removeProperty("--foglio"); return; }
  foglio = URL.createObjectURL(new Blob([Uint8Array.from(atob(doc.foglio), (c) => c.charCodeAt(0))], { type: "image/webp" }));
  radice?.style.setProperty("--foglio", `url("${foglio}")`);
  radice?.style.setProperty("--colonne", LOGHI.colonne);
}
// Colonna e riga del foglio per il logo numero n.
export const postoLogo = (n, colonne = LOGHI.colonne) => [n % colonne, Math.floor(n / colonne)];

// Il logo di una squadra, o null: prima quello del suo campionato (lo stesso nome puo' esserci in due paesi).
export function logoDi(sport, squadra, lega = "", dati = LOGHI) {
  const d = dati[sport] || {}, k = chiaveLogo(squadra), l = chiaveLogo(pulisciLega(lega));
  return d[`${k}|${l}`] ?? d[k] ?? d[senzaSesso(k)] ?? null;
}

// --- loghi fatti a mano ------------------------------------------------------------------------
// File loghi_miei.json nel repo dati, a parte perche' loghi.json si rifa' ogni stagione:
// {"sport|squadra|campionato": {squadra, lega, img: "data:image/..."} oppure {squadra, lega, maglia: {ricetta di js/maglia.js}}}.
export const FILE_MIEI = "loghi_miei.json";
let MIEI = new Map(), perNome = new Map(), scritture = 0;
export const chiaveMio = (sport, squadra, lega) => `${sport}|${chiaveLogo(squadra)}|${chiaveLogo(pulisciLega(lega))}`;
const IMMAGINE = /^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/;
const buono = (v) => Boolean(v && typeof v === "object" && (typeof v.img === "string" ? IMMAGINE.test(v.img) : v.maglia && typeof v.maglia === "object"));

// --- divise della NBA -----------------------------------------------------------------------------
// maglie_nba.json nel repository privato, creato da strumenti/maglie_nba.py: {aggiornate, basket: {"boston celtics": "data:image/webp;..."}}.
export const FILE_DIVISE = "maglie_nba.json";
let DIVISE = {};
export const impostaDivise = (doc) => { DIVISE = doc?.basket && typeof doc.basket === "object" ? doc.basket : {}; };
export function divisaDi(squadra) { const k = chiaveLogo(squadra), x = Object.hasOwn(DIVISE, k) ? DIVISE[k] : null; return typeof x === "string" && IMMAGINE.test(x) ? x : null; }

export function impostaMiei(doc) {
  MIEI = new Map(Object.entries(doc && typeof doc === "object" ? doc : {}).filter(([, v]) => buono(v)));
  perNome = new Map([...MIEI].map(([k, v]) => [k.split("|").slice(0, 2).join("|"), v]));
}
// Quello salvato proprio per questa squadra in questo campionato.
export const mioEsatto = (sport, squadra, lega) => MIEI.get(chiaveMio(sport, squadra, lega)) ?? null;

// Cosa mostrare: {mio} o {club: numero nel foglio} o null. Nello stesso campionato vince quello fatto a mano; con un altro
// campionato (una coppa) vale lo stesso nome, a meno che il foglio non abbia un logo apposta per quel campionato.
export function scegliLogo(sport, squadra, lega = "", dati = LOGHI) {
  const esatto = mioEsatto(sport, squadra, lega);
  if (esatto) return { mio: esatto };
  const d = dati[sport] || {}, k = chiaveLogo(squadra), apposta = d[`${k}|${chiaveLogo(pulisciLega(lega))}`];
  if (apposta !== undefined) return { club: apposta };
  const mio = perNome.get(`${sport}|${k}`) ?? (d[k] === undefined ? perNome.get(`${sport}|${senzaSesso(k)}`) : undefined);
  if (mio) return { mio };
  const club = logoDi(sport, squadra, lega, dati);
  return club === null ? null : { club };
}

// Il file dal repository; null se nel frattempo si e' salvato qualcosa da qui (la lettura sarebbe gia' vecchia).
export async function leggiMiei(repo) {
  const prima = scritture, doc = (await repo.getJson(FILE_MIEI))?.data ?? {};
  return prima === scritture ? doc : null;
}
// Imposta o toglie (undefined) il logo di una squadra; rilegge il file prima di scrivere, come gli abbinamenti.
export async function salvaMio(repo, chiave, valore) {
  scritture++;
  try {
    const doc = await repo.modificaJson(FILE_MIEI, (d) => {
      const { [chiave]: _, ...resto } = d && typeof d === "object" ? d : {};
      return valore === undefined ? resto : { ...resto, [chiave]: valore };
    }, `loghi: ${valore === undefined ? "tolto" : "salvato"} ${chiave}`);
    impostaMiei(doc);
    return doc;
  } finally { scritture++; }
}
