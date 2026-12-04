// Bir öğretmenin, belirli bir dersin değerlendirme formlarına yanlışlıkla verdiği yanıtları (evalResponses) listeler / siler.
//   node tools/yanit-sil.js --hoca "Jiyanda" --ders "Deng û Laş"            → yalnız listeler (hiçbir şey silmez)
//   node tools/yanit-sil.js --hoca "Jiyanda" --ders "Deng û Laş" --sil      → listelenenleri siler
// Güvence: öğretmen tek bir kişiye, ders en az bir forma eşleşmezse durur; yalnız "o öğretmenin kendi verdiği" yanıtlar silinir.
// Çalıştırma: GitHub → Actions → "Değerlendirme yanıtlarını temizle" (hizmet hesabı sırrıyla). Formlar ve başkalarının yanıtları DOKUNULMAZ.
const admin = require("firebase-admin");
const args = process.argv.slice(2); const arg = k => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : ""; };
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
(async () => {
  const hoca = norm(arg("hoca")), ders = norm(arg("ders")), sil = args.includes("--sil");
  if (!hoca || !ders) { console.error("--hoca ve --ders gerekli"); process.exit(2); }
  admin.initializeApp({ projectId: "aram2026-a9fd7" }); const db = admin.firestore();
  const th = (await db.collection("teachers").get()).docs.filter(d => norm(d.get("name")).includes(hoca));
  console.log("Öğretmen eşleşmeleri:", th.map(d => d.get("name") + " (" + d.get("no") + ")").join(" | ") || "—");
  if (th.length !== 1) { console.error("Tam olarak bir öğretmen eşleşmeli — durdu."); process.exit(3); }
  const no = String(th[0].get("no"));
  const lessons = (await db.collection("schedule").get()).docs.filter(d => norm(d.get("name")).includes(ders));
  const lids = new Set(); lessons.forEach(d => { lids.add(String(d.id)); if (d.get("id") != null) lids.add(String(d.get("id"))); });
  console.log("Ders kayıtları:", lessons.map(d => d.get("name") + " [" + d.id + "]").join(" | ") || "—");
  const forms = (await db.collection("evalForms").get()).docs.filter(d => (d.get("lessonId") != null && lids.has(String(d.get("lessonId")))) || norm(d.get("title") || d.get("name") || "").includes(ders));
  console.log("Eşleşen formlar:", forms.map(d => d.id + " «" + (d.get("title") || d.get("name") || "") + "» yön=" + d.get("direction") + " ders=" + d.get("lessonId") + " öğretmen=" + d.get("teacherNo")).join(" | ") || "—");
  if (!forms.length) { console.error("Derse ait form bulunamadı — durdu."); process.exit(4); }
  const fids = new Set(forms.map(d => d.id));
  const rs = (await db.collection("evalResponses").where("raterNo", "==", no).get()).docs.filter(d => fids.has(String(d.get("formId"))));
  console.log("Silinecek yanıt sayısı:", rs.length);
  rs.forEach(d => console.log(" -", d.id, "| hedef:", d.get("targetName") || d.get("targetNo"), "| puan:", d.get("score10"), "| dönem:", d.get("period"), d.get("skipped") ? "| boş bırakıldı" : ""));
  if (!sil) { console.log("(Yalnız liste — hiçbir şey silinmedi. Silmek için --sil)"); return; }
  for (let i = 0; i < rs.length; i += 400) { const b = db.batch(); rs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
  console.log("✅ Silindi:", rs.length);
})().catch(e => { console.error(e); process.exit(1); });
