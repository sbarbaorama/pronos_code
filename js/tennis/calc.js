// Conti del tennis, portati qui da tennisbet_app: commento, numeri dei tennisti, classifiche. Senza schermate: si provano con node --test.
export const VECCHIE = 3 * 3600;     // le quote arrivano ogni ora: oltre, i pronostici si nascondono

export const perc = (x) => `${Math.round(x * 100)}%`;
// «al 75%» ma «all'86%»: davanti a 1, 8, 11 e da 80 a 89 l'articolo si elide.
export const conArticolo = (prep, n) => { const [s, e] = { il: ["il ", "l'"], al: ["al ", "all'"], del: ["del ", "dell'"] }[prep]; return `${n === 1 || n === 8 || n === 11 || (n >= 80 && n < 90) ? e : s}${n}%`; };
export const segno = (x) => `${x < 0 ? "−" : "+"}${Math.abs(x * 100).toFixed(1).replace(".", ",")}%`;
export const quota = (x) => x.toFixed(2).replace(".", ",");
export const migliaia = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const euro = (x) => `${x < 0 ? "−" : x > 0 ? "+" : ""}${Math.abs(x).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, ".")} €`;

// Particelle che in un cognome non bastano da sole: «Botic van de Zandschulp».
export const cognome = (n) => n.split(" ").slice(1).join(" ") || n;
export const breve = (n) => { const p = n.split(" "); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(" ")}` : n; };
export const torneo = (t) => (/Davis Cup/.test(t) ? "Coppa Davis" : /BJK|Billie Jean/.test(t) ? "BJK Cup" : t.replace(/ Masters$/, ""));

// Pronostici ancora giocabili: quote fresche e partita non iniziata.
export function giocabili(doc, ora, tour = "") {
  if (!doc || ora - doc.quote_ts > VECCHIE) return [];
  return doc.partite.filter((p) => p.inizio > ora && (!tour || p.tour === tour));
}
export const ordina = (lista, come) => [...lista].sort((a, b) => (come === "prob" ? b.p - a.p : 0) || a.inizio - b.inizio);

// La quota da giocare è quella di adesso; se manca vale quella a cui è uscito il pronostico.
export const quotaOra = (p) => p.ora?.quota ?? p.quota;
export const servono = (q) => Math.round(100 / q);

// Cerca nei nomi senza badare a maiuscole e accenti.
const piano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const corrisponde = (nome, testo) => piano(testo).split(/\s+/).every((p) => piano(nome).includes(p));

// ------------------------------------------------ numeri dei tennisti

// Ordine dei numeri scritto da schede.py (tennisbet): una riga per anno e superficie.
const VOCI = ["v", "p", "tit", "fin", "ace", "df", "prima", "p1", "p2", "tenuti", "salvate", "risposta", "break", "convertite", "tbv", "tbp", "dv", "dp", "v10", "p10", "v50", "p50", "primo", "dopo", "rimonta", "game", "due",
  // in coda, solo nelle schede: bilanci, set dal 2° al 5°, e quante volte su 100 si va oltre una soglia (g18 = più di 18,5 game)
  ..."v3 p3 v5 p5 set2 set3 set4 set5 bv bp vL pL vR pR brk g18 g20 g22 g24 a2 a5 a8 a11 d1 d3 d5 b1 b2 b3 b4 t0 t1".split(" ")];
export const voci = (num, periodo, sup = "T") => { const r = num?.[periodo]?.[sup]; return r ? Object.fromEntries(VOCI.map((k, i) => [k, r[i]])) : null; };
export const quote100 = (v, p) => (v + p ? v / (v + p) : null);
export const decimale = (x) => String(x).replace(".", ",");

// Codici del comitato olimpico -> bandiera. Russi e bielorussi giocano senza bandiera; chi manca resta senza.
const ISO = "KSA SA MAR MA QAT QA SGP SG UAE AE ALG DZ ARG AR ARM AM AUS AU AUT AT BEL BE BIH BA BOL BO BRA BR BUL BG CAN CA CHI CL CHN CN COL CO CRO HR CYP CY CZE CZ DEN DK ECU EC EGY EG ESP ES EST EE FIN FI FRA FR GBR GB GEO GE GER DE GRE GR HKG HK HUN HU INA ID IND IN IRL IE ISR IL ITA IT JPN JP KAZ KZ KOR KR LAT LV LTU LT LUX LU MDA MD MEX MX MKD MK MON MC MNE ME NED NL NOR NO NZL NZ PAR PY PER PE PHI PH POL PL POR PT PUR PR ROU RO RSA ZA SLO SI SRB RS SUI CH SVK SK SWE SE THA TH TPE TW TUN TN TUR TR UKR UA URU UY USA US UZB UZ VEN VE VIE VN".split(" ");
const PAESE = Object.fromEntries(ISO.flatMap((x, i) => (i % 2 ? [] : [[x, ISO[i + 1]]])));
export function bandiera(naz) {
  const p = PAESE[naz];
  return p ? { segno: String.fromCodePoint(...[...p].map((c) => c.charCodeAt(0) + 127397)), paese: new Intl.DisplayNames("it", { type: "region" }).of(p) } : null;
}

// La scheda ha due conti: solo circuito maggiore o anche i tornei minori. Si parte dal secondo per chi nel primo ha giocato poco.
export const conta = (d, scelta) => (!d?.min ? "mag" : scelta ?? ((voci(d.num, "12")?.v ?? 0) + (voci(d.num, "12")?.p ?? 0) < 10 ? "min" : "mag"));

// Classifica ufficiale o del modello. I dati scritti prima dell'aggiornamento della VM hanno solo l'ordine del modello.
export function graduatoria(elenco, come, sup = null) {
  const tutti = elenco.map((g, i) => ({ ...g, mod: g.mod !== undefined ? g.mod : g.forza ? i + 1 : null }));
  const k = come === "uff" && tutti.some((g) => g.uff) ? "uff" : "mod";
  const lista = tutti.filter((g) => g[k] && g[k] <= (k === "uff" ? 500 : 150)).sort((a, b) => a[k] - b[k]);
  // per superficie: prima chi vince di più, in fondo chi ci ha giocato meno di 5 partite
  const vinte = (g) => { const [v, p] = g.vp?.[sup] ?? g.anno?.[sup] ?? [0, 0]; return v + p >= 5 ? v / (v + p) : v + p ? -1 : -2; };
  // chi ha i numeri con Challenger e ITF («f») viene dopo: sono partite più facili
  return sup ? lista.sort((a, b) => Boolean(a.f) - Boolean(b.f) || vinte(b) - vinte(a)) : lista;
}

const SUL = { Hard: "Sul cemento", Clay: "Sulla terra", Grass: "Sull'erba" };
const giorni = (a, b) => Math.round((a - Date.parse(b) / 1000) / 86400);

// Quanti tennisti su 100 fanno peggio, tra quelli con almeno 10 partite nello stesso periodo e sulla stessa superficie.
export function meglioDi(tutti, id, periodo, sup, voce, meno = false) {
  const validi = Object.entries(tutti).map(([k, g]) => [k, voci(g.num, periodo, sup)]).filter(([, r]) => r && r.v + r.p >= 10 && r[voce] != null);
  const io = validi.find(([k]) => k === id)?.[1][voce];
  if (io === undefined || validi.length < 20) return null;
  return Math.round((100 * validi.filter(([k, r]) => k !== id && (meno ? r[voce] > io : r[voce] < io)).length) / (validi.length - 1));
}

const quante = (n, una, tante) => `${n} ${n === 1 ? una : tante}`;
export const serie = (n) => (n ? quante(Math.abs(n), n > 0 ? "vittoria" : "sconfitta", n > 0 ? "vittorie" : "sconfitte") : null);
const MOTIVI = { forza: "la forza generale", sup: { Hard: "il rendimento sul cemento", Clay: "il rendimento sulla terra", Grass: "il rendimento sull'erba" }, andamento: "l'andamento recente", riposo: "riposo e partite ravvicinate", scontri: "i precedenti", eta: "l'età" };

// I motivi del modello, dal più pesante: punti percentuali sopra (+) o sotto (-) il 50%. La somma dà la probabilità.
export const motivi = (p) => Object.entries(p.motivi ?? {}).map(([k, v]) => ({ k, nome: k === "sup" ? MOTIVI.sup[p.sup] ?? "la superficie" : MOTIVI[k], punti: v })).sort((a, b) => b.punti - a.punti);

// Il commento: perché il modello sceglie questo tennista, che cosa dicono gli altri numeri, dove può andare storto.
export function commento(p, anno, ora) {
  const A = cognome(p.gioca.nome), m = motivi(p), piu = m.filter((x) => x.punti >= 1), meno = m.filter((x) => x.punti <= -1).reverse(), n = numeri(p, anno, ora);
  const punti = (x) => `${x.nome} (${x.punti > 0 ? "+" : "−"}${Math.round(Math.abs(x.punti))})`;
  const perche = [`Il modello dà ${A} ${conArticolo("al", Math.round(p.p * 100))}${p.ora ? `, il mercato ${conArticolo("al", Math.round(p.ora.mercato * 100))}` : ""}.`];
  if (piu.length) perche.push(`Dei ${Math.round(p.p * 100) - 50} punti sopra il 50% contano di più ${piu.slice(0, 2).map(punti).join(" e ")}${piu.length > 2 ? `; aiutano anche ${piu.slice(2, 4).map(punti).join(" e ")}` : ""}.`);
  if (meno.length) perche.push(`Tolgono punti ${meno.slice(0, 2).map(punti).join(" e ")}.`);
  const ga = voci(p.gioca.num, anno)?.game, gb = voci(p.contro.num, anno)?.game;
  const durata = p.set === 3 && ga && gb ? `Al meglio dei 3 set le partite di ${A} durano in media ${decimale(ga)} game, quelle di ${cognome(p.contro.nome)} ${decimale(gb)}.` : "";
  const volte = Math.round(1 / (1 - p.p));
  return { perche: perche.join(" "), pro: n.pro, contro: [...n.contro, `Anche se il modello ha ragione, ${A} perde circa 1 volta su ${volte}.`], durata };
}

// Fatti a favore e contro il favorito: sono il contesto, non i motivi del modello.
export function numeri(p, anno, ora) {
  const a = p.gioca, b = p.contro, A = cognome(a.nome), B = cognome(b.nome), pro = [], contro = [];
  const di = (d, testo) => d && (d > 0 ? pro : contro).push(testo);
  const sa = voci(a.num, anno, p.sup), sb = voci(b.num, anno, p.sup), ta = voci(a.num, anno), tb = voci(b.num, anno);
  if (sa && sb && sa.v + sa.p >= 5 && sb.v + sb.p >= 5) {
    const d = quote100(sa.v, sa.p) - quote100(sb.v, sb.p);
    if (Math.abs(d) >= .05) di(d, `${SUL[p.sup]} nel ${anno} ${A} ha vinto ${sa.v} partite su ${sa.v + sa.p}, ${B} ${sb.v} su ${sb.v + sb.p}.`);
  }
  if (p.scontri.vinti !== p.scontri.persi) di(p.scontri.vinti - p.scontri.persi, p.scontri.vinti > p.scontri.persi ? `Precedenti ${p.scontri.vinti} a ${p.scontri.persi} per ${A}.` : `Precedenti ${p.scontri.persi} a ${p.scontri.vinti} per ${B}.`);
  if (ta && tb) {
    if (ta.tenuti != null && tb.tenuti != null && Math.abs(ta.tenuti - tb.tenuti) >= 3) di(ta.tenuti - tb.tenuti, `${A} tiene il servizio ${ta.tenuti} volte su 100, ${B} ${tb.tenuti}.`);
    if (ta.break != null && tb.break != null && Math.abs(ta.break - tb.break) >= 3) di(ta.break - tb.break, `${A} strappa il servizio ${ta.break} volte su 100, ${B} ${tb.break}.`);
  }
  if (a.mancini && a.mancini[0] + a.mancini[1] >= 5) {
    const [v, q] = a.mancini, r = v / (v + q);
    di(r >= .6 ? 1 : r < .5 ? -1 : 0, `${B} gioca con la sinistra: contro i mancini, in 12 mesi, ${A} ha vinto ${v} partite su ${v + q}.`);
  }
  const fa = Math.abs(a.serie ?? 0) >= 3, fb = Math.abs(b.serie ?? 0) >= 3;
  if (fa) di(a.serie, `${A} arriva da ${serie(a.serie)} di fila.`);
  if (fb) di(-b.serie, `${B} arriva da ${serie(b.serie)} di fila.`);
  const ua = a.ultime.slice(0, 5).filter((u) => u.v).length, ub = b.ultime.slice(0, 5).filter((u) => u.v).length;
  if (!fa && !fb && a.ultime.length >= 5 && b.ultime.length >= 5 && Math.abs(ua - ub) >= 2) di(ua - ub, `Nelle ultime 5 ${A} ne ha vinte ${ua}, ${B} ${ub}.`);
  if (p.ora && p.p - p.ora.mercato >= .05) contro.push(`Il mercato ci crede meno: ${perc(p.ora.mercato)} contro ${perc(p.p)} del modello.`);
  const ferma = a.ultime[0] && giorni(ora, a.ultime[0].g);
  if (ferma > 30) contro.push(`${A} non gioca da ${ferma} giorni.`);
  return { pro: pro.slice(0, 4), contro: contro.slice(0, 4) };
}

// Classifica mese per mese per il grafico, in percentuale del riquadro. punti = [mese dall'inizio, posizione, nota in quel mese?]: i mesi senza
// partite tengono la posizione di prima. tacche = le posizioni scritte a lato, da 1 alla prima oltre la peggiore.
export function storico([primo, serie]) {
  const inizio = Math.floor(primo / 100), m0 = (primo % 100) - 1, anni = Math.ceil((m0 + serie.length) / 12), note = serie.filter(Boolean), peggiore = Math.max(...note);
  const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((x) => peggiore / x <= 6) ?? 1000, tacche = [1];
  while (tacche.at(-1) < Math.max(2, peggiore)) tacche.push(passo === 1 ? tacche.at(-1) + 1 : (Math.floor(tacche.at(-1) / passo) + 1) * passo);
  const x = (m) => (100 * m) / (anni * 12), y = (v) => (100 * (v - 1)) / (tacche.at(-1) - 1), punti = [];
  let ora = null, d = "";
  serie.forEach((v, i) => { ora = v || ora; if (ora) { punti.push([m0 + i, ora, Boolean(v)]); d += `${d ? "H" : "M"}${x(m0 + i).toFixed(2)}${d ? "V" : " "}${y(ora).toFixed(2)}`; } });
  return { d: `${d}H${x(m0 + serie.length).toFixed(2)}`, tacche: tacche.map((v) => [v, y(v)]), punti, mesi: anni * 12, inizio, anni: Array.from({ length: anni }, (_, i) => inizio + i), migliore: Math.min(...note), peggiore, ultimo: ora };
}
// Il colore di una percentuale, dal rosso al verde: t1 sotto il 35%, poi t2, t3, t4, t5 dal 65% in su. Conta il numero arrotondato che si legge.
export const tinta = (p) => `t${1 + [35, 45, 55, 65].filter((x) => Math.round(p * 100) >= x).length}`;
// Le sei linee dei game intorno a quella equilibrata.
export function seiLinee(l) {
  const m = l.reduce((a, x, i) => (Math.abs(x[1] - .5) < Math.abs(l[a][1] - .5) ? i : a), 0), da = Math.max(0, Math.min(l.length - 6, m - 3));
  return l.slice(da, da + 6);
}
