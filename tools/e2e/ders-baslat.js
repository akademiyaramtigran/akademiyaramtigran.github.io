// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Ders programı + "Dersi başlat" — bölüm sorumlusu kendi bölümüne ders ekler ve öğretmen atar (alan kilitli),
//      Öğrenci İşleri programı yalnız görür; öğretmen dersi saatten bağımsız başlatır, kartla (QR) yoklama alır
//      (başlangıçtan 15 dk sonra okutulan "geç"), sorumlu "ders yapılmadı" işler → yönetici raporunda neden görünür;
//      çocuk akademisi sorumlusu kendi dersinin programını yazar.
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
  await put('idx_staff/1000', { no: '1000', lvl: 'admin' });
  await put('teachers/TA', { no: '1000', name: 'Rêveber', isAdmin: true, area: 'genel' });
  await signUp('1000@ogretmen.aat', 'Admin123');
  await put('idx_staff/96202611', { no: '96202611', lvl: 'head', area: 'tiyatro' });
  await put('teachers/TH', { id: 'TH', no: '96202611', name: 'Berpirsa Şanoyê', isHead: true, area: 'tiyatro' });
  await signUp('96202611@ogretmen.aat', 'Head1234');
  await put('idx_staff/96202612', { no: '96202612', lvl: 'head', area: 'drama' });
  await put('teachers/TK', { id: 'TK', no: '96202612', name: 'Berpirsa Dramayê', isHead: true, area: 'drama' });
  await signUp('96202612@ogretmen.aat', 'Head1234');
  await put('idx_staff/98202601', { no: '98202601', lvl: 'registrar' });
  await put('teachers/TR', { id: 'TR', no: '98202601', name: 'Karûbar', isRegistrar: true, area: 'genel' });
  await signUp('98202601@ogretmen.aat', 'Reg12345');
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' });
  await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' });
  await signUp('50202601@ogretmen.aat', 'Tea12345');
  await put('idx_students/20202601', { no: '20202601' });
  await put('students/S1', { no: '20202601', name: 'Rojîn Aram', area: 'tiyatro', fireId: 'S1', id: 101 });
  await signUp('20202601@ogrenci.aat', 'Stu12345');
  await put('idx_students/20202602', { no: '20202602' });
  await put('students/S2', { no: '20202602', name: 'Azad Can', area: 'tiyatro', fireId: 'S2', id: 102 });
  const TOK1 = 'a'.repeat(32), TOK2 = 'b'.repeat(32);
  await put('cards/' + TOK1, { kind: 'student', no: '20202601', name: 'Rojîn Aram', active: true });
  await put('cards/' + TOK2, { kind: 'student', no: '20202602', name: 'Azad Can', active: true });
  await put('idx_students/20202603', { no: '20202603' });
  await put('students/S3', { no: '20202603', name: 'Dilan Roj', area: 'tiyatro', fireId: 'S3', id: 103 });
  await signUp('20202603@ogrenci.aat', 'Stu12345');
  // Eski "18 ders" formülünün bozduğu istatistik (ilk gün %6 devam, 17 devamsızlık)
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sınıf', studentNos: ['20202601', '20202602', '20202603'], teacherNos: [] });
  await put('lessons/LD1', { name: 'Şano Pratîk', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202601'], teacherNames: ['Mamoste Şano'] });
  await put('lessons/LD2', { name: 'Şano Hefteyî', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202601'], teacherNames: ['Mamoste Şano'] });
  await put('kidTeachers/72026001', { no: '72026001', name: 'Mamoste Drama', area: 'drama' });
  await put('kidClasses/KDC1', { kind: 'area', area: 'zarok', name: '1. Sınıf', studentNos: [], headNos: ['96202612'] });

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
  const txt = p => p.evaluate(() => document.body.innerText);
  const goA = (pg, k) => pg.evaluate(k => document.querySelector('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]').click(), k);
  const saveLs = p => p.evaluate(() => { let el = document.querySelector('#ls-date'); while (el && !([...el.querySelectorAll('button')].some(b => b.textContent.includes('💾')))) el = el.parentElement; const b = [...el.querySelectorAll('button')].filter(x => x.textContent.includes('💾')).pop(); b.click(); });
  const btn = (p, t) => p.evaluate(t => { const e = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.textContent.includes(t)).pop(); if (!e) throw new Error('düğme yok: ' + t); e.click(); }, t);
  const get = path => fetch(`${FS}/${path}`, { headers: H }).then(r => r.json());

  // 1) Bölüm sorumlusu: Ders programı → ders ekle (bugün), öğretmen ata; alan kilitli
  const hp = await login(await mk(), '96202611', 'Head1234');
  const keys = await hp.evaluate(() => [...document.querySelectorAll('.sm-it[data-key]')].map(e => e.dataset.key).join(','));
  ok('Sorumlu menüsünde "Ders programı" var', keys.split(',').includes('schedule'), keys);
  await goA(hp, 'schedule'); await hp.waitForTimeout(1200);
  ok('Sorumlu programında dönem yönetimi yok', !(await txt(hp)).includes('Demsalê Zêde Bike'));
  ok('Sorumlu programında ders ekleme düğmesi YOK (ders programını Öğrenci İşleri kurar)', (await hp.locator('[data-add-lesson]').count()) === 0);
  // Ders programını Öğrenci İşleri hazırlar
  const rq = await login(await mk(), '98202601', 'Reg12345');
  await goA(rq, 'qad'); await rq.waitForTimeout(1200);
  await rq.evaluate(() => { const e = [...document.querySelectorAll('.area-card')].filter(x => x.textContent.includes('Şano')).pop(); e && e.click(); }); await rq.waitForTimeout(1200);
  await rq.evaluate(() => document.querySelector('[data-area-tab="schedule"]').click()); await rq.waitForTimeout(1200);
  await rq.click('[data-add-lesson]'); await rq.waitForTimeout(700);
  ok('Programa ekleme: yalnız katalogdaki dersler seçilir (kendi bölümünün dersleri)', (await rq.locator('[data-add-lesson-def] option').count()) === 3 && (await rq.locator('input[placeholder="Armoni – Gr. A"]').count()) === 0);
  const todayKu = await rq.evaluate(() => ["Yekşem","Dûşem","Sêşem","Çarşem","Pêncşem","Înî","Şemî"][new Date().getDay()]);
  await rq.locator('[data-add-lesson-def]').selectOption('LD1');
  // Takvim uygulama dilinde (Kurmancî ay adları)
  await rq.click('#ls-date'); await rq.waitForTimeout(400);
  const ct = await rq.evaluate(() => (document.querySelector('[data-cal]') || {}).innerText || '');
  ok('Takvim Kurmancî açılır (ay adları)', /Çile|Sibat|Adar|Nîsan|Gulan|Hezîran|Tîrmeh|Tebax|Îlon|Çiriya|Berfanbar/.test(ct) && !/October|January|Ekim/.test(ct), ct.slice(0, 40));
  await rq.click('[data-cal] [data-day="' + new Date().toISOString().slice(0, 10) + '"]'); await rq.waitForTimeout(300);
  await saveLs(rq); await rq.waitForTimeout(2500);
  const sch = (await list('schedule')).filter(d => d.fields.name && d.fields.name.stringValue === 'Şano Pratîk');
  ok('Tek günlük ders kaydedildi (takvimden bugün): bölüm tiyatro, öğretmen atanmış', sch.length === 1 && sch[0].fields.area.stringValue === 'tiyatro' && sch[0].fields.teacherNo.stringValue === '50202601' && JSON.stringify(sch[0].fields.extraDates || {}).includes(new Date().toISOString().slice(0, 10)), JSON.stringify(sch.map(d => d.fields)).slice(0, 300));
  const LID = sch[0] && (sch[0].fields.id.integerValue || sch[0].fields.id.doubleValue || sch[0].fields.id.stringValue);
  { const n = new Date(Date.now() - 60000), hm = n.getDate() === new Date().getDate() ? String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0') : '00:00';
    await fetch(`${FS}/schedule/${sch[0].name.split('/').pop()}?updateMask.fieldPaths=start&updateMask.fieldPaths=end`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { start: { stringValue: hm }, end: { stringValue: '23:59' } } }) }); }   // geç sayımı programdaki başlangıç saatinden
  // Takvimden gün + "her hafta tekrarlansın"
  await rq.click('[data-add-lesson]'); await rq.waitForTimeout(700);
  await rq.locator('[data-add-lesson-def]').selectOption('LD2');
  await rq.click('[data-weekly] input'); await saveLs(rq); await rq.waitForTimeout(2500);
  const rx = (await list('schedule')).filter(d => d.fields.name && d.fields.name.stringValue === 'Şano Hefteyî');
  ok('Her hafta tekrarlanan ders: gün takvimden, başlangıç tarihi kayıtlı', rx.length === 1 && rx[0].fields.lessonType.stringValue === 'main' && rx[0].fields.day.stringValue === todayKu && !!rx[0].fields.from);
  // İkinci ders: 20 dk önce başlamış (geç sayımı için)
  await put('schedule/LB', { id: 'LB', fireId: 'LB', area: 'tiyatro', classId: 'C1', name: 'Şano Dereng', day: todayKu, start: '00:00', end: '23:59', teacherNo: '50202601', teacherName: 'Mamoste Şano', lessonType: 'main' });
  const today = new Date().toISOString().slice(0, 10);

  // 2) Öğrenci İşleri: ders programı YOK (yalnız kayıt: öğrenciler + öğretmenler); program bölüm sorumlusunda
  const rp = await login(await mk(), '98202601', 'Reg12345');
  await goA(rp, 'qad'); await rp.waitForTimeout(1500);
  await rp.evaluate(() => { const e = [...document.querySelectorAll('.area-card')].filter(x => x.textContent.includes('Şano')).pop(); e && e.click(); }); await rp.waitForTimeout(1500);
  ok('Öğrenci İşleri alan penceresinde Bername + Sinif + öğrenci + öğretmen sekmeleri var', (await rp.locator('[data-area-tab="schedule"]').count()) === 1 && (await rp.locator('[data-area-tab="classes"]').count()) === 1 && (await rp.locator('[data-area-tab="students"]').count()) >= 1 && (await rp.locator('[data-area-tab="teachers"]').count()) >= 1);
  await rp.context().close();

  // İzin: sorumlu Azad'a bugün izin işler → öğretmen listesinde görünmez
  await goA(hp, 'leaves'); await hp.waitForTimeout(1000);
  await hp.fill('#lv-student', '20202602'); await hp.click('[data-ss-item="20202602"]'); await hp.fill('#lv-reason', 'Nexweşî');
  await btn(hp, 'Destûrê tomar bike'); await hp.waitForTimeout(2000);
  const lvs = await list('studentLeaves');
  ok('İzin kaydedildi (öğrenci, tarih, neden)', lvs.length === 1 && lvs[0].fields.studentNo.stringValue === '20202602' && lvs[0].fields.reason.stringValue === 'Nexweşî');
  // 3) Öğretmen: saatten bağımsız "Dersi başlat" → kartla yoklama
  const tp = await login(await mk(), '50202601', 'Tea12345');
  await goA(tp, 'attendance'); await tp.waitForTimeout(1500);
  await tp.click('[data-att-lesson="' + LID + '"]'); await tp.waitForTimeout(1200);
  ok('Başlatmadan: "Dersê Dest Pê Bike" kartı var; yoklama listesi / QR düğmeleri yok', (await tp.locator('[data-att-start-card]').count()) === 1 && (await tp.locator('.att-btn').count()) === 0 && (await tp.locator('[data-att-scan]').count()) === 0);
  const startAndClose = async pg => { await pg.click('[data-start-lesson]'); await pg.waitForTimeout(3000); await btn(pg, 'Bigire'); await pg.waitForTimeout(2500); };
  await startAndClose(tp);
  ok('Dersi başlat: durum paneli + liste açıldı', (await tp.locator('[data-att-today]').count()) === 1 && (await tp.locator('.att-btn').count()) > 0);
  await tp.click('[data-att-scan]'); await tp.waitForTimeout(800);
  await tp.fill('input[aria-label=card-code]', 'AAT1:' + TOK1); await btn(tp, 'Kontrol'); await tp.waitForTimeout(2500);
  const a2 = await get('attendance/' + LID + '-' + today);
  ok('Kartla okutulan öğrenci "on" (zamanında) kaydedildi', JSON.stringify(a2.fields && a2.fields.records || {}).includes('"on"'));
  // Geç: 20 dk önce başlamış ders
  await tp.click('[data-att-lesson="LB"]'); await tp.waitForTimeout(2000);
  await startAndClose(tp);
  ok('Programdaki ders başlatılınca durum paneli görünür', (await tp.locator('[data-att-today]').count()) === 1);
  ok('İzinli öğrenci listede yok, izinli notu var', (await tp.locator('[data-on-leave]').count()) === 1 && (await tp.locator('.att-btn').count()) === 6 && !(await tp.evaluate(() => [...document.querySelectorAll('.att-btn')].some(b => (b.closest('div[style]') || {}).textContent && b.closest('div').parentElement.textContent.includes('Azad Can')))));
  await tp.click('[data-att-scan]'); await tp.waitForTimeout(800);
  await tp.fill('input[aria-label=card-code]', 'AAT1:' + TOK1); await btn(tp, 'Kontrol'); await tp.waitForTimeout(2500);
  const a3 = await get('attendance/LB-' + today);
  ok('15 dk sonra okutulan öğrenci "geç" (late)', JSON.stringify(a3.fields && a3.fields.records || {}).includes('"late"'));
  ok('Ekranda "dereng" bildirimi', (await txt(tp)).includes('dereng'));

  // Ders QR'ı: QR içeriği uygulamanın adresi — öğrenci telefonun kamerasıyla okutunca (…/app/?qr=…) giriş yapar, yoklama kendiliğinden verilir
  await tp.click('[data-att-lesson="' + LID + '"]'); await tp.waitForTimeout(1200);
  await btn(tp, 'QR ya dersê'); await tp.waitForTimeout(2500);
  const qs = (await list('qrSessions')).filter(d => d.fields.active && d.fields.active.booleanValue);
  const SID = qs.length ? qs[qs.length - 1].name.split('/').pop() : '';
  ok('Ders QR oturumu açıldı', !!SID);
  const codesOf = async () => { const d = await get('qrCodes/' + SID); return ((d.fields && d.fields.codes && d.fields.codes.arrayValue.values) || []).map(v => v.stringValue); };
  const c0 = await codesOf();
  ok('Dönen QR: oturumda geçerli kod listesi var', c0.length >= 1);
  ok('QR çıktı düğmesi yok', !(await txt(tp)).includes('Kaxeza QR Çap Bike') && !(await txt(tp)).includes('📄 PDF'));
  await tp.waitForTimeout(16000);
  const c1 = await codesOf();
  ok('QR 15 saniyede yenilendi (yeni kod eklendi)', c1.length === c0.length + 1 && c1[c1.length - 1] !== c0[c0.length - 1], c0.join(',') + ' → ' + c1.join(','));
  const CODE = c1[c1.length - 1];
  const sp = await (await mk(430)).newPage(); sp.on('pageerror', e => errs.push('S3: ' + e.message)); sp.on('dialog', d => d.accept());
  await sp.goto('http://localhost:8765/app/?emu=1&qr=' + encodeURIComponent('AAT|' + SID + '|' + CODE)); await sp.waitForSelector('text=Têkeve', { timeout: 60000 });
  await sp.getByText('Xwendekar', { exact: true }).first().click();
  await sp.locator('input.inp').first().fill('20202603'); await sp.locator('input[type=password]').first().fill('Stu12345');
  await sp.getByText('Têkeve', { exact: true }).last().click(); await sp.waitForTimeout(9000);
  const qa = (await list('attendance')).filter(d => d.fields.sessionId && d.fields.sessionId.stringValue === SID && d.fields.studentNo && d.fields.studentNo.stringValue === '20202603' && !d.fields.deviceClaim);
  ok('Kamerayla okutulan QR (adres) → giriş sonrası yoklama kendiliğinden verildi', qa.length === 1, (await sp.evaluate(() => document.body.innerText)).slice(0, 200).replace(/\n/g, ' / '));
  ok('Okutma belgesinde ders + tarih var (öğretmen kaydında veritabanından okunur)', qa.length === 1 && qa[0].fields.qrLessonId && qa[0].fields.qrLessonId.stringValue === String(LID) && qa[0].fields.qrDate && qa[0].fields.qrDate.stringValue === today, qa.length ? JSON.stringify(qa[0].fields.qrLessonId) + ' ' + JSON.stringify(qa[0].fields.qrDate) : '');
  // Süresi geçmiş / sahte kodla okutma reddedilir
  const sp2 = await (await mk(412)).newPage(); sp2.on('dialog', d => d.accept());
  await sp2.goto('http://localhost:8765/app/?emu=1&qr=' + encodeURIComponent('AAT|' + SID + '|ZZZZZZ')); await sp2.waitForSelector('text=Têkeve', { timeout: 60000 });
  await sp2.getByText('Xwendekar', { exact: true }).first().click();
  await sp2.locator('input.inp').first().fill('20202601'); await sp2.locator('input[type=password]').first().fill('Stu12345');
  await sp2.getByText('Têkeve', { exact: true }).last().click(); await sp2.waitForTimeout(9000);
  const bad = (await list('attendance')).filter(d => d.fields.sessionId && d.fields.sessionId.stringValue === SID && d.fields.studentNo && d.fields.studentNo.stringValue === '20202601' && !d.fields.deviceClaim);
  const t2 = await sp2.evaluate(() => document.body.innerText);
  ok('Geçersiz (eski) QR koduyla yoklama verilemez', bad.length === 0 && t2.includes('QR guherî'), bad.length + ' / ' + t2.slice(0, 300).replace(/\n/g, ' / '));
  // Dersi bitir: QR kapanır, yoklama kaydedilir (QR ile giren öğrenci dahil), bitiş anı yazılır
  // Öğretmenin uygulaması ders sırasında YENİDEN AÇILIR (bellekteki QR oturumu kaybolur), sonra "Dersi bitir":
  // QR okutan öğrenci veritabanından okunur, "yok" yazılmaz
  await tp.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await tp.waitForTimeout(6000);
  if (await tp.getByText('Têkeve', { exact: true }).count()) {   // oturum kalıcı değilse yeniden giriş
    await tp.getByText('Mamoste', { exact: true }).first().click();
    await tp.locator('input.inp').first().fill('50202601'); await tp.locator('input[type=password]').first().fill('Tea12345');
    await tp.getByText('Têkeve', { exact: true }).last().click(); await tp.waitForTimeout(7000); }
  await goA(tp, 'attendance'); await tp.waitForTimeout(1200);
  await tp.click('[data-att-lesson="' + LID + '"]'); await tp.waitForTimeout(1500);
  await tp.click('[data-att-save-list]'); await tp.waitForTimeout(3500);
  const ae = await get('attendance/' + LID + '-' + today);
  const recs = JSON.stringify(ae.fields && ae.fields.records || {});
  ok('Uygulama yeniden açılsa da Yoklamayı kaydet: QR ile giren öğrenci "geldi" (yok yazılmadı), başlat/bitir gerekmez', /"103":\{"stringValue":"(on|late)"\}/.test(recs), recs);
  // 4) Sorumlu: "ders yapılmadı" işaretler (neden + açıklama) → yönetici raporu
  await goA(hp, 'announce'); await hp.waitForTimeout(500); await goA(hp, 'schedule'); await hp.waitForTimeout(1500);
  // "Ders yapılmadı": yoklaması alınmış dersi değil, ayrı haftalık dersi (Şano Dereng) işaretle
  await hp.evaluate(() => { const c = [...document.querySelectorAll('button')].filter(x => x.offsetParent && x.textContent.trim() === '🚫')
    .find(b => { let e = b; for (let i = 0; i < 8 && e; i++) { e = e.parentElement; if (e && e.textContent.includes('Şano Dereng') && !e.textContent.includes('Şano Pratîk')) return true; } return false; }); c && c.click(); }); await hp.waitForTimeout(1200);
  await hp.locator('textarea').last().fill('Mamoste nexweş bû');
  await btn(hp, 'Tomar bike'); await hp.waitForTimeout(800);
  await hp.waitForTimeout(1500);
  const ab = (await list('attendance')).filter(d => d.fields.teacherAbsent && d.fields.teacherAbsent.booleanValue);
  ok('"Ders yapılmadı" kaydı: neden + açıklama + işaretleyen', ab.length === 1 && ab[0].fields.absenceNote.stringValue === 'Mamoste nexweş bû' && ab[0].fields.absenceBy.stringValue === 'Berpirsa Şanoyê');
  // 5) Devam doğrudan yoklama belgesinden hesaplanır (ayrı istatistik tablosu yok)
  ok('Ayrı istatistik tablosu (studentStats) yazılmaz', (await list('studentStats')).length === 0);
  const ap = await login(await mk(), '1000', 'Admin123'); await ap.waitForTimeout(4000);
  await goA(ap, 'reports'); await ap.waitForTimeout(2500);
  const rwc = async (pg, ...qs) => { for (const q of qs) { await pg.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error('rapor adımı yok: ' + q); b.click(); }, q); await pg.waitForTimeout(800); } };
  await rwc(ap, '[data-rw-acad="aat"]', '[data-rw-type="devam"]', '[data-rw-who="student"]', '[data-rw-view="student"]'); await ap.waitForTimeout(1200);
  const rl = await ap.evaluate(() => [...document.querySelectorAll('[data-rep-leave]')].map(e => e.textContent).join(' | '));
  ok('Devam raporunda izinli öğrenci + izin nedeni görünür', rl.includes('Nexweşî') && /\d+ ders/.test(rl), rl);
  const rpct = no => ap.evaluate(no => { const r = document.querySelector('[data-rep-student="' + no + '"] .c-pct'); return r ? r.textContent.trim() : ''; }, no);
  ok('Rapor yoklamadan: QR ile gelen öğrenci %100, ders yapılmadı işareti sayılmaz', (await rpct('20202603')) === '100%' && (await rpct('20202601')) === '100%', (await rpct('20202603')) + ' / ' + (await rpct('20202601')));
  ok('İzinli öğrenci devamsız sayılmaz (ders sayısına girmez)', (await rpct('20202602')) === '—' || (await rpct('20202602')) === '', await rpct('20202602'));

  // 6) Çocuk akademisi sınıf sorumlusu: programı yalnız GÖRÜR (Öğrenci İşleri yazar)
  await put('kidSchedule/KS1', { fireId: 'KS1', title: 'Drama Lîstik', day: new Date().getDay(), start: '10:00', end: '11:00', area: 'zarok', classId: 'KDC1', teacherNo: '72026001', teacher: 'Mamosteya Zarokan' });
  const kp = await login(await mk(), '96202612', 'Head1234');
  await goA(kp, 'schedule'); await kp.waitForTimeout(2000);
  ok('Çocuk sınıf sorumlusu programda ders ekleyebilir', (await txt(kp)).includes('Dersê Zêde Bike'));
  ok('Çocuk programında ders görünür', (await kp.locator('[data-khs-row]').count()) === 1);
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
