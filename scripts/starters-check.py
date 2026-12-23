#!/usr/bin/env python3
"""scripts/starters-check.py FILE.json: a new rep-starters.json against the site's, before it goes in (needs `pip install
chess`, and lichess.org reachable for his studies). Three things: each opening's lines (Core / Solid / Advanced: aim 7-8 /
15 / 22-23), their length and those ending by move 5; the replies people play (3% of the opening's games or more) that
no line has: each should be a real mistake (over 0.8 of a pawn), a good one missing is a bug; his studies (Scotch,
Caro-Kann, Slav): the same move of his, and his replies covered."""
import collections, gzip, io, json, pathlib, sys, urllib.request
import chess, chess.pgn
R = pathlib.Path(__file__).resolve().parent.parent
N = json.load(open(sys.argv[1]))['lines']; O = json.load(open(R / 'rep-starters.json'))['lines']
F = json.loads(gzip.open(R / 'tests/data/lichess-figures.json.gz').read())['stpop']
K = lambda b: ' '.join(b.fen().split()[:4])
fig = lambda b: F.get(' '.join(b.fen(en_passant='fen').split()[:4])) or F.get(K(b)) or []
mv = lambda l: (len(l.split()) + 1) // 2
def at(sans):
    b = chess.Board()
    for m in sans: b.push_san(m)
    return b
def tree(v):
    T, P, on = collections.defaultdict(list), {}, set()
    for l, _ in v['l']:
        b, s = chess.Board(), l.split()
        for i, m in enumerate(s):
            k = K(b); on.add(k); P.setdefault(k, s[:i])
            if m not in T[k]: T[k].append(m)
            b.push_san(m)
        on.add(K(b))
    return T, P, on
sizes = lambda v: [len(x) for x in v['lv']] + [len(v['l'])]
print('OPENING, lines on the site > new, average length, ending by move 5, seconds')
for k, v in N.items():
    ln, lo = [[mv(l) for l, _ in x['l']] for x in (v, O[k])]
    print(f"{k[-34:]:35}{sizes(O[k])} > {sizes(v)}  {sum(lo)/len(lo):.1f} > {sum(ln)/len(ln):.1f}  {sum(x <= 5 for x in lo)} > {sum(x <= 5 for x in ln)}  {(v.get('t') or ['?'])[0]}")
def left_out(X):
    out = []
    for key, v in X.items():
        side, base = key[0] == 'w', key[2:].split(); T, P, on = tree(v)
        for k, p in P.items():
            b = at(p)
            if len(p) < len(base) or b.turn == side or not fig(b): continue
            r, c = 1, chess.Board()
            for i, m in enumerate(p):
                if i >= len(base) and c.turn != side:
                    g = fig(c); t = sum(x[1] for x in g); r *= next((x[1] for x in g if x[0] == m), 0) / t if t else 0
                c.push_san(m)
            t = sum(x[1] for x in fig(b))
            for m, n in fig(b):
                if m in T[k]: continue
                b.push_san(m); has = K(b) in on; b.pop()
                if not has and r * n / t >= .03: out.append((round(100 * r * n / t, 1), key, ' '.join(p), m))
    return sorted(out, reverse=True)
new = left_out(N); print(f'\nCOMMON REPLIES LEFT OUT: {len(left_out(O))} on the site, {len(new)} new'); [print('  ', *x) for x in new[:40]]
print('\nHIS STUDIES')
for name, sid, key in (('Scotch', 'ynIzoTxW', 'w|e4 e5 Nf3 Nc6 d4'), ('Caro-Kann', 'jrJsbfGa', 'b|e4 c6'), ('Slav', 'EE3XFPUE', 'b|d4 d5 c4 c6')):
    try: t = io.StringIO(urllib.request.urlopen(f'https://lichess.org/api/study/{sid}.pgn', timeout=20).read().decode())
    except Exception as e: print(name, 'not reached:', e); continue
    G = collections.defaultdict(list)
    def walk(n, b):
        for v in n.variations:
            s = b.san(v.move)
            if not v.nags & {2, 4, 6} and s not in G[K(b)]: G[K(b)].append(s)
            b.push(v.move); walk(v, b); b.pop()
    while (g := chess.pgn.read_game(t)): walk(g, g.board())
    T, P, on = tree(N[key]); side = key[0] == 'w'; same, diff, cov, tot, seen, todo = 0, [], 0, 0, set(), [key[2:].split()]
    while todo:
        p = todo.pop(); b = at(p); k = K(b)
        if k in seen: continue
        seen.add(k); ms = G.get(k, [])
        if ms and T.get(k):
            if b.turn == side:
                if T[k][0] in ms: same += 1
                else: diff.append(f"{' '.join(p)}: his {'/'.join(ms)}, new {T[k][0]}")
            else: tot += len(ms); cov += sum(m in T[k] for m in ms)
        todo += [p + [m] for m in ms]
    print(f'{name}: the same move {same} of {same + len(diff)}, his replies covered {cov} of {tot}'); [print('  ', d) for d in diff]
