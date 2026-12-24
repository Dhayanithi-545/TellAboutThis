"""Locate HSN codes in the CGST rate notification text (research/verification-notes/gov-texts).
Usage: python -I scripts/industry/gazette_lookup.py 8418 8450 ...
Prints the schedule (by line range) and the surrounding lines for each hit, to support manual verification."""
import os, re, sys
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
P = os.path.join(REPO, "research", "verification-notes", "gov-texts", "cgst-rate-notification-9-2025.txt")
L = open(P, encoding="utf-8", errors="replace").read().split(chr(10))
def bounds():
    b = []
    for i, l in enumerate(L):
        m = re.search(r"Schedule (I|II|III|IV|V|VI|VII)\s*\S?\s*([\d.]+)\s*%", l)
        if m and i > 55: b.append((i, m.group(1), m.group(2)))
    return b
B = bounds()
def sched(i):
    s = None
    for (j, n, r) in B:
        if i >= j: s = (n, r)
    return s
if __name__ == "__main__":
    ctx = int(os.environ.get("CTX", "2"))
    for h in sys.argv[1:]:
        pat = re.compile(r"(?<![\d])" + r"\s?".join(h.replace(" ", "")) + r"(?![\d])")
        hits = [i for i, l in enumerate(L) if pat.search(l)]
        print(f"##### {h}: {len(hits)} hits")
        for i in hits[:8]:
            s = sched(i)
            print(f"--- line {i+1} Sch {s[0]} ({s[1]}% CGST)")
            for k in range(max(0, i-ctx), min(len(L), i+ctx+1)):
                print(("> " if k == i else "  ") + L[k].strip()[:150])
