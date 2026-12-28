// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Dar telefon ekranında 'Amadebûnê bike' (yoklama düzeltme) paneli ekrana sığar, liste kayar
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
  const gun = ['Yekşem','Dûşem','Sêşem','Çarşem','Pêncşem','Înî','Şemî'][new Date().getDay()];
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' });
  await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' });
  await signUp('50202601@ogretmen.aat', 'Tea12345');
  const names = ['Şeymanur Kaya','Faika Yıltaş','Halit Aslan','Azad Arık','Rojîn Aram Mehmetoğlu Karadeniz','Dilan Roj','Baran Şêx Muhammed','Jîyan Roj','Nûjen Berfîn Karakoç','Evîn Azad','Çiya Bakır','Zelal Demir'];
  const nos = [];
  for (let i = 0; i < names.length; i++) { const no = '2020260' + (10 + i); nos.push(no); await put('students/S' + i, { no, name: names[i], area: 'tiyatro', fireId: 'S' + i, id: 200 + i }); }
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: nos, teacherNos: [] });
  await put('schedule/L1', { id: 11, fireId: 'L1', classId: 'C1', area: 'tiyatro', name: 'Nivîskariya Şanoyê', lessonType: 'main', day: gun, start: '00:01', end: '23:58', teacherNo: '50202601', teacherName: 'Mamoste Şano' });
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const c = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true }); await routes(c);
  await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} });
  const p = await c.newPage(); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
  await p.getByText('Mamoste', { exact: true }).first().click();
  await p.locator('input.inp').first().fill('50202601'); await p.locator('input[type=password]').first().fill('Tea12345');
  await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000);
  await p.evaluate(() => { const e = document.querySelector('.sm-it[data-key="attendance"]'); if (e) e.click(); }); await p.waitForTimeout(800); await p.mouse.click(322, 36); await p.waitForTimeout(1200);
  
  await p.getByText('Amadebûnê bike').first().click(); await p.waitForTimeout(2500);
  
  const r = await p.evaluate(() => { const e = document.querySelector('[data-att-fix]'); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), ih: innerHeight, scrolls: e.scrollHeight > e.clientHeight }; });
  const ok = !!r && r.top >= 0 && r.bottom <= r.ih + 1 && r.scrolls;
  console.log((ok ? '✅ ' : '❌ ') + 'Yoklama düzeltme paneli ekrana sığar ve kayar (dar ekran, 12 öğrenci) — ' + JSON.stringify(r));
  await b.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
