#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sammelt die neuesten Presseartikel und Pressemitteilungen zu Mmaah fuer die Startseite.

Aufruf:  python3 -I tools/presse.py            schreibt presse.json neben index.html
         python3 -I tools/presse.py --ziel X   schreibt nach X (so laeuft es taeglich in GitHub Actions)
Auftrag: Nader am 05.12.2026 ("die aktuellsten Pressemitteilungen, die neuesten Artikel zu Mmaah immer angezeigt").

Quellen: die oeffentlichen RSS Feeds von Google News und Bing News (Suche "mmaah").
Von jedem Artikel holen wir nur Titel, Quelle, Datum, Link, das Vorschaubild (og:image, nur verlinkt)
und die kurze Beschreibung der Seite. Der Artikeltext selbst wird nicht kopiert.
Nur Python Standardbibliothek, damit es ohne Installation auch in GitHub Actions laeuft.
Schlaegt alles fehl, bleibt die alte presse.json stehen."""
import concurrent.futures as cf
import datetime as dt
import email.utils
import html
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Accept-Language": "de-DE,de;q=0.9"}
GOOGLE = "https://news.google.com/rss/search?q={q}&hl=de&gl=DE&ceid=DE:de"
BING = "https://www.bing.com/news/search?q={q}&format=rss&setlang=de&cc=DE"
MAX = 18                      # so viele Artikel zeigt die Startseite hoechstens
NAME = re.compile(r"(?i)\bm+a{2,}h+\b|mmahh")   # Mmaah, MMAAH!, Mmahh (Tippfehler der Presse)
NIE = re.compile(r"(?i)(lexpress-franchise\.com/de/franchise/|xing\.com|linkedin\.|facebook\.|instagram\.|tiktok\.|youtube\.|lieferando\.de/(speisekarte|menu)|wolt\.com|ubereats\.com)")


def holen(url, n=1_500_000, timeout=12):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.geturl(), r.read(n).decode(r.headers.get_content_charset() or "utf-8", "replace")


def tag(block, name):
    m = re.search(r"<%s(?:\s[^>]*)?>(.*?)</%s>" % (name, name), block, re.S)
    if not m:
        return ""
    v = m.group(1).strip()
    if v.startswith("<![CDATA["):
        v = v[9:-3]
    return html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(v))).strip()


def datum(s):
    try:
        d = email.utils.parsedate_to_datetime(s)
        return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).astimezone(dt.timezone.utc)
    except Exception:
        return None


def schluessel(titel):
    return re.sub(r"[^a-z0-9äöüß]+", "", titel.lower())[:70]


def google(q="mmaah"):
    _, x = holen(GOOGLE.format(q=urllib.parse.quote(q)))
    out = []
    for it in re.findall(r"<item>(.*?)</item>", x, re.S):
        t, quelle = tag(it, "title"), tag(it, "source")
        if quelle and t.endswith(" - " + quelle):
            t = t[: -len(quelle) - 3]
        out.append({"t": t, "q": quelle, "d": datum(tag(it, "pubDate")), "gu": tag(it, "link"), "u": "", "txt": ""})
    return out


def bing(q="mmaah"):
    _, x = holen(BING.format(q=urllib.parse.quote(q)))
    out = []
    for it in re.findall(r"<item>(.*?)</item>", x, re.S):
        link = tag(it, "link")
        u = urllib.parse.parse_qs(urllib.parse.urlparse(link).query).get("url", [link])[0]
        out.append({"t": tag(it, "title"), "q": tag(it, "News:Source"), "d": datum(tag(it, "pubDate")), "gu": "", "u": u,
                    "txt": tag(it, "description")})
    return out


def direkt_suchen(a):
    """Google Artikel ohne direkten Link: denselben Titel in Bing News suchen."""
    try:
        for b in bing('"%s"' % a["t"][:90]):
            if schluessel(b["t"])[:40] == schluessel(a["t"])[:40]:
                return b
    except Exception:
        pass
    return None


def meta(seite, *namen):
    for n in namen:
        for m in re.finditer(r"<meta\s[^>]*>", seite[:400_000], re.I):
            tg = m.group(0)
            if re.search(r"""(?:property|name)\s*=\s*["']%s["']""" % re.escape(n), tg, re.I):
                c = re.search(r"""content\s*=\s*(["'])(.*?)\1""", tg, re.I | re.S)
                if c and c.group(2).strip():
                    return html.unescape(c.group(2).strip())
    return ""


def anreichern(a):
    """Vorschaubild und kurze Beschreibung von der Artikelseite; prueft, ob Mmaah wirklich vorkommt."""
    try:
        end, seite = holen(a["u"])
    except Exception:
        return a
    a["u"] = end
    img = meta(seite, "og:image", "og:image:url", "twitter:image")
    if img:
        a["img"] = urllib.parse.urljoin(end, img)
    if not a["txt"]:
        a["txt"] = meta(seite, "og:description", "description", "twitter:description")
    a["erwaehnt"] = bool(NAME.search(seite))
    return a


def kuerzen(s, n=260):
    s = re.sub(r"\s+", " ", s or "").strip()
    return s if len(s) <= n else s[: n].rsplit(" ", 1)[0].rstrip(",;:.") + " …"


def main():
    ziel = pathlib.Path(sys.argv[sys.argv.index("--ziel") + 1]) if "--ziel" in sys.argv else HERE / "presse.json"
    alle, quellen = {}, []
    for name, f in (("Bing News", bing), ("Google News", google)):
        try:
            liste = f()
            quellen.append(name)
        except Exception as e:
            print(f"{name} nicht erreichbar: {e}")
            continue
        for a in liste:
            k = schluessel(a["t"])
            if not k or NIE.search(a["u"] or ""):
                continue
            if k in alle:   # gleicher Artikel aus beiden Feeds: Felder ergaenzen
                for f2 in ("u", "gu", "txt", "q", "d"):
                    alle[k][f2] = alle[k][f2] or a[f2]
            else:
                alle[k] = a
    if not alle:
        sys.exit("Keine Artikel gefunden, presse.json bleibt wie sie ist")

    kandidaten = sorted(alle.values(), key=lambda a: a["d"] or dt.datetime(1970, 1, 1, tzinfo=dt.timezone.utc), reverse=True)[: MAX * 2]
    with cf.ThreadPoolExecutor(6) as ex:
        ohne = [a for a in kandidaten if not a["u"]]
        for a, b in zip(ohne, ex.map(direkt_suchen, ohne)):
            if b:
                a["u"], a["txt"] = b["u"], a["txt"] or b["txt"]
        mit = [a for a in kandidaten if a["u"] and not NIE.search(a["u"])]
        list(ex.map(anreichern, mit))

    raus = []
    for a in kandidaten:
        im_titel = bool(NAME.search(a["t"]))
        if not (im_titel or a.get("erwaehnt")):
            continue
        link = a["u"] or a["gu"]
        if not link or NIE.search(link):
            continue
        raus.append({"t": a["t"], "q": a["q"] or urllib.parse.urlparse(link).netloc.replace("www.", ""),
                     "d": a["d"].strftime("%Y-%m-%d") if a["d"] else "", "u": link,
                     "img": a.get("img", ""), "txt": kuerzen(a["txt"]) if a["txt"] and schluessel(a["txt"]) != schluessel(a["t"]) else ""})
        if len(raus) >= MAX:
            break
    if len(raus) < 3:
        sys.exit(f"Nur {len(raus)} passende Artikel, presse.json bleibt wie sie ist")
    daten = {"stand": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "quellen": quellen, "artikel": raus}
    ziel.write_text(json.dumps(daten, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"presse.json: {len(raus)} Artikel, {sum(1 for a in raus if a['img'])} mit Bild, neuester {raus[0]['d']} ({raus[0]['q']})")


if __name__ == "__main__":
    main()
