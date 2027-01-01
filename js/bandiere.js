// Bandiera e sigla del paese per i campionati di calcio che la VM pubblica col solo nome ("Serie A" -> "🇮🇹 Serie A (IT)"),
// nello stesso formato delle scelte. Il paese viene dalla colonna Country se c'e', altrimenti dalle classifiche: prima
// campionato + squadra (serve per i nomi uguali in piu' paesi, come "Championship"), poi il nome del campionato se e' unico.
import { norm, pulisciLega } from "./alias.js";

// Paese (come lo scrivono le fonti, in inglese) -> sigla. Inghilterra, Scozia e Galles hanno bandiere a parte.
const SIGLE = {
  england: "ENG", scotland: "SCO", wales: "WAL", "northern ireland": "NIR", "northern-ireland": "NIR", italy: "IT", spain: "ES", france: "FR", germany: "DE",
  portugal: "PT", netherlands: "NL", belgium: "BE", austria: "AT", switzerland: "CH", denmark: "DK", sweden: "SE", norway: "NO",
  finland: "FI", iceland: "IS", ireland: "IE", poland: "PL", "czech republic": "CZ", czechia: "CZ", slovakia: "SK", hungary: "HU",
  romania: "RO", bulgaria: "BG", greece: "GR", turkey: "TR", cyprus: "CY", croatia: "HR", serbia: "RS", slovenia: "SI",
  "bosnia and herzegovina": "BA", ukraine: "UA", russia: "RU", israel: "IL", "saudi-arabia": "SA", "saudi arabia": "SA",
  qatar: "QA", "united arab emirates": "AE", japan: "JP", "south korea": "KR", "south-korea": "KR", "korea republic": "KR", china: "CN", australia: "AU",
  usa: "US", "united states": "US", canada: "CA", mexico: "MX", brazil: "BR", argentina: "AR", chile: "CL", colombia: "CO",
  uruguay: "UY", paraguay: "PY", peru: "PE", ecuador: "EC", egypt: "EG", morocco: "MA", "south africa": "ZA", india: "IN",
  europe: "EU", estonia: "EE", latvia: "LV", lithuania: "LT", luxembourg: "LU", malta: "MT", albania: "AL", georgia: "GE", kazakhstan: "KZ",
};
const SOTTO = { ENG: "eng", SCO: "sct", WAL: "wls" };

// Sigla -> emoji della bandiera ("" se non c'e').
export function bandiera(sigla) {
  if (SOTTO[sigla]) return `\u{1F3F4}${[...`gb${SOTTO[sigla]}`].map((c) => String.fromCodePoint(0xE0000 + c.charCodeAt(0))).join("")}\u{E007F}`;
  if (sigla === "NIR") return bandiera("GB"); // non ha una bandiera sua: quella del Regno Unito, come fa la VM
  if (!/^[A-Z]{2}$/.test(sigla)) return "";
  return [...sigla].map((c) => String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65)).join("");
}

export const siglaPaese = (paese) => SIGLE[norm(paese)] || "";

// Campionato delle classifiche ({lega, paese}) con la bandiera davanti, se il paese e' noto: "🇮🇹 Serie A".
export const legaClassifica = (l) => {
  const b = bandiera(siglaPaese(l?.paese));
  return b ? `${b} ${l.lega}` : String(l?.lega ?? "");
};

// Indice dalle classifiche di calcio ({leghe: [{paese, lega, righe: [{squadra}]}]}).
export function indicePaesi(classifiche) {
  const perSquadra = new Map(), perLega = new Map();
  for (const l of classifiche?.leghe || []) {
    const lg = norm(l.lega);
    for (const r of l.righe) perSquadra.set(`${lg}|${norm(r.squadra)}`, l.paese);
    perLega.set(lg, perLega.has(lg) && perLega.get(lg) !== l.paese ? null : l.paese); // null = nome in piu' paesi
  }
  return { perSquadra, perLega };
}

const COLONNE = { lega: ["league", "lega"], paese: ["country", "paese"], casa: ["home", "home_team", "casa"], osp: ["away", "away_team", "ospite"], partita: ["partita", "game"] };

// Copia delle sezioni di calcio con il campionato decorato; le altre (e i nomi gia' con bandiera o sigla) restano come sono.
export function decoraLeghe(sections, indice) {
  return sections.map((s) => {
    if (s.sport !== "calcio" || String(s.id).startsWith("classifiche") || s.gambe) return s;
    const col = (s.colonne || []).map((c) => String(c).toLowerCase()), trova = (k) => col.findIndex((c) => COLONNE[k].includes(c));
    const l = trova("lega"), pa = trova("paese"), h = trova("casa"), a = trova("osp"), p = trova("partita");
    if (l < 0) return s;
    let cambiate = false;
    const righe = s.righe.map((r) => {
      const lega = String(r[l] ?? "").trim();
      if (!lega || pulisciLega(lega) !== lega) return r; // gia' con bandiera o sigla
      const squadre = h >= 0 && a >= 0 ? [r[h], r[a]] : String(r[p] ?? "").split(" - ");
      const lg = norm(lega);
      const paese = (pa >= 0 && r[pa]) || squadre.map((t) => indice.perSquadra.get(`${lg}|${norm(t)}`)).find(Boolean) || indice.perLega.get(lg) || "";
      const sigla = siglaPaese(paese);
      if (!sigla) return r;
      cambiate = true;
      const out = [...r]; out[l] = `${bandiera(sigla)} ${lega} (${sigla})`;
      return out;
    });
    return cambiate ? { ...s, righe } : s;
  });
}
