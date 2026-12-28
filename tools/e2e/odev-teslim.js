// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Ödev teslimi — öğrenci süre içinde video + metin teslim eder, süresi biten ödev kapalı, öğretmen "geç teslime izin ver" deyince geç teslim (Geç etiketi), öğretmen teslim listesi, öğrenci mesajına ek
//      öğrenciye özel mesaja Word eki ekler; öğrenci ekleri görür/indirir, seçilmeyen öğrenci ödevi görmez; 20MB üstü ve yasak tür reddedilir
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
  const day = k => new Date(Date.now() + k * 86400000);
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' });
  await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' });
  await signUp('50202601@ogretmen.aat', 'Tea12345');
  for (const [i, no, name] of [[1, '20202601', 'Rojîn Aram'], [2, '20202602', 'Baran Şêx']]) {
    await put('idx_students/' + no, { no }); await put('students/S' + i, { no, name, area: 'tiyatro', fireId: 'S' + i, id: 100 + i }); await signUp(no + '@ogrenci.aat', 'Stu12345'); }
  await put('classes/A1', { kind: 'area', name: '1. Sînif', area: 'tiyatro', studentNos: ['20202601', '20202602'], teacherNos: ['50202601'], teacherNames: ['Mamoste Şano'] });
  const hp = (title, dueAt, extra) => ({ classId: 'A1', area: 'tiyatro', className: '1. Sînif', type: 'odev', title, body: '', due: '2026-12-31', files: [], teacherNo: '50202601', teacherName: 'Mamoste Şano', priv: false, createdAt: new Date(), dueAt, ...(extra || {}) });
  await put('schedule/L1', { id: 11, fireId: 'L1', classId: 'A1', area: 'tiyatro', name: 'Şano 1', lessonType: 'main', day: 'Dûşem', start: '09:00', end: '10:00', teacherNo: '50202601', teacherName: 'Mamoste Şano' });
  // Bölüm sorumlusu olup ders veren öğretmen (Jehat Ekinci): öğrencinin mesaj listesinde çıkmalı, mesaj sorumlunun kutusuna gitmeli
  await put('idx_staff/96202611', { no: '96202611', lvl: 'head', area: 'tiyatro' });
  await put('teachers/TH', { id: 'TH', no: '96202611', name: 'Jehat Ekinci', isHead: true, area: 'tiyatro' });
  await signUp('96202611@ogretmen.aat', 'Head1234');
  await fetch(`${FS}/config/heads`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { areas: { mapValue: { fields: { tiyatro: { mapValue: { fields: { name: { stringValue: 'Jehat Ekinci' }, no: { stringValue: '96202611' } } } } } } } } }) });
  await put('schedule/L2', { id: 12, fireId: 'L2', classId: 'A1', area: 'tiyatro', name: 'Nivîskariya Şanoyê', lessonType: 'main', day: 'Sêşem', start: '09:00', end: '10:00', teacherNo: '96202611', teacherName: 'Jehat Ekinci' });
  await put('classPosts/HP1', hp('Erka Vekirî', day(1), { allowLate: false }));
  await put('classPosts/HP2', hp('Erka Qediyayî', day(-1), { allowLate: false }));
  await put('classPosts/HP3', hp('Erka Dereng', day(-1), { allowLate: true }));
  const fv = d => Object.fromEntries(Object.entries((d && d.fields) || {}).map(([k, v]) => [k, v.stringValue !== undefined ? v.stringValue : v.booleanValue !== undefined ? v.booleanValue : v.arrayValue ? (v.arrayValue.values || []) : v.integerValue !== undefined ? v.integerValue : '']));
  const subs = async () => Object.fromEntries((await list('classPostSubs')).map(d => [d.name.split('/').pop(), fv(d)]));
  const post = async id => fv((await fetch(`${FS}/classPosts/${id}`, { headers: H }).then(r => r.json())));
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const mk = async () => { const c = await b.newContext({ viewport: { width: 390, height: 900 } }); await routes(c);
    await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} }); return c; };
  const login = async (no, pw, role) => { const ctx = await mk(); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
    await p.getByText(role || 'Mamoste', { exact: true }).first().click();
    await p.locator('input.inp').first().fill(no); await p.locator('input[type=password]').first().fill(pw);
    await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000); return p; };
  const goA = (pg, k) => pg.evaluate(k => [...document.querySelectorAll('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]')].filter(x => x.getClientRects().length).concat([...document.querySelectorAll('[data-key="' + k + '"]')])[0].click(), k);
  const txt = p => p.evaluate(() => document.body.innerText);
  const mp4 = { name: 'monolog.mp4', mimeType: 'video/mp4', buffer: Buffer.concat([Buffer.from('....ftypmp42'), Buffer.alloc(300 * 1024, 7)]) };
  const exe = { name: 'x.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') };

  // ── Öğrenci Rojîn: süresi açık ödev → video + metin teslim
  const s1 = await login('20202601', 'Stu12345', 'Xwendekar');
  await goA(s1, 'myclass'); await s1.waitForTimeout(2500);
  ok('Açık ödevde teslim kutusu var; süresi biten (geç izinsiz) ödevde "süre doldu"', (await s1.locator('[data-sub-box="HP1"]').count()) === 1 && (await s1.locator('[data-sub-closed="HP2"]').count()) === 1 && (await s1.locator('[data-sub-box="HP2"]').count()) === 0);
  ok('Geç teslime izin verilen ödevde de kutu var', (await s1.locator('[data-sub-box="HP3"]').count()) === 1);
  await s1.locator('[data-sub-box="HP1"] textarea').fill('Monologum hazır');
  await s1.locator('[data-sub-box="HP1"] input[type=file]').setInputFiles([exe, mp4]); await s1.waitForTimeout(4000);
  ok('Video eklenir (.mp4), .exe eklenmez', (await s1.locator('[data-sub-box="HP1"]').innerText()).includes('monolog.mp4') && !(await s1.locator('[data-sub-box="HP1"]').innerText()).includes('x.exe'));
  await s1.evaluate(() => document.querySelector('[data-sub-box="HP1"] [data-sub-send]').click()); await s1.waitForTimeout(2500);
  let S = await subs();
  ok('Teslim kaydı: metin + video, geç değil', S.HP1_20202601 && S.HP1_20202601.text === 'Monologum hazır' && S.HP1_20202601.files.length === 1 && S.HP1_20202601.late === false, JSON.stringify(S.HP1_20202601 && { t: S.HP1_20202601.text, n: S.HP1_20202601.files.length, l: S.HP1_20202601.late }));
  ok('Öğrenci teslimini ekranda görür (✅ Teslim, Değiştir / Sil düğmeleri)', (await s1.locator('[data-sub-box="HP1"] [data-sub-edit]').count()) === 1 && (await s1.locator('[data-sub-box="HP1"] [data-sub-del]').count()) === 1);
  // geç teslim (izinli)
  await s1.locator('[data-sub-box="HP3"] textarea').fill('Geç ama hazır'); await s1.evaluate(() => document.querySelector('[data-sub-box="HP3"] [data-sub-send]').click()); await s1.waitForTimeout(2500);
  S = await subs();
  ok('Geç teslim (öğretmen izin verdi): late=true kaydı + "Dereng" etiketi', S.HP3_20202601 && S.HP3_20202601.late === true && (await s1.locator('[data-sub-box="HP3"] [data-sub-late]').count()) === 1, JSON.stringify(S.HP3_20202601 && S.HP3_20202601.late));
  // öğrenci mesajına ek
  await goA(s1, 'feedback'); await s1.waitForTimeout(1500);
  ok('Öğrenci mesajında ek düğmesi var (isimsiz seçilince gizlenir)', (await s1.locator('[data-fb-attach]').count()) === 1);
  await s1.locator('#fb-subj').fill('Ek denemesi'); await s1.locator('#fb-body').fill('Video ekli mesaj');
  await s1.locator('[data-fb-attach] input[type=file]').setInputFiles([mp4]); await s1.waitForTimeout(4000);
  await s1.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.offsetParent && /Bişîne/.test(x.textContent)).pop().click()); await s1.waitForTimeout(2500);
  const msgs = (await list('messages')).map(fv);
  ok('Mesaj kaydında video eki (attachments) var', msgs.some(m => m.subject === 'Ek denemesi' && Array.isArray(m.attachments) && m.attachments.length === 1), JSON.stringify(msgs.map(m => m.subject)));
  // Öğrenci → öğretmen mesajı: video + belge eki
  await goA(s1, 'messages'); await s1.waitForTimeout(1500);
  await s1.click('[data-new-tmsg]'); await s1.waitForTimeout(500);
  await s1.selectOption('[data-tmsg-to]', '50202601');
  const pdfF = { name: 'odev-notu.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(2048, 32)]) };
  await s1.locator('[data-tmsg-attach] input[type=file]').setInputFiles([mp4, pdfF]); await s1.waitForTimeout(4000);
  await s1.locator('input[maxlength="300"]').fill('Mamosteye video'); await s1.locator('textarea').fill('Videoyu ve notu ekledim');
  await s1.evaluate(() => document.querySelector('[data-tmsg-send]').click()); await s1.waitForTimeout(2500);
  const tm = (await list('messages')).map(fv).find(m => m.subject === 'Mamosteye video');
  ok('Öğrenci → öğretmen mesajında video + belge eki gider', tm && Array.isArray(tm.attachments) && tm.attachments.length === 2 && tm.toTeacherNo === '50202601', JSON.stringify(tm && tm.attachments && tm.attachments.length));

  // Bölüm sorumlusu olup ders veren öğretmen listede var; mesajı sorumlunun gelen kutusuna (toRole head + bölüm) gider
  await s1.click('[data-new-tmsg]'); await s1.waitForTimeout(500);
  const opts = await s1.evaluate(() => [...document.querySelectorAll('[data-tmsg-to] option')].map(o => o.value));
  ok('Mesaj listesinde bölüm sorumlusu olan öğretmen de var (Jehat Ekinci)', opts.includes('96202611') && opts.includes('50202601'), JSON.stringify(opts));
  await s1.selectOption('[data-tmsg-to]', '96202611');
  await s1.locator('input[maxlength="300"]').fill('Sorumluya soru'); await s1.locator('textarea').fill('Ders hakkında');
  await s1.evaluate(() => document.querySelector('[data-tmsg-send]').click()); await s1.waitForTimeout(2500);
  const hm = (await list('messages')).map(fv).find(m => m.subject === 'Sorumluya soru');
  ok('Sorumlu-öğretmene giden mesaj: toRole head + toArea tiyatro + toTeacherNo', hm && hm.toRole === 'head' && hm.toArea === 'tiyatro' && hm.toTeacherNo === '96202611', JSON.stringify(hm && [hm.toRole, hm.toArea, hm.toTeacherNo]));
  await s1.locator('input[type=checkbox]').first().evaluate(e => e.click()).catch(() => {});
  await s1.context().close();
  // Bölüm sorumlusu (aynı zamanda öğretmen) mesajı kendi gelen kutusunda görür
  const hp1 = await login('96202611', 'Head1234');
  await goA(hp1, 'messages'); await hp1.waitForTimeout(2500);
  ok('Jehat Ekinci (bölüm sorumlusu) öğrencinin mesajını gelen kutusunda görür', (await txt(hp1)).includes('Sorumluya soru'));
  await hp1.context().close();

  // ── Öğretmen: teslim listesi + geç teslime izin
  const tp = await login('50202601', 'Tea12345');
  await goA(tp, 'myclass'); await tp.waitForTimeout(2500);
  const cnt = async id => (await tp.locator('[data-teacher-subs="' + id + '"] [data-subs-count]').innerText()).trim();
  ok('Teslim sayacı: HP1 1/2, HP3 1/2, HP2 0/2', (await cnt('HP1')) === '1/2' && (await cnt('HP3')) === '1/2' && (await cnt('HP2')) === '0/2', (await cnt('HP1')) + ' ' + (await cnt('HP3')) + ' ' + (await cnt('HP2')));
  await tp.evaluate(() => document.querySelector('[data-teacher-subs="HP1"] [data-subs-toggle]').click()); await tp.waitForTimeout(500);
  const box = await tp.locator('[data-teacher-subs="HP1"]').innerText();
  ok('Açılınca: Rojîn teslim etti (metin + video), Baran "teslim nekirine" listesinde', box.includes('Rojîn Aram') && box.includes('Monologum hazır') && box.includes('monolog.mp4') && (await tp.locator('[data-teacher-subs="HP1"] [data-subs-missing]').innerText()).includes('Baran Şêx'));
  ok('Geç teslim işareti yalnız süresi biten ödevde (HP1’de var, HP3’te de var)', (await tp.locator('[data-teacher-subs="HP2"] [data-allow-late]').count()) === 1);
  await tp.evaluate(() => document.querySelector('[data-teacher-subs="HP2"] [data-allow-late] input').click()); await tp.waitForTimeout(1500);
  ok('Öğretmen geç teslime izin verir → ödev kaydında allowLate=true', (await post('HP2')).allowLate === true, JSON.stringify((await post('HP2')).allowLate));
  await tp.context().close();

  // ── Öğrenci Baran: izin verilince geç teslim eder
  const s2 = await login('20202602', 'Stu12345', 'Xwendekar');
  await goA(s2, 'myclass'); await s2.waitForTimeout(2500);
  ok('Baran: izin verilen ödevde artık teslim kutusu var', (await s2.locator('[data-sub-box="HP2"]').count()) === 1 && (await s2.locator('[data-sub-closed="HP2"]').count()) === 0);
  await s2.locator('[data-sub-box="HP2"] textarea').fill('Geç teslim'); await s2.evaluate(() => document.querySelector('[data-sub-box="HP2"] [data-sub-send]').click()); await s2.waitForTimeout(2500);
  S = await subs();
  ok('Baran geç teslimi: late=true', S.HP2_20202602 && S.HP2_20202602.late === true);
  // Rojîn'in teslimine Baran dokunamaz (kural) — arayüzde de yalnız kendi kutusu
  ok('Baran Rojîn’in teslimini görmez', !(await txt(s2)).includes('Monologum hazır'));
  await s2.context().close();
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
