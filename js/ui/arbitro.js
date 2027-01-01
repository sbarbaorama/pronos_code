// La finestra con le statistiche dell'arbitro: si apre dal nome, nella sezione Cartellini e nella scheda della partita.
import { $, esc, state, azioni, fmtN, plur } from "./base.js";
import { haScheda, schedaArbitro, giudizio, vociBio, squadrePartita, MIN_GARE } from "../arbitri.js";
import { nomeLega, isoGiorno } from "../model.js";

const sezione = () => state.feed?.sezioni?.arbitri;
// Il nome come pulsante; senza scheda (feed vecchio) resta un testo.
export const linkArbitro = (nome, partita) => (haScheda(sezione(), nome) ? `<button type="button" class="lk" data-az="arbitro" data-n="${esc(nome)}" data-p="${esc(partita)}" title="${esc(`${nome}: apri le statistiche dell'arbitro`)}">${esc(nome)}</button>` : esc(nome));

const giorno = (g) => `${g.slice(8, 10)}/${g.slice(5, 7)}/${g.slice(2, 4)}`;
const n1 = (v, d = 1) => (v === null || v === undefined ? "–" : fmtN(v, d));
const cartellini = (g) => `<span class="arb-c" role="img" aria-label="${g[5]} gialli, ${g[6]} rossi"><i class="ar-g"></i>${g[5]}${g[6] ? ` <i class="ar-r"></i>${g[6]}` : ""}</span>`;
const tabGare = (l) => `<table class="stat gare"><thead><tr><th scope="col">Partita</th><th scope="col">Cartellini</th><th scope="col">Totale</th></tr></thead><tbody>${l.map((g) =>
  `<tr><th scope="row">${esc(g[2])} - ${esc(g[3])} ${esc(g[4])}<small>${giorno(g[0])} · ${esc(nomeLega(g[1]))}</small></th><td>${cartellini(g)}</td><td>${g[7] + g[8]}</td></tr>`).join("")}</tbody></table>`;

// Chi e': da Wikipedia e Wikidata, riletta ogni settimana dalla VM. Un feed vecchio non ce l'ha: non si mostra niente.
const sito = (u) => /^https:\/\/([a-z]+\.)?(wikipedia|wikidata|wikimedia)\.org\//.test(u || "");
export function bioHtml(b, oggi) {
  if (!b) return "";
  const voci = vociBio(b, oggi), f = b.foto && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(b.foto.url) ? b.foto : null;
  if (!voci.length && !f) return `<p class="aiuto">Nessuna biografia trovata su Wikipedia: ci sono solo le statistiche delle sue gare.</p>`;
  const link = (u, t) => (sito(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t));
  return `<div class="bio${f ? "" : " senza"}">${f ? `<img src="${esc(f.url)}" alt="" width="96" loading="lazy">` : ""}
    <dl>${voci.map(([t, l]) => `<div><dt>${t}</dt><dd>${l.map(([x, y]) => `<span>${esc(x)}${y ? ` <small>${esc(y)}</small>` : ""}</span>`).join("")}</dd></div>`).join("")}</dl></div>
    <p class="aiuto">Fonte: ${link(b.url, b.fonte || "Wikipedia")}, letta il ${giorno(b.letta)}.${f ? ` Foto: ${link(f.pagina, f.autore || "Wikimedia Commons")}, ${esc(f.licenza)}.` : ""}</p>`;
}

const squadreHtml = (q) => (q ? `<h4>Le squadre che deve arbitrare <small>cartellini a partita, ultime 15 gare</small></h4>
    <table class="stat"><thead><tr><th></th><th scope="col">Presi</th><th scope="col">Fatti prendere<small>agli avversari</small></th></tr></thead><tbody>${q.squadre.map(([n, a, b]) => `<tr><th scope="row">${esc(n)}</th><td>${n1(a)}</td><td>${n1(b)}</td></tr>`).join("")}
      ${q.media === null ? "" : `<tr class="muted"><th scope="row">Media del campionato</th><td>${n1(q.media)}</td><td>${n1(q.media)}</td></tr>`}</tbody></table>
    ${q.attesi === null ? "" : `<p class="ar-sintesi">Previsti per questa partita: <b>${n1(q.attesi)} cartellini</b>.</p>`}` : "");

export function arbitroHtml(s, partita, oggi = isoGiorno(new Date()), squadre = null) {
  const testa = `<div class="s">Arbitro · ${esc(s.paese)}</div><h3 id="arb-titolo" class="arb-titolo">${esc(s.nome)}</h3>${bioHtml(s.bio, oggi)}`;
  if (!s.medie) return `${testa}<p>Nessuna partita già diretta nei dati: la previsione usa solo le squadre.</p>${squadreHtml(squadre)}`;
  const m = s.medie, c = s.campionato || {}, g = giudizio(s);
  const voci = [["Cartellini a partita", "cartellini"], ["Gialli", "gialli"], ["Rossi", "rossi", 2], ["Alla squadra di casa", "casa"], ["Alla squadra ospite", "ospite"], ["Falli fischiati", "falli"], ["Falli per ogni cartellino", "falli_cartellino"]]
    .filter(([, k]) => m[k] !== null && m[k] !== undefined);
  const due = `<thead><tr><th></th><th scope="col">Arbitro</th><th scope="col">Media<small>campionato</small></th></tr></thead>`;
  return `${testa}
    <p class="ar-sintesi">${g ? `<b>${esc(g)}.</b> ` : m.gare < MIN_GARE ? `<b>Solo ${plur(m.gare, "gara", "gare")}: troppo poche per giudicarlo.</b> ` : ""}${plur(s.totale, "gara diretta", "gare dirette")} dal ${giorno(s.dal)}: ${s.campionati.map(([l, n]) => `${esc(nomeLega(l))} ${n}`).join(", ")}.</p>
    ${squadreHtml(squadre)}
    <h4>${squadre ? "L'arbitro" : "Medie"} <small>${m.gare === s.totale ? "tutte le gare" : `ultime ${m.gare} gare`}</small></h4>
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
  $("arb-corpo").innerHTML = arbitroHtml(s, d.p || "", undefined, squadrePartita(state.feed?.sezioni?.calcio_cartellini, d.p || ""));
  const img = $("arb-corpo").querySelector(".bio img");        // foto tolta da Commons o telefono senza rete: via il riquadro
  img?.addEventListener("error", () => { img.parentElement.classList.add("senza"); img.remove(); });
  $("dlg-arbitro").showModal();
  $("dlg-arbitro").scrollTop = 0;
};
$("dlg-arbitro").addEventListener("click", (e) => { if (e.target === $("dlg-arbitro")) $("dlg-arbitro").close(); });
