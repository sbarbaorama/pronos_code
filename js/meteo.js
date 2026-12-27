// Meteo previsto all'ora della partita: colonne "Meteo ..." di calcio_dati, scritte dalla VM (betting_max/core/meteo.py).
// Si mostra e basta: non cambia probabilita', quote o scelte.
const num = (v) => { const s = String(v ?? "").trim(); const n = Number(s); return s !== "" && Number.isFinite(n) ? n : null; };

// Il tempo in parole e la sua icona, dai codici WMO di Open-Meteo.
export function cielo(codice) {
  const c = num(codice);
  if (c === null) return null;
  if (c >= 95) return { icona: "temporale", testo: "Temporale" };
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { icona: "neve", testo: "Neve" };
  if (c >= 80) return { icona: "pioggia", testo: "Rovesci" };
  if (c >= 61) return { icona: "pioggia", testo: "Pioggia" };
  if (c >= 51) return { icona: "pioggia", testo: "Pioviggine" };
  if (c >= 45) return { icona: "nebbia", testo: "Nebbia" };
  return c >= 2 ? { icona: "nuvole", testo: c === 2 ? "Poco nuvoloso" : "Nuvoloso" } : { icona: "sole", testo: "Sereno" };
}

// d = riga di calcio_dati come oggetto. undefined se la VM non manda ancora il meteo, null se per questa partita non c'e'.
export function leggiMeteo(d) {
  if (d["Meteo °C"] === undefined) return undefined;
  const temp = num(d["Meteo °C"]);
  if (temp === null) return null;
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
