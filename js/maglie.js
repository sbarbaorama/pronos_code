// Le maglie delle squadre: dal nome alla maglia disegnata. I colori e i disegni sono in js/dati-maglie.js.
import { norm, pulisciLega } from "./alias.js";
import { MAGLIE } from "./dati-maglie.js";

const senzaAccenti = (t) => norm(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/ł/g, "l").replace(/ø/g, "o").replace(/\s+/g, " ");
// «Trento Women» gioca con la maglia di «Trento» se la sua non c'e'.
const senzaSesso = (t) => t.replace(/ (women|w|f|\(f\)|\(w\)|femminile|men|m)$/, "");
export const chiaveMaglia = (t) => senzaAccenti(t);

// La maglia di una squadra, o null: prima quella del suo campionato (lo stesso nome puo' esserci in due paesi).
export function magliaDi(sport, squadra, lega = "", dati = MAGLIE) {
  const d = dati[sport] || {}, k = chiaveMaglia(squadra), l = chiaveMaglia(pulisciLega(lega));
  return d[`${k}|${l}`] ?? d[k] ?? d[senzaSesso(k)] ?? null;
}
