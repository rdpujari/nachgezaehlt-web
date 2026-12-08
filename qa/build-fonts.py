# Builds the two shipped fonts (WOFF2).
#   python qa/build-fonts.py <folder with "Archivo[wdth,wght].ttf" and schibsted-nz.woff (or .woff2)> <output folder>
# Needs fontTools and brotli.
# Archivo (full OFL download, Omnibus-Type) is pinned to wdth 88 with wght 500-700 kept variable, subset to the
# characters the site uses (Basic Latin, Latin-1, every other character found in site/ text files), and renamed
# "Archivo NZ" because it is a modified version (OFL 1.1; the licence declares no Reserved Font Name).
# Schibsted NZ is the stage's renamed Schibsted Grotesk (tnum patched to digits), only recompressed.
# Licences: site/fonts/OFL-*.txt.
import os
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

src, out = sys.argv[1], sys.argv[2]
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site")

# characters actually used on the site, in every text file (German and English)
chars = set(chr(c) for c in range(0x20, 0x7F)) | set(chr(c) for c in range(0xA0, 0x100))
chars |= set("\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2026\u20ac\u2192\u00d7\u2212\u2248\u00b7")
for root, _, files in os.walk(site):
    for fn in files:
        if fn.endswith((".html", ".css", ".js", ".json", ".svg", ".txt", ".mjs")) and not fn.startswith("OFL"):
            with open(os.path.join(root, fn), encoding="utf-8", errors="ignore") as fh:
                chars |= set(ch for ch in fh.read() if ord(ch) > 0x20 and ord(ch) != 0xFEFF)

f = TTFont(os.path.join(src, "Archivo[wdth,wght].ttf"))
g = instancer.instantiateVariableFont(f, {"wdth": 88, "wght": (500, 700)})
opts = subset.Options()
opts.layout_features = ["kern", "liga", "ccmp", "locl", "case", "tnum", "lnum", "pnum", "mark", "mkmk"]
opts.name_IDs = ["*"]
opts.notdef_outline = True
opts.glyph_names = False
sub = subset.Subsetter(opts)
sub.populate(unicodes=[ord(c) for c in chars])
sub.subset(g)
cmap = g.getBestCmap()
missing = sorted(c for c in chars if ord(c) not in cmap and ord(c) < 0x3000 and c.isprintable())
print("not in Archivo (falls back):", ascii("".join(missing)) if missing else "none")
for rec in g["name"].names:
    if rec.nameID in (0, 13, 14):
        continue  # copyright and licence records keep the original authors' wording
    s = rec.toUnicode()
    s2 = s.replace("Archivo", "ArchivoNZ" if rec.nameID in (6, 20, 21) or "-" in s and " " not in s else "Archivo NZ")
    if s2 != s:
        rec.string = s2
g.flavor = "woff2"
g.save(os.path.join(out, "archivo-nz.woff2"))
h = None
for n in ("schibsted-nz.woff", "schibsted-nz.woff2"):
    if os.path.exists(os.path.join(src, n)):
        h = TTFont(os.path.join(src, n)); break
if h is not None:
    h.flavor = "woff2"
    h.save(os.path.join(out, "schibsted-nz.woff2"))
for n in ("archivo-nz.woff2", "schibsted-nz.woff2"):
    if os.path.exists(os.path.join(out, n)):
        print(n, os.path.getsize(os.path.join(out, n)))

