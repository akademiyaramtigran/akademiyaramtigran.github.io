// Birim testi: atölye sınıfına kayıtlı (yalnız atölye) öğrenci, genel / alan derslerinin yoklama listesinde çıkmaz; atölye dersinde çıkar.
const fs = require('fs'); const src = fs.readFileSync(__dirname + '/../app/index.html', 'utf8');
const grab = n => { const m = src.match(new RegExp('(?:function ' + n + '\\([\\s\\S]*?\\n\\}|const ' + n + '=[^\\n]*\\n)')); if (!m) throw new Error('bulunamadı: ' + n); return m[0]; };
const code = [grab('inClass'), grab('isWsClass'), grab('wsOnlyNos'), grab('lessonRoster')].join('\n') + '\nreturn {lessonRoster};';
const { lessonRoster } = new Function(code)();
let fail = 0; const ok = (n, c) => { console.log((c ? '✅ ' : '❌ ') + n); if (!c) fail++; };
const S = [{ no: '1', name: 'Rızan Tarhan', area: 'wêje' }, { no: '2', name: 'Rızan Tarhan', area: 'sinema' }, { no: '3', name: 'Dilan', area: 'wêje' }];
const docs = [{ id: 'G', kind: 'general', area: 'genel', studentNos: ['1', '2', '3'] }, { id: 'W', kind: 'workshop', studentNos: ['2'] }, { id: 'A', kind: 'area', area: 'wêje', studentNos: ['1', '3'] }];
const nos = r => r.map(s => s.no).join(',');
ok('Genel sınıf dersinde atölye öğrencisi (kopya kayıt) yok', nos(lessonRoster({ classId: 'G' }, S, docs)) === '1,3');
ok('Sınıfsız genel derste de yok', nos(lessonRoster({ area: 'genel' }, S, docs)) === '1,3');
ok('Alan dersinde yok', nos(lessonRoster({ area: 'sinema' }, S, docs)) === '');
ok('Alan sınıfı dersi değişmedi', nos(lessonRoster({ classId: 'A' }, S, docs)) === '1,3');
ok('Atölye dersinde atölye öğrencisi var', nos(lessonRoster({ classId: 'W' }, S, docs)) === '2');
process.exit(fail ? 1 : 0);
