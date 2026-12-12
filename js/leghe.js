// Filtro per campionato: l'elenco dei campionati con partite in programma e le sezioni ristrette a quelli scelti.
// Il campionato e' quello scritto nelle righe (gia' con bandiera e sigla del paese per il calcio), uguale in tutte
// le sezioni e nelle scelte del pool: si confronta cosi' com'e'.
import { dateColumn, legaColumn, nomeLega } from "./model.js";

const SPORT = ["calcio", "basket", "volley"];
const trova = (col, ...nomi) => (col || []).findIndex((c) => nomi.includes(String(c).toLowerCase()));
// nome per ordinare e cercare: senza bandiere ne' sigla del paese
export const nomeNudo = (l) => nomeLega(l).replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s*\([A-Z]{2,3}\)\s*$/, "").trim();

// Paese in italiano dalla sigla in fondo al nome ("Süper Lig (TR)" -> "Turchia"); "" se non c'e'.
const NAZIONI = { ENG: "Inghilterra", SCO: "Scozia", WAL: "Galles", NIR: "Irlanda del Nord", EU: "Europa" };
let nomi = null;
export function paeseDi(lega) {
  const s = /\(([A-Z]{2,3})\)\s*$/.exec(String(lega ?? ""))?.[1];
  if (!s) return "";
  if (NAZIONI[s]) return NAZIONI[s];
  try { nomi ??= new Intl.DisplayNames(["it"], { type: "region" }); return nomi.of(s) || s; } catch { return s; }
}

// [{sport, lega, paese, n}]: n = partite diverse ancora da giocare.
// scelti: campionati gia' nel filtro, elencati anche se ora non hanno partite (n = 0).
export function elencoLeghe(sections, scelti = []) {
  const per = new Map();
  for (const s of sections || []) {
    if (!SPORT.includes(s.sport) || s.gambe || String(s.id).startsWith("classifiche")) continue;
    const col = s.colonne || [], li = legaColumn(col), di = dateColumn(col);
    const h = trova(col, "home", "home_team", "casa"), a = trova(col, "away", "away_team", "ospite"), p = trova(col, "partita", "game");
    if (li < 0) continue;
    for (const r of s.righe || []) {
      const lega = String(r[li] ?? "").trim();
      if (!lega) continue;
      const k = `${s.sport}|${lega}`;
      if (!per.has(k)) per.set(k, { sport: s.sport, lega, partite: new Set() });
      per.get(k).partite.add(`${String(r[di] ?? "").slice(0, 10)}|${h >= 0 && a >= 0 ? `${r[h]} - ${r[a]}` : r[p]}`.toLowerCase());
    }
  }
  const out = [...per.values()].map((x) => ({ sport: x.sport, lega: x.lega, paese: paeseDi(x.lega), n: x.partite.size }));
  for (const l of scelti) if (!out.some((x) => x.lega === l)) out.push({ sport: "", lega: l, paese: paeseDi(l), n: 0 });
  const ord = (s) => (SPORT.includes(s) ? SPORT.indexOf(s) : 9);
  // per sport, poi per paese (i campionati senza paese in fondo), poi per nome
  return out.sort((x, y) => ord(x.sport) - ord(y.sport) || (!x.paese - !y.paese) || x.paese.localeCompare(y.paese, "it")
    || nomeNudo(x.lega).localeCompare(nomeNudo(y.lega), "it"));
}

// La sezione con le sole righe dei campionati scelti. Restano intere le sezioni senza colonna del campionato
// e le bollette (piu' partite in una riga).
export function filtraSezione(sec, scelti) {
  if (!scelti?.size || sec.gambe || String(sec.id).startsWith("classifiche")) return sec;
  const li = legaColumn(sec.colonne);
  if (li < 0) return sec;
  return { ...sec, righe: sec.righe.filter((r) => scelti.has(String(r[li] ?? "").trim())) };
}

// Le scelte (o le partite) dei campionati scelti; tutte se il filtro e' vuoto.
export const filtraPerLega = (lista, scelti) => (scelti?.size ? lista.filter((x) => scelti.has(String(x.lega ?? "").trim())) : lista);
