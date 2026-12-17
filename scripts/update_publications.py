"""Rebuild the publication list in publications.html from ORCID.

Works come from the public ORCID API. When a work has a DOI, Crossref fills
in the full author list, volume, issue and pages. Only the part of the page
between the ORCID:START and ORCID:END comments is replaced, and the footer
date changes only when the list does.

Usage: python scripts/update_publications.py
"""

import datetime
import html
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ORCID_ID = "0000-0003-2966-9341"
OWN_NAME = "Abhimanyu Kumar"
PAGE = pathlib.Path(__file__).resolve().parent.parent / "publications.html"
START, END = "<!-- ORCID:START -->", "<!-- ORCID:END -->"
USER_AGENT = "publications-page-builder/1.0"


def get_json(url, accept="application/json", retries=3):
    req = urllib.request.Request(url, headers={"Accept": accept, "User-Agent": USER_AGENT})
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if attempt == retries - 1:
                raise
        except urllib.error.URLError:
            if attempt == retries - 1:
                raise
        time.sleep(2 * (attempt + 1))


def value(obj, *keys):
    """Walk nested ORCID dicts, returning None as soon as a level is missing."""
    for k in keys:
        if not isinstance(obj, dict):
            return None
        obj = obj.get(k)
    return obj


def flip_name(name):
    """Turn "Kumar, A." into "A. Kumar"."""
    if name.count(",") == 1:
        family, given = (p.strip() for p in name.split(","))
        return f"{given} {family}".strip()
    return name.strip()


# ---------- ORCID ----------

def orcid_works():
    base = f"https://pub.orcid.org/v3.0/{ORCID_ID}"
    groups = get_json(f"{base}/works")["group"]
    preferred = [g["work-summary"][0] for g in groups]

    # Full records (for contributors), fetched in batches of up to 100.
    codes = [str(s["put-code"]) for s in preferred]
    full = {}
    for i in range(0, len(codes), 100):
        bulk = get_json(f"{base}/works/{','.join(codes[i:i + 100])}")
        for item in bulk.get("bulk", []):
            work = item.get("work")
            if work:
                full[work["put-code"]] = work

    works = []
    for group, summary in zip(groups, preferred):
        ids = {}
        for s in group["work-summary"]:
            for e in value(s, "external-ids", "external-id") or []:
                if e.get("external-id-relationship") == "self":
                    ids.setdefault(e["external-id-type"].lower(), e["external-id-value"])
        detail = full.get(summary["put-code"], {})
        date = summary.get("publication-date") or {}
        works.append({
            "title": value(summary, "title", "title", "value") or "",
            "type": summary.get("type"),
            "journal": value(summary, "journal-title", "value"),
            "year": value(date, "year", "value"),
            "month": value(date, "month", "value"),
            "day": value(date, "day", "value"),
            "doi": ids.get("doi"),
            "arxiv": ids.get("arxiv"),
            "eid": ids.get("eid"),
            "url": value(summary, "url", "value"),
            "authors": [
                flip_name(value(c, "credit-name", "value"))
                for c in value(detail, "contributors", "contributor") or []
                if value(c, "credit-name", "value")
            ],
        })
    return works


# ---------- Crossref ----------

def crossref(doi):
    data = get_json("https://api.crossref.org/works/" + urllib.parse.quote(doi, safe="/"))
    return data["message"] if data else None


def enrich(work):
    if not work["doi"]:
        return
    meta = crossref(work["doi"])
    if not meta:
        return
    # Entries without a family name are organisations (often affiliations), not people.
    authors = [
        " ".join(p for p in (a.get("given"), a.get("family")) if p)
        for a in meta.get("author", []) if a.get("family")
    ]
    if authors:
        work["authors"] = authors
    work["cr_type"] = meta.get("type")
    work["volume"] = meta.get("volume")
    work["issue"] = meta.get("issue")
    work["page"] = meta.get("page")
    work["article"] = meta.get("article-number")
    work["publisher"] = meta.get("publisher")
    container = meta.get("container-title") or []
    if container and not work["journal"]:
        work["journal"] = container[0]


# ---------- HTML ----------

def esc(text):
    return html.escape(text or "", quote=True)


def tidy_title(title):
    title = html.unescape(title).replace("‐", "-").strip()
    if title.isupper():
        title = title.capitalize()
    return title


def is_me(name):
    norm = re.sub(r"[^a-z ]", "", name.lower()).split()
    return bool(norm) and norm[-1] == "kumar" and norm[0].startswith("a") and (
        len(norm[0]) == 1 or norm[0] == "abhimanyu")


def author_html(names):
    if not names:
        names = [OWN_NAME]
    parts = [f'<span class="me">{esc(OWN_NAME)}</span>' if is_me(n) else esc(n) for n in names]
    if len(parts) == 1:
        return parts[0]
    return ", ".join(parts[:-1]) + ", and " + parts[-1]


def periodical_html(w):
    journal = esc(html.unescape(w["journal"] or ""))
    pages = (w.get("page") or "").replace("-", "–")
    vol = w.get("volume")
    if vol and w.get("issue"):
        vol = f"{vol}({w['issue']})"
    if "book-chapter" in (w.get("cr_type"), w["type"]):
        bits = [f"In <em>{journal}</em>" if journal else "", esc(w.get("publisher"))]
    elif w["type"] == "preprint" or w.get("cr_type") == "posted-content":
        bits = [f"<em>{journal} preprint</em>" if journal else "<em>Preprint</em>"]
    else:
        bits = [f"<em>{journal}</em>" if journal else "", esc(vol)]
    if w.get("article") and not pages:
        bits.append(f"Article {esc(w['article'])}")
    bits.append(esc(pages))
    bits.append(esc(w["year"]))
    return ", ".join(b for b in bits if b)


def links_html(w):
    out = []
    if w["doi"]:
        doi_url = "https://doi.org/" + w["doi"]
        out.append(f'<a class="btn" href="{esc(doi_url)}" target="_blank" rel="noopener">HTML</a>')
    elif w["url"]:
        label = "Scopus" if "scopus.com" in w["url"] else "HTML"
        out.append(f'<a class="btn" href="{esc(w["url"])}" target="_blank" rel="noopener">{label}</a>')
    if w["arxiv"]:
        arxiv_id = re.sub(r"v\d+$", "", re.sub(r"^arxiv:", "", w["arxiv"], flags=re.I))
        out.append(f'<a class="btn" href="https://arxiv.org/abs/{esc(arxiv_id)}" target="_blank" rel="noopener">arXiv</a>')
    if w["doi"]:
        out.append(f'<span class="doi">DOI: <a href="https://doi.org/{esc(w["doi"])}" target="_blank" rel="noopener">{esc(w["doi"])}</a></span>')
    if not out:
        return ""
    inner = "\n".join("              " + o for o in out)
    return f'            <div class="links">\n{inner}\n            </div>\n'


def entry_html(w):
    return (
        '        <li><div class="pub-row">\n'
        '          <div class="abbr"></div>\n'
        '          <div class="pub-body">\n'
        f'            <div class="title">{esc(tidy_title(w["title"]))}</div>\n'
        f'            <div class="author">{author_html(w["authors"])}</div>\n'
        f'            <div class="periodical">{periodical_html(w)}</div>\n'
        f'{links_html(w)}'
        '          </div>\n'
        '        </div></li>\n'
    )


def list_html(works):
    def key(w):
        return tuple(int(x or 0) for x in (w["year"], w["month"], w["day"]))

    works = sorted(works, key=key, reverse=True)
    out, year = [], None
    for w in works:
        if w["year"] != year:
            if year is not None:
                out.append("      </ol>\n\n")
            year = w["year"]
            out.append(f'      <h2 class="year">{esc(year or "undated")}</h2>\n')
            out.append('      <ol class="bibliography">\n')
        out.append(entry_html(w))
    if year is not None:
        out.append("      </ol>\n")
    return "".join(out)


def main():
    works = orcid_works()
    for w in works:
        enrich(w)
    block = list_html(works)

    page = PAGE.read_text(encoding="utf-8")
    start, end = page.index(START) + len(START), page.index(END)
    new_block = "\n" + block + "      "
    if page[start:end] == new_block:
        print(f"No change ({len(works)} works).")
        return
    page = page[:start] + new_block + page[end:]
    today = datetime.date.today()
    page = re.sub(r"Last updated: [A-Za-z]+ \d{1,2}, \d{4}\.",
                  f"Last updated: {today:%B} {today.day}, {today.year}.", page)
    PAGE.write_text(page, encoding="utf-8", newline="\n")
    print(f"Updated publications.html ({len(works)} works).")


if __name__ == "__main__":
    sys.exit(main())
