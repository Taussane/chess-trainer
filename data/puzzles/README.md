# Puzzles: the search (2 January 2027)
scan.py SHARD 2 MINUTES: positions of the master games where one move is good (106 of 1,179 games done: 0.jsonl, 1.jsonl).
rule.py: the rules (first move: others a Mistake or worse; then an Inaccuracy or worse; not below -1.5). make.py SHARD: each
move confirmed by a deeper search and the app's engine, every legal move graded (p0.txt, p1.txt; 42 of 81 looked at).
pack.py 30: writes puzzles-test.json. Paths are the workspace's (/home/claude/work/puz): change them to go on.
