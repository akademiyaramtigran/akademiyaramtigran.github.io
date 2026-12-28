// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Ders kataloğu + çoklu öğretmen + programa katalogdan atama + mevcut verilerin taşınması (önizleme / taşı / geri al) + sorumlu program yazamaz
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
  const TD = new Date().toISOString().slice(0, 10); const todayKu = ['Yekşem', 'Dûşem', 'Sêşem', 'Çarşem', 'Pêncşem', 'Înî', 'Şemî'][new Date().getDay()];
  await put('idx_staff/96202611', { no: '96202611', lvl: 'head', area: 'tiyatro' }); await put('teachers/TH', { id: 'TH', no: '96202611', name: 'Berpirsa Şanoyê', isHead: true, area: 'tiyatro' }); await signUp('96202611@ogretmen.aat', 'Head1234');
  await put('idx_staff/98202601', { no: '98202601', lvl: 'registrar' }); await put('teachers/TR', { id: 'TR', no: '98202601', name: 'Karûbar', isRegistrar: true, area: 'genel' }); await signUp('98202601@ogretmen.aat', 'Reg12345');
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' }); await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' }); await signUp('50202601@ogretmen.aat', 'Tea12345');
  await put('idx_staff/50202602', { no: '50202602', lvl: 'teacher' }); await put('teachers/T51', { id: 'T51', no: '50202602', name: 'Halit Aslan', area: 'tiyatro' }); await signUp('50202602@ogretmen.aat', 'Tea12345');
  for (const [k, no, nm, id] of [['S1', '20202601', 'Rojîn Aram', 101], ['S2', '20202602', 'Azad Can', 102]]) { await put('idx_students/' + no, { no, area: 'tiyatro' }); await put('students/' + k, { no, name: nm, area: 'tiyatro', fireId: k, id }); await signUp(no + '@ogrenci.aat', 'Stu12345'); }
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: ['20202601', '20202602'], teacherNos: [] });
  // Eski düzen: derse bağlı olmayan program kayıtları (LG1 + LG2 aynı ders sayılır)
  const lg = (id, name, tno) => ({ id, fireId: id, area: 'tiyatro', classId: 'C1', name, day: todayKu, start: '10:00', end: '11:00', teacherNo: tno, teacherName: 'X', lessonType: 'main' });
  await put('schedule/LG1', lg('LG1', 'Eski Ders A', '50202601')); await put('schedule/LG2', { ...lg('LG2', 'Eski Ders A', '50202601'), day: 'Înî', start: '12:00', end: '13:00' }); await put('schedule/LG3', lg('LG3', 'Eski Ders B', '50202602'));
  await put('attendance/LG1-' + TD, { lessonId: 'LG1', lessonFire: 'LG1', lessonName: 'Eski Ders A', area: 'tiyatro', date: TD });
  await fetch(`${FS}/attendance/LG1-${TD}?updateMask.fieldPaths=records`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { records: { mapValue: { fields: { 101: { stringValue: 'on' }, 102: { stringValue: 'off' } } } } } }) });
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const mk = async (w) => { const c = await b.newContext({ viewport: { width: w || 1280, height: 900 } }); await routes(c);
    await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} }); return c; };
  const login = async (ctx, no, pw, role) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
    await p.getByText(role || 'Mamoste', { exact: true }).first().click();
    await p.locator('input.inp').first().fill(no); await p.locator('input[type=password]').first().fill(pw);
    await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000); return p;
  };
  const goA = (pg, k) => pg.evaluate(k => document.querySelector('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]').click(), k);
  const fv = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, v]) => [k, v.stringValue !== undefined ? v.stringValue : v.arrayValue ? (v.arrayValue.values || []).map(x => x.stringValue) : v.integerValue !== undefined ? v.integerValue : v.booleanValue]));
  const rq = await login(await mk(), '98202601', 'Reg12345');
  await goA(rq, 'dersler'); await rq.waitForTimeout(1500);
  // 1) Taşıma: önizleme yazmaz; taşı → derse bağlanır; geçmiş yoklama aynen kalır
  ok('Taşıma kutusu var (3 kayıt derse bağlı değil)', (await rq.locator('[data-lesson-migrate]').count()) === 1);
  await rq.click('[data-mig-preview]'); await rq.waitForTimeout(600);
  const planTx = await rq.evaluate(() => (document.querySelector('[data-mig-plan]') || {}).innerText || '');
  ok('Önizleme: 2 ders (LG1+LG2 aynı ders), 3 kayıt; hiçbir şey yazılmadı', /^2 /.test(planTx.trim()) && planTx.includes('3') && (await list('lessons')).length === 0, planTx.slice(0, 80));
  await rq.click('[data-mig-run]'); await rq.waitForTimeout(3500);
  const les = (await list('lessons')).map(fv), sch = Object.fromEntries((await list('schedule')).map(d => [d.name.split('/').pop(), fv(d)]));
  ok('Taşındı: 2 ders (migrated), 3 program kaydı derse bağlı; LG1 ve LG2 aynı ders', les.length === 2 && les.every(l => l.migrated === true) && sch.LG1.lessonDefId && sch.LG1.lessonDefId === sch.LG2.lessonDefId && sch.LG3.lessonDefId && sch.LG3.lessonDefId !== sch.LG1.lessonDefId, JSON.stringify(les.map(l => l.name)));
  const att = fv(await get('attendance/LG1-' + TD));
  ok('Geçmiş yoklama aynen kaldı (silinmedi)', (await get('attendance/LG1-' + TD)).fields.records.mapValue.fields['101'].stringValue === 'on' && att.lessonId === 'LG1');
  // 2) Yeni ders: iki öğretmen
  await rq.click('[data-lesson-new]'); await rq.waitForTimeout(400);
  await rq.locator('input[aria-label="Navê dersê"]').fill('Sahne Hareketi');
  await rq.click('[data-lf-area="tiyatro"]'); await rq.locator('[data-lf-class]').selectOption('C1');
  await rq.click('[data-lf-teacher="50202601"]'); await rq.click('[data-lf-teacher="50202602"]');
  await rq.click('[data-lesson-save]'); await rq.waitForTimeout(2000);
  const nl = (await list('lessons')).map(d => ({ id: d.name.split('/').pop(), ...fv(d) })).find(l => l.name === 'Sahne Hareketi');
  ok('Ders kaydedildi: sınıf C1, iki öğretmen', !!nl && nl.classId === 'C1' && nl.teacherNos.length === 2 && nl.teacherNos.includes('50202602'), JSON.stringify(nl));
  // 3) Programa katalogdan atama
  await goA(rq, 'program'); await rq.waitForTimeout(1500);
  await rq.locator('[data-hub-area]').selectOption('tiyatro'); await rq.waitForTimeout(1200);
  await rq.click('[data-add-lesson]'); await rq.waitForTimeout(700);
  ok('Programa ekleme: ders katalogdan seçilir (ad / sınıf / öğretmen alanı yok)', (await rq.locator('[data-add-lesson-def]').count()) === 1 && (await rq.locator('input[placeholder="Armoni – Gr. A"]').count()) === 0);
  await rq.locator('[data-add-lesson-def]').selectOption(nl.id); await rq.waitForTimeout(300);
  ok('Seçilen dersin özeti: iki öğretmen görünür', (await rq.evaluate(() => (document.querySelector('[data-add-lesson-sum]') || {}).innerText || '')).includes('Halit Aslan'));
  await rq.click('[data-weekly] input');
  await rq.evaluate(() => { let el = document.querySelector('#ls-date'); while (el && !([...el.querySelectorAll('button')].some(b => b.textContent.includes('💾')))) el = el.parentElement; [...el.querySelectorAll('button')].filter(x => x.textContent.includes('💾')).pop().click(); }); await rq.waitForTimeout(2500);
  const ne = (await list('schedule')).map(d => ({ docId: d.name.split('/').pop(), ...fv(d) })).find(l => l.name === 'Sahne Hareketi');
  ok('Program kaydı derse bağlı; teacherNos iki kişi, teacherNo ilk öğretmen', !!ne && ne.lessonDefId === nl.id && ne.teacherNos.length === 2 && ne.teacherNo === '50202601' && ne.classId === 'C1', JSON.stringify(ne));
  await fetch(`${FS}/schedule/${ne.docId}?updateMask.fieldPaths=start&updateMask.fieldPaths=end`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { start: { stringValue: '00:00' }, end: { stringValue: '23:59' } } }) });   // ders şu an sürüyor
  // 4) İkinci öğretmen dersi görür ve yoklama yazabilir (kurallar)
  const tp = await login(await mk(430), '50202602', 'Tea12345', 'Mamoste');
  await goA(tp, 'attendance'); await tp.waitForTimeout(2000);
  ok('Dersin ikinci öğretmeni dersi yoklama ekranında görür', (await tp.locator('[data-att-lesson="' + ne.id + '"]').count()) === 1);
  await tp.click('[data-att-lesson="' + ne.id + '"]'); await tp.waitForTimeout(800);
  await tp.evaluate(() => document.querySelector('[data-start-lesson]').click()); await tp.waitForTimeout(2500);
  await tp.evaluate(() => { const bb = [...document.querySelectorAll('button')].find(x => x.offsetParent && /Bigire/.test(x.textContent)); bb && bb.click(); }); await tp.waitForTimeout(1500);
  await tp.evaluate(() => document.querySelector('[data-att-mark="on"]').click()); await tp.waitForTimeout(300);
  await tp.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.offsetParent && /tomar/i.test(x.textContent)).pop().click()); await tp.waitForTimeout(2500);
  const ad = fv(await get('attendance/' + ne.id + '-' + TD));
  ok('İkinci öğretmen yoklamayı kaydedebildi (kurallar çoklu öğretmeni tanır)', !!ad.records || !!(await get('attendance/' + ne.id + '-' + TD)).fields, JSON.stringify(ad).slice(0, 120));
  // 5) Dersi düzenle: öğretmen çıkarılır → program kaydı güncellenir
  await rq.close().catch(() => {});
  const rq2 = await login(await mk(), '98202601', 'Reg12345'); await goA(rq2, 'dersler'); await rq2.waitForTimeout(1500);
  await rq2.click('[data-lesson-edit="' + nl.id + '"]'); await rq2.waitForTimeout(400);
  await rq2.click('[data-lf-teacher="50202602"]'); await rq2.click('[data-lesson-save]'); await rq2.waitForTimeout(2500);
  const ne2 = fv((await list('schedule')).find(d => d.name.endsWith('/' + ne.docId)));
  ok('Ders değişince program kaydı güncellenir (tek öğretmen kaldı)', ne2.teacherNos.length === 1 && ne2.teacherNo === '50202601', JSON.stringify(ne2.teacherNos));
  // 6) Taşımayı geri al
  await rq2.click('[data-mig-undo]'); await rq2.waitForTimeout(3500);
  const sch2 = Object.fromEntries((await list('schedule')).map(d => [d.name.split('/').pop(), fv(d)]));
  ok('Geri alındı: eski kayıtlar derse bağlı değil, taşımayla gelen dersler silindi; elle açılan ders kaldı', !sch2.LG1.lessonDefId && !sch2.LG3.lessonDefId && (await list('lessons')).length === 1 && sch2[ne.docId].lessonDefId === nl.id);
  // 7) Sorumlu program görür ama ders ekleyemez
  const hp = await login(await mk(), '96202611', 'Head1234'); await goA(hp, 'schedule'); await hp.waitForTimeout(1500);
  ok('Sorumlu ders programını görür ama ders ekleme / düzenleme düğmesi yok', (await hp.locator('[data-add-lesson]').count()) === 0 && (await hp.locator('[data-del-lesson]').count()) === 0);
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
