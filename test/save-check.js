// Save checks (no browser): node test/save-check.js   (from the repo folder)
// A save that can't be read must never cost the player the good backup.
const fs = require('fs'), path = require('path');
let s = {}; global.window = global;
global.localStorage = { getItem: k => k in s ? s[k] : null, setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; } };
eval(fs.readFileSync(path.join(__dirname, '../js/save.js'), 'utf8'));
const K = 'ml.hh.save', B = K + '.bak', X = K + '.broken';
const open = () => ML.save.create({ game: 'hh', version: 1, check: d => Array.isArray(d.plants) });
const env = (n, v) => JSON.stringify({ v: v || 1, game: 'hh', savedAt: 5, data: { plants: [], n } });
const n = k => { try { return JSON.parse(s[k]).data.n; } catch (e) { return s[k]; } };
let bad = 0, count = 0; const ok = (c, m) => { count++; if (!c) { bad++; console.log('FAIL', m); } };
for (const junk of ['{"v":1,"game":"hh","data":{"pla', 'null', '[]', 'garbage', '{"v":1,"game":"mt","data":{}}', '{"v":1,"game":"hh","data":null}', '{"v":1,"game":"hh","data":{"plants":7}}', '{"v":0,"game":"hh","data":{"plants":[]}}']) {
  s = { [K]: junk, [B]: env(1) };
  let st = open(), r = st.load();
  ok(r.status === 'recovered' && r.data.n === 1, 'recovers: ' + junk);
  ok(n(B) === 1 && s[X] === junk, 'backup kept, broken set aside: ' + junk);
  ok(open().load().status === 'recovered', 'still recovers on a second load: ' + junk);
  ok(st.write({ plants: [], n: 2 }) && n(K) === 2 && n(B) === 1, 'first write leaves the backup: ' + junk);
  st.write({ plants: [], n: 3 }); ok(n(K) === 3 && n(B) === 2, 'then backups roll on: ' + junk);
  s = { [K]: junk }; st = open(); ok(st.load().status === 'corrupt' && !(B in s) && s[X] === junk, 'no backup: corrupt: ' + junk);
  s = { [K]: junk, [B]: junk }; ok(open().load().status === 'corrupt', 'both broken: ' + junk);
  s = {}; st = open(); st.load(); st.write({ plants: [], n: 1 }); st.write({ plants: [], n: 2 }); s[K] = junk;
  st.write({ plants: [], n: 3 }); ok(n(K) === 3 && n(B) === 2, 'broken mid-play: ' + junk + n(B));
}
s = { [K]: env(9, 2), [B]: env(1) }; { const st = open(); ok(st.load().status === 'newer' && !st.write({ plants: [] }) && n(K) === 9 && n(B) === 1, 'newer save left alone'); }
s = { [K]: env(1) }; { const st = open(); ok(st.load().status === 'ok', 'plain load'); st.write({ plants: [], n: 2 }); ok(n(B) === 1, 'plain backup'); s[K] = env(7); st.write({ plants: [], n: 3 }); ok(n(B) === 7, 'other tab backed up'); }
(async () => {
  const st = open(); const c = await st.toCode({ plants: [], n: 4 });
  ok((await st.fromCode(c)).data.n === 4, 'code round trip');
  ok(await st.fromCode(await st.toCode({ no: 1 })).then(() => false, e => /care card/.test(e.message)), 'code with pieces missing refused');
  console.log(bad ? bad + ' FAILURES' : 'ALL OK (' + count + ')'); process.exitCode = bad ? 1 : 0;
})();
