// Apre un link di BankBet nella finestra di BankBet gia' aperta, se c'e' (bankbet/js/arrivi.js). Le due app stanno sullo stesso dominio.
const CANALE = "bankbet", NOME = "bankbet", ATTESA = 250;

// Le finestre di BankBet aperte: [{id, davanti}]. Rispondono in pochi millisecondi; una scheda sospesa dal browser non risponde.
export function aperte(canale, attesa = ATTESA) {
  const da = Math.random().toString(36).slice(2), trovate = [];
  return new Promise((ok) => {
    const fine = () => { clearTimeout(t); ok(trovate); }, t = setTimeout(fine, attesa);
    canale.onmessage = ({ data: d }) => { if (d?.tipo === "io" && d.a === da) { trovate.push(d); setTimeout(fine, 20); } };
    canale.postMessage({ tipo: "chi", da });
  });
}

// Che cosa fare: "app" = link normale, lo prende l'app installata e usa la sua finestra; "nome" = la scheda aperta da qui, che torna davanti;
// "consegna" = finestra aperta a mano: riceve la scommessa, ma il browser non lascia portarla davanti.
// dove = dove si e' aperto l'ultimo link ("app", "scheda" o null se non si sa ancora).
export function modo(dove, finestre) {
  if (dove === "app") return { come: "app" };
  if (finestre.some((f) => f.davanti)) return { come: "nome" };
  if (finestre.length) return { come: "consegna", id: finestre[0].id };
  return { come: dove === "scheda" ? "nome" : "app" };
}

export async function apriBankbet(url, avvisa = () => {}) {
  let dove = null, canale = null, m;
  try { dove = localStorage.getItem("bankbet.apertura"); } catch { /* memoria non disponibile */ }
  if (dove !== "app" && window.BroadcastChannel) canale = new BroadcastChannel(CANALE);
  m = modo(dove, canale ? await aperte(canale) : []);
  if (m.come === "consegna") { canale.postMessage({ tipo: "apri", a: m.id, url }); avvisa("Scommessa pronta nella finestra di BankBet già aperta"); }
  else if (m.come === "nome") window.open(url, NOME); // senza "noopener", altrimenti il browser non ritrova la scheda
  else window.open(url, "_blank", "noopener");
  canale?.close();
}
