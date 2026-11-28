"""
Splits Cambridge O Level question papers into individual questions.

For each question it writes:
  - a cropped image per page it spans (diagrams included):  public/pp/<paper>/q<NN>-<k>.jpg
  - an index entry in data/pastpapers.json with its text (for search), marks, paper, session and year.

Usage:  python scripts/ingest_pastpapers.py <folder with Physics/ and CS/ subfolders>
Needs:  pip install pymupdf
"""

import json
import re
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parent.parent
OUT_IMG = ROOT / "public" / "pp"
OUT_JSON = ROOT / "data" / "pastpapers.json"

SUBJECTS = {"5054": "physics", "2210": "cs"}
SERIES = {"s": "May/June", "w": "Oct/Nov", "m": "Feb/March"}
ZOOM = 1.6  # render scale (1 = 72 dpi)
HEADER_Y = 50  # page number sits above this
FOOTER_Y = 794  # "© UCLES" footer starts just below this
NUM_X = (44, 56)  # question numbers sit at the left margin
SKIP_LINE = re.compile(r"^(BLANK PAGE|Permission to reproduce|To avoid the issue|Cambridge Assessment International|.*UCLES.*|\[Turn over|\* ?\d{10,} ?\*)", re.I)
DOTS = re.compile(r"^[.\s…]{6,}$")
MARKS = re.compile(r"\[(\d{1,2})\]")


def parse_name(name: str):
    m = re.match(r"(\d{4})_([smw])(\d{2})_qp_(\d)(\d)", name)
    if not m:
        return None
    code, series, yy, paper, var = m.groups()
    return {
        "subject": SUBJECTS.get(code),
        "code": f"{code}/{paper}{var}",
        "syllabus": code,
        "paper": int(paper),
        "variant": f"{paper}{var}",
        "series": SERIES[series],
        "year": 2000 + int(yy),
        "id": f"{code}_{series}{yy}_{paper}{var}",
    }


def page_lines(page):
    """Content lines on a page (header, footer and boilerplate removed)."""
    out = []
    for b in page.get_text("dict")["blocks"]:
        for line in b.get("lines", []):
            text = "".join(s["text"] for s in line["spans"]).strip()
            x0, y0, x1, y1 = line["bbox"]
            if not text or y0 < HEADER_Y or y0 >= FOOTER_Y:
                continue
            if SKIP_LINE.match(text):
                continue
            out.append({"text": text, "x0": x0, "y0": y0, "y1": y1})
    out.sort(key=lambda l: (round(l["y0"]), l["x0"]))
    return out


def ingest(pdf: Path, meta: dict):
    doc = pymupdf.open(pdf)
    lines = {p: page_lines(doc[p]) for p in range(1, doc.page_count)}
    blank = {p for p in lines if any("BLANK PAGE" in s for s in [doc[p].get_text()[:200]])}

    # Find question starts in order: a bare integer at the left margin equal to the next expected number.
    starts, want = [], 1
    for p in sorted(lines):
        if p in blank:
            continue
        for l in lines[p]:
            # "7" on its own, or "10 An object of mass…" (two-digit numbers share the line with the text)
            if NUM_X[0] <= l["x0"] <= NUM_X[1] and (l["text"] == str(want) or l["text"].startswith(f"{want} ")):
                starts.append((want, p, l["y0"]))
                want += 1

    questions = []
    img_dir = OUT_IMG / meta["id"]
    img_dir.mkdir(parents=True, exist_ok=True)
    for i, (num, p0, y0) in enumerate(starts):
        nxt = starts[i + 1] if i + 1 < len(starts) else None
        p_end = nxt[1] if nxt else max(lines)
        images, texts = [], []
        for p in range(p0, p_end + 1):
            if p in blank or p not in lines:
                continue
            top = y0 - 6 if p == p0 else HEADER_Y
            limit = nxt[2] - 4 if (nxt and p == nxt[1]) else FOOTER_Y
            inside = [l for l in lines[p] if l["y0"] >= top - 1 and l["y1"] <= limit + 1]
            if not inside:
                continue
            bottom = min(limit, max(l["y1"] for l in inside) + 8)
            if bottom - top < 14:
                continue
            page = doc[p]
            rect = pymupdf.Rect(43, top, page.rect.width - 43, bottom)
            pix = page.get_pixmap(matrix=pymupdf.Matrix(ZOOM, ZOOM), clip=rect, colorspace=pymupdf.csGRAY)
            name = f"q{num:02d}-{len(images) + 1}.jpg"
            pix.save(img_dir / name, jpg_quality=70)
            images.append({"src": f"/pp/{meta['id']}/{name}", "w": pix.width, "h": pix.height})
            texts += [l["text"] for l in inside if not DOTS.match(l["text"])]
        if not images:
            continue
        text = re.sub(r"\s+", " ", " ".join(texts[1:] if texts and texts[0] == str(num) else texts)).strip()
        text = re.sub(rf"^{num}\s+", "", text)
        text = re.sub(r"\s+", " ", re.sub(r"[.…]{5,}", " ", text)).strip()  # answer lines
        marks = sum(int(m) for m in MARKS.findall(text)) or (1 if meta["paper"] == 1 and meta["subject"] == "physics" else None)
        questions.append(
            {
                **{k: meta[k] for k in ("subject", "code", "syllabus", "paper", "variant", "series", "year")},
                "id": f"{meta['id']}_q{num:02d}",
                "q": num,
                "kind": "mcq" if meta["subject"] == "physics" and meta["paper"] == 1 else "written",
                "marks": marks,
                "text": text,
                "images": images,
            }
        )
    return questions


def main():
    src = Path(sys.argv[1])
    allq, report = [], []
    for pdf in sorted(src.rglob("*_qp_*.pdf")):
        meta = parse_name(pdf.stem)
        if not meta or not meta["subject"]:
            continue
        qs = ingest(pdf, meta)
        allq += qs
        report.append(f"{pdf.name}: {len(qs)} questions")
    OUT_JSON.write_text(json.dumps(allq, ensure_ascii=False, indent=0), encoding="utf-8")
    print("\n".join(report))
    print(f"Total: {len(allq)} questions -> {OUT_JSON.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
