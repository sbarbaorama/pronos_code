// Il risultato accanto a ogni partita e il segno che dice come va ogni pronostico. Il calcio e l'NBA si leggono da ESPN una volta al
// minuto, solo mentre si gioca; il resto viene dai file della VM.
import { esc, state, repo } from "./base.js";
import { daEspn } from "../bankbet/diretta.js";
import { cercatore, comeVa, conta, sportDi } from "../segui.js";
import { esitoGamba } from "../storico.js";
import { iniziata, isoGiorno } from "../model.js";

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/";
const PERCORSI = { Calcio: "soccer/all", Basket: "basketball/nba" };
const MASSIMO = 5 * 3600e3, RARO = 600000; // dopo 5 ore dall'inizio una partita non si aspetta piu'; il giorno gia' chiuso si rilegge ogni 10 minuti
const fonti = new Map(); // "percorso|giorno" -> { partite, letto }
let volley = null, cerca = cercatore([], null, null);

const rifai = () => { cerca = cercatore([...fonti.values()].flatMap((f) => f.partite), state.liveDoc, volley); };
// La partita con il risultato di x = { sport, quando, partita }; null se non e' iniziata o non si trova.
export const vivaDi = (x) => { if (!x || !iniziata(x.quando)) return null; const p = cerca(x); return p && p.fase !== "pre" ? p : null; };
export const comeVaDi = (r) => (iniziata(r.quando) ? comeVa(r, vivaDi(r), esitoGamba({ e: r.partita, m: r.mercato, s: r.selezione, q: r.quando }, state.indiceEsiti)) : null);

async function leggiEspn(sport, giorno, ogni) {
  const k = `${PERCORSI[sport]}|${giorno}`, prima = fonti.get(k);
  if (prima && Date.now() - prima.letto < ogni) return;
  try {
    const r = await fetch(`${ESPN}${PERCORSI[sport]}/scoreboard?limit=500&dates=${giorno}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (r.ok) fonti.set(k, { partite: daEspn(await r.json(), sport), letto: Date.now() });
  } catch { /* al prossimo giro: restano i risultati di prima */ }
}

// Legge i risultati che servono. ESPN raggruppa per giorno americano: le partite della notte stanno nel giorno prima.
export async function leggiRisultati(adesso = new Date()) {
  const g = (n) => isoGiorno(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + n)).replaceAll("-", "");
  for (const k of fonti.keys()) if (!k.endsWith(g(0)) && !k.endsWith(g(-1))) fonti.delete(k);
  const aperte = (sport) => state.partiteGia.filter((p) => p.sport === sport && !["fine", "stop"].includes(vivaDi(p)?.fase));
  const serve = (sport) => { const l = aperte(sport); return l.some((p) => adesso - new Date(p.quando.replace(" ", "T")) < MASSIMO) || (l.length > 0 && ![...fonti.keys()].some((k) => k.startsWith(PERCORSI[sport]))); };
  const r = repo(), lavori = [];
  for (const sport of Object.keys(PERCORSI)) if (serve(sport)) lavori.push(leggiEspn(sport, g(0), 0), leggiEspn(sport, g(-1), adesso.getHours() < 9 ? 0 : RARO));
  if (state.partiteGia.some((p) => p.sport === "Pallavolo")) lavori.push(r.getJson("live_volley.json").then((x) => { if (r === repo()) volley = x?.data ?? null; }).catch(() => {}));
  await Promise.all(lavori);
  rifai();
}
// Cambia quando cambia qualcosa di quello che si vede: cosi' la pagina si ridisegna solo se serve.
export const improntaRisultati = () => state.partiteGia.map((p) => { const v = vivaDi(p); return v ? `${p.ref}${v.momento}${v.punti}${v.corner}${v.parziali}${v.vecchia}` : ""; }).join("|");

// --- pezzi ---------------------------------------------------------------------------------------
// Punteggio e minuto; nella pallavolo i set e, fra parentesi, i punti di quello in corso. Un dato fermo dice a che ora e' stato letto.
export function liveHtml(p) {
  const gioca = p.fase === "gioco", set = gioca ? p.parziali?.at(-1) : null, punti = p.finale || p.punti;
  return `<span class="live ${gioca ? "gioca" : ""}${p.vecchia ? " vecchia" : ""}"${p.vecchia ? ` title="Ultimo dato delle ${esc(p.letta)}"` : ""}>${punti ? `<b>${punti.join("-")}${set ? ` <small>(${set.join("-")})</small>` : ""}</b> ` : ""}<i>${esc(p.vecchia ? `alle ${p.letta}` : p.momento)}</i></span>`;
}
const SEGNI = { won: ["✓", "presa"], lost: ["✕", "persa"], void: ["↺", "rimborsata"], si: ["●", "per ora sì"], no: ["●", "per ora no"], pari: ["●", "per ora rimborso"], bilico: ["●", "in equilibrio"] };
// Il segno di una scelta: presa o persa se e' decisa, altrimenti come andrebbe se finisse adesso e che cosa manca.
export function vaHtml(r) {
  const v = comeVaDi(r);
  if (!v) return "";
  const [segno, testo] = SEGNI[v.stato];
  return `<span class="va ${v.stato}"><b><span aria-hidden="true">${segno}</span> ${testo}</b>${v.serve ? ` <small>${esc(v.serve)}</small>` : ""}</span>`;
}
// Il conto di un elenco: "12 prese, 5 perse, 3 per ora sì".
export const contoHtml = (scelte) => { const c = conta(scelte.map((r) => comeVaDi(r)?.stato)); return c.length ? `<p class="va-conto" role="status">${c.map(([k, n, t]) => `<span class="va ${k}"><b>${n}</b> ${t}</span>`).join("")}</p>` : ""; };
export { sportDi };
