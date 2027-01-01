// Le schede degli arbitri designati, dalla sezione "arbitri" della VM (betting_max/core/cartellini.py): una riga per arbitro, [nome, paese, scheda].
// Il giallo vale 1 e il rosso 2, come nella colonna «Cartellini attesi».
const righe = (sez) => sez?.righe || [];
export const haScheda = (sez, nome) => Boolean(nome) && righe(sez).some((r) => r[0] === nome);

// La scheda da mostrare, con le gare gia' dirette alle due squadre della partita. Lo stesso nome puo' esserci in due paesi: vale quello che ha
// gia' diretto le squadre, altrimenti il primo.
export function schedaArbitro(sez, nome, partita = "") {
  const squadre = String(partita).split(" - ").map((x) => x.trim()).filter(Boolean), con = (g) => squadre.includes(g[2]) || squadre.includes(g[3]);
  const trovati = righe(sez).filter((r) => r[0] === nome), r = trovati.find((x) => x[2]?.precedenti?.some(con)) || trovati[0];
  if (!r) return null;
  const s = r[2] || {};
  return { nome, paese: r[1], ...s, precedenti: (s.precedenti || []).filter(con) };
}

// Quanto e' severo rispetto ai campionati che dirige: sotto il 5% di differenza e' nella media; con poche gare non si dice.
export const MIN_GARE = 10;
export function giudizio(s) {
  const suoi = s?.medie?.cartellini, loro = s?.campionato?.cartellini;
  if (!suoi || !loro || s.medie.gare < MIN_GARE) return "";
  const d = Math.round(100 * (suoi / loro - 1));
  return Math.abs(d) < 5 ? "Nella media del campionato" : d > 0 ? `Severo: ${d}% di cartellini in più della media` : `Permissivo: ${-d}% di cartellini in meno della media`;
}

// Gli anni compiuti a una certa data ("2027-01-01"); con il solo anno di nascita non si sa.
export const eta = (nato, oggi) => (/^\d{4}-\d\d-\d\d$/.test(nato || "") ? Number(oggi.slice(0, 4)) - Number(nato.slice(0, 4)) - (oggi.slice(5) < nato.slice(5) ? 1 : 0) : null);
export const periodo = ([da, a]) => (a === null ? `dal ${da}` : a === da ? `${da}` : `${da}-${a}`);
const LEGHE = { "the football league": "English Football League", "english football league": "English Football League" };

// Le voci della biografia (betting_max/core/arbitri_bio.py), [etichetta, [[testo, dettaglio]]], solo quelle che ci sono.
export function vociBio(b, oggi) {
  if (!b) return [];
  const anni = eta(b.nato, oggi), dataIt = (g) => `${Number(g.slice(8, 10))}/${Number(g.slice(5, 7))}/${g.slice(0, 4)}`;
  const carriera = (b.carriera || []).filter((r) => r[3] === "arbitro").reverse().slice(0, 3).map((r) => [LEGHE[r[2].toLowerCase()] || r[2], periodo(r)]);
  const inter = ["arbitro", "VAR"].map((k) => (b.internazionale || []).filter((r) => r[3] === k)).filter((l) => l.length)
    .map((l) => [l[0][3] === "VAR" ? "VAR" : "Arbitro", l.map(periodo).join(", ")]);
  return [["Età", anni !== null ? [[`${anni} anni`, dataIt(b.nato)]] : []], ["Anno di nascita", anni === null && b.nato ? [[b.nato.slice(0, 4)]] : []],
    ["Luogo di nascita", b.luogo ? [[b.luogo]] : []], ["Sezione", b.sezione ? [[b.sezione]] : []], ["Professione", b.professione ? [[b.professione]] : []],
    ["Campionati", carriera], ["Internazionale", inter], ["Premi", (b.premi || []).slice().reverse().slice(0, 2).map(([a, n]) => [n, a])]].filter(([, l]) => l.length);
}

// I cartellini medi delle due squadre della partita da dirigere (ultime 15 gare), dalla sezione cartellini; null se la partita non c'e'.
export function squadrePartita(sez, partita) {
  const c = sez?.colonne || [], i = (n) => c.indexOf(n), r = righe(sez).find((x) => `${x[i("home")]} - ${x[i("away")]}` === partita);
  const v = (n) => { const x = r[i(n)]; return x === "" || x === null || x === undefined || !Number.isFinite(Number(x)) ? null : Number(x); };
  if (!r) return null;
  const squadre = [[r[i("home")], v("Presi casa"), v("Provocati casa")], [r[i("away")], v("Presi ospite"), v("Provocati ospite")]], media = v("Media campionato");
  return squadre.some((x) => x[1] !== null) ? { squadre, media: media === null ? null : media / 2, attesi: v("Cartellini attesi") } : null;
}
