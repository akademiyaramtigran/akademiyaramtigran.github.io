// Ders iptal bildirimi testi (firebase-admin taklit edilir): sorumlu dersi AYNI GÜN "yapılmadı" kaydeder → sınıfın öğrencilerine iptal bildirimi;
// tekrar yazım / öğretmen işareti / geçmiş gün → bildirim yok. Çalıştırma: node tools/ders-iptal-bildirim-testi.js (functions/node_modules gerekir)
const Module=require('module'); const sent=[]; const path=require('path');
const FN=path.join(__dirname,'..','functions')+'/';
const docs={ 'classes/C1':{studentNos:['20202601','20202602']} };
const tokensCol=[{id:'tokA',d:{app:'aat',no:'20202601',role:'student',lang:'tr'}},{id:'tokB',d:{app:'aat',no:'20202602',role:'student',lang:'ku'}},{id:'tokC',d:{app:'aat',no:'99999999',role:'student',lang:'tr'}}];
const mkSnap=(arr)=>({docs:arr.map(x=>({id:x.id,get:k=>x.d[k],ref:{}})),empty:!arr.length});
const fakeDb={ collection:(c)=>({ doc:(id)=>({get:async()=>({exists:!!docs[c+'/'+id],get:k=>(docs[c+'/'+id]||{})[k]})}), where:function(f,o,v){ this.f=this.f||[]; this.f.push([f,o,v]); return this; }, get:async function(){ if(c==='pushTokens'){ const fl=this.f||[]; return mkSnap(tokensCol.filter(t=>fl.every(([f,o,v])=>o==='=='?t.d[f]===v:v.includes(t.d[f])))); } return mkSnap([]); } }), batch:()=>({delete(){},commit:async()=>{}}), doc:()=>({get:async()=>({exists:false})}) };
const fakeAdmin={ apps:[1], initializeApp(){}, firestore:Object.assign(()=>fakeDb,{FieldValue:{serverTimestamp:()=>1,delete:()=>1},FieldPath:class{}}), messaging:()=>({sendEachForMulticast:async(m)=>{sent.push(m); return {responses:m.tokens.map(()=>({}))};}}) , auth:()=>({}) };
const orig=Module._load; Module._load=function(req,parent,isMain){ if(req==='firebase-admin') return fakeAdmin; if(req==='firebase-admin/firestore') return {FieldValue:fakeAdmin.firestore.FieldValue,FieldPath:fakeAdmin.firestore.FieldPath,getFirestore:()=>fakeDb}; return orig.apply(this,arguments); };
const m=require(FN+'index.js'); const DV=require(FN+'devam');
const today=DV.istToday();
const run=async(before,after)=>{ sent.length=0; const ev={params:{id:'11-'+today},data:{before:{exists:!!before,data:()=>before},after:{exists:true,data:()=>after}}}; try{ await (m.studentAttSync.run?m.studentAttSync.run(ev):m.studentAttSync(ev)); }catch(e){ console.log('ERR',e.message); } return sent.map(x=>x.tokens.join('+')+' '+x.data.title+' | '+x.data.body); };
(async()=>{
 const base={lessonId:11,lessonName:'Deng û Laş',classId:'C1',date:today,teacherAbsent:true,absenceNote:'Hoca hasta',absenceByRole:'head'};
 const r1=await run(null,base), r2=await run({...base},{...base,absenceNote:'x'}), r3=await run(null,{...base,absenceByRole:'teacher'}), r4=await run(null,{...base,date:'2020-01-01'});
 const ok=r1.length===2&&r1[0].startsWith('tokA')&&r1[1].startsWith('tokB')&&!r1.join().includes('tokC')&&!r2.length&&!r3.length&&!r4.length;
 console.log((ok?'✅':'❌')+' Ders iptal bildirimi: sorumlu+aynı gün → yalnız sınıf öğrencileri (TR/KU dilinde); tekrar yazım, öğretmen işareti, geçmiş gün → yok',JSON.stringify([r1,r2,r3,r4])); process.exit(ok?0:1);
})();
