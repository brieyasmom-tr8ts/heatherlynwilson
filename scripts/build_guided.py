#!/usr/bin/env python3
"""Build guided.html, the password-protected reader for Heather's novel Guided.

Usage:
  python3 -I scripts/build_guided.py path/to/guided-export.html
      Rebuild the book from a Google Doc "download as web page (.html)" export.
  python3 -I scripts/build_guided.py path/to/Guided.epub
      Rebuild the book from an EPUB (Heather sent v12 this way, December 13, 2026).
  python3 -I scripts/build_guided.py --keep-book
      Keep the chapters already in guided.html and only refresh the reader
      around them from manuscript.html (after a fix to the Built to Shine
      reader, so both readers stay the same).

guided.html is made from manuscript.html, the Built to Shine reader, so the two
work the same way. What differs, and why:
  - Its own title, password screen text and chapter list.
  - No Launch Team tab: Heather shares Guided only with individual readers.
  - Every localStorage key starts gd_ instead of bts_, so someone who reads both
    books on the same phone keeps a separate reading spot, font size, reader id
    and highlights for each.
  - Every call to /api/manuscript-notes and /api/manuscript-progress carries
    book: 'guided', so notes and reading records stay with this book. The admin
    switch "Manuscript feedback for:" shows one book at a time.
  - Same password as Built to Shine (Ilovetoread), Heather's choice.

The Google Docs export marks formatting with inline styles, not tags. Kept:
  - italic -> <em>, bold (weight 600+) -> <strong>
  - red text (the countdown markers, e.g. "23 days until Guide30.") -> .g-red
  - the two handwriting fonts Heather uses for journal entries (Caveat and
    Indie Flower) -> p.g-hand-a / p.g-hand-b, shown in those fonts
  - centered paragraphs -> p.g-center
  - h1 "Chapter N" -> a new .chapter; h3 -> h3.r-sub; horizontal rules -> divider
Dropped: empty paragraphs and headings, and a paragraph that only repeats the
chapter heading right under it (Chapter 20 has one in the doc). A line of only
dashes ("—--------") is Heather's scene break and becomes the same divider.

It refuses to write if the text that comes out differs from the doc's text by
anything other than what it is meant to drop. Run python3 scripts/check_site.py after.
"""
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = os.path.join(ROOT, "manuscript.html")
OUT = os.path.join(ROOT, "guided.html")
TITLE = "Guided"

# Reading spots are saved as a chapter position (gd_chapter), so a merge or a
# split moves everyone after it to the wrong chapter. When the layout changes,
# give it a new name here and say how old positions move. v12 (December 13,
# 2026): old Chapters 24 and 25 became Chapter 24, so old Chapter 25 and later
# move back one. Positions are 0-based: old Chapter 25 is 24.
# Chapter layouts, oldest first. A browser's saved spot (gd_chapter, a 0-based
# chapter index) is moved through every layout after the one it was saved under.
# Each step is (name, JS expression mapping s, the old index, to the new one).
LAYOUTS = [
    # v12: old chapters 24 and 25 became one chapter 24.
    ("v12-41ch", "s>=24?s-1:s"),
    # v33: old 37+38 became 37, old 39+40 became 38, old 41 became 39.
    ("v33-39ch", "s<37?s:s===37?36:s<=39?37:38"),
]
LAYOUT = LAYOUTS[-1][0]

# How to leave notes (step 4c). The steps match the reader: selecting text inside a chapter shows an
# "Add Note" button (at the bottom of the screen on touch devices), the note box has Save, and tapping
# a highlight reopens its note.
GATE_HINT = "While you read, you can leave Heather notes. Highlight any sentence and tap Add Note."
NOTES_TIP_JS = r"""// How to leave notes: shown at the top of the reader until the reader taps Got it.
function showNotesTip(){
  if(localStorage.getItem('gd_notes_tip')==='1')return;
  if(document.getElementById('notesTip'))return;
  var reader=document.getElementById('reader');
  if(!reader)return;
  var tip=document.createElement('div');
  tip.id='notesTip';
  tip.className='notes-tip';
  tip.innerHTML='<div class="notes-tip-title">How to leave Heather a note</div>'+
    '<ol>'+
    '<li><b>Highlight a sentence.</b> On a computer, click and drag across the words. On a phone or tablet, press and hold a word, then drag the little handles.</li>'+
    '<li><b>Tap Add Note.</b> On a phone, the button shows at the bottom of the screen.</li>'+
    '<li><b>Type what you think and tap Save.</b></li>'+
    '</ol>'+
    '<p>To change a note, tap the highlighted words. There\'s also a box at the end of each chapter for your thoughts on the whole chapter. Only Heather sees your notes.</p>'+
    '<button type="button" id="notesTipBtn">Got it</button>';
  reader.insertBefore(tip,reader.firstChild);
  document.getElementById('notesTipBtn').addEventListener('click',function(){
    localStorage.setItem('gd_notes_tip','1');
    tip.remove();
  });
}
"""
# Optional email (step 4d).
GATE_EMAIL_HTML = (
    '<p class="gate-email-note">Want to hear when Guided comes out? Leave your email (optional).</p>\n'
    '<input type="email" class="gate-input" id="gateEmail" placeholder="Email (optional)" autocomplete="email" '
    'inputmode="email" style="margin-bottom:4px;">\n'
    '<p class="gate-email-kid">Under 13? Use a parent\'s email.</p>\n'
    '<p class="gate-email-err" id="gateEmailErr">That email doesn\'t look right. Fix it or leave it blank.</p>')
GATE_EMAIL_CHECK_JS = (
    "  var em=((document.getElementById('gateEmail')||{}).value||'').trim().slice(0,120);\n"
    "  var emErr=document.getElementById('gateEmailErr');\n"
    "  if(em&&!/^[^\\s@<>\"'`]+@[^\\s@<>\"'`]+\\.[^\\s@<>\"'`]+$/.test(em)){if(emErr)emErr.style.display='block';return;}\n"
    "  if(emErr)emErr.style.display='none';\n")
NOTES_TIP_CSS = (".gate-hint{font-size:13px;color:#6b7280;font-family:'Inter',sans-serif;line-height:1.5;"
                 "margin:16px 0 0;}\n"
                 ".notes-tip{background:#faf6ef;border:1px solid #e5e0d5;border-left:4px solid #b85638;"
                 "border-radius:8px;padding:16px 18px;margin:0 0 24px;font-family:'Inter',sans-serif;"
                 "font-size:14px;line-height:1.55;color:#374151;}\n"
                 ".notes-tip-title{font-weight:600;font-size:15px;color:#1f2937;margin-bottom:8px;}\n"
                 ".notes-tip ol{margin:0 0 10px 20px;padding:0;}\n.notes-tip li{margin-bottom:6px;}\n"
                 ".notes-tip p{margin:0 0 12px;font-size:13px;color:#4b5563;}\n"
                 ".gate-box p.gate-email-note{font-size:13px;color:#4b5563;margin:4px 0 6px;text-align:left;}\n"
                 ".gate-box p.gate-email-kid{font-size:12px;color:#9ca3af;margin:0 0 12px;text-align:left;}\n"
                 ".gate-box p.gate-email-err{font-size:13px;color:#ef4444;margin:0 0 12px;display:none;}\n"
                 ".notes-tip button{padding:9px 18px;background:#b85638;color:#fff;border:none;border-radius:6px;"
                 "font-size:13px;font-weight:600;cursor:pointer;font-family:'Inter',sans-serif;}\n")

HAND_A = "Caveat"
HAND_B = "Indie Flower"


def text_of(fragment):
    t = html.unescape(re.sub(r"<[^>]+>", "", fragment))
    return re.sub(r"\s+", " ", t).strip()


def esc(t):
    return html.escape(t, quote=False)


def convert_inline(fragment):
    """Google Docs spans with inline styles -> <em>/<strong>/<span class="g-red">.
    Returns (html, chars_in_caveat, chars_in_indie, total_chars)."""
    out = []
    cav = ind = tot = 0
    pos = 0
    for m in re.finditer(r"<span\b([^>]*)>(.*?)</span>|<br\s*/?>", fragment, re.S):
        between = fragment[pos:m.start()]
        if text_of(between):
            out.append(esc(html.unescape(re.sub(r"<[^>]+>", "", between))))
        pos = m.end()
        if m.group(0).startswith("<br"):
            out.append("<br>")
            continue
        attrs, inner = m.group(1), m.group(2)
        style = html.unescape((re.search(r'style="([^"]*)"', attrs) or [None, ""])[1])
        # A span can hold <br> or <a>; keep breaks, drop link tags.
        pieces = re.split(r"(<br\s*/?>)", inner)
        seg = ""
        for p in pieces:
            if re.match(r"<br\s*/?>", p):
                seg += "<br>"
            else:
                seg += esc(html.unescape(re.sub(r"<[^>]+>", "", p)))
        n = len(re.sub(r"\s", "", html.unescape(re.sub(r"<[^>]+>", "", inner))))
        tot += n
        if HAND_A in style:
            cav += n
        if HAND_B in style:
            ind += n
        if not seg.strip() and "<br>" not in seg:
            out.append(seg)
            continue
        italic = "font-style:italic" in style
        w = re.search(r"font-weight:(\d+)", style)
        bold = bool(w and int(w.group(1)) >= 600)
        red = re.search(r"(?<![-\w])color:#ff0000", style) is not None
        # Keep leading/trailing spaces outside the tags.
        lead = re.match(r"^\s*", seg).group(0)
        trail = re.search(r"\s*$", seg).group(0)
        core = seg[len(lead):len(seg) - len(trail)] if trail else seg[len(lead):]
        if italic:
            core = "<em>" + core + "</em>"
        if bold:
            core = "<strong>" + core + "</strong>"
        if red:
            core = '<span class="g-red">' + core + "</span>"
        out.append(lead + core + trail)
    rest = fragment[pos:]
    if text_of(rest):
        out.append(esc(html.unescape(re.sub(r"<[^>]+>", "", rest))))
    f = "".join(out)
    for _ in range(3):
        f = re.sub(r"</(em|strong)>(\s*)<\1>", r"\2", f)
    f = re.sub(r"[ \t\r\n ]+", " ", f)
    f = re.sub(r"^(\s|<br>)+|(\s|<br>)+$", "", f)
    return f, cav, ind, tot


DIVIDER = '<p class="divider">&#10022;&#10022;&#10022;</p>'

NUM = {str(i): w for i, w in enumerate(
    "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen "
    "Fifteen Sixteen Seventeen Eighteen Nineteen Twenty".split())}


def build_main(src):
    raw = open(src, encoding="utf-8").read()
    body = raw[raw.index("<body"):]
    body = body[body.index(">") + 1:]
    if "</body>" in body:
        body = body[:body.rindex("</body>")]

    chapters = []      # [(id, heading, [html blocks])]
    dropped = []       # text that is dropped on purpose, for the check
    kept_text = []
    for m in re.finditer(r"<(p|h[1-6])\b([^>]*)>(.*?)</\1>|<(ul|ol)\b[^>]*>(.*?)</\4>|<hr\b[^>]*>", body, re.S):
        if m.group(0).startswith("<hr"):
            if chapters and (not chapters[-1][2] or chapters[-1][2][-1] != DIVIDER):
                chapters[-1][2].append(DIVIDER)
            continue
        if m.group(4):
            items = []
            for li in re.finditer(r"<li\b[^>]*>(.*?)</li>", m.group(5), re.S):
                h, _, _, _ = convert_inline(li.group(1))
                if text_of(h):
                    items.append("<li>" + h + "</li>")
                    kept_text.append(text_of(h))
            if items and chapters:
                chapters[-1][2].append("<%s>%s</%s>" % (m.group(4), "".join(items), m.group(4)))
            continue
        tag, attrs, inner = m.group(1), m.group(2), m.group(3)
        t = text_of(inner)
        if not t:
            continue
        # A "Chapter N" line typed as a normal paragraph instead of a heading
        # (Chapter 19, October 16, 2026) still starts a chapter, but only when N
        # is the next chapter in order, so a stray line can never split one.
        if tag == "p" and re.fullmatch(r"Chapter\s+%d" % (len(chapters) + 1), t):
            tag = "h1"
        if tag == "h1":
            mm = re.match(r"^Chapter\s+(\d+)$", t)
            if not mm:
                raise SystemExit("Unexpected top-level heading: %r" % t)
            chapters.append(("ch" + mm.group(1), t, []))
            kept_text.append(t)
            continue
        if not chapters:
            raise SystemExit("Text before Chapter 1, which this book does not have yet: %r" % t[:80])
        cid, heading, blocks = chapters[-1]
        if tag == "p" and t == heading and not blocks:
            dropped.append(t)
            continue
        # A line of only dashes is Heather's scene break. She asked for the
        # same divider as Built to Shine (October 16, 2026).
        if tag == "p" and re.fullmatch(r"[-\u2010-\u2015\u2212]{3,}", t.replace(" ", "")):
            dropped.append(t)
            if not blocks or blocks[-1] != DIVIDER:
                blocks.append(DIVIDER)
            continue
        h, cav, ind, tot = convert_inline(inner)
        kept_text.append(text_of(h))
        if tag.startswith("h"):
            blocks.append('<h3 class="r-sub">' + h + "</h3>")
            continue
        cls = []
        if tot and cav * 2 > tot:
            cls.append("g-hand g-hand-a")
        elif tot and ind * 2 > tot:
            cls.append("g-hand g-hand-b")
        style = html.unescape((re.search(r'style="([^"]*)"', attrs) or [None, ""])[1])
        if "text-align:center" in style:
            cls.append("g-center")
        blocks.append(("<p class=\"%s\">" % " ".join(cls) if cls else "<p>") + h + "</p>")

    nums = [int(c[0][2:]) for c in chapters]
    if nums != list(range(1, len(nums) + 1)):
        raise SystemExit("Chapters are not numbered 1 to N in order: %r" % nums)

    # Text check: everything in the doc must come out, except what is dropped on purpose.
    doc_text = []
    for m in re.finditer(r"<(p|h[1-6]|li)\b[^>]*>(.*?)</\1>", body, re.S):
        t = text_of(m.group(2))
        if t:
            doc_text.append(t)
    norm = lambda xs: re.sub(r"\s+", " ", " ".join(xs)).replace(" ", " ").split()
    want = norm(doc_text)
    for d in [x for x in dropped if re.fullmatch(r"[-\u2010-\u2015\u2212 ]{3,}", x)]:
        dw = d.split()
        for i in range(len(want)):
            if want[i:i + len(dw)] == dw:
                del want[i:i + len(dw)]
                break
    for d in [x for x in dropped if not re.fullmatch(r"[-\u2010-\u2015\u2212 ]{3,}", x)]:
        # a repeated heading: remove the copy that follows the heading
        dw = d.split()
        for i in range(len(want)):
            if want[i:i + len(dw)] == dw and i > 0 and want[i - len(dw):i] == dw:
                del want[i:i + len(dw)]
                break
    got = norm(kept_text)
    if want != got:
        for i, (a, b) in enumerate(zip(want, got)):
            if a != b:
                raise SystemExit("Text differs at word %d: doc %r vs reader %r" % (i, " ".join(want[i-5:i+5]), " ".join(got[i-5:i+5])))
        raise SystemExit("Text length differs: doc %d words, reader %d" % (len(want), len(got)))

    main = ['<main class="reader" id="reader">']
    for cid, heading, blocks in chapters:
        main.append('<div class="chapter" id="%s">' % cid)
        main.append('<h2 class="r-title">%s</h2>' % esc(heading))
        main.extend(blocks)
        main.append("</div>")
    main.append("</main>")
    words = len(got)
    return "\n".join(main), chapters, dropped, words


# ─── EPUB input (December 13, 2026) ─────────────────────────────────────────
# Heather's v12 came as an EPUB, not a doc export. Its chapters are ch01.xhtml
# ... in the spine, each "<h1>Chapter N</h1>" then <p> paragraphs that end in a
# <br/>. Journal entries are spans: class "mara" (Caveat, Mara's journal) and
# class "mom" (Indie Flower, Mom's journal), the same two fonts the reader
# already shows as g-hand-a and g-hand-b. Kept: <em>, <strong>, <u>, inner <br>.
# The EPUB carries no subheadings, colors or centering: every line is a <p>.
# So the lines that were a subheading, red, or centered in the reader before
# (the day markers like "Friday, 15 days until Guide30" and the red
# "23 days until Guide30.") keep that look when their words are unchanged.
# A line Heather reworded comes out as a plain paragraph.
EPUB_HAND = {"mara": "g-hand g-hand-a", "mom": "g-hand g-hand-b"}


def epub_inline(fragment):
    """EPUB paragraph inner html -> reader html. Returns (html, {cls: chars}, total)."""
    out = []
    stack = []   # open span classes
    counts = {}
    tot = 0
    for m in re.finditer(r"<(/?)([a-zA-Z0-9]+)([^>]*?)(/?)>|([^<]+)", fragment):
        if m.group(5) is not None:
            raw = html.unescape(m.group(5))
            n = len(re.sub(r"\s", "", raw))
            tot += n
            for c in stack:
                if c:
                    counts[c] = counts.get(c, 0) + n
            out.append(esc(raw))
            continue
        close, tag, attrs, selfclose = m.group(1), m.group(2).lower(), m.group(3), m.group(4)
        if tag == "br":
            out.append("<br>")
        elif tag in ("em", "strong", "u"):
            out.append("<%s%s>" % ("/" if close else "", tag))
        elif tag == "i":
            out.append("</em>" if close else "<em>")
        elif tag == "b":
            out.append("</strong>" if close else "<strong>")
        elif tag == "span":
            if close:
                if stack:
                    stack.pop()
            elif not selfclose:
                cm = re.search(r'class="([^"]*)"', attrs)
                cls = cm.group(1).strip() if cm else ""
                if cls and cls not in EPUB_HAND:
                    raise SystemExit("Unknown span class in the EPUB: %r" % cls)
                stack.append(cls)
        elif tag == "a":
            pass
        else:
            raise SystemExit("Unexpected tag inside a paragraph: <%s>" % tag)
    f = "".join(out)
    for _ in range(3):
        f = re.sub(r"</(em|strong|u)>(\s*)<\1>", r"\2", f)
    # Breaks at the very start or end, inside or outside the formatting tags.
    for _ in range(4):
        f = re.sub(r"[ \t\r\n ]+", " ", f)
        f = re.sub(r"^(\s|<br>)+|(\s|<br>)+$", "", f)
        f = re.sub(r"(\s|<br>)+(</(?:em|strong|u)>)$", r"\2", f)
        f = re.sub(r"^(<(?:em|strong|u)>)(\s|<br>)+", r"\1", f)
    f = re.sub(r"<(em|strong|u)></\1>", "", f)
    return f, counts, tot


def epub_chapter_files(src):
    import zipfile
    z = zipfile.ZipFile(src)
    names = z.namelist()
    container = z.read("META-INF/container.xml").decode("utf-8")
    opf_path = re.search(r'full-path="([^"]+)"', container).group(1)
    opf = z.read(opf_path).decode("utf-8")
    base = opf_path.rsplit("/", 1)[0] + "/" if "/" in opf_path else ""
    hrefs = {}
    for m in re.finditer(r"<item\b([^>]*)/?>", opf):
        a = m.group(1)
        i = re.search(r'\bid="([^"]+)"', a)
        h = re.search(r'\bhref="([^"]+)"', a)
        if i and h:
            hrefs[i.group(1)] = h.group(1)
    files = []
    for m in re.finditer(r'<itemref\b[^>]*\bidref="([^"]+)"', opf):
        path = base + hrefs[m.group(1)]
        if path not in names:
            raise SystemExit("Spine file missing from the EPUB: " + path)
        files.append((path, z.read(path).decode("utf-8")))
    return files


def old_formatting():
    """Lines in the current guided.html that had a look the EPUB cannot carry."""
    keep = {}
    if not os.path.exists(OUT):
        return keep
    cur = open(OUT, encoding="utf-8").read()
    cur = cur[cur.index('<main class="reader" id="reader">'):cur.index("</main>")]
    for m in re.finditer(r'<h3 class="r-sub">.*?</h3>|<p class="[^"]*g-center[^"]*">.*?</p>|<p[^>]*>(?:(?!</p>).)*g-red(?:(?!</p>).)*</p>', cur, re.S):
        t = text_of(re.sub(r"<br\s*/?>", " ", m.group(0)))
        if t:
            keep[t] = re.sub(r"<br>(</span>)?(</h3>|</p>)$", r"\1\2", m.group(0))
    return keep


def build_main_epub(src):
    carry = old_formatting()
    carried = []
    chapters = []
    dropped = []
    kept_text = []
    doc_text = []
    for path, raw in epub_chapter_files(src):
        body = raw[raw.index("<body"):]
        body = body[body.index(">") + 1:]
        body = body[:body.rindex("</body>")]
        if not re.search(r"<h1\b[^>]*>\s*Chapter\s+\d+\s*</h1>", body):
            # The title page (Guided, Heather Lyn Wilson): the reader has its own.
            dropped.append(text_of(re.sub(r"<br\s*/?>", " ", body)))
            continue
        for m in re.finditer(r"<(p|h[1-6])\b([^>]*)>(.*?)</\1>|<hr\b[^>]*>", body, re.S):
            if m.group(0).startswith("<hr"):
                if chapters and (not chapters[-1][2] or chapters[-1][2][-1] != DIVIDER):
                    chapters[-1][2].append(DIVIDER)
                continue
            tag, attrs, inner = m.group(1), m.group(2), m.group(3)
            t = text_of(re.sub(r"<br\s*/?>", " ", inner))
            if not t:
                continue
            doc_text.append(t)
            if tag == "h1":
                mm = re.match(r"^Chapter\s+(\d+)$", t)
                if not mm:
                    raise SystemExit("Unexpected top-level heading: %r" % t)
                chapters.append(("ch" + mm.group(1), t, []))
                kept_text.append(t)
                continue
            if not chapters:
                raise SystemExit("Text before Chapter 1: %r" % t[:80])
            cid, heading, blocks = chapters[-1]
            if tag == "p" and t == heading and not blocks:
                dropped.append(t)
                doc_text.pop()
                continue
            if tag == "p" and re.fullmatch(r"[-‐-―−]{3,}", t.replace(" ", "")):
                dropped.append(t)
                doc_text.pop()
                if not blocks or blocks[-1] != DIVIDER:
                    blocks.append(DIVIDER)
                continue
            h, counts, tot = epub_inline(inner)
            kept_text.append(text_of(re.sub(r"<br>", " ", h)))
            if tag.startswith("h"):
                blocks.append('<h3 class="r-sub">' + h + "</h3>")
                continue
            if tag == "p" and not blocks and re.fullmatch(r"GUIDE30: [A-Z0-9 ]*CONNECTION DAY\.?", t):
                # v16 opens chapters with a countdown line; give it the old day-marker look.
                blocks.append('<h3 class="r-sub">' + h + "</h3>")
                continue
            if t in carry and text_of(re.sub(r"<br>", " ", h)) == t and t not in carried:
                blocks.append(carry[t])
                carried.append(t)
                continue
            cls = [EPUB_HAND[c] for c in EPUB_HAND if tot and counts.get(c, 0) * 2 > tot]
            pcls = re.search(r'class="([^"]*)"', attrs)
            if pcls:
                for c in pcls.group(1).split():
                    if c in EPUB_HAND and EPUB_HAND[c] not in cls:
                        cls.append(EPUB_HAND[c])
            blocks.append(("<p class=\"%s\">" % " ".join(cls) if cls else "<p>") + h + "</p>")

    nums = [int(c[0][2:]) for c in chapters]
    if nums != list(range(1, len(nums) + 1)):
        raise SystemExit("Chapters are not numbered 1 to N in order: %r" % nums)
    norm = lambda xs: re.sub(r"\s+", " ", " ".join(xs)).replace(" ", " ").split()
    want, got = norm(doc_text), norm(kept_text)
    if want != got:
        for i, (a, b) in enumerate(zip(want, got)):
            if a != b:
                raise SystemExit("Text differs at word %d: epub %r vs reader %r" % (i, " ".join(want[i-5:i+5]), " ".join(got[i-5:i+5])))
        raise SystemExit("Text length differs: epub %d words, reader %d" % (len(want), len(got)))

    main = ['<main class="reader" id="reader">']
    for cid, heading, blocks in chapters:
        main.append('<div class="chapter" id="%s">' % cid)
        main.append('<h2 class="r-title">%s</h2>' % esc(heading))
        main.extend(blocks)
        main.append("</div>")
    main.append("</main>")
    print("kept their old look (subheading, red or centered): %d of %d" % (len(carried), len(carry)))
    for t in sorted(set(carry) - set(carried)):
        print("  no longer in the book word for word, now plain or gone: %r" % t)
    return "\n".join(main), chapters, dropped, len(got)


def chapters_from_main(main_html):
    out = []
    for m in re.finditer(r'<div class="chapter" id="(ch\d+)">\s*<h2 class="r-title">(.*?)</h2>', main_html):
        out.append((m.group(1), html.unescape(m.group(2)), None))
    return out


def build_page(main_html, chapters):
    t = open(TEMPLATE, encoding="utf-8").read()

    def cut(s, start_marker, end_marker, label, keep_end=False):
        a = s.find(start_marker)
        b = s.find(end_marker, a)
        if a < 0 or b < 0:
            raise SystemExit("Template changed: could not find " + label)
        return s[:a] + (s[b:] if keep_end else s[b + len(end_marker):])

    # 1. Launch Team: sidebar entries, the two panels, and its script block.
    t = cut(t, '<div class="sidebar-title lt-side-title">', "\n</nav>", "launch team sidebar", keep_end=True)
    a = t.find("<!-- Launch Team tab.")
    p2 = t.find('<section class="lt-panel" id="ltPosts"', a)
    if a < 0 or p2 < 0:
        raise SystemExit("Template changed: launch team panels not found")
    t = t[:a] + t[t.index("</section>\n", p2) + len("</section>\n"):]
    a = t.find("<script>\n// ─── Launch Team tab")
    if a < 0:
        raise SystemExit("Template changed: launch team script not found")
    b = t.index("</script>\n", a) + len("</script>\n")
    t = t[:a] + t[b:]

    # 2. The book itself.
    a, b = t.index('<main class="reader" id="reader">'), t.index("</main>") + len("</main>")
    t = t[:a] + main_html + t[b:]

    # 3. Chapter list.
    a = t.index('<div class="sidebar-title">')
    b = t.index("\n</nav>", a)
    links = ['<div class="sidebar-title">%s</div>' % TITLE]
    for cid, heading, _ in chapters:
        links.append('<a href="#" class="nav-ch" data-ch="%s">%s</a>' % (cid, esc(heading)))
    t = t[:a] + "\n".join(links) + "\n" + t[b:]

    # 4. Title and password screen.
    t = re.sub(r"<title>.*?</title>", "<title>%s - Manuscript Preview</title>" % TITLE, t, count=1)
    old_gate = re.search(r'(<div class="gate-box">\s*<h1>)(.*?)(</h1>\s*<p>)(.*?)(</p>)', t, re.S)
    if not old_gate:
        raise SystemExit("Template changed: password screen not found")
    t = t[:old_gate.start()] + old_gate.group(1) + TITLE + old_gate.group(3) + \
        "Manuscript preview.<br>Enter the password to read." + old_gate.group(5) + t[old_gate.end():]

    # 4b. The book cover (images/guided-cover*.jpg, from Heather's guided-cover.png): above the title on
    # the password screen, and full size at the top of Chapter 1. It sits inside Chapter 1 rather than as
    # its own page so chapter numbers, saved reading spots and notes don't move.
    t = t.replace('<div class="gate-box">\n<h1>',
                  '<div class="gate-box">\n<img class="gate-cover" src="/images/guided-cover-small.jpg" '
                  'width="400" height="600" alt="Guided book cover">\n<h1>', 1)
    ch1 = '<div class="chapter" id="ch1">\n<h2 class="r-title">'
    if t.count(ch1) != 1 or 'class="gate-cover"' not in t:
        raise SystemExit("Template changed: could not place the book cover")
    t = t.replace(ch1, '<div class="chapter" id="ch1">\n<div class="g-cover"><img src="/images/guided-cover.jpg" '
                  'width="800" height="1200" alt="Guided by Heather Lyn Wilson, book cover"></div>\n'
                  '<h2 class="r-title">', 1)

    # 4c. How to leave notes, for test readers (Heather, Dec 18): one line on the password screen, and a
    # tip card at the top of the reader the first time it opens on a device, until they tap Got it.
    gate_err = '<div class="gate-err" id="gateErr">Wrong password. Try again.</div>'
    if t.count(gate_err) != 1:
        raise SystemExit("Template changed: password screen error line not found")
    t = t.replace(gate_err, gate_err + '\n<p class="gate-hint">' + GATE_HINT + '</p>', 1)
    if t.count("  showNameBar();\n") != 1 or t.count("\ngateBtn.addEventListener('click'") != 1:
        raise SystemExit("Template changed: could not add the notes tip")
    t = t.replace("  showNameBar();\n", "  showNameBar();\n  showNotesTip();\n", 1)
    t = t.replace("\ngateBtn.addEventListener('click'", "\n" + NOTES_TIP_JS + "\ngateBtn.addEventListener('click'", 1)

    # 4d. Optional email on the password screen (Heather, Dec 18), so test readers can hear when the
    # book comes out. Sign-in works with it blank. It is kept on the device (gd_email) and sent with the
    # reading heartbeat, so it lands on that reader's row in admin, Who's Reading the Manuscript.
    name_in = ('<input type="text" class="gate-input" id="gateName" placeholder="Your first name" '
               'autocomplete="given-name" style="margin-bottom:10px;">')
    beat = ("    var body={pass_hash:BTS_HASH,rid:readerId(),reader:(localStorage.getItem('bts_reader')||'').trim(),\n"
            "      chapter_idx")
    checks = [name_in, "  var hash=await sha256(v);\n", "    if(nm)localStorage.setItem('bts_reader',nm);\n", beat]
    if any(t.count(s) != 1 for s in checks):
        raise SystemExit("Template changed: could not add the email field")
    t = t.replace(name_in, name_in + "\n" + GATE_EMAIL_HTML, 1)
    t = t.replace("  var hash=await sha256(v);\n", GATE_EMAIL_CHECK_JS + "  var hash=await sha256(v);\n", 1)
    t = t.replace("    if(nm)localStorage.setItem('bts_reader',nm);\n",
                  "    if(nm)localStorage.setItem('bts_reader',nm);\n    if(em)localStorage.setItem('gd_email',em);\n", 1)
    t = t.replace(beat, beat.replace("readerId(),", "readerId(),email:(localStorage.getItem('gd_email')||'').trim(),"), 1)

    # 5. Its own storage, so the two books never share a reading spot or highlights.
    n_before = len(re.findall(r"bts_", t))
    t = re.sub(r"(['\"])bts_", r"\1gd_", t)
    left = re.findall(r".{0,40}bts_.{0,20}", t)
    left = [x for x in left if "BTS_" not in x]
    if left:
        raise SystemExit("Some storage keys still say bts_: %r" % left[:5])

    # 5b. Move a reading spot saved under the old chapter layout, once per browser.
    old_restore = "function restorePosition(){\n  var saved=parseInt(localStorage.getItem('gd_chapter')||'0');"
    if t.count(old_restore) != 1:
        raise SystemExit("Template changed: restorePosition not found")
    t = t.replace(old_restore, (
        "function restorePosition(){\n"
        "  // The chapter layout changed (scripts/build_guided.py, LAYOUT): move a spot saved under the old one.\n"
        "  try{var L=localStorage.getItem('gd_layout');if(L!=='%s'){var c=localStorage.getItem('gd_chapter');"
        "if(c!==null){var s=parseInt(c)||0,k=%s.indexOf(L);"
        "%s"
        "localStorage.setItem('gd_chapter',s);}"
        "localStorage.setItem('gd_layout','%s');}}catch(e){}\n"
        "  var saved=parseInt(localStorage.getItem('gd_chapter')||'0');") % (
            LAYOUT, json.dumps([n for n, _ in LAYOUTS]),
            "".join("if(k<%d)s=(%s);" % (i, f) for i, (_, f) in enumerate(LAYOUTS)),
            LAYOUT), 1)

    # 6. Label every notes and progress call with the book.
    # Bodies: every object that carries the password also carries the book.
    t, n_body = re.subn(r"pass_hash:(BTS_HASH|passHash)\b", r"pass_hash:\1,book:'guided'", t)
    # Query strings on the two manuscript APIs.
    t, n_query = re.subn(r"(/api/manuscript-(?:notes|progress))\?pass_hash=", r"\1?book=guided&pass_hash=", t)
    # Prove it: no password-carrying object or manuscript API query is left unlabeled.
    for m in re.finditer(r"pass_hash:[A-Za-z_]+\b", t):
        if not t[m.end():m.end() + 15].startswith(",book:'guided'"):
            raise SystemExit("A manuscript API body does not say book: guided near: %r" % t[m.start() - 80:m.end() + 80])
    for m in re.finditer(r"/api/manuscript-(notes|progress)\?(?!book=guided)", t):
        raise SystemExit("A manuscript API query does not say book=guided near: %r" % t[m.start() - 40:m.end() + 80])
    if "/api/launch-kit" in t:
        raise SystemExit("Launch kit code is still in the page")

    # 7. Fonts and styles for the journal entries and red markers.
    t = t.replace("family=Inter:wght@300;400;500;600&display=swap",
                  "family=Inter:wght@300;400;500;600&family=Caveat:wght@400;600&family=Indie+Flower&display=swap", 1)
    style = (".g-red{color:#c0392b;}\n"
             ".chapter p.g-hand{font-size:1.25em;line-height:1.5;margin-bottom:6px;color:#2b3a55;}\n"
             ".chapter p.g-hand-a{font-family:'Caveat',cursive;}\n"
             ".chapter p.g-hand-b{font-family:'Indie Flower',cursive;font-size:1.1em;}\n"
             ".chapter p.g-center{text-align:center;}\n"
             ".gate{overflow-y:auto;}\n.gate-box{margin:auto;}\n"
             ".gate-cover{display:block;width:auto;height:auto;max-width:200px;max-height:34vh;"
             "margin:0 auto 18px;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,0.18);}\n"
             ".g-cover{text-align:center;margin:0 0 48px;}\n"
             ".g-cover img{display:inline-block;width:100%;max-width:420px;height:auto;border-radius:8px;"
             "box-shadow:0 6px 24px rgba(0,0,0,0.2);}\n") + NOTES_TIP_CSS
    t = t.replace("</style>", style + "</style>", 1)

    header = ("<!-- Built by scripts/build_guided.py from manuscript.html. Do not edit by hand:\n"
              "     change manuscript.html or the script and rebuild. -->\n")
    t = t.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n" + header, 1)
    return t, n_before, n_body, n_query


def main():
    args = sys.argv[1:]
    if args == ["--keep-book"]:
        cur = open(OUT, encoding="utf-8").read()
        a, b = cur.index('<main class="reader" id="reader">'), cur.index("</main>") + len("</main>")
        main_html = cur[a:b]
        chapters = chapters_from_main(main_html)
        dropped, words = [], len(text_of(main_html).split())
    elif len(args) == 1 and args[0].lower().endswith(".epub"):
        main_html, chapters, dropped, words = build_main_epub(args[0])
    elif len(args) == 1:
        main_html, chapters, dropped, words = build_main(args[0])
    else:
        raise SystemExit(__doc__)
    page, n_keys, n_body, n_query = build_page(main_html, chapters)
    open(OUT, "w", encoding="utf-8").write(page)
    print("wrote guided.html: %d chapters, %d words" % (len(chapters), words))
    print("dropped on purpose: %r" % dropped)
    print("storage keys moved to gd_: %d; API calls labeled: %d body, %d query" % (n_keys, n_body, n_query))


if __name__ == "__main__":
    main()
