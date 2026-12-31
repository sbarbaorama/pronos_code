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
