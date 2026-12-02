// Larghezze delle colonne scelte dall'utente: {tabella: {colonna: px}}, salvate nel browser.

export const MIN = 40, MAX = 700;
export const limita = (w) => Math.round(Math.min(MAX, Math.max(MIN, w)));

// Nuova mappa con la larghezza di una colonna cambiata (null = torna automatica); l'originale non cambia.
export function imposta(tutte, tabella, colonna, w) {
  const t = { ...(tutte[tabella] || {}) };
  if (w === null || w === undefined) delete t[colonna]; else t[colonna] = limita(w);
  const out = { ...tutte };
  if (Object.keys(t).length) out[tabella] = t; else delete out[tabella];
  return out;
}

const virgolette = (s) => `"${String(s).replace(/["\\]/g, "\\$&").replace(/\n/g, " ")}"`;

// Regole CSS per una tabella: colonne = [[nome, posizione da 1]]. Larghezza fissa anche per le celle che altrimenti
// avrebbero un massimo (nomi delle squadre).
export function regole(tabella, colonne, larghe = {}) {
  return colonne.filter(([nome]) => larghe[nome]).map(([nome, n]) => {
    const w = `${larghe[nome]}px`;
    return `table[data-tab=${virgolette(tabella)}]>*>tr>:nth-child(${n}){width:${w};min-width:${w};max-width:${w}}`;
  }).join("\n");
}
