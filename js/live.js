// Risultati in corso delle partite di calcio di oggi: live.json, scritto dalla VM ogni 5 minuti (betting_max/core/live.py).
// Con il risultato finale si chiudono subito i pronostici di oggi (conLive), senza altre chiamate: la notte la VM pubblica gli esiti definitivi.
import { isoGiorno } from "./model.js";

export const FILE_LIVE = "live.json";
const IN_GIOCO = ["1T", "INT", "2T", "SUPP", "RIG"];
const VECCHIO_MIN = 15; // la VM scrive ogni 5 minuti: oltre 15 senza novita' il minuto non e' piu' attendibile

const chiave = (quando, partita) => `${String(quando ?? "").slice(0, 10)}|${String(partita ?? "").trim().toLowerCase()}`;
const minuti = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(s ?? "")); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() / 60000 : NaN; };

// {ora, vecchio, per: Map(giorno|partita -> voce)}; vuoto se il file manca o non e' di oggi. Dopo mezzanotte, fino alle 3,
// valgono ancora i risultati della sera. finite = le partite finite con il punteggio: cambia solo quando ne finisce una.
export function leggiLive(doc, adesso = new Date()) {
  const vuoto = { ora: "", vecchio: false, per: new Map(), finite: "" };
  const oggi = isoGiorno(adesso), ieri = isoGiorno(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() - 1));
  if (!doc?.partite || !(doc.giorno === oggi || (doc.giorno === ieri && adesso.getHours() < 3))) return vuoto;
  const ora = adesso.getTime() / 60000, per = new Map();
  for (const p of doc.partite) {
    const letta = `${doc.giorno} ${p.letta || String(doc.aggiornato).slice(11)}`;
    const gioca = IN_GIOCO.includes(p.stato);
    per.set(chiave(p.quando, p.partita), { ...p, gioca, letta: letta.slice(11), vecchia: gioca && ora - minuti(letta) > VECCHIO_MIN });
  }
  return { ora: String(doc.aggiornato || "").slice(11, 16), vecchio: [...per.values()].some((p) => p.vecchia), per,
    finite: [...per].filter(([, p]) => chiudibile(p)).map(([k, p]) => `${k}|${p.gol.join("-")}|${p.pt?.join("-") ?? ""}`).join("\n") };
}

// Dopo i supplementari (oltre) il punteggio non e' quello dei 90 minuti: quelle partite aspettano la VM.
const chiudibile = (p) => p?.stato === "FIN" && !!p.gol && !p.oltre;
export const livePartita = (live, quando, partita) => live?.per.get(chiave(quando, partita)) || null;

export const punteggio = (p) => (p.gol ? `${p.gol[0]}-${p.gol[1]}` : "");
// "67'", "int.", "finita"...: a che punto e' la partita.
export function momento(p) {
  if (p.stato === "1T" || p.stato === "2T" || p.stato === "SUPP") {
    const lim = { "1T": 45, "2T": 90, SUPP: 120 }[p.stato];
    if (!p.minuto) return { "1T": "1° tempo", "2T": "2° tempo", SUPP: "suppl." }[p.stato];
    return p.minuto > lim ? `${lim}+'` : `${p.minuto}'`;
  }
  return { INT: "intervallo", RIG: "rigori", FIN: "finita", RINV: "rinviata", SOSP: "sospesa" }[p.stato] || "";
}

// Prima quelle in gioco (le piu' avanti in alto), poi le sospese, le finite dall'ultima iniziata e le rinviate.
export function ordinaLive(live) {
  const peso = (p) => (p.gioca ? 0 : p.stato === "SOSP" ? 1 : p.stato === "FIN" ? 2 : 3);
  return [...(live?.per.values() || [])].sort((a, b) => peso(a) - peso(b)
    || (a.gioca ? 1 : -1) * String(a.quando).localeCompare(String(b.quando)) || a.partita.localeCompare(b.partita));
}

// --- esiti dal risultato finale ------------------------------------------------------------------
// "won" / "lost" di un pronostico di calcio, null se non dipende dai gol o se manca il primo tempo (pt). Stesse regole di
// _esito_gol in betting_max/core/mercati.py, piu' il segno 1X2.
export function esitoGol(mercato, selezione, [c, o], pt = null) {
  const s = String(selezione ?? "").trim(), dice = (x) => (x ? "won" : "lost");
  if (mercato === "1X2") return ["1", "X", "2"].includes(s) ? dice(s === (c > o ? "1" : c < o ? "2" : "X")) : null;
  if (s === "Goal" || s === "No Goal") return dice((c > 0 && o > 0) === (s === "Goal"));
  if (["1X", "X2", "12"].includes(s)) return dice({ "1X": c >= o, X2: c <= o, 12: c !== o }[s]);
  const mg = /^Multigol (\d+)-(\d+)$/.exec(s);
  if (mg) return dice(c + o >= Number(mg[1]) && c + o <= Number(mg[2]));
  if (/^\d+-\d+$/.test(s)) return dice(s === `${c}-${o}`);
  if (s.includes(" / ")) { const g = s.split(" / "); return dice(g.includes(`${c}-${o}`) || (g.includes("Altro") && Math.max(c, o) > 4)); }
  const sq = /^(Casa|Ospite) (segna|over 1\.5)$/.exec(s);
  if (sq) return dice((sq[1] === "Casa" ? c : o) > (sq[2] === "segna" ? 0 : 1));
  const co = /^(1X|X2|1|2) (\+ Over 1\.5|vince di 2\+|rimborso se pari)$/.exec(s);
  if (co) {
    const d = co[1].includes("1") ? c - o : o - c;
    if (co[2][0] === "+") return dice((co[1].length > 1 ? d >= 0 : d > 0) && c + o > 1);
    return co[2][0] === "v" ? dice(d > 1) : d === 0 ? "void" : dice(d > 0);
  }
  const ou = /^(Over|Under) (\d+(?:\.\d+)?)( 1T)?$/.exec(s);
  if (!ou || (ou[3] && !pt)) return null;
  const tot = ou[3] ? pt[0] + pt[1] : c + o;
  return dice(tot > Number(ou[2]) === (ou[1] === "Over"));
}

// Lo stesso documento (pronostici.json) con i pronostici singoli del calcio ancora aperti chiusi dalle partite finite. Senza niente da chiudere torna il documento com'e'.
export function conLive(doc, live) {
  if (!doc?.progetti || !live?.finite) return doc;
  const chiudi = (it) => {
    if (it.sport !== "Calcio" || it.tipo !== "singola") return it;
    const p = livePartita(live, it.quando || it.giorno, it.evento);
    if (!chiudibile(p)) return it;
    const scelte = (it.scelte || []).map((s) => (s.esito ? s : { ...s, esito: esitoGol(s.mercato, s.selezione, p.gol, p.pt) }));
    if (!scelte.some((s, k) => s.esito && !it.scelte[k].esito)) return it;
    return { ...it, scelte, risultato: it.risultato || `${p.gol.join("-")}${p.pt && scelte[0].mercato === "Primo tempo" ? ` (1T ${p.pt.join("-")})` : ""}` };
  };
  return { ...doc, progetti: Object.fromEntries(Object.entries(doc.progetti).map(([k, s]) => [k, s?.pronostici ? { ...s, pronostici: s.pronostici.map(chiudi) } : s])) };
}
