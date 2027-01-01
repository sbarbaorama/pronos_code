// La finestra del logo di una squadra, dalla pagina Classifiche: un'immagine caricata da chi usa l'app o una maglia disegnata qui.
import { $, esc, repo, azioni, disegna, toast } from "./base.js";
import { messaggioErrore } from "../repo.js";
import { logoDi, scegliLogo, mioEsatto, chiaveMio, salvaMio } from "../loghi.js";
import { scriviCache } from "../cache.js";
import { MODELLI, COLLI, DISEGNI, DOVE, TINTE, MAX_SIGLA, MAX_SPONSOR, magliaVuota, magliaValida, magliaSvg, nomeTinta } from "../maglia.js";
import { disegnoLogo } from "./squadre.js";

const LATO = 144, NOMI = { calcio: "calcio", basket: "NBA", volley: "pallavolo" };
const PARTI = { c1: "Maglia", c2: "Disegno", c3: "Maniche", c4: "Bordi e numero", c5: "Sponsor" };
const dl = $("dlg-logo");
// squadra aperta, modo (img o maglia), ricetta della maglia, immagine, parte da colorare, e se c'e' qualcosa da salvare
let sq = null, modo = "img", maglia = null, foto = null, parte = "c1", toccato = false, salvo = false;

const attuale = () => (modo === "maglia" ? { maglia: magliaValida(maglia, sq.sport) } : foto ? { img: foto.pronta } : null);
const errore = (t) => { $("lm-errore").textContent = t; $("lm-errore").hidden = !t; };

function anteprima() {
  const a = attuale(), x = a ? { mio: a } : scegliLogo(sq.sport, sq.squadra, sq.lega), riga = (c) => `<div class="${c}">${disegnoLogo(x, sq.sport)}<span>${esc(sq.squadra)}</span></div>`;
  $("lm-prova").innerHTML = `<div class="lm-grande">${disegnoLogo(x, sq.sport)}</div><div class="lm-righe"><p>Nelle tabelle, chiaro e scuro</p>${riga("giorno")}${riga("notte")}</div>`;
  $("lm-salva").disabled = salvo || !a || !toccato;
}

const scelte = (titolo, campo, voci, mini) => `<fieldset><legend>${titolo}</legend><div class="lm-scelte">${Object.entries(voci).map(([v, n]) => `<button type="button" data-lm="${campo}" data-v="${v}" aria-pressed="${maglia[campo] === v}">${mini(v)}${n}</button>`).join("")}</div></fieldset>`;
function editor() {
  const can = maglia.modello === "canotta", mini = (x) => magliaSvg({ ...maglia, sigla: "", sponsor: "", ...x }, "");
  const colli = can ? { tondo: COLLI.tondo, v: COLLI.v } : COLLI;
  const parti = Object.entries(PARTI).filter(([c]) => !(can && c === "c3") && !(maglia.disegno === "unita" && c === "c2"));
  if (!parti.some(([c]) => c === parte)) parte = "c1";
  return scelte("Modello", "modello", MODELLI, (v) => mini({ modello: v })) + scelte("Collo", "collo", colli, (v) => mini({ collo: v })) + scelte("Disegno", "disegno", DISEGNI, (v) => mini({ disegno: v }))
    + `<fieldset><legend>Scritte</legend><div class="lm-scritte"><label>Numero o sigla <input id="lm-sigla" maxlength="${MAX_SIGLA}" value="${esc(maglia.sigla)}" autocomplete="off"></label>
      <label class="lm-sp">Sponsor <input id="lm-sponsor" maxlength="${MAX_SPONSOR}" value="${esc(maglia.sponsor)}" placeholder="Scritta piccola sulla maglia" autocomplete="off"></label></div>
      <div class="chips" id="lm-dove"${maglia.sponsor.trim() ? "" : " hidden"}>${Object.entries(DOVE).map(([v, n]) => `<button type="button" class="chip ${maglia.dove === v ? "on" : ""}" data-lm="dove" data-v="${v}" aria-pressed="${maglia.dove === v}">${n}</button>`).join("")}</div></fieldset>
    <fieldset><legend>Colori</legend><div class="lm-parti">${parti.map(([c, n]) => `<button type="button" data-lm="parte" data-v="${c}"${c === "c5" && !maglia.sponsor.trim() ? " hidden" : ""} aria-pressed="${parte === c}"><i style="background:${maglia[c]}"></i>${n}</button>`).join("")}</div>
      <div class="lm-tinte">${TINTE.map(([c]) => `<button type="button" data-lm="tinta" data-v="${c}" style="background:${c}" aria-label="${nomeTinta(c)}" title="${nomeTinta(c)}" aria-pressed="${maglia[parte] === c}"></button>`).join("")}</div>
      <div class="lm-altro"><label>Altro colore <input type="color" id="lm-libero" value="${maglia[parte]}"></label>${maglia.disegno === "unita" ? "" : '<button type="button" data-lm="scambia">Scambia maglia e disegno</button>'}</div></fieldset>`;
}
const cursore = (id, t, min, max, v) => `<label>${t} <input type="range" id="${id}" min="${min}" max="${max}" value="${v}"></label>`;
function carica() {
  if (foto?.src) return `<fieldset class="lm-regola"><legend>Sistema l'immagine</legend>${cursore("lm-z", "Grandezza", 50, 300, foto.z)}${cursore("lm-x", "Orizzontale", -100, 100, foto.x)}${cursore("lm-y", "Verticale", -100, 100, foto.y)}
    <label class="spunta"><input type="checkbox" id="lm-fondo" ${foto.fondo ? "checked" : ""}> Togli lo sfondo bianco</label></fieldset><button type="button" data-lm="scegli">Scegli un'altra immagine</button>`;
  return `<div class="lm-zona"><b>${foto ? "Immagine già caricata" : "Trascina qui il logo"}</b><p>Oppure sceglilo dal dispositivo, o copialo da una pagina web e incollalo qui con Ctrl+V.</p>
    <button type="button" class="primario" data-lm="scegli">${foto ? "Cambia immagine" : "Scegli un'immagine"}</button><small>PNG, JPG, WebP o SVG: la rimpicciolisce l'app.</small></div>`;
}
function comandi() {
  const f = document.activeElement, tieni = dl.contains(f) && f.dataset.lm ? `[data-lm="${f.dataset.lm}"]${f.dataset.v ? `[data-v="${f.dataset.v}"]` : ""}` : "";
  for (const b of dl.querySelectorAll('[data-lm="modo"]')) b.setAttribute("aria-selected", String(b.dataset.v === modo));
  $("lm-ctrl").innerHTML = modo === "maglia" ? editor() : carica();
  if (tieni) dl.querySelector(tieni)?.focus({ preventScroll: true });
  anteprima();
}

azioni.logo = (d) => {
  sq = { sport: d.s, squadra: d.n, lega: d.l, chiave: chiaveMio(d.s, d.n, d.l) };
  const mio = mioEsatto(d.s, d.n, d.l);
  sq.prima = mio ?? undefined;
  maglia = mio?.maglia ? magliaValida(mio.maglia, d.s) : magliaVuota(d.s);
  foto = mio?.img ? { pronta: mio.img } : null;
  modo = mio?.maglia ? "maglia" : "img"; parte = "c1"; toccato = false;
  $("lm-titolo").textContent = d.n;
  $("lm-sotto").textContent = `${d.l}, ${NOMI[d.s]}`;
  $("lm-togli").hidden = !mio;
  $("lm-togli").textContent = logoDi(d.s, d.n, d.l) === null ? "Togli" : "Rimetti il logo originale";
  errore("");
  comandi();
  dl.showModal();
  dl.querySelector(".lm-corpo").scrollTop = 0;
};

// --- immagine ----------------------------------------------------------------------------------
// Toglie il bianco partendo dai bordi: quello dentro il logo resta.
function senzaFondo(g, w, h) {
  const d = g.getImageData(0, 0, w, h), p = d.data, visti = new Uint8Array(w * h), coda = [];
  for (let x = 0; x < w; x++) coda.push(x, x + (h - 1) * w);
  for (let y = 0; y < h; y++) coda.push(y * w, y * w + w - 1);
  while (coda.length) {
    const o = coda.pop(), j = o * 4;
    if (visti[o]) continue;
    visti[o] = 1;
    if (p[j + 3] > 20 && Math.min(p[j], p[j + 1], p[j + 2]) < 232) continue;
    p[j + 3] = 0;
    const x = o % w;
    if (x) coda.push(o - 1);
    if (x < w - 1) coda.push(o + 1);
    if (o >= w) coda.push(o - w);
    if (o < w * (h - 1)) coda.push(o + w);
  }
  g.putImageData(d, 0, 0);
}
const tela = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; return [c, g]; };
// Il logo in un quadrato piccolo, con grandezza e posizione scelte.
function prepara() {
  const { src, w, h, z, x, y } = foto, m = Math.min(1, 600 / Math.max(w, h)), a = Math.max(1, Math.round(w * m)), b = Math.max(1, Math.round(h * m));
  const [t, gt] = tela(a, b), [c, g] = tela(LATO, LATO), s = LATO / Math.max(w, h) * z / 100;
  gt.drawImage(src, 0, 0, a, b);
  if (foto.fondo) senzaFondo(gt, a, b);
  g.drawImage(t, (LATO - w * s) / 2 + x / 200 * LATO, (LATO - h * s) / 2 + y / 200 * LATO, w * s, h * s);
  foto.pronta = c.toDataURL("image/webp", 0.9);
}
function prendi(file) {
  if (!file || !sq) return;
  errore("");
  if (!file.type.startsWith("image/")) return errore("Questo file non è un'immagine.");
  const per = sq, url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    if (per === sq && dl.open) {
      foto = { src: img, w: img.naturalWidth || 400, h: img.naturalHeight || 400, z: 100, x: 0, y: 0, fondo: false }; // un SVG puo' non avere misure
      modo = "img"; toccato = true;
      prepara();
      comandi();
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => { URL.revokeObjectURL(url); errore("Non riesco ad aprire questa immagine: prova con un PNG o un JPG."); };
  img.src = url;
}

// --- salvataggio -------------------------------------------------------------------------------
async function scrivi(per, valore) {
  const doc = await salvaMio(repo(), per.chiave, valore);
  scriviCache("loghi-miei", doc);
  disegna.vista();
}
async function metti(valore) {
  const per = sq;
  salvo = true; errore("");
  $("lm-salva").textContent = "Salvo…"; $("lm-salva").disabled = $("lm-togli").disabled = true;
  try {
    await scrivi(per, valore);
    if (sq === per) { toccato = false; dl.close(); }
    toast(valore ? `${per.squadra}: salvato` : `${per.squadra}: tolto`, "Annulla", () => scrivi(per, per.prima).then(() => toast("Annullato")).catch((e) => toast(`Non annullato: ${messaggioErrore(e)}`)));
  } catch (e) { errore(`Non salvato: ${messaggioErrore(e)}`); }
  salvo = false;
  $("lm-salva").textContent = "Salva"; $("lm-togli").disabled = false;
  if (dl.open) anteprima();
}

const AZ = {
  modo: (v) => { modo = v; if (v === "maglia" && !sq.prima?.maglia) toccato = true; },
  scegli: () => { $("lm-file").click(); return false; },
  parte: (v) => { parte = v; },
  tinta: (v) => { maglia[parte] = v; toccato = true; },
  scambia: () => { [maglia.c1, maglia.c2] = [maglia.c2, maglia.c1]; toccato = true; },
  salva: () => { const a = attuale(); if (a) metti({ squadra: sq.squadra, lega: sq.lega, ...a }); return false; },
  togli: () => { metti(undefined); return false; },
};
for (const k of ["modello", "collo", "disegno", "dove"]) AZ[k] = (v) => { maglia[k] = v; maglia = { ...magliaValida(maglia, sq.sport) }; toccato = true; };

dl.addEventListener("click", (e) => {
  if (e.target === dl) { if (!toccato && !salvo) dl.close(); return; } // un clic fuori non butta via un lavoro a meta'
  const b = e.target.closest("[data-lm]");
  if (b && !b.disabled && !salvo && AZ[b.dataset.lm](b.dataset.v) !== false) comandi();
});
dl.addEventListener("input", (e) => {
  const t = e.target, id = t.id;
  if (id === "lm-libero") { maglia[parte] = t.value; dl.querySelector(`[data-lm="parte"][data-v="${parte}"] i`).style.background = t.value; }
  else if (id === "lm-sigla") maglia.sigla = t.value;
  else if (id === "lm-sponsor") { maglia.sponsor = t.value; for (const x of [$("lm-dove"), dl.querySelector('[data-lm="parte"][data-v="c5"]')]) x.hidden = !t.value.trim(); }
  else if (foto?.src && ["lm-z", "lm-x", "lm-y", "lm-fondo"].includes(id)) {
    Object.assign(foto, { z: Number($("lm-z").value), x: Number($("lm-x").value), y: Number($("lm-y").value), fondo: $("lm-fondo").checked });
    prepara();
  } else return;
  toccato = true;
  anteprima();
});
// scelto il colore si ridisegnano i comandi: cambiano le miniature
dl.addEventListener("change", (e) => {
  if (e.target.id === "lm-file") { prendi(e.target.files[0]); e.target.value = ""; }
  if (e.target.id === "lm-libero") comandi();
});
dl.addEventListener("dragover", (e) => { e.preventDefault(); dl.querySelector(".lm-zona")?.classList.add("sopra"); });
dl.addEventListener("dragleave", () => dl.querySelector(".lm-zona")?.classList.remove("sopra"));
dl.addEventListener("drop", (e) => { e.preventDefault(); dl.querySelector(".lm-zona")?.classList.remove("sopra"); prendi(e.dataTransfer.files[0]); });
document.addEventListener("paste", (e) => { const f = e.clipboardData?.files?.[0]; if (dl.open && f) { e.preventDefault(); prendi(f); } });
