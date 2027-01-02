// Multipla: una lista di gambe {e: evento, m: mercato, s: scelta, o: quota (0 = da inserire)} con, quando si conoscono,
// p: probabilita' %, q: data e ora, sp: sport, l: lega, f: origini, x: esito segnato a mano.

export const num = (v) => {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null;
};
// Importo scritto a mano: "10", "10,50", "10 €", "1.250,00"; null se non e' un importo positivo.
export const importo = (v) => {
  let t = String(v ?? "").replace(/[€\s]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "");
  const n = num(t);
  return n > 0 ? Math.round(n * 100) / 100 : null;
};
const giorno = (l) => String(l.q || "").slice(0, 10);
const due = (n) => Math.round(n * 100) / 100;
// Le quote hanno fino a 3 decimali: si arrotondano tutte qui e si scrivono con 2 decimali, o 3 quando il terzo serve (1,85 e 1,855).
export const arrotondaQuota = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
export const quotaPunto = (n) => arrotondaQuota(n).toFixed(3).replace(/0$/, "");
export const scriviQuota = (n) => quotaPunto(n).replace(".", ",");

// Quota totale della multipla (3 decimali); null se manca la quota di una gamba o non ci sono gambe.
export function totalOdds(legs) {
  if (!legs.length) return null;
  let t = 1;
  for (const l of legs) {
    const o = num(l.o);
    if (!o || o <= 1) return null;
    t *= o;
  }
  return arrotondaQuota(t);
}

// Numeri della multipla. La probabilita' combinata e' il prodotto di quelle delle gambe: vale per partite diverse,
// quindi resta null se due gambe sono sulla stessa partita o se una probabilita' manca.
export function riepilogo(legs, puntata = null) {
  const quota = totalOdds(legs);
  const senzaQuota = legs.filter((l) => !(num(l.o) > 1)).length;
  const senzaProb = legs.filter((l) => !(num(l.p) > 0)).length;
  const doppie = legs.some((a, i) => legs.slice(i + 1).some((b) => a.e === b.e && (!giorno(a) || !giorno(b) || giorno(a) === giorno(b))));
  const prob = legs.length && !senzaProb && !doppie ? legs.reduce((a, l) => a * (num(l.p) / 100), 1) * 100 : null;
  const st = importo(puntata);
  const vincita = quota !== null && st > 0 ? due(quota * st) : null;
  return { quota, senzaQuota, senzaProb, doppie, prob: prob === null ? null : due(prob),
    valore: quota !== null && prob !== null ? due((prob / 100) * quota * 100 - 100) : null,
    vincita, utile: vincita === null ? null : due(vincita - st) };
}

const PICK = {
  home: ["Home", "Casa", "home", "home_team"],
  away: ["Away", "Ospite", "away", "away_team"],
  sel: ["Pick", "Selezione", "Squadra", "favorite_team", "favorite", "pick", "team", "Favorita", "Segno"],
  match: ["Partita", "game"],
  mkt: ["Mercato", "market"],
  odd: ["Quota", "odd", "odds", "Odd", "Odds", "Q.Bet365"],
};

function find(cols, names) {
  for (const n of names) {
    const i = cols.indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}

// Gamba da una riga di una sezione sconosciuta: riconosce le colonne dai nomi usati dai report (italiano e inglese).
export function legFromRow(titolo, colonne, riga) {
  const h = find(colonne, PICK.home), a = find(colonne, PICK.away);
  const s = find(colonne, PICK.sel), o = find(colonne, PICK.odd);
  const p = find(colonne, PICK.match), mk = find(colonne, PICK.mkt);
  const evento = h >= 0 && a >= 0 ? `${riga[h]} - ${riga[a]}` : p >= 0 ? riga[p] : (riga[0] || titolo);
  return { e: evento, m: mk >= 0 && riga[mk] ? riga[mk] : titolo, s: s >= 0 ? riga[s] : "", o: o >= 0 ? (num(riga[o]) ?? 0) : 0 };
}

// Stessa gamba gia' presente? Stesso evento, mercato e scelta, e stesso giorno quando si conosce per entrambe.
export const sameLeg = (a, b) => a.e === b.e && a.s === b.s && a.m === b.m && (!giorno(a) || !giorno(b) || giorno(a) === giorno(b));

export function toggleLeg(legs, leg) {
  const i = legs.findIndex((l) => sameLeg(l, leg));
  return i >= 0 ? legs.filter((_, k) => k !== i) : [...legs, leg];
}

// Solo i campi noti, con la quota valida o 0: e' quello che si salva.
export function gambaPulita(l) {
  const o = num(l.o);
  const out = { e: l.e, m: l.m, s: l.s, o: o > 1 ? arrotondaQuota(o) : 0 };
  for (const k of ["p", "q", "sp", "l", "f", "x"]) if (l[k] !== undefined && l[k] !== null && l[k] !== "") out[k] = l[k];
  return out;
}
