// Ritratti e loghi del tennis stanno nel repository privato dei dati. Si scaricano una volta, restano nella memoria del browser
// e si mettono nella pagina appena arrivano: fino ad allora si vedono le iniziali, o il nome.
import { leggiImmagine, scriviImmagine } from "../cache.js";

const note = new Map();       // percorso -> indirizzo blob, null se non c'e'
const incorso = new Map();
// foto/indice.json dice chi ha un ritratto: {«ATP-S0AG»: file di Wikimedia Commons da citare, o "" se la foto viene da altre fonti}
let indice = {};
export const usaIndice = (x) => { indice = x?.foto ?? {}; };
export const credito = (tour, id) => indice[`${tour}-${id}`];
export const pronta = (f) => note.get(f);

async function prendi(file, repo) {
  const nota = await leggiImmagine(file);
  if (nota) return nota;
  const b = await repo.getBlob(`tennis/${file}`);
  if (b) scriviImmagine(file, b);
  return b;
}
export function riempi(radice, repo) {
  for (const i of radice.querySelectorAll("img[data-file]")) {
    const f = i.dataset.file, metti = () => { const u = note.get(f); if (u) { i.src = u; i.hidden = false; } };
    i.removeAttribute("data-file");
    if (note.has(f)) { metti(); continue; }
    if (!incorso.has(f)) incorso.set(f, prendi(f, repo).then((b) => note.set(f, b && URL.createObjectURL(b)), () => { /* senza rete: si riprova al prossimo disegno */ }).finally(() => incorso.delete(f)));
    incorso.get(f).then(metti);
  }
}
