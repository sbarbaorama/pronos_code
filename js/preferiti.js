// Squadre e campionati preferiti (solo in questo browser).
import { norm, pulisciLega } from "./alias.js";

const chiave = (tipo, v) => norm(tipo === "leghe" ? pulisciLega(v) : v);

export const ha = (p, tipo, v) => p[tipo].some((x) => chiave(tipo, x) === chiave(tipo, v));
export const commuta = (p, tipo, v) => ({ ...p, [tipo]: ha(p, tipo, v) ? p[tipo].filter((x) => chiave(tipo, x) !== chiave(tipo, v)) : [...p[tipo], v] });
export const inPreferiti = (p, r) => ha(p, "leghe", r.lega) || String(r.partita).split(" - ").some((t) => ha(p, "squadre", t));
