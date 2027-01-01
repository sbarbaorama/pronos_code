// Che cosa vogliono dire i numeri di una partita, per il commento: quanto pesa il rendimento in casa o fuori, com'era l'anno scorso, che cosa
// e' successo nelle partite passate fra squadre con gli stessi numeri (js/esperienza.js) e se questo sostiene il consiglio. Le frasi vengono da
// regole fisse. Non cambia i pronostici.
import { ESPERIENZA } from "./esperienza.js";

export const it = (x, d = 1) => x.toFixed(d).replace(".", ",").replace(/,0$/, "");
export const conta = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
export const unisci = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} ${/^è/.test(l.at(-1)) ? "ed" : "e"} ${l.at(-1)}`);
export const bilancio = (v, n, p) => unisci([v && conta(v, "vittoria", "vittorie"), n && conta(n, "pareggio", "pareggi"), p && conta(p, "sconfitta", "sconfitte")].filter(Boolean));

const MIN = 5;      // partite in casa (o fuori) per dire che cosa vuol dire un dato
const fascia = (x, soglie) => soglie.filter((s) => x >= s - 1e-9).length;
const punti = (p) => (p.fatti > p.subiti ? 3 : p.fatti === p.subiti ? 1 : 0), vinta = (p) => p.fatti > p.subiti;
const somma = (l, f) => l.reduce((s, x) => s + Number(f(x)), 0), media = (l, f) => somma(l, f) / l.length;
const DOVE = { casa: "in casa", fuori: "fuori casa" }, maiuscola = (s) => s[0].toUpperCase() + s.slice(1);
// Il rendimento come lo conta strumenti/esperienza.py: punti a partita nel calcio, parte di partite vinte negli altri sport.
const resa = (sport, b) => (sport === "calcio" ? (3 * b.v + b.n) / b.g : b.v / b.g);

// --- una squadra ---------------------------------------------------------------------------------------
function tipo(b) {
  if (!b.p) return b.n ? "imbattuta" : "vinte";
  if (!b.v) return "mai";
  return b.v / b.g >= 0.6 ? "molte" : b.p / b.g >= 0.6 ? "perse" : b.v / b.g <= 0.2 ? "poche" : null;
}
const CHI = { vinte: "aveva vinto tutte le sue partite", imbattuta: "non aveva mai perso", mai: "non aveva mai vinto", molte: "aveva vinto almeno 6 partite su 10",
  perse: "aveva perso almeno 6 partite su 10", poche: "aveva vinto al massimo 2 partite su 10" };
const RIPIEGO = { vinte: "molte", mai: "perse" };      // dove i casi sono pochi si guarda il gruppo piu' largo
const QUANDO = ["dopo 5-7 partite", "dopo 8-11 partite", "dopo 12 o più partite"];

// Che cosa e' successo la volta dopo a chi aveva un rendimento cosi'.
function significato(sport, b, lato) {
  const tab = ESPERIENZA[sport]?.[lato], t = b.g >= MIN ? tipo(b) : null;
  if (!tab || !t) return "";
  const f = fascia(b.g, ESPERIENZA.fasce.giocate);
  let chi = t, k = f, x = tab[`${t}-${f}`];
  if (!x && f && t !== "poche") { k = f - 1; x = tab[`${t}-${k}`]; }
  if (!x && RIPIEGO[t]) { chi = RIPIEGO[t]; k = f; x = tab[`${chi}-${k}`]; }
  if (!x) return "";
  const [v] = x, base = tab.tutte[0], d = v - base;
  const giudizio = d >= 20 ? "È un segnale forte, non una garanzia" : d >= 10 ? "È un buon segnale, non una garanzia" : d >= 6 ? "Conta, ma meno di quanto sembri"
    : d > -6 ? "Da solo pesa poco" : d > -15 ? "Conta, ma meno di quanto sembri" : "È un segnale forte contro di lei";
  return `${giudizio}: chi ${CHI[chi]} ${DOVE[lato]} ${QUANDO[k]} ha vinto la successiva ${v} volte su 100, contro le ${base} di una squadra qualunque ${DOVE[lato]}.`;
}

// Un rendimento normale: lo si dice con la media del campionato.
function nellaMedia(b, lato, campionato) {
  const m = campionato?.length === 9 ? campionato[lato === "casa" ? 1 : 2] : null;
  if (b.g < MIN || !m || tipo(b)) return "";
  const io = (3 * b.v + b.n) / b.g, d = io - m;
  return `Fa ${it(io)} punti a partita ${DOVE[lato]}, la media del campionato è ${it(m)}: ${Math.abs(d) < 0.25 ? "un rendimento normale, che non sposta il pronostico" : d > 0 ? "un po' meglio degli altri" : "un po' peggio degli altri"}.`;
}

// Vittorie di misura o larghe. gare = le partite di quel lato, solo se ci sono tutte.
function margine(b, gare, lato) {
  const v = gare.filter(vinta), di1 = v.filter((p) => p.fatti - p.subiti === 1).length, tab = ESPERIENZA.calcio[lato];
  if (gare.length < MIN || v.length < 4 || v.length / gare.length < 0.6) return "";
  if (di1 / v.length >= 0.6) return `Attenzione però: ${di1 === v.length ? `tutte le ${di1} vittorie sono` : `${di1} delle ${v.length} vittorie sono`} di un solo gol. Chi vince così si è ripetuto ${tab.misura[0]} volte su 100, chi vince con più margine ${tab.larghe[0]}.`;
  return di1 / v.length <= 0.4 ? `Inoltre vince con margine: ${di1 ? `solo ${di1} delle ${v.length} vittorie ${di1 === 1 ? "è" : "sono"}` : `nessuna delle ${v.length} vittorie è`} di un solo gol.` : "";
}

// Contro chi sono arrivati quei risultati. alte = {v, n, p} con le squadre della meta' alta; forte = l'avversaria di oggi e' una di loro (null =
// non si sa di sicuro).
function avversarie(b, alte, lato, rivale, forte) {
  if (!alte || b.g < MIN) return "";
  const n = alte.v + alte.n + alte.p, buono = ["vinte", "imbattuta", "molte"].includes(tipo(b)), cattivo = ["mai", "perse", "poche"].includes(tipo(b)), oggi = forte ? `, e ${rivale} è una di queste` : "";
  if (buono && n >= 3 && alte.v / n <= 0.34) return `Contro le squadre della metà alta della classifica, però, ${DOVE[lato]} ${alte.v ? `ha vinto solo ${alte.v} volte su ${n}`.replace("solo 1 volte", "una volta sola") : `non ha mai vinto (${n} partite)`}${oggi}.`;
  if (buono && n >= 3 && alte.v / n >= 0.6) return `Ci è riuscita anche con le squadre forti: ${alte.v} vittorie su ${n} contro la metà alta della classifica${oggi}.`;
  if (buono && b.g >= 6 && n / b.g <= 0.25) return `Finora però il calendario ${DOVE[lato]} è stato facile: ${n ? `solo ${conta(n, "partita", "partite")} su ${b.g}` : "nessuna partita"} contro la metà alta della classifica${oggi}.`;
  if (cattivo && b.g >= 6 && n / b.g >= 0.65) return `Ha avuto però un calendario difficile: ${n} partite su ${b.g} contro la metà alta della classifica${forte !== false ? "" : `, e ${rivale} non è una di queste`}.`;
  return "";
}

// Il confronto con la stagione scorsa, a parita' di partite giocate. scorsa = {stesso campionato?, gare dalla piu' vecchia}.
function annoScorso(sport, b, scorsa, lato) {
  if (!scorsa || b.g < MIN || scorsa.gare.length < 8) return "";
  const n = Math.min(b.g, scorsa.gare.length), prime = scorsa.gare.slice(0, n), tutte = scorsa.gare, calcio = sport === "calcio";
  const conto = (l) => { const v = l.filter(vinta).length, x = l.filter((p) => p.fatti === p.subiti).length; return { g: l.length, v, n: x, p: l.length - v - x }; };
  const a = conto(prime), t = conto(tutte), ora = resa(sport, b), prima = resa(sport, t), pari = n === b.g;
  const dato = calcio ? `L'anno scorso ${DOVE[lato]}${pari ? `, dopo ${n} partite, aveva ${conta(3 * a.v + a.n, "punto", "punti")}, oggi ne ha ${3 * b.v + b.n}` : ` faceva ${it(prima)} punti a partita, oggi ${it(ora)}`}`
    : `L'anno scorso ${DOVE[lato]}${pari && n < t.g ? `, dopo ${n} partite, ne aveva vinte ${a.v}, oggi ${b.v}` : ` aveva vinto ${t.v} partite su ${t.g}`}`;
  if (!scorsa.stesso) return `${dato}, ma giocava in un altro campionato: il confronto vale poco.`;
  const s = ESPERIENZA.fasce[calcio ? "anno" : "annoNba"][lato], tab = ESPERIENZA[sport]?.[lato], k = (x) => tab?.[x]?.[0];
  let giudizio;
  if (ora >= s.forte && prima >= s.forte) giudizio = `va bene da due stagioni, quindi il dato è solido${tab ? `: squadre così hanno vinto ${k("forte-forte")} volte su 100` : ""}`;
  else if (ora >= s.forte && ora - prima < (calcio ? 0.4 : 0.12)) giudizio = "andava già bene, e si sta confermando";
  else if (ora >= s.forte) giudizio = `è un salto recente e va preso con prudenza${tab ? `: chi va forte solo da quest'anno ha vinto ${k(prima >= s.calo ? "forte-medio" : "forte-debole")} volte su 100, chi lo fa da due stagioni ${k("forte-forte")}` : ""}`;
  else if (ora < s.debole && prima >= s.bene) giudizio = `è un calo netto${tab ? `, e il buon passato aiuta poco: squadre così hanno vinto ${k("debole-forte")} volte su 100, chi andava piano anche prima ${k("debole-altro")}` : ""}`;
  else if (ora < s.debole && prima < s.debole) giudizio = "le difficoltà non sono nuove";
  else { const d = (ora - (pari ? resa(sport, a) : prima)) / (calcio ? 3 : 1); giudizio = Math.abs(d) < 0.1 ? "più o meno lo stesso passo" : d > 0 ? "sta facendo meglio" : "sta facendo peggio"; }
  return `${dato}. ${maiuscola(giudizio)}.`;
}

// Le frasi che spiegano i numeri di una squadra. x = {b: bilancio in casa (o fuori), ultime, scorsa, alte, campionato, rivale, forte, detto}.
export function spiega(sport, lato, x) {
  const { b } = x;
  if (!b?.g) return [];
  const gare = (x.ultime || []).filter((p) => p.dove === (lato === "casa" ? "C" : "F"));
  // il bilancio si scrive prima di spiegarlo, se la frase sulla squadra (x.detto) parlava solo di serie o di gol
  const peso = significato(sport, b, lato), noto = !x.detto || x.detto.includes(` su ${b.g}`) || /\(\d|\d vittori[ae](,| e) .*(pareggi|sconfitt)/.test(x.detto);
  const quante = b.p / b.g >= 0.6 ? `perso ${b.p}` : b.v ? `vinto ${b.v === 1 ? "solo 1" : b.v}` : "vinto 0";
  return [peso && !noto ? `${maiuscola(DOVE[lato])} ha ${quante} partite su ${b.g}. ${peso}`.replace("solo 1 partite", "solo 1 partita") : peso || (sport === "calcio" ? nellaMedia(b, lato, x.campionato) : ""), sport === "calcio" && gare.length === b.g ? margine(b, gare, lato) : "",
    avversarie(b, x.alte, lato, x.rivale, x.forte), annoScorso(sport, b, x.scorsa, lato)].filter(Boolean);
}

// --- la partita -----------------------------------------------------------------------------------------
// [1, X, 2] su 100 nelle partite passate fra una squadra di casa e un'ospite con lo stesso rendimento; null con poche partite o senza misure.
export function comeQuesta(sport, c, o) {
  const tab = ESPERIENZA[sport]?.esito, f = ESPERIENZA.fasce[sport === "calcio" ? "punti" : "nba"];
  if (!tab || !(c?.g >= MIN) || !(o?.g >= MIN)) return null;
  const [v, p] = tab[fascia(resa(sport, c), f.casa)][fascia(resa(sport, o), f.fuori)];
  return [v, 100 - v - p, p];
}
// {o15, o25, o35, gg} su 100 per la media dei gol delle due squadre, in casa e fuori; null se mancano.
export function golCome(c, o) {
  if (!(c?.g >= MIN) || !(o?.g >= MIN) || [c.gf, c.gs, o.gf, o.gs].some((x) => x == null)) return null;
  const mc = (c.gf + c.gs) / c.g, mo = (o.gf + o.gs) / o.g, [o15, o25, gg, o35] = ESPERIENZA.calcio.gol[fascia((mc + mo) / 2, ESPERIENZA.fasce.gol)];
  return { mc, mo, o15, o25, o35, gg };
}

const VICINO = 7;      // punti di differenza sotto i quali due percentuali dicono la stessa cosa
// v = {p1, p2} del modello; serie = una delle due ha una serie aperta di vittorie o sconfitte.
export function sfida(sport, casa, osp, c, o, v, serie) {
  const q = comeQuesta(sport, c, o), out = [];
  if (q) {
    out.push(`Nelle partite passate fra squadre con questi numeri ha vinto quella di casa ${q[0]} volte su 100${sport === "calcio" ? `, l'ospite ${q[2]}, e ci sono stati ${q[1]} pareggi` : ""}.`);
    if (v?.p1 != null && v?.p2 != null) {
      const d1 = v.p1 - q[0], d2 = v.p2 - q[2], [chi, d, p] = Math.abs(d1) >= Math.abs(d2) ? [casa, d1, v.p1] : [osp, d2, v.p2];
      out.push(Math.abs(d) <= VICINO ? `Il modello dice quasi lo stesso (${casa} ${it(v.p1, 0)}%, ${osp} ${it(v.p2, 0)}%).`
        : `Il modello ${d > 0 ? "crede di più in" : "crede meno in"} ${chi} (${it(p, 0)}%), perché non guarda solo i risultati in casa e fuori di questa stagione.`);
    }
  } else if (sport === "volley" && c?.g >= MIN && o?.g >= MIN) {
    const x = (c.v / c.g + o.p / o.g) / 2;
    out.push(x >= 0.65 ? `I due dati vanno dalla stessa parte: ${casa} ${DOVE.casa} vince spesso e ${osp} fuori perde spesso.` : x <= 0.35 ? `I due dati vanno dalla stessa parte: ${osp} vince spesso anche fuori e ${casa} ${DOVE.casa} perde spesso.` : "I rendimenti in casa e fuori si bilanciano: da soli non indicano una favorita.");
  }
  if (serie && sport === "calcio") out.push("Le serie aperte contano poco: nelle partite passate contava come era andata tutta la stagione, non le ultime 5.");
  return out;
}

export function gol(casa, osp, c, o) {
  const g = golCome(c, o), out = [];
  if (!g) return out;
  out.push(`Le partite di ${casa} in casa hanno in media ${it(g.mc)} gol, quelle di ${osp} fuori ${it(g.mo)}: con medie così escono almeno 3 gol ${g.o25} volte su 100 e segnano tutte e due ${g.gg}.`);
  const incrocio = (a, b, chi, altra, dove) => (a.gf / a.g >= 1.7 && b.gs / b.g >= 1.6 ? `L'attacco di ${chi} (${it(a.gf / a.g)} gol a partita) trova una difesa debole: ${altra} ${dove} ne subisce ${it(b.gs / b.g)}.`
    : a.gf / a.g <= 1 && b.gs / b.g <= 1 ? `${chi} segna poco (${it(a.gf / a.g)} gol a partita) e trova una difesa solida: ${altra} ${dove} ne subisce ${it(b.gs / b.g)}.` : "");
  return [...out, ...[incrocio(c, o, casa, osp, "fuori"), incrocio(o, c, osp, casa, "in casa")].filter(Boolean)];
}

// Quante volte su 100 e' uscita quella scelta nelle partite come questa; null per i mercati non misurati.
function volte(sport, r, c, o) {
  const q = comeQuesta(sport, c, o), g = sport === "calcio" ? golCome(c, o) : null, squadre = String(r.partita).split(" - ").map((x) => x.trim()), t = String(r.selezione).trim(), m = String(r.mercato).toLowerCase();
  const s = t === squadre[0] ? "1" : t === squadre[1] ? "2" : t;      // nella NBA la scelta e' il nome della squadra
  if (/^(1x2|testa a testa|vincente|doppia chance)$/.test(m)) return q && ({ 1: q[0], X: q[1], 2: q[2], "1X": q[0] + q[1], X2: q[1] + q[2], 12: q[0] + q[2] }[s] ?? null);
  const pari = /^([12]) rimborso se pari$/i.exec(s);
  if (pari) return q && Math.round((100 * q[pari[1] === "1" ? 0 : 2]) / (q[0] + q[2]));
  return g && ({ "Over 1.5": g.o15, "Under 1.5": 100 - g.o15, "Over 2.5": g.o25, "Under 2.5": 100 - g.o25, "Over 3.5": g.o35, "Under 3.5": 100 - g.o35, Goal: g.gg, "No Goal": 100 - g.gg }[s] ?? null);
}
// La frase prima del consiglio: i dati della stagione lo sostengono?
export function sostegno(sport, r, nome, c, o) {
  const b = volte(sport, r, c, o);
  if (b == null || r.prob == null) return "";
  const d = r.prob - b, giudizio = Math.abs(d) <= VICINO ? "i dati di questa stagione lo confermano" : d > 0 ? "i dati di questa stagione da soli dicono meno, quindi meglio puntare con prudenza" : "i dati di questa stagione sono ancora più favorevoli";
  return `${nome}: in partite con questi numeri è uscito ${b} volte su 100, il modello dice ${it(r.prob, 0)}%. ${maiuscola(giudizio)}.`;
}

const migliaia = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
export const fonte = (sport) => (ESPERIENZA[sport] ? `Le «volte su 100» sono contate su ${migliaia(ESPERIENZA[sport].partite)} partite ${sport === "calcio" ? "di 22 campionati europei dal 2017" : "di NBA delle ultime stagioni"}. Anche i bookmaker conoscono questi dati: aiutano a capire il pronostico, da soli non bastano per battere la quota.` : "");
