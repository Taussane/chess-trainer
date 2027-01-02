// The app's source, as scripts/appsrc.py: read() the whole page (app/index.html with its data blocks from app/data),
// write(page) the blocks back into their files and the code into app/index.html.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), APP = path.join(ROOT, 'app/index.html'), DIR = path.join(ROOT, 'app/data');
const BLOCKS = ['PIECE_CSS', 'SF_EVAL', 'POOLS', 'GAME_INFO', 'GAME_MOVES', 'STARTERS', 'DAILY', 'OPENINGS_POP', 'REPERTOIRE', 'OPENINGS'];
const PARTS = ['trainer/lines', 'trainer/games', 'trainer/study', 'trainer/openings', 'trainer/import', 'picture', 'puzzles'];   // (the Opening trainer's code, app/trainer/*.js)
function read(){
  let s = fs.readFileSync(APP, 'utf8');
  for(const n of PARTS){ const a = `/*PART ${n}*/`, e = `/*END PART ${n}*/`;
    if(s.split(a + e).length !== 2) throw new Error(`part ${n} not found empty in app/index.html`);
    s = s.split(a + e).join(a + '\n' + fs.readFileSync(path.join(ROOT, 'app', n + '.js'), 'utf8') + e); }
  for(const n of BLOCKS){ const a = `/*${n}*/`, e = `/*END ${n}*/`;
    if(s.split(a + e).length !== 2) throw new Error(`block ${n} not found empty in app/index.html`);
    const t = fs.readFileSync(path.join(DIR, n + '.txt'), 'utf8'); s = s.split(a + e).join(a + t + e); }
  return s;
}
function write(s){
  fs.mkdirSync(DIR, { recursive:true });
  for(const n of BLOCKS){ const a = `/*${n}*/`, e = `/*END ${n}*/`, i = s.indexOf(a) + a.length, j = s.indexOf(e);
    fs.writeFileSync(path.join(DIR, n + '.txt'), s.slice(i, j)); s = s.slice(0, i) + s.slice(j); }
  for(const n of PARTS){ const a = `/*PART ${n}*/`, e = `/*END PART ${n}*/`, i = s.indexOf(a) + a.length, j = s.indexOf(e);
    fs.writeFileSync(path.join(ROOT, 'app', n + '.js'), s.slice(i + 1, j)); s = s.slice(0, i) + s.slice(j); }
  fs.writeFileSync(APP, s);
}
module.exports = { read, write, BLOCKS, PARTS };
