// Il menu laterale: per ogni sezione il nome breve, la sigla (o l'icona, con «i:») e il gruppo. L'ordine e' quello del menu.
// Una sezione nuova della VM va in fondo al suo sport, in «Altre».
import { SQUADRA, COMBO, CARTELLINI, OVER_UNDER, MULTI } from "./mercati.js";
import { FAVORITE } from "./favorite.js";

const SCHEDA = {
  tutte_calcio: ["Tutte le partite", "i:oggi", "Panoramica"], meteo_calcio: ["Meteo", "i:sole", "Panoramica"],
  calcio_favorita: ["Favorita multi-modello", "1X2", "Chi vince"], calcio_segno1: ["Segno 1", "1", "Chi vince"], calcio_segno2: ["Segno 2", "2", "Chi vince"],
  calcio_doppia: ["Doppia chance", "1X", "Chi vince"], calcio_prime_ultime: ["Prime contro ultime", "4-10", "Chi vince"], calcio_quote_basse: ["Quote basse", "1.2", "Chi vince"],
  [OVER_UNDER]: ["Over / under", "2.5", "Gol"], calcio_multigol: ["Multigol", "2-4", "Gol"], calcio_goal: ["Goal / No Goal", "GG", "Gol"], calcio_primo_tempo: ["Primo tempo", "1T", "Gol"],
  calcio_esatto: ["Risultato esatto", "1-0", "Gol"], [MULTI]: ["Multi esiti", "×5", "Gol"], [SQUADRA]: ["Squadra segna", "+1", "Gol"],
  calcio_corner: ["Corner", "i:campionati", "Altri mercati"], [CARTELLINI]: ["Cartellini", "i:cartellini", "Altri mercati"], [COMBO]: ["Combo e handicap", "1+2", "Altri mercati"],
  tutte_basket: ["Tutte le partite", "i:oggi", "Panoramica"], basket_favorite: ["Favorite", "1-2", "Chi vince"],
  tutte_volley: ["Tutte le partite", "i:oggi", "Panoramica"], [FAVORITE]: ["Favorite convenienti", "€", "Chi vince"], volley_giocate: ["Favorite del giorno", "1-2", "Chi vince"],
  tennis_partite: ["Tutte le partite", "i:oggi", "Panoramica"], tennis_set: ["Over / under set", "2.5", "Set e game"], tennis_game: ["Over / under game", "22.5", "Set e game"], tennis_tennisti: ["Tennisti e classifiche", "i:classifiche", "Giocatori"],
  bollette: ["Bollette del giorno", "i:crea", "Pronte"], calcio_candidate: ["Calcio", "i:calcio", "Partite candidate"],
  basket_candidate: ["Basket", "i:basket", "Partite candidate"], volley_candidate: ["Pallavolo", "i:volley", "Partite candidate"],
};
const ORDINE = Object.keys(SCHEDA);
export const posSezione = (id) => { const i = ORDINE.indexOf(id); return i < 0 ? 999 : i; };

export const SPORT_MENU = [["calcio", "Calcio"], ["basket", "Basket"], ["volley", "Pallavolo"], ["tennis", "Tennis"], ["misto", "Bollette"]];
// Dove sta una sezione nel menu: le partite candidate per le bollette stanno con le bollette, non con il loro sport.
export const sportMenu = (s) => (/_candidate$/.test(s.id) ? "misto" : s.sport);

// Titolo senza lo sport davanti ("Pallavolo: favorite del giorno" -> "Favorite del giorno"), per le sezioni che non sono in SCHEDA.
const titolo = (s) => s.titolo.replace(/^(Basket|Pallavolo|Calcio): /, "").replace(/\bpiu'/g, "più").replace(/^./, (c) => c.toUpperCase());
export const voceMenu = (s) => { const [nome, sigla, gruppo] = SCHEDA[s.id] || [titolo(s), "i:pronostici", "Altre"]; return { id: s.id, nome, sigla, gruppo, n: s.conta ?? s.righe.length }; };

// Le voci di uno sport a gruppi; quelle senza pronostici vanno insieme in «vuote», tranne quella aperta.
export function menuSport(sezioni, sport, aperta = "") {
  const voci = sezioni.filter((s) => sportMenu(s) === sport).map(voceMenu), piene = voci.filter((v) => v.n !== 0 || v.id === aperta);
  return { gruppi: [...new Set(piene.map((v) => v.gruppo))].map((nome) => ({ nome, voci: piene.filter((v) => v.gruppo === nome) })), vuote: voci.filter((v) => v.n === 0 && v.id !== aperta) };
}
