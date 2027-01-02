// Strategia: i criteri con cui l'app sceglie i pronostici, gli stessi in Oggi, nelle sezioni, in Crea bolletta e nella
// Bolletta automatica. Si salvano con un nome; una e' attiva.
import { scriviQuota } from "./slip.js";
import { ok as tipoOk, inProva, descrivi as descriviTipi, esitoOk, descriviEsiti } from "./tipi.js";

export const SENZA_MAX = 10; // quota massima "nessun limite"
export const BASE = { nome: "La mia strategia", tipi: {}, esiti: {}, probMin: 65, probMax: 100, quotaMin: 1.05, quotaMax: SENZA_MAX, valoreMin: 0,
  consensoMin: 1, evitaContrasti: true, soloConQuota: true, ordine: "resa" };
export const PREDEFINITE = [
  { ...BASE, nome: "Prudente", probMin: 80, valoreMin: null, ordine: "prob" },
  { ...BASE, nome: "Quota 1,20–1,40", probMin: 70, quotaMin: 1.2, quotaMax: 1.4, valoreMin: null },
  { ...BASE, nome: "Valore", probMin: 55, valoreMin: 5, ordine: "valore" },
  { ...BASE, nome: "Sezioni d'accordo", probMin: 0, valoreMin: null, consensoMin: 3, soloConQuota: false, ordine: "prob" },
];
export const ORDINI = { resa: "Probabilità × quota", prob: "Probabilità", valore: "Valore" };

const n = (v, d) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? d : Number(v));
// Strategia completa e con valori sensati, anche se salvata da una versione vecchia o scritta a mano.
export function normalizza(s = {}) {
  const x = { ...BASE, ...s };
  x.probMin = Math.min(100, Math.max(0, n(x.probMin, BASE.probMin)));
  x.probMax = Math.min(100, Math.max(x.probMin, n(x.probMax, 100)));
  x.quotaMin = Math.max(1, n(x.quotaMin, BASE.quotaMin));
  x.quotaMax = Math.min(SENZA_MAX, Math.max(x.quotaMin, n(x.quotaMax, SENZA_MAX)));
  x.valoreMin = x.valoreMin === null || x.valoreMin === "" ? null : n(x.valoreMin, null);
  x.consensoMin = Math.max(1, Math.round(n(x.consensoMin, 1)));
  x.ordine = ORDINI[x.ordine] ? x.ordine : "resa";
  x.tipi = x.tipi && typeof x.tipi === "object" ? x.tipi : {};
  x.esiti = x.esiti && typeof x.esiti === "object" ? Object.fromEntries(Object.entries(x.esiti).filter(([, l]) => Array.isArray(l) && l.length)) : {};
  x.nome = String(x.nome || BASE.nome).trim() || BASE.nome;
  return x;
}

// La scelta rispetta la strategia? provaOk = anche i mercati in prova non scelti per nome (nella loro sezione).
export function passa(r, s, provaOk = false) {
  if (!provaOk && inProva(r, s.tipi)) return false;
  if (!tipoOk(s.tipi, r) || !esitoOk(s.esiti, r)) return false;
  const q = r.quota > 1 ? r.quota : null;
  if (s.soloConQuota && q === null) return false;
  if (q !== null && (q < s.quotaMin || (s.quotaMax < SENZA_MAX && q > s.quotaMax))) return false;
  const p = r.prob ?? null;
  if (s.probMin > 0 && !(p !== null && p >= s.probMin)) return false;
  if (s.probMax < 100 && !(p !== null && p <= s.probMax)) return false;
  if (s.valoreMin !== null && !(r.valore !== null && r.valore !== undefined && r.valore >= s.valoreMin)) return false;
  if ((r.consenso ?? 1) < s.consensoMin) return false;
  return !(s.evitaContrasti && r.contrasti?.length);
}
export const applica = (pool, s) => pool.filter((r) => passa(r, s));

const CHIAVE = { resa: (r) => (r.prob > 0 && r.quota > 1 ? r.prob * r.quota : null), prob: (r) => r.prob ?? null, valore: (r) => r.valore ?? null };
const confronta = (k) => (a, b) => {
  const x = CHIAVE[k](a), y = CHIAVE[k](b);
  if (x === null || y === null) return (x === null) - (y === null);
  return y - x || (b.prob ?? 0) - (a.prob ?? 0);
};
// Consigli: le scelte che rispettano la strategia, la migliore di ogni partita, in ordine.
export function consigli(pool, s) {
  const per = new Map(), c = confronta(s.ordine);
  for (const r of applica(pool, s)) { const cur = per.get(r.ref); if (!cur || c(r, cur) < 0) per.set(r.ref, r); }
  return [...per.values()].sort(c);
}

const pct = (v) => `${String(v).replace(".", ",")}%`, quota = scriviQuota;
// Criteri in parole, per la barra della strategia.
export function descrivi(s) {
  const d = [];
  if (s.probMin > 0 || s.probMax < 100) d.push(s.probMax < 100 ? `Prob. ${pct(s.probMin)}–${pct(s.probMax)}` : `Prob. ≥ ${pct(s.probMin)}`);
  if (s.quotaMin > 1.01 || s.quotaMax < SENZA_MAX) d.push(s.quotaMax < SENZA_MAX ? `Quota ${quota(s.quotaMin)}–${quota(s.quotaMax)}` : `Quota ≥ ${quota(s.quotaMin)}`);
  if (s.valoreMin !== null) d.push(`Valore ≥ ${s.valoreMin > 0 ? "+" : ""}${pct(s.valoreMin)}`);
  if (s.consensoMin > 1) d.push(`${s.consensoMin}+ sezioni d'accordo`);
  if (s.evitaContrasti) d.push("senza contrasti");
  if (!s.soloConQuota) d.push("anche senza quota");
  const t = descriviTipi(s.tipi);
  if (t) d.push(t);
  const e = descriviEsiti(s.esiti);
  if (e) d.push(e);
  return d;
}

// Bollini che spiegano perche' una scelta e' interessante.
export const BOLLINI = { probabile: "Molto probabile", valore: "Valore", accordo: "Sezioni d'accordo" };
export function bollini(r) {
  const b = [];
  if (r.prob >= 80) b.push(["probabile", BOLLINI.probabile]);
  if (r.valore >= 5) b.push(["valore", `${BOLLINI.valore} ${r.valore > 0 ? "+" : ""}${Math.round(r.valore)}%`]);
  if (r.consenso >= 3) b.push(["accordo", `${r.consenso} sezioni d'accordo`]);
  return b;
}

// Prime strategie: quella dell'utente (dai criteri della Bolletta automatica e dai tipi di scommessa di prima) e le predefinite.
export function iniziali({ auto = {}, tipi = {} } = {}) {
  const pm = Number(String(auto.probMin ?? "").replace(",", ".")), vm = String(auto.valoreMin ?? "").trim();
  const mia = normalizza({ ...BASE, tipi, probMin: Number.isFinite(pm) && String(auto.probMin ?? "") !== "" ? pm : BASE.probMin,
    valoreMin: vm === "" ? 0 : Number(vm.replace(",", ".")), evitaContrasti: auto.evitaContrasti ?? true });
  return { attiva: mia.nome, elenco: [mia, ...PREDEFINITE.map(normalizza)] };
}
