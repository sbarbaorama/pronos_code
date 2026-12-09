// Abbinamenti manuali tra i nomi delle squadre nei pronostici e quelli delle classifiche (file alias_squadre.json nel repo dati).
// Chiave: "<sport>|<lega>|<squadra>" (lega vuota = ogni lega); valore: null (nessuna classifica) o {lega, squadra} come in classifica.

export const norm = (s) => String(s ?? "").trim().toLowerCase();

// Nome del campionato senza la bandiera iniziale e la sigla del paese finale: "🇮🇹 Serie A (IT)" -> "Serie A".
export const pulisciLega = (s) => String(s ?? "")
  .replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}\u{E0020}-\u{E007F}\uFE0F\s]+/u, "")
  .replace(/\s*\((?:[A-Z]{2,3}-)?[A-Z]{2,5}\)\s*$/, "").trim();
// Competizione di una tabella a gironi: "CEV Champions League · Pool A" -> "CEV Champions League" (le altre restano uguali).
export const competizione = (lega) => String(lega ?? "").split(" · ")[0].trim();
// Tabella di confronto tra i gironi ("· Migliori terze"): non e' la classifica di una squadra.
export const traGironi = (lega) => /·\s*migliori/i.test(String(lega ?? ""));
export const SPORT = { calcio: "calcio", basket: "basket", volley: "volley", pallavolo: "volley" };

export const chiaveAlias = (sport, lega, squadra) => `${SPORT[norm(sport)] ?? norm(sport)}|${norm(pulisciLega(lega))}|${norm(squadra)}`;

// Alias valido per (sport, lega, squadra): prima quello della lega, poi quello senza lega. undefined = nessun alias.
export function trovaAlias(alias, sport, lega, squadra) {
  const grezza = `${SPORT[norm(sport)] ?? norm(sport)}|${norm(lega)}|${norm(squadra)}`; // alias salvati prima della pulizia dei nomi
  for (const k of [chiaveAlias(sport, lega, squadra), grezza, chiaveAlias(sport, "", squadra)]) if (alias.has(k)) return alias.get(k);
  return undefined;
}

export const FILE_ALIAS = "alias_squadre.json";

const comeMappa = (j) => new Map(Object.entries(j?.data && typeof j.data === "object" ? j.data : {}));

// Alias salvati nel repo dati; file assente = nessun alias.
export async function caricaAlias(repo) {
  return comeMappa(await repo.getJson(FILE_ALIAS));
}

// Imposta (valore null o {lega, squadra}) o rimuove (undefined) un alias. Rilegge il file prima di scrivere, cosi' non
// perde le modifiche fatte da un altro dispositivo.
export async function salvaAlias(repo, chiave, valore) {
  const doc = await repo.modificaJson(FILE_ALIAS, (d) => {
    const m = comeMappa({ data: d });
    if (valore === undefined) m.delete(chiave); else m.set(chiave, valore);
    return Object.fromEntries(m);
  }, valore === undefined ? `alias: tolto ${chiave}` : `alias: ${chiave}`);
  return new Map(Object.entries(doc));
}
