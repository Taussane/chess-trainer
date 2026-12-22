// tests/lint_comments.js (node): a "// (...)" comment followed by code on the same line hides that code (it happened
// three times: a line's end cut off). Fails on any such line in app/index.html's scripts.
const fs = require('fs'), path = require('path');
const bad = [];
for (const f of ['index.html', ...fs.readdirSync(path.join(__dirname, '../app/trainer')).map(x => 'trainer/' + x)]) { const lines = fs.readFileSync(path.join(__dirname, '../app', f), 'utf8').split('\n');
// (only code, then the comment, then more code: a line that's a comment alone is fine)
lines.forEach((l, i) => {
  const j = l.indexOf('// ('); if (j < 0 || /https?:$/.test(l.slice(0, j)) || !l.slice(0, j).trim()) return;
  let d = 0, k = j + 3;
  for (; k < l.length; k++) { if (l[k] === '(') d++; else if (l[k] === ')' && --d === 0) break; }
  const rest = l.slice(k + 1).trim();
  if (d === 0 && rest && !rest.startsWith('//') && /[A-Za-z_$][\w$]*\s*[(.=]|[;{}]\s*$/.test(rest)) bad.push(`${f} ${i + 1}: …${rest.slice(0, 80)}`);
}); }
if (bad.length) { console.log('FAIL code after a comment (hidden):\n' + bad.join('\n')); process.exit(1); }
// (two tests on one port: run side by side, the first to end stops the other's server)
{ const fs = require('fs'), at = {}, twice = [];
  for (const f of fs.readdirSync(__dirname).filter(x => /\.(js|py)$/.test(x))) for (const n of new Set(fs.readFileSync(__dirname + '/' + f, 'utf8').match(/\b8[789]\d\d\b/g) || [])) { if (at[n]) twice.push(`${n}: ${at[n]}, ${f}`); at[n] = f; }
  if (twice.length) { console.log('FAIL two tests on one port:\n' + twice.join('\n')); process.exit(1); } }
console.log('no code hidden after a comment\n\nall passed');
