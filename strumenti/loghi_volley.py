#!/usr/bin/env python3
"""Completa loghi.json con le squadre di pallavolo che non hanno il logo.

  python3 strumenti/loghi_volley.py <cartella dei dati privati> <cartella di lavoro>

Si lancia dopo loghi.py. Prende le squadre senza logo dalle classifiche e dallo storico della cartella dei dati, e cerca:
1. lo stemma su TheSportsDB.com (chiave gratuita, 30 richieste al minuto: circa 25 minuti);
2. gli abbinamenti fatti a mano in loghi-volley.json: "calcio" = polisportive con lo stesso logo del calcio,
   "stemmi" = nome della squadra -> nome su TheSportsDB (stesso club con la sezione maschile e femminile, nomi abbreviati), "fondo_scuro" = stemmi chiari che sul rosa non si vedrebbero;
3. per le seconde squadre ("Fenerbahce 2") il logo della prima.
Gli altri abbinamenti a mano di loghi-volley.json: "footylogos" = squadra -> pagina del logo su FootyLogos.com (fuori dai campionati
letti da loghi.py, o la polisportiva), "uguali" = squadra -> altro nome della stessa squadra che il logo ce l'ha gia',
"bandiere" = nazionale -> sigla di flag-icons (licenza MIT, dal registro npm).
Le risposte restano nella cartella di lavoro: se si ferma, si rilancia. Scrive <lavoro>/loghi.json, da mettere nel repository PRIVATO:
gli stemmi sono dei club, non vanno messi qui. Serve Pillow.
"""
import base64, glob, io, json, os, re, sys, tarfile, time, urllib.parse, urllib.request
from datetime import date
from loghi import COLONNE, LATO, QUI, SITO, chiave, pezzo, punti, scarica

API, AGENTE = "https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=", {"User-Agent": "PronosLoghi/1.0"}
BANDIERE = "https://registry.npmjs.org/flag-icons/-/flag-icons-7.10.0.tgz"
GIRONE = re.compile(r" \((?:Pool|Group) \w\)$")  # "Mulhouse Women (Group A)", nella tabella tra i gironi
SESSO, SECONDA = re.compile(r" (women|w)$", re.I), re.compile(r" (2|ii|b)$", re.I)
# Paese delle classifiche -> paese di TheSportsDB, quando si chiamano in modo diverso.
PAESI = {"Czech Republic": "Czechia", "Netherlands": "The Netherlands"}
SIGLE = {"AT": "Austria", "BG": "Bulgaria", "CZ": "Czech Republic", "GR": "Greece", "HU": "Hungary", "IT": "Italy", "NO": "Norway", "PL": "Poland", "RO": "Romania", "SK": "Slovakia",
         "TR": "Turkey", "FR": "France", "ES": "Spain", "PT": "Portugal", "DE": "Germany", "BE": "Belgium", "NL": "Netherlands", "CH": "Switzerland", "SI": "Slovenia", "SE": "Sweden", "FI": "Finland", "BR": "Brazil"}


def base(t):
    return SESSO.sub("", t).strip()


def leggi(url, p):
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=30) as r:
            dati = r.read()
        with open(p, "wb") as f:
            f.write(dati)
        time.sleep(0.5)
    with open(p, "rb") as f:
        return f.read()


def squadre(dati):
    """{nome: (donne, paesi, leghe)} dalle classifiche e dai pronostici passati."""
    with open(os.path.join(dati, "sezioni.json"), encoding="utf-8") as f:
        s = json.load(f)["sezioni"]["classifiche_volley"]
    c, per, paese = s["colonne"], {}, {}
    for r in s["righe"]:
        p, lega, nome = (r[c.index(k)] for k in ("Paese", "Lega", "Squadra"))
        x = per.setdefault(nome, (set(), set()))
        x[1].add(lega)
        if p != "Europe":
            x[0].add(p)
            paese.setdefault(lega, set()).add(p)
    for f in glob.glob(os.path.join(dati, "storico", "2*.json")):
        with open(f, encoding="utf-8") as h:
            for r in json.load(h)["righe"]:
                if r[2] != "Pallavolo" or not r[6] or r[5].count(" - ") != 1:
                    continue
                m = re.search(r"\(([A-Z]{2})\)$", r[6])
                lega = re.sub(r" \([A-Z]{2}\)$", "", r[6])
                dove = {SIGLE[m[1]]} if m and m[1] in SIGLE else paese.get(lega, set()) if len(paese.get(lega, ())) == 1 else set()
                for t in r[5].split(" - "):
                    x = per.setdefault(t.strip(), (set(), set()))
                    x[0].update(dove)
                    x[1].add(lega)
    return {n: (bool(SESSO.search(n)) or all("Women" in x or "Femenina" in x for x in leghe), paesi, leghe) for n, (paesi, leghe) in per.items()}


def cerca(nomi, lavoro):
    """Le risposte di TheSportsDB per nome, salvate man mano."""
    p = os.path.join(lavoro, "tsdb.json")
    d = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    for n in nomi:
        if n not in d:
            with urllib.request.urlopen(urllib.request.Request(API + urllib.parse.quote(n), headers=AGENTE), timeout=20) as r:
                d[n] = json.load(r).get("teams") or []
            with open(p, "w", encoding="utf-8") as f:
                json.dump(d, f, ensure_ascii=False)
            time.sleep(2.05)
    return d


def scegli(nome, donne, paesi, trovate):
    """La squadra giusta: pallavolo, stesso sesso, stesso paese, nome compatibile; None se non e' una sola."""
    buone = {}
    for x in trovate:
        if x["strSport"] != "Volleyball" or not x["strBadge"]:
            continue
        if (x["strGender"] == "Female") != donne or not paesi or x["strCountry"] not in {q for p in paesi for q in (p, PAESI.get(p, p))}:
            continue
        nomi = [x["strTeam"], *re.split(r",\s*", x["strTeamAlternate"] or "")]
        v = max(punti(base(nome), base(n)) for n in nomi if n)
        if v >= 1:
            buone[x["idTeam"]] = (v, x)
    l = sorted(buone.values(), key=lambda z: -z[0])
    return l[0][1] if l and (len(l) == 1 or l[0][0] - l[1][0] >= .15) else None


def da_footylogos(pagina, lavoro):
    """Il logo dalla sua pagina: gli altri sport stanno in sports-assets, le squadre di calcio in dls/logo."""
    t = scarica(f"{SITO}/logos/{pagina}", os.path.join(lavoro, f"fl-{pagina}.html")).decode()
    for u in (f"/sports-assets/logos/{pagina}/{pagina}-logo-footylogos-320.webp", f"/dls/logo/rgba-v1/{pagina}.png"):
        if u in t:
            return pezzo(scarica(SITO + u, os.path.join(lavoro, f"fl-{pagina}")))
    raise SystemExit(f"{pagina}: logo non trovato nella pagina")


def scuro(im):
    from PIL import Image
    return Image.alpha_composite(Image.new("RGBA", im.size, (42, 32, 29, 255)), im)


def bandiera(sigla, lavoro):
    """La bandiera, con un filo intorno: quelle con il bianco sul bordo altrimenti si confondono con il fondo."""
    from PIL import Image, ImageDraw
    p = os.path.join(lavoro, "bandiere.tgz")
    leggi(BANDIERE, p)
    with tarfile.open(p) as t:
        im = pezzo(t.extractfile(f"package/flags/4x3/{sigla}.svg").read())
    x0, y0, x1, y1 = im.getbbox()
    filo = im.copy()
    ImageDraw.Draw(filo).rectangle((x0, y0, x1 - 1, y1 - 1), outline=(42, 32, 29, 255))
    return Image.blend(im, filo, .45)


def main(dati, lavoro):
    from PIL import Image
    os.makedirs(lavoro, exist_ok=True)
    with open(os.path.join(dati, "loghi.json"), encoding="utf-8") as f:
        doc = json.load(f)
    with open(os.path.join(QUI, "loghi-volley.json"), encoding="utf-8") as f:
        mano = json.load(f)
    poli, stemmi = mano["calcio"], mano["stemmi"]
    v, tutte = doc["volley"], squadre(dati)
    senza = {n: x for n, x in tutte.items() if chiave(n) not in v and chiave(base(n)) not in v and not any(f"{chiave(n)}|{chiave(g)}" in v for g in x[2])}
    trovate, nuovi, conta = cerca(list(dict.fromkeys(base(n) for n in senza)), lavoro), [], {"stemma": [], "calcio": [], "seconda": [], "footylogos": [], "uguale": [], "bandiera": []}
    vecchio = Image.open(io.BytesIO(base64.b64decode(doc["foglio"]))).convert("RGBA")
    posti, n0 = {}, 1 + max(n for s in ("calcio", "basket", "volley") for n in doc[s].values())

    def segna(nome, donne, leghe, n):
        # il nome senza «Women» vale anche per la squadra femminile: se quella e' di un altro club, si lega al campionato
        altra = not donne and any(chiave(base(m)) == chiave(nome) and y[0] for m, y in senza.items())
        for k in ([f"{chiave(nome)}|{chiave(g)}" for g in leghe] if altra else [chiave(nome)]):
            v[k] = n

    def posto(k, disegna):
        if k not in posti:
            posti[k] = n0 + len(nuovi)
            nuovi.append(disegna())
        return posti[k]

    for nome, (donne, paesi, leghe) in senza.items():
        if nome in mano["footylogos"]:
            i = mano["footylogos"][nome]
            v[chiave(nome)] = posto(f"fl {i}", lambda: (scuro if i in mano["fondo_scuro"] else lambda im: im)(da_footylogos(i, lavoro)))
            conta["footylogos"].append((nome, i))
            continue
        if base(nome) in mano["bandiere"]:
            i = mano["bandiere"][base(nome)]
            v[chiave(nome)] = posto(f"bandiera {i}", lambda: bandiera(i, lavoro))
            conta["bandiera"].append(nome)
            continue
        if nome in mano["uguali"]:
            continue
        if chiave(base(nome)) in poli:
            v[chiave(nome)] = doc["calcio"][poli[chiave(base(nome))]]
            conta["calcio"].append(nome)
            continue
        lista = trovate.get(base(nome), [])
        x = next((y for y in lista if y["strTeam"] == stemmi[nome] and y["strBadge"]), None) if nome in stemmi else scegli(nome, donne, paesi, lista)
        if not x:
            continue
        if x["idTeam"] not in posti:
            posti[x["idTeam"]] = n0 + len(nuovi)
            im = pezzo(leggi(x["strBadge"] + "/small", os.path.join(lavoro, f"{x['idTeam']}.png")))
            nuovi.append(scuro(im) if x["strTeam"] in mano["fondo_scuro"] else im)
        segna(nome, donne, leghe, posti[x["idTeam"]])
        conta["stemma"].append((nome, x["strTeam"], x["strLeague"]))
    for nome, (_, _, leghe) in senza.items():
        m = SECONDA.search(base(nome))
        if m and chiave(nome) not in v:
            prima = chiave(base(nome)[:m.start()])
            n = v.get(f"{prima} women") if SESSO.search(nome) else None
            n = v.get(prima) if n is None else n
            if n is not None:
                v[chiave(nome)] = n
                conta["seconda"].append(nome)
    for nome in senza:  # per ultimi: il logo dell'altro nome puo' essere arrivato adesso
        altro = mano["uguali"].get(nome) or (GIRONE.sub("", nome) if GIRONE.search(nome) else None)
        n = altro and next((v[k] for k in (chiave(altro), chiave(base(altro))) if k in v), None)
        if n is not None and chiave(nome) not in v:
            v[chiave(nome)] = n
            conta["uguale"].append(nome)
    righe = -(-(n0 + len(nuovi)) // COLONNE)
    foglio = Image.new("RGBA", (COLONNE * LATO, righe * LATO))
    foglio.paste(vecchio, (0, 0))
    for i, im in enumerate(nuovi, n0):
        foglio.paste(im, (i % COLONNE * LATO, i // COLONNE * LATO))
    b = io.BytesIO()
    foglio.save(b, "WEBP", quality=88, method=6)
    foglio.crop((0, n0 // COLONNE * LATO, COLONNE * LATO, righe * LATO)).save(os.path.join(lavoro, "nuovi.png"))
    doc["foglio"] = base64.b64encode(b.getvalue()).decode()
    doc["aggiornate"] = date.today().isoformat()  # l'app rilegge il file solo se la data cambia
    doc["fonte"] = "FootyLogos.com e TheSportsDB.com, uso personale"
    with open(os.path.join(lavoro, "loghi.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(lavoro, "trovate.json"), "w", encoding="utf-8") as f:
        json.dump(conta, f, ensure_ascii=False, indent=1)
    print(f"{len(tutte)} squadre, {len(senza)} senza logo:", {k: len(x) for k, x in conta.items()}, f"foglio {len(b.getvalue()) // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
