// Tema scelto, applicato prima di disegnare la pagina.
try {
  const t = JSON.parse(localStorage.getItem("pronos.tema"));
  if (t === "chiaro" || t === "scuro") document.documentElement.dataset.tema = t;
} catch { /* tema del sistema */ }
