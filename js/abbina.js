// Abbinamento automatico delle squadre di pallavolo alle classifiche, per i nomi scritti in modo diverso dalle varie fonti
// ("Suhl W" e "VfB Suhl Lotto Thüringen Women"). Si abbina da solo solo quando il risultato e' unico e sicuro; altrimenti
// propone o lascia la scelta all'utente. Gli abbinamenti fatti a mano vincono sempre (li applica chi chiama).
import { pulisciLega, chiaveAlias, competizione, traGironi } from "./alias.js";

const SPECIALI = { ı: "i", ł: "l", ø: "o", ß: "ss", æ: "ae", đ: "d", Ł: "l" };
// Parole di un nome: minuscole, senza accenti e punteggiatura, "w" = "women".
export const parole = (s) => String(s ?? "").replace(/[ıłøßæđŁ]/g, (c) => SPECIALI[c]).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[’'`´.]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => (w === "w" ? "women" : w));
const frase = (s) => parole(s).join(" ");
const donne = (p) => p.includes("women");
const RISERVA = /^(\d+|b|c|ii|iii|u\d+)$/; // squadre riserve e giovanili: mai senza che il nome lo dica

// leghe = [{paese, lega, colonne, righe}] come le da' parseClassificheGen.
function campionati(leghe, lega) {
  let paese = "", nome = pulisciLega(lega);
  const m = /^([^:]+):\s*(.+)$/.exec(nome);
  if (m) { paese = frase(m[1]); nome = m[2]; }
  leghe = leghe.filter((l) => !traGironi(l.lega));   // i gironi di una competizione valgono come la competizione
  const stesso = leghe.filter((l) => frase(competizione(l.lega)) === frase(nome) && (!paese || frase(l.paese) === paese));
  return { stesso, delPaese: paese ? leghe.filter((l) => frase(l.paese) === paese) : [] };
}

// Squadre che contengono tutte le parole del nome cercato, dello stesso genere (dal nome o dal campionato).
function candidati(squadra, elenco) {
  const p = parole(squadra), d = donne(p), cerca = p.filter((w) => w !== "women");
  return elenco.flatMap((l) => l.righe.map((r) => r[l.colonne.indexOf("Squadra")]).map((s) => ({ l, s, ps: parole(s) })))
    .filter((x) => (donne(x.ps) || donne(parole(x.l.lega))) === d && cerca.every((w) => x.ps.includes(w)) && !x.ps.some((w) => RISERVA.test(w) && !cerca.includes(w)));
}

// {stato: "sicuro" | "proposta" | "dubbio" | "senza", lega, squadra, motivo}. "senza" = il campionato non ha classifica.
export function abbina(leghe, lega, squadra) {
  const c = campionati(leghe, lega);
  for (const [elenco, stato] of [[c.stesso, "sicuro"], [c.delPaese, "proposta"]]) {
    if (!elenco.length) continue;
    const tutti = candidati(squadra, elenco), esatti = tutti.filter((x) => x.ps.join(" ") === frase(squadra)), k = esatti.length ? esatti : tutti;
    if (k.length === 1) return { stato, lega: k[0].l.lega, squadra: k[0].s };
    if (k.length > 1) return { stato: "dubbio", motivo: `${k.length} squadre possibili: ${k.slice(0, 4).map((x) => x.s).join(", ")}` };
  }
  if (!c.stesso.length && !c.delPaese.length) return { stato: "senza", motivo: "campionato senza classifica" };
  return { stato: "dubbio", motivo: "nessuna squadra con un nome simile" };
}

// Per le squadre senza posizione [{sport, lega, squadra}]: sicuri = Map(chiave alias -> {lega, squadra}); proposte e senza come
// elenchi. scartati = chiavi che l'utente ha rifiutato: non si abbinano ne' si propongono, restano da fare a mano.
export function abbinaTutte(mancanti, leghe, scartati = new Set()) {
  const sicuri = new Map(), proposte = [], senza = [], nomi = new Map(); // nomi: chiave -> nome e campionato come scritti nel pronostico
  for (const m of mancanti) {
    const chiave = chiaveAlias(m.sport, m.lega, m.squadra), a = abbina(leghe, m.lega, m.squadra);
    nomi.set(chiave, m);
    if (scartati.has(chiave)) continue; // rifiutato dall'utente: si abbina a mano
    if (a.stato === "sicuro") sicuri.set(chiave, { lega: a.lega, squadra: a.squadra });
    else if (a.stato === "proposta") proposte.push({ ...m, chiave, proposta: { lega: a.lega, squadra: a.squadra } });
    else if (a.stato === "senza") senza.push({ ...m, chiave });
  }
  return { sicuri, proposte, senza, nomi };
}
