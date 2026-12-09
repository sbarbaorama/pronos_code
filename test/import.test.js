// Ogni funzione esportata da un modulo dell'app e usata in un altro file deve esservi importata o definita:
// un import dimenticato non e' un errore di sintassi e blocca la pagina solo quando il codice viene eseguito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const file = [...readdirSync("js").filter((f) => f.endsWith(".js")).map((f) => `js/${f}`), ...readdirSync("js/ui").filter((f) => f.endsWith(".js")).map((f) => `js/ui/${f}`)];
const esportati = new Map();
for (const f of file) for (const m of readFileSync(f, "utf8").matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/g)) esportati.set(m[1], [...(esportati.get(m[1]) || []), f]);

test("niente funzioni usate senza import", () => {
  const mancano = [];
  for (const f of file) {
    const src = readFileSync(f, "utf8"), senzaCommenti = src.replace(/\/\/.*$/gm, "").replace(/"[^"\n]*"/g, '""');
    const importati = new Set([...src.matchAll(/import\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)));
    const definiti = new Set([...src.matchAll(/(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]));
    for (const m of src.matchAll(/(?:,|(?:const|let|var))\s*([A-Za-z_$][\w$]*)\s*=/g)) definiti.add(m[1]);
    for (const m of src.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) for (const x of m[1].split(",")) definiti.add(x.split("=")[0].trim());
    for (const m of src.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) for (const x of m[1].split(",")) definiti.add(x.split(":").pop().split("=")[0].trim());
    for (const [nome, dove] of esportati) {
      if (dove.includes(f) || importati.has(nome) || definiti.has(nome)) continue;
      const esc = nome.replace(/\$/g, "\\$");
      if (new RegExp(String.raw`(?<![\w$.'"` + "`" + String.raw`-])` + esc + String.raw`\s*\(`).test(senzaCommenti)) mancano.push(`${f}: ${nome}`);
    }
  }
  assert.deepEqual(mancano, []);
});
