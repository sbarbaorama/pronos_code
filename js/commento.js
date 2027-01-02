// Commento di una partita, nella sua scheda: poche frasi scritte dai dati che l'app ha gia' (classifiche, probabilita', meteo) e dalla sezione
// "forma" della VM (ultime partite, precedenti, assenti, marcatori: betting_max/core/forma.py), la spiegazione di che cosa vogliono dire
// (js/analisi.js) e un consiglio. Ogni numero viene dai dati; quello che non c'e' non si scrive. Non cambia i pronostici.
import { scriviQuota } from "./slip.js";
import { parole } from "./abbina.js";
import { consigli } from "./strategia.js";
import { inProva } from "./tipi.js";
import { it, conta, unisci, bilancio as fatti, spiega, sfida, gol as golPartita, sostegno, fonte } from "./analisi.js";

const num = (v) => { const s = String(v ?? "").trim().replace(",", "."); const n = Number(s); return s !== "" && Number.isFinite(n) ? n : null; };
// "D. Calvert-Lewin" -> "Calvert-Lewin"; i nomi interi restano interi.
const cognome = (s) => s.replace(/^\p{L}\. /u, "");
const minuscolo = (s) => String(s ?? "").trim().toLowerCase();

// --- dati ------------------------------------------------------------------------------------------
// "C2-1;F0-3" -> [{dove, fatti, subiti}], dalla piu' recente.
const leggiUltime = (t) => String(t || "").split(";").map((x) => /^([CFN])(\d+)-(\d+)$/.exec(x)).filter(Boolean).map((m) => ({ dove: m[1], fatti: Number(m[2]), subiti: Number(m[3]) }));
const leggiPrecedenti = (t) => String(t || "").split(";").map((x) => x.split(" ")).flatMap(([data, x]) => leggiUltime(x).map((p) => ({ data, ...p })));
// "Nome (Out, 24.2); Nome (Day-To-Day)" -> [{nome, stato, punti}]; i punti a partita ci sono solo nella NBA.
const leggiAssenti = (t) => String(t || "").split(";").map((x) => /^(.*) \(([^()]*)\)$/.exec(x.trim())).filter(Boolean).map((m) => { const [stato, punti] = m[2].split(", "); return { nome: cognome(m[1]), stato, punti: num(punti) }; });
// "Nome 15.1; Nome 14.9" -> [{nome, n}]: punti a partita nella NBA, probabilita' di segnare (%) nel calcio.
const leggiMarcatori = (t) => String(t || "").split(";").map((x) => /^(.+) (\d+(?:\.\d+)?)$/.exec(x.trim())).filter(Boolean).map((m) => ({ nome: cognome(m[1]), n: Number(m[2]) }));
// "Nome|Q|27.4|8.6|4.9|29.8|Out;..." -> tutta la squadra NBA: ruolo Q quintetto, P panchina, F fuori; "u5" = punti nelle ultime 5.
const leggiGiocatori = (t) => String(t || "").split(";").map((x) => x.split("|")).filter((x) => x.length === 7).map(([nome, ruolo, punti, rimbalzi, assist, u5, stato]) => ({ nome, ruolo, punti: num(punti), rimbalzi: num(rimbalzi), assist: num(assist), u5: num(u5), stato }));

// "=;2-1;0-3" -> i risultati dell'anno scorso dal piu' vecchio; "~" davanti = in un altro campionato.
const leggiScorsa = (t) => { const [segno, ...l] = String(t || "").split(";"); return l.length ? { stesso: segno === "=", gare: l.map((x) => { const [fatti, subiti] = x.split("-").map(Number); return { fatti, subiti }; }) } : null; };
const leggiAlte = (t) => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(t || ""); return m && { v: Number(m[1]), n: Number(m[2]), p: Number(m[3]) }; };

// La riga di "forma" della partita: stessi nomi o, con i nomi scritti in un altro modo, stessa ora e stessa prima parola delle squadre.
export function trovaForma(sec, sport, quando, casa, osp) {
  const c = sec?.colonne || [], i = Object.fromEntries(c.map((k, j) => [k, j])), ora = String(quando ?? "").replace("T", " ").slice(0, 16);
  const righe = (sec?.righe || []).filter((r) => r[i.Sport] === sport && String(r[i.Data]).slice(0, 10) === ora.slice(0, 10));
  const prima = (s) => parole(s)[0] || "";
  const larghe = () => righe.filter((r) => r[i.Data] === ora && prima(r[i.Casa]) === prima(casa) && prima(r[i.Ospite]) === prima(osp));
  let r = righe.find((x) => minuscolo(x[i.Casa]) === minuscolo(casa) && minuscolo(x[i.Ospite]) === minuscolo(osp));
  if (!r) { const l = larghe(); r = l.length === 1 ? l[0] : null; }
  if (!r) return null;
  const lato = (x) => ({ giocate: num(r[i[`Giocate ${x}`]]) ?? 0, ultime: leggiUltime(r[i[`Ultime ${x}`]]), assenti: leggiAssenti(r[i[`Assenti ${x}`]]), marcatori: leggiMarcatori(r[i[`Marcatori ${x}`]]),
    scorsa: leggiScorsa(r[i[`Anno scorso ${x}`]]), alte: leggiAlte(r[i[`Con le migliori ${x}`]]), giocatori: leggiGiocatori(r[i[`Giocatori ${x}`]]) });
  const valore = /^(\d+)-(\d+)$/.exec(r[i["Valore rose"]] || "");
  const profilo = (x) => { const v = String(r[i[`Profilo ${x}`]] || "").split(";").filter(Boolean).map(Number); return v.length === 8 ? v : null; };
  const ieri = minuscolo(r[i.Ieri]).split(", ");
  return { casa: { ...lato("casa"), ieri: ieri.includes(minuscolo(r[i.Casa])) }, osp: { ...lato("ospite"), ieri: ieri.includes(minuscolo(r[i.Ospite])) },
    precedenti: leggiPrecedenti(r[i.Precedenti]), valore: valore && [Number(valore[1]), Number(valore[2])], campionato: String(r[i.Campionato] || "").split(";").map(Number), profili: { casa: profilo("casa"), osp: profilo("ospite"), totCasa: profilo("totale casa"), totOsp: profilo("totale ospite") } };
}

// Le presenze NBA controllate ogni 10 minuti (giocatori_nba.json) sopra quelle del giro serale: chi manca, chi e' in dubbio e chi puo' segnare.
// Restano quelli della sera che nella tabella non ci sono, perche' non giocano da tempo. Fra gli assenti conta chi fa almeno 5 punti a partita.
export const FILE_NBA = "giocatori_nba.json";
const MIN_PUNTI = 5;
export function conPresenze(f, g) {
  if (!g?.casa.giocatori.length && !g?.osp.giocatori.length) return f;
  const lato = (k) => {
    const l = [...g[k].giocatori].sort((a, b) => b.punti - a.punti), prima = f?.[k] || g[k];
    if (!l.length) return prima;
    const sera = new Set(prima.assenti.map((a) => a.nome)), nomi = new Set(l.map((x) => x.nome));
    return { ...prima, giocatori: g[k].giocatori, assenti: [...l.filter((x) => x.stato && (x.punti >= MIN_PUNTI || sera.has(x.nome))).map(({ nome, stato, punti }) => ({ nome, stato, punti })), ...prima.assenti.filter((a) => !nomi.has(a.nome))],
      marcatori: l.filter((x) => x.ruolo !== "F" && x.u5 !== null).slice(0, 4).map((x) => ({ nome: x.nome, n: x.punti })) };
  };
  return { ...(f || g), casa: lato("casa"), osp: lato("osp") };
}

// Le righe di classifica dei tre sport nella stessa forma: {pos, g, v, n, p, casa, fuori: {g, v, n, p[, gf, gs]}, gf, gs (a partita)}.
function squadraCl(sport, lega, riga) {
  if (sport === "calcio") return { nome: riga.squadra, pos: riga.pos, g: riga.g, v: riga.v, n: riga.n, p: riga.p, casa: riga.casa, fuori: riga.fuori, forma: riga.forma };
  const x = (c) => riga[lega.colonne.indexOf(c)], vp = (t) => { const [v, p] = String(t ?? "").split("-").map(Number); return v >= 0 && p >= 0 ? { g: v + p, v, n: 0, p } : { g: 0, v: 0, n: 0, p: 0 }; };
  return { nome: x("Squadra"), pos: num(x("Pos")), g: num(x("G")) ?? 0, v: num(x("V")), n: 0, p: num(x("P")), casa: vp(x("Casa")), fuori: vp(x("Fuori")), forma: x("Forma") || "",
    gf: num(x("PF")), gs: num(x("PS")), sv: num(x("Set V")), sp: num(x("Set P")) };
}

// --- cosa dire di una squadra ------------------------------------------------------------------------
// Ogni fatto: [peso, tema, testo]; il testo segue il nome della squadra o «in casa» / «in trasferta». Di ogni tema si dice una cosa sola.
const MIN_PARTITE = 4;

function risultati(b) {
  if (!b || b.g < MIN_PARTITE) return [];
  const q = b.v / b.g;
  if (!b.p) return [[9 + b.g / 10, "esiti", b.n ? `non ha mai perso (${fatti(b.v, b.n, 0)})` : `ha sempre vinto (${b.v} su ${b.g})`]];
  if (!b.v) return [[9 + b.g / 10, "esiti", b.n ? `non ha mai vinto (${fatti(0, b.n, b.p)})` : `ha sempre perso (${b.p} su ${b.g})`]];
  if (q >= 0.6) return [[6 + q, "esiti", `ha vinto ${b.v} partite su ${b.g}`]];
  if (b.p / b.g >= 0.6) return [[6 + b.p / b.g, "esiti", `ha perso ${b.p} partite su ${b.g}`]];
  if (q <= 0.2) return [[7, "esiti", `ha vinto solo ${conta(b.v, "partita", "partite")} su ${b.g}`]];
  return [[2, "esiti", `ha ${fatti(b.v, b.n, b.p)}`]];
}

// Calcio: attacco e difesa in casa (o fuori), anche a confronto con il resto del campionato.
function gol(b, lega, lato) {
  if (!b || b.g < MIN_PARTITE) return [];
  const gf = b.gf / b.g, gs = b.gs / b.g, tutti = lega.righe.map((r) => r[lato]).filter((x) => x.g >= MIN_PARTITE), out = [];
  const primo = (f, meglio) => tutti.length >= 8 && tutti.every((x) => x === b || meglio(f(b), f(x))), su = `in ${b.g} partite`;
  const meno = (x, y) => x < y, piu = (x, y) => x > y, sub = (x) => x.gs / x.g, fat = (x) => x.gf / x.g;
  if (primo(sub, meno)) out.push([8, "difesa", `ha la miglior difesa del campionato (${conta(b.gs, "gol subito", "gol subiti")} ${su})`]);
  else if (primo(sub, piu)) out.push([8, "difesa", `ha la peggior difesa del campionato (${b.gs} gol subiti ${su})`]);
  else if (gs <= 0.75) out.push([7 - gs, "difesa", `ha subito solo ${b.gs} gol ${su}`]);
  else if (gs >= 1.8) out.push([4 + gs / 2, "difesa", `subisce ${it(gs)} gol a partita`]);
  if (primo(fat, piu)) out.push([8, "attacco", `ha il miglior attacco del campionato (${b.gf} gol ${su})`]);
  else if (primo(fat, meno)) out.push([8, "attacco", `ha il peggior attacco del campionato (${b.gf} gol ${su})`]);
  else if (gf <= 0.8) out.push([7 - gf, "attacco", `ha segnato solo ${b.gf} gol ${su}`]);
  else if (gf >= 1.9) out.push([4 + gf / 2, "attacco", `segna ${it(gf)} gol a partita`]);
  return out;
}

const vinta = (x) => x.fatti > x.subiti, persa = (x) => x.fatti < x.subiti;
const serie = (l, f) => { const i = l.findIndex((x) => !f(x)); return i < 0 ? l.length : i; };
// La forma recente: la serie aperta se le partite note sono tutte, altrimenti quante vinte o perse delle ultime 5.
function recente(sport, cl, forma) {
  const out = [], u = forma && forma.giocate >= (cl?.g ?? 0) - 1 ? forma.ultime : [];
  if (u.length >= MIN_PARTITE) {
    const v = serie(u, vinta), p = serie(u, persa), np = serie(u, (x) => !persa(x)), nv = serie(u, (x) => !vinta(x)), tetto = (n) => (n === u.length && forma.giocate > n ? `almeno ${n}` : n);
    if (v >= 3) out.push([7 + v / 2, "forma", `arriva da ${tetto(v)} vittorie di fila`]);
    else if (p >= 3) out.push([7 + p / 2, "forma", `ha perso le ultime ${p}`]);
    else if (sport === "calcio" && np >= 5) out.push([6 + np / 4, "forma", `non perde da ${tetto(np)} partite`]);
    else if (sport === "calcio" && nv >= 5) out.push([6 + nv / 4, "forma", `non vince da ${tetto(nv)} partite`]);
    const segna = serie(u, (x) => x.fatti > 0);
    if (sport === "calcio" && segna >= 10 && segna > v) out.push([5.6, "gol", `segna da ${tetto(segna)} partite di fila`]);
    const s = u.slice(0, 6), q = (f) => s.filter(f).length;
    if (sport === "calcio" && s.length === 6) {
      const o = q((x) => x.fatti + x.subiti > 2), z = q((x) => !x.subiti), senza = q((x) => !x.fatti);
      if (o >= 5) out.push([5, "gol", `ha giocato ${o === 6 ? "le ultime 6" : `${o} delle ultime 6`} partite con almeno 3 gol`]);
      else if (o <= 1) out.push([5, "gol", `ha visto almeno 3 gol in ${o ? "una sola" : "nessuna"} delle ultime 6 partite`]);
      if (z >= 4) out.push([5.5, "porta", z === 6 ? "non ha subito gol nelle ultime 6" : `non ha subito gol in ${z} delle ultime 6`]);
      else if (senza >= 3) out.push([5.5, "porta", senza === 6 ? "non ha segnato nelle ultime 6" : `è rimasta senza gol in ${senza} delle ultime 6`]);
    }
    if (sport === "volley" && u.length >= 5) {
      const l = u.slice(0, 5), netti = l.filter((x) => vinta(x) && !x.subiti).length, lunghe = l.filter((x) => x.fatti + x.subiti === 5).length;
      if (netti >= 3) out.push([5.5, "set", `ha vinto per 3-0 ${netti} delle ultime 5`]);
      else if (lunghe >= 3) out.push([5.5, "set", `è arrivata al quinto set in ${lunghe} delle ultime 5`]);
    }
  }
  const f = String(cl?.forma || "").toUpperCase();
  if (!out.some((x) => x[1] === "forma") && f.length >= 5) {
    const v = [...f].filter((x) => "WV".includes(x)).length, p = [...f].filter((x) => "LP".includes(x)).length, n = f.length;
    if (v >= 4) out.push([5, "forma", v === n ? `ha vinto le ultime ${n}` : `ha vinto ${v} delle ultime ${n}`]);
    else if (p >= 4) out.push([5, "forma", p === n ? `ha perso le ultime ${n}` : `ha perso ${p} delle ultime ${n}`]);
    else if (!v) out.push([4.5, "forma", `non ha vinto nessuna delle ultime ${n}`]);
    else out.push([3, "forma", `ha vinto ${v === 1 ? "una" : v} delle ultime ${n}`]);
  }
  return out;
}

const migliori = (l, n, min = 0) => l.filter((x) => x[0] >= min).sort((a, b) => b[0] - a[0]).filter((x, i, t) => t.findIndex((y) => y[1] === x[1]) === i).slice(0, n).map((x) => x[2]);

function posizione(c, lega) {
  const n = lega.righe.length, dal = n - c.pos;
  if (c.pos === 1) return "è prima";
  if (n >= 8 && dal >= 0 && dal <= 2) return `è ${["ultima", "penultima", "terzultima"][dal]}`;
  return `è ${c.pos}ª`;
}

// Le serie aperte solo in casa (o solo fuori): «In casa non perde da 11 partite».
function serieCampo(sport, cl, forma, lato) {
  const u = forma && forma.giocate >= cl.g - 1 && forma.giocate === forma.ultime.length ? forma.ultime.filter((x) => x.dove === (lato === "casa" ? "C" : "F")) : [];
  const v = serie(u, vinta), p = serie(u, persa), np = serie(u, (x) => !persa(x)), nv = serie(u, (x) => !vinta(x));
  if (v >= 3) return [[7.5 + v / 10, "esiti", `ha vinto le ultime ${v}`]];
  if (p >= 3) return [[7.5 + p / 10, "esiti", `ha perso le ultime ${p}`]];
  if (sport === "calcio" && np >= 5) return [[7 + np / 10, "esiti", `non perde da ${np} partite`]];
  return sport === "calcio" && nv >= 5 ? [[7 + nv / 10, "esiti", `non vince da ${nv} partite`]] : [];
}

// Le frasi su una squadra: posizione e forma, poi come va in casa (o fuori).
function squadra(sport, nome, x, forma, lato) {
  if (!x?.riga) {
    const r = migliori(recente(sport, null, forma), 2);
    return r.length ? `${nome} ${unisci(r)}.` : "";
  }
  const c = squadraCl(sport, x.lega, x.riga), est = /^NBA (Est|Ovest)$/.exec(x.lega.lega);
  const pos = c.pos > 0 && c.g > 0 ? `${posizione(c, x.lega)}${est ? ` a ${est[1]}` : ""}` : "";
  const suo = migliori(recente(sport, c, forma), 1, pos ? 3 : 0), dove = lato === "casa" ? "in casa" : "in trasferta";
  if (sport === "basket" && c.g >= MIN_PARTITE && c.gf && c.gs && Math.abs(c.gf - c.gs) >= 4) suo.push(`${c.gf > c.gs ? "vince" : "perde"} in media di ${it(Math.abs(c.gf - c.gs), 0)} punti in stagione`);
  if (sport === "volley" && c.g >= MIN_PARTITE && c.sv + c.sp > 0) { const q = Math.round((100 * c.sv) / (c.sv + c.sp)); if (q >= 65 || q <= 35) suo.push(`ha vinto il ${q}% dei set`); }
  const b = c[lato], campo = migliori([...risultati(b), ...serieCampo(sport, c, forma, lato), ...(sport === "calcio" ? gol(b, x.lega, lato) : [])], 2);
  const uno = [pos, ...suo].filter(Boolean);
  return [uno.length ? `${nome} ${unisci(uno)}.` : "", campo.length ? `${uno.length ? dove[0].toUpperCase() + dove.slice(1) : `${nome} ${dove}`} ${unisci(campo)}.` : ""].filter(Boolean).join(" ");
}

// --- la partita --------------------------------------------------------------------------------------
const giorno = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
function precedenti(l, casa, osp) {
  if (!l?.length) return "";
  const u = l[0], ultimo = u.fatti === u.subiti ? `${u.fatti}-${u.subiti}` : `${Math.max(u.fatti, u.subiti)}-${Math.min(u.fatti, u.subiti)} per ${vinta(u) ? casa : osp}`;
  if (l.length === 1) return `L'ultimo precedente (${giorno(u.data)}) è finito ${ultimo}.`;
  const v = l.filter(vinta).length, p = l.filter(persa).length, n = l.length - v - p;
  const chi = v === l.length ? `li ha vinti tutti ${casa}` : p === l.length ? `li ha vinti tutti ${osp}`
    : v && v === p && !n ? `${conta(v, "vittoria", "vittorie")} a testa` : unisci([v && `${conta(v, "vittoria", "vittorie")} di ${casa}`, n && conta(n, "pareggio", "pareggi"), p && `${conta(p, "vittoria", "vittorie")} di ${osp}`].filter(Boolean));
  return `Ultimi ${l.length} precedenti: ${chi}; l'ultimo (${giorno(u.data)}) è finito ${ultimo}.`;
}

const incerta = (v) => (v?.p1 != null && v?.p2 != null && Math.max(v.p1, v.p2) < 45 ? "Partita equilibrata: nessuna delle due arriva al 45% di vittoria." : "");
function attese(sport, v, casa, osp, scarto) {
  if (sport === "calcio") {
    if (v?.xgC == null || v?.xgO == null) return "";
    const t = v.xgC + v.xgO, quanti = t <= 2.3 ? "pochi gol, " : t >= 3.2 ? "molti gol, " : "";
    return `Il modello si aspetta ${quanti}circa ${it(t)}${quanti ? "" : " gol"} in tutto.`;
  }
  if (sport === "basket") {
    const s = num(scarto), chi = s > 0 ? casa : osp;
    return v?.tot == null ? "" : `Il modello si aspetta circa ${it(v.tot, 0)} punti in tutto${s && Math.abs(s) >= 1 ? ` e ${chi} avanti di ${it(Math.abs(s), 0)}` : ""}.`;
  }
  return v?.p1 != null && v?.p2 != null && Math.max(v.p1, v.p2) < 58 ? "Partita equilibrata: per il modello nessuna delle due arriva al 58%." : "";
}

const FUORI = /^(out|non gioca)/i, DUBBIO = /dubbio|day|question|doubt|probable|gtd/i;
function assenze(nome, f) {
  let media = false;      // «punti a partita» si scrive solo la prima volta
  const voce = (a) => { if (a.punti == null) return a.nome; const t = `${a.nome} (${it(a.punti)}${media ? "" : " punti a partita"})`; media = true; return t; };
  const di = (re) => { const l = (f?.assenti || []).filter((a) => re.test(a.stato)), n = l.length > 4 ? 3 : 4; return [...l.slice(0, n).map(voce), ...(l.length > n ? [`altri ${l.length - n}`] : [])]; };
  const out = di(FUORI), dub = di(DUBBIO);
  return [f?.ieri ? `${nome} è alla seconda partita in due sere.` : "", out.length || dub.length ? `${nome}: ${[out.length && `${out.length > 1 ? "assenti" : "assente"} ${unisci(out)}`, dub.length && `in dubbio ${unisci(dub)}`].filter(Boolean).join("; ")}.` : ""].filter(Boolean);
}

// NBA: il miglior marcatore disponibile di ogni squadra. Calcio: chi ha piu' probabilita' di segnare e il valore delle rose (Golviva).
function marcatori(sport, casa, osp, f) {
  const lati = [[casa, f?.casa?.marcatori], [osp, f?.osp?.marcatori]].filter(([, l]) => l?.length), out = [];
  // chi e' in dubbio non si da' per disponibile: il primo sicuro, o lui con l'avviso se lo sono tutti e due
  const dubbi = [...(f?.casa?.assenti || []), ...(f?.osp?.assenti || [])].filter((a) => DUBBIO.test(a.stato)).map((a) => a.nome), certo = (l) => l.find((x) => !dubbi.includes(x.nome)) || l[0];
  if (sport === "basket" && lati.length) out.push(`Miglior marcatore disponibile: ${unisci(lati.map(([s, l], i) => { const x = certo(l); return `${x.nome} (${it(x.n)}${i ? "" : " punti a partita"}${dubbi.includes(x.nome) ? ", in dubbio" : ""}) per ${s}`; }))}.`);
  if (sport === "calcio") {
    const v = f?.valore;
    if (lati.length) out.push(`Possono segnare: ${lati.map(([s, l]) => `${unisci(l.map((x) => `${x.nome} ${it(x.n, 0)}%`))} per ${s}`).join("; ")} (stime Golviva).`);
    if (v) out.push(`Valore delle rose: ${v[0]} milioni contro ${v[1]}${lati.length ? "" : " (dati Golviva)"}.`);
  }
  return out;
}

// --- il consiglio -----------------------------------------------------------------------------------
// Mercati adatti a un consiglio quando la strategia non ne da' uno: niente punteggi esatti, primo tempo, corner. Il 12 nemmeno: il pareggio
// esce in un quarto delle partite, quindi e' quasi sempre al 75% e della partita non dice niente.
const SEMPLICI = /^(1x2|doppia chance|over\/under|goal\/no goal|multigol|testa a testa|vincente|totale punti|handicap|rimborso se pari)$/i;
const RESA_MAX = 1.25;      // oltre, la stima e' quasi sempre troppo ottimista (stessa regola di Sistema)
const resa = (r) => (r.quota > 1 ? (r.prob * r.quota) / 100 : null);

// {scelta, tipo}: «strategia» = lo stesso consiglio di Oggi; «solido» = il piu' probabile fra quelli semplici; «debole» = nessuno arriva al 60%.
export function scegli(scelte, strategia) {
  const mia = consigli(scelte, strategia)[0];
  if (mia) return { scelta: mia, tipo: "strategia" };
  const ok = scelte.filter((r) => SEMPLICI.test(r.mercato) && r.selezione !== "12" && r.prob != null && !r.contrasti?.length && !inProva(r, {}) && !((resa(r) ?? 0) > RESA_MAX) && (r.quota > 1 ? r.quota >= 1.2 : r.prob <= 83));
  const top = (l) => [...l].sort((a, b) => b.prob - a.prob)[0], forti = ok.filter((r) => r.prob >= 60);
  const buone = forti.filter((r) => resa(r) >= 0.95), conQuota = forti.filter((r) => r.quota > 1);
  const s = top(buone) || top(conQuota) || top(forti);
  if (s) return { scelta: s, tipo: "solido" };
  const d = top(ok);
  return d ? { scelta: d, tipo: "debole" } : null;
}
// Una seconda scelta piu' rischiosa e pagata almeno il giusto.
export function rischiosa(scelte, prima) {
  return scelte.filter((r) => r !== prima && SEMPLICI.test(r.mercato) && !inProva(r, {}) && !r.contrasti?.length && r.prob >= 45 && r.prob <= (prima?.prob ?? 100) - 5 && r.quota >= 1.6 && resa(r) >= 1 && resa(r) <= RESA_MAX)
    .sort((a, b) => b.prob - a.prob)[0] || null;
}

// La scelta con i nomi delle squadre: "1X" da solo non dice a tutti chi vince.
export function nomeScelta(r) {
  const [casa, osp] = String(r.partita).split(" - ").map((x) => x.trim()), s = String(r.selezione).trim(), m = minuscolo(r.mercato), nome = (k) => (k === "1" ? casa : osp);
  if (m === "1x2" || m === "testa a testa" || m === "vincente") return s === "X" || /^pareggio$/i.test(s) ? "X (pareggio)" : `${s === "1" || s === "2" ? nome(s) : s} vincente`;
  if (m === "doppia chance") return { "1X": `1X (${casa} non perde)`, X2: `X2 (${osp} non perde)`, 12: "12 (niente pareggio)" }[s] || s;
  const rim = /^([12]) rimborso se pari$/i.exec(s);
  if (rim) return `${nome(rim[1])} vincente, rimborso se pari`;
  if (s === "Goal") return "Goal (segnano tutte e due)";
  if (s === "No Goal") return "No Goal (almeno una non segna)";
  return m === "totale punti" ? `${s} punti` : s;
}

const q2 = scriviQuota;
// La quota giusta per quella probabilita' (nel rimborso se pari la probabilita' e' gia' senza i pareggi), arrotondata per eccesso.
const giusta = (r) => Math.ceil(10000 / r.prob - 1e-9) / 100;
function sullaQuota(r) {
  const g = giusta(r);
  if (!(r.quota > 1)) return "Manca la quota del bookmaker: quella indicata è calcolata dalla probabilità, conviene giocare solo se ne trovi una più alta.";
  return r.quota >= g ? `La quota va bene: basta ${q2(g)}.` : `La quota è un po' bassa: quella giusta sarebbe ${q2(g)}, meglio puntare poco.`;
}

// d = {sport, partita, cl: {c, o} = {lega, riga} o null, v = numeri di "Tutte le partite", scarto, forma (trovaForma), meteo, scelte, strategia}.
// Torna {frasi: [...], gruppi: le stesse frasi divise per argomento, [{titolo, frasi}], misure: da dove vengono le «volte su 100», consiglio: {tipo, scelta, nome, nota} | null, rischiosa: {scelta, nome} | null}; null se non c'e' niente da dire.
export function commento(d) {
  const [casa, osp] = String(d.partita).split(" - ").map((x) => x.trim()), f = d.forma;
  if (!osp) return null;
  // NBA: il nome intero solo la prima volta, poi «Pistons»
  const [c1, o1] = d.sport === "basket" ? [casa, osp].map((s) => s.split(" ").at(-1)) : [casa, osp];
  const k = scegli(d.scelte || [], d.strategia), r = k && k.tipo !== "debole" ? rischiosa(d.scelte, k.scelta) : null;
  const cl = [d.cl?.c, d.cl?.o].map((x) => (x?.riga ? squadraCl(d.sport, x.lega, x.riga) : null)), b = [cl[0]?.casa, cl[1]?.fuori];
  // nella NBA la classifica e' divisa in Est e Ovest: dalla posizione non si capisce la meta' alta di tutta la lega
  const alta = (i) => { const q = cl[i]?.pos > 0 && d.sport !== "basket" ? cl[i].pos / d.cl[i ? "o" : "c"].lega.righe.length : null; return q == null || (q > 0.45 && q < 0.55) ? null : q < 0.5; };
  const di = (i, lato) => {
    const detto = squadra(d.sport, i ? osp : casa, i ? d.cl?.o : d.cl?.c, i ? f?.osp : f?.casa, lato);
    return [detto, ...spiega(d.sport, lato, { detto, b: b[i], ...(i ? f?.osp : f?.casa), campionato: f?.campionato, rivale: i ? c1 : o1, forte: alta(1 - i) })];
  };
  const aperta = [f?.casa, f?.osp].some((x) => { const u = x?.ultime || []; return serie(u, vinta) >= 3 || serie(u, persa) >= 3; });
  const gruppi = [{ titolo: "Quanto regge il consiglio", frasi: [k && k.tipo !== "debole" ? sostegno(d.sport, k.scelta, nomeScelta(k.scelta), ...b) : ""] },
    { titolo: `${c1} in casa`, frasi: di(0, "casa") }, { titolo: `${o1} fuori casa`, frasi: di(1, "fuori") },
    { titolo: "La sfida", frasi: [...sfida(d.sport, c1, o1, ...b, d.v, aperta), precedenti(f?.precedenti, c1, o1), ...(d.sport === "calcio" ? [incerta(d.v)] : [attese(d.sport, d.v, c1, o1, d.scarto)])] },
    { titolo: "I gol", frasi: d.sport === "calcio" ? [...golPartita(c1, o1, ...b), attese(d.sport, d.v, c1, o1, d.scarto)] : [] },
    { titolo: d.sport === "calcio" ? "Assenti e marcatori" : "Chi gioca", frasi: [...assenze(c1, f?.casa), ...assenze(o1, f?.osp), ...marcatori(d.sport, c1, o1, f)] },
    { titolo: "Il meteo", frasi: [d.meteo?.avviso ? `Attenzione: ${d.meteo.avviso}.` : ""] }]
    .map((g) => ({ ...g, frasi: g.frasi.filter(Boolean) })).filter((g) => g.frasi.length);
  const frasi = gruppi.flatMap((g) => g.frasi), misure = frasi.some((x) => x.includes("su 100")) ? fonte(d.sport) : "";
  if (!frasi.length && !k) return null;
  return { frasi, gruppi, misure, consiglio: k && { ...k, nome: nomeScelta(k.scelta), nota: sullaQuota(k.scelta) }, rischiosa: r && { scelta: r, nome: nomeScelta(r) } };
}
