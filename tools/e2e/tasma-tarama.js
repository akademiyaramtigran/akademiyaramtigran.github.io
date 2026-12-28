// Uçtan uca TAŞMA taraması — çalıştırma: tools/README.md → "E2E"
// Her rol paneli dar telefon ekranında (KU 360px, TR 320px) açılır, tüm menüler / rapor adımları dolaşılır; yatay taşma (sayfa ya da öğe sağ kenarı ekran dışı),
// ekrana sığmayan sabit paneller (üst/alt kenar dışı) ve sayfa hataları aranır. Kaydırılabilir (overflow-x:auto/scroll) kapların içi taşma sayılmaz.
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
  // Uzun adlar / çok öğrenci: taşmayı zorlayan veri
  await put('idx_staff/1000', { no: '1000', lvl: 'admin' }); await put('teachers/TA', { no: '1000', name: 'Admin Ana Yönetici Çok Uzun Bir Ad Soyad', isAdmin: true, area: 'genel' }); await signUp('1000@ogretmen.aat', 'Admin123');
  await put('idx_staff/96202611', { no: '96202611', lvl: 'head', area: 'tiyatro' }); await put('teachers/TH', { id: 'TH', no: '96202611', name: 'Berpirsa Şanoyê Mehmetoğlu Karadeniz', isHead: true, area: 'tiyatro' }); await signUp('96202611@ogretmen.aat', 'Head1234');
  await put('idx_staff/96202699', { no: '96202699', lvl: 'head', area: 'genel' }); await put('teachers/TG', { id: 'TG', no: '96202699', name: 'Berpirsê Giştî', isHead: true, area: 'genel' }); await signUp('96202699@ogretmen.aat', 'Head1234');
  await put('idx_staff/96202612', { no: '96202612', lvl: 'head', area: 'drama' }); await put('teachers/TK', { id: 'TK', no: '96202612', name: 'Head Drama', isHead: true, area: 'drama' }); await signUp('96202612@ogretmen.aat', 'Head1234');
  await put('idx_staff/98202601', { no: '98202601', lvl: 'registrar' }); await put('teachers/TR', { id: 'TR', no: '98202601', name: 'Karûbar', isRegistrar: true, area: 'genel' }); await signUp('98202601@ogretmen.aat', 'Reg12345');
  await put('idx_staff/50202601', { no: '50202601', lvl: 'teacher' }); await put('teachers/T50', { id: 'T50', no: '50202601', name: 'Mamoste Şano Muhammed Karakoç', area: 'tiyatro' }); await signUp('50202601@ogretmen.aat', 'Tea12345');
  const nos = [];
  for (let i = 0; i < 14; i++) { const no = '202026' + (10 + i); nos.push(no); await put('idx_students/' + no, { no }); await put('students/S' + i, { no, name: i % 3 === 0 ? 'Rojîn Aram Mehmetoğlu Karadeniz Yıldırım' : 'Baran Şêx ' + i, area: 'tiyatro', fireId: 'S' + i, id: 200 + i }); }
  await signUp('20202610@ogrenci.aat', 'Stu12345');
  await put('classes/C1', { kind: 'area', area: 'tiyatro', name: '1. Sînif Şanoyê Pêşketî', studentNos: nos, teacherNos: ['50202601'], teacherNames: ['Mamoste Şano Muhammed Karakoç'] });
  await put('classes/G1', { kind: 'general', area: 'genel', name: 'Giştî', studentNos: nos, teacherNos: [] });
  const gun = ['Yekşem', 'Dûşem', 'Sêşem', 'Çarşem', 'Pêncşem', 'Înî', 'Şemî'][new Date().getDay()];
  const dd = k => { const d = new Date(); d.setDate(d.getDate() - k); return d.toISOString().slice(0, 10); };
  await put('schedule/L1', { id: 11, fireId: 'L1', area: 'tiyatro', classId: 'C1', name: 'Nivîskariya Şanoyê û Teoriya Dramayê', day: gun, start: '00:01', end: '23:58', teacherNo: '50202601', teacherName: 'Mamoste Şano Muhammed Karakoç', lessonType: 'main' });
  await put('schedule/L2', { id: 12, fireId: 'L2', area: 'genel', classId: 'G1', name: 'Dîroka Hunerê', day: 'Dûşem', start: '10:00', end: '11:00', teacherNo: '50202601', teacherName: 'Mamoste Şano Muhammed Karakoç', lessonType: 'main' });
  // Ödev kartı (teslim kutusu / teslim listesi) da taşma taramasına girsin: uzun başlık + süresi geçmiş ve açık ödev
  await put('classPosts/HW1', { classId: 'C1', area: 'tiyatro', className: '1. Sînif', type: 'odev', title: 'Monolog çalışması ve sahne analizi için uzun bir ödev başlığı', body: 'Ayrıntılı açıklama '.repeat(8), due: '2099-01-01', files: [], teacherNo: '50202601', teacherName: 'Mamoste Şano Muhammed Karakoç', priv: false, createdAt: new Date(), dueAt: new Date(Date.now() + 86400000), allowLate: false });
  await put('classPosts/HW2', { classId: 'C1', area: 'tiyatro', className: '1. Sînif', type: 'odev', title: 'Süresi geçmiş ödev', body: '', due: '2020-01-01', files: [], teacherNo: '50202601', teacherName: 'Mamoste Şano Muhammed Karakoç', priv: false, createdAt: new Date(), dueAt: new Date(Date.now() - 86400000), allowLate: false });
  await put('lessons/D1', { name: 'Nivîskariya Şanoyê û Teoriya Dramayê', area: 'tiyatro', category: 'main', classId: 'C1', teacherNos: ['50202601'], teacherNames: ['Mamoste Şano Muhammed Karakoç'] });
  const rec = o => ({ mapValue: { fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }])) } });
  for (const k of [7, 14, 21]) await fetch(`${FS}/attendance/11-${dd(k)}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { endedAt: { integerValue: '1' }, lessonId: { stringValue: '11' }, classId: { stringValue: 'C1' }, area: { stringValue: 'tiyatro' }, date: { stringValue: dd(k) }, records: rec(Object.fromEntries(nos.map((_, i) => ['' + (200 + i), i % 4 === 0 ? 'off' : 'on']))) } }) });
  await put('idx_kidstaff/72026001', { no: '72026001' }); await put('kidTeachers/72026001', { no: '72026001', name: 'Mamoste Zarokan Dirêj', area: 'drama' }); await signUp('72026001@zmamoste.aat', 'Kid12345');
  await put('idx_guardians/92026001', { no: '92026001' }); await put('guardians/92026001', { no: '92026001', name: 'Parent One', phone: '0532' }); await signUp('92026001@veli.aat', 'Vel12345');
  await put('kids/K1', { no: '82026001', name: 'Zarokê Bi Navekî Pir Dirêj Mehmetoğlu', area: 'drama', guardianNos: ['92026001'] });
  await put('kidClasses/KC1', { kind: 'area', area: 'drama', name: 'Kid Class', studentNos: ['82026001'], teacherNos: ['72026001'], teacherNames: ['Mamoste Zarokan Dirêj'] });
  await put('kidSchedule/KL1', { id: 'KL1', title: 'Drama Game', area: 'drama', classId: 'KC1', day: new Date().getDay(), start: '10:00', end: '11:00', teacherNo: '72026001' });

  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const errs = [], found = [], visited = {};
  const mk = async (lang, w) => { const c = await b.newContext({ viewport: { width: w, height: 740 }, isMobile: true, hasTouch: true }); await routes(c);
    await c.addInitScript(l => { try { localStorage.setItem('aat-gdpr-consent', '1'); localStorage.setItem('aat-lang', l); localStorage.setItem('zarok-lang', l); } catch (_) {} }, lang); return c; };
  const L = { tr: { tk: 'Giriş Yap', m: 'Öğretmen', s: 'Öğrenci' }, ku: { tk: 'Têkeve', m: 'Mamoste', s: 'Xwendekar' } };
  const check = async (p, where) => {
    // Gerçek cihaz genişliği (mobil emülasyonda taşma olunca innerWidth sayfayla birlikte büyür; bu yüzden istenen genişlik dışarıdan verilir)
    const r = await p.evaluate(([iw, ih]) => {
      const out = [];
      const clipped = e => { for (let a = e.parentElement; a && a !== document.body && a !== document.documentElement; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { const r = a.getBoundingClientRect(); if (r.right <= iw + 1 && r.left >= -1) return true; } } return false; };
      const sw = document.documentElement.scrollWidth; if (sw > iw + 1) out.push('SAYFA yatay kayar: scrollWidth=' + sw + ' > ' + iw);
      const desc = e => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' «' + (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '»';
      for (const e of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        if (cs.position === 'fixed') { if (r.left < iw && r.right > 0 && r.top < ih && r.bottom > 0 && (r.top < -1 || r.bottom > ih + 1) && r.height > ih * 0.5) out.push('SABİT panel ekrana sığmıyor: ' + desc(e) + ' top=' + Math.round(r.top) + ' bottom=' + Math.round(r.bottom) + ' (ekran ' + ih + ')'); continue; }
        if (r.left >= iw || r.right <= 0) continue;
        if (r.right > iw + 1 && !clipped(e)) out.push('taşıyor: ' + desc(e) + ' sağ=' + Math.round(r.right) + ' > ' + iw);
      }
      return [...new Set(out)].slice(0, 6);
    }, [p.viewportSize().width, p.viewportSize().height]);
    r.forEach(x => found.push(where + ' · ' + x));
  };
  const login = async (lang, w, no, pw, role) => { const ctx = await mk(lang, w); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.dismiss());
    await p.goto('http://localhost:8765/app/?emu=1&dvcut=2000-01-01'); await p.waitForSelector('text=' + L[lang].tk, { timeout: 60000 });
    await check(p, lang + w + ' giriş');
    await p.getByText(L[lang][role], { exact: true }).first().click();
    await p.locator('input.inp').first().fill(no); await p.locator('input[type=password]').first().fill(pw);
    await p.getByText(L[lang].tk, { exact: true }).last().click(); await p.waitForTimeout(7000); return p; };
  const click = (p, q) => p.evaluate(q => { const e = document.querySelector(q); if (e) { e.click(); return true; } return false; }, q).then(r => p.waitForTimeout(800).then(() => r));
  const closeMenu = p => p.waitForTimeout(300);   // menü öğeye basınca kendiliğinden kapanır (onSelect + onClose)
  const crawl = async (p, lang, w, who) => {
    const W = lang + w + ' ' + who; visited[W] = [];
    await check(p, W + ' · ana');
    const keys = await p.evaluate(() => [...new Set([...document.querySelectorAll('.sm-it[data-key],.pano-tile[data-key],[data-tab]')].map(e => e.dataset.key || e.dataset.tab))]);
    for (const k of keys) {
      const ok = await click(p, '.sm-it[data-key="' + k + '"],.pano-tile[data-key="' + k + '"],[data-tab="' + k + '"]'); if (!ok) continue;
      await closeMenu(p); await p.waitForTimeout(500); visited[W].push(k); await check(p, W + ' · ' + k);
      if (k === 'reports') {
        for (const seq of [['[data-rw-acad="aat"]', '[data-rw-type="devam"]', '[data-rw-who="student"]'], ['[data-rw-view="student"]'], ['[data-rw-who="teacher"]'],
          ['[data-rw-type="eval"]', '[data-rw-who="student"]'], ['[data-rw-type="analiz"]', '[data-rw-who="student"]'], ['[data-rw-new]', '[data-rw-sect="lists"]', '[data-rw-acad="aat"]', '[data-rw-type="list"]'], ['[data-rw-type="tlist"]'], ['[data-rw-archive]']]) { for (const q of seq) await click(p, q); await check(p, W + ' · rapor ' + seq.join(' ')); }
      }
      if (k === 'attendance') { await click(p, '[data-att-lesson]'); await click(p, '[data-start-lesson]'); await p.waitForTimeout(1500); await check(p, W + ' · yoklama listesi'); }
      for (const q of ['[data-noatt-fix]', '[data-fixday-open]', '[data-lesson-new]', '[data-ann-new]']) { if (await click(p, q)) { await check(p, W + ' · ' + k + ' ' + q); await p.keyboard.press('Escape'); } }
    }
  };
  for (const [lang, w] of [['ku', 360], ['tr', 320]]) {
    for (const [no, pw, role, who] of [['1000', 'Admin123', 'm', 'yönetici'], ['98202601', 'Reg12345', 'm', 'öğrenci işleri'], ['96202611', 'Head1234', 'm', 'bölüm sorumlusu'], ['96202699', 'Head1234', 'm', 'genel sorumlu'],
      ['96202612', 'Head1234', 'm', 'çocuk sorumlusu'], ['50202601', 'Tea12345', 'm', 'öğretmen'], ['20202610', 'Stu12345', 's', 'öğrenci']]) {
      const p = await login(lang, w, no, pw, role); await crawl(p, lang, w, who); await p.context().close(); }
    for (const [r, no, pw, who] of [['g', '92026001', 'Vel12345', 'veli'], ['t', '72026001', 'Kid12345', 'çocuk öğretmeni']]) {
      const ctx = await mk(lang, w); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(no + ': ' + e.message)); p.on('dialog', d => d.dismiss());
      await p.goto('http://localhost:8765/zarok/app/?emu=1'); await p.waitForSelector('#l-no', { timeout: 30000 }); await check(p, lang + w + ' zarok giriş');
      await p.click('.roles button:nth-child(' + (r === 't' ? 2 : 1) + ')'); await p.fill('#l-no', no); await p.fill('#l-pw', pw); await p.click('.login .btn');
      await p.waitForSelector('.top', { timeout: 30000 }); await p.waitForTimeout(2500);
      await crawl(p, lang, w, 'zarok ' + who); await ctx.close(); }
  }
  const thin = Object.entries(visited).filter(([, v]) => v.length < 3).map(([k, v]) => k + ' yalnız ' + v.length + ' sekme');
  console.log('KAPSAM: ' + Object.entries(visited).map(([k, v]) => k + '=' + v.length).join(', '));
  thin.forEach(x => found.push('KAPSAM yetersiz: ' + x));
  const uniq = [...new Set(found)];
  console.log(uniq.join('\n'));
  console.log((uniq.length || errs.length ? '❌ ' : '✅ ') + 'Taşma taraması: ' + uniq.length + ' sorun' + (errs.length ? ' · sayfa hatası: ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); process.exit(uniq.length || errs.length ? 1 : 0);
})().catch(e => { console.error('HATA', e); process.exit(1); });
