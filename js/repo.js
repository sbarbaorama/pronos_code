// Accesso al repository privato via API GitHub. Il token sta solo nel browser (localStorage).

const API = "https://api.github.com";
const TEMPO_MAX = 30000;

export function b64decode(b64) {
  const bin = atob(String(b64).replace(/\s/g, ""));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

const errore = (status, testo) => Object.assign(new Error(`GitHub ${status} ${testo}`), { status });

// Errore in parole, per l'utente.
export function messaggioErrore(e) {
  switch (e?.status) {
    case 401: return "Token non valido o scaduto: creane uno nuovo su GitHub e inseriscilo in Impostazioni.";
    case 403: return "GitHub ha rifiutato la richiesta: il token non ha i permessi sul repository oppure hai superato il limite di chiamate (riprova tra qualche minuto).";
    case 404: return "Repository o ramo non trovato: controlla utente, repository e ramo in Impostazioni.";
    case 409: case 422: return "Il file è stato cambiato da un altro dispositivo: riprova.";
    case 429: return "Troppe chiamate a GitHub: riprova tra qualche minuto.";
    default:
  }
  if (e?.status >= 500) return "GitHub non risponde in questo momento: l'app riprova da sola.";
  if (e instanceof TypeError || e?.name === "TimeoutError" || e?.name === "AbortError") return "Nessuna connessione a GitHub: controlla la rete.";
  if (e instanceof SyntaxError) return "Il file ricevuto dalla VM non è leggibile: l'app riprova da sola.";
  return e?.message || "Errore sconosciuto.";
}

// Quanto tempo fa e' stata creata una richiesta (l'id inizia con l'ora in base 36), in millisecondi.
export const etaRichiesta = (id, now = Date.now()) => now - parseInt(String(id).slice(0, 8), 36);

export class Repo {
  constructor({ owner, repo, token, branch = "main" }, fetchImpl = (...a) => fetch(...a)) {
    this.cfg = { owner, repo, token, branch };
    this.fetch = fetchImpl;
    this.cache = new Map(); // percorso -> {etag, testo: {text, sha}, json: {data, sha}}
  }

  get ready() {
    return Boolean(this.cfg.owner && this.cfg.repo && this.cfg.token);
  }

  _url(path) {
    return `${API}/repos/${this.cfg.owner}/${this.cfg.repo}/contents/${path}`;
  }

  _headers() {
    return { Authorization: `Bearer ${this.cfg.token}`, Accept: "application/vnd.github+json" };
  }

  _fetch(url, opt) {
    const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(TEMPO_MAX) : undefined;
    return this.fetch(url, { ...opt, signal });
  }

  // Contenuto di un file (testo) e sha; null se il file non esiste. Se non e' cambiato dall'ultima lettura (ETag, risposta
  // 304) torna lo stesso oggetto: non si riscarica niente e la chiamata non conta nel limite di GitHub.
  async getText(path) {
    const url = `${this._url(path)}?ref=${encodeURIComponent(this.cfg.branch)}`, nota = this.cache.get(path);
    const headers = this._headers();
    if (nota?.etag) headers["If-None-Match"] = nota.etag;
    const r = await this._fetch(url, { headers, cache: "no-store" });
    if (r.status === 304 && nota) return nota.testo;
    if (r.status === 404) { this.cache.delete(path); return null; }
    if (!r.ok) throw errore(r.status, `su ${path}`);
    const j = await r.json();
    let testo;
    if (j.content) testo = { text: b64decode(j.content), sha: j.sha };
    else {
      // File oltre 1 MB: l'API non include il contenuto, si rilegge il testo grezzo.
      const raw = await this._fetch(url, { headers: { ...this._headers(), Accept: "application/vnd.github.raw+json" }, cache: "no-store" });
      if (!raw.ok) throw errore(raw.status, `su ${path}`);
      testo = { text: await raw.text(), sha: j.sha };
    }
    this.cache.set(path, { etag: r.headers?.get?.("ETag") || null, testo });
    return testo;
  }

  async getJson(path) {
    const f = await this.getText(path);
    if (!f) return null;
    const nota = this.cache.get(path);
    if (nota?.json) return nota.json;
    const json = { data: JSON.parse(f.text), sha: f.sha };
    if (nota) nota.json = json;
    return json;
  }

  // Un'immagine del repository; null se non esiste.
  async getBlob(path) {
    const r = await this._fetch(`${this._url(path)}?ref=${encodeURIComponent(this.cfg.branch)}`, { headers: { ...this._headers(), Accept: "application/vnd.github.raw+json" } });
    if (r.status === 404) return null;
    if (!r.ok) throw errore(r.status, `su ${path}`);
    return new Blob([await r.arrayBuffer()], { type: { svg: "image/svg+xml", png: "image/png" }[path.split(".").pop()] || "image/webp" });
  }

  // I pronostici senza le migliaia di scelte dei mercati calcolati; se la VM non pubblica ancora il file leggero, quello intero.
  async getPronostici() {
    return await this.getJson("pronostici_leggero.json") ?? await this.getJson("pronostici.json");
  }

  async putText(path, text, message, sha) {
    const body = { message, branch: this.cfg.branch, content: b64encode(text) };
    if (sha) body.sha = sha;
    const r = await this._fetch(this._url(path), { method: "PUT", headers: this._headers(), body: JSON.stringify(body) });
    this.cache.delete(path);
    if (!r.ok) throw errore(r.status, `scrivendo ${path}`);
    return (await r.json()).content.sha;
  }

  putJson(path, data, message, sha) {
    return this.putText(path, JSON.stringify(data, null, 1), message, sha);
  }

  // Rilegge il file, applica fn e riscrive. Se nel frattempo un altro dispositivo ha scritto, rilegge e riprova.
  async modificaJson(path, fn, message, tentativi = 4) {
    for (let t = 1; ; t++) {
      const cur = await this.getJson(path), nuovo = fn(cur?.data);
      try {
        await this.putJson(path, nuovo, message, cur?.sha);
        return nuovo;
      } catch (e) {
        if ((e.status !== 409 && e.status !== 422) || t >= tentativi) throw e;
      }
    }
  }

  // Nuova richiesta di analisi: richieste/<id>.json, in attesa del cron della VM.
  async newRequest(sport, testo, now = new Date()) {
    const id = `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const req = { id, sport, testo: String(testo).trim(), creata: now.toISOString().slice(0, 16), stato: "in_attesa" };
    await this.putJson(`richieste/${id}.json`, req, `richiesta ${sport}: ${req.testo}`);
    return req;
  }

  async getRequest(id) {
    const f = await this.getJson(`richieste/${id}.json`);
    return f ? f.data : null;
  }
}
