#!/usr/bin/env python3
"""Crea maglie_nba.json, le divise delle squadre NBA che Pronos legge dal repository PRIVATO.

  python3 strumenti/maglie_nba.py <loghi.json> <cartella>

Prende i nomi da loghi.json e le immagini da TheSportsDB (chiave gratuita, 30 richieste al minuto: circa due minuti), le tiene nella
cartella e scrive <cartella>/maglie_nba.json, da mettere nel repository dei dati. Da rifare a inizio stagione con una cartella nuova.
Le divise sono dei club: uso personale, NON vanno messe in questo repository, che e' pubblico. Serve Pillow.
"""
import base64, io, json, os, sys, time, urllib.parse, urllib.request
from datetime import date

from PIL import Image

API, AGENTE, LATO = "https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=", {"User-Agent": "KitFetcher/1.0 (generic script)"}, 144
ALTRI = {"la clippers": "los angeles clippers"}


def leggi(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=40) as r:
        return r.read()


def originale(nome, cartella):
    p = os.path.join(cartella, nome.replace(" ", "_") + ".png")
    if not os.path.exists(p):
        squadre = json.loads(leggi(API + urllib.parse.quote(ALTRI.get(nome, nome))))["teams"] or []
        time.sleep(2.5)
        url = next((t.get("strEquipment") for t in squadre if t.get("strLeague") == "NBA"), None)
        if not url:
            return None
        with open(p, "wb") as f:
            f.write(leggi(url))
    return p


def main(loghi, cartella):
    os.makedirs(cartella, exist_ok=True)
    with open(loghi, encoding="utf-8") as f:
        nomi = list(json.load(f)["basket"])
    out = {}
    for nome in nomi:
        p = originale(nome, cartella)
        if not p:
            print("Senza divisa:", nome)
            continue
        im = Image.open(p).convert("RGBA")
        im = im.crop(im.getbbox())
        im.thumbnail((LATO, LATO), Image.LANCZOS)
        b = io.BytesIO()
        im.save(b, "WEBP", quality=85)
        for k in {nome, ALTRI.get(nome, nome)}:
            out[k] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    dove = os.path.join(cartella, "maglie_nba.json")
    with open(dove, "w", encoding="utf-8") as f:
        json.dump({"aggiornate": date.today().isoformat(), "fonte": "TheSportsDB", "basket": out}, f, separators=(",", ":"))
    print(f"{len(out)} nomi, {os.path.getsize(dove) // 1024} KB: {dove}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
