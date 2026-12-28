// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Öğrenci İşleri → Ders: aynı ad + alan + tür + sınıf iki ders olarak kayıtlıysa "Dubare dersler" kutusu çıkar; Yek bike → tek ders, öğretmenler birleşir, program kayıtları taşınır
const { chromium } = require('playwright-core');
const fs = require('fs');
const FBV = require('firebase/package.json').version;
const P = 'aram2026-a9fd7';
const NM = require('path').dirname(require.resolve('firebase/package.json')) + '/../';
const FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const H = { 'Content-Type': 'application/json', 'Authorization': 'Bearer owner' };
const val = v => v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
const put = (path, obj) => fetch(`${FS}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, val(v)])) }) }).then(r => { if (!r.ok) throw new Error('seed ' + path + ' ' + r.status); });
const list = col => fetch(`${FS}/${col}?pageSize=100`, { headers: H }).then(r => r.json()).then(j => j.documents || []);
const signUp = (email, password) => fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }).then(r => r.json());
const LOCAL = { 'react.production.min.js': 'react/umd/react.production.min.js', 'react-dom.production.min.js': 'react-dom/umd/react-dom.production.min.js', 'babel.min.js': '@babel/standalone/babel.min.js' };
async function routes(ctx) {
  // Servis çalışanı kayıt edilmez: SW'nin kendi istekleri Playwright yönlendirmesine takılmaz (CDN yerine yerel dosya sunulur) — testler zamanlamadan etkilenmez
  await ctx.addInitScript(() => { try { if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {}); } catch (_) {} });
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, route => {
    const u = route.request().url();
    const m = u.match(/gstatic\.com\/firebasejs\/([\d.]+)\/(firebase-[a-z-]+\.js)$/);
    if (m) {
      if (m[1] !== FBV) return route.fulfill({ contentType: 'application/javascript', body: `export * from "https://www.gstatic.com/firebasejs/${FBV}/${m[2]}";` });
      return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(NM + 'firebase/' + m[2]) });
    }
    const f = Object.keys(LOCAL).find(k => u.endsWith('/' + k));
    if (f) return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(NM + LOCAL[f]) });
    return route.abort();
  });
}
(async () => {
  const fv = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, v]) => [k, v.stringValue !== undefined ? v.stringValue : v.arrayValue ? (v.arrayValue.values || []).map(x => x.stringValue) : v.integerValue !== undefined ? v.integerValue : v.booleanValue]));
  await put('idx_staff/98202601', { no: '98202601', lvl: 'registrar' }); await put('teachers/TR', { id: 'TR', no: '98202601', name: 'Karûbar', isRegistrar: true, area: 'genel' }); await signUp('98202601@ogretmen.aat', 'Reg12345');
  await put('teachers/TA', { id: 'TA', no: '50202601', name: 'Mamoste Yek', area: 'tiyatro' });
  await put('teachers/TB', { id: 'TB', no: '50202602', name: 'Mamoste Du', area: 'tiyatro' });
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: [], teacherNos: [] });
  await put('lessons/D1', { name: 'Deng û Laş', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202601'], teacherNames: ['Mamoste Yek'] });
  await put('lessons/D2', { name: 'deng û laş ', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202602'], teacherNames: ['Mamoste Du'] });
  await put('lessons/D3', { name: 'Şan', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202601'], teacherNames: ['Mamoste Yek'] });
  await put('schedule/L1', { id: 11, fireId: 'L1', classId: 'C1', area: 'tiyatro', name: 'Deng û Laş', lessonType: 'main', day: 'Dûşem', start: '09:00', end: '10:00', teacherNo: '50202601', lessonDefId: 'D1' });
  await put('schedule/L2', { id: 12, fireId: 'L2', classId: 'C1', area: 'tiyatro', name: 'deng û laş ', lessonType: 'main', day: 'Sêşem', start: '09:00', end: '10:00', teacherNo: '50202602', lessonDefId: 'D2' });
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await routes(c);
  await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
  await p.getByText('Mamoste', { exact: true }).first().click();
  await p.locator('input.inp').first().fill('98202601'); await p.locator('input[type=password]').first().fill('Reg12345');
  await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000);
  await p.evaluate(() => document.querySelector('.pano-tile[data-key="dersler"],.sm-it[data-key="dersler"]').click()); await p.waitForTimeout(1500);
  ok('Dubare dersler kutusu: yalnız 1 grup (Deng û Laş ×2); Şan tek', (await p.locator('[data-lesson-dups="1"]').count()) === 1 && (await p.locator('[data-lesson-dup]').count()) === 1);
  await p.evaluate(() => document.querySelector('[data-lesson-merge]').click()); await p.waitForTimeout(3000);
  const les = (await list('lessons')).map(d => ({ id: d.name.split('/').pop(), ...fv(d) }));
  const sch = Object.fromEntries((await list('schedule')).map(d => [d.name.split('/').pop(), fv(d)]));
  ok('Birleşti: 2 ders kaldı (Deng û Laş + Şan); kutu kayboldu', les.length === 2 && (await p.locator('[data-lesson-dups]').count()) === 0, JSON.stringify(les.map(l => l.name)));
  const keep = les.find(l => /deng/i.test(l.name));
  ok('Kalan derste iki öğretmen; iki program kaydı da ona bağlı, öğretmenler güncel', keep && keep.teacherNos.length === 2 && sch.L1.lessonDefId === keep.id && sch.L2.lessonDefId === keep.id && String(sch.L1.teacherNos).includes('50202602'), JSON.stringify(sch.L1.teacherNos));
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
