// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: İzin talebi — öğrenci profilinde talep; ders için dersin öğretmenine, tüm gün için her bölümün sorumlusuna; onay → izin belgesi; gerekçesiz red olmaz; iptal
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
  await put('idx_staff/96202612', { no: '96202612', lvl: 'head', area: 'muzik' }); await put('teachers/TM', { id: 'TM', no: '96202612', name: 'Berpirsa Muzîkê', isHead: true, area: 'muzik' }); await signUp('96202612@ogretmen.aat', 'Head1234');
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' }); await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' }); await signUp('50202601@ogretmen.aat', 'Tea12345');
  await put('idx_staff/50202602', { no: '50202602', lvl: 'teacher' }); await put('teachers/T51', { id: 'T51', no: '50202602', name: 'Halit Aslan', area: 'tiyatro' }); await signUp('50202602@ogretmen.aat', 'Tea12345');
  await put('idx_students/20202601', { no: '20202601', area: 'tiyatro' }); await put('students/S1', { no: '20202601', name: 'Rojîn Aram', area: 'tiyatro', fireId: 'S1', id: 101 }); await signUp('20202601@ogrenci.aat', 'Stu12345');
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: ['20202601'], teacherNos: [] });
  await put('schedule/LA', { id: 'LA', fireId: 'LA', area: 'tiyatro', classId: 'C1', name: 'Şano A', day: todayKu, start: '10:00', end: '11:00', teacherNo: '50202601', teacherName: 'Mamoste Şano, Halit Aslan', teacherNos: ['50202601', '50202602'], lessonType: 'main' });
  await put('schedule/LB', { id: 'LB', fireId: 'LB', area: 'muzik', classId: 'C1', name: 'Stran B', day: todayKu, start: '12:00', end: '13:00', guestTeacher: 'Konuk Hoca', lessonType: 'main' });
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
  const fv = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, v]) => [k, v.stringValue !== undefined ? v.stringValue : v.arrayValue ? (v.arrayValue.values || []).map(x => x.stringValue !== undefined ? x.stringValue : x.integerValue) : v.mapValue ? v.mapValue.fields : v.integerValue !== undefined ? v.integerValue : v.booleanValue]));
  const reqs = async () => (await list('leaveRequests')).map(d => ({ id: d.name.split('/').pop(), ...fv(d) }));
  // 1) Öğrenci: ders için talep
  const sp = await login('20202601', 'Stu12345', 'Xwendekar');
  await goA(sp, 'leavereq'); await sp.waitForTimeout(1500);
  await sp.click('[data-lr-lesson="LA"]'); await sp.fill('[data-lr-reason]', 'Doktor randevusu'); await sp.click('[data-lr-send]'); await sp.waitForTimeout(2500);
  let r1 = (await reqs()).find(r => r.scope === 'lesson');
  ok('Ders talebi: dersin iki öğretmenine yönlendi, beklemede', !!r1 && r1.status === 'pending' && r1.toTeacherNos.includes('50202601') && r1.toTeacherNos.includes('50202602') && r1.reason === 'Doktor randevusu', JSON.stringify(r1));
  ok('Öğrenci kendi talebini "beklemede" görür', (await sp.locator('[data-lr-status="pending"]').count()) === 1);
  // 2) Dersin 2. öğretmeni onaylar
  const tp = await login('50202602', 'Tea12345', 'Mamoste');
  await goA(tp, 'leaves'); await tp.waitForTimeout(2000);
  ok('Öğretmen gelen kutusunda talebi görür', (await tp.locator('[data-lr-req="' + r1.id + '"]').count()) === 1);
  await tp.click('[data-lr-approve="' + r1.id + '"]'); await tp.waitForTimeout(3000);
  r1 = (await reqs()).find(r => r.id === r1.id);
  const lv = (await list('studentLeaves')).map(fv).filter(x => x.requestId === r1.id);
  ok('Onay: talep "approved", izin belgesi yazıldı (öğrenci, ders, onaylayan öğretmen)', r1.status === 'approved' && lv.length === 1 && lv[0].studentNo === '20202601' && lv[0].lessonIds.map(String).includes('LA') && lv[0].byNo === '50202602' && lv[0].from === lv[0].to, JSON.stringify(lv));
  await sp.waitForTimeout(1500);
  ok('Öğrenci "onaylandı" durumunu canlı görür', (await sp.locator('[data-lr-status="approved"]').count()) === 1);
  // 3) Tüm gün talebi: iki bölüm (tiyatro + müzik)
  await sp.click('[data-lr-scope="day"]'); await sp.fill('[data-lr-reason]', 'Aile ziyareti'); await sp.click('[data-lr-send]'); await sp.waitForTimeout(2500);
  let r2 = (await reqs()).find(r => r.scope === 'day');
  ok('Tüm gün talebi: o günkü derslerin HER bölümüne yönlendi (tiyatro + müzik)', !!r2 && r2.areas.includes('tiyatro') && r2.areas.includes('muzik') && r2.toTeacherNos.length === 0, JSON.stringify(r2 && r2.areas));
  // 4) Tiyatro sorumlusu: gerekçesiz red olmaz; onaylar
  const hp = await login('96202611', 'Head1234', 'Mamoste');
  await goA(hp, 'leaves'); await hp.waitForTimeout(2000);
  ok('Sorumlu gelen kutusunda tüm gün talebini görür; ders (öğretmene giden) talebini görmez', (await hp.locator('[data-lr-req="' + r2.id + '"]').count()) === 1 && (await hp.locator('[data-lr-req="' + r1.id + '"]').count()) === 0);
  await hp.click('[data-lr-reject="' + r2.id + '"]'); await hp.waitForTimeout(300); await hp.click('[data-lr-reject-send="' + r2.id + '"]'); await hp.waitForTimeout(1500);
  ok('Gerekçe yazmadan red olmaz (talep hâlâ beklemede, karar yok)', Object.keys((await reqs()).find(r => r.id === r2.id).decisions || {}).length === 0);
  await hp.evaluate(() => { const b = [...document.querySelectorAll('[data-lr-req] button')].find(x => /Betal/.test(x.textContent)); b && b.click(); }); await hp.waitForTimeout(400);
  await hp.evaluate(id => { const b = document.querySelector('[data-lr-approve="' + id + '"]'); b && b.click(); }, r2.id); await hp.waitForTimeout(3000);
  r2 = (await reqs()).find(r => r.id === r2.id);
  const lv2 = (await list('studentLeaves')).map(fv).filter(x => x.requestId === r2.id);
  ok('Tiyatro onayı: yalnız tiyatro kararı yazıldı, talep hâlâ beklemede (müzik karar vermedi)', r2.decisions && r2.decisions.tiyatro && r2.status === 'pending', JSON.stringify(Object.keys(r2.decisions || {})));
  ok('Tiyatro izni yalnız tiyatro dersine (çok bölümlü gün)', lv2.length === 1 && lv2[0].area === 'tiyatro' && lv2[0].lessonIds.map(String).join() === 'LA', JSON.stringify(lv2));
  // 5) Müzik sorumlusu gerekçeyle reddeder → talep "kısmen"
  const mp = await login('96202612', 'Head1234', 'Mamoste');
  await goA(mp, 'leaves'); await mp.waitForTimeout(2000);
  await mp.click('[data-lr-reject="' + r2.id + '"]'); await mp.fill('[data-lr-note]', 'Sınav günü'); await mp.click('[data-lr-reject-send="' + r2.id + '"]'); await mp.waitForTimeout(3000);
  r2 = (await reqs()).find(r => r.id === r2.id);
  ok('Müzik reddi (gerekçeli): talep "partial"; müzik için izin belgesi yazılmadı', r2.status === 'partial' && r2.decisions.muzik && (await list('studentLeaves')).map(fv).filter(x => x.requestId === r2.id).length === 1, r2.status);
  await sp.waitForTimeout(1500);
  const st = await sp.evaluate(() => document.body.innerText);
  ok('Öğrenci kısmi sonucu ve ret gerekçesini görür', (await sp.locator('[data-lr-status="partial"]').count()) === 1 && st.includes('Sınav günü'));
  // 6) Bekleyen talebi iptal
  await sp.click('[data-lr-scope="lesson"]'); await sp.click('[data-lr-lesson="LB"]'); await sp.fill('[data-lr-reason]', 'Deneme'); await sp.click('[data-lr-send]'); await sp.waitForTimeout(2500);
  const n0 = (await reqs()).length; const cid = (await reqs()).find(r => r.reason === 'Deneme');
  await sp.click('[data-lr-cancel="' + cid.id + '"]'); await sp.waitForTimeout(2000);
  ok('Müzik dersi (öğretmensiz) talebi bölüm sorumlusuna yönlendi; bekleyen talep iptal edilebilir', cid.toTeacherNos.length === 0 && cid.areas.includes('muzik') && (await reqs()).length === n0 - 1);
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
