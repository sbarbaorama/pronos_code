#!/usr/bin/env python3
"""Crea loghi.json, il file con i loghi delle squadre che Pronos legge dal repository PRIVATO.

  python3 strumenti/loghi.py <sezioni.json> <cartella>

Legge le squadre dalle classifiche di sezioni.json, le cerca nei campionati di FootyLogos.com, scarica i loghi nella cartella e
scrive <cartella>/loghi.json, da mettere nel repository dei dati. Da rifare a inizio stagione con una cartella nuova.
I loghi sono dei club: servono a riconoscere le squadre, per uso personale, e NON vanno messi in questo repository, che e' pubblico.
In loghi-nomi.json ci sono gli abbinamenti fatti a mano: "sport|Squadra": "nome nella pagina del logo".
Servono Pillow e, per i pochi loghi solo in SVG, cairosvg.
"""
import base64, difflib, hashlib, html, io, json, os, re, sys, time, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

SITO, AGENTE = "https://www.footylogos.com", {"User-Agent": "KitFetcher/1.0 (generic script)"}
LATO, COLONNE = 72, 28
QUI = os.path.dirname(os.path.abspath(__file__))
# "Paese|Lega" delle classifiche -> campionati del sito (alcune arrivano senza paese).
CALCIO = {
    "England|Premier League": "premier-league", "England|Championship": "efl-championship", "England|League One": "efl-league-one", "England|League Two": "efl-league-two",
    "England|National League": "national-league", "|Ligue 1": "ligue-1", "France|Ligue 2": "ligue-2", "|Ligue 3": "ligue-3 national-1-france", "Germany|Bundesliga": "bundesliga",
    "Germany|2. Bundesliga": "bundesliga-2", "Germany|3. Liga": "3-liga bundesliga", "Netherlands|Eredivisie": "eredivisie", "|Eerste Divisie": "eerste-divisie eredivisie",
    "Portugal|Primeira Liga": "liga-portugal", "Portugal|Segunda Liga": "liga-2-portugal liga-portugal", "|Eliteserien": "eliteserien", "Sweden|Allsvenskan": "allsvenskan",
    "Denmark|Superliga": "superliga-denmark", "Italy|Serie A": "serie-a", "Italy|Serie B": "serie-b", "Spain|La Liga": "laliga", "Spain|Segunda División": "laliga-2 laliga",
    "Belgium|Jupiler Pro League": "belgian-pro-league challenger-pro-league", "Scotland|Premiership": "scottish-premiership", "Scotland|Championship": "scottish-championship",
    "Scotland|League One": "scottish-league-one", "Scotland|League Two": "scottish-league-two", "Australia|A-League": "a-league-men", "Turkey|Süper Lig": "super-lig",
    "Switzerland|Super League": "swiss-football-league", "|Challenge League": "swiss-challenge-league", "|Bundesliga": "austrian-bundesliga",
    "|2. Liga": "2-liga-austria austrian-bundesliga", "Saudi-Arabia|Pro League": "saudi-pro-league"}
UOMINI = "superlega lotto-volley-league tauron-liga-men efeler-ligi brazil-superliga-a-men bundesliga-men 2-bundesliga-men sv-league-men cev-champions-league-men cev-cup-men cev-challenge-cup-men"
DONNE = "italian-serie-a1-women superliga-feminina tauron-liga-kobiet sv-league-women bundesliga-women sultanlar-ligi cev-champions-league-women cev-cup-women cev-challenge-cup-women"
# Parole che non distinguono una squadra.
COMUNI = set("fc afc cf sc ac the club sv fk if as rc ss us ssc bk cd ud rcd sd aj ogc losc calcio football 1 fsv tsg vfl vfb tsv spvgg sk ff de gd sl cs ca krc kv kvc saudi team stade olympique united city women volley volleyball volei pallavolo".split())


def scarica(url, p):
    """Un file dal sito, o quello gia' nella cartella; con calma, una pausa a ogni richiesta."""
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=40) as r:
            dati = r.read()
        with open(p, "wb") as f:
            f.write(dati)
        time.sleep(0.6)
    with open(p, "rb") as f:
        return f.read()


def piatto(t):
    t = unicodedata.normalize("NFD", t.strip().lower())
    return "".join(c for c in t if not "\u0300" <= c <= "\u036f").replace("ı", "i").replace("ł", "l").replace("ø", "o")


def chiave(t):
    """Come chiaveLogo in js/loghi.js."""
    return re.sub(r"\s+", " ", piatto(t))


def parole(t, tutte=False):
    p = re.findall(r"[a-z0-9]+", piatto(t).replace("æ", "ae").replace("ß", "ss").replace(".", ""))
    return p if tutte else [x for x in p if x not in COMUNI] or p


def punti(a, b):
    """Quanto si somigliano due nomi: 3 uguali, 2 uguali senza «FC» e simili, da 1 uno contiene l'altro, sotto 1 solo somiglianza."""
    if parole(a, True) == parole(b, True):
        return 3
    pa, pb = parole(a), parole(b)
    x, y, r = set(pa), set(pb), difflib.SequenceMatcher(None, " ".join(pa), " ".join(pb)).ratio()
    if x == y:
        return 2
    if x <= y or y <= x:
        return 1 + r / 2
    simili = sum(any(i == j or len(i) > 3 and (j.startswith(i) or i.startswith(j)) for j in y) for i in x)
    return max(r, simili / max(len(x), len(y)) * 1.1)


def campionato(nome, cartella):
    s, squadre = scarica(f"{SITO}/competition/{nome}", os.path.join(cartella, f"{nome}.html")).decode(), []
    for m in re.finditer(r'<a href="/logos/([^"]+)" data-team-card(.*?)</a>', s, re.S):
        i, a = re.search(r'competition-team-image".*?<img[^>]*? src="([^"]+)"', m[2], re.S), re.search(r'alt="([^"]*?)(?: logo)?"', m[2])
        if i:
            u = i[1] if i[1].startswith("http") else SITO + i[1]
            if "assets.footylogos.com" not in u and SITO not in u:
                u = f"https://assets.footylogos.com/logos/{m[1]}/{m[1]}-logo-footylogos.svg"
            squadre.append({"id": m[1], "nomi": [html.unescape(a[1]) if a else m[1], m[1].replace("-", " ")], "url": u})
    return squadre


def abbina(sezioni, cartella):
    """Per ogni squadra delle classifiche: (sport, lega, nome, logo o None)."""
    with open(os.path.join(QUI, "loghi-nomi.json"), encoding="utf-8") as f:
        mano = json.load(f)
    nomi = sorted({c for v in [*CALCIO.values(), UOMINI, DONNE, "nba"] for c in v.split()})
    leghe = {n: campionato(n, cartella) for n in nomi}

    def trova(sport, nome, dove, soglia):
        tutte = [x for n in dove.split() for x in leghe[n]]
        if f"{sport}|{nome}" in mano:
            return next((x for x in tutte if x["id"] == mano[f"{sport}|{nome}"]), None)
        v = sorted(((max(punti(nome, n) for n in x["nomi"]), x) for x in tutte), key=lambda z: -z[0])[:2]
        sicuro = v and v[0][0] >= soglia and (len(v) < 2 or v[1][1]["id"] == v[0][1]["id"] or v[0][0] - v[1][0] >= .15)
        return v[0][1] if sicuro else None

    for r in sezioni["classifiche"]["righe"]:
        dove = CALCIO.get(f"{r[0]}|{r[1]}")
        yield "calcio", r[1], r[3], dove and trova("calcio", r[3], dove, 1)
    for r in sezioni.get("classifiche_basket", {}).get("righe", []):
        yield "basket", r[1], r[3], trova("basket", r[3], "nba", 1)
    for lega, nome in dict.fromkeys((r[1], r[3]) for r in sezioni.get("classifiche_volley", {}).get("righe", [])):
        donne = "Women" in lega or "Femenina" in lega or nome.endswith((" W", " Women"))
        yield "volley", lega, nome, trova("volley", nome, DONNE if donne else UOMINI, 1.2)


def pezzo(dati):
    """Il logo a tutta altezza dentro un quadrato, senza bordi vuoti."""
    from PIL import Image
    if dati.lstrip()[:5] in (b"<svg ", b"<?xml"):
        import cairosvg
        # le abbreviazioni dichiarate in testa da Illustrator si sostituiscono qui: cairosvg non le accetta
        t = dati.decode("utf-8")
        for nome, valore in re.findall(r'<!ENTITY (\S+) "([^"]*)">', t):
            t = t.replace(f"&{nome};", valore)
        dati = re.sub(r"<!DOCTYPE[^>\[]*(\[.*?\]\s*)?>", "", t, count=1, flags=re.S).encode()
        dati = cairosvg.svg2png(bytestring=dati, output_height=320)
    im = Image.open(io.BytesIO(dati)).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox())
    im.thumbnail((LATO - 4, LATO - 4), Image.LANCZOS)
    pieni = [c[:3] for c in im.get_flattened_data() if c[3] > 128] if hasattr(im, "get_flattened_data") else [c[:3] for c in im.getdata() if c[3] > 128]
    # un logo tutto bianco (nato per un fondo scuro) sul rosa non si vedrebbe: fondo scuro dietro
    bianco = sum(min(c) > 225 for c in pieni) > .95 * len(pieni)
    q = Image.new("RGBA", (LATO, LATO), (42, 32, 29, 255) if bianco else (0, 0, 0, 0))
    q.alpha_composite(im, ((LATO - im.width) // 2, (LATO - im.height) // 2))
    return q


def main(percorso, cartella):
    from PIL import Image
    os.makedirs(cartella, exist_ok=True)
    with open(percorso, encoding="utf-8") as f:
        sezioni = json.load(f)["sezioni"]
    doc, urls, mancano = {"calcio": {}, "basket": {}, "volley": {}}, {}, {"calcio": [], "basket": [], "volley": []}
    for sport, lega, nome, x in abbina(sezioni, cartella):
        if not x:
            mancano[sport].append(f"{nome} ({lega})")
            continue
        n = urls.setdefault(x["url"], len(urls))
        if doc[sport].setdefault(chiave(nome), n) != n:
            doc[sport][f"{chiave(nome)}|{chiave(lega)}"] = n
    with ThreadPoolExecutor(3) as pool:
        pezzi = list(pool.map(lambda u: pezzo(scarica(u, os.path.join(cartella, hashlib.md5(u.encode()).hexdigest()))), urls))
    foglio = Image.new("RGBA", (COLONNE * LATO, -(-len(pezzi) // COLONNE) * LATO))
    for n, im in enumerate(pezzi):
        foglio.paste(im, (n % COLONNE * LATO, n // COLONNE * LATO))
    b = io.BytesIO()
    foglio.save(b, "WEBP", quality=80, method=6)
    foglio.save(os.path.join(cartella, "foglio.png"))
    doc = {"aggiornate": date.today().isoformat(), "fonte": "FootyLogos.com, uso personale", "colonne": COLONNE, **doc, "foglio": base64.b64encode(b.getvalue()).decode()}
    with open(os.path.join(cartella, "loghi.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(pezzi)} loghi, {len(b.getvalue()) // 1024} KB")
    for sport, m in mancano.items():
        print(f"{sport}: {len(doc[sport])} squadre, ne mancano {len(m)}", "; ".join(m[:15]))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
