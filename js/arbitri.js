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
