"""Crea js/esperienza.js: che cosa e' successo dopo, in migliaia di partite passate, alle squadre con certi numeri in casa o fuori.

Serve al commento della partita per spiegare i dati («chi non aveva mai perso in casa ha vinto la successiva 61 volte su 100»). Si rifa' a mano,
una volta l'anno: python3 strumenti/esperienza.py  (serve pandas; circa 340 file, uno o due minuti).
Fonti: football-data.co.uk (22 campionati europei, dal 2017) e i calendari ESPN della NBA. Ogni partita e' guardata con i soli dati di prima.
La stagione 2020-21 resta fuori: si giocava senza pubblico e in casa si vinceva meno.
"""
import io
import json
import sys
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd

ULTIMA = 2026                       # anno d'inizio della stagione piu' recente
LEGHE = "E0 E1 E2 E3 EC SC0 SC1 SC2 SC3 D1 D2 I1 I2 SP1 SP2 F1 F2 N1 B1 P1 T1 G1".split()
STAGIONI = range(2017, ULTIMA + 1)
SENZA_PUBBLICO = 2020
NBA = range(ULTIMA - 3, ULTIMA + 1)  # la stagione NBA prende il nome dall'anno in cui finisce; quella in corso e' ULTIMA + 1
MIN_PARTITE, MIN_ANNO, MIN_CASI = 5, 15, 80
# Le fasce, uguali in js/commento.js che legge queste da js/esperienza.js
FASCE = {"punti": {"casa": [1, 1.5, 2, 2.5], "fuori": [0.6, 1, 1.5, 2]}, "gol": [2, 2.3, 2.6, 2.9, 3.2, 3.6], "nba": {"casa": [0.35, 0.5, 0.65], "fuori": [0.25, 0.4, 0.55]},
         "giocate": [8, 12], "anno": {"casa": {"forte": 1.9, "calo": 1.4, "debole": 1.2, "bene": 1.7}, "fuori": {"forte": 1.6, "calo": 1, "debole": 0.8, "bene": 1.3}},
         "annoNba": {"casa": {"forte": 0.65, "calo": 0.5, "debole": 0.4, "bene": 0.6}, "fuori": {"forte": 0.5, "calo": 0.35, "debole": 0.3, "bene": 0.45}}}


def scarica(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=40) as r:
            return r.read()
    except OSError as exc:
        print(f"saltato {url}: {exc}", file=sys.stderr)
        return b""


def calcio():
    chiavi = [(s, lg) for s in STAGIONI for lg in LEGHE]
    with ThreadPoolExecutor(6) as ex:
        file = list(ex.map(lambda k: scarica(f"https://football-data.co.uk/mmz4281/{k[0] % 100:02d}{k[0] % 100 + 1:02d}/{k[1]}.csv"), chiavi))
    out = []
    for (s, _), b in zip(chiavi, file):
        if not b:
            continue
        testo = b.decode("utf-8-sig", errors="replace")
        d = pd.read_csv(io.StringIO(testo), usecols=lambda c: c in ("Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG"), on_bad_lines="skip").dropna()
        d["Date"] = pd.to_datetime(d["Date"], dayfirst=True, format="mixed")
        out += [(s, r.Date, r.HomeTeam, r.AwayTeam, int(r.FTHG), int(r.FTAG)) for r in d.itertuples()]
    return sorted(out, key=lambda x: (x[0], x[1]))


def nba():
    url = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/{}/schedule?season={}&seasontype=2"
    chiavi = [(t, y) for y in NBA for t in range(1, 31)]
    with ThreadPoolExecutor(6) as ex:
        file = list(ex.map(lambda k: scarica(url.format(*k)), chiavi))
    partite = {}
    for (_, y), b in zip(chiavi, file):
        for e in json.loads(b or b"{}").get("events", []):
            c = e["competitions"][0]
            sq = {x["homeAway"]: x for x in c["competitors"]}
            if c["status"]["type"]["completed"] and not c.get("neutralSite") and all("score" in x for x in sq.values()):
                partite[e["id"]] = (y, e["date"], sq["home"]["team"]["id"], sq["away"]["team"]["id"], sq["home"]["score"]["value"], sq["away"]["score"]["value"])
    return sorted(partite.values(), key=lambda x: (x[0], x[1]))


def fascia(x, soglie):
    return sum(x >= s for s in soglie)


def punti(a, b):
    return 3 * (a > b) + (a == b)


def media(l, f):
    return sum(f(*x) for x in l) / len(l)


def tipo(g):
    """Il rendimento in casa (o fuori) in una parola; None se e' normale."""
    n, v, p = len(g), sum(a > b for a, b in g), sum(a < b for a, b in g)
    if not p:
        return "vinte" if v == n else "imbattuta"
    if not v:
        return "mai"
    return "molte" if v / n >= 0.6 else "perse" if p / n >= 0.6 else "poche" if v / n <= 0.2 else None


def anno(ora, prima, s):
    """Il confronto con la stagione passata: forte o debole adesso, e com'era prima."""
    if ora >= s["forte"]:
        return "forte-forte" if prima >= s["forte"] else "forte-medio" if prima >= s["calo"] else "forte-debole"
    if ora < s["debole"]:
        return "debole-forte" if prima >= s["bene"] else "debole-altro"
    return None


def studia(partite, sport):
    insieme, recenti = defaultdict(list), []
    finite, gare, casi = defaultdict(list), defaultdict(list), defaultdict(list)
    cella = defaultdict(list)
    fa = FASCE["anno" if sport == "calcio" else "annoNba"]
    valore = punti if sport == "calcio" else lambda a, b: float(a > b)
    for s, _, h, a, gh, ga in partite:
        finite[h, s, "casa"].append((gh, ga))
        finite[a, s, "fuori"].append((ga, gh))
    for s, _, h, a, gh, ga in partite:
        x = {"casa": (gare[h, s, "casa"], h, gh, ga), "fuori": (gare[a, s, "fuori"], a, ga, gh)}
        buona = not (sport == "calcio" and s == SENZA_PUBBLICO)
        for lato, (g, t, fatti, subiti) in x.items():
            if not buona or len(g) < MIN_PARTITE:
                continue
            e = (fatti > subiti, fatti < subiti)
            casi["tutte", lato].append(e)
            k = tipo(g)
            if k:
                casi[k, lato, fascia(len(g), FASCE["giocate"])].append(e)
            prima = finite.get((t, s - 1, lato), [])
            if len(prima) >= MIN_ANNO and (k := anno(media(g, valore), media(prima, valore), fa[lato])):
                casi[k, lato].append(e)
            v = [f - z for f, z in g if f > z]
            if sport == "calcio" and len(v) >= 4 and len(v) / len(g) >= 0.6 and not 0.4 < v.count(1) / len(v) < 0.6:
                casi["misura" if v.count(1) / len(v) >= 0.6 else "larghe", lato].append(e)
        gc, go = x["casa"][0], x["fuori"][0]
        if buona and len(gc) >= MIN_PARTITE and len(go) >= MIN_PARTITE:
            f = FASCE["punti" if sport == "calcio" else "nba"]
            cella["esito", fascia(media(gc, valore), f["casa"]), fascia(media(go, valore), f["fuori"])].append((gh > ga, gh < ga))
            if sport == "calcio":
                t = (media(gc, lambda a, b: a + b) + media(go, lambda a, b: a + b)) / 2
                cella["gol", fascia(t, FASCE["gol"])].append((gh + ga > 1, gh + ga > 2, gh > 0 and ga > 0, gh + ga > 3))
        for t, fatti, subiti in ((h, gh, ga), (a, ga, gh)):
            g = insieme[t, s]
            if buona and len(g) >= 10:
                recenti.append((1, t == h, sum(g[-5:]) / 5, sum(g) / len(g), valore(fatti, subiti)))
            g.append(valore(fatti, subiti))
        x["casa"][0].append((gh, ga))
        x["fuori"][0].append((ga, gh))

    # le ultime 5 aggiungono qualcosa a tutta la stagione? (minimi quadrati: costante, in casa, ultime 5, stagione)
    m = np.array(recenti, float)
    print(sport, "peso di ultime 5 e stagione:", np.linalg.lstsq(m[:, :4], m[:, 4], rcond=None)[0][2:].round(3))

    def quote(l):
        return [round(100 * sum(y) / len(l)) for y in zip(*l)]
    out = {"partite": sum(len(v) for k, v in cella.items() if k[0] == "esito")}
    for k, l in sorted(casi.items(), key=str):
        if len(l) >= MIN_CASI:
            out.setdefault(k[1], {})["-".join(map(str, (k[0], *k[2:])))] = quote(l)
        print(sport, k, len(l), quote(l))
    righe, colonne = (5, 5) if sport == "calcio" else (4, 4)
    out["esito"] = [[quote(cella["esito", i, j]) for j in range(colonne)] for i in range(righe)]
    print(sport, "esito, casi per casella:", [[len(cella["esito", i, j]) for j in range(colonne)] for i in range(righe)])
    if sport == "calcio":
        out["gol"] = [quote(cella["gol", i]) for i in range(len(FASCE["gol"]) + 1)]
        print("gol, casi:", [len(cella["gol", i]) for i in range(len(FASCE["gol"]) + 1)])
    return out


if __name__ == "__main__":
    dati = {"fasce": FASCE, "calcio": studia(calcio(), "calcio"), "basket": studia(nba(), "basket")}
    testo = json.dumps(dati, ensure_ascii=False).replace('}, "calcio"', '},\n  "calcio"').replace('}, "basket"', '},\n  "basket"')
    Path(__file__).resolve().parent.parent.joinpath("js", "esperienza.js").write_text(
        "// Creato da strumenti/esperienza.py: non si scrive a mano. Partite passate contate con i soli dati di prima, in volte su 100.\n"
        "// casa e fuori: [vinte, perse] la volta dopo; il numero in fondo e' la fascia di partite gia' giocate (5-7, 8-11, 12 e oltre).\n"
        "// esito[fascia casa][fascia ospite] = [1, 2]; gol[fascia] = [over 1.5, over 2.5, segnano tutte e due, over 3.5].\n"
        f"export const ESPERIENZA = {testo};\n", encoding="utf-8")
