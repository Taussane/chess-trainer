#!/usr/bin/env python3
# The beta's guides: the guides branch (guides-noplan: the guides as they go live with the beta) built, its pages
# copied under beta/ (beta/learn/, beta/fr/guides/, …), not indexed; the beta's Guide link opens them. Run it again
# when that branch changes; gone (with beta/learn/ and the others) when the branch is merged.
#   python3 scripts/beta-guides.py
import pathlib, shutil, subprocess, tempfile
root = pathlib.Path(__file__).resolve().parent.parent
DIRS = ['learn', 'fr/guides', 'de/anleitungen', 'es/guias', 'it/guide']
with tempfile.TemporaryDirectory() as t:
    wt = pathlib.Path(t) / 'g'
    subprocess.run(['git', 'worktree', 'add', '-q', '--detach', str(wt), 'origin/guides-noplan'], cwd=root, check=True)
    try:
        subprocess.run(['python3', 'scripts/build-site.py'], cwd=wt, check=True, stdout=subprocess.DEVNULL)
        for d in DIRS:
            dst = root / 'beta' / d
            if dst.exists(): shutil.rmtree(dst)
            shutil.copytree(wt / d, dst)
            for f in dst.rglob('*.html'):
                s = f.read_text()
                if 'name="robots"' not in s: s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">', 1)
                f.write_text(s)
        (root / 'beta' / 'icons').mkdir(exist_ok=True); shutil.copy(wt / 'icons' / 'icon.svg', root / 'beta' / 'icons' / 'icon.svg')
    finally:
        subprocess.run(['git', 'worktree', 'remove', '--force', str(wt)], cwd=root, check=True)
print('beta guides copied from guides-noplan:', ', '.join('beta/' + d for d in DIRS))
