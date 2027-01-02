# The app's source: app/index.html holds the code; its data blocks (between /*NAME*/ and /*END NAME*/) are kept in
# app/data/NAME.txt, so the code stays small to read and search. read() gives the whole page (what build-site.py
# publishes, what the scripts that rewrite a block work on); write() puts a whole page back: the blocks into their
# files, the code into app/index.html. The Opening trainer's code is in app/trainer/*.js (PARTS), put in place the same
# way. Same in scripts/appsrc.js.
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
APP, DIR = ROOT / 'app' / 'index.html', ROOT / 'app' / 'data'
BLOCKS = ['PIECE_CSS', 'SF_EVAL', 'POOLS', 'GAME_INFO', 'GAME_MOVES', 'STARTERS', 'DAILY', 'OPENINGS_POP', 'REPERTOIRE', 'OPENINGS']

PARTS = ['trainer/lines', 'trainer/games', 'trainer/study', 'trainer/openings', 'trainer/import', 'picture', 'puzzles']

def read():
    s = APP.read_text(encoding='utf-8')
    for n in PARTS:
        a, e = '/*PART %s*/' % n, '/*END PART %s*/' % n
        assert s.count(a + e) == 1, 'part %s not found empty in app/index.html' % n
        s = s.replace(a + e, a + '\n' + (APP.parent / (n + '.js')).read_text(encoding='utf-8') + e)
    for n in BLOCKS:
        a, e = '/*%s*/' % n, '/*END %s*/' % n
        assert s.count(a + e) == 1, 'block %s not found empty in app/index.html' % n
        s = s.replace(a + e, a + (DIR / (n + '.txt')).read_text(encoding='utf-8') + e)
    return s

def write(s):
    DIR.mkdir(exist_ok=True)
    for n in BLOCKS:
        a, e = '/*%s*/' % n, '/*END %s*/' % n
        i, j = s.index(a) + len(a), s.index(e)
        (DIR / (n + '.txt')).write_text(s[i:j], encoding='utf-8')
        s = s[:i] + s[j:]
    for n in PARTS:
        a, e = '/*PART %s*/' % n, '/*END PART %s*/' % n
        i, j = s.index(a) + len(a), s.index(e)
        (APP.parent / (n + '.js')).write_text(s[i + 1:j], encoding='utf-8')
        s = s[:i] + s[j:]
    APP.write_text(s, encoding='utf-8')
