#!/usr/bin/env python3
"""Opening names for the app: Lichess's list of named openings (github.com/lichess-org/chess-openings, CC0), as a
compact tree of moves written into app/index.html between /*OPENINGS*/ and /*END OPENINGS*/.

  python3 scripts/openings.py path/to/chess-openings     (the folder holding a.tsv … e.tsv)

The tree: a move, '#n' when the position after it is named (n: its index in the names), then its moves in brackets.
The app walks it once, the first time it needs a name, and keys each named position by its FEN."""
import csv, json, re, sys
from pathlib import Path

src = Path(sys.argv[1])
names, idx, root = [], {}, {}
for f in sorted(src.glob('[a-e].tsv')):
    for row in csv.DictReader(open(f, encoding='utf-8'), delimiter='\t'):
        sans = [t for t in row['pgn'].split() if not re.match(r'^\d+\.', t)]
        n = root
        for m in sans:
            n = n.setdefault(m, {})
        if row['name'] not in idx:
            idx[row['name']] = len(names); names.append(row['name'])
        n['#'] = idx[row['name']]

def ser(n):
    out = []
    for m, k in n.items():
        if m == '#': continue
        s = m + (f"#{k['#']}" if '#' in k else '')
        kids = ser(k)
        out.append(s + (f'({kids})' if kids else ''))
    return ' '.join(out)

data = f'const OPENINGS = {{ names:{json.dumps(names, ensure_ascii=False, separators=(",", ":"))}, tree:{json.dumps(ser(root))} }};'
p = Path(__file__).resolve().parent.parent / 'app' / 'index.html'
import sys; sys.path.insert(0, str(Path(__file__).resolve().parent)); import appsrc
s = appsrc.read()
a, b = s.index('/*OPENINGS*/'), s.index('/*END OPENINGS*/')
appsrc.write(s[:a] + '/*OPENINGS*/' + data + s[b:])
print(f'{len(names)} names, {len(data) // 1024} KB')
