// Uçtan uca test — çalıştırma: tools/README.md → "E2E"
// E2E: Ana akademi sınıfları — alan sınıfı + ders programı, genel sınıf (tüm alanlardan),
//      atölye (aç → öğrenci/öğretmen ata → yoklama → kapat), öğrenci/öğretmen görünürlüğü, rapor filtresi
const { chromium } = require('playwright-core');
const fs = require('fs');
const FBV = require('firebase/package.json').version;
const P = 'aram2026-a9fd7';
const NM = require('path').dirname(require.resolve('firebase/package.json')) + '/../';
const FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const H = { 'Content-Type': 'application/json', 'Authorization': 'Bearer owner' };
const val = v => v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(val) } } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
const put = (path, obj) => fetch(`${FS}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, val(v)])) }) }).then(r => { if (!r.ok) throw new Error('seed ' + path + ' ' + r.status); });
const enc = v => v === null ? { nullValue: null } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : v instanceof Date ? { timestampValue: v.toISOString() } : { stringValue: String(v) };
const putO = (path, o) => fetch(`${FS}/${path}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])) }) }).then(r => { if (!r.ok) throw new Error('seed ' + path + ' ' + r.status); });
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
const clickText = (p, text, top) => p.evaluate(([t, top]) => {
  if (top) { const mv = [...document.querySelectorAll('.sm-it,.pano-tile')].filter(x => x.getClientRects().length); const m = mv.find(x => x.textContent.trim() === t) || mv.find(x => x.textContent.includes(t)); if (m) { m.click(); return; } }
  const ok = x => { const r = x.getBoundingClientRect(); return r.width > 0 && (!top || (r.top > 60 && r.top < 260)); };
  // Önce ekrandaki, yoksa yatay şeritte kaymış olanı al (kapalı yan menüdeki kopyalar -left ile elenir)
  const b = [...document.querySelectorAll('button')].filter(x => x.textContent.includes(t) && x.offsetParent !== null && ok(x))
    .sort((a, c) => (a.getBoundingClientRect().left < -200) - (c.getBoundingClientRect().left < -200))[0];
  if (!b) throw new Error('düğme yok: ' + t); b.scrollIntoView({ inline: 'center', block: 'nearest' }); b.click();
}, [text, top]);

const goA = (pg, k) => pg.evaluate(k => document.querySelector('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]').click(), k);
(async () => {
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' }); await put('teachers/TA', { id: 'TA', no: '50202601', name: 'Mamoste Şano', area: 'tiyatro' }); await signUp('50202601@ogretmen.aat', 'Tea12345');
  await put('idx_staff/50202602', { no: '50202602', lvl: 'teacher' }); await put('teachers/TB', { id: 'TB', no: '50202602', name: 'Mamoste Drama', area: 'tiyatro' }); await signUp('50202602@ogretmen.aat', 'Tea12345');
  await put('idx_staff/50202699', { no: '50202699', lvl: 'teacher' }); await put('teachers/TZ', { id: 'TZ', no: '50202699', name: 'Mamoste Muzik', area: 'muzik' });
  await put('idx_staff/96000002', { no: '96000002', lvl: 'head', area: 'genel' }); await put('teachers/HG', { id: 'HG', no: '96000002', name: 'Berpirsê Giştî', area: 'genel', isHead: true }); await signUp('96000002@ogretmen.aat', 'Head1234');
  await put('idx_students/20202601', { no: '20202601' }); await put('students/S1', { no: '20202601', name: 'Rojîn Aram', area: 'tiyatro', fireId: 'S1' });
  await put('idx_students/20202602', { no: '20202602' }); await put('students/S2', { no: '20202602', name: 'Baran Şêx', area: 'tiyatro', fireId: 'S2' });
  await put('classes/C1', { kind: 'area', name: '1. Sînif', area: 'tiyatro', studentNos: ['20202601', '20202602'], teacherNos: ['50202601'], teacherNames: ['Mamoste Şano'] });
  const out = []; const ok = (n, c, x) => { const l = (c ? '✅ ' : '❌ ') + n + (x ? ' — ' + x : ''); out.push(l); console.log('STEP ' + l); };
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [];
  const mk = async (w) => { const c = await b.newContext({ viewport: { width: w || 1280, height: 900 } }); await routes(c);
    await c.addInitScript(() => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', 'ku'); } catch (_) {} }); return c; };
  const login = async (no, pw, w) => {
    const p = await (await mk(w)).newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.accept());
    await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=Têkeve', { timeout: 60000 });
    await p.getByText('Mamoste', { exact: true }).first().click();
    await p.locator('input.inp').first().fill(no); await p.locator('input[type=password]').first().fill(pw);
    await p.getByText('Têkeve', { exact: true }).last().click(); await p.waitForTimeout(7000); return p;
  };
  const goA = (pg, k) => pg.evaluate(k => document.querySelector('.pano-tile[data-key="' + k + '"],.sm-it[data-key="' + k + '"]').click(), k);
  const msgs = async () => ((await fetch(`${FS}/messages?pageSize=50`, { headers: H }).then(r => r.json())).documents || []);
  const ta = await login('50202601', 'Tea12345', 430);
  // 1) Ödev: tek sınıflı öğretmende "Hemû sinif / Xwendekarên taybet" seçimi hemen görünür; öğrenciye özel gönderim
  await goA(ta, 'myclass'); await ta.waitForTimeout(1500);
  ok('Tek sınıflı öğretmende "kime" seçimi (tüm sınıf / seçilen öğrenciler) hemen görünür', (await ta.locator('[data-post-to]').count()) === 1);
  await ta.click('[data-to="pick"]'); await ta.waitForTimeout(400);
  await ta.locator('[data-pick-st="20202601"] input').check();
  await ta.locator('input[placeholder="Sernav"]').fill('Ödeva taybet'); await ta.locator('textarea').first().fill('Tenê ji Rojînê re');
  await ta.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.textContent.includes('Bişîne') && x.offsetParent).pop().click()); await ta.waitForTimeout(2000);
  const cp = ((await fetch(`${FS}/classPosts?pageSize=20`, { headers: H }).then(r => r.json())).documents || []).find(d => d.fields.title && d.fields.title.stringValue === 'Ödeva taybet');
  ok('Öğrenciye özel ödev kaydedildi (yalnız Rojîn)', !!cp && JSON.stringify(cp.fields.studentNos || {}).includes('20202601') && !JSON.stringify(cp.fields.studentNos || {}).includes('20202602'));
  // 2) Mesaj: bölüm öğretmeni + genel sorumlu
  await ta.click('[data-hub-tab="messages"]'); await ta.waitForTimeout(800);
  await ta.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.includes('Peyamek Nû')).click()); await ta.waitForTimeout(500);
  const rcpItems = async (pg, root) => { root = root || '[data-recipient-picker]'; const types = await pg.evaluate(r => [...document.querySelectorAll(r + ' [data-rcp-type]')].map(x => x.dataset.rcpType), root); const out = [];
    for (const ty of types) { await pg.evaluate(([r, t]) => document.querySelector(r + ' [data-rcp-type="' + t + '"]').click(), [root, ty]); await pg.waitForTimeout(150);
      out.push(...await pg.evaluate(r => [...document.querySelectorAll(r + ' [data-rcp-item]')].map(x => ({ v: x.dataset.rcpItem, t: x.textContent })), root)); } return out; };
  const rcpPick = async (pg, match, root) => { root = root || '[data-recipient-picker]'; const types = await pg.evaluate(r => [...document.querySelectorAll(r + ' [data-rcp-type]')].map(x => x.dataset.rcpType), root);
    for (const ty of types) { await pg.evaluate(([r, t]) => document.querySelector(r + ' [data-rcp-type="' + t + '"]').click(), [root, ty]); await pg.waitForTimeout(150);
      const ok = await pg.evaluate(([r, m]) => { const e = [...document.querySelectorAll(r + ' [data-rcp-item]')].find(x => x.dataset.rcpItem === m || x.textContent.includes(m)); if (e) { e.click(); return true; } return false; }, [root, match]); if (ok) return true; } return false; };
  const opts = (await rcpItems(ta)).map(o => o.v + '|' + o.t);
  ok('Alıcılar: yönetici, bölüm sorumlusu, genel sorumlu, bölüm öğretmeni', opts.some(o => o.startsWith('admin|')) && opts.some(o => o.startsWith('head|')) && opts.some(o => o.startsWith('genhead|')) && opts.some(o => /^c_.*Mamoste Drama/.test(o)), opts.join(' ; '));
  ok('Alıcılar: başka bölümün öğretmeni listede yok (yalnız kendi bölümü)', !opts.some(o => /Mamoste Muzik/.test(o)), opts.join(' ; '));
  const sendTo = async (val, subj) => {
    await rcpPick(ta, val);
    await ta.locator('input[placeholder="Sernav..."]').fill(subj); await ta.locator('textarea').first().fill('Silav');
    await ta.evaluate(() => [...document.querySelectorAll('button')].filter(x => x.textContent.includes('Bişîne') && x.offsetParent).pop().click()); await ta.waitForTimeout(2200);
  };
  const colVal = opts.find(o => /^c_.*Mamoste Drama/.test(o)).split('|')[0];
  await sendTo(colVal, 'Ji bo hevalê beşê');
  await ta.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.includes('Peyamek Nû')).click()); await ta.waitForTimeout(500);
  await sendTo('genhead', 'Ji bo berpirsê giştî');
  const ms = await msgs();
  const m1 = ms.find(d => d.fields.subject && d.fields.subject.stringValue === 'Ji bo hevalê beşê'), m2 = ms.find(d => d.fields.subject && d.fields.subject.stringValue === 'Ji bo berpirsê giştî');
  ok('Bölüm öğretmenine mesaj kaydedildi (toTeacherNo)', !!m1 && m1.fields.toTeacherNo.stringValue === '50202602' && m1.fields.toRole.stringValue === 'teacher');
  ok('Genel sorumluya mesaj kaydedildi (toRole head, toArea genel)', !!m2 && m2.fields.toRole.stringValue === 'head' && m2.fields.toArea.stringValue === 'genel');
  // 3) Alıcı tarafında görünür
  const tb = await login('50202602', 'Tea12345', 430);
  await goA(tb, 'myclass').catch(() => {}); await tb.waitForTimeout(500);
  await tb.evaluate(() => { const b = document.querySelector('[data-hub-tab="messages"]'); b && b.click(); }); await tb.waitForTimeout(1200);
  ok('Bölüm öğretmeni mesajı gelen kutusunda görür', (await tb.evaluate(() => document.body.innerText)).includes('Ji bo hevalê beşê'));
  const hg = await login('96000002', 'Head1234');
  await goA(hg, 'messages'); await hg.waitForTimeout(1500);
  ok('Genel sorumlu mesajı gelen kutusunda görür', (await hg.evaluate(() => document.body.innerText)).includes('Ji bo berpirsê giştî'));
  // 4) Kişisel silme: alıcı gelen mesajı siler → yalnız kendisinden gizlenir; gönderen de gönderdiğini siler
  const delFirst = async (pg, subj) => { await pg.evaluate(() => { const b = [...document.querySelectorAll('.c-seg button,button')].find(x => /Gihîştî|Inbox/.test(x.textContent) && x.offsetParent); b && b.click(); }); await pg.waitForTimeout(300);
    const n = await pg.evaluate(subj => { const row = [...document.querySelectorAll('.c-row')].find(r => r.textContent.includes(subj)); const b = row && row.querySelector('[data-msg-del]'); if (b) b.click(); return !!b; }, subj); await pg.waitForTimeout(1800); return n; };
  ok('Alıcı öğretmen gelen mesajda silme düğmesini görür', await delFirst(tb, 'Ji bo hevalê beşê'));
  ok('Silinen mesaj alıcının listesinden kalkar', !(await tb.evaluate(() => document.body.innerText)).includes('Ji bo hevalê beşê'));
  ok('Belge herkes için silinmedi (gönderende duruyor)', !!(await msgs()).find(d => d.fields.subject && d.fields.subject.stringValue === 'Ji bo hevalê beşê'));
  await ta.reload(); await ta.waitForTimeout(500);
  const ta2 = await login('50202601', 'Tea12345', 430);
  await goA(ta2, 'myclass').catch(() => {}); await ta2.evaluate(() => { const b = document.querySelector('[data-hub-tab="messages"]'); b && b.click(); }); await ta2.waitForTimeout(1500);
  await ta2.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Şandî|Sent/.test(x.textContent) && x.offsetParent); b && b.click(); }); await ta2.waitForTimeout(400);
  const sd = await ta2.evaluate(subj => { const row = [...document.querySelectorAll('.c-row')].find(r => r.textContent.includes(subj)); const b = row && row.querySelector('[data-msg-del]'); if (b) b.click(); return !!b; }, 'Ji bo berpirsê giştî'); await ta2.waitForTimeout(1800);
  ok('Gönderen "Gönderilenler"de silme düğmesini görür ve siler', sd && !(await ta2.evaluate(() => document.body.innerText)).includes('Ji bo berpirsê giştî'));
  await hg.reload(); const hg2 = await login('96000002', 'Head1234'); await goA(hg2, 'messages'); await hg2.waitForTimeout(1500);
  ok('Gönderenin silmesi alıcıdaki mesajı etkilemez', (await hg2.evaluate(() => document.body.innerText)).includes('Ji bo berpirsê giştî'));
  // 5) Duyuru: öğretmen aldığı duyuruyu kendi listesinden siler (belge durur, öbür öğretmen görmeye devam eder)
  await put('announcements/ANN1', { title: 'Ragihandina Giştî', msg: 'Civîn sibê', senderRole: 'admin', senderName: 'Rêveber', targets: ['all'], createdAt: new Date() });
  await tb.reload().catch(() => {}); const tb2 = await login('50202602', 'Tea12345', 430); await goA(tb2, 'announce'); await tb2.waitForTimeout(1500);
  ok('Öğretmen gelen duyuruyu görür', (await tb2.evaluate(() => document.body.innerText)).includes('Ragihandina Giştî'));
  await tb2.evaluate(() => document.querySelector('[data-ann-del]').click()); await tb2.waitForTimeout(1800);
  ok('Silinen duyuru yalnız o öğretmenin listesinden kalkar', !(await tb2.evaluate(() => document.body.innerText)).includes('Ragihandina Giştî') && (await list('announcements')).some(d => d.name.endsWith('/ANN1')));
  const ta3 = await login('50202601', 'Tea12345', 430); await goA(ta3, 'announce'); await ta3.waitForTimeout(1500);
  ok('Diğer öğretmen duyuruyu görmeye devam eder', (await ta3.evaluate(() => document.body.innerText)).includes('Ragihandina Giştî'));
  // 6) Toplu mesaj (öğrenci başına ayrı kayıt): "Gönderilenler"den silince BÜTÜN kayıtlar listeden kalkar, öğrencilerde durur
  const now6 = new Date();
  for (const [i, no] of [['1', '20202601'], ['2', '20202602']]) await putO('messages/BULK' + i, { senderId: 'TA', fromId: 'TA', fromType: 'teacher', from: 'Mamoste Şano', to: 'Hemû Xwendekarên Min', type: 'bulk', bulkId: 'b_TA_1', subject: 'Peyama toplu', body: 'Silav', recipientId: 's_S' + i, recipientNo: no, createdAt: now6, time: '2026-11-09 11:46', read: true });
  const ta4 = await login('50202601', 'Tea12345', 430); await goA(ta4, 'myclass').catch(() => {}); await ta4.evaluate(() => { const b = document.querySelector('[data-hub-tab="messages"]'); b && b.click(); }); await ta4.waitForTimeout(1500);
  await ta4.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Şandî|Sent/.test(x.textContent) && x.offsetParent); b && b.click(); }); await ta4.waitForTimeout(500);
  ok('Toplu mesaj "Gönderilenler"de tek satır', (await ta4.evaluate(() => [...document.querySelectorAll('.c-row')].filter(r => r.textContent.includes('Peyama toplu')).length)) === 1);
  await ta4.evaluate(() => { const row = [...document.querySelectorAll('.c-row')].find(r => r.textContent.includes('Peyama toplu')); row.querySelector('.c-row-main').click(); }); await ta4.waitForTimeout(700);
  await ta4.evaluate(() => document.querySelector('[data-msg-del]').click()); await ta4.waitForTimeout(2200);
  ok('Toplu mesaj silinince gönderilenler listesinden tamamen kalkar (ikinci kayıt görünmez)', !(await ta4.evaluate(() => document.body.innerText)).includes('Peyama toplu'));
  ok('Öğrencilerdeki kayıtlar silinmedi', (await msgs()).filter(d => d.fields.subject && d.fields.subject.stringValue === 'Peyama toplu').length === 2);
  // 7) Öğretmen kendi öğrencilerinin listesini PDF / Excel alır
  const ta7 = await login('50202601', 'Tea12345', 430); await goA(ta7, 'students'); await ta7.waitForTimeout(1500);
  ok('Öğretmen "Xwendekarên Min" ekranında PDF + Excel düğmeleri var', (await ta7.locator('[data-ms-pdf]').count()) === 1 && (await ta7.locator('[data-ms-csv]').count()) === 1);
  const [dl7] = await Promise.all([ta7.waitForEvent('download'), ta7.click('[data-ms-csv]')]);
  const csv7 = require('fs').readFileSync(await dl7.path(), 'utf8');
  ok('Excel listesi: seçili sınıfın öğrencileri (ad, numara)', csv7.includes('Rojîn Aram') && csv7.includes('20202601') && csv7.includes('Baran Şêx'), csv7.replace(/\n/g, ' | ').slice(0, 160));
  ok('Tek sınıfı olan öğretmende sınıf adı başlıkta, seçici yok', (await ta7.locator('[data-ms-oneclass]').count()) === 1 && (await ta7.locator('[data-ms-classes]').count()) === 0 && (await ta7.locator('[data-ms-oneclass]').innerText()).includes('1. Sînif'));
  await goA(ta7, 'home'); await ta7.waitForTimeout(800);
  ok('Ana sayfa yalnız haftalık program (öğrenci listesi / aktif ders kartı yok); menüde QR okut yok, Erk û Peyam adı var', (await ta7.locator('[data-week-program]').count()) === 1 && !(await ta7.evaluate(() => document.body.innerText)).includes('Xwendekarên Min\n') && (await ta7.locator('.sm-it[data-key="scanner"],.pano-tile[data-key="scanner"]').count()) === 0 && (await ta7.evaluate(() => [...document.querySelectorAll('[data-key="myclass"]')].some(e => e.textContent.includes('Erk û Peyam') && !e.textContent.includes('Sinifa Min')))), JSON.stringify(await ta7.evaluate(() => ({ wp: document.querySelectorAll('[data-week-program]').length, sc: document.querySelectorAll('[data-key="scanner"]').length, my: [...document.querySelectorAll('[data-key="myclass"]')].map(e => e.textContent), hasList: document.body.innerText.includes('Xwendekarên Min\n') }))));
  ok('Sayfa hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(out.join('\n')); await b.close(); process.exit(out.some(l => l.startsWith('❌')) ? 1 : 0);
})().catch(e => { console.error('E2E HATA', e); process.exit(1); });
