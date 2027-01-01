// Cicli progressivi, gli stessi di BankBet (bankbet/js/staking.js, cycleState): Scalata, Fibonacci, D'Alembert, Labouchère. Funzioni pure.
// Un piano di tipo "ciclo" ha: ciclo, cassa (il budget), base (puntata base o valore di un'unita'), tetto (puntata massima, 0 = nessuno),
// target (utile che chiude il ciclo), seq (sequenza della Labouchère), passi (vincite da concatenare nella Scalata).
export const CICLI = {
  ladder: ["Scalata", "Si parte dalla puntata base e a ogni vincita si rigioca tutto l'incasso. Una sola perdita chiude il ciclo e costa la puntata base."],
  fibonacci: ["Fibonacci", "Dopo una perdita si va avanti di un passo nella serie 1-1-2-3-5-8, dopo una vincita si torna indietro di due. Si chiude quando l'utile arriva all'obiettivo."],
  dalembert: ["D'Alembert", "Dopo una perdita la puntata sale di un'unità, dopo una vincita scende di un'unità. Sale più piano della Fibonacci."],
  labouchere: ["Labouchère", "Si scrive una sequenza, per esempio 1-2-3, e si punta la somma del primo e dell'ultimo numero. Se vinci li togli, se perdi aggiungi in fondo le unità perse. Si chiude quando la sequenza è finita."],
};
// Quote di partenza. Nella Scalata basse, perche' vanno vinte tutte; negli altri intorno a 2, dove una vincita ridà quello che si e' puntato
// (Fibonacci a quota 1,50 ha bisogno di 19 giocate in media per chiudersi, a 2 di 4). Oltre 2,20 i pronostici sono pochi e finora sono andati male:
// 43 dal 22/10 al 29/12/2026, presi 28%, attesi 44% dalle quote.
export const quoteCiclo = (ciclo) => (ciclo === "ladder" ? { qMin: 1.5, qMax: 1.7, quota: 1.55 } : { qMin: 1.9, qMax: 2.2, quota: 2 });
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

// Lo stato dopo una giocata chiusa: euro puntati e utile (negativo se persa).
export function avanza(p, s, euro, utile) {
  if (s.stato) return s;
  const vinta = utile > 0, n = { ...s, utile: Math.round((s.utile + utile) * 100) / 100, giocate: s.giocate + 1 };
  if (p.ciclo === "ladder") {
    n.montante = euro + utile;
    if (!vinta) return { ...n, stato: "perso" };
    return n.giocate >= p.passi ? { ...n, stato: "preso" } : n;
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
    const v = s.stato === "preso" ? 1 : s.stato ? 0 : q ** -(p.passi - s.giocate);
    return { preso: v, perso: 1 - v, perdita: p.base, utile: p.base * (q ** p.passi - 1) };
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

// La Scalata passo per passo a quota q: quanto si punta, quanto torna e la probabilita' di vincere tutti i passi fino a li' (1/q a passo).
// Vuoto se manca un numero. Senza arrotondare: le puntate vere scendono ai 5 centesimi (tondo).
export function gradini({ base, passi, quota: q }) {
  if (!(base > 0 && q > 1 && Number.isInteger(passi) && passi >= 1 && passi <= 20)) return [];
  return Array.from({ length: passi }, (_, i) => ({ n: i + 1, punti: base * q ** i, incassi: base * q ** (i + 1), riesce: q ** -(i + 1) }));
}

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
  const chiave = [p.ciclo, p.cassa, p.base, p.tetto, p.target, p.seq, p.passi].join("|");
  if (nota.chiave !== chiave) nota = { chiave, righe: QUOTE.map((q) => ({ q, ...finaliCiclo(p, inizio(p), q) })) };
  return nota.righe;
}

export function controllaCiclo(p) {
  if (!CICLI[p.ciclo]) return "Scegli il tipo di ciclo.";
  if (!(p.base >= 0.05 && p.base <= p.cassa)) return "La puntata base deve essere almeno 0,05 € e non più della cassa.";
  if (!(p.tetto === null || p.tetto === 0 || p.tetto >= p.base)) return "La puntata massima non può essere più bassa della base.";
  if (p.ciclo === "labouchere" && (!sequenza(p.seq).length || sequenza(p.seq).length > 20)) return "Scrivi la sequenza, per esempio 1-2-3.";
  if (p.ciclo === "ladder" && !(Number.isInteger(p.passi) && p.passi >= 1 && p.passi <= 20)) return "Le vincite da concatenare vanno da 1 a 20.";
  if (["fibonacci", "dalembert"].includes(p.ciclo) && !(p.target > 0)) return "Scrivi l'utile da raggiungere.";
  if (!(p.quota >= p.qMin && p.quota <= p.qMax)) return "La quota media del ciclo deve stare fra la minima e la massima.";
  if (inizio(p).stato) return "La prima puntata supera già la cassa o la puntata massima: abbassa la base.";
  return "";
}
