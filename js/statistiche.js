// La tabellina «Statistiche» della scheda di una partita di calcio: la squadra di casa nelle sue partite in casa, l'ospite in quelle fuori e la
// media del campionato. Tutto dai risultati di questa stagione nella sezione "forma" (betting_max/core/forma.py). Solo da leggere: non cambia
// i pronostici.
const MINIME = 5, RECENTI = 8;
const it = (x) => (x == null || Number.isNaN(x) ? "" : x.toFixed(2).replace(".", ","));
const pct = (x) => (x == null || Number.isNaN(x) ? "" : `${Math.round(x)}%`);
const punti = (p) => (p.fatti > p.subiti ? 3 : p.fatti === p.subiti ? 1 : 0);
const media = (l, f) => l.reduce((s, p) => s + Number(f(p)), 0) / l.length;
const quota = (l, f) => 100 * media(l, f);

// f = trovaForma(...); corner = {casa: [fatti, subiti], osp: [fatti, subiti]} o null. Torna {casa, osp (partite contate), righe: [{voce, casa, osp, lega}]};
// null se una delle due ha meno di 5 partite note in casa (o fuori).
export function statistiche(f, corner = null) {
  const c = (f?.casa.ultime || []).filter((p) => p.dove === "C"), o = (f?.osp.ultime || []).filter((p) => p.dove === "F");
  if (c.length < MINIME || o.length < MINIME) return null;
  const k = f.campionato?.length === 9 ? f.campionato : [], [, pc, pf, gol, o15, o25, gg, zc, zf] = k, due = (a, b) => (k.length ? `${a} / ${b}` : "");
  const riga = (voce, come, fn, lega) => ({ voce, casa: come(c, fn), osp: come(o, fn), lega });
  const m = (l, fn) => it(media(l, fn)), q = (l, fn) => pct(quota(l, fn)), tot = (p) => p.fatti + p.subiti;
  const righe = [riga("Punti a partita", m, punti, due(it(pc), it(pf))), riga("Gol totali a partita", m, tot, it(gol)), riga("Over 1.5", q, (p) => tot(p) > 1, pct(o15)),
    riga("Over 2.5", q, (p) => tot(p) > 2, pct(o25)), riga("Segnano tutte e due", q, (p) => p.fatti > 0 && p.subiti > 0, pct(gg)),
    riga("Porta inviolata", q, (p) => !p.subiti, due(pct(zc), pct(zf))), riga("Ha segnato", q, (p) => p.fatti > 0, due(pct(100 - zf), pct(100 - zc)))];
  const u = (x) => x.ultime.slice(0, RECENTI), [uc, uo] = [u(f.casa), u(f.osp)];
  if (uc.length === RECENTI && uo.length === RECENTI) righe.push({ voce: `Punti nelle ultime ${RECENTI}`, casa: String(uc.reduce((s, p) => s + punti(p), 0)), osp: String(uo.reduce((s, p) => s + punti(p), 0)), lega: "" });
  const un = (x) => String(x).replace(".", ",");
  if (corner) righe.push({ voce: "Corner fatti / subiti", casa: corner.casa.map(un).join(" / "), osp: corner.osp.map(un).join(" / "), lega: "" });
  return { casa: c.length, osp: o.length, righe };
}

// Il profilo delle due squadre, per il grafico: 8 voci in senso orario dall'alto, con il valore e la posizione nel campionato (0 = il peggiore,
// 100 = il migliore, 50 = a meta'). Con totale = false in casa per la squadra di casa e fuori per l'ospite, sulla stessa scala; con totale = true in
// tutte le partite. null se manca una delle due.
const VOCI = [["Punti a partita", punti, it], ["Attacco", (p) => p.fatti, it], ["Segna", (p) => p.fatti > 0, pct], ["Vince", (p) => p.fatti > p.subiti, pct], ["Ultime 8", punti, it],
  ["Non perde", (p) => p.fatti >= p.subiti, pct], ["Porta inviolata", (p) => !p.subiti, pct], ["Difesa", (p) => p.subiti, it]];
export function profilo(f, totale = false) {
  const a = f?.profili?.[totale ? "totCasa" : "casa"], b = f?.profili?.[totale ? "totOsp" : "osp"];
  if (!a || !b) return null;
  const di = (x, dove) => (totale ? x.ultime : x.ultime.filter((p) => p.dove === dove)), dati = { casa: di(f.casa, "C"), osp: di(f.osp, "F") };
  if (!dati.casa.length || !dati.osp.length) return null;
  const val = (l, [nome, fn, come]) => { const x = nome === "Ultime 8" ? l.slice(0, RECENTI) : l; return come(come === pct ? quota(x, fn) : media(x, fn)); };
  return VOCI.map((v, i) => ({ voce: v[0], casa: val(dati.casa, v), osp: val(dati.osp, v), pCasa: a[i], pOsp: b[i] }));
}
