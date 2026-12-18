#!/usr/bin/env python3
"""The openings' order by popularity, shipped with the app: the file saved from Import (the beta, ?poptool, Fetch all,
then Save the file) written into app/index.html between /*OPENINGS_POP*/ and /*END OPENINGS_POP*/.

  python3 scripts/openings_pop.py path/to/openings-popularity.json

Each position before an opening's move (its first four FEN fields) with, for each of the list's moves there, how many
games on Lichess (every level, blitz to classical) played it."""
import json, sys
from pathlib import Path

d = json.load(open(sys.argv[1], encoding='utf-8'))
d = {k: {m: int(n) for m, n in v.items() if int(n)} for k, v in d.items() if isinstance(v, dict)}   # (a move never played: left out, 0)
data = 'const OPENINGS_POP = ' + json.dumps(d, separators=(',', ':')) + ';'
p = Path(__file__).resolve().parent.parent / 'app' / 'index.html'
import sys; sys.path.insert(0, str(Path(__file__).resolve().parent)); import appsrc
s = appsrc.read()
a, b = s.index('/*OPENINGS_POP*/'), s.index('/*END OPENINGS_POP*/')
appsrc.write(s[:a] + '/*OPENINGS_POP*/' + data + s[b:])
print(f'{len(d)} positions, {len(data) // 1024} KB')
