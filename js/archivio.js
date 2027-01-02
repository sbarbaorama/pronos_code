// Archivio dei pronostici: partita per partita e tipo per tipo, cosa e' stato centrato e cosa no.
// Tutto viene da pronostici.json, lo stesso file dello Storico: non si registra e non si scarica niente di nuovo.
//
// Nei mercati calcolati la VM archivia tutti i lati (Over 2.5 e Under 2.5, 1X e X2 e 12...): contarli tutti direbbe
// solo che uno dei due esce sempre. Qui vale una scelta per tipo, la piu' probabile, come la mostra l'app.
import { norm } from "./alias.js";
import { esitoDi, posMercato } from "./tipi.js";
import { chiaveSegnale } from "./storico.js";

const uno = (n) => Math.round(n * 10) / 10;
const chiuso = (p) => p.esito === "won" || p.esito === "lost";

// Colonne della tabella per partita: [tipo, intestazione]. Gli altri tipi (multi esiti) stanno nel dettaglio.
export const COLONNE = {
  Calcio: [["1X2", "1X2"], ["Doppia chance", "Doppia"], ["Over/Under 1.5", "O/U 1.5"], ["Over/Under 2.5", "O/U 2.5"], ["Over/Under 3.5", "O/U 3.5"],
    ["Goal/No Goal", "Goal"], ["Multigol", "Multigol"], ["Squadra segna", "Segna"], ["Combo", "Combo"], ["Rimborso se pari", "Rimb. pari"], ["Handicap gol", "Vince di 2+"],
    ["Primo tempo", "1° tempo"], ["Risultato esatto", "Esatto"], ["Corner", "Corner"], ["Cartellini", "Cartellini"]],
  Pallavolo: [["Testa a testa", "Testa a testa"]],
  Tennis: [["Testa a testa", "Chi vince"], ["Totale set", "Set"], ["Totale game", "Game"]],
  Basket: [["Testa a testa", "Testa a testa"], ["Handicap", "Handicap"], ["Punti squadra", "Punti squadra"]],
};
// Le colonne da mostrare, [tipo, intestazione, posizione in celle]: senza quelle tolte dal menu «Colonne» e senza quelle
// vuote in tutte le partite (tipi nati dopo, o quel giorno assenti), che lasciano il posto alle altre.
export const colonneViste = (sport, partite, tolte = []) => (COLONNE[sport] || []).map(([t, n], k) => [t, n, k])
  .filter(([t, , k]) => !tolte.includes(t) && partite.some((p) => p.celle[k]));
const LIVE = "Live · ";

// --- mesi passati --------------------------------------------------------------------------------
// La VM tiene i pronostici chiusi in storico/AAAA-MM.json (core/storico.py), una riga per partita:
// [progetto, tipo, sport, quando, giorno, evento, comp, [[chiave, mercato, selezione, prob, quota, esito, risultato], ...]].
const ESITO = ["lost", "won", "void"];
export const daMese = (file) => (file?.righe || []).flatMap(([progetto, tipo, sport, quando, giorno, evento, comp, scelte]) =>
  scelte.map(([chiave, mercato, selezione, prob, quota, esito, risultato]) => ({ progetto, tipo, sport, quando, giorno, evento, comp, risultato, scelte: [{ chiave, mercato, selezione, prob, quota, esito: ESITO[esito] }] })));

// Un documento come pronostici.json con i mesi passati e, per i giorni che copre, pronostici.json stesso (piu' fresco e
// con le partite ancora da finire). mese = "2026-12", oppure "" per tutti.
export function conMesi(doc, file, mese = "") {
  const vivi = Object.entries(doc?.progetti || {}).flatMap(([progetto, s]) => (s?.pronostici || []).map((it) => ({ ...it, progetto })));
  const dal = vivi.reduce((a, it) => (it.giorno && it.giorno < a ? it.giorno : a), "9999"), progetti = {};
  for (const it of [...file.flatMap(daMese).filter((x) => x.giorno < dal), ...vivi]) if (String(it.giorno || "").startsWith(mese)) (progetti[it.progetto] ??= { pronostici: [] }).pronostici.push(it);
  return { progetti };
}

// Tipo di un pronostico: il mercato, con la linea per gli Over/Under dei gol.
export function tipoDi(mercato, selezione) {
  const linea = mercato === "Over/Under" && /^(?:Over|Under) (\d+(?:\.\d+)?)$/.exec(String(selezione ?? "").trim());
  return linea ? `Over/Under ${linea[1]}` : mercato || "Altro";
}

// Il segno 1, X, 2 non e' archiviato, ma le tre doppie chance lo dicono: P(1) = 100 - P(X2), e cosi' via.
function segno(scelte, gol) {
  const p = Object.fromEntries(scelte.map((s) => [s.selezione, s.prob]));
  if (![p["1X"], p.X2, p["12"]].every((x) => x > 0)) return null;
  const [selezione, prob] = [["1", 100 - p.X2], ["X", 100 - p["12"]], ["2", 100 - p["1X"]]].sort((a, b) => b[1] - a[1])[0];
  const uscito = gol && (gol[0] > gol[1] ? "1" : gol[0] < gol[1] ? "2" : "X");
  const esito = uscito ? (uscito === selezione ? "won" : "lost") : scelte.every((s) => s.esito === "void") ? "void" : null;
  return { tipo: "1X2", mercato: "1X2", selezione, prob: uno(prob), quota: null, esito };
}

// I punteggi stanno sparsi fra le scelte: "2-0", "2-0 (1T 2-0)", "10 corner", "3-1 (25-17, ...)", "94-84", "5 cartellini".
function risultati(p, testo) {
  if (p.sport === "Tennis") { p.risultato = testo || p.risultato; return; } // tutti i set, dalla parte del pronostico: "6-4 7-6"
  const t = String(testo ?? ""), pieno = /^(\d+)-(\d+)/.exec(t), tempo = /\(1T (\d+-\d+)\)/.exec(t), corner = /^(\d+) corner$/.exec(t), cartellini = /^(\d+) cartellini$/.exec(t);
  if (pieno) { p.risultato = pieno[0]; p.gol = [Number(pieno[1]), Number(pieno[2])]; }
  if (tempo) p.primoTempo = tempo[1];
  if (corner) p.corner = Number(corner[1]);
  if (cartellini) p.cartellini = Number(cartellini[1]);
}

const piuProbabile = (l) => l.reduce((a, b) => ((b.prob ?? 0) > (a.prob ?? 0) ? b : a));
// Fra i pronostici del primo tempo l'app mostra il piu' probabile tra Over 0.5 e Under 1.5; "Risultato esatto" e' il
// primo punteggio, gli altri due sono riserve.
const mostrati = {
  "Primo tempo": (l) => { const x = l.filter((s) => /^(Over 0\.5|Under 1\.5) 1T$/.test(s.selezione)); return x.length ? x : l; },
  "Risultato esatto": (l) => { const x = l.filter((s) => s.chiave === "esatto"); return x.length ? x : l; },
};

// {partite, altri}: le partite con i loro pronostici (uno per tipo, piu' le giocate dei progetti) e i pronostici che non
// stanno su una riga di partita, cioe' bollette e segnali live di TotalCorner.
// Con fino (un giorno) restano fuori le partite dei giorni dopo.
export function archivio(doc, fino = "9999") {
  const per = new Map(), altri = [], segnali = new Map();
  const partita = (it) => {
    const quando = String(it.quando || it.giorno || ""), giorno = quando.slice(0, 10), k = `${it.sport}|${giorno}|${norm(it.evento)}`;
    if (!per.has(k)) per.set(k, { k, sport: it.sport, giorno, quando, partita: it.evento, lega: it.comp || "", risultato: "", gol: null, primoTempo: "", corner: null, cartellini: null, grezze: [], giocate: [] });
    const p = per.get(k);
    risultati(p, it.risultato);
    return p;
  };
  for (const [progetto, sec] of Object.entries(doc?.progetti || {})) {
    for (const it of sec?.pronostici || []) {
      const scelte = it.scelte || [];
      if (String(it.quando || it.giorno || "").slice(0, 10) > fino) continue;
      if (it.tipo === "bolletta" || it.tipo === "segnale") {
        const giorno = String(it.giorno || it.quando || "").slice(0, 10);
        for (const s of scelte) {
          const r = { sport: it.sport || "Misto", giorno, quando: it.quando || giorno, partita: it.evento, lega: it.comp || "", risultato: it.risultato || "", progetto,
          tipo: it.tipo === "bolletta" ? "Bollette" : LIVE + s.mercato, mercato: s.mercato, selezione: s.selezione, prob: s.prob ?? null, quota: s.quota ?? null, esito: s.esito || null, giocata: false };
          // un segnale spento e riacceso e' la stessa giocata: una riga con l'ora della prima accensione e quelle dopo
          const c = it.tipo === "segnale" && chiaveSegnale(it, s), gia = c && segnali.get(c);
          if (!gia) { if (c) segnali.set(c, r); altri.push(r); continue; }
          const ore = [gia.quando, ...(gia.riaccesi || []), r.quando].sort();
          Object.assign(gia, { quando: ore[0], riaccesi: ore.slice(1), esito: r.esito ?? gia.esito, risultato: r.risultato || gia.risultato });
        }
        continue;
      }
      const p = partita(it);
      for (const s of scelte) (progetto === "mercati" || progetto === "tennis" ? p.grezze : p.giocate).push({ ...s, progetto, tipo: tipoDi(s.mercato, s.selezione) });
    }
  }
  const partite = [];
  for (const { grezze, giocate, ...p } of per.values()) {
    // le partite che la VM segue solo per i corner non compaiono in nessuna sezione dell'app
    if (!giocate.length && grezze.every((s) => s.mercato === "Corner")) continue;
    const gruppi = Map.groupBy ? Map.groupBy(grezze, (s) => s.tipo) : grezze.reduce((m, s) => m.set(s.tipo, [...(m.get(s.tipo) || []), s]), new Map());
    const pron = [...gruppi].map(([tipo, l]) => {
      const s = piuProbabile((mostrati[tipo] || ((x) => x))(l));
      return { tipo, mercato: s.mercato, selezione: s.selezione, prob: s.prob ?? null, quota: s.quota ?? null, esito: s.esito || null, giocata: false };
    });
    const x = segno(gruppi.get("Doppia chance") || [], p.gol);
    if (x) pron.push({ ...x, giocata: false });
    // le giocate di Betwin, BasketBet e VolleyBet: uguali a un pronostico gia' in elenco lo segnano, altrimenti si aggiungono
    for (const g of giocate) {
      const uguale = pron.find((r) => r.tipo === g.tipo && r.selezione === g.selezione);
      if (uguale) Object.assign(uguale, { giocata: true, quota: g.quota ?? uguale.quota, esito: uguale.esito ?? (g.esito || null) });
      else pron.push({ tipo: g.tipo, mercato: g.mercato, selezione: g.selezione, prob: g.prob ?? null, quota: g.quota ?? null, esito: g.esito || null, giocata: true });
    }
    pron.sort((a, b) => ordine(a) - ordine(b) || a.tipo.localeCompare(b.tipo, "it", { numeric: true }) || a.giocata - b.giocata);
    // una cella per colonna: il conto della riga e' quello che si vede in tabella
    const celle = (COLONNE[p.sport] || []).map(([t]) => pron.find((r) => r.tipo === t) || null);
    partite.push({ ...p, pron, celle, conto: conta(celle.filter(Boolean)) });
  }
  partite.sort((a, b) => a.quando.localeCompare(b.quando) || a.partita.localeCompare(b.partita, "it"));
  return { partite, altri };
}

const ordine = (r) => (r.tipo.startsWith(LIVE) ? 200 : r.tipo === "Bollette" ? 300 : posMercato(r.mercato));

// Centrati su vinti e persi (i rimborsati non contano), con la media delle probabilita' previste.
export function conta(l) {
  const c = l.filter(chiuso), vinti = c.filter((p) => p.esito === "won").length, prob = c.filter((p) => p.prob > 0);
  return { totale: l.length, chiusi: c.length, vinti, persi: c.length - vinti, pct: c.length ? uno((vinti / c.length) * 100) : null,
    previsti: prob.length ? uno(prob.reduce((a, p) => a + p.prob, 0) / prob.length) : null };
}

// Basket, per leggere l'esito a colpo d'occhio: la squadra col suo nome corto ("Hornets +13.5") e che cosa ha fatto
// ("persa di 6", "119 punti"). Una squadra con +13.5 centra anche se perde, purche' di meno di 13.5 punti.
const corto = (nome) => (/ Trail Blazers$/.test(nome) ? "Trail Blazers" : nome.split(" ").pop());
export function cellaBasket(r, p) {
  const [casa, osp] = p.partita.split(" - "), sel = String(r.selezione), squadra = [casa, osp].find((n) => n && (sel === n || sel.startsWith(`${n} `)));
  if (!squadra) return { testo: sel, fatto: "" };
  const testo = (corto(squadra) + sel.slice(squadra.length)).replace(/ punti$/, "");
  if (!p.gol) return { testo, fatto: "" };
  const [suoi, altri] = squadra === casa ? p.gol : [p.gol[1], p.gol[0]], d = suoi - altri;
  return { testo, fatto: r.tipo === "Punti squadra" ? `${suoi} punti` : `${d > 0 ? "vinta" : "persa"} di ${Math.abs(d)}` };
}

// I giorni con partite di uno sport, dal piu' recente: [{giorno, n, chiuse}].
export function giorni(partite, sport) {
  const m = new Map();
  for (const p of partite) if (p.sport === sport) { const g = m.get(p.giorno) || { giorno: p.giorno, n: 0, chiuse: 0 }; g.n++; g.chiuse += p.conto.chiusi > 0; m.set(p.giorno, g); }
  return [...m.values()].sort((a, b) => b.giorno.localeCompare(a.giorno));
}
// Il giorno da aprire: l'ultimo con almeno meta' delle partite finite.
export const giornoIniziale = (l) => (l.find((g) => g.chiuse * 2 >= g.n) || l[0])?.giorno || "";

// Tutti i pronostici in fila, ognuno con la sua partita.
export const inFila = ({ partite, altri }) => [...partite.flatMap((p) => p.pron.map((r) => ({ ...r, sport: p.sport, giorno: p.giorno, quando: p.quando, partita: p.partita, lega: p.lega,
  risultato: r.mercato === "Corner" ? (p.corner === null ? "" : `${p.corner} corner`) : r.mercato === "Cartellini" ? (p.cartellini === null ? "" : `${p.cartellini} cartellini`) : r.mercato === "Primo tempo" && p.primoTempo ? `${p.risultato} (1T ${p.primoTempo})` : p.risultato }))), ...altri];

const raggruppa = (l, chiave) => { const m = new Map(); for (const x of l) { const k = chiave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };

// Un gruppo per sport e tipo, con i conti: [{k, sport, tipo, righe, totale, chiusi, vinti, ...}].
const SPORT = ["Calcio", "Basket", "Pallavolo", "Tennis", "Misto"];
export function perTipologia(fila) {
  return [...raggruppa(fila, (r) => `${r.sport}|${r.tipo}`)].map(([k, righe]) => ({ k, sport: righe[0].sport, tipo: righe[0].tipo, righe, ...conta(righe) }))
    .sort((a, b) => SPORT.indexOf(a.sport) - SPORT.indexOf(b.sport) || ordine(a.righe[0]) - ordine(b.righe[0]) || a.tipo.localeCompare(b.tipo, "it", { numeric: true }));
}
// I singoli esiti di un tipo (1, X, 2; Over, Under...), dal piu' frequente.
export const nomeEsito = (r) => (r.tipo === "Bollette" ? "" : esitoDi({ ...r, mercato: r.mercato === "Prossimo gol" ? "1X2" : r.mercato }) ?? "");
export const perEsito = (righe) => [...raggruppa(righe, nomeEsito)].filter(([e]) => e).map(([esito, l]) => ({ esito, ...conta(l) })).sort((a, b) => b.totale - a.totale || a.esito.localeCompare(b.esito, "it", { numeric: true }));
