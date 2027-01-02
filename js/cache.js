// Ultimo feed letto, per aprire l'app anche senza rete. Sta nella Cache API del browser (il feed puo' superare 1 MB).
const NOME = "pronos-code-dati";
const url = (k) => new URL(`dati-locali/${k}.json`, globalThis.location?.href ?? "http://localhost/").href;
const apri = () => (globalThis.caches ? caches.open(NOME) : null);

export async function scriviCache(chiave, dati) {
  try {
    const c = await apri();
    await c?.put(url(chiave), new Response(JSON.stringify(dati), { headers: { "Content-Type": "application/json" } }));
  } catch { /* spazio finito o cache non disponibile */ }
}

export async function leggiCache(chiave) {
  try {
    const c = await apri(), r = await c?.match(url(chiave));
    return r ? await r.json() : null;
  } catch { return null; }
}

// Le foto del tennis: dopo 30 giorni si riscaricano.
const urlFoto = (f) => new URL(`dati-locali/${f}`, globalThis.location?.href ?? "http://localhost/").href;
export async function scriviImmagine(file, blob) {
  try { await (await apri())?.put(urlFoto(file), new Response(blob, { headers: { "Content-Type": blob.type, "X-Preso": String(Date.now()) } })); } catch { /* spazio finito */ }
}
export async function leggiImmagine(file) {
  try { const r = await (await apri())?.match(urlFoto(file)); return r && Date.now() - Number(r.headers.get("X-Preso")) < 30 * 864e5 ? await r.blob() : null; } catch { return null; }
}

export async function svuotaCache() {
  try { await globalThis.caches?.delete(NOME); } catch { /* niente da togliere */ }
}
