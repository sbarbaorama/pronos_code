// Meteo previsto all'ora della partita: colonne "Meteo ..." di calcio_dati, scritte dalla VM (betting_max/core/meteo.py).
// Si mostra e basta: non cambia probabilita', quote o scelte.
const num = (v) => { const s = String(v ?? "").trim(); const n = Number(s); return s !== "" && Number.isFinite(n) ? n : null; };

// Il tempo in parole e la sua icona (simbolo i-m-... in index.html), dai codici WMO di Open-Meteo.
export function cielo(codice) {
  const c = num(codice);
  if (c === null) return null;
  if (c >= 95) return { icona: "temporale", testo: "Temporale" };
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { icona: "neve", testo: "Neve" };
  if (c >= 80) return { icona: "pioggia", testo: "Rovesci" };
  if (c >= 61) return { icona: "pioggia", testo: "Pioggia" };
  if (c >= 51) return { icona: "pioggia", testo: "Pioviggine" };
  if (c >= 45) return { icona: "nebbia", testo: "Nebbia" };
  if (c > 2) return { icona: "nuvole", testo: "Nuvoloso" };
  return c === 2 ? { icona: "poco", testo: "Poco nuvoloso" } : { icona: "sole", testo: "Sereno" };
}

// d = riga di calcio_dati come oggetto. undefined se la VM non manda ancora il meteo, null se per questa
// partita non c'e' ancora, {manca, citta} se la VM non sa dove si gioca (citta = il nome che non ha trovato).
export function leggiMeteo(d) {
  if (d["Meteo °C"] === undefined) return undefined;
  const temp = num(d["Meteo °C"]);
  if (temp === null) return d["Meteo ora"] ? { manca: true, citta: d["Meteo città"] || "" } : null;
  return { citta: d["Meteo città"] || "", temp, prob: num(d["Meteo pioggia %"]), mm: num(d["Meteo mm"]), vento: num(d["Meteo vento"]),
    raffiche: num(d["Meteo raffiche"]), cielo: cielo(d["Meteo codice"]), avviso: d["Meteo avviso"] || "", ora: d["Meteo ora"] || "" };
}

const intero = (n) => String(Math.round(n)).replace(/^-0$/, "0");
const mm = (n) => `${String(Math.round(n * 10) / 10).replace(".", ",")} mm`;
// Riga corta: "7° · pioggia 80% · 35 km/h".
export const corto = (m) => [`${intero(m.temp)}°`, m.prob === null ? "" : `pioggia ${intero(m.prob)}%`,
  m.vento === null ? "" : `${intero(m.vento)} km/h`].filter(Boolean).join(" · ");
// Per esteso: "Pioggia, 7° · pioggia 80% (3 mm) · vento 35 km/h, raffiche 60".
export const esteso = (m) => [`${m.cielo ? `${m.cielo.testo}, ` : ""}${intero(m.temp)}°`,
  m.prob === null ? "" : `pioggia ${intero(m.prob)}%${m.mm ? ` (${mm(m.mm)})` : ""}`,
  m.vento === null ? "" : `vento ${intero(m.vento)} km/h${m.raffiche === null ? "" : `, raffiche ${intero(m.raffiche)}`}`].filter(Boolean).join(" · ");

// --- citta' scelte a mano ----------------------------------------------------------------------
// File luoghi_squadre.json nel repo dati: {id della squadra di casa: {nome, lat, lon, squadra}}. Lo legge la VM.
export const FILE_LUOGHI = "luoghi_squadre.json";
const comeMappa = (d) => new Map(Object.entries(d && typeof d === "object" ? d : {}).filter(([, v]) => v?.nome));
export const caricaLuoghi = async (repo) => comeMappa((await repo.getJson(FILE_LUOGHI))?.data);

// Imposta o toglie (undefined) la citta' di una squadra; rilegge il file prima di scrivere, come gli alias.
export async function salvaLuogo(repo, id, valore) {
  return comeMappa(await repo.modificaJson(FILE_LUOGHI, (d) => {
    const m = comeMappa(d);
    if (valore === undefined) m.delete(String(id)); else m.set(String(id), valore);
    return Object.fromEntries(m);
  }, valore === undefined ? `meteo: tolta la citta' di ${id}` : `meteo: ${valore.squadra} a ${valore.nome}`));
}

// Luoghi con quel nome, dal piu' popoloso. Si cerca in italiano e in inglese: ogni lingua trova nomi diversi.
export async function cercaLuoghi(testo, fetchImpl = (...a) => fetch(...a)) {
  const risposte = await Promise.all(["it", "en"].map(async (lingua) => {
    const r = await fetchImpl(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: testo.trim(), count: "20", language: lingua, format: "json" })}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()).results || [];
  }));
  const per = new Map();
  for (const x of risposte.flat()) {
    if (per.has(x.id) || !String(x.feature_code || "PPL").startsWith("PPL")) continue;
    per.set(x.id, { nome: x.name, lat: x.latitude, lon: x.longitude, zona: [...new Set([x.admin2, x.admin1])].filter((z) => z && z !== x.name).join(", "), paese: x.country || "", abitanti: x.population || 0 });
  }
  return [...per.values()].sort((a, b) => b.abitanti - a.abitanti).slice(0, 8);
}
export const luogoTesto = (l) => `${[l.nome, l.zona, l.paese].filter(Boolean).join(", ")}${l.abitanti ? ` · ${l.abitanti.toLocaleString("it-IT")} ab.` : ""}`;
