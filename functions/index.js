// ════════════════════════════════════════════════════════════════════════
//  Akademîya Aram Tîgran — Cloud Functions (sunucu tarafı kullanıcı yönetimi)
//
//  Neden: Tarayıcı, başka bir kullanıcının Firebase Auth hesabını ancak o
//  kişinin ESKİ ŞİFRESİYLE değiştirip silebilir. Bu yüzden şifreler düz metin
//  (_plainPass) olarak Firestore'da tutuluyordu. Bu fonksiyon Admin SDK ile
//  çalışır; eski şifre gerekmez → _plainPass tamamen kaldırılabilir.
//
//  Yayın:   firebase deploy --only functions
//  Sonra:   app/index.html → USE_CLOUD_FUNCTIONS = true
//  Ayrıntı: FUNCTIONS.md
// ════════════════════════════════════════════════════════════════════════
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");

admin.initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 5 });

const KID_AREA_KEYS = ["zarok", "solfej", "ziman", "teori", "dalcroze", "drama", "enstruman"];
const SUFFIX = { student: "@ogrenci.aat", teacher: "@ogretmen.aat", admin: "@ogretmen.aat", guardian: "@veli.aat", kidteacher: "@zmamoste.aat" };
// Hesap yönetimi yalnızca yönetici + öğrenci işleri (basın hesap açamaz/şifre değiştiremez)
const MANAGERS = ["admin", "registrar"];
const idxId = no => String(no || "").replace(/[^A-Za-z0-9_\-.]/g, "").toLowerCase();

// Çağıranın yetki seviyesi — Firestore kurallarıyla aynı mantık (idx_staff.lvl)
async function callerLvl(auth) {
  const email = auth && auth.token && auth.token.email;
  if (!email) return null;
  if (email === "admin@aramtigran.edu") return "admin";
  if (!/@ogretmen\.aat$/.test(email)) return null;
  const d = await admin.firestore().doc("idx_staff/" + email.split("@")[0]).get();
  return d.exists ? (d.get("lvl") || "teacher") : null;
}

exports.aatUser = onCall(async (req) => {
  const lvl = await callerLvl(req.auth);
  if (!lvl || !MANAGERS.includes(lvl)) throw new HttpsError("permission-denied", "Yetki yok");

  const { action, no, role, password } = req.data || {};
  const id = idxId(no), suffix = SUFFIX[role];
  if (!id || !suffix) throw new HttpsError("invalid-argument", "no / role hatalı");

  // Personel hesapları: öğrenci işleri yalnızca "teacher" seviyesindeki (veya henüz dizinde
  // olmayan yeni) öğretmen hesaplarına dokunabilir; yönetici / basın / öğrenci işleri
  // hesaplarına ve KENDİ hesabına dokunamaz (Firestore kurallarıyla aynı ayrım).
  if (lvl !== "admin") {
    if (role === "admin") throw new HttpsError("permission-denied", "Yönetici hesabı");
    const callerId = String(req.auth.token.email).split("@")[0].toLowerCase();
    if (suffix === "@ogretmen.aat") {
      if (id === callerId) throw new HttpsError("permission-denied", "Kendi hesabı");
      const t = await admin.firestore().doc("idx_staff/" + id).get();
      // Alan sorumlusu (head) olan ana akademi öğretmeninin hesabına öğrenci işleri de dokunabilir (genel / çocuk akademisi sorumlusu ve özel kartlar hariç)
      const tl = t.exists ? (t.get("lvl") || "teacher") : "teacher", ta = t.exists ? String(t.get("area") || "") : "";
      const okHead = tl === "head" && ta && ta !== "genel" && !KID_AREA_KEYS.includes(ta);
      if (t.exists && tl !== "teacher" && !okHead) throw new HttpsError("permission-denied", "Özel personel hesabı");
    }
  }

  const email = id + suffix;
  const auth = admin.auth();

  if (action === "create" || action === "setPassword") {
    if (typeof password !== "string" || password.length < 8 || !/[0-9]/.test(password)) throw new HttpsError("invalid-argument", "Şifre en az 8 karakter ve bir rakam");
    let u = null;
    try { u = await auth.getUserByEmail(email); }
    catch (e) { if (e.code !== "auth/user-not-found") throw new HttpsError("internal", e.message); }
    // "create" mevcut bir hesabın şifresini ASLA değiştirmez (yanlışlıkla başkasının hesabını
    // ele geçirmeyi önler) → istemci sıradaki boş numaraya geçer. Şifre yenileme yalnızca "setPassword".
    if (action === "create") {
      if (u) throw new HttpsError("already-exists", "email-already-in-use");
      const n = await auth.createUser({ email, password });
      return { ok: true, uid: n.uid, email, existed: false };
    }
    if (u) { await auth.updateUser(u.uid, { password, disabled: false }); return { ok: true, uid: u.uid, email, existed: true }; }
    const n = await auth.createUser({ email, password });
    return { ok: true, uid: n.uid, email, existed: false };
  }

  if (action === "delete") {
    try {
      const u = await auth.getUserByEmail(email);
      await auth.deleteUser(u.uid);
      await admin.firestore().doc("roles/" + u.uid).delete().catch(() => {});
      return { ok: true, email };
    } catch (e) {
      if (e.code === "auth/user-not-found") return { ok: true, email, missing: true };
      throw new HttpsError("internal", e.message);
    }
  }

  throw new HttpsError("invalid-argument", "Bilinmeyen işlem");
});

// ════════════════════════════════════════════════════════════════════════
//  Anlık bildirimler (Web Push / FCM) — uygulama kapalıyken de telefona gelir.
//  Cihazlar pushTokens/{token} belgesine kaydolur: {uid,no,role,app,lang,area}.
//  app: "aat" (ana uygulama) | "zarok" (çocuk uygulaması)
//  role: student · teacher · registrar · press · admin · gate · guardian · kidteacher
// ════════════════════════════════════════════════════════════════════════
const { onDocumentCreated } = require("firebase-functions/v2/firestore");

const TX = {
  ku: { cancel: "🚫 Dersa {0} hate betal kirin", msg: "💬 Peyama nû", ann: "📢 Ragihandin", post: "📝 Ji sinifê", in: "🟢 {0} ket dersê", out: "🏠 {0} hate teslîmkirin", end: "🔔 Dersa {0} qediya — dikarin wî/wê bistînin", absent: "⚠ {0} îro nehat dersê", kidmsg: "💬 Peyam ji akademiyê", gmsg: "💬 Peyama dêûbavan" },
  tr: { cancel: "🚫 {0} dersi iptal edildi", msg: "💬 Yeni mesaj", ann: "📢 Duyuru", post: "📝 Sınıftan yeni", in: "🟢 {0} derse girdi", out: "🏠 {0} teslim edildi", end: "🔔 {0} dersi bitti — teslim alabilirsiniz", absent: "⚠ {0} bugün derse gelmedi", kidmsg: "💬 Akademiden mesaj", gmsg: "💬 Veli mesajı" },
  en: { cancel: "🚫 {0} is cancelled", msg: "💬 New message", ann: "📢 Announcement", post: "📝 New from class", in: "🟢 {0} arrived at class", out: "🏠 {0} was picked up", end: "🔔 {0}'s lesson has ended — ready for pickup", absent: "⚠ {0} did not come to class today", kidmsg: "💬 Message from the academy", gmsg: "💬 Parent message" }
};
const tx = (lang, k, a) => { const d = TX[lang] || TX.ku; return String(d[k] || TX.ku[k]).replace("{0}", a == null ? "" : a); };
const cut = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// Belirli koşula uyan cihaz kayıtları (in sorguları 30'luk parçalar)
async function tokens(app, field, values) {
  const db = admin.firestore(); let out = [];
  if (field == null) { const s = await db.collection("pushTokens").where("app", "==", app).get(); return s.docs; }
  const vals = [...new Set((Array.isArray(values) ? values : [values]).filter(v => v != null && v !== "").map(String))];
  for (let i = 0; i < vals.length; i += 30) {
    const s = await db.collection("pushTokens").where("app", "==", app).where(field, "in", vals.slice(i, i + 30)).get();
    out = out.concat(s.docs);
  }
  return out;
}
// Gönder: dile göre metin, geçersiz cihazları temizle
async function push(docs, build, link, tag) {
  const seen = new Set(), byLang = {};
  for (const d of docs) { if (seen.has(d.id)) continue; seen.add(d.id); const l = d.get("lang") || "ku"; (byLang[l] = byLang[l] || []).push(d.id); }
  const dead = [];
  for (const [lang, toks] of Object.entries(byLang)) {
    const { title, body } = build(lang);
    for (let i = 0; i < toks.length; i += 500) {
      const part = toks.slice(i, i + 500);
      const r = await admin.messaging().sendEachForMulticast({
        tokens: part,
        data: { title: cut(title, 80), body: cut(body, 180), link: link || "./", tag: tag || "aat" },
        webpush: { headers: { Urgency: "high", TTL: "86400" } }
      });
      r.responses.forEach((x, j) => { const c = x.error && x.error.code; if (c === "messaging/registration-token-not-registered" || c === "messaging/invalid-registration-token" || c === "messaging/invalid-argument") dead.push(part[j]); });
    }
  }
  await Promise.all(dead.map(t => admin.firestore().collection("pushTokens").doc(t).delete().catch(() => {})));
}
const STAFF = ["teacher", "registrar", "press", "admin", "head"];

// Deneme bildirimi: giriş yapmış kullanıcının KENDİ kayıtlı cihazlarına (Ayarlar → "Test bildirimi")
exports.pushTest = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Giriş gerekli");
  const s = await admin.firestore().collection("pushTokens").where("uid", "==", req.auth.uid).get();
  if (!s.docs.length) return { ok: false, count: 0 };
  await push(s.docs, l => ({ title: tx(l, "msg"), body: "✅ Test" }), "/app/", "aat-test");
  return { ok: true, count: s.docs.length };
});

// Ana akademi: özel / toplu mesaj
exports.pushMessage = onDocumentCreated("messages/{id}", async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  let docs = [];
  if (m.recipientNo) docs = await tokens("aat", "no", m.recipientNo);
  else if (typeof m.recipientId === "string" && m.recipientId.startsWith("t_")) {
    const t = await admin.firestore().collection("teachers").doc(m.recipientId.slice(2)).get();
    if (t.exists) docs = await tokens("aat", "no", t.get("no"));
  } else if (m.toRole === "teacher" && m.toTeacherNo) docs = (await tokens("aat", "no", m.toTeacherNo)).filter(d => d.get("role") !== "student");
  else if (m.toRole === "head" && m.toArea) docs = (await tokens("aat", "area", m.toArea)).filter(d => d.get("role") === "head");
  else if (m.recipientId === "admin" || m.toRole === "admin") docs = await tokens("aat", "role", ["admin", "registrar"]);
  else if (m.recipientGroup === "all") docs = await tokens("aat");
  else if (m.recipientGroup === "allStudents") docs = await tokens("aat", "role", "student");
  else if (m.recipientGroup === "allTeachers") docs = await tokens("aat", "role", STAFF);
  else if (m.recipientGroup === "allHeads") docs = await tokens("aat", "role", "head");
  else if (m.recipientGroup === "genHead") docs = (await tokens("aat", "area", "genel")).filter(d => d.get("role") === "head");
  else if (typeof m.recipientGroup === "string" && m.recipientGroup.startsWith("area_")) {
    docs = (await tokens("aat", "area", m.recipientGroup.slice(5))).filter(d => d.get("role") === "student");
  }
  if (!docs.length) return;
  await push(docs, l => ({ title: tx(l, "msg"), body: (m.anonymous ? "" : (m.from ? m.from + ": " : "")) + (m.subject || m.body || "") }), "/app/", "aat-msg");
});

// İzin talebi: dersin öğretmenlerine (ya da öğretmen yoksa / tüm gün için bölüm sorumlularına) bildirim; karar verilince öğrenciye bildirim (red gerekçesiyle)
const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const LRTX = {
  ku: { t: "🏷 Daxwaza destûrê", ok: "✅ Daxwaza destûrê hate pejirandin", no: "✖ Daxwaza destûrê nehat pejirandin", day: "Tevahiya rojê" },
  tr: { t: "🏷 İzin talebi", ok: "✅ İzin talebin onaylandı", no: "✖ İzin talebin reddedildi", day: "Tüm gün" },
  en: { t: "🏷 Leave request", ok: "✅ Your leave request was approved", no: "✖ Your leave request was rejected", day: "Whole day" }
};
exports.pushLeaveRequest = onDocumentCreated("leaveRequests/{id}", async (ev) => {
  const r = ev.data && ev.data.data(); if (!r) return;
  let docs = [];
  if ((r.toTeacherNos || []).length) docs = (await tokens("aat", "no", r.toTeacherNos)).filter(d => d.get("role") !== "student");
  else for (const a of (r.areas || [])) docs = docs.concat((await tokens("aat", "area", a)).filter(d => d.get("role") === "head"));
  if (!docs.length) return;
  await push(docs, l => ({ title: (LRTX[l] || LRTX.ku).t, body: (r.studentName || r.studentNo) + ": " + (r.scope === "lesson" ? (r.lessonNames || []).join(", ") : (LRTX[l] || LRTX.ku).day) + " — " + (r.reason || "") }), "/app/", "aat-lr-" + ev.params.id);
});
exports.pushLeaveDecision = onDocumentUpdated("leaveRequests/{id}", async (ev) => {
  const b = (ev.data && ev.data.before && ev.data.before.data()) || {}, a = (ev.data && ev.data.after && ev.data.after.data()) || {};
  const bd = b.decisions || {}, ad = a.decisions || {};
  const ch = Object.keys(ad).filter(k => ad[k] && ad[k].status && (!bd[k] || bd[k].status !== ad[k].status));
  if (!ch.length || !a.studentNo) return;
  const docs = (await tokens("aat", "no", String(a.studentNo))).filter(d => d.get("role") === "student");
  if (!docs.length) return;
  for (const k of ch) {
    const d = ad[k];
    await push(docs, l => ({ title: (LRTX[l] || LRTX.ku).t, body: (d.status === "approved" ? (LRTX[l] || LRTX.ku).ok : (LRTX[l] || LRTX.ku).no) + (d.note ? " — " + d.note : "") }), "/app/", "aat-lrd-" + ev.params.id + "-" + k);
  }
});

// Ana akademi: duyuru
exports.pushAnnouncement = onDocumentCreated("announcements/{id}", async (ev) => {
  const a = ev.data && ev.data.data(); if (!a) return;
  const t = a.targets || ["all"]; let docs = [];
  if (t.includes("all")) docs = await tokens("aat");
  else {
    if (t.includes("allStudents") || t.includes("students")) docs = docs.concat(await tokens("aat", "role", "student"));
    if (t.includes("teachers") || t.includes("allTeachers")) docs = docs.concat(await tokens("aat", "role", STAFF));
    const areas = t.filter(x => !["all", "allStudents", "students", "teachers", "allTeachers"].includes(x));
    if (areas.length) docs = docs.concat(await tokens("aat", "area", areas));
  }
  if (!docs.length) return;
  await push(docs, l => ({ title: tx(l, "ann"), body: a.title || a.body || "" }), "/app/", "aat-ann");
});

// Ana akademi: sınıfa ödev / belge / duyuru → sınıfın öğrencileri
exports.pushClassPost = onDocumentCreated("classPosts/{id}", async (ev) => {
  const p = ev.data && ev.data.data(); if (!p || !p.classId) return;
  const c = await admin.firestore().collection("classes").doc(p.classId).get();
  let nos = c.exists ? (c.get("studentNos") || []) : [];
  // Seçilen öğrencilere gönderilen ödev / belge yalnız onlara bildirilir (sınıfın geri kalanına değil)
  if (Array.isArray(p.studentNos) && p.studentNos.length) { const sel = new Set(p.studentNos.map(String)); nos = nos.filter(n => sel.has(String(n))); }
  if (!nos.length) return;
  const docs = (await tokens("aat", "no", nos)).filter(d => d.get("role") === "student");
  await push(docs, l => ({ title: tx(l, p.type === "duyuru" ? "ann" : "post") + (p.className ? " · " + p.className : ""), body: p.title || "" }), "/app/", "aat-post");
});

// Çocuk akademisi: derse giriş / teslim → velilere
exports.pushKidAttendance = onDocumentCreated("kidAttendance/{id}", async (ev) => {
  const r = ev.data && ev.data.data(); if (!r || !(r.guardianNos || []).length) return;
  const docs = await tokens("zarok", "no", r.guardianNos);
  const time = r.time ? new Date(r.time).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }) : "";
  const k = { out: "out", end: "end", absent: "absent" }[r.type] || "in";
  await push(docs, l => ({ title: tx(l, k, r.kidName || ""), body: r.lessonName ? r.lessonName + (time ? " · " + time : "") : time }), "/zarok/app/", "zarok-att-" + (r.kidId || ""));
});

// Çocuk akademisi: sınıfa ödev / belge / duyuru → sınıftaki çocukların velileri
exports.pushKidClassPost = onDocumentCreated("kidClassPosts/{id}", async (ev) => {
  const p = ev.data && ev.data.data(); if (!p || !p.classId) return;
  const db = admin.firestore(), c = await db.collection("kidClasses").doc(p.classId).get();
  let nos = c.exists ? (c.get("studentNos") || []).map(String) : [];
  // Seçilen çocuklara gönderilen ödev / belge yalnız onların velilerine bildirilir
  if (Array.isArray(p.studentNos) && p.studentNos.length) { const sel = new Set(p.studentNos.map(String)); nos = nos.filter(n => sel.has(n)); }
  let gnos = [];
  for (let i = 0; i < nos.length; i += 30) {
    const s = await db.collection("kids").where("no", "in", nos.slice(i, i + 30)).get();
    s.docs.forEach(k => gnos = gnos.concat(k.get("guardianNos") || []));
  }
  if (!gnos.length) return;
  const docs = await tokens("zarok", "no", gnos);
  await push(docs, l => ({ title: tx(l, p.type === "duyuru" ? "ann" : "post") + (p.className ? " · " + p.className : ""), body: p.title || "" }), "/zarok/app/", "zarok-post");
});

// Çocuk akademisi: mesaj (akademi → veli, veli → çocuk öğretmenleri)
exports.pushKidMessage = onDocumentCreated("kidMessages/{id}", async (ev) => {
  const m = ev.data && ev.data.data(); if (!m) return;
  if (m.from === "staff" && m.guardianNo) {
    const docs = await tokens("zarok", "no", m.guardianNo);
    await push(docs, l => ({ title: tx(l, "kidmsg"), body: (m.by ? m.by + ": " : "") + (m.text || "") }), "/zarok/app/", "zarok-msg");
  } else if (m.from === "guardian") {
    // Yalnızca çocuğun öğretmenlerine (sınıf öğretmeni + sınıfa ders veren); çocuk belli değilse tüm çocuk öğretmenleri
    let docs = [];
    if (m.toTeacherNo) docs = (await tokens("zarok", "no", m.toTeacherNo)).filter(d => d.get("role") === "kidteacher");
    else if (m.kidId) {
      const db = admin.firestore(), k = await db.collection("kids").doc(m.kidId).get();
      const kno = k.exists ? String(k.get("no") || "") : "";
      if (kno) {
        const cls = (await db.collection("kidClasses").where("studentNos", "array-contains", kno).get()).docs.filter(c => c.get("status") !== "closed");
        const tn = new Set(cls.flatMap(c => (c.get("teacherNos") || []).map(String)));
        for (const c of cls) (await db.collection("kidSchedule").where("classId", "==", c.id).get()).docs.forEach(l => { if (l.get("teacherNo")) tn.add(String(l.get("teacherNo"))); });
        if (tn.size) docs = (await tokens("zarok", "no", [...tn])).filter(d => d.get("role") === "kidteacher");
      }
    }
    if (!docs.length && !m.kidId) docs = await tokens("zarok", "role", "kidteacher");
    await push(docs, l => ({ title: tx(l, "gmsg"), body: (m.guardianName ? m.guardianName + ": " : "") + (m.text || "") }), "/zarok/app/", "zarok-gmsg");
  }
});

// Çocuk akademisi: duyuru → tüm veliler ve çocuk öğretmenleri
exports.pushKidAnnouncement = onDocumentCreated("kidAnnouncements/{id}", async (ev) => {
  const a = ev.data && ev.data.data(); if (!a) return;
  let docs;
  if (a.area) { // bölüm sorumlusunun duyurusu: yalnızca o dersteki çocukların velileri
    const ks = await admin.firestore().collection("kids").where("area", "==", a.area).get();
    const g = [...new Set(ks.docs.flatMap(d => (d.get("guardianNos") || []).map(String)))];
    docs = g.length ? await tokens("zarok", "no", g) : [];
  } else docs = await tokens("zarok");
  if (!docs.length) return;
  await push(docs, l => ({ title: tx(l, "ann"), body: a.title || "" }), "/zarok/app/", "zarok-ann");
});

// ── Haftalık değerlendirme hatırlatması (her Cuma 15:00, İstanbul) ──
//  Öğretmen: sınıflarındaki (sınıf öğretmeni ya da sınıfa ders veren) öğrencilerden bu hafta
//  değerlendirmediği varsa. Öğrenci: sınıfının öğretmenlerinden bu hafta değerlendirmediği varsa.
//  Hafta anahtarı uygulamayla aynı: haftanın Pazartesi tarihi (YYYY-AA-GG, İstanbul saati).
const { onSchedule } = require("firebase-functions/v2/scheduler");
// (Cuma değerlendirme hatırlatması kaldırıldı: form yayınlanınca bildirim gider — pushEvalForm)

// Değerlendirme formu yayınlanınca (oluşturulduğunda aktifse ya da duraklatılmışken yayına alınınca) değerlendirecek kişilere bildirim
//  t2s → bölümün öğretmenleri · s2t → bölümün öğrencileri · t2k → çocuk akademisi öğretmenleri · g2t → bölümdeki çocukların velileri
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const EFTX = { ku: "📝 Forma nirxandinê", tr: "📝 Değerlendirme formu", en: "📝 Evaluation form" };
const EFB = { ku: "{0} — ji kerema xwe dagire", tr: "{0} — lütfen doldurun", en: "{0} — please fill it in" };
// Formun alanına bağlı değerlendirenler: alanın öğrencilerine (sınıf / ders programı üzerinden) ders veren öğretmenler — kendi bölümü farklı olsa da
async function areaTeachers(area, all, kid) {
  const db = admin.firestore();
  const [cls, sch, ppl] = await Promise.all([db.collection(kid ? "kidClasses" : "classes").get(), db.collection(kid ? "kidSchedule" : "schedule").get(), db.collection(kid ? "kids" : "students").get()]);
  const inArea = new Set(ppl.docs.filter(d => all || d.get("area") === area).map(d => String(d.get("no") || "")));
  const clsHas = {}; cls.docs.forEach(d => { clsHas[d.id] = (d.get("studentNos") || []).some(n => inArea.has(String(n))); });
  const out = new Set();
  cls.docs.forEach(d => { if (clsHas[d.id] && d.get("status") !== "closed") (d.get("teacherNos") || []).forEach(t => out.add(String(t))); });
  sch.docs.forEach(d => { const t = d.get("teacherNo"); if (!t) return; const c = d.get("classId"); if ((c && clsHas[c]) || (!c && (all || d.get("area") === area))) out.add(String(t)); });
  return [...out];
}
exports.pushEvalForm = onDocumentWritten("evalForms/{id}", async (ev) => {
  const before = ev.data && ev.data.before && ev.data.before.exists ? ev.data.before.data() : null;
  const f = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  if (!f || !f.active || (before && before.active)) return;
  const area = String(f.area || ""), all = area === "genel";
  let docs = [], app = "aat", link = "/app/";
  const uniq = arr => { const m = new Map(); arr.forEach(d => m.set(d.id, d)); return [...m.values()]; };
  if (f.direction === "t2s") {
    const byArea = (all ? await tokens("aat", "role", "teacher") : await tokens("aat", "area", area)).filter(d => d.get("role") === "teacher");
    const linked = (await tokens("aat", "no", await areaTeachers(area, all, false))).filter(d => d.get("role") === "teacher");
    docs = uniq(byArea.concat(linked));
  } else if (f.direction === "s2t") {
    docs = (all ? await tokens("aat", "role", "student") : await tokens("aat", "area", area)).filter(d => d.get("role") === "student");
  } else if ((f.direction === "t2k" || f.direction === "g2t") && f.classId) {
    // Çocuk Akademisi: form SINIFA göre — t2k: sınıfın öğretmenleri · g2t: sınıftaki çocukların velileri
    app = "zarok"; link = "/zarok/app/";
    const db = admin.firestore(); const cd = await db.collection("kidClasses").doc(String(f.classId)).get();
    if (!cd.exists) return;
    if (f.direction === "t2k") {
      const sch = await db.collection("kidSchedule").where("classId", "==", String(f.classId)).get();
      const tn = new Set((cd.get("teacherNos") || []).map(String)); sch.docs.forEach(d => { if (d.get("teacherNo")) tn.add(String(d.get("teacherNo"))); });
      if (f.teacherNo) { tn.clear(); tn.add(String(f.teacherNo)); }
      docs = (await tokens("zarok", "no", [...tn])).filter(d => d.get("role") === "kidteacher");
    } else {
      const nos = new Set((cd.get("studentNos") || []).map(String)); const ks = await db.collection("kids").get();
      const g = [...new Set(ks.docs.filter(d => nos.has(String(d.get("no")))).flatMap(d => (d.get("guardianNos") || []).map(String)))];
      docs = g.length ? (await tokens("zarok", "no", g)).filter(d => d.get("role") === "guardian") : [];
    }
  } else if (f.direction === "t2k") {
    app = "zarok"; link = "/zarok/app/";
    const byArea = (await tokens("zarok", "area", area)).filter(d => d.get("role") === "kidteacher");
    const linked = (await tokens("zarok", "no", await areaTeachers(area, false, true))).filter(d => d.get("role") === "kidteacher");
    docs = uniq(byArea.concat(linked));
  } else if (f.direction === "g2t") {
    app = "zarok"; link = "/zarok/app/";
    const ks = await admin.firestore().collection("kids").where("area", "==", area).get();
    const g = [...new Set(ks.docs.flatMap(d => (d.get("guardianNos") || []).map(String)))];
    docs = (await tokens("zarok", "no", g)).filter(d => d.get("role") === "guardian");
  }
  if (!docs.length) return;
  await push(docs, l => ({ title: EFTX[l] || EFTX.ku, body: (EFB[l] || EFB.ku).replace("{0}", f.title || "") }), link, app + "-evalform");
});

// ── Aylık analiz bildirimi: her ayın 1'i 09:05 (İstanbul) — biten ayın risk özetini
//    bölüm sorumlusuna (kendi alanı; genel sorumlu: genel dersler), yöneticiye (hepsi) ve Öğrenci İşleri'ne (yalnız devam) gönderir.
//    Risk: devam < %70 (en az 2 kayıt), değerlendirme < 5/10, önceki aya göre devamda ≥ 15 puan düşüş. Ayrıntı uygulamada: Hişyarî.
const MANTX = {
  ku: { t: "📊 Analîza mehane · {0}", b: "{0} di xeterê de — li Hişyarî binêre" , st: "xwendekar", ls: "ders", tc: "mamoste" },
  tr: { t: "📊 Aylık analiz · {0}", b: "{0} risk altında — Uyarılar'a bakın", st: "öğrenci", ls: "ders", tc: "öğretmen" },
  en: { t: "📊 Monthly analysis · {0}", b: "{0} at risk — see Alerts", st: "students", ls: "lessons", tc: "teachers" }
};
const { istanbulYm, ymShift, ymEnd, monthlyRiskCounts, kidRiskCounts } = require("./risk");
exports.monthlyAnalysis = onSchedule({ schedule: "5 9 1 * *", timeZone: "Europe/Istanbul" }, async () => {
  const db = admin.firestore(); const M = ymShift(istanbulYm(), -1), from = ymShift(M, -1) + "-01", to = ymEnd(M);
  const [st, sch, tc, at, er] = await Promise.all([db.collection("students").get(), db.collection("schedule").get(), db.collection("teachers").get(),
    db.collection("attendance").where("date", ">=", from).where("date", "<=", to).get(),
    db.collection("evalResponses").where("academy", "==", "aat").get()]);
  const counts = monthlyRiskCounts({ students: st.docs.map(d => d.data()).filter(s => s.id != null), schedule: sch.docs.map(d => d.data()), teachers: tc.docs.map(d => d.data()),
    att: at.docs.map(d => d.data()), efr: er.docs.map(d => d.data()).filter(r => !r.skipped), M });
  // Çocuk Akademisi (alan adları ana akademiden farklı: solfej, drama, …)
  const withId = q => q.docs.map(d => ({ ...d.data(), _id: d.id }));
  const [kd, kc, ks, ka, lv, ker] = await Promise.all([db.collection("kids").get(), db.collection("kidClasses").get(), db.collection("kidSchedule").get(),
    db.collection("kidAttendance").where("date", ">=", from).where("date", "<=", to).get(), db.collection("studentLeaves").where("kid", "==", true).get(),
    db.collection("evalResponses").where("academy", "==", "kid").get()]);
  const todayIst = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  const kc2 = kidRiskCounts({ kids: withId(kd), cls: withId(kc), sched: withId(ks), att: ka.docs.map(d => d.data()), leaves: lv.docs.map(d => d.data()),
    efr: ker.docs.map(d => d.data()).filter(r => !r.skipped), M, today: todayIst });
  Object.entries(kc2).forEach(([a, c]) => { counts[a] = c; });
  const [y, m] = M.split("-").map(Number);
  const mName = l => new Intl.DateTimeFormat(l === "en" ? "en-GB" : "tr-TR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
  const txt = (l, c, attOnly) => { const d = MANTX[l] || MANTX.ku; const p = attOnly ? "a" : ""; const parts = [["st", c[p + "st"]], ["ls", c[p + "ls"]], ["tc", c[p + "tc"]]].filter(x => x[1]).map(x => x[1] + " " + d[x[0]]);
    return parts.length ? { title: d.t.replace("{0}", mName(l)), body: d.b.replace("{0}", parts.join(", ")) } : null; };
  const sum = attOnly => Object.values(counts).reduce((a, c) => ({ st: a.st + c.st, ls: a.ls + c.ls, tc: a.tc + c.tc, ast: a.ast + c.ast, als: a.als + c.als, atc: a.atc + c.atc }), { st: 0, ls: 0, tc: 0, ast: 0, als: 0, atc: 0 });
  const tot = sum();
  const heads = await tokens("aat", "role", "head");
  for (const d of heads) { const c = counts[String(d.get("area") || "")]; if (!c) continue; if (!txt("ku", c, false)) continue; await push([d], l => txt(l, c, false), "/app/", "aat-monthly"); }
  const admins = await tokens("aat", "role", "admin"); if (admins.length && txt("ku", tot, false)) await push(admins, l => txt(l, tot, false), "/app/", "aat-monthly");
  // Öğrenci İşleri artık rapor / uyarı görmez (yalnız kayıt + başvuru + sınıf/atölye + kart): aylık analiz bildirimi yönetici + bölüm sorumlularına
  return { M, counts };
});


// ── Öğrenci devam kaydı: ders yoklaması kaydedilince her öğrenciye KENDİNE ait kayıt (studentAtt) + "geç/yok" bildirimi ──
const DV = require("./devam");
const { FieldValue, FieldPath } = require("firebase-admin/firestore");
let _stuIdx = { at: 0, map: new Map() };
async function stuIndex(needKeys) {
  const fresh = Date.now() - _stuIdx.at < 300000;
  if (fresh && needKeys.every(k => _stuIdx.map.has(String(k)))) return _stuIdx.map;
  const sn = await admin.firestore().collection("students").get();
  _stuIdx = { at: Date.now(), map: DV.studentIndex(sn.docs) };
  return _stuIdx.map;
}
// Öğrenci izinleri (çocuk olmayan): verilen numaralar için
async function leavesFor(nos) {
  const u = [...new Set((nos || []).map(String))], out = [];
  for (let i = 0; i < u.length; i += 30) {
    const sn = await admin.firestore().collection("studentLeaves").where("studentNo", "in", u.slice(i, i + 30)).get();
    sn.docs.forEach(d => { const v = d.data(); if (!v.kid) out.push(v); });
  }
  return out;
}
// ── "Lütfen dersinizi bitirin": yoklama alınmış ama "Dersi bitir" denmemiş dersler için öğretmene anlık bildirim (her oturum için bir kez) ──
const NAGTX = { ku: { t: "⏹ Dersê biqedîne", b: "{0} ({1}) — amadebûn hatiye girtin lê ders nehatiye girtin; heta biqedînî nayê hesibandin." },
  tr: { t: "⏹ Dersinizi bitirin", b: "{0} ({1}) — yoklama alındı ama ders kapatılmadı; bitirene kadar raporlara sayılmaz." },
  en: { t: "⏹ Please end your lesson", b: "{0} ({1}) — attendance was taken but the lesson is still open; it is not counted until you end it." } };
exports.unclosedNag = onSchedule({ schedule: "every 30 minutes", timeZone: "Europe/Istanbul" }, async () => {
  const db = admin.firestore(), today = DV.istToday();
  const yest = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const hm = new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
  if (hm < "07:00" || hm > "22:30") return;
  for (const day of [yest, today]) {
    const sn = await db.collection("attendance").where("date", "==", day).get();
    for (const d of sn.docs) {
      const a = d.data(); const k = DV.lessonKey(d.id, a); if (!k) continue;
      const nag = await db.doc("nags/" + d.id).get(); if (nag.exists) continue;
      const lsd = await db.doc("schedule/" + String(a.lessonFire || k.lessonId)).get(); if (!lsd.exists) continue;
      const ls = lsd.data(); if (!ls.teacherNo || !DV.nagDue(a, ls, today, hm)) continue;
      const docs = (await tokens("aat", "no", String(ls.teacherNo))).filter(x => x.get("role") === "teacher");
      await db.doc("nags/" + d.id).set({ at: FieldValue.serverTimestamp(), teacherNo: String(ls.teacherNo) });
      if (!docs.length) continue;
      await push(docs, l => ({ title: (NAGTX[l] || NAGTX.ku).t, body: (NAGTX[l] || NAGTX.ku).b.replace("{0}", ls.name || a.lessonName || "").replace("{1}", k.date) }), "/app/", "aat-nag-" + d.id);
    }
  }
});
// İzin eklenince / düzenlenince / silinince: o öğrencinin tarih aralığındaki yoklama satırları yeniden hesaplanır (yok ↔ izinli).
exports.studentLeaveSync = onDocumentWritten("studentLeaves/{id}", async (ev) => {
  const after = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  const before = ev.data && ev.data.before && ev.data.before.exists ? ev.data.before.data() : null;
  const db = admin.firestore();
  const nos = new Set(); const ranges = [];
  [before, after].forEach(l => { if (l && !l.kid && l.studentNo && l.from && l.to) { nos.add(String(l.studentNo)); ranges.push([l.from, l.to]); } });
  if (!nos.size) return;
  const from = ranges.map(r => r[0]).sort()[0], to = ranges.map(r => r[1]).sort().slice(-1)[0];
  const atts = await db.collection("attendance").where("date", ">=", from).where("date", "<=", to).get();
  const leaves = await leavesFor([...nos]); const today = DV.istToday();
  for (const d of atts.docs) {
    const a = d.data(); if (!DV.lessonKey(d.id, a) || a.teacherAbsent) continue;
    const idx = await stuIndex(Object.keys(a.records));
    const rows = DV.buildRows(d.id, a, idx, today, leaves).filter(r => nos.has(String(r.data.studentNo)));
    if (!rows.length) continue;
    const b = db.batch(); rows.forEach(r => b.set(db.collection("studentAtt").doc(r.id), { ...r.data, updatedAt: FieldValue.serverTimestamp() })); await b.commit();
  }
});
exports.studentAttSync = onDocumentWritten("attendance/{id}", async (ev) => {
  const after = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  const before = ev.data && ev.data.before && ev.data.before.exists ? ev.data.before.data() : null;
  const id = ev.params.id, db = admin.firestore();
  let k = DV.lessonKey(id, after);
  // "Ders yapılmadı" işareti records alanı olmadan da yazılabilir (sorumlu bölümün programından işaretlerse): kimlik yine {dersId}-{tarih}'ten çıkarılır
  if (!k && after.teacherAbsent) { const mm = /^(.+)-(\d{4}-\d{2}-\d{2})$/.exec(String(id)); if (mm) k = { lessonId: String(after.lessonId != null ? after.lessonId : mm[1]), date: String(after.date || mm[2]) }; }
  if (!k) return;
  // "Ders yapılmadı": bu derse ait öğrenci kayıtları kaldırılır
  if (after.teacherAbsent) {
    const sn = await db.collection("studentAtt").where("lessonId", "==", k.lessonId).where("date", "==", k.date).get();
    const b = db.batch(); sn.docs.forEach(d => b.delete(d.ref)); if (!sn.empty) await b.commit();
    // Bölüm / genel sorumlu (ya da yönetici) dersi AYNI GÜN "yapılmadı" diye kaydederse sınıfın öğrencilerine "ders iptal" bildirimi;
    // sonradan (başka gün) yapılan düzeltmede bildirim gitmez. Yalnız işaretin ilk konduğu yazımda (before'da yoktu) gönderilir.
    try {
      if (!(before && before.teacherAbsent) && after.absenceByRole === "head" && k.date === DV.istToday() && after.classId) {
        const c = await db.collection("classes").doc(String(after.classId)).get();
        const nos = c.exists ? (c.get("studentNos") || []) : [];
        if (nos.length) {
          const docs = (await tokens("aat", "no", nos)).filter(d => d.get("role") === "student");
          if (docs.length) await push(docs, l => ({ title: tx(l, "cancel", after.lessonName || ""), body: cut(after.absenceNote || "", 120) }), "/app/", "aat-cancel-" + id);
        }
      }
    } catch (e) { console.warn("cancel notify", e && e.message); }
    return;
  }
  const idx = await stuIndex(Object.keys(after.records));
  const today = DV.istToday();
  const leaves = await leavesFor(Object.keys(after.records).map(r => (idx.get(String(r)) || {}).no).filter(Boolean));
  const rows = DV.buildRows(id, after, idx, today, leaves);
  for (let i = 0; i < rows.length; i += 400) {
    const b = db.batch();
    rows.slice(i, i + 400).forEach(r => b.set(db.collection("studentAtt").doc(r.id), { ...r.data, updatedAt: FieldValue.serverTimestamp() }));
    await b.commit();
  }
  // Bildirim: "geç / yok" yazılan öğrencilere — ders bitince (ders sürerken değil)
  await notifyAttDoc(db, id);
});
const istHm = () => new Date().toLocaleTimeString("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
// Bir yoklama belgesi için bekleyen "geç / yok" bildirimlerini gönderir. Bildirilenler belgede `notified` altında tutulur (çift bildirim yok);
// ders bitmemişse bir şey yapmaz — ders bitince attNotifySweep ya da düzeltme yazısı tetikler.
async function notifyAttDoc(db, id) {
  const ref = db.doc("attendance/" + id), today = DV.istToday(), hm = istHm();
  const pre = await ref.get(); if (!pre.exists) return;
  const a0 = pre.data(); const k = DV.lessonKey(id, a0); if (!k || a0.teacherAbsent) return;
  const lsd = await db.doc("schedule/" + String(a0.lessonFire || k.lessonId)).get();
  const ended = DV.lessonEnded(lsd.exists ? lsd.data() : null, k.date, today, hm);
  if (!DV.notifyDue(a0, a0.notified, ended).length) return;
  // Bildirimi bu çalıştırma sahiplenir (yarış durumunda çift gönderim olmasın)
  const ch = await db.runTransaction(async (tx) => {
    const sn = await tx.get(ref); if (!sn.exists) return [];
    const d = sn.data(); const due = DV.notifyDue(d, d.notified, ended); if (!due.length) return [];
    const args = []; due.forEach(c => { args.push(new FieldPath("notified", String(c.sid)), c.status); });
    tx.update(ref, ...args);
    return due;
  });
  if (!ch.length) return;
  const idx = await stuIndex(Object.keys(a0.records || {}));
  for (const c of ch) {
    const st = idx.get(String(c.sid)); if (!st) continue;
    const docs = (await tokens("aat", "no", st.no)).filter(d => d.get("role") === "student");
    if (!docs.length) continue;
    await push(docs, l => ({ title: DV.txd(l, "t"), body: DV.txd(l, c.status, a0.lessonName || "") }), "/app/", "aat-att-" + id);
  }
}
// Ders bitince bekleyen "geç / yok" bildirimleri (yoklama dersin ortasında kaydedildiyse): her 10 dakikada bugünün / dünün yoklamaları taranır.
exports.attNotifySweep = onSchedule({ schedule: "every 10 minutes", timeZone: "Europe/Istanbul" }, async () => {
  const db = admin.firestore(), today = DV.istToday();
  const yest = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  for (const day of [yest, today]) {
    const sn = await db.collection("attendance").where("date", "==", day).get();
    for (const d of sn.docs) { try { await notifyAttDoc(db, d.id); } catch (e) { console.error("attNotifySweep", d.id, e.message); } }
  }
});


// ── QR okutması ders yoklamasına kendiliğinden işlenir: öğretmen ders sürerken "Kaydet"e basıp okutmayanları geçici "yok" yazdıysa,
//    sonradan (geç de olsa) okutan öğrencinin kaydı "geldi / geç" olur — öğretmenin ekranı ve öğrencinin kaydı aynı kalır ──
exports.qrCheckinMerge = onDocumentWritten("attendance/{id}", async (ev) => {
  const a = ev.data && ev.data.after && ev.data.after.exists ? ev.data.after.data() : null;
  if (!a || a.deviceClaim || a.qrLessonId == null || !a.qrDate || a.studentId == null) return;
  const db = admin.firestore(), ref = db.doc("attendance/" + a.qrLessonId + "-" + a.qrDate), sid = String(a.studentId);
  await db.runTransaction(async (tx) => {
    const sn = await tx.get(ref); if (!sn.exists) return;
    const d = sn.data(); if (d.teacherAbsent) return;
    const cur = (d.records || {})[sid];
    if (cur === "on" || cur === "late" || cur === "leave") return;
    tx.update(ref, new FieldPath("records", sid), a.late ? "late" : "on", "updatedAt", FieldValue.serverTimestamp());
  });
});

// ── Yoklama itirazı: öğrenci itiraz edince dersin öğretmenine, bölüm sorumlusuna ve yönetime MESAJ düşer (bildirimiyle) ──
exports.attObjectionToMessages = onDocumentCreated("attObjections/{id}", async (ev) => {
  const o = ev.data && ev.data.data(); if (!o) return;
  const db = admin.firestore();
  let teacherNo = "";
  try { const l = await db.collection("schedule").doc(String(o.lessonFire || o.lessonId)).get(); if (l.exists) teacherNo = String(l.get("teacherNo") || ""); } catch (_) {}
  const stName = String(o.studentName || o.studentNo);
  const stLabel = { on: "Katıldı", late: "Geç", off: "Gelmedi", leave: "İzinli" }[o.status] || o.status;
  const base = {
    from: stName, fromType: "student", fromNo: String(o.studentNo), fromId: String(o.studentId || ""), fromArea: String(o.area || ""),
    subject: ("Yoklama itirazı · " + (o.lessonName || "") + " · " + o.date).slice(0, 300),
    body: (stName + " (" + o.studentNo + ") — " + (o.lessonName || "") + " · " + o.date + " yoklaması \"" + stLabel + "\" görünüyor, itiraz ediyor.\nNot: " + String(o.note || "")).slice(0, 2000),
    time: new Date().toISOString().slice(0, 16).replace("T", " "), read: false, objection: true, createdAt: FieldValue.serverTimestamp()
  };
  const msgs = [];
  if (teacherNo) msgs.push({ ...base, toRole: "teacher", toTeacherNo: teacherNo, type: "private", isStudentFeedback: false });
  if (o.area) msgs.push({ ...base, toRole: "head", toArea: String(o.area), direction: "inbox_head", isStudentFeedback: true, type: "question" });
  msgs.push({ ...base, toRole: "admin", direction: "inbox_admin", isStudentFeedback: true, type: "question" });
  await Promise.all(msgs.map(m => db.collection("messages").add(m)));
});

// ── Haftalık temizlik: Pazar 03:17 (İstanbul) — eski QR oturumları/kodları/okutmaları, eski ders ve kapı kayıtları ──
// Ödev süresi bitince ödevi veren öğretmene TOPLU özet bildirimi: "X teslim, Y teslim etmedi". Her ödev için bir kez (summarySent);
// son 7 günün süresi dolmuş ödevleri taranır (sunucu kapalı kalsa da kaçmaz). Sonradan gelen geç teslimler için ikinci bildirim gitmez.
const HW_TX = {
  ku: (t, a, b) => ({ title: "📝 Dema erkê qediya", body: cut(t, 60) + " — " + a + " teslîm kirin, " + b + " teslîm nekirin" }),
  tr: (t, a, b) => ({ title: "📝 Ödev süresi doldu", body: cut(t, 60) + " — " + a + " kişi teslim etti, " + b + " kişi etmedi" }),
  en: (t, a, b) => ({ title: "📝 Homework due date passed", body: cut(t, 60) + " — " + a + " submitted, " + b + " did not" }),
};
async function hwSummarySweep(db, nowMs) {
  const from = new Date(nowMs - 7 * 86400000), to = new Date(nowMs);
  const sn = await db.collection("classPosts").where("dueAt", ">=", from).where("dueAt", "<=", to).get();
  let n = 0;
  for (const d of sn.docs) {
    const p = d.data(); if (p.type !== "odev" || p.summarySent === true || !p.teacherNo) continue;
    // Bir kez sahiplen (iki tarama aynı anda çalışırsa çift bildirim olmasın)
    const own = await db.runTransaction(async (tx) => { const x = await tx.get(d.ref); if (!x.exists || x.get("summarySent") === true) return false; tx.update(d.ref, { summarySent: true }); return true; });
    if (!own) continue;
    let nos = Array.isArray(p.studentNos) && p.studentNos.length ? p.studentNos.map(String) : null;
    if (!nos) { const c = await db.collection("classes").doc(String(p.classId || "_")).get(); nos = c.exists ? (c.get("studentNos") || []).map(String) : []; }
    const subs = await db.collection("classPostSubs").where("postId", "==", d.id).get();
    const done = new Set(subs.docs.map(x => String(x.get("studentNo"))));
    const total = nos.length, submitted = nos.filter(x => done.has(x)).length, missing = total - submitted;
    await d.ref.update({ summary: { submitted, missing, total, at: FieldValue.serverTimestamp() } }).catch(() => {});
    const docs = (await tokens("aat", "no", p.teacherNo)).filter(t => ["teacher", "head", "registrar", "admin"].includes(t.get("role")));
    if (docs.length) await push(docs, l => (HW_TX[l] || HW_TX.ku)(p.title || "", submitted, missing), "/app/", "aat-hw-" + d.id);
    n++;
  }
  return n;
}
exports.hwSummarySweep = onSchedule({ schedule: "every 15 minutes", timeZone: "Europe/Istanbul" }, async () => { await hwSummarySweep(admin.firestore(), Date.now()); });

const { weeklyCleanupRun } = require("./temizlik");
exports.weeklyCleanup = onSchedule({ schedule: "17 3 * * 0", timeZone: "Europe/Istanbul" }, async () => {
  const r = await weeklyCleanupRun(admin.firestore(), Date.now());
  console.log("[weeklyCleanup]", JSON.stringify(r));
});
