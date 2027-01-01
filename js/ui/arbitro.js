// La finestra con le statistiche dell'arbitro: si apre dal nome, nella sezione Cartellini e nella scheda della partita.
import { $, esc, state, azioni, fmtN, plur } from "./base.js";
import { haScheda, schedaArbitro, giudizio, MIN_GARE } from "../arbitri.js";
import { nomeLega } from "../model.js";

const sezione = () => state.feed?.sezioni?.arbitri;
// Il nome come pulsante; senza scheda (feed vecchio) resta un testo.
export const linkArbitro = (nome, partita) => (haScheda(sezione(), nome) ? `<button type="button" class="lk" data-az="arbitro" data-n="${esc(nome)}" data-p="${esc(partita)}" title="${esc(`${nome}: apri le statistiche dell'arbitro`)}">${esc(nome)}</button>` : esc(nome));

const giorno = (g) => `${g.slice(8, 10)}/${g.slice(5, 7)}/${g.slice(2, 4)}`;
const n1 = (v, d = 1) => (v === null || v === undefined ? "–" : fmtN(v, d));
const cartellini = (g) => `<span class="ar-c" role="img" aria-label="${g[5]} gialli, ${g[6]} rossi"><i class="ar-g"></i>${g[5]}${g[6] ? ` <i class="ar-r"></i>${g[6]}` : ""}</span>`;
const tabGare = (l) => `<table class="stat gare"><thead><tr><th scope="col">Partita</th><th scope="col">Cartellini</th><th scope="col">Totale</th></tr></thead><tbody>${l.map((g) =>
  `<tr><th scope="row">${esc(g[2])} - ${esc(g[3])} ${esc(g[4])}<small>${giorno(g[0])} · ${esc(nomeLega(g[1]))}</small></th><td>${cartellini(g)}</td><td>${g[7] + g[8]}</td></tr>`).join("")}</tbody></table>`;

export function arbitroHtml(s, partita) {
  const testa = `<div class="s">Arbitro · ${esc(s.paese)}</div><h3 id="arb-titolo" class="arb-titolo">${esc(s.nome)}</h3>`;
  if (!s.medie) return `${testa}<p>Nessuna partita già diretta nei dati: la previsione usa solo le squadre.</p>`;
  const m = s.medie, c = s.campionato || {}, g = giudizio(s);
  const voci = [["Cartellini a partita", "cartellini"], ["Gialli", "gialli"], ["Rossi", "rossi", 2], ["Alla squadra di casa", "casa"], ["Alla squadra ospite", "ospite"], ["Falli fischiati", "falli"], ["Falli per ogni cartellino", "falli_cartellino"]]
    .filter(([, k]) => m[k] !== null && m[k] !== undefined);
  const due = `<thead><tr><th></th><th scope="col">Arbitro</th><th scope="col">Media<small>campionato</small></th></tr></thead>`;
  return `${testa}
    <p class="ar-sintesi">${g ? `<b>${esc(g)}.</b> ` : m.gare < MIN_GARE ? `<b>Solo ${plur(m.gare, "gara", "gare")}: troppo poche per giudicarlo.</b> ` : ""}${plur(s.totale, "gara diretta", "gare dirette")} dal ${giorno(s.dal)}: ${s.campionati.map(([l, n]) => `${esc(nomeLega(l))} ${n}`).join(", ")}.</p>
    <h4>Medie <small>${m.gare === s.totale ? "tutte le gare" : `ultime ${m.gare} gare`}</small></h4>
    <table class="stat">${due}<tbody>${voci.map(([t, k, d]) => `<tr><th scope="row">${t}</th><td>${n1(m[k], d)}</td><td class="muted">${n1(c[k], d)}</td></tr>`).join("")}</tbody></table>
    <h4>Quante volte è uscito</h4>
    <table class="stat ou"><thead><tr><th scope="col">Linea</th>${["Over", "Under"].map((x) => `<th scope="col">${x}</th><th scope="col">Media<small>campionato</small></th>`).join("")}</tr></thead>
      <tbody>${s.linee.map((l, i) => `<tr><th scope="row">${fmtN(l, 1)}</th><td>${m.over[i]}%</td><td class="muted">${c.over ? `${c.over[i]}%` : "–"}</td><td>${100 - m.over[i]}%</td><td class="muted">${c.over ? `${100 - c.over[i]}%` : "–"}</td></tr>`).join("")}</tbody></table>
    ${s.precedenti.length ? `<h4>Con le squadre di ${esc(partita)}</h4>${tabGare(s.precedenti)}` : partita ? `<p class="aiuto">Nessuna gara nei dati con le squadre di ${esc(partita)}.</p>` : ""}
    <h4>Ultime gare</h4>${tabGare(s.ultime)}
    ${s.stagioni.length > 1 ? `<h4>Stagione per stagione</h4><table class="stat"><thead><tr><th></th><th scope="col">Gare</th><th scope="col">Cartellini<small>a partita</small></th></tr></thead><tbody>${s.stagioni.map(([a, n, v]) => `<tr><th scope="row">${esc(a)}</th><td>${n}</td><td>${n1(v)}</td></tr>`).join("")}</tbody></table>` : ""}
    <p class="aiuto">Il giallo vale 1 e il rosso 2, come nella regola di Bet365: il totale può essere più alto dei cartellini mostrati. La media è quella dei campionati che dirige, nell'ultimo anno.</p>`;
}

azioni.arbitro = (d) => {
  const s = schedaArbitro(sezione(), d.n, d.p);
  if (!s) return;
  $("arb-corpo").innerHTML = arbitroHtml(s, d.p || "");
  $("dlg-arbitro").showModal();
  $("dlg-arbitro").scrollTop = 0;
};
$("dlg-arbitro").addEventListener("click", (e) => { if (e.target === $("dlg-arbitro")) $("dlg-arbitro").close(); });
