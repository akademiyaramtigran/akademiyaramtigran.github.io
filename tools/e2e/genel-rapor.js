// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Genel sorumlu — tüm alanların devam · değerlendirme · genel analiz raporları (alan süzgeciyle); bölüm sorumlusu yine yalnız kendi alanı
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
  const pad = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const day = k => { const d = new Date(); d.setDate(d.getDate() - k); return ymd(d); };
  await put('idx_staff/96000009', { no: '96000009', lvl: 'head', area: 'genel' });
  await put('teachers/HG', { id: 'HG', no: '96000009', name: 'Berpirsê Giştî', area: 'genel', isHead: true });
  await signUp('96000009@ogretmen.aat', 'Head1234');
  await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' });
  await put('teachers/T70', { id: 'T70', no: '50202603', name: 'Mamoste Piyano', area: 'muzik' });
  await put('students/S1', { no: '20202601', name: 'Rojîn Aram', area: 'tiyatro', fireId: 'S1', id: 101 });
  await put('students/S3', { no: '20202603', name: 'Jîyan Roj', area: 'muzik', fireId: 'S3', id: 103 });
  await put('classes/A1', { kind: 'area', name: '1. Sînif', area: 'tiyatro', studentNos: ['20202601'] });
  await put('classes/M1', { kind: 'area', name: 'Mûzîk 1', area: 'muzik', studentNos: ['20202603'] });
  await put('schedule/L1', { id: 11, fireId: 'L1', classId: 'A1', area: 'tiyatro', name: 'Şano 1', lessonType: 'main', day: 'Dûşem', start: '09:00', end: '10:00', teacherNo: '50202601' });
  await put('schedule/L4', { id: 14, fireId: 'L4', classId: 'M1', area: 'muzik', name: 'Piyano', lessonType: 'main', day: 'Pêncşem', start: '09:00', end: '10:00', teacherNo: '50202603' });
  const rec = o => ({ mapValue: { fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }])) } });
  const putAtt = (id, lid, cls, area, date, r) => fetch(`${FS}/attendance/${id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { endedAt: { integerValue: '1' }, lessonId: { stringValue: lid }, classId: { stringValue: cls }, area: { stringValue: area }, date: { stringValue: date }, records: rec(r) } }) }).then(r => { if (!r.ok) throw new Error('att ' + id + ' ' + r.status); });
  await putAtt('11-a', '11', 'A1', 'tiyatro', day(7), { '101': 'on' });
  await putAtt('14-a', '14', 'M1', 'muzik', day(6), { '103': 'off' });
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const c = await b.newContext({ viewport: { width: 1280, height: 900 } }); await routes(c);
  await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
  await p.getByText('Mamoste', { exact: true }).first().click();
  await p.locator('input.inp').first().fill('96000009'); await p.locator('input[type=password]').first().fill('Head1234');
  await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000);
  await p.evaluate(() => document.querySelector('.sm-it[data-key="reports"]').click()); await p.waitForTimeout(2500);
  const clk = q => p.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error('yok: ' + q); b.click(); }, q).then(() => p.waitForTimeout(900));
  const sel = (q, v) => p.evaluate(([q, v]) => { const s = document.querySelector(q); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); }, [q, v]).then(() => p.waitForTimeout(700));
  const shown = no => p.evaluate(no => !!document.querySelector('[data-rep-student="' + no + '"]'), no);
  ok('Genel sorumlu: alan seçici var (tüm alanlar), sabit etiket yok', (await p.locator('[data-rw-area]').count()) === 1 && (await p.locator('[data-rw-area-fixed]').count()) === 0);
  ok('Rapor türleri: Devam · Değerlendirme · Genel analiz', (await p.evaluate(() => [...document.querySelectorAll('[data-rw-type]')].map(e => e.dataset.rwType).join(','))) === 'devam,eval,analiz');
  await clk('[data-rw-type="devam"]'); await clk('[data-rw-who="student"]');
  const t1 = await p.evaluate(() => document.body.innerText);
  ok('Devam: tüm alanlar → Şano 1 (tiyatro) ve Piyano (müzik) dersleri ikisi de listede', t1.includes('Şano 1') && t1.includes('Piyano'), t1.slice(0, 300).replace(/\n/g, ' '));
  await sel('[data-rw-area]', 'muzik');
  const t2 = await p.evaluate(() => document.body.innerText);
  ok('Devam: Müzik seçilince yalnız müzik dersi (Piyano var, Şano 1 yok)', t2.includes('Piyano') && !t2.includes('Şano 1'));
  await sel('[data-rw-area]', 'all');
  await clk('[data-rw-type="eval"]'); await clk('[data-rw-who="student"]');
  ok('Değerlendirme raporu açılır (tüm alanlar)', (await p.locator('[data-rw-area]').count()) === 1 && errs.length === 0, errs.slice(0, 2).join('|'));
  await clk('[data-rw-type="analiz"]'); await clk('[data-rw-who="student"]');
  ok('Genel analiz raporu açılır; her iki alandan öğrenci', (await p.evaluate(() => document.body.innerText)).includes('Rojîn') && (await p.evaluate(() => document.body.innerText)).includes('Jîyan'));
  await clk('[data-rw-sect="lists"]');
  ok('Listeler: Lîsteya xwendekaran + mamosteyan (genel sorumlu)', (await p.evaluate(() => [...document.querySelectorAll('[data-rw-type]')].map(e => e.dataset.rwType).join(','))) === 'list,tlist');
  await clk('[data-rw-type="list"]');
  const ls1 = await p.evaluate(() => document.body.innerText);
  ok('Öğrenci listesi: tüm alanlar (Rojîn tiyatro + Jîyan müzik)', ls1.includes('Rojîn') && ls1.includes('Jîyan'));
  await clk('[data-rw-type="tlist"]');
  const ls2 = await p.evaluate(() => document.body.innerText);
  ok('Öğretmen listesi: tüm alanların öğretmenleri (Şano + Piyano)', ls2.includes('Mamoste Şano') && ls2.includes('Mamoste Piyano'));
  await sel('[data-rw-area]', 'muzik');
  const ls3 = await p.evaluate(() => document.body.innerText);
  ok('Alan seçilince öğretmen listesi süzülür (yalnız müzik)', ls3.includes('Mamoste Piyano') && !ls3.includes('Mamoste Şano'));
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
