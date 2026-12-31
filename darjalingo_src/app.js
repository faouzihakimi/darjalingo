window.startDarija=function(data){
const{VOCAB,SENTENCES,AUDIO,ALPHABET_AUDIO,UNIT_ORDER,ALPHABET,GRAMMAR_AUDIO={},CONJ_AUDIO={},GRAMMAR_OMNIVOICE_AUDIO={},CONJUGATION_OMNIVOICE_AUDIO={}}=data;
function createElement(type,props,...children){
if(props&&typeof type==="string"){
props=Object.assign({},props);
if(props.className!==undefined){props.class=props.className;delete props.className;}
if(props.onChange!==undefined){props.onInput=props.onChange;delete props.onChange;}
}
return preact.createElement(type,props,...children);
}
const React={createElement,Fragment:preact.Fragment};
const{useMemo,useState,useEffect}=preactHooks;

const CHUNK=6;
const CONTENT_VERSION=2;
const DAILY_NOTIFICATION_DAY_KEY="darija-daily-notification-day";
const DAILY_NOTIFICATION_HOUR=8;
const ICONS=["👋","💬","🏃","🔢","☕","👨‍👩‍👧‍👦","❓","🏠","🩺","🧭","🎨","B1"];
const IV=[0,1,2,4,7,15,30,60];
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;};
const totalLessons=Math.max(...VOCAB.map(v=>Math.floor(v.ls/CHUNK)))+1;
function lessonsForUnit(unit){
return [...new Set(VOCAB.filter(v=>v.th===unit).map(v=>Math.floor(v.ls/CHUNK)))].sort((a,b)=>a-b);
}
let memoryS=null;
let storageFailed=false;
let lastNotificationDay=null;
function migrateProgress(raw){
const source=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};
if(source.contentV===CONTENT_VERSION)return source;
return{
...source,
contentV:CONTENT_VERSION,
done:{},
skipped:{},
unlocked:0,
legacyProgress:source.legacyProgress||{done:source.done||{},skipped:source.skipped||{},unlocked:source.unlocked||0},
};
}
function loadS(){
if(!storageFailed){
try{
const raw=localStorage.getItem("darija-v3");
if(raw){
const parsed=JSON.parse(raw);
if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))return migrateProgress(parsed);
}
}catch(e){storageFailed=true;}
}
return migrateProgress(memoryS?JSON.parse(JSON.stringify(memoryS)):{});
}
function saveS(s){
s.contentV=CONTENT_VERSION;
memoryS=JSON.parse(JSON.stringify(s));
try{localStorage.setItem("darija-v3",JSON.stringify(s));}catch(e){storageFailed=true;}
}
function cardState(s,id){
if(!s.cards)s.cards={};
if(!s.cards[id])s.cards[id]={box:0,due:today(),n:0,ok:0};
return s.cards[id];
}
function grade(s,id,good){
if(!s.cards)s.cards={};
const c=s.cards[id]={...(s.cards[id]||{box:0,due:today(),n:0,ok:0})};
c.n+=1;
c.p=Math.max(0,(c.p||0)+(good?-1:2));
c.box=good?Math.min(c.box+1,IV.length-1):0;
c.due=today()+IV[c.box];
if(good)c.ok+=1;
}
function gradeFlash(s,id,rating){
if(!s.cards)s.cards={};
const c=s.cards[id]={...(s.cards[id]||{box:0,due:today(),n:0,ok:0})};
c.n+=1;
c.p=rating===3?0:Math.max(0,(c.p||0)+(rating===0?2:rating===1?1:-1));
if(rating===0)c.box=0;
else if(rating===1)c.box=Math.max(0,c.box-1);
else c.box=Math.min(c.box+(rating===3?2:1),IV.length-1);
c.due=today()+IV[c.box];
if(rating>0)c.ok+=1;
}
const dueCards=(s)=>{
const day=today();
return VOCAB.filter(v=>s.cards&&s.cards[v.i]&&s.cards[v.i].due<=day&&s.cards[v.i].n>0).sort((a,b)=>{
const x=s.cards[a.i],y=s.cards[b.i];
return(y.p||0)-(x.p||0)||x.due-y.due||x.box-y.box;
});
};
const label=(v)=>v.fr||"";
const practiceDayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function shiftPracticeDay(key,delta){
const [y,m,d]=key.split("-").map(Number);
const date=new Date(y,m-1,d,12);
date.setDate(date.getDate()+delta);
return practiceDayKey(date);
}
function recordPractice(s,mode,lessonPassed){
if(mode!=="lesson"&&mode!=="review")return;
const key=practiceDayKey();
const count=(s.practice&&s.practice[key])||0;
const lessonCount=(s.lessonPractice&&s.lessonPractice[key])||0;
s.practice={...(s.practice||{}),[key]:count+1};
s.lessonPractice={...(s.lessonPractice||{}),[key]:lessonCount+(mode==="lesson"&&lessonPassed?1:0)};
}
function practiceStats(p){
p=p||{};
const total=Object.keys(p).filter(k=>p[k]>0).length;
let cursor=practiceDayKey();
if(!p[cursor]){
cursor=shiftPracticeDay(cursor,-1);
if(!p[cursor])return{total,streak:0};
}
let streak=0;
while(p[cursor]){streak+=1;cursor=shiftPracticeDay(cursor,-1);}
return{total,streak};
}
function dailyLessonDone(s){
const key=practiceDayKey();
if(s.lessonPractice&&Object.prototype.hasOwnProperty.call(s.lessonPractice,key))return s.lessonPractice[key]>0;
return!!(s.practice&&s.practice[key]>0);
}
function streakAttentionNeeded(s){
return practiceStats(s.practice).streak>0&&!dailyLessonDone(s);
}
function dailyNotificationSent(key){
if(lastNotificationDay===key)return true;
try{return localStorage.getItem(DAILY_NOTIFICATION_DAY_KEY)===key;}catch(e){return false;}
}
function markDailyNotificationSent(key){
lastNotificationDay=key;
try{localStorage.setItem(DAILY_NOTIFICATION_DAY_KEY,key);}catch(e){}
}
function pathInfo(s){
const done=s.done||{};
const skipped=s.skipped||{};
const completed=new Set(Object.keys(done).map(Number));
UNIT_ORDER.forEach(unit=>{
if(!skipped[unit])return;
lessonsForUnit(unit).forEach(k=>completed.add(k));
});
const maxCompleted=completed.size?Math.max(...completed):-1;
const unlockedThrough=Math.max(0,maxCompleted+1,s.unlocked||0);
const nextLesson=Math.min(maxCompleted+1,unlockedThrough,totalLessons-1);
return{completed,unlockedThrough,nextLesson,lessonsDone:completed.size};
}
function lessonTestPassed(mode,questionCount,goodCount){
if(mode==="review")return true;
const errors=questionCount-goodCount;
return mode==="chapter"?questionCount===10&&errors<=2:mode==="lesson"&&errors<=2;
}
function chapterTestPassed(mode,questionCount,goodCount){
return lessonTestPassed("chapter",questionCount,goodCount);
}
function shuffle(a){
const r=[...a];
for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}
return r;
}
const B91="!#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~";
const B91_MAP=Object.fromEntries([...B91].map((c,i)=>[c,i]));
function decodeBase91(text){
let v=-1,b=0,n=0,out="";
for(let i=0;i<text.length;i+=1){
const c=B91_MAP[text[i]];
if(v<0)v=c;
else{
v+=c*91;b|=v<<n;n+=(v&8191)>88?13:14;
while(n>7){out+=String.fromCharCode(b&255);b>>>=8;n-=8;}
v=-1;
}
}
if(v>=0)out+=String.fromCharCode((b|v<<n)&255);
return out;
}
function audioUrl(src){
const marker=";base91,";
const at=src.indexOf(marker);
if(at<0)return src;
const binary=decodeBase91(src.slice(at+marker.length));
return src.slice(0,at)+";base64,"+btoa(binary);
}
const audioCache={};
function playAlphabet(i,onError){
const letter=ALPHABET[i];
if(!letter)return false;
const fallback=()=>{
const ok=speak(letter.say);
if(!ok&&onError)onError();
return ok;
};
const src=ALPHABET_AUDIO[i];
if(!src)return fallback();
try{
const key="alphabet"+i;
const el=audioCache[key]||(audioCache[key]=new Audio(audioUrl(src)));
el.currentTime=0;
const playback=el.play();
if(playback&&playback.catch)playback.catch(fallback);
return true;
}catch(e){return fallback();}
}
function playCard(v,onError){
const src=v&&AUDIO&&AUDIO[v.i];
const fallbackText=v&&(v.ar||v.la);
if(src){
try{
const el=audioCache[v.i]||(audioCache[v.i]=new Audio(audioUrl(src)));
el.currentTime=0;
const playback=el.play();
if(playback&&playback.catch)playback.catch(()=>{
if(!speak(fallbackText)&&onError)onError();
});
return true;
}catch(e){}
}
const ok=speak(fallbackText);
if(!ok&&onError)onError();
return ok;
}
function playClip(key,src,fallbackText){
if(!src)return speak(fallbackText);
try{
const el=audioCache[key]||(audioCache[key]=new Audio(audioUrl(src)));
el.currentTime=0;
const playback=el.play();
if(playback&&playback.catch)playback.catch(()=>{speak(fallbackText);});
return true;
}catch(e){return speak(fallbackText);}
}
function playGrammar(text,onError){
const sample=GRAMMAR_OMNIVOICE_AUDIO[text];
if(!sample||!sample.validated||!sample.src)return false;
const key="grammar:"+text;
try{
const el=audioCache[key]||(audioCache[key]=new Audio(audioUrl(sample.src)));
el.currentTime=0;
const playback=el.play();
if(playback&&playback.catch)playback.catch(()=>{
if(!speak(sample.tts)&&onError)onError();
});
return true;
}catch(e){}
const ok=speak(sample.tts);
if(!ok&&onError)onError();
return ok;
}
function playConjugation(text,onError){
const sample=CONJUGATION_OMNIVOICE_AUDIO[text];
if(!sample||!sample.src)return false;
const key="conjugation:"+text;
try{
const el=audioCache[key]||(audioCache[key]=new Audio(audioUrl(sample.src)));
el.currentTime=0;
const playback=el.play();
if(playback&&playback.catch)playback.catch(()=>{
if(!speak(sample.tts)&&onError)onError();
});
return true;
}catch(e){}
const ok=speak(sample.tts);
if(!ok&&onError)onError();
return ok;
}
function audioButton(id,src,fallbackText){
return React.createElement("button",{type:"button","data-audio-id":id,onClick:(()=>playClip(id,src,fallbackText)),title:"Écouter","aria-label":"Écouter",className:"shrink-0 rounded-full bg-[#84d813] text-white grid place-items-center w-8 h-8 text-sm shadow-[0_4px_0_#58a700] active:translate-y-0.5 active:shadow-none"},"🔊");
}
function speak(text){
try{
if(!text||!window.speechSynthesis)return false;
window.speechSynthesis.cancel();
const u=new SpeechSynthesisUtterance(text);
const voices=window.speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith("ar"));
const voice=voices.find(v=>v.lang.toLowerCase().replace("_","-")==="ar-dz")||voices[0];
u.lang=voice?voice.lang:"ar-DZ";
u.rate=0.85;
if(voice)u.voice=voice;
window.speechSynthesis.speak(u);
return true;
}catch(e){return false;}
}
const cleanTok=(t)=>t.replace(/[.,!?؟…"'()]/g,"");
const textKey=(s)=>(s||"").trim().toLowerCase();
function vocabDistractors(c){
const pool=VOCAB.filter(o=>o.i!==c.i&&label(o)&&textKey(label(o))!==textKey(label(c))&&textKey(o.la)!==textKey(c.la)&&textKey(o.ar)!==textKey(c.ar));
const ranked=pool.map(o=>({
o,
score:(o.th===c.th?0:10000)+Math.abs((o.ls||0)-(c.ls||0)),
})).sort((a,b)=>a.score-b.score);
return shuffle(ranked.slice(0,12).map(x=>x.o)).slice(0,3);
}
const FR_STOP=new Set("le la les un une des du de et ou a au aux ce cet cette ces mon ma mes ton ta tes son sa ses notre vos leur leurs je tu il elle on nous vous ils elles me te se y en est sont etre fait faire plus tres bien avec sans pour par sur sous dans chez qui que quoi quand comment pourquoi pas ne si oui".split(" "));
function frWords(s){
const normalized=(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
return new Set((normalized.match(/[a-z]+/g)||[]).filter(w=>w.length>2&&!FR_STOP.has(w)));
}
function sentenceDistractors(s,n=3){
const target=frWords(s.f);
const ranked=SENTENCES.filter(o=>o!==s&&textKey(o.f)!==textKey(s.f)).map(o=>{
const overlap=[...frWords(o.f)].filter(w=>target.has(w)).length;
const distance=Math.abs((o.l||0)-(s.l||0));
return{o,score:distance*2-overlap*6+(o.l===s.l?0:1)};
}).sort((a,b)=>a.score-b.score);
return shuffle(ranked.slice(0,Math.max(12,n*3)).map(x=>x.o)).slice(0,n);
}
function exFor(c,objectiveOnly=false){
const kinds=["fr2dar","dar2fr"];
if(!objectiveOnly)kinds.push("flash");
const kind=kinds[Math.floor(Math.random()*kinds.length)];
if(kind==="flash")return{c,kind,q:label(c)};
const others=vocabDistractors(c);
if(others.length<3)return objectiveOnly?null:{c,kind:"flash",q:label(c)};
if(kind==="fr2dar"){
return{c,kind,q:label(c),opts:shuffle([c,...others]).map(o=>({t:o.la||label(o),ar:o.ar||"",v:o.i===c.i}))};
}else if(kind==="dar2fr"){
return{c,kind,q:c.la,qAr:c.ar,opts:shuffle([c,...others]).map(o=>({t:label(o),v:o.i===c.i}))};
}
return null;
}
function sentenceEx(lessonIdx){
const eligible=SENTENCES.filter(s=>s.l<=lessonIdx);
if(!eligible.length)return null;
const s=eligible[Math.floor(Math.random()*eligible.length)];
if(Math.random()<0.5){
const toks=s.d.split(/\s+/).map(cleanTok).filter(Boolean);
const targetKeys=new Set(toks.map(t=>t.toLowerCase()));
const distractPool=shuffle(sentenceDistractors(s,6).flatMap(o=>o.d.split(/\s+/).map(cleanTok)))
.filter((t,i,arr)=>t&&!targetKeys.has(t.toLowerCase())&&arr.findIndex(x=>x.toLowerCase()===t.toLowerCase())===i)
.slice(0,Math.min(3,1+Math.floor(Math.random()*3)));
return{kind:"s_dar",s,toks:shuffle([...toks,...distractPool]),target:toks};
}
const distract=sentenceDistractors(s);
if(distract.length<3)return null;
return{kind:"s_fr",s,opts:shuffle([s,...distract]).map(o=>({t:o.f,v:o===s}))};
}
function makeLessonExercises(lessonIdx,seenIds){
const newCards=VOCAB.filter(v=>Math.floor(v.ls/CHUNK)===lessonIdx);
const reviewPool=lessonIdx>0?VOCAB.filter(v=>Math.floor(v.ls/CHUNK)<lessonIdx&&(!seenIds||seenIds[v.i])):[];
const exs=[];
newCards.forEach(c=>{const e=exFor(c);if(e)exs.push(e);});
const rev=shuffle(reviewPool);
const nRev=Math.min(rev.length,Math.max(2,exs.length));
for(let k=0;k<nRev&&k<rev.length;k++){const e=exFor(rev[k]);if(e)exs.push(e);}
const nSent=Math.min(2,Math.max(0,Math.min(2,Math.floor((lessonIdx+2)/2))));
for(let k=0;k<nSent;k++){const e=sentenceEx(lessonIdx);if(e)exs.push(e);}
return shuffle(exs);
}
function ProgressBar({v}){
return React.createElement("div",{"className":"h-4 rounded-full bg-stone-200 overflow-hidden"},React.createElement("div",{"className":"h-full rounded-full bg-[#58CC02] transition-all duration-500","style":({width:`${Math.round(v * 100)}%`})}));
}
function FlameIcon({size=20}){
return React.createElement("svg",{width:size,height:size,viewBox:"0 0 24 24",fill:"currentColor","aria-hidden":"true",focusable:"false"},React.createElement("path",{d:"M12 23c4.97 0 9-3.58 9-8 0-2.52-1.34-4.87-3.44-6.86-.45-.43-1.19-.16-1.26.43-.2 1.66-.92 3.18-2.04 4.25.26-4.08-1.74-7.77-5.64-10.15-.5-.3-1.17.06-1.17.64.02 1.68-.46 3.25-1.37 4.67C4.82 9.98 3 12.23 3 15c0 4.42 4.03 8 9 8Z"}));
}
function StreakIcon({days,attention,onClick}){
const state=attention?"reminder":days>0?"active":"inactive";
const label=attention?`Série de ${days} jour${days===1?"":"s"} : faire la leçon du jour`:`Série de ${days} jour${days===1?"":"s"}`;
const props={
"data-streak-icon":"true","data-streak-state":state,"aria-label":label,"title":label,
className:"rounded-xl px-3 py-1.5 font-extrabold",
style:{display:"inline-flex",alignItems:"center",gap:"0.25rem",color:attention?"#ff4b4b":days>0?"#ff9600":"#a8a29e",backgroundColor:attention?"#ffdfe0":days>0?"#fff4e5":"#f5f5f4"}
};
if(attention){props.type="button";props.onClick=onClick;}
return React.createElement(attention?"button":"span",props,React.createElement(FlameIcon,null),React.createElement("span",null,(days)," j"));
}
function StreakReminder({days,lessonNumber,onClose,onStart}){
useEffect(()=>{
function closeOnEscape(event){if(event.key==="Escape")onClose();}
document.addEventListener("keydown",closeOnEscape);
return()=>document.removeEventListener("keydown",closeOnEscape);
},[onClose]);
return(
React.createElement("div",{"onClick":(event=>{if(event.target===event.currentTarget)onClose();}),"style":{position:"fixed",inset:0,zIndex:50,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem",backgroundColor:"rgba(28,25,23,0.55)"}},React.createElement("section",{role:"dialog","aria-modal":"true","aria-labelledby":"streak-reminder-title","aria-describedby":"streak-reminder-description","data-streak-reminder":"true","style":{position:"relative",width:"100%",maxWidth:"24rem",maxHeight:"calc(100vh - 2rem)",overflowY:"auto",padding:"1.5rem",borderRadius:"1.5rem",backgroundColor:"#fff",textAlign:"center",boxShadow:"0 25px 50px -12px rgba(0,0,0,0.25)"}},React.createElement("button",{type:"button",onClick:onClose,"aria-label":"Fermer le rappel de série","style":{position:"absolute",top:"0.75rem",right:"0.75rem",width:"2.75rem",height:"2.75rem",color:"#a8a29e",fontSize:"1.25rem"}},"✕"),React.createElement("div",{"style":{display:"flex",justifyContent:"center",marginBottom:"0.75rem",color:"#ff4b4b"}},React.createElement(FlameIcon,{size:48})),React.createElement("h2",{id:"streak-reminder-title",className:"text-2xl font-extrabold mb-2"},`Ta série de ${days} jour${days===1?"":"s"} est en danger !`),React.createElement("p",{id:"streak-reminder-description",className:"text-stone-600 mb-6","style":{lineHeight:1.5}},"Ta leçon du jour n’a pas encore été validée. Fais-la maintenant pour continuer ta série."),React.createElement("button",{type:"button",autoFocus:true,onClick:onStart,className:"w-full rounded-2xl bg-[#58CC02] text-white font-extrabold py-4 shadow-[0_6px_0_#46a302] active:translate-y-1 active:shadow-none"},`Faire ma leçon ${lessonNumber}`),React.createElement("button",{type:"button",onClick:onClose,className:"w-full rounded-2xl px-4 py-3 font-bold text-stone-500","style":{marginTop:"0.75rem"}},"Plus tard")))
);
}
function ChapterConfirm({unit,onClose,onStart}){
useEffect(()=>{
function closeOnEscape(event){if(event.key==="Escape")onClose();}
document.addEventListener("keydown",closeOnEscape);
return()=>document.removeEventListener("keydown",closeOnEscape);
},[onClose]);
return(
React.createElement("div",{"onClick":(event=>{if(event.target===event.currentTarget)onClose();}),"style":{position:"fixed",inset:0,zIndex:50,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem",backgroundColor:"rgba(28,25,23,0.55)"}},React.createElement("section",{role:"dialog","aria-modal":"true","aria-labelledby":"chapter-confirm-title","aria-describedby":"chapter-confirm-description","data-chapter-confirm":"true","style":{position:"relative",width:"100%",maxWidth:"24rem",maxHeight:"calc(100vh - 2rem)",overflowY:"auto",padding:"1.5rem",borderRadius:"1.5rem",backgroundColor:"#fff",textAlign:"center",boxShadow:"0 25px 50px -12px rgba(0,0,0,0.25)"}},React.createElement("button",{type:"button",onClick:onClose,"aria-label":"Fermer","style":{position:"absolute",top:"0.75rem",right:"0.75rem",width:"2.75rem",height:"2.75rem",color:"#a8a29e",fontSize:"1.25rem"}},"✕"),React.createElement("div",{"style":{fontSize:"3rem",marginBottom:"0.75rem"}},"🚀"),React.createElement("h2",{id:"chapter-confirm-title",className:"text-2xl font-extrabold mb-2"},"Passer au chapitre suivant ?"),React.createElement("p",{id:"chapter-confirm-description",className:"text-stone-600 mb-2","style":{lineHeight:1.5}},`Tu vas passer le test du chapitre « ${unit} ».`),React.createElement("p",{className:"text-sm text-stone-500 mb-6","style":{lineHeight:1.5}},"10 questions · 8 bonnes réponses requises (2 erreurs maximum). Si tu réussis, les leçons suivantes sont débloquées."),React.createElement("button",{type:"button",autoFocus:true,onClick:onStart,className:"w-full rounded-2xl bg-[#58CC02] text-white font-extrabold py-4 shadow-[0_6px_0_#46a302] active:translate-y-1 active:shadow-none"},"Commencer le test"),React.createElement("button",{type:"button",onClick:onClose,className:"w-full rounded-2xl px-4 py-3 font-bold text-stone-500","style":{marginTop:"0.75rem"}},"Annuler")))
);
}
function DailyNotificationSetting({permission,onEnable}){
if(permission==="unsupported")return null;
const granted=permission==="granted";
const denied=permission==="denied";
const failed=permission==="error";
return(
React.createElement("section",{"data-daily-notifications":"true",className:"mb-6 rounded-2xl border-2 border-stone-200 p-3 text-center"},(granted?(
React.createElement("p",{role:"status","data-notification-status":"granted",className:"text-sm font-bold text-[#58a700]"},"🔔 Rappel quotidien activé à 8 h"))
:denied?(
React.createElement("p",{role:"status","data-notification-status":"denied",className:"text-sm font-bold text-stone-500"},"Notifications bloquées dans les réglages du navigateur.")
):(
React.createElement(React.Fragment,null,(failed&&React.createElement("p",{role:"alert",className:"mb-2 text-sm font-bold text-[#ff4b4b]"},"La notification n’a pas pu être activée.")),React.createElement("button",{type:"button","data-enable-notifications":"true",onClick:onEnable,className:"rounded-xl bg-[#ddf4ff] px-4 py-2 text-sm font-extrabold text-[#1499d6]"},(failed?"Réessayer d’activer le rappel à 8 h":"🔔 Activer le rappel quotidien à 8 h")))
)),(!denied&&React.createElement("p",{className:"mt-2 text-xs text-stone-500"},"Si ta série est en danger : à 8 h ou à l’ouverture après 8 h, uniquement si l’application est ouverte.")))
);
}
function ShareStreak({lessonNumber,days,enabled=true}){
const [copied,setCopied]=useState(false);
const text=`darjalingo · Leçon ${lessonNumber} · Série de ${days} jour${days === 1 ? "" : "s"} 🔥 · https://darjalingo.netlify.app/`;
async function copy(){
if(!enabled)return;
let ok=false;
try{await navigator.clipboard.writeText(text);ok=true;}catch(e){
try{
const el=document.createElement("textarea");
el.value=text;document.body.appendChild(el);el.select();
ok=document.execCommand("copy");el.remove();
}catch(err){}
}
if(ok){setCopied(true);setTimeout(()=>setCopied(false),1800);}
}
return(
React.createElement("div",{"data-share-streak":enabled?"enabled":"disabled",className:"mb-6 rounded-2xl border-2 border-stone-200 p-3"},
React.createElement("div",{className:"text-xs font-bold uppercase text-stone-400 mb-2"},"Partage de série"),
React.createElement("div",{className:"flex gap-2"},
React.createElement("input",{"aria-label":"Texte de partage",readOnly:true,disabled:!enabled,value:text,onFocus:e=>e.target.select(),className:"min-w-0 grow rounded-xl border-2 border-stone-200 px-3 py-2 text-sm font-semibold outline-none "+(enabled?"text-stone-600":"bg-stone-100 text-stone-400")}),
React.createElement("button",{type:"button",disabled:!enabled,onClick:copy,className:"shrink-0 rounded-xl px-4 py-2 font-extrabold "+(enabled?"bg-[#1cb0f6] text-white shadow-[0_3px_0_#1499d6] active:translate-y-0.5 active:shadow-none":"bg-stone-200 text-stone-400 cursor-not-allowed")},copied?"Partagé":"Partager")
),
!enabled&&React.createElement("p",{role:"status",className:"mt-2 text-xs font-semibold text-stone-500"},"Termine ta leçon du jour pour activer le partage de série.")
)
);
}
function Lesson({lessonIdx,mode,onExit,unit}){
const [s,setS]=useState(loadS);
const exs=useMemo(()=>{
if(mode==="chapter"){
const cards=shuffle(VOCAB.filter(v=>v.th===unit));
return shuffle(cards.map(c=>exFor(c,true)).filter(Boolean).slice(0,10));
}
if(mode==="review"){
const cards=dueCards(loadS()).slice(0,15);
return cards.map(c=>exFor(c)).filter(Boolean);
}
return makeLessonExercises(lessonIdx,(loadS().cards||{}));
},[lessonIdx,mode,unit]);
const [idx,setIdx]=useState(0);
const [picked,setPicked]=useState(null);
const [revealed,setRevealed]=useState(false);
const [chosen,setChosen]=useState([]);
const [done,setDone]=useState(false);
const [goodCount,setGoodCount]=useState(0);
const [lastGood,setLastGood]=useState(false);
const ex=exs[idx];
const chosenTokens=chosen.map(i=>ex&&ex.toks?ex.toks[i]:"");
useEffect(()=>{
setChosen([]);
setRevealed(false);
},[idx]);
if(!exs.length)return(
React.createElement("div",{"className":"max-w-xl mx-auto p-8 text-center"},React.createElement("p",{"className":"text-lg text-stone-500 mb-6"},(mode==="review"?"Aucune fiche à réviser pour le moment. Reviens plus tard.":"Leçon indisponible.")),React.createElement("button",{"onClick":(onExit),"className":"rounded-2xl bg-[#58CC02] text-white font-extrabold uppercase tracking-wide px-8 py-3 shadow-[0_5px_0_#46a302]"},"Retour"))
);
function isGood(){
if(ex.kind==="s_dar"){
const a=chosenTokens.map(cleanTok).map(t=>t.toLowerCase());
const b=ex.target.map(t=>t.toLowerCase());
return a.length===b.length&&a.every((t,i)=>t===b[i]);
}
return false;
}
function answer(good){
const ns={...s,cards:{...(s.cards||{})}};
if(ex.c)grade(ns,ex.c.i,good);
saveS(ns);setS(ns);
if(good)setGoodCount(g=>g+1);
setLastGood(good);
setPicked(true);
}
function answerFlash(rating){
const ns={...s,cards:{...(s.cards||{})}};
gradeFlash(ns,ex.c.i,rating);
saveS(ns);setS(ns);
if(rating>0)setGoodCount(g=>g+1);
setLastGood(rating>0);
setPicked(true);
}
function chapterPassed(){
return chapterTestPassed(mode,exs.length,goodCount);
}
function isPassed(){
return lessonTestPassed(mode,exs.length,goodCount);
}
function retry(){
setIdx(0);setPicked(null);setRevealed(false);setChosen([]);setDone(false);setGoodCount(0);setLastGood(false);
}
function next(){
setPicked(null);setRevealed(false);
if(idx+1>=exs.length){
const ns={...s};
if(mode==="lesson"&&isPassed()){
ns.done={...(ns.done||{})};
ns.done[lessonIdx]=(ns.done[lessonIdx]||0)+1;
}
if(chapterPassed()){
const unitCards=VOCAB.filter(v=>v.th===unit);
const lastLesson=Math.max(...unitCards.map(v=>Math.floor(v.ls/CHUNK)));
ns.skipped={...(ns.skipped||{}),[unit]:true};
ns.unlocked=Math.max(ns.unlocked||0,lastLesson+1);
ns.cards={...(ns.cards||{})};
unitCards.forEach(v=>{
const c=cardState(ns,v.i);
if(c.n===0){c.n=1;c.box=Math.max(c.box,1);c.due=today()+IV[c.box];}
});
}
recordPractice(ns,mode,isPassed());
saveS(ns);setS(ns);
setDone(true);
}else setIdx(idx+1);
}
if(done){
const acc=Math.round((goodCount/exs.length)*100);
const passed=isPassed();const errors=exs.length-goodCount;
const practice=practiceStats(s.practice);
const shareLesson=lessonIdx+1;
return(
React.createElement("div",{"className":"max-w-xl mx-auto p-6 pt-16 text-center"},React.createElement("div",{"className":"text-7xl mb-4"},(passed&&acc>=70?"🎉":"💪")),React.createElement("h2",{"className":"text-3xl font-extrabold mb-2"},(mode==="chapter"?(passed?"Chapitre validé !":"Test échoué"):mode==="review"?"Révision terminée !":passed?"Leçon terminée !":"Leçon à refaire !")),React.createElement("p",{"className":"text-lg text-stone-500 mb-2"},(goodCount)," / ",(exs.length)," réponses justes (",(acc),"%)"),(mode==="chapter"&&React.createElement("p",{"className":"text-stone-500 mb-4"},(passed?"Chapitre sauté. Les leçons suivantes sont débloquées.":"8 bonnes réponses sur 10 sont requises (2 erreurs maximum)."))),(mode==="lesson"&&React.createElement("p",{"className":"text-stone-500 mb-4"},(passed?"Leçon validée avec au plus 2 erreurs.":errors+" erreurs : 2 maximum pour valider."))),React.createElement("div",{"className":"grid grid-cols-2 gap-3 my-6"},React.createElement("div",{"className":"rounded-2xl bg-[#fff4e5] p-4 font-bold text-[#ff9600]"},React.createElement("div",{"className":"text-2xl"},(practice.total)," j"),React.createElement("div",{"className":"text-xs"},"de pratique")),React.createElement("div",{"className":"rounded-2xl bg-[#ddf4ff] p-4 font-bold text-[#1cb0f6]"},(acc),"% juste")),(mode==="lesson"&&passed&&React.createElement(ShareStreak,{"lessonNumber":(shareLesson),"days":(practice.streak),"enabled":(dailyLessonDone(s))})),React.createElement("button",{"onClick":(mode==="lesson"&&!passed?retry:onExit),"className":"w-full rounded-2xl bg-[#58CC02] text-white font-extrabold text-lg uppercase tracking-wide py-4 shadow-[0_6px_0_#46a302] active:translate-y-1 active:shadow-none"},(mode==="lesson"&&!passed?"Réessayer":mode==="chapter"&&!passed?"Retour":"Continuer")))
);
}
const needsCheck=ex.kind==="s_dar";
const ready=chosen.length>0;
return(
React.createElement("div",{"className":("max-w-xl mx-auto px-4 "+(ex.kind==="flash"?"pb-72":"pb-44"))},React.createElement("div",{"className":"flex items-center gap-4 py-4"},React.createElement("button",{"onClick":(onExit),"aria-label":"Fermer la leçon","className":"text-2xl text-stone-400"},"✕"),React.createElement(ProgressBar,{"v":((idx+(picked!==null?1:0))/exs.length)})),(mode==="chapter"&&React.createElement("p",{"className":"pb-2 text-center text-sm font-semibold text-stone-500"},"Test du chapitre : 8 bonnes réponses sur 10 requises (2 erreurs maximum).")),(ex.c&&AUDIO[ex.c.i]&&React.createElement("div",{"className":"flex items-center justify-end gap-2 mb-2"},React.createElement("span",{"className":"text-xs text-stone-400"},"Audio de la carte"),audioButton("lesson-"+ex.c.i,AUDIO[ex.c.i],ex.c.ar||ex.c.la))), (ex.kind==="s_dar"?(
React.createElement("div",{"className":"py-8"},React.createElement("p",{"className":"text-sm font-bold uppercase text-stone-400 mb-2"},"Traduis en darija"),React.createElement("h2",{"className":"text-2xl font-extrabold mb-6"},"« ",(ex.s.f)," »"),React.createElement("div",{"className":"min-h-[3rem] rounded-2xl border-2 border-dashed border-stone-300 p-3 mb-6 flex flex-wrap gap-2 items-center"},(chosen.length===0&&React.createElement("span",{"className":"text-stone-300 font-semibold"},"Touche les mots ci-dessous…")),(chosenTokens.map((t,i)=>(
React.createElement("button",{"key":(i),"disabled":(picked!==null),"onClick":(()=>setChosen(chosen.filter((_,j)=>j!==i))),"className":"rounded-xl bg-[#ddf4ff] border-2 border-[#84d8ff] px-3 py-2 font-bold"},(t))
)))),(picked!==null&&(
React.createElement("div",{"className":("p-3 rounded-xl font-bold mb-4 "+(lastGood?"bg-[#e5f4dd] text-[#58a700]":"bg-[#ffdfe0] text-[#ff4b4b]"))},React.createElement("div",null,(ex.s.d)),(ex.s.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-lg mt-1"},(ex.s.ar))),React.createElement("div",{"className":"text-sm font-semibold opacity-75"},(ex.s.f)))
)),React.createElement("div",{"className":"flex flex-wrap gap-2"},(ex.toks.map((t,i)=>chosen.includes(i)&&!picked?null:(
React.createElement("button",{"key":(i),"disabled":(picked!==null),"onClick":(()=>setChosen([...chosen,i])),"className":("rounded-xl border-2 px-3 py-2 font-bold "+(picked!==null&&ex.target.includes(t)?"bg-[#e5f4dd] border-[#a5ed6a]":"bg-white border-stone-300 shadow-[0_3px_0_#e5e5e5]"))},(t))
)))))
):ex.kind==="s_fr"?(
React.createElement("div",{"className":"py-8"},React.createElement("p",{"className":"text-sm font-bold uppercase text-stone-400 mb-2"},"Que veut dire cette phrase ?"),React.createElement("h2",{"className":"text-3xl font-extrabold mb-2"},(ex.s.d)),(ex.s.ar&&React.createElement("p",{"dir":"rtl","lang":"ar","className":"text-2xl font-bold text-stone-500 mb-6"},(ex.s.ar))),(ex.s.check&&React.createElement("p",{"className":"text-sm text-stone-400 -mt-4 mb-6"},"Phrase composée, à valider.")))
):(
React.createElement("div",{"className":"py-8"},React.createElement("p",{"className":"text-sm font-bold uppercase text-stone-400 mb-2"},(ex.kind==="flash"?"Flashcard : traduit en darija":"Comment dit-on en darija ?")),React.createElement("h2",{"className":"text-3xl font-extrabold mb-3"},(ex.kind==="dar2fr"&&React.createElement("span",{"dir":"rtl","className":"block text-2xl text-stone-400 mb-1"},(ex.qAr))),(ex.q)),(ex.kind==="flash"&&React.createElement("p",{"className":"text-stone-500 font-semibold"},"Dis la réponse à voix haute, puis affiche-la pour t’évaluer.")))
)),(ex.kind==="flash"?(
React.createElement("div",{"className":("rounded-3xl border-2 p-6 text-center "+(revealed?"border-[#84d8ff] bg-[#f0f9ff]":"border-stone-200 bg-stone-50"))},(revealed?(
React.createElement(preact.Fragment,null,React.createElement("div",{"className":"text-sm font-bold uppercase text-stone-400 mb-2"},"Réponse"),React.createElement("div",{"className":"text-3xl font-extrabold"},(ex.c.la||"—")),(ex.c.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-3xl font-extrabold mt-3"},(ex.c.ar))),(ex.c.check&&React.createElement("div",{"className":"mt-2 text-sm text-stone-500"},"Forme à valider.")))
):React.createElement("div",{"className":"py-6 text-5xl font-extrabold text-stone-300"},"?")))
):(ex.kind==="fr2dar"||ex.kind==="dar2fr"||ex.kind==="s_fr")?(
React.createElement("div",{"className":"grid gap-3"},(ex.opts.map((o,k)=>{
const isPick=picked!==null;
const cls=!isPick?"bg-white border-stone-300 hover:bg-[#f7f7f7] hover:border-stone-400 shadow-[0_4px_0_#e5e5e5]"
:o.v?"bg-[#e5f4dd] border-[#58CC02] text-[#58a700] shadow-none"
:"bg-white border-stone-200 text-stone-400 shadow-none";
return(
React.createElement("button",{"key":(k),"disabled":(isPick),"onClick":(()=>answer(o.v)),"className":("flex items-center gap-3 rounded-2xl border-2 p-4 text-lg font-bold border-b-4 text-start "+cls)},React.createElement("span",{"className":"w-8 h-8 rounded-xl border-2 border-stone-200 grid place-items-center text-sm text-stone-400 shrink-0"},(k+1)),React.createElement("div",{"className":"grow"},React.createElement("div",null,(o.t)),(o.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-base font-bold text-stone-500 mt-0.5"},(o.ar)))))
);
})))
):null),((picked!==null||(ex.kind==="flash"&&revealed))&&ex.c&&ex.c.ex&&(
React.createElement("div",{"className":"mt-4 p-4 rounded-2xl bg-[#fff4e5] text-sm"},React.createElement("span",{"className":"font-extrabold"},"Exemple : "),React.createElement("span",{"className":"font-semibold"},(ex.c.ex[0])),React.createElement("span",{"className":"text-stone-500"}," — ",(ex.c.ex[1])))
)),(ex.kind==="flash"&&!revealed&&(
React.createElement("div",{"style":({bottom:"calc(5rem + env(safe-area-inset-bottom))"}),"className":"fixed inset-x-0 z-30 p-4 bg-white border-t-2 border-stone-200"},React.createElement("div",{"className":"max-w-xl mx-auto"},React.createElement("button",{"onClick":(()=>setRevealed(true)),"className":"w-full rounded-2xl bg-[#1cb0f6] text-white font-extrabold uppercase tracking-wide py-4 text-lg shadow-[0_6px_0_#1499d6] active:translate-y-1 active:shadow-none"},"Afficher la réponse")))
)),(ex.kind==="flash"&&revealed&&picked===null&&(
React.createElement("div",{"style":({bottom:"calc(5rem + env(safe-area-inset-bottom))"}),"className":"fixed inset-x-0 z-30 p-4 bg-white border-t-2 border-stone-200"},React.createElement("div",{"className":"max-w-xl mx-auto"},React.createElement("p",{"className":"text-center text-sm font-bold text-stone-500 mb-2"},"Comment était ta réponse ?"),React.createElement("div",{"className":"grid grid-cols-2 sm:grid-cols-4 gap-2"},([
{r:0,t:"À revoir",c:"bg-[#ff4b4b] shadow-[0_4px_0_#e63c3c]"},
{r:1,t:"Difficile",c:"bg-[#ff9600] shadow-[0_4px_0_#d97f00]"},
{r:2,t:"Bien",c:"bg-[#1cb0f6] shadow-[0_4px_0_#1499d6]"},
{r:3,t:"Facile",c:"bg-[#58CC02] shadow-[0_4px_0_#46a302]"},
].map(b=>(
React.createElement("button",{"key":(b.r),"onClick":(()=>answerFlash(b.r)),"className":("rounded-xl text-white font-extrabold py-3 active:translate-y-0.5 active:shadow-none "+b.c)},(b.t))
))))))
)),(needsCheck&&(
React.createElement("div",{"style":({bottom:"calc(5rem + env(safe-area-inset-bottom))"}),"className":"fixed inset-x-0 z-30 p-4 bg-white border-t-2 border-stone-200"},React.createElement("div",{"className":"max-w-xl mx-auto"},(picked===null?(
React.createElement("button",{"disabled":(!ready),"onClick":(()=>answer(isGood())),"className":("w-full rounded-2xl font-extrabold uppercase tracking-wide py-4 text-lg "+(!ready?"bg-stone-200 text-stone-400":"bg-[#58CC02] text-white shadow-[0_6px_0_#46a302] active:translate-y-1 active:shadow-none"))},"Vérifier")
):(
React.createElement("button",{"onClick":(next),"className":("w-full rounded-2xl font-extrabold uppercase tracking-wide py-4 text-lg text-white active:translate-y-1 active:shadow-none "+(lastGood?"bg-[#58CC02] shadow-[0_6px_0_#46a302]":"bg-[#ff4b4b] shadow-[0_6px_0_#e63c3c]"))},"Continuer")
))))
)),(!needsCheck&&picked!==null&&(
React.createElement("div",{"style":({bottom:"calc(5rem + env(safe-area-inset-bottom))"}),"className":"fixed inset-x-0 z-30 p-4 bg-white border-t-2 border-stone-200"},React.createElement("div",{"className":"max-w-xl mx-auto"},React.createElement("button",{"onClick":(next),"className":("w-full rounded-2xl font-extrabold uppercase tracking-wide py-4 text-lg text-white active:translate-y-1 active:shadow-none "+(lastGood?"bg-[#58CC02] shadow-[0_6px_0_#46a302]":"bg-[#ff4b4b] shadow-[0_6px_0_#e63c3c]"))},"Continuer")))
)))
);
}
function WordList({unit,onExit}){
const cards=useMemo(()=>VOCAB.filter(v=>v.th===unit),[]);
const sents=useMemo(()=>{
const lessonIds=new Set(lessonsForUnit(unit));
return SENTENCES.filter(s=>lessonIds.has(s.l));
},[unit]);
const [q,setQ]=useState("");
const shown=cards.filter(c=>!q||(label(c)+" "+(c.la||"")+" "+(c.ar||"")).toLowerCase().includes(q.toLowerCase()));
return(
React.createElement("div",{"className":"max-w-2xl mx-auto px-4 pb-10"},React.createElement("div",{"className":"flex items-center gap-3 py-4"},React.createElement("button",{"onClick":(onExit),"aria-label":"Retour","className":"text-2xl text-stone-400"},"←"),React.createElement("h2",{"className":"text-2xl font-extrabold"},(ICONS[UNIT_ORDER.indexOf(unit)]),"  ",(unit))),React.createElement("input",{"value":(q),"onChange":(e=>setQ(e.target.value)),"placeholder":"Rechercher…","className":"w-full mb-4 rounded-2xl border-2 border-stone-300 p-3 outline-none focus:border-[#1cb0f6]"}),React.createElement("div",{"className":"grid gap-2"},(shown.map(c=>(
React.createElement("div",{"key":(c.i),"className":"rounded-2xl border-2 border-stone-200 p-3 bg-white flex items-center gap-3"},React.createElement("div",{"className":"grow"},React.createElement("div",{"className":"font-extrabold"},(c.la||"—"),"  ",(c.ar&&React.createElement("span",{"dir":"rtl","className":"text-stone-500 font-bold"},(c.ar)))),React.createElement("div",{"className":"text-sm text-stone-500"},(label(c))),(c.check&&React.createElement("div",{"className":"text-xs text-stone-400 mt-1"},"Forme à valider.")),(c.ex&&React.createElement("div",{"className":"text-xs text-[#ff9600] mt-1"},(c.ex[0]),"  ",React.createElement("span",{"className":"text-stone-400"},"— ",(c.ex[1]))))),(AUDIO[c.i]&&React.createElement("button",{"onClick":(()=>playCard(c)),"title":"Écouter","aria-label":"Écouter","className":"shrink-0 rounded-full bg-[#84d813] text-white grid place-items-center w-10 h-10 text-lg shadow-[0_4px_0_#58a700] active:translate-y-0.5 active:shadow-none"},"🔊")))
)))),(sents.length>0&&(
React.createElement("div",{"className":"mt-6"},React.createElement("h3",{"className":"font-extrabold mb-2"},"Phrases d'entraînement"),React.createElement("div",{"className":"grid gap-2"},(sents.map((s,i)=>(
React.createElement("div",{"key":(i),"className":"rounded-2xl border-2 border-stone-200 p-3 bg-[#f7f7f7]"},React.createElement("div",{"className":"font-bold"},(s.d)),(s.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-lg font-bold text-stone-600 mt-1"},(s.ar))),React.createElement("div",{"className":"text-sm text-stone-500"},(s.f)),(s.check&&React.createElement("div",{"className":"text-xs text-stone-400 mt-1"},"Phrase composée, à valider.")))
)))))
)))
);
}
function Alphabet({onExit}){
const [message,setMessage]=useState("");
function listen(text,v,i){
let ok=false;
if(i!==undefined)ok=playAlphabet(i,()=>setMessage("La lecture audio est indisponible sur cet appareil."));
else ok=speak(text);
setMessage(ok?"":"La lecture audio est indisponible sur cet appareil.");
}
return(
React.createElement("div",{"className":"max-w-2xl mx-auto px-4 pb-10"},React.createElement("div",{"className":"flex items-center gap-3 py-4"},React.createElement("button",{"onClick":(onExit),"aria-label":"Retour","className":"text-2xl text-stone-400"},"←"),React.createElement("div",null,React.createElement("h1",{"className":"text-2xl font-extrabold"},"Prononciation de l’alphabet"),React.createElement("p",{"className":"text-sm text-stone-500"},"28 lettres de l’arabe"))),React.createElement("p",{"className":"mb-4 rounded-2xl bg-[#ddf4ff] p-3 text-sm text-[#1499d6]"},"Les noms sont lus par les audios Mistral intégrés. Les indications françaises sont approximatives. Arabizi : 3 = ع, 5 = خ, 7 = ح."),(message&&React.createElement("p",{"role":"status","className":"mb-4 rounded-2xl bg-[#ffdfe0] p-3 text-sm font-bold text-[#ff4b4b]"},(message))),React.createElement("div",{"className":"grid grid-cols-2 gap-3 sm:grid-cols-3"},(ALPHABET.map((l,i)=>{
const w=l.v?VOCAB.find(x=>x.i===l.v):l;
return(
React.createElement("section",{"key":(l.c),"data-letter":(l.c),"className":"rounded-2xl border-2 border-stone-200 bg-white p-3 text-center"},React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-5xl font-extrabold"},(l.c)),React.createElement("h2",{"className":"mt-1 font-extrabold"},(l.n)),React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-sm text-stone-500"},(l.say)),React.createElement("p",{"className":"mt-2 min-h-[3rem] text-sm text-stone-600"},(l.p)),React.createElement("button",{"onClick":(()=>listen(l.say,null,i)),"aria-label":("Écouter le nom de "+l.n),"className":"mt-2 w-full rounded-xl bg-[#1cb0f6] px-2 py-2 text-sm font-extrabold text-white"},"🔊"),React.createElement("div",{"className":"mt-3 rounded-xl bg-stone-50 p-2"},React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-xl font-bold"},(w.ar||w.ex)),React.createElement("div",{"className":"text-sm font-semibold"},(w.la)),React.createElement("div",{"className":"text-xs text-stone-500"},(label(w))),React.createElement("button",{"onClick":(()=>listen(w.ar||w.ex,w)),"aria-label":("Écouter l’exemple "+w.la),"className":"mt-2 w-full rounded-xl bg-[#58CC02] px-2 py-2 text-sm font-extrabold text-white"},"Exemple")))
);
}))))
);
}
function Path({go,progress={},onStreakReminder,notificationPermission,onEnableNotifications}){
const [chapterIntro,setChapterIntro]=useState(null);
const s=progress;
const{nextLesson,lessonsDone,unlockedThrough,completed}=pathInfo(s);
const practice=practiceStats(s.practice);
const streakAttention=streakAttentionNeeded(s);
const cardsStrong=Object.values(s.cards||{}).filter(c=>c.box>=3).length;
const units=UNIT_ORDER.map(t=>{
const cards=VOCAB.filter(v=>v.th===t);
const lessons=lessonsForUnit(t);
const skipped=!!(s.skipped&&s.skipped[t]);
const unitDone=skipped||(lessons.length>0&&lessons.every(k=>completed.has(k)));
return{t,n:cards.length,lessons,skipped,unitDone};
});
const currentUnit=(units.find(u=>!u.unitDone)||{}).t;
function lessonState(k){
if(completed.has(k))return"done";
if(k<=unlockedThrough)return"open";
return"locked";
}
function closeChapterIntro(){setChapterIntro(null);}
function startChapterTest(){const u=chapterIntro;setChapterIntro(null);go({type:"lesson",lesson:-1,mode:"chapter",unit:u});}
return(
React.createElement(React.Fragment,null,React.createElement("div",{"className":"max-w-xl mx-auto px-4 pb-10"},React.createElement("header",{"className":"flex items-center justify-between py-5"},React.createElement("div",{"className":"flex items-center gap-2"},React.createElement("img",{"src":"./assets/logo.png","alt":"Logo darjalingo","width":"48","height":"48","className":"w-12 h-12 rounded-xl bg-white"}),React.createElement("div",null,React.createElement("h1",{"className":"text-2xl font-extrabold text-[#58CC02]"},"darjalingo"),React.createElement("p",{"className":"text-xs font-semibold text-stone-500"},"Arabe algérien"))),React.createElement(StreakIcon,{"days":(practice.streak),"attention":(streakAttention),"onClick":(onStreakReminder)})),React.createElement("div",{"className":"grid grid-cols-3 gap-2 mb-4 text-center"},React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(lessonsDone),"/",(totalLessons)),React.createElement("div",{"className":"text-xs text-stone-500 font-semibold"},"leçons")),React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(practice.total)),React.createElement("div",{"className":"text-xs text-stone-500 font-semibold"},"jours de pratique")),React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(cardsStrong)),React.createElement("div",{"className":"text-xs text-stone-500 font-semibold"},"acquises"))),React.createElement(DailyNotificationSetting,{"permission":(notificationPermission),"onEnable":(onEnableNotifications)}),React.createElement(ShareStreak,{"lessonNumber":(nextLesson+1),"days":(practice.streak),"enabled":(dailyLessonDone(s))}),(units.map(({t,n,lessons,skipped,unitDone})=>{
return(
React.createElement("div",{"key":(t),"className":"mb-6"},React.createElement("div",{"className":("flex items-center gap-3 mb-3 rounded-2xl p-3 border-2 border-b-4 "+(unitDone?"bg-[#e5f4dd] border-[#a5ed6a]":"bg-[#f7f7f7] border-stone-200"))},React.createElement("div",{"className":"w-12 h-12 rounded-xl bg-white grid place-items-center text-2xl shadow-sm"},(ICONS[UNIT_ORDER.indexOf(t)]||"📘")),React.createElement("div",{"className":"grow"},React.createElement("div",{"className":"font-extrabold text-lg"},(t)),React.createElement("div",{"className":"text-xs text-stone-500 font-semibold"},(n)," fiches · ",(lessons.length)," leçon(s)")),React.createElement("button",{"onClick":(()=>go({type:"list",unit:t})),"className":"rounded-xl px-3 py-2 font-bold text-stone-400 hover:bg-white"},"👁"),(unitDone&&React.createElement("span",{"className":"text-2xl"},"🏆"))),React.createElement("div",{"className":"flex flex-wrap gap-3 px-1"},(lessons.map(k=>{
const st=skipped?"done":lessonState(k);
const isNext=k===nextLesson&&st!=="done";
return(
React.createElement("button",{"key":(k),"disabled":(st==="locked"),"onClick":(()=>go({type:"lesson",lesson:k,mode:"lesson"})),"title":("Leçon "+(k+1)),"className":("relative w-16 h-16 rounded-full grid place-items-center text-xl font-extrabold border-b-[6px] transition-transform "+
(st==="done"?"bg-[#58CC02] border-[#46a302] text-white"
:st==="open"?"bg-[#84d813] border-[#58a700] text-white"
:"bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed")+
(isNext?" ring-4 ring-[#84d813] ring-offset-2 animate-pulse":""))},(st==="done"?"★":st==="locked"?"🔒":(k+1)))
);
}))),(t===currentUnit&&(
React.createElement("button",{"onClick":(()=>setChapterIntro(t)),"className":"mt-3 w-full rounded-2xl border-2 border-[#84d8ff] bg-[#ddf4ff] p-3 text-center font-bold text-[#1499d6]"},"Passer au chapitre suivant ! 🚀")
)))
);
})),React.createElement("p",{"className":"text-center text-xs text-stone-400 mt-6"},(VOCAB.length)," fiches · ",(SENTENCES.length)," phrases d'entraînement · vocabulaire cumulatif"),React.createElement("p",{"className":"text-center text-xs text-stone-400 mt-2"},"Version B1 : formes à valider signalées. Ancien parcours archivé et réinitialisé ; progression des fiches conservée.")),(chapterIntro&&React.createElement(ChapterConfirm,{unit:chapterIntro,onClose:closeChapterIntro,onStart:startChapterTest})))
);
}
const TABS=[["lessons","Leçons"],["review","Révisions"],["alphabet","Alphabet"],["grammar","Grammaire"],["conjugation","Conjugaison"]];
const DEVELOP_GRAMMAR=[
{t:"Négation",d:"ma se place avant le verbe et ch après.",e:[["Ma-nefhem-ch.","ما نفهمش.","Je ne comprends pas."],["Ma-fhemt-ch.","ما فهمتش.","Je n’ai pas compris."]]},
{t:"État et action en cours",d:"ra- s’accorde avec la personne : rani, rak, raki, rah, rahi, rana, rakoum, rahoum.",e:[["Rani nakhdem.","راني نخدم.","Je travaille ou je suis en train de travailler."],["Khoya rah yekhdem.","خويا راه يخدم.","Mon frère travaille."]]},
{t:"Avoir",d:"3and- + suffixe : 3andi, 3andek, 3andou, 3andha, 3andna, 3andkoum, 3andhoum.",e:[["3andi wahed tomobil jdid.","عندي واحد توموبيل جديد.","J’ai une voiture neuve."],["3andek l-waqt?","عندك الوقت؟","As-tu le temps ?"]]},
{t:"Possession",d:"Le suffixe se fixe au nom : -i, -ek, -ou, -ha, -na, -koum, -houm.",e:[["dari","داري","ma maison"],["darek","دارك","ta maison"],["darha","دارها","sa maison"]]},
{t:"Questions",d:"wach : quoi ; shkoon : qui ; ween : où ; wuqtaash : quand ; wa'laah : pourquoi ; keefaash : comment ; sh-Haal : combien.",e:[["Wassmek?","واش سميتك؟","Comment t’appelles-tu ?"],["WEEN RAHI DAR?","وين راهي الدار؟","Où est la maison ?"]]},
{t:"Genre et accord",d:"Beaucoup d’adjectifs ont une forme masculine et une forme féminine.",e:[["mli7 / mli7a","مليح / مليحة","bon / bonne"],["kbir / kbira","كبير / كبيرة","grand / grande"],["El-mekla mli7a.","الماكلة مليحة.","La nourriture est bonne."]]},
];
const PRONOUNS=["je","tu (m.)","tu (f.)","il","elle","nous","vous","ils / elles"];
const TENSES=[["past","Passé"],["present","Présent"],["future","Futur"]];
const DEVELOP_VERBS=[
{label:"parler",inf:"hder",ar:"هدر",past:[["hdart","هَدَرْتْ"],["hdart","هَدَرْتْ"],["hdarti","هَدَرْتِي"],["hder","هَدَرْ"],["hedrat","هَدْرَتْ"],["hderna","هَدَرْنَا"],["hdertu","هَدَرْتُوا"],["hedru","هَدْرُوا"]],present:[["nahder","نَهْدَرْ"],["tahder","تَهْدَرْ"],["tahderi","تَهْدَرِي"],["yahder","يَهْدَرْ"],["tahder","تَهْدَرْ"],["nahderu","نَهْدَرُوا"],["tahderu","تَهْدَرُوا"],["yahderu","يَهْدَرُوا"]]},
{label:"manger",inf:"kal",ar:"كال",past:[["klit","كِلِتْ"],["klit","كِلِتْ"],["kliti","كِلِتِي"],["kal","كَالَ"],["kalat","كَالَتْ"],["klina","كِلْنَا"],["klitu","كِلْتُوا"],["kalu","كَالُوا"]],present:[["nkoul","نَكُولْ"],["tkoul","تَكُولْ"],["tkouli","تَكُولِي"],["ykoul","يَكُولْ"],["tkoul","تَكُولْ"],["nkoulou","نَكُولُوا"],["tkoulou","تَكُولُوا"],["ykoulou","يَكُولُوا"]]},
{label:"travailler",inf:"khedem",ar:"خدم",past:[["khedmet","خَدَمْتْ"],["khedmet","خَدَمْتْ"],["khedmeti","خَدَمْتِي"],["khedem","خَدَمْ"],["khedmat","خَدْمَتْ"],["khedemna","خَدَمْنَا"],["khedemtu","خَدَمْتُوا"],["khedmu","خَدْمُوا"]],present:[["nakhdem","نَخْدَمْ"],["takhdem","تَخْدَمْ"],["takhdemi","تَخْدَمِي"],["ykhdem","يَخْدَمْ"],["takhdem","تَخْدَمْ"],["nakhdemu","نَخْدَمُوا"],["takhdemu","تَخْدَمُوا"],["ykhdemu","يَخْدَمُوا"]]},
{label:"aller",inf:"ra7",ar:"راح",past:[["ra7t","رَحْتْ"],["ra7t","رَحْتْ"],["ra7ti","رَحْتِي"],["ra7","رَاحْ"],["ra7at","رَاحَتْ"],["ra7na","رَحْنَا"],["ra7tu","رَحْتُوا"],["ra7u","رَاحُوا"]],present:[["nro7","نَرُوحْ"],["tro7","تَرُوحْ"],["tro7i","تَرُوحِي"],["yro7","يَرُوحْ"],["tro7","تَرُوحْ"],["nro7u","نَرُوحُوا"],["tro7u","تَرُوحُوا"],["yro7u","يَرُوحُوا"]]},
{label:"faire",inf:"dir",ar:"دير",past:[["dert","دَرْتْ"],["dert","دَرْتْ"],["derti","دَرْتِي"],["dar","دَارْ"],["daret","دَارَتْ"],["derna","دَرْنَا"],["dertu","دَرْتُوا"],["daru","دَارُوا"]],present:[["ndir","نَدِيرْ"],["tdir","تَدِيرْ"],["tdiri","تَدِيرِي"],["ydir","يَدِيرْ"],["tdir","تَدِيرْ"],["ndirou","نَدِيرُوا"],["tdirou","تَدِيرُوا"],["ydirou","يَدِيرُوا"]]},
{label:"être",inf:"rak",ar:"راك",past:[["kount","كُنْتْ"],["kount","كُنْتْ"],["kounti","كُنْتِي"],["kane","كَانَ"],["kanet","كَانَتْ"],["kounna","كُنَّا"],["kountou","كُنْتُوا"],["kanou","كَانُوا"]],present:[["rani","رَانِي"],["rak","رَاكْ"],["raki","رَاكِي"],["rah","رَاهْ"],["rahi","رَاهِي"],["rana","رَانَا"],["rakoum","رَاكُمْ"],["rahoum","رَاهُمْ"]],future:[["rani","رَانِي"],["rak","رَاكْ"],["raki","رَاكِي"],["rah","رَاهْ"],["rahi","رَاهِي"],["rana","رَانَا"],["rakoum","رَاكُمْ"],["rahoum","رَاهُمْ"]]},
{label:"avoir",inf:"3and",ar:"عند",past:[["kane 3andi","كَانَ عِنْدِي"],["kane 3andek","كَانَ عِنْدَكْ"],["kane 3andek","كَانَ عِنْدَكْ"],["kane 3andou","كَانَ عِنْدُو"],["kane 3andha","كَانَ عِنْدَهَا"],["kane 3andna","كَانَ عِنْدَنَا"],["kane 3andkoum","كَانَ عِنْدَكُمْ"],["kane 3andhoum","كَانَ عِنْدَهُمْ"]],present:[["3andi","عِنْدِي"],["3andek","عِنْدَكْ"],["3andek","عِنْدَكْ"],["3andou","عِنْدُو"],["3andha","عِنْدَهَا"],["3andna","عِنْدَنَا"],["3andkoum","عِنْدَكُمْ"],["3andhoum","عِنْدَهُمْ"]],future:[["nkoun 3andi","نَكُونْ عِنْدِي"],["tkoun 3andek","تَكُونْ عِنْدَكْ"],["tkouni 3andek","تَكُونِي عِنْدَكْ"],["ykoun 3andou","يَكُونْ عِنْدُو"],["tkoun 3andha","تَكُونْ عِنْدَهَا"],["nkounou 3andna","نَكُونُوا عِنْدَنَا"],["tkounou 3andkoum","تَكُونُوا عِنْدَكُمْ"],["ykounou 3andhoum","يَكُونُوا عِنْدَهُمْ"]]},
];
const GRAMMAR=[
{t:"Négation",d:"ma se place avant le verbe et ch après.",e:[["Ma-nefhem-ch.","Je ne comprends pas."],["Ma-fhemt-ch.","Je n’ai pas compris."]]},
{t:"État et action en cours",d:"ra- s’accorde avec la personne : rani, rak, raki, rah, rahi, rana, rakoum, rahoum.",e:[["Rani nakhdem.","Je travaille ou je suis en train de travailler."],["Khoya rah yekhdem.","Mon frère travaille."]]},
{t:"Avoir",d:"3and- + suffixe : 3andi, 3andek, 3andou, 3andha, 3andna, 3andkoum, 3andhoum.",e:[["3andi wahed tomobil jdid.","J’ai une voiture neuve."],["3andek l-waqt?","As-tu le temps ?"]]},
{t:"Possession",d:"Le suffixe se fixe au nom : -i, -ek, -ou, -ha, -na, -koum, -houm.",e:[["dari","ma maison"],["darek","ta maison"],["darha","sa maison"]]},
{t:"Questions",d:"wach : quoi ; shkoon : qui ; ween : où ; wuqtaash : quand ; wa'laah : pourquoi ; keefaash : comment ; sh-Haal : combien.",e:[["Wassmek?","Comment t’appelles-tu ?"],["WEEN RAHI DAR?","Où est la maison ?"]]},
{t:"Genre et accord",d:"Beaucoup d’adjectifs ont une forme masculine et une forme féminine.",e:[["mli7 / mli7a","bon / bonne"],["kbir / kbira","grand / grande"],["El-mekla mli7a.","La nourriture est bonne."]]},
];
const VERBS=[
{label:"parler",inf:"hder",ar:"هدر",past:["hdart","hdart","hdarti","hder","hedrat","hderna","hdertu","hedru"],present:["nhder","thder","thderi","yhder","thder","nhderu","thderu","yhderu"]},
{label:"manger",inf:"nakoul",ar:"ناكل",past:["klit","klit","kliti","kal","kalat","klina","klitu","kalu"],present:["nakoul","takoul","takouli","yakoul","takoul","nakoulou","takoulou","yakoulou"]},
{label:"travailler",inf:"khedem",ar:"خدم",past:["khedmet","khedmet","khedmeti","khedem","khedmat","khedemna","khedemtu","khedmu"],present:["nakhdem","takhdem","takhdemi","ykhdem","takhdem","nakhdemu","takhdemu","ykhdemu"]},
{label:"aller",inf:"ra7",ar:"روح",past:["ra7t","ra7t","ra7ti","ra7","ra7at","ra7na","ra7tu","ra7u"],present:["nro7","tro7","tro7i","yro7","tro7","nro7u","tro7u","yro7u"]},
{label:"faire",inf:"dir",ar:"دير",past:["dert","dert","derti","dar","daret","derna","dertu","daru"],present:["ndir","tdir","tdiri","ydir","tdir","ndirou","tdirou","ydirou"]},
{label:"être",inf:"kane",ar:"كان",past:["kount","kount","kounti","kane","kanet","kounna","kountou","kanou"],present:["rani","rak","raki","rah","rahi","rana","rakoum","rahoum"],future:["nkoun","tkoun","tkouni","ykoun","tkoun","nkounou","tkounou","ykounou"]},
{label:"avoir",inf:"3and",ar:"عند",past:["kane 3andi","kane 3andek","kane 3andek","kane 3andou","kane 3andha","kane 3andna","kane 3andkoum","kane 3andhoum"],present:["3andi","3andek","3andek","3andou","3andha","3andna","3andkoum","3andhoum"],future:["nkoun 3andi","tkoun 3andek","tkouni 3andek","ykoun 3andou","tkoun 3andha","nkounou 3andna","tkounou 3andkoum","ykounou 3andhoum"]},
{label:"dire",inf:"n9oul",ar:"نقول",past:["9olt","9olt","9olti","9al","9alet","9olna","9oltou","9alou"],present:["n9oul","t9oul","t9ouli","y9oul","t9oul","n9oulou","t9oulou","y9oulou"]},
{label:"venir",inf:"nji",ar:"نجي",past:["jit","jit","jiti","ja","jat","jina","jitou","jaou"],present:["nji","tji","tji","yji","tji","njiw","tjiw","yjiw"]},
];
function TabIcon({tab}){
const props={width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor"};
if(tab==="lessons")return React.createElement("svg",Object.assign({},(props),{"aria-hidden":"true","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round"}),React.createElement("path",{"d":"M3 5.5A2.5 2.5 0 0 1 5.5 3H11v16H5.5A2.5 2.5 0 0 0 3 21.5z"}),React.createElement("path",{"d":"M21 5.5A2.5 2.5 0 0 0 18.5 3H13v16h5.5a2.5 2.5 0 0 1 2.5 2.5z"}));
if(tab==="review")return React.createElement("svg",Object.assign({},(props),{"aria-hidden":"true","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round"}),React.createElement("path",{"d":"M20 7v5h-5"}),React.createElement("path",{"d":"M4 17v-5h5"}),React.createElement("path",{"d":"M6.1 8a7 7 0 0 1 11.8-1L20 12M4 12l2.1 5a7 7 0 0 0 11.8-1"}));
if(tab==="alphabet")return React.createElement("svg",Object.assign({},(props),{"aria-hidden":"true","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round"}),React.createElement("path",{"d":"M5 19 12 4l7 15M8 14h8"}),React.createElement("path",{"d":"M4 22h16"}));
if(tab==="grammar")return React.createElement("svg",Object.assign({},(props),{"aria-hidden":"true","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round"}),React.createElement("path",{"d":"M4 6h16M4 11h11M4 16h16M4 21h8"}),React.createElement("circle",{"cx":"19","cy":"11","r":"1"}));
return React.createElement("svg",Object.assign({},(props),{"aria-hidden":"true","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round"}),React.createElement("rect",{"x":"3","y":"4","width":"18","height":"16","rx":"2"}),React.createElement("path",{"d":"M3 10h18M9 4v16"}));
}
function TabBar({tab,onChange}){
return(
React.createElement("nav",{"aria-label":"Navigation principale","style":({height:"calc(5rem + env(safe-area-inset-bottom))",paddingBottom:"env(safe-area-inset-bottom)"}),"className":"fixed bottom-0 inset-x-0 z-40 rounded-t-3xl border-t-2 border-stone-200 bg-white"},React.createElement("div",{"className":"max-w-2xl mx-auto grid h-full grid-cols-5 gap-1 px-2 pt-2"},(TABS.map(([id,label])=>(
React.createElement("button",{"key":(id),"type":"button","onClick":(()=>onChange(id)),"aria-current":(tab===id?"page":undefined),"style":({minHeight:"3.5rem"}),"className":("flex flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-xs leading-4 font-extrabold "+(tab===id?"bg-[#ddf4ff] text-[#1499d6]":"bg-white text-stone-500"))},React.createElement(TabIcon,{"tab":(id)}),React.createElement("span",null,(label)))
)))))
);
}
function ReviewHome({progress,go}){
const s=progress||{};
const due=dueCards(s).length;
const practice=practiceStats(s.practice);
const strong=Object.values(s.cards||{}).filter(c=>c.box>=3).length;
return(
React.createElement("main",{"className":"max-w-xl mx-auto px-4 pb-10"},React.createElement("header",{"className":"py-5"},React.createElement("h1",{"className":"text-2xl font-extrabold"},"Révisions"),React.createElement("p",{"className":"text-sm text-stone-500"},"Basé sur un système de révisions espacées : les fiches difficiles reviennent plus souvent, les fiches bien maîtrisées plus rarement.")),React.createElement("div",{"className":"grid grid-cols-3 gap-2 mb-5 text-center"},React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(due)),React.createElement("div",{"className":"text-xs text-stone-500"},"à revoir")),React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(strong)),React.createElement("div",{"className":"text-xs text-stone-500"},"acquises")),React.createElement("div",{"className":"rounded-2xl bg-stone-100 p-3"},React.createElement("div",{"className":"text-xl font-extrabold"},(practice.streak)),React.createElement("div",{"className":"text-xs text-stone-500"},"jours de suite"))),React.createElement("button",{"disabled":(!due),"onClick":(()=>go({type:"lesson",lesson:-1,mode:"review"})),"className":("w-full rounded-2xl border-2 border-b-4 p-4 text-lg font-extrabold "+(due?"bg-[#ddf4ff] border-[#84d8ff] text-[#1499d6]":"bg-stone-100 border-stone-200 text-stone-400"))},(due?"Commencer la révision":"Aucune fiche due aujourd’hui")),React.createElement("section",{"className":"mt-6 rounded-2xl border-2 border-stone-200 p-4"},React.createElement("h2",{"className":"font-extrabold mb-2"},"Comment ça marche ?"),React.createElement("p",{"className":"text-sm text-stone-600"},"Chaque réponse ajuste le prochain rappel. Les fiches difficiles reviennent plus souvent, les fiches acquises plus tard.")))
);
}
function topicOptions(correct,pool,seed){
const key=o=>textKey(o.t);
const distractors=[];
for(let step=1;step<pool.length&&distractors.length<2;step++){
const candidate=pool[(seed+step)%pool.length];
if(key(candidate)===key(correct)||distractors.some(o=>key(o)===key(candidate)))continue;
distractors.push({...candidate,v:false});
}
const options=[{...correct,v:true},...distractors];
const shift=options.length?seed%options.length:0;
return options.slice(shift).concat(options.slice(0,shift));
}
function grammarExercises(){
const items=DEVELOP_GRAMMAR.flatMap((g,gi)=>g.e.map((e,ei)=>({id:`gram-${gi}-${ei}`,topic:g.t,darija:e[0],ar:e[1],fr:e[2]})));
return items.map((item,i)=>{
const toDarija=i%2===1;
const correct=toDarija?{t:item.darija,ar:item.ar}:{t:item.fr,ar:""};
const pool=items.map(other=>toDarija?{t:other.darija,ar:other.ar}:{t:other.fr,ar:""});
return{id:item.id,topic:item.topic,prompt:toDarija?"Comment dit-on en darija ?":"Que signifie cette phrase ?",text:toDarija?item.fr:item.darija,ar:toDarija?"":item.ar,options:topicOptions(correct,pool,i)};
});
}
function topicVerbForms(verb,tense){
const base=verb[tense]||verb.present;
return tense==="future"&&!verb.future?base.map(x=>["douk "+x[0],"دوك "+x[1]]):base;
}
function conjugationExercises(){
const exs=[];
DEVELOP_VERBS.forEach((verb,vi)=>TENSES.forEach(([tense,tenseLabel],ti)=>{
const person=(vi+ti)%PRONOUNS.length;
const form=topicVerbForms(verb,tense)[person];
const correct={t:form[0],ar:form[1]};
const pool=DEVELOP_VERBS.filter(v=>v!==verb).map(v=>{
const f=topicVerbForms(v,tense)[person];
return{t:f[0],ar:f[1]};
});
exs.push({id:`conj-${verb.inf}-${tense}-${person}`,topic:`${verb.label} · ${tenseLabel}`,prompt:`Quelle forme de « ${verb.label} » au ${tenseLabel.toLowerCase()} pour « ${PRONOUNS[person]} » ?`,text:`${verb.inf} / ${verb.ar}`,ar:"",options:topicOptions(correct,pool,vi+ti)});
}));
return exs;
}
function TopicExercises({kind,onExit}){
const exs=useMemo(()=>kind==="grammar"?grammarExercises():conjugationExercises(),[kind]);
const [idx,setIdx]=useState(0);
const [picked,setPicked]=useState(null);
const [goodCount,setGoodCount]=useState(0);
const [done,setDone]=useState(false);
const ex=exs[idx];
function choose(i){
if(picked!==null)return;
setPicked(i);
if(ex.options[i].v)setGoodCount(g=>g+1);
}
function next(){
setPicked(null);
if(idx+1>=exs.length)setDone(true);else setIdx(idx+1);
}
function restart(){setIdx(0);setPicked(null);setGoodCount(0);setDone(false);}
if(!exs.length)return(
React.createElement("div",{"className":"max-w-xl mx-auto p-8 text-center"},React.createElement("p",{"className":"text-lg text-stone-500 mb-6"},"Aucun exercice disponible."),React.createElement("button",{onClick:onExit,className:"rounded-2xl bg-[#58CC02] text-white font-extrabold px-8 py-3"},"Retour"))
);
if(done){
const acc=Math.round((goodCount/exs.length)*100);
return(
React.createElement("div",{"data-topic-exercises":kind,"data-exercise-done":"true","className":"max-w-xl mx-auto p-6 pt-16 text-center"},React.createElement("div",{"className":"text-7xl mb-4"},(acc>=70?"🎉":"💪")),React.createElement("h2",{"className":"text-3xl font-extrabold mb-2"},"Exercices terminés !"),React.createElement("p",{"className":"text-lg text-stone-500 mb-6"},(goodCount)," / ",(exs.length)," réponses justes (",(acc),"%)"),React.createElement("button",{type:"button",onClick:restart,className:"w-full rounded-2xl bg-[#1cb0f6] text-white font-extrabold py-4 mb-3"},"Recommencer"),React.createElement("button",{type:"button",onClick:onExit,className:"w-full rounded-2xl bg-[#58CC02] text-white font-extrabold py-4"},"Retour"))
);
}
const correct=ex.options.find(o=>o.v);
const isPick=picked!==null;
return(
React.createElement("div",{"data-topic-exercises":kind,"data-exercise-id":ex.id,"data-exercise-step":idx+1,"className":"max-w-xl mx-auto px-4 pb-10"},React.createElement("div",{"className":"flex items-center gap-4 py-4"},React.createElement("button",{type:"button",onClick:onExit,"aria-label":"Fermer les exercices",className:"text-2xl text-stone-400"},"✕"),React.createElement(ProgressBar,{v:(idx+(isPick?1:0))/exs.length})),React.createElement("p",{"className":"text-sm font-bold uppercase text-stone-400 mb-2"},(kind==="grammar"?"Grammaire":"Conjugaison")," · ",(idx+1)," / ",(exs.length)),React.createElement("p",{"className":"text-sm text-stone-500 mb-2"},(ex.topic)),React.createElement("h2",{"className":"text-2xl font-extrabold mb-4"},(ex.prompt)),React.createElement("div",{"className":"rounded-2xl bg-stone-50 p-4 mb-5"},React.createElement("div",{"className":"text-xl font-extrabold"},(ex.text)),(ex.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-2xl font-bold text-stone-500 mt-2"},(ex.ar)))),React.createElement("div",{"className":"grid gap-3"},(ex.options.map((o,i)=>{
const cls=!isPick?"bg-white border-stone-300 shadow-[0_4px_0_#e5e5e5]":o.v?"bg-[#e5f4dd] border-[#58CC02] text-[#58a700] shadow-none":i===picked?"bg-[#ffdfe0] border-[#ff4b4b] text-[#ff4b4b] shadow-none":"bg-white border-stone-200 text-stone-400 shadow-none";
return React.createElement("button",{key:i,"data-exercise-option":i,type:"button",disabled:isPick,onClick:()=>choose(i),className:("flex items-center gap-3 rounded-2xl border-2 p-4 text-lg font-bold border-b-4 text-start "+cls)},React.createElement("span",{"className":"w-8 h-8 rounded-xl border-2 border-stone-200 grid place-items-center text-sm text-stone-400 shrink-0"},(i+1)),React.createElement("div",{"className":"grow"},React.createElement("div",null,(o.t)),(o.ar&&React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-base font-bold text-stone-500 mt-0.5"},(o.ar)))));
}))),(picked!==null&&React.createElement("div",{"data-exercise-feedback":"true","role":"status",className:("mt-4 p-4 rounded-2xl font-bold "+(ex.options[picked].v?"bg-[#e5f4dd] text-[#58a700]":"bg-[#ffdfe0] text-[#ff4b4b]"))},React.createElement("p",null,(ex.options[picked].v?"Bonne réponse !":"Réponse incorrecte.")),React.createElement("p",{"className":"mt-1"},"Bonne réponse : ",(correct.t)),(correct.ar&&React.createElement("p",{"dir":"rtl","lang":"ar","className":"text-xl mt-1"},(correct.ar))))),(picked!==null&&React.createElement("button",{type:"button",onClick:next,className:"mt-5 w-full rounded-2xl bg-[#58CC02] text-white font-extrabold uppercase tracking-wide py-4 text-lg"},"Continuer")))
);
}
function TopicTab({kind,children}){
const [exercising,setExercising]=useState(false);
if(exercising)return React.createElement(TopicExercises,{kind,onExit:()=>setExercising(false)});
return React.createElement(React.Fragment,null,React.createElement("div",{className:"max-w-2xl mx-auto px-4 pt-4"},React.createElement("button",{type:"button",onClick:()=>setExercising(true),"aria-label":kind==="grammar"?"Ouvrir les exercices de grammaire":"Ouvrir les exercices de conjugaison",className:"w-full rounded-2xl bg-[#58CC02] text-white font-extrabold uppercase tracking-wide py-4 shadow-[0_5px_0_#46a302]"},"Exercices version develop")),children);
}
function GrammarExample({darija,french}){
const sample=GRAMMAR_OMNIVOICE_AUDIO[darija];
const available=sample&&sample.validated&&sample.src;
return(
React.createElement("div",{"className":"rounded-xl bg-stone-50 p-3 flex items-center justify-between gap-3"},React.createElement("div",null,React.createElement("div",{"className":"font-extrabold"},(darija)),React.createElement("div",{"dir":"rtl","lang":"ar","className":"text-lg font-bold text-stone-600 mt-1"},(sample?sample.tts:"")),React.createElement("div",{"className":"text-sm text-stone-500"},(french))),available?React.createElement("button",{"type":"button","onClick":(()=>playGrammar(darija)),"className":"rounded-xl border-2 border-stone-200 bg-white p-3 text-xl","aria-label":("Écouter "+darija),"data-grammar-audio":(darija),"style":({minWidth:"44px",minHeight:"44px"})},"🔊"):sample?React.createElement("span",{"className":"text-xs text-stone-400","data-grammar-pending":(darija)},"En validation"):null)
);
}
function Grammar(){
return(
React.createElement("main",{"className":"max-w-2xl mx-auto px-4 pb-10"},React.createElement("header",{"className":"py-5"},React.createElement("h1",{"className":"text-2xl font-extrabold"},"Grammaire de base"),React.createElement("p",{"className":"text-sm text-stone-500"},"Repères essentiels en arabe algérien translittéré.")),React.createElement("div",{"className":"grid gap-4"},(GRAMMAR.map(g=>(
React.createElement("section",{"key":(g.t),"className":"rounded-2xl border-2 border-stone-200 p-4"},React.createElement("h2",{"className":"text-lg font-extrabold mb-2"},(g.t)),React.createElement("p",{"className":"text-sm text-stone-600 mb-3"},(g.d)),React.createElement("div",{"className":"grid gap-2"},(g.e.map(([darija,french])=>(
React.createElement(GrammarExample,{"key":(darija),"darija":(darija),"french":(french)})
)))))
)))),React.createElement("a",{"href":"./grammar-test.html","className":"mt-5 block rounded-2xl border-2 border-[#84d8ff] bg-[#ddf4ff] p-3 text-center text-sm font-extrabold text-[#1499d6]"},"Bilan et nouvelle écoute OmniVoice"),React.createElement("p",{"className":"mt-5 text-xs text-stone-400"},"Repères simplifiés. Les formes varient selon les régions ; les entrées marquées « à valider » dans les leçons restent à confirmer par un locuteur algérien."))
);
}
function ConjugationForm({pronoun,form,feminine}){
const sample=CONJUGATION_OMNIVOICE_AUDIO[form];
const available=sample&&sample.src;
const validated=sample&&sample.validated;
return(
React.createElement("div",{"className":"flex items-center justify-between gap-4 px-4 py-3 border-b border-stone-100 last:border-b-0"},React.createElement("span",{"className":"shrink-0 text-sm text-stone-500"},(pronoun)),React.createElement("div",{"className":"flex min-w-0 items-center justify-end gap-2"},React.createElement("div",{"className":"min-w-0 text-end"},React.createElement("span",{"className":"block text-lg font-extrabold","data-feminine-form":feminine?pronoun:undefined},(form)),React.createElement("span",{"dir":"rtl","lang":"ar-DZ","className":"mt-1 block text-xl text-stone-600","data-conjugation-arabic":(form)},sample?sample.tts:"")),available?React.createElement("button",{"type":"button","onClick":(()=>playConjugation(form)),"className":"shrink-0 rounded-xl border-2 bg-white p-2 text-lg","aria-label":("Écouter "+form+(validated?"":" (audio à valider)")),"title":validated?"Audio validé":"Audio à valider","data-conjugation-audio":(form),"data-validation-status":validated?"valid":"pending","style":({minWidth:"44px",minHeight:"44px",borderColor:validated?"#a5ed6a":"#ffc7a8"})},"🔊"):sample?React.createElement("span",{"className":"text-xs text-stone-400","data-conjugation-pending":(form)},"Audio en cours"):null))
);
}
function Conjugation(){
const [verbIndex,setVerbIndex]=useState(0);
const [tense,setTense]=useState("present");
const verb=VERBS[verbIndex];
const baseForms=verb[tense]||verb.present;
const forms=tense==="future"?baseForms.map(x=>"douk "+x):baseForms;
return(
React.createElement("main",{"className":"max-w-2xl mx-auto px-4 pb-10"},React.createElement("header",{"className":"py-5"},React.createElement("h1",{"className":"text-2xl font-extrabold"},"Conjugaison de base"),React.createElement("p",{"className":"text-sm text-stone-500"},"Passé, présent et futur : sept verbes d’action, être et avoir.")),React.createElement("a",{"href":"./conjugation-test.html","className":"mb-5 block rounded-2xl border-2 border-[#84d8ff] bg-[#ddf4ff] p-3 text-center text-sm font-extrabold text-[#1499d6]"},"Page de test et bilan audio OmniVoice"),React.createElement("section",{"className":"mb-5 rounded-2xl bg-stone-50 p-4"},React.createElement("p",{"className":"text-sm text-stone-600"},"Présent et futur partagent l’inaccompli pour les verbes d’action. Dans cet onglet, le futur est écrit avec douk (دوك) devant le verbe : douk nakoul (دوك ناكل), douk takoul (دوك تاكل). Les variantes râyeh (رايح), ghadi (غادي) et ra7 (رح) existent également ; ghadi est notamment utilisée dans l’Ouest. Ghedwa (غدوة) précise « demain »."),React.createElement("p",{"className":"mt-2 text-sm text-stone-600"},"Faire utilise dir à l’inaccompli et dar à l’accompli. Tdir peut aussi être prononcé ddir selon les régions."),React.createElement("p",{"className":"mt-2 text-sm text-stone-600"},"Imparfait : kane conjugué + verbe à l’inaccompli. Être utilise kane au passé et koun au futur. Avoir place kane au passé, ou koun conjugué au futur, devant 3and conjugué."),React.createElement("p",{"className":"mt-3 text-xs text-stone-400"},"Formes simplifiées en translittération et en arabe. Variantes régionales possibles ; transcriptions OmniVoice validées par l’utilisateur, sans validation linguistique supplémentaire."),React.createElement("p",{"className":"mt-2 text-xs text-stone-500"},"Audio OmniVoice : bouton vert = validé, bouton orange = à valider. Les 135 audios de Conjugaison non régénérés sont validés ; les 14 audios manger et les 40 audios dire et venir sont à écouter.")),React.createElement("label",{"className":"block mb-4 text-sm font-extrabold","htmlFor":"verb-select"},"Verbe"),React.createElement("select",{"id":"verb-select","value":(verbIndex),"onChange":(e=>setVerbIndex(Number(e.target.value))),"className":"w-full mb-4 rounded-2xl border-2 border-stone-300 bg-white p-3 outline-none focus:border-[#1cb0f6]"},(VERBS.map((v,i)=>React.createElement("option",{"key":(v.inf),"value":(i)},(v.label)," · ",(v.inf))))),React.createElement("div",{"className":"grid grid-cols-3 gap-2 mb-5","role":"group","aria-label":"Temps"},(TENSES.map(([id,label])=>(
React.createElement("button",{"key":(id),"type":"button","onClick":(()=>setTense(id)),"aria-pressed":(tense===id),"className":("rounded-xl border-2 p-3 font-extrabold "+(tense===id?"bg-[#ddf4ff] border-[#1cb0f6] text-[#1499d6]":"border-stone-200 text-stone-500"))},(label))
)))),React.createElement("section",{"className":"rounded-2xl border-2 border-stone-200 overflow-hidden"},React.createElement("div",{"className":"bg-stone-50 p-4 border-b-2 border-stone-200"},React.createElement("span",{"dir":"rtl","lang":"ar","className":"text-2xl font-extrabold ml-2"},(verb.ar)),React.createElement("span",{"className":"font-extrabold"},(verb.inf)),React.createElement("span",{"className":"text-sm text-stone-500"}," · ",(verb.label))),React.createElement("div",null,(PRONOUNS.map((pronoun,i)=>(
React.createElement(ConjugationForm,{"key":(pronoun),"pronoun":(pronoun),"form":(forms[i])})
))))),React.createElement("section",{"className":"mt-5 rounded-2xl border-2 border-stone-200 overflow-hidden","data-feminine-forms":true},React.createElement("div",{"className":"bg-stone-50 p-4 border-b-2 border-stone-200"},React.createElement("h2",{"className":"text-lg font-extrabold"},"Formes au féminin")),React.createElement("div",null,([[2,"tu (f.)"],[4,"elle"],[7,"elles"]].map(([index,pronoun])=>(
React.createElement(ConjugationForm,{"key":(pronoun),"pronoun":(pronoun),"form":(forms[index]),"feminine":true})
)))),React.createElement("p",{"className":"bg-stone-50 px-4 py-3 text-xs text-stone-500"},"Je, nous et vous utilisent la même forme verbale qu’au masculin. La forme de « elles » est identique à celle de « ils ».")))
);
}
function App(){
const [tab,setTab]=useState("lessons");
const [view,setView]=useState({type:"home"});
const [progress,setProgress]=useState(loadS);
const [dismissedStreakDay,setDismissedStreakDay]=useState(null);
const [notificationPermission,setNotificationPermission]=useState(()=>window.Notification?(window.Notification.permission||"default"):"unsupported");
async function enableDailyNotifications(){
if(!window.Notification){setNotificationPermission("unsupported");return;}
try{
const permission=await window.Notification.requestPermission();
setNotificationPermission(permission||"denied");
}catch(e){setNotificationPermission("error");}
}
function refreshProgress(){setProgress(loadS());}
function changeTab(next){
setTab(next);
setView({type:"home"});
refreshProgress();
}
function exitToHome(){
refreshProgress();
setView({type:"home"});
}
useEffect(()=>{
window.addEventListener("storage",refreshProgress);
window.addEventListener("focus",refreshProgress);
return()=>{
window.removeEventListener("storage",refreshProgress);
window.removeEventListener("focus",refreshProgress);
};
},[]);
const streakDay=practiceDayKey();
const streakAttention=streakAttentionNeeded(progress);
const showStreakReminder=streakAttention&&dismissedStreakDay!==streakDay;
const streakDays=practiceStats(progress.practice).streak;
const nextLesson=pathInfo(progress).nextLesson;
function closeStreakReminder(){setDismissedStreakDay(streakDay);}
function openStreakReminder(){setDismissedStreakDay(null);}
function startStreakLesson(){
setDismissedStreakDay(streakDay);
setTab("lessons");
setView({type:"lesson",lesson:nextLesson,mode:"lesson"});
}
useEffect(()=>{
if(notificationPermission!=="granted"||!window.Notification)return;
let timer=null;
let disposed=false;
function openLesson(notification){
const latest=loadS();
try{window.focus();}catch(e){}
refreshProgress();
setDismissedStreakDay(practiceDayKey());
setTab("lessons");
setView({type:"lesson",lesson:pathInfo(latest).nextLesson,mode:"lesson"});
notification.close();
}
function showDailyNotification(){
if(disposed||window.Notification.permission!=="granted")return;
const now=new Date();
if(now.getHours()<DAILY_NOTIFICATION_HOUR)return;
const latest=loadS();
if(!streakAttentionNeeded(latest))return;
const key=practiceDayKey(now);
if(dailyNotificationSent(key))return;
const stats=practiceStats(latest.practice);
const lessonNumber=pathInfo(latest).nextLesson+1;
let notification;
try{
notification=new window.Notification(`Ta série de ${stats.streak} jour${stats.streak===1?"":"s"} est en danger !`,{
body:`Ta leçon ${lessonNumber} t’attend. Ouvre darjalingo pour la faire et continuer ta série.`,
icon:"./assets/icon-192.png",
tag:"darjalingo-lecon-quotidienne"
});
}catch(e){return;}
markDailyNotificationSent(key);
notification.onclick=()=>openLesson(notification);
}
function scheduleNextNotification(){
if(disposed)return;
const now=new Date();
const next=new Date(now);
next.setHours(DAILY_NOTIFICATION_HOUR,0,0,0);
if(next.getTime()<=now.getTime())next.setDate(next.getDate()+1);
timer=setTimeout(()=>{showDailyNotification();scheduleNextNotification();},next.getTime()-now.getTime());
}
showDailyNotification();
scheduleNextNotification();
window.addEventListener("focus",showDailyNotification);
document.addEventListener("visibilitychange",showDailyNotification);
return()=>{
disposed=true;
if(timer!==null)clearTimeout(timer);
window.removeEventListener("focus",showDailyNotification);
document.removeEventListener("visibilitychange",showDailyNotification);
};
},[notificationPermission]);
let page;
if(view.type==="lesson")page=React.createElement(Lesson,{"key":(view.lesson+"-"+view.mode+"-"+(view.unit||"")),"lessonIdx":(view.lesson),"mode":(view.mode),"unit":(view.unit),"onExit":(exitToHome)});
else if(view.type==="list")page=React.createElement(WordList,{"unit":(view.unit),"onExit":(exitToHome)});
else if(tab==="lessons")page=React.createElement(Path,{"go":(setView),"progress":(progress),"onStreakReminder":(openStreakReminder),"notificationPermission":(notificationPermission),"onEnableNotifications":(enableDailyNotifications)});
else if(tab==="review")page=React.createElement(ReviewHome,{"progress":(progress),"go":(setView)});
else if(tab==="alphabet")page=React.createElement(Alphabet,{"onExit":(()=>changeTab("lessons"))});
else if(tab==="grammar")page=React.createElement(TopicTab,{kind:"grammar"},React.createElement(Grammar,null));
else page=React.createElement(TopicTab,{kind:"conjugation"},React.createElement(Conjugation,null));
return React.createElement("div",{"className":"min-h-screen bg-white text-stone-900","style":({paddingBottom:"calc(7rem + env(safe-area-inset-bottom))"})},(page),React.createElement(TabBar,{"tab":(tab),"onChange":(changeTab)}),(showStreakReminder&&React.createElement(StreakReminder,{"days":(streakDays),"lessonNumber":(nextLesson+1),"onClose":(closeStreakReminder),"onStart":(startStreakLesson)})));
}
preact.render(React.createElement(App),document.getElementById('root'));
};