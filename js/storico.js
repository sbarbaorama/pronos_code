// Rendimento dei pronostici gia' chiusi (pronostici.json) ed esiti delle bollette salvate.
import { norm } from "./alias.js";
import { esitoDi, posMercato } from "./tipi.js";
import { finita } from "./model.js";

export const NOMI = { betwin: "Calcio (Betwin)", basketbet: "Basket (BasketBet)", volleybet: "Pallavolo (VolleyBet)", mista: "Bollette miste", totalcorner: "TotalCorner live", mercati: "Mercati calcolati dall'app", tennis: "Tennis" };
export const PERIODI = [["7", "7 giorni"], ["30", "30 giorni"], ["90", "90 giorni"], ["tutto", "Tutto"]];
const uno = (n) => Math.round(n * 10) / 10;

// Una riga per progetto: {id, nome, chiusi, centrati, pct, profitto, roi, previsti, serie}.
export function rendimento(pron, periodo) {
  const out = [];
  for (const [id, p] of Object.entries(pron?.progetti || {})) {
    const r = p?.rendimento?.[periodo];
    if (!r) continue;
    let { chiusi = 0, centrati = 0 } = r;
    if (r.scelte) {
      chiusi = 0; centrati = 0;
      for (const s of Object.values(r.scelte)) { chiusi += s.chiusi; centrati += s.centrati; }
    }
    out.push({ id, nome: NOMI[id] || id, chiusi, centrati, pct: chiusi ? uno((centrati / chiusi) * 100) : null, profitto: r.profitto ?? null,
      roi: r.roi ?? null, previsti: r.previsti ?? null, serie: r.serie || [] });
  }
  return out;
}

const tutti = (pron) => Object.values(pron?.progetti || {}).flatMap((p) => p?.pronostici || []);
const chiuso = (e) => e === "won" || e === "lost";

// Mercati calcolati dall'app (progetto "mercati" della VM): centrati contro previsti, mercato per mercato.
// [{mercato, chiusi, centrati, pct, previsti}], dal mercato con piu' pronostici chiusi.
export function perMercato(pron, periodo) {
  const m = pron?.progetti?.mercati?.rendimento?.[periodo]?.mercati || {};
  return Object.entries(m).map(([k, x]) => ({ mercato: x.etichetta || k, chiusi: x.chiusi, centrati: x.centrati,
    pct: x.chiusi ? uno((x.centrati / x.chiusi) * 100) : null, previsti: x.previsti ?? null, profitto: x.profitto ?? null, roi: x.roi ?? null, conQuota: x.con_quota || 0 })).sort((a, b) => b.chiusi - a.chiusi || a.mercato.localeCompare(b.mercato, "it"));
}

// --- andamento per tipo di scommessa -------------------------------------------------------------------------
// Tutti i progetti insieme: una riga per sport e tipo (il mercato; "Bollette" per le multiple; "Live · ..." per i
// segnali di TotalCorner), con dentro gli esiti (Over 2.5, No Goal, 1 casa...). Centrati su vinte + perse (i nulli
// non contano); utile in unita' puntando 1 su ogni scelta con quota; "recenti" = gli ultimi 7 giorni.
const SPORT_ORDINE = ["Calcio", "Basket", "Pallavolo", "Tennis", "Misto"];
const GIORNI = { 7: 7, 30: 30, 90: 90 };
const meno = (oggi, n) => { const d = new Date(`${oggi}T12:00:00`); d.setDate(d.getDate() - n + 1); return d.toISOString().slice(0, 10); };
const vuota = () => ({ chiusi: 0, vinte: 0, nulle: 0, somma: 0, conProb: 0, profitto: 0, conQuota: 0, rec: { chiusi: 0, vinte: 0 }, fonti: new Set() });
function somma(a, s, g, quota, recente, fonte) {
  a.fonti.add(fonte);
  if (s.esito === "void") { a.nulle++; return; }
  a.chiusi++;
  const won = s.esito === "won";
  a.vinte += won;
  if (s.prob > 0) { a.somma += s.prob; a.conProb++; }
  if (quota > 1) { a.profitto += won ? quota - 1 : -1; a.conQuota++; }
  if (recente) { a.rec.chiusi++; a.rec.vinte += won; }
}
const finale = (a) => ({ chiusi: a.chiusi, vinte: a.vinte, nulle: a.nulle, pct: a.chiusi ? uno((a.vinte / a.chiusi) * 100) : null,
  previsti: a.conProb ? uno(a.somma / a.conProb) : null, profitto: a.conQuota ? Math.round(a.profitto * 100) / 100 : null,
  roi: a.conQuota ? uno((a.profitto / a.conQuota) * 100) : null, conQuota: a.conQuota, fonti: [...a.fonti],
  recenti: { chiusi: a.rec.chiusi, pct: a.rec.chiusi ? uno((a.rec.vinte / a.rec.chiusi) * 100) : null } });

// Un segnale TotalCorner spento e riacceso arriva due volte: stessa partita, stessa scelta. Questa chiave lo riconosce.
export const chiaveSegnale = (it, s) => `${String(it.giorno || it.quando || "").slice(0, 10)}|${norm(it.evento)}|${s.mercato}|${s.selezione}`;

export function perTipo(pron, periodo, oggi = new Date().toISOString().slice(0, 10)) {
  const da = GIORNI[periodo] ? meno(oggi, GIORNI[periodo]) : "", rec = meno(oggi, 7), per = new Map(), segnali = new Set();
  let primo = null;
  for (const [id, p] of Object.entries(pron?.progetti || {})) {
    for (const it of p?.pronostici || []) {
      const giorno = String(it.giorno || "");
      if (!giorno || giorno < da || giorno > oggi) continue;
      for (const s of it.scelte || []) {
        if (!["won", "lost", "void"].includes(s.esito)) continue;
        const bolletta = it.tipo === "bolletta", live = it.tipo === "segnale";
        if (live) { const c = chiaveSegnale(it, s); if (segnali.has(c)) continue; segnali.add(c); }
        const sport = bolletta && !SPORT_ORDINE.includes(it.sport) ? "Misto" : it.sport || "Misto";
        const tipo = bolletta ? "Bollette" : live ? `Live · ${s.mercato}` : s.mercato || "Altro";
        const k = `${sport}|${tipo}`;
        if (!per.has(k)) per.set(k, { sport, tipo, tot: vuota(), esiti: new Map() });
        const riga = per.get(k), quota = Number(s.quota_agg ?? s.quota);
        const esito = bolletta ? `${(it.comp || "").match(/\d+/)?.[0] || "?"} selezioni` : esitoDi({ sport, mercato: s.mercato === "Prossimo gol" ? "1X2" : s.mercato, selezione: s.selezione, partita: it.evento }) ?? "altro";
        if (!riga.esiti.has(esito)) riga.esiti.set(esito, vuota());
        somma(riga.tot, s, it, quota, giorno >= rec, NOMI[id] || id);
        somma(riga.esiti.get(esito), s, it, quota, giorno >= rec, NOMI[id] || id);
        if (!primo || giorno < primo) primo = giorno;
      }
    }
  }
  const righe = [...per.values()].map((r) => ({ sport: r.sport, tipo: r.tipo, ...finale(r.tot),
    esiti: [...r.esiti].map(([e, a]) => ({ esito: e, ...finale(a) })).filter((e) => e.chiusi).sort((a, b) => b.chiusi - a.chiusi || a.esito.localeCompare(b.esito, "it", { numeric: true })) }))
    .filter((r) => r.chiusi)
    .sort((a, b) => SPORT_ORDINE.indexOf(a.sport) - SPORT_ORDINE.indexOf(b.sport) || a.tipo.startsWith("Live") - b.tipo.startsWith("Live")
      || (a.tipo === "Bollette") - (b.tipo === "Bollette") || posMercato(a.tipo) - posMercato(b.tipo) || b.chiusi - a.chiusi);
  return { righe, dal: primo };
}

// Probabilita' prevista contro reale, a fasce di 10 punti, sulle scelte singole chiuse con probabilita'. Solo i modelli
// della VM: i mercati calcolati dall'app hanno il loro riepilogo (perMercato).
export function fasce(pron) {
  const per = new Map();
  for (const it of tutti(pron)) {
    if (it.progetto === "mercati") continue;
    if (it.tipo === "bolletta") continue;
    for (const s of it.scelte || []) {
      if (!chiuso(s.esito) || !(s.prob > 0)) continue;
      const da = Math.min(90, Math.floor(s.prob / 10) * 10);
      if (!per.has(da)) per.set(da, { da, a: da + 10, n: 0, centrati: 0, somma: 0 });
      const f = per.get(da);
      f.n++; f.somma += s.prob;
      if (s.esito === "won") f.centrati++;
    }
  }
  return [...per.values()].sort((a, b) => a.da - b.da).map(({ somma, ...f }) => ({ ...f, reale: uno((f.centrati / f.n) * 100), previsto: uno(somma / f.n) }));
}

// Ultimi pronostici chiusi, dal piu' recente.
export function ultimi(pron, quanti = 30) {
  const segnali = new Set();
  return Object.entries(pron?.progetti || {}).flatMap(([id, p]) => (p?.pronostici || []).map((it) => ({ ...it, progettoNome: NOMI[id] || id })))
    .filter((it) => chiuso(it.scelte?.[0]?.esito) || it.scelte?.[0]?.esito === "void")
    .sort((a, b) => String(b.quando || b.giorno).localeCompare(String(a.quando || a.giorno)))
    .filter((it) => { if (it.tipo !== "segnale") return true; const c = chiaveSegnale(it, it.scelte[0]); return !segnali.has(c) && segnali.add(c); }).slice(0, quanti);
}

// --- bollette salvate -------------------------------------------------------------------------
const chiave = (g, e, m, s) => [g, e, m, s].map(norm).join("|");

// Map("giorno|evento|mercato|scelta" -> esito) da tutti i pronostici chiusi, comprese le gambe delle bollette.
export function indiceEsiti(pron) {
  const m = new Map();
  for (const it of tutti(pron)) {
    const g = String(it.quando || it.giorno || "").slice(0, 10);
    if (it.tipo !== "bolletta") for (const s of it.scelte || []) if (s.esito) m.set(chiave(g, it.evento, s.mercato, s.selezione), s.esito);
    for (const x of it.selezioni || []) if (x.esito) m.set(chiave(String(x.quando || g).slice(0, 10), x.evento, x.mercato, x.selezione), x.esito);
  }
  return m;
}

// Serve il file completo per dare un esito alle bollette salvate? Si', se una gamba gia' finita non ha ancora l'esito
// (puo' essere di un mercato calcolato dall'app) e la VM tiene ancora quei giorni (circa 30).
export function serveCompleto(bollette, indice, adesso = new Date()) {
  const da = new Date(adesso.getTime() - 31 * 86400000).toISOString().slice(0, 10);
  return bollette.some((b) => (b.gambe || []).some((g) => String(g.q || "").slice(0, 10) >= da && finita(g.q, adesso) && !esitoGamba(g, indice)));
}

// Esito di una gamba: quello segnato a mano, altrimenti quello del pronostico uguale dello stesso giorno. null = non si sa.
export function esitoGamba(g, indice) {
  if (g.x) return g.x;
  const d = String(g.q || "").slice(0, 10);
  return d ? indice.get(chiave(d, g.e, g.m, g.s)) ?? null : null;
}

export function esitoBolletta(esiti) {
  if (!esiti.length) return null;
  if (esiti.includes("lost")) return "lost";
  if (esiti.some((e) => !e)) return null;
  return esiti.every((e) => e === "void") ? "void" : "won";
}

export function conEsiti(bollette, indice) {
  return bollette.map((b) => {
    const esiti = (b.gambe || []).map((g) => esitoGamba(g, indice));
    return { ...b, esiti, esito: esitoBolletta(esiti) };
  });
}

// Bilancio di tutte le bollette salvate (inviate o no a BankBet); un evento rimborsato vale quota 1.
// Senza puntata la bolletta conta solo come vinta o persa.
export function riepilogoMie(lista) {
  const chiuse = lista.filter((b) => b.esito);
  let giocato = 0, utile = 0;
  for (const b of chiuse) {
    if (!(b.puntata > 0) || b.esito === "void") continue;
    const vive = b.gambe.filter((_, i) => b.esiti[i] !== "void");
    if (b.esito === "won" && vive.some((g) => !(g.o > 1))) continue; // quota sconosciuta: niente conto
    giocato += b.puntata;
    utile += b.esito === "lost" ? -b.puntata : b.puntata * (vive.reduce((a, g) => a * g.o, 1) - 1);
  }
  return { salvate: lista.length, inviate: lista.filter((b) => b.inviata).length, chiuse: chiuse.length, vinte: chiuse.filter((b) => b.esito === "won").length,
    perse: chiuse.filter((b) => b.esito === "lost").length, aperte: lista.length - chiuse.length,
    giocato: Math.round(giocato * 100) / 100, utile: Math.round(utile * 100) / 100, roi: giocato ? uno((utile / giocato) * 100) : null };
}

// --- affidabilita' e simulazione ----------------------------------------------------------------
// Fascia storica (fasce()) di una probabilita'; null se non ci sono pronostici chiusi in quella fascia.
export const fasciaDi = (elenco, prob) => (prob > 0 ? elenco.find((f) => prob >= f.da && (prob < f.a || f.a === 100)) || null : null);

// Come sarebbe andata una strategia sui pronostici singoli gia' chiusi pubblicati dalla VM (circa gli ultimi 30 giorni),
// a 1 unita' per pronostico. passa = la funzione della strategia; l'accordo tra sezioni nello storico non c'e'.
export function simula(pron, passa) {
  let pronostici = 0, centrati = 0, chiusi = 0, utile = 0, puntati = 0;
  for (const it of tutti(pron)) {
    if (it.tipo === "bolletta") continue;
    const c = it.scelte?.[0];
    if (!c || !["won", "lost", "void"].includes(c.esito) || !(c.prob > 0) || !(c.quota > 1)) continue;
    const r = { sport: it.sport, mercato: c.mercato, selezione: c.selezione, prob: c.prob, quota: c.quota, valore: c.prob * c.quota - 100, consenso: 1, contrasti: [] };
    if (!passa(r)) continue;
    pronostici++;
    if (c.esito === "void") continue;
    chiusi++; puntati++;
    if (c.esito === "won") { centrati++; utile += c.quota - 1; } else utile -= 1;
  }
  return { pronostici, chiusi, centrati, pct: chiusi ? uno((centrati / chiusi) * 100) : null, utile: Math.round(utile * 100) / 100, roi: puntati ? uno((utile / puntati) * 100) : null };
}
