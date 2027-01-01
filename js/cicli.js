// Cicli progressivi, gli stessi di BankBet (bankbet/js/staking.js, cycleState): Scalata, Fibonacci, D'Alembert, Labouchère. Funzioni pure.
// Un piano di tipo "ciclo" ha: ciclo, cassa (il budget), base (puntata base o valore di un'unita'), tetto (puntata massima, 0 = nessuno),
// target (utile che chiude il ciclo), seq (sequenza della Labouchère), passi (vincite da concatenare nella Scalata).
export const CICLI = {
  ladder: ["Scalata", "Si parte dalla puntata base e a ogni vincita si rigioca tutto l'incasso. Una sola perdita chiude il ciclo e costa la puntata base."],
  fibonacci: ["Fibonacci", "Dopo una perdita si va avanti di un passo nella serie 1-1-2-3-5-8, dopo una vincita si torna indietro di due. Si chiude quando l'utile arriva all'obiettivo."],
  dalembert: ["D'Alembert", "Dopo una perdita la puntata sale di un'unità, dopo una vincita scende di un'unità. Sale più piano della Fibonacci."],
  labouchere: ["Labouchère", "Si scrive una sequenza, per esempio 1-2-3, e si punta la somma del primo e dell'ultimo numero. Se vinci li togli, se perdi aggiungi in fondo le unità perse. Si chiude quando la sequenza è finita."],
};
// Le varianti della Scalata: stesso ciclo "ladder", piu' variante e il suo numero (cosi' una versione vecchia dell'app le legge come Scalate normali).
export const SCALATE = {
  ritiro: ["Scalata con ritiro", "Come la Scalata, ma dopo lo step che scegli riprendi la puntata base e vai avanti solo con la vincita: da lì in poi, se perdi, sei in pari."],
  obiettivo: ["Scalata a obiettivo", "Scrivi da quanto parti e a quanto vuoi arrivare: gli step che servono li calcola Pronos, e si aggiornano con le quote che giochi davvero. Una sola perdita chiude il ciclo."],
  parte: ["Scalata con utile da parte", "A ogni vincita metti via una parte del guadagno e rigiochi il resto. In fondo incassi meno, ma quello che hai messo via resta anche se perdi."],
};
export const infoCiclo = (p) => (p.ciclo === "ladder" && SCALATE[p.variante]) || CICLI[p.ciclo];
// Il menu «Tipo di ciclo»: le varianti stanno sotto la Scalata, con valore "ladder:variante".
export const SCELTE = Object.entries(CICLI).flatMap(([k, [t]]) => [[k, t], ...(k === "ladder" ? Object.entries(SCALATE).map(([v, [n]]) => [`ladder:${v}`, n]) : [])]);
export const sceltaDi = (p) => (p.ciclo === "ladder" && p.variante ? `ladder:${p.variante}` : p.ciclo);

// Quote di partenza. Nella Scalata basse, perche' vanno vinte tutte; negli altri intorno a 2, dove una vincita ridà quello che si e' puntato
// (Fibonacci a quota 1,50 ha bisogno di 19 giocate in media per chiudersi, a 2 di 4). Oltre 2,20 i pronostici sono pochi e finora sono andati male:
// 43 dal 22/10 al 29/12/2026, presi 28%, attesi 44% dalle quote.
export const quoteCiclo = (ciclo) => (ciclo === "ladder" ? { qMin: 1.5, qMax: 1.7, quota: 1.55 } : { qMin: 1.9, qMax: 2.2, quota: 2 });
const MAX_PASSI = 20;
const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597];
export const sequenza = (t) => String(t ?? "").split(/[^0-9]+/).map(Number).filter((x) => x > 0);

const somma = (l) => (l.length > 1 ? l[0] + l.at(-1) : l[0] || 0);
const unita = (p, s) => (p.ciclo === "fibonacci" ? FIB[s.passo] : p.ciclo === "dalembert" ? s.livello : p.ciclo === "labouchere" ? somma(s.lista) : 1);
// Quanto si punterebbe adesso, prima di arrotondare.
const grezza = (p, s) => (p.ciclo === "ladder" ? s.montante : p.base * unita(p, s));

// Passi di 5 centesimi; nella Scalata per difetto: non si puo' rigiocare piu' di quanto si e' incassato.
const tondo = (p, v) => Math.round((p.ciclo === "ladder" ? Math.floor(v * 20 + 1e-6) : Math.round(v * 20 + 1e-9)) * 5) / 100;
export const puntataCiclo = (p, s) => (s.stato ? 0 : tondo(p, grezza(p, s)));

function ferma(p, s) {
  const x = tondo(p, grezza(p, s));
  if (p.ciclo === "ladder") return s;
  if (p.tetto > 0 && x > p.tetto + 0.005) return { ...s, stato: "fermo", motivo: "tetto", mancata: x };
  return x > p.cassa + s.utile + 0.005 ? { ...s, stato: "fermo", motivo: "cassa", mancata: x } : s;
}
export const inizio = (p) => ferma(p, { utile: 0, passo: 0, livello: 1, lista: sequenza(p.seq), montante: p.base, giocate: 0, stato: "", motivo: "" });

// Scalata, dopo una vincita gia' contata in n (utile, giocate): finita, oppure quanto si rigioca.
function vincita(p, n, euro, utile) {
  const montante = euro + utile, finita = p.variante === "obiettivo" ? p.base + n.utile >= p.arrivo - 0.005 : n.giocate >= p.passi;
  if (finita) return { ...n, montante, stato: "preso" };
  if (p.variante === "parte") return { ...n, montante: montante - (utile * p.parte) / 100 };
  // una vincita troppo piccola non lascia niente da rigiocare: si ritira a quella dopo
  if (p.variante === "ritiro" && !n.ritirato && n.giocate >= p.ritiro && montante - p.base >= 0.05) return { ...n, montante: montante - p.base, ritirato: true };
  return { ...n, montante };
}
// La Scalata da s in poi se si vince sempre a quota q, senza arrotondare. sicuro = fuori dal gioco dopo quello step (alla fine, tutto).
function salita(p, s, q, max = 100) {
  const l = [];
  while (!s.stato && l.length < max) {
    const e = s.montante, u = e * (q - 1);
    s = vincita(p, { ...s, utile: s.utile + u, giocate: s.giocate + 1 }, e, u);
    l.push({ n: s.giocate, punti: e, incassi: e * q, sicuro: p.base + s.utile - (s.stato ? 0 : s.montante), riesce: q ** -(l.length + 1) });
  }
  return l;
}
// Quanti step in tutto: nella Scalata a obiettivo dipende da quanto si ha gia' e dalla quota.
export const passiScalata = (p, s = inizio(p)) => (p.variante === "obiettivo" ? s.giocate + salita(p, s, p.quota).length : p.passi);
// Soldi della Scalata che restano anche se la prossima giocata si perde.
export const alSicuro = (p, s) => Math.max(0, Math.round((p.base + s.utile - puntataCiclo(p, s)) * 100) / 100);

// Lo stato dopo una giocata chiusa: euro puntati e utile (negativo se persa).
export function avanza(p, s, euro, utile) {
  if (s.stato) return s;
  const vinta = utile > 0, n = { ...s, utile: Math.round((s.utile + utile) * 100) / 100, giocate: s.giocate + 1 };
  if (p.ciclo === "ladder") {
    return vinta ? vincita(p, n, euro, utile) : { ...n, montante: 0, stato: "perso" };
  }
  if (p.ciclo === "fibonacci") n.passo = vinta ? Math.max(0, s.passo - 2) : Math.min(s.passo + 1, FIB.length - 1);
  else if (p.ciclo === "dalembert") n.livello = vinta ? Math.max(1, s.livello - 1) : s.livello + 1;
  else {
    n.lista = vinta ? s.lista.slice(1, -1) : [...s.lista, somma(s.lista)];
    return n.lista.length ? ferma(p, n) : { ...n, stato: "preso" };
  }
  return n.utile >= p.target - 0.005 ? { ...n, stato: "preso" } : ferma(p, n);
}

// Le puntate se da qui in poi si perde sempre, fino a quando il ciclo si ferma.
export function sePerdiSempre(p, s = inizio(p)) {
  const l = [];
  while (!s.stato && l.length < 40) { const e = puntataCiclo(p, s); l.push(e); s = avanza(p, s, e, -e); }
  return l;
}

// Come puo' finire da qui, giocando sempre alla quota q con probabilita' 1/q (come il Masaniello): simulato, sempre con gli stessi numeri a caso.
// utile e perdita = quanto si guadagna in media quando riesce e quanto si perde quando non riesce.
const PROVE = 3000, MAX_GIOCATE = 400;
export function finaliCiclo(p, s = inizio(p), q = p.quota) {
  if (p.ciclo === "ladder") { // una sola strada per riuscire: vincerle tutte
    if (s.stato) return { preso: s.stato === "preso" ? 1 : 0, perso: s.stato === "preso" ? 0 : 1, perdita: -s.utile, utile: s.utile };
    const l = salita(p, s, q), v = l.at(-1).riesce;
    let fuori = p.base + s.utile - s.montante, prima = 1, perdita = 0; // si puo' cadere a ogni step, con quello messo via fino a li'
    for (const x of l) { perdita += (prima - x.riesce) * (p.base - fuori); prima = x.riesce; fuori = x.sicuro; }
    return { preso: v, perso: 1 - v, perdita: perdita / (1 - v), utile: l.at(-1).sicuro - p.base };
  }
  let seme = 12345, preso = 0, persi = 0, perdita = 0, utile = 0;
  const caso = () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < PROVE; i++) {
    let x = s;
    while (!x.stato && x.giocate - s.giocate < MAX_GIOCATE) { const e = puntataCiclo(p, x); x = avanza(p, x, e, caso() < 1 / q ? e * (q - 1) : -e); }
    if (x.stato === "preso") { preso++; utile += x.utile; } else { persi++; perdita -= x.utile; }
  }
  return { preso: preso / PROVE, perso: persi / PROVE, perdita: persi ? perdita / persi : 0, utile: preso ? utile / preso : 0 };
}

// La Scalata passo per passo alla quota media: quanto si punta, quanto torna, quanto e' al sicuro e la probabilita' di vincere tutti i passi
// fino a li' (1/q a passo). Vuoto se manca un numero. Senza arrotondare: le puntate vere scendono ai 5 centesimi (tondo).
export const gradini = (p) => (p.ciclo !== "ladder" || !(p.quota > 1) || controllaCiclo({ ...p, cassa: Infinity, tetto: 0, qMin: p.quota, qMax: p.quota }) ? [] : salita(p, inizio(p), p.quota));

// Gli altri cicli passo per passo quando si continua a perdere: quanto si punta, quanto torna se si vince li', l'utile del ciclo a quel punto
// e la probabilita' di arrivarci (tutte perse prima, 1 - 1/q l'una). fine = dove si ferma, null se regge piu' di MAX_RIGHE perdite.
// Anche con la quota fuori da minima e massima; null se manca un numero.
const MAX_RIGHE = 20;
export function gradiniPersi(p) {
  const q = p.quota;
  if (p.ciclo === "ladder" || !(q > 1) || controllaCiclo({ ...p, qMin: q, qMax: q })) return null;
  const righe = [];
  let s = inizio(p);
  while (!s.stato && righe.length < MAX_RIGHE) {
    const e = puntataCiclo(p, s);
    righe.push({ n: righe.length + 1, punti: e, incassi: e * q, utile: s.utile + e * (q - 1), arrivi: (1 - 1 / q) ** righe.length });
    s = avanza(p, s, e, -e);
  }
  return { righe, spesi: -s.utile, fine: s.stato ? s : null };
}

// Lo stesso ciclo a quote diverse, per scegliere. Il conto e' lungo: si ricorda l'ultimo.
export const QUOTE = [1.5, 1.7, 1.85, 2, 2.2];
let nota = { chiave: "", righe: [] };
export function perQuota(p) {
  const chiave = [p.ciclo, p.cassa, p.base, p.tetto, p.target, p.seq, p.passi, p.variante, p.ritiro, p.parte, p.arrivo].join("|");
  if (nota.chiave !== chiave) nota = { chiave, righe: QUOTE.map((q) => ({ q, ...finaliCiclo(p, inizio(p), q) })) };
  return nota.righe;
}

export function controllaCiclo(p) {
  if (!CICLI[p.ciclo]) return "Scegli il tipo di ciclo.";
  if (!(p.base >= 0.05 && p.base <= p.cassa)) return "La puntata base deve essere almeno 0,05 € e non più della cassa.";
  if (!(p.tetto === null || p.tetto === 0 || p.tetto >= p.base)) return "La puntata massima non può essere più bassa della base.";
  if (p.ciclo === "labouchere" && (!sequenza(p.seq).length || sequenza(p.seq).length > 20)) return "Scrivi la sequenza, per esempio 1-2-3.";
  if (p.ciclo === "ladder" && p.variante) {
    if (!SCALATE[p.variante]) return "Scegli il tipo di ciclo.";
    if (p.variante === "obiettivo" && !(p.arrivo > p.base)) return "L'obiettivo deve essere più alto della puntata base.";
  }
  if (p.ciclo === "ladder" && p.variante !== "obiettivo" && !(Number.isInteger(p.passi) && p.passi >= 1 && p.passi <= MAX_PASSI)) return `Le vincite da concatenare vanno da 1 a ${MAX_PASSI}.`;
  if (p.variante === "ritiro" && p.ciclo === "ladder" && !(Number.isInteger(p.ritiro) && p.ritiro >= 1 && p.ritiro < p.passi)) return "Il ritiro va fatto dopo almeno uno step e prima dell'ultimo.";
  if (p.variante === "parte" && p.ciclo === "ladder" && !(p.parte >= 1 && p.parte <= 99)) return "L'utile da mettere da parte va da 1 a 99%.";
  if (["fibonacci", "dalembert"].includes(p.ciclo) && !(p.target > 0)) return "Scrivi l'utile da raggiungere.";
  if (!(p.quota >= p.qMin && p.quota <= p.qMax)) return "La quota media del ciclo deve stare fra la minima e la massima.";
  if (p.ciclo === "ladder" && p.variante === "obiettivo" && !(p.quota > 1 && passiScalata(p) <= MAX_PASSI)) return `Con questa quota servono più di ${MAX_PASSI} step: abbassa l'obiettivo o alza la quota.`;
  if (inizio(p).stato) return "La prima puntata supera già la cassa o la puntata massima: abbassa la base.";
  return "";
}
