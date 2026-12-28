// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Gün düzenleme — sorumlu programda tarih seçer; o günün dersleri için yoklama düzelt / izin ekle / öğretmen değiştir; yetki: kendi bölümünün dersleri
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
  const get = path => fetch(`${FS}/${path}`, { headers: H }).then(r => r.json());
  const todayKu = ['Yekşem', 'Dûşem', 'Sêşem', 'Çarşem', 'Pêncşem', 'Înî', 'Şemî'][new Date().getDay()];
  await put('idx_staff/96202611', { no: '96202611', lvl: 'head', area: 'tiyatro' }); await put('teachers/TH', { id: 'TH', no: '96202611', name: 'Berpirsa Şanoyê', isHead: true, area: 'tiyatro' }); await signUp('96202611@ogretmen.aat', 'Head1234');
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' }); await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' }); await signUp('50202601@ogretmen.aat', 'Tea12345');
  for (const [k, no, nm, id] of [['S1', '20202601', 'Rojîn Aram', 101], ['S2', '20202602', 'Azad Can', 102]]) { await put('idx_students/' + no, { no, area: 'tiyatro' }); await put('students/' + k, { no, name: nm, area: 'tiyatro', fireId: k, id }); await signUp(no + '@ogrenci.aat', 'Stu12345'); }
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: ['20202601', '20202602'], teacherNos: [] });
  await put('schedule/LA', { id: 'LA', fireId: 'LA', area: 'tiyatro', classId: 'C1', name: 'Şano A', day: todayKu, start: '10:00', end: '11:00', teacherNo: '50202601', teacherName: 'Mamoste Şano', teacherNos: ['50202601'], lessonType: 'main' });
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const mk = async (w) => { const c = await b.newContext({ viewport: { width: w || 430, height: 900 } }); await routes(c);
    await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} }); return c; };
  const login = async (no, pw, role) => {
    const p = await (await mk()).newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
    await p.getByText(role || 'Mamoste', { exact: true }).first().click();
    await p.locator('input.inp').first().fill(no); await p.locator('input[type=password]').first().fill(pw);
    await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000); return p;
  };
  const goA = (pg, k) => pg.evaluate(k => document.querySelector('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]').click(), k);
  const hp = await login('96202611', 'Head1234', 'Mamoste');
  await goA(hp, 'dayfix'); await hp.waitForTimeout(2000);
  ok('Sorumlu menüsünde "Amadebûnê rast bike" sekmesi: gün düzenleme açık gelir; bugünün dersi listelenir', (await hp.evaluate(() => (document.querySelector('[data-fixday]') || {}).open === true)) && (await hp.locator('[data-fixday-lesson="LA"]').count()) === 1);
  ok('Her ders için: yoklama düzelt / izin ekle / öğretmen değiştir düğmeleri', (await hp.locator('[data-fixday-open="LA"]').count()) === 1 && (await hp.locator('[data-fixday-leave="LA"]').count()) === 1 && (await hp.locator('[data-fixday-sub="LA"]').count()) === 1);
  await hp.click('[data-fixday-open="LA"]'); await hp.waitForTimeout(1200);
  ok('Yoklamayı düzelt: düzeltme penceresi açılır (öğrenci listesi + "ders yapılmadı")', (await hp.locator('[data-att-fix]').count()) === 1);
  await hp.evaluate(() => { const bb = [...document.querySelectorAll('button')].filter(x => x.offsetParent && /^Bigire$/.test(x.textContent.trim())).pop(); bb && bb.click(); }); await hp.waitForTimeout(500);
  await hp.click('[data-fixday-leave="LA"]'); await hp.waitForTimeout(900);
  await hp.click('[data-dl-stu="20202602"] input'); await hp.fill('[data-dl-reason]', 'Nexweşî'); 
  await hp.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.offsetParent && /💾/.test(x.textContent)).pop().click()); await hp.waitForTimeout(2500);
  const lv = (await list('studentLeaves')).map(d => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, v.stringValue !== undefined ? v.stringValue : v.arrayValue ? (v.arrayValue.values || []).map(x => x.stringValue) : v.booleanValue])));
  ok('Derse özel izin yazıldı (Azad, yalnız bu ders, bugün, yazan sorumlu)', lv.length === 1 && lv[0].studentNo === '20202602' && lv[0].lessonIds.join() === 'LA' && lv[0].byNo === '96202611' && lv[0].from === lv[0].to && lv[0].area === 'tiyatro', JSON.stringify(lv));
  await hp.click('[data-fixday-sub="LA"]'); await hp.waitForTimeout(900);
  ok('Öğretmen değiştir: günlük görevlendirme penceresi açılır', (await hp.evaluate(() => document.body.innerText)).includes('Mamoste Şano'));
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
