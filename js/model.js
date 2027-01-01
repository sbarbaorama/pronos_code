// Dati dell'app: sezioni dal feed della VM (sezioni.json) + TotalCorner live e bollette (pronostici.json).
import { bandiera } from "./bandiere.js";

const HEAD = ["Data", "Partita", "Lega", "Pronostico", "Quota", "Prob. %"];

export const dateColumn = (colonne) => colonne.findIndex((c) => ["Date", "Data", "date"].includes(c));
export const legaColumn = (colonne) => (colonne || []).findIndex((c) => ["League", "Lega", "league"].includes(c));
// Partita di coppa: il nome della competizione contiene "cup", "coppa", "copa", "pokal" o "taça"
// (FA Cup, CEV Cup, Coppa Italia, Supercoppa, Copa del Rey, DFB-Pokal, Taça de Portugal...).
export const diCoppa = (lega) => /cup|coppa|copa|pokal|\bta[cç]a\b/i.test(String(lega ?? ""));
// Quante righe della sezione sono di coppa (null se la sezione non ha la colonna del campionato).
export function quanteCoppe(sec, day = "") {
  const li = legaColumn(sec.colonne), di = dateColumn(sec.colonne);
  if (li < 0) return null;
  return sec.righe.filter((r) => diCoppa(r[li]) && (!day || di < 0 || String(r[di]).slice(0, 10) === day)).length;
}

function fromItems(id, titolo, sport, items, giorni) {
  const righe = [], gambe = [], dettagli = [];
  for (const it of items) {
    const day = String(it.giorno || it.quando || "").slice(0, 10);
    if (giorni.length && !giorni.includes(day)) continue;
    const s = (it.scelte || [])[0] || {};
    const quota = s.quota ? Number(s.quota) : 0;
    const when = String(it.quando || it.giorno || "").replace("T", " ");
    righe.push([when, it.evento || "", it.comp || "", s.selezione || s.etichetta || "", quota ? quota.toFixed(2) : "",
      s.prob != null ? String(s.prob) : ""]);
    const sel = (it.selezioni || []).map((x) => ({ quando: String(x.quando || "").replace("T", " "), evento: x.evento || "",
      mercato: x.mercato || "", selezione: x.selezione || "", quota: x.quota ? Number(x.quota).toFixed(2).replace(".", ",") : "", esito: x.esito || "", ...(x.ref ? { ref: x.ref } : {}) }));
    dettagli.push(sel);
    gambe.push(it.selezioni?.length
      ? it.selezioni.map((x) => ({ e: x.evento || "", m: x.mercato || titolo, s: x.selezione || "", o: x.quota ? Number(x.quota) : 0 }))
      : [{ e: it.evento || "", m: s.mercato || titolo, s: s.selezione || s.etichetta || "", o: quota }]);
  }
  return { id, titolo, sport, colonne: HEAD, righe, gambe, dettagli, html: null };
}

// Nome del campionato da mostrare: con la bandiera davanti la sigla del paese finale non serve ("🇵🇱 TAURON Liga (PL)" ->
// "🇵🇱 TAURON Liga"); senza bandiera resta com'e'. Su Windows le bandiere le disegna il font "Bandiere" (fonts/twemoji-flags.woff2).
const BANDIERA = /^(\p{Regional_Indicator}{2}|\u{1F3F4}[\u{E0020}-\u{E007F}]+|\p{Extended_Pictographic}\uFE0F?)\s*/u;
export const nomeLega = (s) => {
  const t = String(s ?? "").trim(), m = BANDIERA.exec(t);
  if (!m) {
    // senza bandiera ma con la sigla del paese ("Divizia A1 (RO)", come arriva la pallavolo): la bandiera si aggiunge qui
    const sg = /\(([A-Z]{2,3})\)\s*$/.exec(t), b = sg ? bandiera(sg[1]) : "";
    return b ? nomeLega(`${b} ${t}`) : t;
  }
  // Inghilterra, Scozia e Galles: il font non ha le loro bandiere, si usa quella del Regno Unito e resta la sigla
  // (serve a distinguere, per esempio, la Championship inglese da quella scozzese)
  // e lo stesso l'Irlanda del Nord, che arriva gia' con quella del Regno Unito: "🇬🇧 Premiership (NIR)"
  if (/\(NIR\)\s*$/.test(t)) return t;
  if (m[1].startsWith("\u{1F3F4}")) return `\u{1F1EC}\u{1F1E7} ${t.slice(m[0].length).trim()}`;
  return `${m[1]} ${t.slice(m[0].length).replace(/\s*\((?:[A-Z]{2,3}-)?[A-Z]{2,5}\)\s*$/, "").trim()}`;
};

// --- tempo -------------------------------------------------------------------------------------
const dd = (n) => String(n).padStart(2, "0");
export const isoGiorno = (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
const isoMinuto = (d) => `${isoGiorno(d)} ${dd(d.getHours())}:${dd(d.getMinutes())}`;

// La partita e' gia' iniziata? Senza un'ora precisa non si sa: false.
export const iniziata = (quando, adesso = new Date()) => {
  const t = String(quando ?? "").replace("T", " ").slice(0, 16);
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(t) && t <= isoMinuto(adesso);
};

// Quando finisce una partita non si sa: resta negli elenchi per 2 ore dall'inizio, segnata "in corso".
export const DURATA_MIN = 120;
export const finita = (quando, adesso = new Date()) => iniziata(quando, new Date(adesso.getTime() - DURATA_MIN * 60000));
export const inCorso = (quando, adesso = new Date()) => iniziata(quando, adesso) && !finita(quando, adesso);

// Copia della sezione senza le partite finite. Bollette, classifiche e sezioni senza data restano come sono.
export function nascondiFinite(sec, adesso = new Date()) {
  const di = dateColumn(sec.colonne || []);
  if (di < 0 || sec.gambe || String(sec.id).startsWith("classifiche")) return sec;
  return { ...sec, righe: sec.righe.filter((r) => !finita(r[di], adesso)) };
}

// Le righe di una sezione secondo l'inizio: solo quelle ancora da giocare, oppure solo quelle di oggi gia' iniziate, in corso e finite.
// Le bollette (piu' partite in una riga), le classifiche e le sezioni senza data restano come sono; soloIniziate le lascia fuori (null).
const filtraRighe = (sec, resta) => { const ok = sec.righe.map(resta); return ok.every(Boolean) ? sec : { ...sec, righe: sec.righe.filter((_, i) => ok[i]), ...(sec.tutte ? { tutte: sec.tutte.filter((_, i) => ok[i]) } : {}) }; };
const senzaInizio = (sec) => dateColumn(sec.colonne || []) < 0 || sec.gambe || String(sec.id).startsWith("classifiche");
export function soloDaGiocare(sec, adesso = new Date()) {
  const di = dateColumn(sec.colonne || []);
  return senzaInizio(sec) ? sec : filtraRighe(sec, (r) => !iniziata(r[di], adesso));
}
export function soloIniziate(sec, adesso = new Date()) {
  const di = dateColumn(sec.colonne || []), da = isoGiorno(new Date(adesso.getTime() - 6 * 3600e3)); // fino alle 6 valgono ancora le partite della sera
  return senzaInizio(sec) ? null : filtraRighe(sec, (r) => iniziata(r[di], adesso) && String(r[di]).slice(0, 10) >= da);
}

const spostato = (d, n) => isoGiorno(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));

export function nomeGiorno(giorno, adesso = new Date()) {
  const noti = { [spostato(adesso, 0)]: "Oggi", [spostato(adesso, 1)]: "Domani", [spostato(adesso, -1)]: "Ieri" };
  return noti[giorno] || `${giorno.slice(8, 10)}/${giorno.slice(5, 7)}`;
}

// Freschezza dei dati: la VM ripubblica solo se qualcosa cambia, quindi conta il giorno del feed, non l'ora.
export function statoDati(feed, adesso = new Date()) {
  if (!feed?.generato) return { vecchio: true, testo: "In attesa della VM" };
  const g = String(feed.generato), giorno = g.slice(0, 10), ora = g.slice(11, 16), nome = nomeGiorno(giorno, adesso);
  if (nome === "Oggi") return { vecchio: (feed.giorni?.[0] || giorno) < isoGiorno(adesso), testo: `Aggiornato oggi alle ${ora}` };
  return { vecchio: true, testo: `Dati ${nome === "Ieri" ? "di ieri" : `del ${nome}`}, ore ${ora}` };
}

// Sezioni tolte dall'app (un feed vecchio puo' ancora contenerle).
const DISMESSE = ["calcio_modello_book", "calcio_1x2"];
// Non e' un elenco di pronostici: la legge la scheda della partita (js/commento.js) e dell'arbitro (js/arbitri.js).
const DATI = ["forma", "arbitri"];
const IDENT = ["date", "Date", "Data", "home_team", "away_team", "Home", "Away", "Casa", "Ospite", "game", "pick", "market"];

// La stessa partita (data + squadre) compare una volta sola, nella posizione della prima e con i valori dell'ultima.
export function dedupe(colonne, righe) {
  const idx = IDENT.map((c) => colonne.indexOf(c)).filter((i) => i >= 0);
  if (idx.length < 2) return righe;
  const found = new Map();
  for (const r of righe) found.set(idx.map((i) => r[i]).join("\u0001"), r);
  return [...found.values()];
}

// Elenco ordinato delle sezioni: quelle del feed della VM, poi le bollette (da pronostici.json).
export function buildSections(feed, pron) {
  const out = [];
  const giorni = feed?.giorni || [];
  for (const [id, s] of Object.entries(feed?.sezioni || {})) {
    if (DISMESSE.includes(id) || DATI.includes(id)) continue;
    out.push({ id, ...s, righe: dedupe(s.colonne || [], s.righe || []), gambe: null });
  }
  const prog = pron?.progetti || {};
  const bollette = Object.entries(prog).filter(([nome]) => nome !== "totalcorner")
    .flatMap(([, p]) => (p?.pronostici || []).filter((x) => x.tipo === "bolletta"));
  if (bollette.length) out.push(fromItems("bollette", "Bollette", "misto", bollette, giorni));
  return out;
}

// senzaCoppe: toglie le partite di coppa (competizioni con cup, coppa, copa, pokal o taça nel nome).
export function filterRows(sec, { day = "", q = "", senzaCoppe = false } = {}) {
  const di = dateColumn(sec.colonne), li = senzaCoppe ? legaColumn(sec.colonne) : -1;
  const needle = q.trim().toLowerCase();
  const out = [];
  sec.righe.forEach((r, i) => {
    if (day && di >= 0 && String(r[di]).slice(0, 10) !== day) return;
    if (li >= 0 && diCoppa(r[li])) return;
    if (needle && !r.join(" ").toLowerCase().includes(needle)) return;
    out.push({ riga: r, i });
  });
  return out;
}

export function toCsv(colonne, righe) {
  const cell = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
  return [colonne, ...righe].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

// Risposte della VM (HTML di Telegram): si escapa tutto e si riammettono solo b, i, code.
export function safeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/&lt;(\/?)(b|i|code)&gt;/g, "<$1$2>");
}

// --- ordinamento, formattazione, colonne -----------------------------------------------------
const NUM = /^-?\d+([.,]\d+)?$/;
const toNum = (v) => Number(String(v).replace(",", "."));
const PESO = { BASSA: 1, LOW: 1, MEDIA: 2, MEDIUM: 2, ALTA: 3, HIGH: 3 };

// Ordina [{riga, i}] per la colonna col; i vuoti restano sempre in fondo. col < 0 = ordine originale.
export function sortRows(rows, col, dir = "asc") {
  if (col < 0) return [...rows];
  const sign = dir === "desc" ? -1 : 1;
  return rows.map((r, k) => [r, k]).sort(([a, ka], [b, kb]) => {
    const x = String(a.riga[col] ?? ""), y = String(b.riga[col] ?? "");
    if (!x && !y) return ka - kb;
    if (!x) return 1;
    if (!y) return -1;
    const px = PESO[x.toUpperCase()], py = PESO[y.toUpperCase()];
    const c = px && py ? px - py : NUM.test(x) && NUM.test(y) ? toNum(x) - toNum(y) : x.localeCompare(y, "it", { sensitivity: "base" });
    return c ? sign * c : ka - kb;
  }).map(([r]) => r);
}

const QUOTA = /^(q[.\s]|q[1x2]$|quota|odds?$|odd_|fair_)/i;
const TEAM = /^(home|away|home_team|away_team|casa|ospite)$/i;
const PICK = /^(segno|selezione|pick|favorite|favorite_team|favourite_team|favorita|team|best|scelta|handicap|totale set|punti squadra)$/i;
const PERC = /prob.*%|^finale|^[ou]\d[.,]\d%?$|^gg\s*%?$/i;
const PROB = /(^|_)prob($|_)|^p$|_p$/i;
const LEVEL = { ALTA: "alta", HIGH: "alta", MEDIA: "media", MEDIUM: "media", BASSA: "bassa", LOW: "bassa" };
const it = (n, d) => n.toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: d });

// Testo da mostrare e classi CSS di una cella, dal nome della colonna e dal valore grezzo.
export function formatCell(col, value) {
  const v0 = String(value ?? "").trim();
  const v = /^(lega|league|campionato|competition|torneo)$/i.test(col) ? nomeLega(v0) : v0;
  if (/^(date|data)$/i.test(col)) {
    const m = v.match(/^\d{4}-(\d{2})-(\d{2})(?:[ T](\d{2}:\d{2}))?/);
    return { text: m ? `${m[2]}/${m[1]}${m[3] ? " " + m[3] : ""}` : v, cls: "date" };
  }
  if (col === "Altre quote") return { text: v.split(";").map((x) => x.replace(/^([OU])([\d.]+)=([\d.]+) (.+)$/, (_, l, n, q, b) => `${l === "O" ? "Over" : "Under"} ${n}: ${Number(q).toFixed(2).replace(".", ",")} ${b}`)).join(" · "), cls: "testo" };
  if (/(^|\s)rk$|^pos\. /i.test(col)) {
    const n = toNum(v);
    return { text: v, cls: `num rk${NUM.test(v) ? (n <= 4 ? " rk-alta" : n >= 11 ? " rk-bassa" : "") : ""}` };
  }
  if (/form$/i.test(col)) return { text: v.toUpperCase().replace(/[^WDL]/g, ""), cls: "forma" };
  if (/fiducia|confidence/i.test(col)) {
    const lv = LEVEL[v.toUpperCase()];
    return { text: v.toUpperCase(), cls: lv ? `badge ${lv}` : "badge" };
  }
  if (TEAM.test(col)) return { text: v, cls: "forte squadra" };
  if (PICK.test(col)) return { text: v, cls: `forte pick${/^goal$/i.test(v) ? " goal" : /^no goal$/i.test(v) ? " nogoal" : ""}` };
  if (/equa$/i.test(col) && NUM.test(v)) return { text: toNum(v).toFixed(2).replace(".", ","), cls: "num" };
  if (QUOTA.test(col) && (!v || NUM.test(v))) return { text: v ? toNum(v).toFixed(2).replace(".", ",") : "", cls: "num quota" };
  if (/^(corner (fatti|subiti)|cartellini attesi|media arbitro|media campionato|(presi|provocati) (casa|ospite))/i.test(col) && NUM.test(v)) return { text: toNum(v).toFixed(1).replace(".", ","), cls: "num" };
  if (NUM.test(v)) {
    const n = toNum(v), p1 = Math.round(n * 10) / 10;
    if (/^valore/i.test(col)) return { text: `${n > 0 ? "+" : ""}${it(p1, 1)}%`, cls: n >= 0 ? "num pos" : "num neg" };
    if (PROB.test(col) && Math.abs(n) <= 1 && !Number.isInteger(n)) return { text: `${it(n * 100, 0)}%`, cls: "num prob" };
    if (PERC.test(col) && n >= 0 && n <= 100) return { text: `${it(p1, 1)}%`, cls: "num prob" };
    return { text: Number.isInteger(n) ? String(n) : it(Math.round(n * 10) / 10, 1), cls: "num" };
  }
  return { text: v, cls: "testo" };
}

const LABELS = { date: "Data", data: "Data", league: "Lega", league_name: "Lega", home: "Casa", home_team: "Casa",
  away: "Ospite", away_team: "Ospite", favorite_team: "Favorita", favorite_prob: "Prob. fav.", favorite: "Fav.",
  "gol ospite": "Gol osp.", "corner fatti casa": "Fatti casa", "corner subiti casa": "Subiti casa", "corner fatti ospite": "Fatti osp.", "corner subiti ospite": "Subiti osp." };

export function label(col) {
  const k = String(col).toLowerCase();
  if (LABELS[k]) return LABELS[k];
  return /^[a-z0-9]+(_[a-z0-9]+)+$/.test(col) ? col[0].toUpperCase() + col.slice(1).replace(/_/g, " ") : col;
}

export const toggleHidden = (hidden, name) => (hidden.includes(name) ? hidden.filter((h) => h !== name) : [...hidden, name]);

// Colonne tecniche nascoste di partenza nelle sezioni larghe; "Mostra tutte" le riporta in vista.
const NASCOSTE = {
  calcio_favorita: ["Margine", "Concordi", "Calo q. %", "Ens 1%", "Ens X%", "Ens 2%", "Q1", "QX", "Q2", "xG H", "xG A", "Best", "O2.5%", "GG%", "Modo"],
  calcio_segno1: ["Calo q. %", "1 %", "X %", "2 %", "xG H", "xG A", "Best", "Top 3 score", "O1.5", "O2.5", "O3.5", "Modo"],
  calcio_segno2: ["Calo q. %", "1 %", "X %", "2 %", "xG H", "xG A", "Best", "Top 3 score", "O1.5", "O2.5", "O3.5", "Modo"],
  calcio_over15: ["Country", "Pl_H", "Pl_A", "O3.5", "Modo"],
  basket_favorite: ["fair_home", "fair_away", "margin", "sigma", "sigma_total"],
};
export const defaultHidden = (id, colonne) => (NASCOSTE[id] || []).filter((c) => colonne.includes(c));

// Voci del menu "Ordina" (telefono): ordine originale + crescente/decrescente per ogni colonna visibile.
export function sortOptions(colonne, hidden = []) {
  const out = [{ value: "-1", label: "Ordine originale" }];
  colonne.forEach((c, i) => {
    if (hidden.includes(c)) return;
    out.push({ value: `${i}:asc`, label: `${label(c)} ▲` }, { value: `${i}:desc`, label: `${label(c)} ▼` });
  });
  return out;
}

// Nota sotto la tabella di una sezione.
export function notaSezione(id, sport) {
  if (id === "calcio_prime_ultime") return "Il risultato dell'ultima partita giocata è quello più a sinistra.";
  if (id === "calcio_segno1" || id === "calcio_segno2") return `Partite in cui il modello dà alla vittoria ${id === "calcio_segno1" ? "della squadra di casa" : "della squadra in trasferta"} almeno la soglia dei report della VM (REPORT_MIN_PROB, di partenza 60%). Il segno 2 la supera di rado: in molti giorni l'elenco è vuoto.`;
  if (id === "calcio_ou") return "Over 1.5: solo le partite che per il modello della VM superano l'80% (con le quote la probabilità può scendere un po' sotto). Over 2.5 / 3.5 e Under: una scelta per partita, la linea con almeno il 65%, altrimenti Over 2.5 e l'Under più probabile. In più, l'Over 3.5 di ogni partita che arriva almeno al 50%: è una scelta incerta, circa una su due. Le probabilità sono la media fra i modelli della VM e le quote Bet365 senza margine (senza quote, solo i modelli); la quota è Bet365 dove Betwin l'ha scaricata. Gli esiti sono nello Storico.";
  if (["calcio_doppia", "calcio_multigol", "calcio_under", "calcio_over", "calcio_primo_tempo", "calcio_esatto"].includes(id))
    return "Calcolata dall'app: la media fra gli xG di «Dati delle partite» (gol con Poisson e correzione Dixon-Coles) e le quote Bet365 senza margine; dove le quote mancano, solo i modelli. Il primo tempo vale il 45% dei gol attesi. Il risultato esatto è il punteggio più probabile per il segno previsto (un pareggio se 1 e 2 sono quasi alla pari); accanto, gli altri due più probabili. Doppia chance, under, over, primo tempo e risultato esatto hanno la quota Bet365 dove Betwin l'ha scaricata; il multigol ha la quota equa (100 / probabilità), non del bookmaker. Gli esiti sono nello Storico.";
  if (id === "calcio_multi_esiti") return "I cinque «Risultato esatto multi esiti» di Sisal, solo tempi regolamentari. La probabilità di un gruppo è la somma di quelle dei suoi punteggi, dagli stessi calcoli del risultato esatto; «Altro» sono i punteggi con almeno 5 gol di una squadra. Una riga per partita con il gruppo più probabile: «Il migliore» confronta tutti e cinque, e vince quasi sempre il 4 o il 5 perché hanno i gruppi più larghi (che di norma pagano meno); gli altri pulsanti mostrano un solo multi esiti. Il secondo e il terzo si aggiungono da «Colonne». Aprendo la riga ci sono tutti i gruppi con la quota equa (100 / probabilità): un gruppo conviene quando la quota di Sisal è più alta della sua quota equa. Le quote di Sisal non vengono scaricate: si scrivono a mano nella multipla. Gli esiti sono nello Storico.";
  if (id === "calcio_squadra") return "Quale squadra segna almeno un gol («segna») o almeno due («over 1.5»), dagli stessi calcoli del risultato esatto. Sulle 347 partite dal 12 al 28/12/2026: la favorita segna, previsto 82% e uscito 85%; la sfavorita 67% e 72%. La quota è Bet365 dove Betwin l'ha scaricata; altrimenti c'è solo quella equa (100 / probabilità): sotto quella non conviene. Gli esiti sono nello Storico.";
  if (id === "calcio_combo") return "Sulla favorita, dagli stessi calcoli del risultato esatto. «1X + Over 1.5»: non perde e ci sono almeno 2 gol. «Vince di 2+»: almeno due gol di scarto (handicap 0:1). «Rimborso se pari»: se pareggia la puntata torna, e la probabilità non conta i pareggi. La quota è Bet365 dove Betwin l'ha scaricata, tranne «favorita o X + Over 1.5», che lì non c'è: la trovi a mano e la confronti con quella equa (100 / probabilità). Sotto quella non conviene. Gli esiti sono nello Storico.";
  if (id === "volley_valore") return "La favorita vincente con almeno l'80% per il modello, quota fino a 1,45 e probabilità × quota di almeno 1: per esempio, 90% a quota 1,16 fa 1,04. Sotto la «Quota minima» la giocata, in media, perde: controllala prima di giocare. Le partite senza quota non ci sono.";
  if (id === "volley_set") return "Calcolata dall'app dalla probabilità di vittoria di «Tutte le partite»: con lo stesso modello della VM, dove chi vince un set parte un po' avanti nel successivo: 3-0, 3-1, 3-2.";
  if (id === "basket_handicap") return "Calcolata dall'app dallo scarto previsto delle favorite e dal totale delle linee alternative (distribuzione normale). La quota è equa, non del bookmaker. Gli esiti sono nello Storico.";
  if (id === "calcio_cartellini") return "Sezione in prova, in 18 campionati: Inghilterra, Scozia, Italia, Spagna, Germania, Francia, Paesi Bassi, Belgio e Portogallo. Il giallo vale 1 e il rosso 2, come nella regola di Bet365. Il nome dell'arbitro apre le sue statistiche. Il calcolo unisce la media dell'arbitro designato, i cartellini che le due squadre prendono e fanno prendere, e quanto la partita è equilibrata; una media fatta su poche gare conta meno. Over e Under: la linea più lontana con almeno il 65%. Prova su 9.932 partite da agosto 2025 al 31/12/2026: Over 2.5 previsto 76% e uscito 78%, Over 4.5 42% e 44%, Under 6.5 83% e 83%. Fuori da Inghilterra e Scozia la prova è senza arbitro: quanto conta lì non è ancora misurato. Non sappiamo ancora se basta a battere le quote, quindi i consigli e le bollette automatiche non la usano, a meno di scegliere «Cartellini» fra i tipi della strategia. Bet365 dà di solito la quota di una linea sola: dove manca c'è quella di un altro bookmaker, con il suo nome (solo per confronto: non entra nel valore né nella multipla), altrimenti quella calcolata (100 / probabilità), con ≈ e «calc.». Senza arbitro designato la previsione è più debole: fuori da Inghilterra e Scozia il nome può arrivare solo il giorno della partita (si controlla la mattina, alle 12 e alle 17). Gli esiti arrivano dopo qualche giorno, nello Storico.";
  if (id === "calcio_corner") return "Corner attesi dalla linea del bookmaker su TotalCorner (75%) e dalle ultime partite delle due squadre (25%). Over e Under: la linea più lontana con almeno l'80%. Corner fatti e subiti: la media a partita di ogni squadra nelle sue ultime 15 partite (almeno 5, altrimenti la cella è vuota), in casa e fuori insieme. Sulle ultime tre settimane le probabilità sono risultate giuste, ma la linea del bookmaker resta difficile da battere. Solo le partite presenti anche in «Dati delle partite». La quota è quella Bet365 della stessa linea, dove Betwin l'ha scaricata; altrimenti è equa. Gli esiti sono nello Storico.";
  if (sport === "volley") return "Nella pallavolo le quote del bookmaker non ci sono sempre: gli eventi senza quota restano fuori dal totale.";
  return "";
}

// --- campionato di una partita -----------------------------------------------------------------
const chiaveLega = (quando, partita) => `${String(quando ?? "").slice(0, 10)}|${String(partita ?? "").trim().toLowerCase()}`;

// Map("giorno|partita" -> campionato) da tutte le sezioni del feed, comprese le partite gia' iniziate.
export function leghePartite(sections) {
  const out = new Map();
  for (const s of sections) {
    const col = s.colonne || [], trova = (...nomi) => col.findIndex((c) => nomi.includes(String(c).toLowerCase()));
    const d = dateColumn(col), l = trova("league", "lega"), h = trova("home", "home_team", "casa"), a = trova("away", "away_team", "ospite"), p = trova("partita", "game");
    if (s.gambe || d < 0 || l < 0 || ((h < 0 || a < 0) && p < 0)) continue;
    for (const r of s.righe) {
      const k = chiaveLega(r[d], h >= 0 && a >= 0 ? `${r[h]} - ${r[a]}` : r[p]);
      if (r[l] && !out.has(k)) out.set(k, r[l]);
    }
  }
  return out;
}

// Campionato di una selezione di una bolletta; le partite di BasketBet (ref "bb:") sono sempre NBA. "" se non si conosce.
export const legaDi = (mappa, x) => mappa.get(chiaveLega(x.quando, x.evento)) || (String(x.ref || "").startsWith("bb:") ? "NBA" : "");

// La partita dell'elenco a cui si riferisce la selezione di una bolletta: stesso giorno e stesse squadre. Con piu' partite
// uguali (squadre con lo stesso nome in due sport) quella con l'orario giusto, e nel dubbio nessuna.
export function partitaDi(partite, x) {
  const k = chiaveLega(x.quando, x.evento), stesse = partite.filter((p) => chiaveLega(p.quando, p.partita) === k);
  if (stesse.length < 2) return stesse[0] || null;
  const ora = (v) => String(v ?? "").replace("T", " ").slice(0, 16), giuste = stesse.filter((p) => ora(p.quando) === ora(x.quando));
  return giuste.length === 1 ? giuste[0] : null;
}
