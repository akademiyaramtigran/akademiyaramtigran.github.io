// Ödev süresi bitince öğretmene toplu özet bildirimi testi (firebase-admin taklit edilir).
// Çalıştırma: NODE_PATH=functions/node_modules node tools/odev-ozet-bildirim-testi.js
const Module = require('module'); const path = require('path'); const sent = [];
const FN = path.join(__dirname, '..', 'functions') + '/';
const now = Date.now();
const T = ms => ({ toMillis: () => ms, toDate: () => new Date(ms) });
const store = {
  classPosts: {
    A: { type: 'odev', title: 'Monolog', teacherNo: '11', classId: 'C1', dueAt: new Date(now - 3600e3) },                                   // süresi doldu, sınıf 4 kişi, 3 teslim
    B: { type: 'odev', title: 'Gelecek', teacherNo: '11', classId: 'C1', dueAt: new Date(now + 3600e3) },                                   // süresi dolmadı
    C: { type: 'odev', title: 'Özel', teacherNo: '12', classId: 'C1', studentNos: ['s1', 's2'], dueAt: new Date(now - 7200e3) },             // 2 kişiye özel, 1 teslim
    D: { type: 'odev', title: 'Eski', teacherNo: '11', classId: 'C1', dueAt: new Date(now - 3600e3), summarySent: true },                    // zaten gönderildi
    E: { type: 'belge', title: 'Belge', teacherNo: '11', classId: 'C1', dueAt: new Date(now - 3600e3) },                                    // ödev değil
    F: { type: 'odev', title: 'Çok eski', teacherNo: '11', classId: 'C1', dueAt: new Date(now - 10 * 86400e3) },                            // 7 günden eski
  },
  classes: { C1: { studentNos: ['s1', 's2', 's3', 's4'] } },
  classPostSubs: { A_s1: { postId: 'A', studentNo: 's1' }, A_s2: { postId: 'A', studentNo: 's2' }, A_s3: { postId: 'A', studentNo: 's3' }, C_s1: { postId: 'C', studentNo: 's1' } },
};
const tokens = [{ id: 'tTR', d: { app: 'aat', no: '11', role: 'teacher', lang: 'tr' } }, { id: 'tKU', d: { app: 'aat', no: '12', role: 'head', lang: 'ku' } }, { id: 'tOther', d: { app: 'aat', no: '99', role: 'teacher', lang: 'tr' } }];
const ms = v => (v && v.getTime ? v.getTime() : v);
const mkDoc = (col, id) => ({ id, ref: { _c: col, _id: id, update: async (u) => { Object.assign(store[col][id], Object.fromEntries(Object.entries(u).filter(([k]) => !k.includes('.')))); } },
  data: () => store[col][id], get: k => (store[col][id] || {})[k], exists: !!store[col][id] });
const query = (col, filters = []) => ({
  where(f, o, v) { return query(col, [...filters, [f, o, v]]); },
  async get() {
    let ids = Object.keys(store[col] || {}).filter(id => filters.every(([f, o, v]) => { const x = ms(store[col][id][f]); const y = ms(v); return o === '==' ? x === y : o === '>=' ? x >= y : o === '<=' ? x <= y : o === 'in' ? v.includes(x) : true; }));
    if (col === 'pushTokens') return { docs: tokens.filter(t => filters.every(([f, o, v]) => o === '==' ? t.d[f] === v : v.includes(t.d[f]))).map(t => ({ id: t.id, get: k => t.d[k], ref: {} })), empty: false };
    return { docs: ids.map(id => mkDoc(col, id)), empty: !ids.length };
  },
  doc: id => ({ get: async () => mkDoc(col, id), ref: mkDoc(col, id).ref }),
});
const fakeDb = { collection: c => c === 'pushTokens' ? query('pushTokens') : Object.assign(query(c), { doc: id => ({ get: async () => mkDoc(c, id) }) }),
  runTransaction: async fn => fn({ get: async ref => mkDoc(ref._c, ref._id), update: (ref, u) => Object.assign(store[ref._c][ref._id], u) }), batch: () => ({ delete() {}, commit: async () => {} }) };
const FV = { serverTimestamp: () => 1, delete: () => 1 };
const fakeAdmin = { apps: [1], initializeApp() {}, firestore: Object.assign(() => fakeDb, { FieldValue: FV, FieldPath: class {} }), messaging: () => ({ sendEachForMulticast: async m => { sent.push(m); return { responses: m.tokens.map(() => ({})) }; } }), auth: () => ({}) };
const orig = Module._load; Module._load = function (req) { if (req === 'firebase-admin') return fakeAdmin; if (req === 'firebase-admin/firestore') return { FieldValue: FV, FieldPath: class {}, getFirestore: () => fakeDb }; return orig.apply(this, arguments); };
const m = require(FN + 'index.js');
(async () => {
  await (m.hwSummarySweep.run ? m.hwSummarySweep.run({}) : m.hwSummarySweep({}));
  const out = sent.map(x => x.tokens.join('+') + ' | ' + x.data.title + ' | ' + x.data.body);
  await (m.hwSummarySweep.run ? m.hwSummarySweep.run({}) : m.hwSummarySweep({}));   // ikinci tarama: çift bildirim olmamalı
  const ok = out.length === 2 && out.some(l => l.startsWith('tTR') && l.includes('Monolog') && l.includes('3 kişi teslim etti') && l.includes('1 kişi etmedi'))
    && out.some(l => l.startsWith('tKU') && l.includes('Özel') && l.includes('1 teslîm kirin') && l.includes('1 teslîm nekirin'))
    && sent.length === 2 && store.classPosts.A.summarySent === true && store.classPosts.B.summarySent !== true && store.classPosts.F.summarySent !== true && store.classPosts.E.summarySent !== true;
  console.log((ok ? '✅' : '❌') + ' Ödev özet bildirimi: süresi dolan ödevler için öğretmene "X teslim, Y etmedi" (kendi dilinde); gelecek / eski / belge / gönderilmiş atlanır; ikinci taramada tekrar gitmez', JSON.stringify(out));
  process.exit(ok ? 0 : 1);
})();
