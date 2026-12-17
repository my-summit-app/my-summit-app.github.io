{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TMICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5"/></svg>';
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtD=d=>d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
const fmtDY=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const fmtT=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit'});
const st=lb=>{const s=Math.floor(lb/14+1e-9);const r=Math.round((lb-s*14)*2)/2;return s+'st '+r+'lb'};
const num=n=>Math.round(n).toLocaleString('en-GB');
/* ---------- the friend's plan (c-plan in their own data; never in the code) ----------
   Until the Summit builder exists (stage 3), DEFPLAN is a neutral sample. Weights are stored in lb internally. */
const DEFPLAN={name:'',summit:'',why:'',units:'st',heightCm:175,start:{date:'2026-12-17',lb:196},goal:{lb:182,date:'2027-06-01'},food:{kcal:2000,protein:120},
 moveDays:[1,3,5,6],window:[12,21],fast:null,treat:{day:6,t:'Takeaway night'},activities:[],steps:{move:7000,rest:5000},weighDay:1,run:{km0:2,goal:5},sleep:{now:24,goal:23}};
const PLAN=()=>{const p=(typeof E!=='undefined'&&E['c-plan'])||{};return {...DEFPLAN,...p,run:{...DEFPLAN.run,...(p.run||{})},sleep:p.sleep===null?null:{...DEFPLAN.sleep,...(p.sleep||{})},start:{...DEFPLAN.start,...(p.start||{})},goal:{...DEFPLAN.goal,...(p.goal||{})},food:{...DEFPLAN.food,...(p.food||{})}}};
const RUN0=()=>({date:PLAN().start.date,km:PLAN().run.km0});
const RUNG=()=>PLAN().run.goal, RK=()=>(+RUNG()).toString()+'k';
/* Bedtime ladder: from their current bedtime to their goal in half-hour steps. */
const SLEEPL=()=>{const S=PLAN().sleep||DEFPLAN.sleep,L=[];for(let h=S.now;h>=S.goal-1e-9;h-=.5)L.push([hhT(h),Math.round((h-24)*60)]);return L.length?L:[[hhT(S.goal),0]]};
const DAYNAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MOVE=()=>PLAN().moveDays||[];
const FASTD=()=>PLAN().fast?PLAN().fast.day:-1, PREF=()=>FASTD()<0?-1:(FASTD()+6)%7, FH=()=>(PLAN().fast&&PLAN().fast.hours)||24;
const WIN=()=>PLAN().window||null, WS=()=>WIN()?WIN()[0]:12, WE=()=>WIN()?WIN()[1]:22;
const hhT=h=>{const H=Math.floor(h),m=Math.round((h-H)*60),hr=H%12||12;return hr+(m?':'+pad(m):'')+(H%24<12?'am':'pm')};
const TREAT=()=>PLAN().treat||null;
const ACTS=()=>PLAN().activities||[];
const actsOn=g=>ACTS().filter(a=>(a.days||[]).includes(g));
const logAct=g=>ACTS().find(a=>a.log&&(a.days||[]).includes(g));
const stepT=g=>isRunDay(g)?PLAN().steps.move:PLAN().steps.rest;
const GOAL=()=>PLAN().goal.lb, HEIGHT_M=()=>PLAN().heightCm/100, KCAL=()=>PLAN().food.kcal, PROT=()=>PLAN().food.protein;
const UNIT=()=>PLAN().units, KG=0.45359237;
const moveCount=P=>new Set([...(P.moveDays||[]),...(P.activities||[]).flatMap(x=>x.days||[])]).size;
function maintKcal(P,lb){const s=P.sex==='male'?5:P.sex==='female'?-161:-78,b=10*(lb||P.start.lb)*KG+6.25*P.heightCm-5*(P.age||40)+s,n=moveCount(P);
 return Math.round(b*(n>=5?1.55:n>=3?1.45:n>=1?1.375:1.2)/50)*50}
function estKcal(P){const m=maintKcal(P),wk=Math.max(1,(parse(P.goal.date)-dayDate())/(7*864e5)),d=(P.start.lb-P.goal.lb)/wk;
 const t=d>.2?m-Math.min(500,Math.max(250,d*500)):d<-.2?m+250:m;return Math.max(1200,Math.round(t/50)*50)}
const fmtW=lb=>{const u=UNIT();return u==='kg'?(lb*KG).toFixed(1)+' kg':u==='lb'?(Math.round(lb*2)/2)+' lb':st(lb)};
const fmtWd=d=>{d=Math.abs(d);return UNIT()==='kg'?(d*KG).toFixed(1)+' kg':(Math.round(d*2)/2)+' lb'};
/* A friend can have up to four summits; the first is the main one. Each is 'weight', 'run' (a distance) or 'steps' (milestones they tick off).
   goal.date is always the weight date, because the calorie maths uses it. Plans saved with one summit are read as a list of one. */
const MAXSUMS=4;
const changesWeight=P=>Math.abs(P.goal.lb-P.start.lb)>=1;
const oldKind=P=>P.summitKind||(/marathon|\brun|\b\d+ ?km?\b|parkrun/i.test(P.summit||'')?'run':changesWeight(P)||!P.summit?'weight':'steps');
const SUMS=(P=PLAN())=>P.summits&&P.summits.length?P.summits:[{name:P.summit||'',kind:oldKind(P),steps:P.summitSteps||[],date:P.goal.date,km:P.run.goal}];
const sName=(s,P=PLAN())=>s.name||(s.kind==='run'?s.km+'k run':s.kind==='weight'?fmtW(P.goal.lb):'My summit');
const wSum=(P=PLAN())=>SUMS(P).find(s=>s.kind==='weight');
const WDIR=()=>{const d=GOAL()-START().lb;return Math.abs(d)<1?0:Math.sign(d)};
const losing=()=>WDIR()<0;
const wHit=v=>WDIR()<0?curLb()<=v:WDIR()>0?curLb()>=v:false;
/* Weight flags: up to 5 evenly spaced, then the goal. None if they're holding steady. */
const MILES=()=>{const a=START().lb,b=GOAL(),u=UNIT(),out=[],dir=WDIR();if(!dir)return out;
 for(let i=1;i<=5;i++){let v=a+(b-a)*i/6;v=u==='kg'?Math.round(v*KG*2)/2/KG:Math.round(v);if((v-a)*dir>0&&(b-v)*dir>0&&!out.some(x=>Math.abs(x.lb-v)<.3))out.push({lb:v,n:fmtW(v)})}
 const w=wSum();out.push({lb:b,n:w?sName(w):fmtW(b)});return out};
const msDone=()=>(E['c-sum']&&E['c-sum'].done)||{};
function MSTEPS(s){const n=sName(s),L=(s.steps||[]).length?s.steps:[n];return [...new Set(L)].map(t=>({n:t,id:n+'|'+t}))}
/* One answer to "how far up the mountain?" for each summit. */
function summitState(s){const k=s.kind,nm=sName(s),cap=x=>Math.max(0,Math.min(1,x));
 if(k==='run'){const a=PLAN().run.km0,b=s.km,c=maxRun(),done=c>=b,seen=new Set(),flags=[];
  for(let i=1;i<=5;i++){const v=Math.round((a+(b-a)*i/6)*2)/2;if(v>a&&v<b&&!seen.has(v)){seen.add(v);flags.push({f:(v-a)/(b-a),n:v+' km',got:c>=v})}}
  flags.push({f:1,n:nm,got:done});
  return {k,nm,s,done,flags,f:done?1:cap((c-a)/(b-a)),now:c.toFixed(1)+' km',left:done?'Summit reached!':(Math.round((b-c)*10)/10)+' km to the summit',tab:'run'}}
 if(k==='steps'){const D=msDone(),L=MSTEPS(s),n=L.filter(m=>D[m.id]).length,done=n===L.length;
  return {k,nm,s,done,f:n/L.length,flags:L.map((m,i)=>({f:(i+1)/L.length,n:m.n,got:!!D[m.id]})),now:n+' of '+L.length,left:done?'Summit reached!':(L.length-n)+' step'+(L.length-n>1?'s':'')+' to the summit',tab:'today',go:'sumsteps'}}
 const a=START().lb,b=GOAL(),c=curLb(),dir=WDIR();
 if(!dir)return {k,nm,s,done:false,f:0,flags:[{f:1,n:nm,got:false}],now:fmtW(c),left:'Holding steady',tab:'weight'};
 const done=wHit(b);
 return {k,nm,s,done,f:done?1:cap((c-a)/(b-a)),flags:MILES().map(m=>({f:cap((m.lb-a)/(b-a)),n:m.n,got:wHit(m.lb)})),now:fmtW(c),left:done?'Summit reached!':fmtWd(c-b)+' to the summit',tab:'weight'}}
const SS_ALL=()=>SUMS().map(summitState);
let sumI=0;
const sumShown=()=>{const L=SUMS();return summitState(L[sumI]||L[sumI=0])};
/* The run ladder has its own line unless a run summit already reaches the top of it. */
const sideRun=()=>tabOn('run')&&!SUMS().some(s=>s.kind==='run'&&s.km>=RUNG());
/* The training tab (id 'abs') takes its name and contents from the plan. The ab-roller programme is opt-in. */
const trainName=P=>{if(P.train&&P.train.name)return P.train.name;const s=(P.activities||[]).map(x=>x.t).join(' ');
 return /strength|weights|lift|upper body|lower body/i.test(s)?'Strength':/pilates|\bcore\b|\babs\b/i.test(s)?'Core':'Training'};
const hasRoller=()=>!!(PLAN().train&&PLAN().train.roller);
const tabLabel=(id,P)=>id==='abs'?trainName(P||PLAN()):TABS.find(t=>t[0]===id)[1];
function sessWeek(){const ws=weekStart(),td=today();let n=0,m=0;
 for(let i=0;i<7;i++){const d=addDays(ws,i),k=ymd(d);actsOn(d.getDay()).forEach(x=>{m++;if(k<=td&&dayT(k).includes('act-'+x.id))n++})}
 return {n,m}}
/* Weight inputs follow the unit: stone + pounds, or one box for kg or lb. */
function wInputs(pre){const u=UNIT(),a=$(pre+'st'),b=$(pre+'lb'),o=$(pre+'one');if(!a)return;a.parentNode.classList.toggle('hide',u!=='st');b.parentNode.classList.toggle('hide',u!=='st');o.parentNode.classList.toggle('hide',u==='st');o.parentNode.firstChild.textContent=(pre==='s'?'Start ':'')+(u==='kg'?'kg':'lb');o.step=u==='kg'?'0.1':'0.5'}
function wRead(pre){const u=UNIT();if(u==='st'){const s=+$(pre+'st').value;return s?s*14+(+$(pre+'lb').value||0):0}const v=+$(pre+'one').value;return v?(u==='kg'?v/KG:v):0}
function wFill(pre,lb){$(pre+'st').value=Math.floor(lb/14);$(pre+'lb').value=Math.round(lb%14*2)/2;$(pre+'one').value=UNIT()==='kg'?(lb*KG).toFixed(1):Math.round(lb*2)/2}
const LEVELS=[
 {n:'Wall stop, knees',h:'Kneel facing a wall about an arm and a half away. Roll until the wheel taps the wall, come back. 3 × 8.',r:'3 × 8'},
 {n:'Full knee rollout',h:'On your knees, no wall: roll as far as you can with a flat back. 3 × 10.',r:'3 × 10'},
 {n:'Knee rollout with pause',h:'Hold 2 seconds at the far point. 3 × 8.',r:'3 × 8'},
 {n:'Slow knee rollouts',h:'3 seconds out, 3 seconds back. 3 × 12.',r:'3 × 12'},
 {n:'Standing to the wall',h:'Standing, feet wide, wheel stops at a wall close to your feet. Each week move a few centimetres further away. 3 × 5.',r:'3 × 5'},
 {n:'Standing negatives',h:'Roll out standing as far as you can, lower to your knees, roll back on your knees. 3 × 4.',r:'3 × 4'},
 {n:'Long wall rollout',h:'Wall far enough that you are nearly flat. 3 × 5.',r:'3 × 5'},
 {n:'One standing rollout',h:'Full standing rollout and back, no wall. One clean rep. The big one.',r:'1 clean rep'},
 {n:'Standing sets',h:'3 × 5 full standing rollouts.',r:'3 × 5'},
 {n:'The egg hop',h:'Roll out, lift and hop the wheel over a line of eggs and back without touching one. Start with plastic eggs.',r:'Clear the eggs',boss:1}
];
const LSTEPS=[
 ['3 × 4 to the wall','3 × 6','3 × 8','3 × 8, slow on the way back','3 × 8 slow, flat back on every rep'],
 ['3 × 10, nearly to the bottom','3 × 10, one rep each set all the way flat','3 × 10, last 3 reps of each set flat','3 × 10, every rep flat','3 × 10 flat, slow on the way back'],
 ['3 × 5 with the 2-second pause','3 × 6','3 × 7','3 × 8','3 × 8, flat back on every pause'],
 ['3 × 6 slow','3 × 8 slow','3 × 10 slow','3 × 12 slow','3 × 12 slow, no rushing the last reps'],
 ['3 × 3 to a wall close to your feet','3 × 5 at that wall','Move the wall a few cm: 3 × 5','Move it again: 3 × 5','3 × 5 at the furthest wall, back flat'],
 ['3 × 2 negatives','3 × 3','3 × 4','3 × 4, a little further out each rep','3 × 4, all the way to flat'],
 ['3 × 3 nearly flat','3 × 4','3 × 5','3 × 5 with a 1-second pause','3 × 5 with the pause, back flat'],
 ['Standing negative all the way to flat','From flat, roll back a few cm','From flat, roll halfway back','One full rep, no wall','One full rep again, cleanly'],
 ['2 full reps in a session','3 × 2','3 × 3','3 × 4','3 × 5'],
 ['Hop over one plastic egg','Three plastic eggs','A line of plastic eggs','One real egg (on a towel)','Clear a line of real eggs']
];
/* A level passes after AB_NEED clean sessions (one a day, each ticks the next step) AND at least AB_DAYS days on the level. */
const AB_NEED=5,AB_DAYS=7,AB_FROM='2026-12-15';
/* 1.3.4: weekly rule. Good days needed in a Mon-Sun week, per activity. Hit it and you move up the next Monday. */
const AB_WEEK={r:5,p:4,b:5},AB_START='2026-12-14';
LEVELS.forEach((l,i)=>l.st=LSTEPS[i]);
const LVNAMES=['Warming up','Getting going','Regular','Committed','Strong','Trail runner','Summit hunter','Iron core','Legend'];
const STEPL=[5000,6000,7000,8000,9000,10000];
const FASTL=[1,4,10,25,52];
const RGOALS=[['g1','Run your goal distance without stopping, three times'],['g2','Take part in an organised run, like a parkrun'],['g3','Run three times in one week'],['g4','Beat your best time over your goal distance'],['g5','Try a hill or interval session'],['g6','Run your goal distance plus 1 km']];
const FOODS=[];

/* ---------- storage: on this phone first, synced through your helper ---------- */
const LS='summitf',CFG='summitf-cfg',PEND='summitf-pend';
const rd=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let E=rd(LS)||{},cfg=rd(CFG)||{},pend=rd(PEND)||{set:{},del:[]};
const keepLocal=()=>{wr(LS,E);wr(PEND,pend)};
const syncOn=()=>!!(cfg.url&&cfg.token);
function setSync(t){const s=$('sync');if(s)s.textContent=t}
function put(k,v){if(v==null){delete E[k];delete pend.set[k];if(!pend.del.includes(k))pend.del.push(k)}else{E[k]=v;pend.set[k]=v;pend.del=pend.del.filter(x=>x!==k)};flushSoon()}
function save(k,v){put(k,v);keepLocal();render()}
async function api(path,opt={}){const r=await fetch(cfg.url.replace(/\/+$/,'')+path,{...opt,headers:{'Authorization':'Bearer '+cfg.token,'Content-Type':'application/json',...(opt.headers||{})}});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||('Error '+r.status)),{status:r.status});return j}
function applyRemote(remote){E={...remote};for(const k in pend.set)E[k]=pend.set[k];pend.del.forEach(k=>delete E[k]);keepLocal();render()}
let flushT=null,busy=false;
function flushSoon(){if(!syncOn())return;clearTimeout(flushT);flushT=setTimeout(flush,800)}
async function flush(){if(!syncOn()||busy)return;if(!Object.keys(pend.set).length&&!pend.del.length)return;busy=true;
 const sent=pend;pend={set:{},del:[]};wr(PEND,pend);
 try{const res=await api('/data',{method:'POST',body:JSON.stringify(sent)});applyRemote(res.entries||{});setSync('Synced across your devices')}
 catch(e){pend={set:{...sent.set,...pend.set},del:[...new Set([...sent.del,...pend.del])]};for(const k in pend.set)pend.del=pend.del.filter(x=>x!==k);wr(PEND,pend);setSync(e.status===401?'Sync token is wrong: check Settings':'Offline: saved on this phone, will sync later')}
 finally{busy=false;if(Object.keys(pend.set).length||pend.del.length)flushSoon()}}
async function pull(){if(!syncOn()){setSync('Saved on this phone · set up sync in Settings');return}
 try{const res=await api('/data');const remote=res.entries||{};
  if(!cfg.synced){for(const k in E)if(!(k in remote))pend.set[k]=E[k];cfg.synced=true;wr(CFG,cfg)}
  applyRemote(remote);setSync('Synced across your devices');flush()}
 catch(e){setSync(e.status===401?'Sync token is wrong: check Settings':'Offline: saved on this phone, will sync later')}}

/* ---------- days: your day runs until 5am ---------- */
const dayDate=()=>{const d=new Date();if(d.getHours()<5)d.setDate(d.getDate()-1);d.setHours(0,0,0,0);return d};
const today=()=>ymd(dayDate());
let qOff=0,qShowDone=false; const qDate=()=>addDays(dayDate(),-qOff);
let fdOff=0; const fdDay=()=>ymd(addDays(dayDate(),-fdOff));
const byPre=p=>Object.keys(E).filter(k=>k.startsWith(p)).sort().map(k=>({key:k,date:k.slice(2,12),...E[k]}));
const START=()=>E['c-start']||PLAN().start;
const weights=()=>{const s=START(),w=byPre('w-').filter(x=>x.date>=s.date);return w.length&&w[0].date===s.date?w:[s,...w]};
const runs=()=>{const L=byPre('r-'),r=RUN0();return L.some(x=>x.date===r.date)?L:[r,...L]};
const dayDoc=d=>E['d-'+d]||{};
const dayT=d=>dayDoc(d).t||[];
const curLb=()=>{const w=weights();return w[w.length-1].lb};
const abLv=()=>(E['c-ab']&&E['c-ab'].lv)||0;
function migrateAb(){migrateAb2();let c=E['c-ab'];if(c.v>=4)return;
 if(c.v<3){const lv=c.lv||0,s={...(c.s||{})},since={...(c.since||{})};s[lv]=0;since[lv]=AB_FROM>today()?AB_FROM:today();c={...c,s,since,v:3}}
 /* 1.3.4: weekly scoring from Mon 14 Dec. Keep the level and today's plank time; balance becomes one stage for both feet. */
 const pt=Math.min(120,30+5*plankWeeks(parse(AB_START))),B=balSt();
 put('c-bal',{...B,st:B.st!=null?B.st:Math.min(B.r||0,B.l||0)});put('c-ab',{...c,v:4,wk:AB_START,pt,pw:{},hist:[]});keepLocal()}
function migrateAb2(){const c=E['c-ab'];if(c&&c.v>=2)return;const old=(c&&c.lv)||0,s={};if(c&&c.s)for(const k in c.s)if(+k>=1)s[+k-1]=c.s[k];
 const lv=old<=2?1:old-1;if(old<=2)s[1]=Math.max(s[1]||0,1);put('c-ab',{lv,s,v:2});keepLocal()}
const sleepI=()=>(E['c-sleep']&&E['c-sleep'].i)||0;
const maxRun=()=>RS().cur;
/* Run ladder: run.step km longer, either every run ('run') or on one long run a week ('week'). Agreed in the interview. Plans without a step keep 100 m a run. */
function RS(P=PLAN()){const step=+P.run.step||.1,week=P.run.per==='week',R=byPre('r-'),ws=ymd(weekStart()),top=P.run.goal,r1=v=>Math.round(v*10)/10;
 const cur=Math.max(P.run.km0,...R.map(x=>x.km)),base=Math.max(P.run.km0,...R.filter(x=>x.date<ws).map(x=>x.km)),aim=Math.min(top,r1(base+step)),done=week&&cur>=aim;
 return {step,week,cur,base,aim,done,ran:R.some(x=>x.date===today()),next:week&&!done?aim:Math.min(top,r1(cur+step))}}
const nextRun=()=>RS().next;
function runLeft(km,P=PLAN()){const r=RS(P);return r.cur>=km?0:Math.max(1,Math.ceil((km-(r.week&&!r.done?r.base:r.cur))/r.step-1e-6))}
const runsWord=(n,P=PLAN())=>n+(P.run.per==='week'?' long run':' run')+(n===1?'':'s');
const stepWord=(P=PLAN(),st)=>{const r=st||+P.run.step||.1,w=P.run.per==='week';return (r<1?Math.round(r*1000)+' m':r+' km')+(w?' longer each week':' longer each run')};
/* The days the ladder can climb: every move day, or each week's last move day. fn returns true to stop. */
function runSlots(P,fn){const days=P.moveDays||[],r=RS(P);if(!days.length)return null;
 const last=[0,6,5,4,3,2,1].find(g=>days.includes(g)),nextW=ymd(addDays(weekStart(),7));let d=dayDate();
 for(let i=0;i<5000;i++,d=addDays(d,1)){const g=d.getDay();
  if(r.week?(g!==last||(r.done&&ymd(d)<nextW)):(!days.includes(g)||(i===0&&r.ran)))continue;
  if(fn(d))return d}
 return null}
function runEta(km,P=PLAN()){let left=runLeft(km,P);return left?runSlots(P,()=>!--left):null}
function runNeed(km,date,P){let n=0;runSlots(P,d=>{if(ymd(d)>date)return true;n++;return false});
 const r=RS(P);return n?Math.ceil((km-(r.week&&!r.done?r.base:r.cur))/n*10-1e-6)/10:null}
const isRunDay=g=>MOVE().includes(g);
const fmtDue=d=>d.getFullYear()===dayDate().getFullYear()?fmtD(d):fmtDY(d);
const weekStart=(d=dayDate())=>addDays(d,-((d.getDay()+6)%7));
const foods=()=>byPre('n-').map(x=>({...x,date:x.d}));
const foodsOn=d=>foods().filter(x=>x.d===d);
const steps7=()=>{let s=0,n=0;for(let i=0;i<7;i++){const v=dayDoc(ymd(addDays(dayDate(),-i))).steps;if(v){s+=v;n++}}return n?s/n:0};
const sleepHits7=()=>{let n=0;for(let i=0;i<7;i++)if(dayT(ymd(addDays(dayDate(),-i))).includes('sleep'))n++;return n};

/* ---------- quests ---------- */
const DEF0={
 move:{get d(){return MOVE()},t:()=>{if(!tabOn('run')||maxRun()>=RUNG())return 'Move: walk, gym or a class';const r=RS();return !r.week?'Run '+r.next.toFixed(1)+' km':r.done?'Easy run, walk or gym':'Long run this week: '+r.next.toFixed(1)+' km'},
  s:()=>{if(!tabOn('run')||maxRun()>=RUNG())return 'Mix it up to save the legs';const r=RS();return !r.week?stepWord():r.done?'Long run done this week':'One long run a week. Keep the other days easy'}},
 steps:{d:[0,1,2,3,4,5,6],t:g=>'Steps: '+num(stepT(g)),s:g=>isRunDay(g)?'Your workout counts towards it':'A walk at lunch gets you most of the way'},
 wedplan:{get d(){return [PREF()]},t:()=>'Pick '+DAYNAMES[FASTD()]+"'s dinner",s:()=>"On the Fast tab. Decide while you're full"},
 tuedin:{get d(){return [PREF()]},t:()=>'Dinner, then start the fast',s:()=>'Tap Start on the Fast tab when you finish'},
 fast:{get d(){return [FASTD()]},t:()=>'Hold the fast to dinner',s:()=>'Water, black coffee, tea. Hunger waves pass'},
 brk:{get d(){return [FASTD()]},t:()=>'Break it with a protein meal',s:()=>{const b=E['c-brk'];return b&&b.d===today()?'Planned: '+b.meal:'Planned dinner, no midnight raid'}},
 after2:{get d(){return [FASTD()]},t:()=>'Nothing extra for 2 hours after dinner',s:()=>'The danger window. Herbal tea, then bed',xp:15},
 rescue:{get d(){return [FASTD()]},t:()=>'Rescue snack, if needed',s:()=>'Shake, yoghurt or eggs counts as a win',xp:10},
 noon:{get d(){return [0,1,2,3,4,5,6].filter(g=>g!==FASTD())},t:()=>'Nothing before '+hhT(WS()),s:()=>'Your eating window is '+hhT(WS())+' to '+hhT(WE())},
 protein:{get d(){return [0,1,2,3,4,5,6].filter(g=>g!==FASTD())},t:()=>'Protein in every meal',s:()=>'About '+PROT()+' g today. Meat, fish, eggs, yoghurt or beans in each meal'},
 kitchen:{get d(){return [0,1,2,3,4,5,6].filter(g=>g!==FASTD())},t:()=>'Kitchen closed by '+hhT(WE()),s:()=>'Herbal tea or brush your teeth at '+hhT(WE())+': done for the night'},
 pizza:{get d(){return TREAT()?[TREAT().day]:[]},t:()=>(TREAT()?TREAT().t:'Treat')+', guilt free',s:()=>'Earned. Enjoy it'},
 salad:{get d(){return TREAT()?[TREAT().day]:[]},t:()=>'Bonus: add salad or veg',s:()=>'Fills you up, costs almost nothing',xp:15},
 halfpz:{get d(){return TREAT()?[TREAT().day]:[]},t:()=>'Bonus: save some for tomorrow',s:()=>'Saving half for tomorrow halves the calories',xp:20},
 abs:{get d(){return MOVE()},t:()=>'Ab roller set',s:()=>'Level '+(abLv()+1)+': '+LEVELS[abLv()].r+', cleanly',xp:15},
 plank:{get d(){return MOVE()},t:()=>'Plank 3 × '+plankT()+' s',s:()=>'A bit longer each week'},
 balance:{d:[0,1,2,3,4,5,6],t:()=>'One-leg balance, both feet',s:()=>'Hold '+balStage()+' on each foot',xp:5},
 posture:{d:[0,1,2,3,4,5,6],t:()=>'2-minute posture reset',s:()=>'Chin tucks, wall angels, hip stretch'},
 water:{d:[0,1,2,3,4,5,6],t:()=>'2 litres of water',s:()=>losing()?'Keeps hunger quieter':'More on training days'},
 sleep:{d:[0,1,2,3,4,5,6],t:()=>'In bed by '+SLEEPL()[sleepI()][0],s:()=>'Five nights a week moves the target on'}
};
const actDef=a=>({d:a.days||[],t:()=>a.t,s:()=>a.s||'',xp:a.xp||15});
const custDef=c=>({d:c.days||[0,1,2,3,4,5,6],t:()=>c.t,s:()=>c.s||'',xp:10});
const DEF=new Proxy(DEF0,{get(t,k){if(k in t)return t[k];if(typeof k!=='string')return;if(k.startsWith('act-')){const a=ACTS().find(x=>'act-'+x.id===k);return a?actDef(a):undefined}if(k.startsWith('ct-')){const c=(PLAN().custom||[]).find(x=>'ct-'+x.id===k);return c?custDef(c):undefined}},
 has(t,k){return k in t||(typeof k==='string'&&((k.startsWith('act-')&&ACTS().some(x=>'act-'+x.id===k))||(k.startsWith('ct-')&&(PLAN().custom||[]).some(x=>'ct-'+x.id===k))))}});
/* Default tick list: the plan's own list if it has one, else built from what the plan switches on. */
const ORDERF=()=>{const P=PLAN();if(P.ticks)return P.ticks.filter(id=>id in DEF);
 return [...ACTS().map(a=>'act-'+a.id),...(P.custom||[]).map(c=>'ct-'+c.id),'move','steps',...(P.fast?['wedplan','tuedin','fast','brk','after2','rescue']:[]),...(P.window?['noon']:[]),'protein',...(P.window?['kitchen']:[]),...(P.treat?['pizza','salad','halfpz']:[]),'water',...(P.sleep?['sleep']:[])]};
const NEWQ=[],MIGD={};
const qList=()=>{const C=E['c-quests'],L0=C&&C.list;if(!L0)return ORDERF().map(id=>({id,d:DEF[id].d}));const gone=C.gone||[];
 const L=L0.map(q=>MIGD[q.id]&&String(q.d)===MIGD[q.id]?{...q,d:DEF[q.id].d}:q);
 NEWQ.forEach(([id,after])=>{if(gone.includes(id)||L.some(q=>q.id===id))return;const i=L.findIndex(q=>q.id===after);L.splice(i<0?L.length:i+1,0,{id,d:DEF[id].d})});return L};
const qTitle=(q,g)=>q.t||(DEF[q.id]?DEF[q.id].t(g):'Quest');
const qSub=(q,g)=>q.t&&!DEF[q.id]?'':(DEF[q.id]?DEF[q.id].s(g):'');
const qXp=id=>(DEF[id]&&DEF[id].xp)||10;
const NOTQ=['cmppick','warm','bk1','bk2','bk3','bk4','fm12','fm16','fm20','fm24'];
const XPX={abs:15,cmppick:10,bk1:2,bk2:2,bk3:2,bk4:2,fm12:5,fm16:5,fm20:10,fm24:10};
function toggle(id){const d=ymd(qDate()),doc={...dayDoc(d)},t=(doc.t||[]).slice(),i=t.indexOf(id);
 if(i>=0)t.splice(i,1);else{t.push(id);pop('+'+qXp(id)+' XP')}
 doc.t=t;save('d-'+d,doc)}
function addTick(d,id){const doc={...dayDoc(d)},t=(doc.t||[]).slice();if(!t.includes(id))t.push(id);doc.t=t;E['d-'+d]=doc}
const goodDay=k=>dayT(k).filter(x=>!NOTQ.includes(x)).length>=4;
const saverOf=ws=>E['s-'+ymd(ws)]&&E['s-'+ymd(ws)].d;
const wonDay=k=>goodDay(k)||saverOf(weekStart(parse(k)))===k;
function winWeeks(){const keys=byPre('d-').map(x=>x.date);if(!keys.length)return 0;const set=new Set(keys.map(k=>ymd(weekStart(parse(k)))));let n=0;
 set.forEach(w=>{const ws=parse(w);if([0,1,2,3,4,5,6].filter(i=>wonDay(ymd(addDays(ws,i)))).length>=5)n++});return n}

/* ---------- XP ---------- */
function xp(){let x=0;
 for(const k in E){const v=E[k];
  if(k.startsWith('d-')){(v.t||[]).forEach(id=>{x+=id in XPX?XPX[id]:qXp(id)});if(v.steps)x+=5;if(v.crave)x+=5*v.crave}
  else if(k.startsWith('w-')||k.startsWith('x-'))x+=10;
  else if(k.startsWith('r-'))x+=20;
  else if(k.startsWith('f-'))x+=40;
  else if(k.startsWith('n-'))x+=2;
  else if(k.startsWith('g-'))x+=5;}
 if(hasRoller()){const S=(E['c-ab']&&E['c-ab'].s)||{},B=E['c-bal']||{};for(const l in S)x+=10*S[l];x+=10*((B.r||0)+(B.l||0))}
 x+=SUMS().filter(s=>s.kind==='steps').reduce((t,s)=>t+MSTEPS(s).filter(m=>msDone()[m.id]).length*100,0)+MILES().filter(m=>wHit(m.lb)).length*100+(hasRoller()?abLv()*50:0)+(maxRun()>=RUNG()?200:0)+sleepI()*60+winWeeks()*50+((E['c-rgoals']&&E['c-rgoals'].done)||[]).length*40;return x}

/* ---------- ladders: next targets ---------- */
function targets(){const T=[],lb=curLb(),s=START();
 const nf=wSum()?null:MILES().find(m=>!wHit(m.lb));if(nf){const prev=[s.lb,...MILES().map(m=>m.lb)][MILES().indexOf(nf)];T.push({a:'Weight',t:nf.n,n:fmtWd(lb-nf.lb)+' to go',p:Math.max(0,(lb-prev)/(nf.lb-prev)),tab:'weight'})}
 const xs=byPre('x-');if(!PLAN().waist||!exOn('waist')){}else if(!xs.length)T.push({a:'Waist',t:'First waist measurement',n:'Tap for how to measure',p:.6,tab:'weight',go:'waistcard'});
 else{const c=xs[xs.length-1].in;if(c>(PLAN().waist||30)){const goal=Math.max(PLAN().waist||30,Math.ceil(c*2)/2-.5);T.push({a:'Waist',t:goal+' in',n:(c-goal).toFixed(2)+' in to go',p:1-(c-goal)/.5,tab:'weight'})}}
 if(!tabOn('run')||(!sideRun()&&maxRun()<RUNG())){}else if(maxRun()<RUNG()){T.push({a:'Run',t:RK()+' run',n:runsWord(runLeft(RUNG()))+' to go',p:(maxRun()-PLAN().run.km0)/(RUNG()-PLAN().run.km0),tab:'run'})}
 else{const g=RGOALS.find(r=>!((E['c-rgoals']&&E['c-rgoals'].done)||[]).includes(r[0]));if(g)T.push({a:'Run',t:g[1],n:'Tick it on the Run tab',p:.4,tab:'run'})}
 const a7=steps7(),SP=PLAN().steps,ns=[...new Set([SP.rest,SP.move,SP.move+1000,SP.move+2000])].sort((x,y)=>x-y).find(v=>a7<v);if(ns)T.push({a:'Steps',t:num(ns)+' a day average',n:a7?num(a7)+' now (7 days)':'Log steps on Today',p:a7/ns,tab:'today'});
 if(PLAN().sleep&&(sleepI()<SLEEPL().length-1||sleepHits7()<5))T.push({a:'Sleep',t:'5 nights in bed by '+SLEEPL()[sleepI()][0],n:sleepHits7()+' of 5 this week',p:sleepHits7()/5,tab:'today'});
 const fc=byPre('f-').length,nfz=FASTL.find(v=>fc<v);if(nfz&&PLAN().fast)T.push({a:'Fasting',t:nfz+' fast'+(nfz>1?'s':'')+' done',n:fc+' so far',p:fc/nfz,tab:'fast'});
 const al=abLv();if(tabOn('abs')&&hasRoller()&&al<LEVELS.length-1){const rn=wkCount(rollerGood);T.push({a:trainName(PLAN()),t:'Level up: '+LEVELS[al].n,n:rn+' of '+AB_WEEK.r+' good roller days this week'+(rn>=AB_WEEK.r?' · Level '+(al+2)+' on Monday':''),p:Math.min(.95,rn/AB_WEEK.r),tab:'abs'})}
 const ws=weekStart(),late=[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i))).filter(k=>k<=today()&&foodsOn(k).length&&!foodsOn(k).some(f=>{const h=+f.tm.slice(0,2);return WE()>=24?h>=WE()-24&&h<5:h>=WE()||h<5})).length;
 if(WIN())T.push({a:'Food',t:'5 days this week with nothing after '+hhT(WE()),n:late+' of 5 (logged days)',p:late/5,tab:'food'});
 if(tabOn('abs')&&!hasRoller()){const w=sessWeek();if(w.m)T.push({a:trainName(PLAN()),t:'All '+w.m+' planned sessions this week',n:w.n+' of '+w.m+' done',p:w.n/w.m,tab:'abs'})}
 const out=T.filter(x=>x.p<1).sort((a,b)=>b.p-a.p);
 const A=SS_ALL(),many=A.length>1,up=[];
 A.forEach(S=>{const m=S.flags.find(x=>!x.got);if(m)up.push({a:many?S.nm:'Summit',t:many&&m.n===S.nm?'the top':m.n,n:S.now+' now · '+S.left,p:S.f,tab:S.tab,go:S.go})});
 return [...up,...out].slice(0,Math.max(3,up.length))}

/* ---------- pictures ---------- */
const NS=(W,H,inner)=>'<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>';
function drawMtn(){const s=$('mtn'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const R=[[0,.72],[.18,.58],[.32,.64],[.5,.42],[.62,.47],[.8,.12],[.9,.3],[1,.4]];
 const ry=x=>{for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i];if(x<=b[0]*W){const f=(x-a[0]*W)/((b[0]-a[0])*W);return (a[1]+(b[1]-a[1])*f)*H}}return R[R.length-1][1]*H};
 const tp=f=>{const x=W*(.07+f*.73);return [x,Math.min(H-14,ry(x)+(1-f)*.2*H+8)]};
 const pts=a=>a.map(p=>(p[0]*W)+','+(p[1]*H)).join(' ');
 const S=sumShown(),f=S.f;
 let path='',walked='';for(let i=0;i<=40;i++){let [x,y]=tp(i/40);path+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);[x,y]=tp(f*i/40);walked+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}
 const narrow=W<520;
 const flags=S.flags.map((m,i)=>{const [x,y]=tp(m.f),got=m.got,last=i===S.flags.length-1,show=!narrow||i%2===1||last;
  return '<line x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+(y-24)+'" stroke="var(--ink)" stroke-width="2"/><path d="M'+x+' '+(y-24)+'l14 5-14 5z" fill="'+(got?'var(--blue)':'#fff')+'" stroke="var(--ink)" stroke-width="1.2"/>'+
  (show?'<text x="'+(x+(last?-6:0))+'" y="'+(y-30)+'" text-anchor="'+(last?'end':'middle')+'" fill="var(--ink)" stroke="var(--soft)" stroke-width="4" font-weight="700">'+esc(m.n.length>22?m.n.slice(0,20)+'…':m.n)+'</text>':'')}).join('');
 const [cx,cy]=tp(f);
 s.innerHTML=NS(W,H,'<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--blue)"/><stop offset="1" stop-color="var(--soft)"/></linearGradient><linearGradient id="rock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--deep)"/><stop offset="1" stop-color="var(--rock)"/></linearGradient></defs>'+
  '<rect width="'+W+'" height="'+H+'" fill="url(#sky)"/><circle cx="'+(W*.2)+'" cy="'+(H*.2)+'" r="'+(H*.09)+'" fill="#fff" opacity=".85"/>'+
  '<polygon points="0,'+H+' '+pts([[0,.55],[.2,.4],[.4,.5],[.65,.28],[.85,.4],[1,.3]])+' '+W+','+H+'" fill="#fff" opacity=".18"/>'+
  '<polygon points="0,'+H+' '+pts(R)+' '+W+','+H+'" fill="url(#rock)"/>'+
  '<polygon points="'+pts([[.8,.12],[.9,.3],[1,.4],[1,1],[.8,1]])+'" fill="#000" opacity=".18"/>'+
  '<polygon points="'+pts([[.74,.21],[.8,.12],[.86,.21],[.82,.19],[.79,.23]])+'" fill="#fff" opacity=".9"/>'+
  '<path d="'+path+'" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" opacity=".8"/>'+
  '<path d="'+walked+'" fill="none" stroke="var(--blue)" stroke-width="5" stroke-linecap="round"/>'+flags+
  '<circle cx="'+cx+'" cy="'+cy+'" r="11" fill="var(--blue)" stroke="#fff" stroke-width="3"/>'+
  '<text x="'+Math.max(10,Math.min(W-150,cx+16))+'" y="'+Math.min(H-34,cy+26)+'" fill="#fff" stroke="var(--deep)" stroke-width="4" font-weight="700" font-size="16">You · '+S.now+'</text>'+
  '<text x="'+(W-12)+'" y="'+(H-12)+'" text-anchor="end" fill="#fff" stroke="var(--deep)" stroke-width="4" font-weight="600">'+S.left+'</text>')}
function weekAvgs(){const w=weights(),g={};w.forEach(x=>{const k=ymd(weekStart(parse(x.date)));(g[k]=g[k]||[]).push(x.lb)});return Object.keys(g).sort().map(k=>({date:k,lb:g[k].reduce((a,b)=>a+b,0)/g[k].length}))}
function drawW(){const s=$('wchart'),W=s.clientWidth,H=s.clientHeight;if(!W)return;
 const w=weights(),wa=weekAvgs(),S0=START(),m={l:W<520?40:56,r:16,t:16,b:30};
 const t0=Math.min(parse(w[0].date).getTime(),parse(wa[0].date).getTime());
 const t1=Math.max(parse(w[w.length-1].date).getTime()+14*864e5,t0+56*864e5);
 const lo=Math.min(GOAL(),...w.map(x=>x.lb))-2,hi=Math.max(GOAL(),...w.map(x=>x.lb))+2;
 const X=t=>m.l+(t-t0)/(t1-t0)*(W-m.l-m.r),Y=v=>m.t+(hi-v)/(hi-lo)*(H-m.t-m.b);
 let g='';for(let v=Math.ceil(lo/4)*4;v<=hi;v+=4)g+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+Y(v)+'" y2="'+Y(v)+'" stroke="var(--line)"/><text x="'+(m.l-6)+'" y="'+(Y(v)+5)+'" text-anchor="end" fill="var(--mut)" stroke="var(--soft)" stroke-width="3">'+(UNIT()==='kg'?Math.round(v*KG):UNIT()==='lb'?v:W<520?Math.floor(v/14)+'·'+(v%14):st(v).replace('lb',''))+'</text>';
 g+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+Y(GOAL())+'" y2="'+Y(GOAL())+'" stroke="var(--or)" stroke-width="2"/><text x="'+(W-m.r)+'" y="'+(Y(GOAL())-6)+'" text-anchor="end" fill="var(--or2)" stroke="var(--soft)" stroke-width="4" font-weight="700">'+fmtW(GOAL())+(WDIR()?' goal':' steady')+'</text>';
 const ts=parse(S0.date).getTime(),pe=Math.min(ts+Math.abs(S0.lb-GOAL())*7*864e5,t1),pv=S0.lb+WDIR()*(pe-ts)/(7*864e5);
 g+='<line x1="'+X(ts)+'" y1="'+Y(S0.lb)+'" x2="'+X(pe)+'" y2="'+Y(pv)+'" stroke="var(--mut)" stroke-dasharray="5 5"/>';
 g+=w.map(x=>'<circle cx="'+X(parse(x.date).getTime())+'" cy="'+Y(x.lb)+'" r="4" fill="var(--or)" opacity=".75"/>').join('');
 const ap=wa.map(x=>[X(parse(x.date).getTime()+3*864e5),Y(x.lb)]);
 g+='<path d="'+ap.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join('')+'" fill="none" stroke="var(--blue)" stroke-width="3"/>'+ap.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="5" fill="var(--blue)" stroke="var(--soft)" stroke-width="2"/>').join('');
 let d=new Date(t0);d.setDate(1);d.setMonth(d.getMonth()+1);while(d.getTime()<t1){g+='<text x="'+X(d.getTime())+'" y="'+(H-8)+'" text-anchor="middle" fill="var(--mut)" stroke="var(--soft)" stroke-width="3">'+d.toLocaleDateString('en-GB',{month:'short'})+'</text>';d=new Date(d);d.setMonth(d.getMonth()+1)}
 s.innerHTML=NS(W,H,g)}
const ro1=new ResizeObserver(drawMtn);ro1.observe($('mtn'));
const ro2=new ResizeObserver(drawW);ro2.observe($('wchart'));

/* ---------- render ---------- */
let pt;function pop(t){const p=$('pop');p.textContent=t;p.classList.add('show');clearTimeout(pt);pt=setTimeout(()=>p.classList.remove('show'),1200)}
function badges(){const r=maxRun(),lb=curLb(),f=byPre('f-').length,ab=abLv(),days=byPre('d-'),has=id=>days.filter(x=>(x.t||[]).includes(id)).length;
 return [['First ticks','Complete a quest',days.some(x=>(x.t||[]).length)],['Winning week','5 good days in a week',winWeeks()>=1],...(tabOn('run')?[['Halfway','Halfway up the run ladder',r>=(PLAN().run.km0+RUNG())/2],[RK()+' club','The big one',r>=RUNG()]]:[]),
 ...(PLAN().fast?[['Fast finisher','First fast done',f>=1],['Fasting regular','10 fasts done',f>=10]]:[]),...(TREAT()?[['Half-time','Save half your treat ×4',has('halfpz')>=4]]:[]),
 ['Food logger','20 foods logged',foods().length>=20],['Step up','7-day average '+num(PLAN().steps.move),steps7()>=PLAN().steps.move],...(PLAN().sleep?[['Night owl tamed','Sleep target moved on',sleepI()>=1]]:[]),...(exOn('waist')?[['Tape measure','First waist logged',byPre('x-').length>=1]]:[]),
 ...SS_ALL().flatMap(S=>S.k==='run'?[[esc(S.nm),'Summit',S.done]]:S.flags.map((m,i,A)=>[esc(m.n),i===A.length-1?'Summit':i===0?'First flag':'Flag '+(i+1),m.got])),
 ...(tabOn('abs')&&hasRoller()?[['Knee roll, paused','Pass the full knee rollout',ab>=2],['On your feet','Roller level 5',ab>=4],['Standing roll','The big one',ab>=7],['Egg hopper','Top roller level',((E['c-ab']&&E['c-ab'].s)||{})[9]>=5]]:[]),
 ['Little and often','25 little wins',byPre('g-').length>=25],['Hundred club','100 little wins',byPre('g-').length>=100]]}

function renderToday(){
 const now=dayDate(),td=today(),g=now.getDay(),qd=qDate(),qk=ymd(qd),qg=qd.getDay();
 const dayLine=g=>{const P=PLAN(),b=[...actsOn(g).map(a=>a.t)];if(g===FASTD())b.push('fast day, dinner is the finish line');else if(g===PREF())b.push('the fast starts after dinner');if(isRunDay(g))b.push('move day');if(TREAT()&&TREAT().day===g)b.push(TREAT().t.toLowerCase());if(g===P.weighDay)b.push('weigh-in');return DAYNAMES[g]+': '+(b.length?b.join(', '):'rest day')},hs=[0,1,2,3,4,5,6].map(dayLine);
 {const rn=new Date();$('hsub').textContent=rn.getHours()<5?fmtD(rn)+' · still counts as '+['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][g]+' until 5am':fmtD(now)+' · '+hs[g]}
 const ws=weekStart(),tagOf=g=>{const a=actsOn(g)[0];return g===FASTD()?'Fast':a?a.t.split(' ')[0].slice(0,7):TREAT()&&TREAT().day===g?'Treat':''},tags=[1,2,3,4,5,6,0].map(tagOf),sv=saverOf(ws);
 $('week').innerHTML=[0,1,2,3,4,5,6].map(i=>{const d=addDays(ws,i),k=ymd(d),n=dayT(k).filter(x=>!NOTQ.includes(x)).length,gd=goodDay(k);
  return '<div class="day'+(k===td?' now':'')+(gd?' won':(sv===k?' saved':''))+'"><b>'+DN[d.getDay()]+'</b>'+(tags[i]||'&nbsp;')+'<br>'+(sv===k&&!gd?'saved':n+'✓')+'</div>'}).join('');
 const won=[0,1,2,3,4,5,6].filter(i=>wonDay(ymd(addDays(ws,i)))).length;
 const cand=[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i))).filter(k=>k<=td&&!goodDay(k)).pop();
 $('saver').disabled=!!sv||!cand;
 $('saver').textContent=sv?'Streak saver used ('+DN[parse(sv).getDay()]+')':cand?'Use streak saver on '+(cand===td?'today':DN[parse(cand).getDay()]):'Streak saver ready';
 $('savernote').textContent=won+' of 5 good days this week';
 // body clock
 const fs=E['c-fast']&&E['c-fast'].start;renderClock();
 // quests
 $('dToday').classList.toggle('on',qOff===0);$('dYest').classList.toggle('on',qOff===1);
 const ql=qList().filter(q=>q.d.includes(qg)),t=dayT(qk);
 const qDoneN=ql.filter(q=>t.includes(q.id)).length,qVis=qShowDone?ql:ql.filter(q=>!t.includes(q.id));
 $('quests').innerHTML=(ql.length&&qDoneN===ql.length&&!qShowDone?'<div class="qall">Every quest done'+(qOff?' yesterday':' today')+'. Clean sweep!</div>':'')+(qVis.length?qVis.map(q=>{const on=t.includes(q.id),sb=qSub(q,qg);return '<div class="q'+(on?' done':'')+'" role="checkbox" tabindex="0" aria-checked="'+on+'" data-q="'+esc(q.id)+'"><span class="box">'+(on?'✓':'')+'</span><span><div class="qt">'+esc(qTitle(q,qg))+'</div>'+(sb?'<div class="qs">'+esc(sb)+'</div>':'')+'</span><span class="xp">+'+qXp(q.id)+'</span></div>'}).join(''):(ql.length?'':'<p class="tip">No quests for this day. Add some with Edit my quests.</p>'))+(qDoneN?'<div class="qdone"><span>'+qDoneN+' done'+(qOff?' yesterday':' today')+'</span><button class="ghost sm" id="qshowdone" type="button">'+(qShowDone?'Hide done':'Show done')+'</button></div>':'');
 const done=ql.filter(q=>t.includes(q.id)).length;
 $('qhead').textContent=(qOff?'Yesterday: ':'Today: ')+done+' of '+ql.length;
 const sd=dayDoc(qk).steps;$('steps').placeholder=sd?num(sd):num(stepT(qg))+' target';$('steps').value='';
 const fk=runEta(RUNG()),left=runLeft(RUNG());let msg;
 const hr=new Date().getHours()+new Date().getMinutes()/60,ca=E['c-after'];
 if(qOff)msg='Catching up on yesterday. Ticks here count for that day.';
 else if(ca&&Date.now()-ca.end<2*36e5)msg='Dinner done, fast finished. Nothing extra until '+fmtT(ca.end+2*36e5)+': that is the danger window.';
 else if(!fs&&WIN()&&hr>=WE()-.5&&hr<WE()&&g!==FASTD())msg="Kitchen closes at "+hhT(WE())+". Make a herbal tea or brush your teeth: that's the signal you're done for the night.";
 else if(!fs&&WIN()&&(hr>=WE()||hr<5))msg="Kitchen's closed. Fancy something? Beat a craving on the Fast tab: give it 20 minutes.";
 else if(ql.length&&done===ql.length)msg='Clean sweep today. That is how summits get climbed.';
 else if(fs)msg='You only have to hold until '+fmtT(fs+FH()*36e5)+', then a proper dinner.';
 else if(tabOn('run')&&left>0&&left<=3)msg='Only '+runsWord(left)+' to '+RK()+'. You can see the top from here.';
 else if(tabOn('run')&&left>0&&fk)msg=runsWord(left)+' to '+RK()+(ymd(fk)>runDue()?': at this pace that lands after your summit date, on ':': on track for ')+fmtDue(fk)+'.';
 else msg=won+' good days this week (4+ ticks). Five makes it a winning week.';
 $('msg').textContent=msg;
 $('targets').innerHTML=targets().map(x=>'<a href="#'+x.tab+'"'+(x.go?' data-go="'+x.go+'"':'')+' style="color:inherit;text-decoration:none"><div class="tg"><span><b>'+esc(x.a)+':</b> '+esc(x.t)+'</span><small>'+esc(x.n)+'</small><div class="meter"><i style="width:'+Math.max(4,x.p*100)+'%"></i></div></div></a>').join('')+
  (sleepHits7()>=5&&sleepI()<SLEEPL().length-1?'<div class="form"><button class="orng" id="sleepup">Sleep target hit: move to '+SLEEPL()[sleepI()+1][0]+'</button></div>':'');
 const lb=curLb(),S0=START().lb,A=SS_ALL(),pc=x=>Math.max(0,Math.min(100,x*100)),TRI=A.map(S=>[S.nm,S.now,S.left,pc(S.f)]);
 if(!wSum()&&WDIR())TRI.push(['Weight',fmtW(lb),wHit(GOAL())?'Goal reached':fmtWd(lb-GOAL())+' to go',wHit(GOAL())?100:pc((lb-S0)/(GOAL()-S0))]);
 if(sideRun())TRI.push([RK()+' run',maxRun().toFixed(1)+' km',left>0?'Next: '+nextRun().toFixed(1)+' km':'Done! See what\'s next on Run',pc((maxRun()-PLAN().run.km0)/(RUNG()-PLAN().run.km0))]);
 if(tabOn('abs')){const w=sessWeek();if(hasRoller())TRI.push([trainName(PLAN()),'Level '+(abLv()+1),LEVELS[abLv()].n,pc(abLv()/7)]);else if(w.m)TRI.push([trainName(PLAN()),w.n+' of '+w.m,'Sessions this week',pc(w.n/w.m)])}
 {sumShown();$('sumchips').classList.toggle('hide',A.length<2);
  $('sumchips').innerHTML=A.length<2?'':A.map((S,i)=>'<button type="button" class="sm'+(i===sumI?'':' ghost')+'" data-sum="'+i+'" aria-pressed="'+(i===sumI)+'">'+(S.done?'✓ ':'')+esc(S.nm)+'</button>').join('');
  const M=A.filter(S=>S.k==='steps');$('sumsteps').classList.toggle('hide',!M.length);
  $('sumsteplist').innerHTML=M.map(S=>(A.length>1?'<p class="note sumname">'+esc(S.nm)+'</p>':'')+MSTEPS(S.s).map(m=>{const on=!!msDone()[m.id];return '<div class="q'+(on?' done':'')+'" role="checkbox" tabindex="0" aria-checked="'+on+'" data-ms="'+esc(m.id)+'"><span class="box">'+(on?'✓':'')+'</span><span class="qt">'+esc(m.n)+'</span><span class="xp">+100</span></div>'}).join('')).join('')}
 $('tri').innerHTML=TRI
  .map(x=>'<div class="stat"><small>'+esc(x[0])+'</small><div class="big">'+x[1]+'</div><div class="meter"><i style="width:'+x[3]+'%"></i></div><small>'+esc(x[2])+'</small></div>').join('');
 {const B=badges();$('trophyh').textContent='Trophies: '+B.filter(b=>b[2]).length+' of '+B.length}
 $('badges').innerHTML=badges().map(b=>'<div class="bd'+(b[2]?' got':'')+'"><b>'+b[0]+'</b>'+b[1]+'</div>').join('');
 if(!$('qedit').classList.contains('hide'))renderQEdit();
}
function renderQEdit(){const L=qList();
 $('qedit').innerHTML='<p class="tip">Rename, choose days, or remove. Changes save as you go.</p>'+L.map((q,i)=>'<div class="qe"><input class="wide" data-qn="'+i+'" value="'+esc(q.t||(DEF[q.id]?DEF[q.id].t(dayDate().getDay()):''))+'" aria-label="Quest name"><div class="row2">'+[1,2,3,4,5,6,0].map(dd=>'<button class="dchip'+(q.d.includes(dd)?' on':'')+'" data-qd="'+i+':'+dd+'">'+DN[dd]+'</button>').join('')+'<button class="x" data-qr="'+i+'">Remove</button></div></div>').join('')+
 '<form class="form" id="qadd"><label class="grow">New quest<input id="qnew" class="wide" maxlength="50" placeholder="e.g. Stretch before bed"></label><button type="submit">Add</button><button type="button" class="ghost" id="qreset">Reset to defaults</button></form>'}
function saveQ(L,gone){save('c-quests',{list:L,gone:gone||(E['c-quests']&&E['c-quests'].gone)||[]})}

function renderFood(){const td=fdDay(),list=foodsOn(td),k=list.reduce((a,x)=>a+(+x.kcal||0),0),p=list.reduce((a,x)=>a+(+x.p||0),0),g=parse(td).getDay(),past=fdOff>0;
 $('kcal').textContent=num(k);$('prot').textContent=num(p)+' g';
 $('kcalnote').textContent=g===FASTD()?(past?'fast day: only dinner counts':'fast day: only dinner counts today'):'of about '+num(KCAL())+' kcal';$('protnote').textContent='protein, aim about '+PROT()+' g';
 $('kbar').style.width=Math.min(100,k/KCAL()*100)+'%';$('pbar').style.width=Math.min(100,p/PROT()*100)+'%';
 $('fdhead').textContent=past?(fdOff===1?'Food yesterday':'Food on '+fmtD(parse(td))):k>KCAL()?'Food today: over, that\'s fine, tomorrow resets':'Food today';
 $('fdnext').disabled=!past;$('fdprev').disabled=fdOff>=90;
 const d7=[6,5,4,3,2,1,0].map(o=>{const dk=ymd(addDays(dayDate(),-o)),L=foodsOn(dk);return{o,dk,n:L.length,k:L.reduce((a,x)=>a+(+x.kcal||0),0),p:L.reduce((a,x)=>a+(+x.p||0),0)}}),lg=d7.filter(x=>x.n);
 $('fd7').innerHTML=d7.map(x=>'<button class="'+(x.o===fdOff?'on':'')+'" data-fdd="'+x.o+'" aria-label="'+fmtD(parse(x.dk))+': '+num(x.k)+' kcal"><span>'+(x.o===0?'Today':DN[parse(x.dk).getDay()])+'</span><span class="bar"><i class="'+(x.k>KCAL()?'over':'')+'" style="height:'+Math.min(100,x.k/KCAL()*100)+'%"></i></span><small>'+(x.n?(x.k>=1000?(Math.round(x.k/100)/10)+'k':num(x.k)):'–')+'</small></button>').join('');
 $('fd7note').textContent=(past?'Anything you tap or log now goes on '+fmtD(parse(td))+'. ':'')+(lg.length?'Last 7 days: '+num(lg.reduce((a,x)=>a+x.k,0)/lg.length)+' kcal and '+num(lg.reduce((a,x)=>a+x.p,0)/lg.length)+' g protein a day ('+lg.length+' day'+(lg.length>1?'s':'')+' logged). Tap a day to see it.':'Tap a day to look back at what you ate.');
 const fav=[...((E['c-foods']&&E['c-foods'].list)||[]).map(x=>[x.n,x.k,x.p,x.t,1]),...FOODS];
 $('foods').innerHTML=fav.map((f,i)=>'<button class="fd'+(f[3]==='treat'?' treat':'')+'" data-food="'+i+'">'+esc(f[0])+'<small>'+num(f[1])+' kcal · '+num(f[2])+' g'+(f[4]?' · yours':'')+'</small></button>').join('');
 if(!fav.length)$('foods').innerHTML='<p class="note" style="margin:6px 0">Nothing here yet. Your favourites build up as you go: add one under <b>Add your own favourite</b>, or save one from a barcode, a menu or Claude\'s estimate.</p>';
 $('foods').dataset.n=fav.length;window.__fav=fav;
 $('flog').innerHTML=list.length?list.sort((a,b)=>a.key<b.key?-1:1).map(x=>'<li><span>'+(String(x.tm).startsWith('-')?'added':esc(x.tm))+'</span><span class="nm">'+esc(x.name)+'</span><span>'+num(x.kcal)+' kcal</span><button class="x" data-del="'+esc(x.key)+'">Remove</button></li>').join(''):'<li><span class="nm note">'+(past?'Nothing logged on this day.':'Nothing logged yet today.')+'</span></li>';
 // weak spots
 const ws=weekStart(),days=[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i))),wk=foods().filter(x=>days.includes(x.d));
 const sl=[['Before 5pm',x=>{const h=+x.tm.slice(0,2);return h>=5&&h<17}],['5pm–9pm',x=>{const h=+x.tm.slice(0,2);return h>=17&&h<21}],['9pm–midnight',x=>{const h=+x.tm.slice(0,2);return h>=21}],['After midnight',x=>{const h=+x.tm.slice(0,2);return h<5}]];
 const tot=wk.reduce((a,x)=>a+(+x.kcal||0),0)||1,vals=sl.map(s=>wk.filter(s[1]).reduce((a,x)=>a+(+x.kcal||0),0));
 $('slots').innerHTML=wk.length?sl.map((s,i)=>'<div class="slot"><span>'+s[0]+'</span><div class="meter'+(i<2?' b':'')+'"><i style="width:'+(vals[i]/tot*100)+'%"></i></div><span>'+num(vals[i])+'</span></div>').join(''):'';
 const lateP=Math.round((vals[2]+vals[3])/tot*100);
 $('wkline').textContent=wk.length?lateP+'% of this week\'s calories came after '+hhT(WE())+'.'+(lateP>25?' That\'s the spot to work on.':' Nice: the evenings are under control.'):'Log food for a few days and this shows where the calories land.';
 const cnt=t=>wk.filter(x=>x.tag===t).length,big=Object.entries(wk.reduce((a,x)=>{a[x.name]=(a[x.name]||0)+(+x.kcal||0);return a},{})).sort((a,b)=>b[1]-a[1])[0];
 $('wkstats').innerHTML=wk.length?'<li>Treats<span>'+cnt('treat')+'</span></li><li>Takeaways<span>'+cnt('take')+'</span></li>'+(big?'<li><span class="nm">Biggest source: '+esc(big[0])+'</span><span>'+num(big[1])+' kcal</span></li>':''):'';
}
function renderWeight(){const lb=curLb(),w=weights(),S0=START();
 {const ws=wSum(),wn=ws?sName(ws):fmtW(GOAL());$('whead').textContent=!WDIR()?'Weight: '+fmtW(lb):wHit(GOAL())?wn+'. You did it.':fmtW(lb)+': '+fmtWd(lb-GOAL())+' to '+wn;$('flagcard').classList.toggle('hide',!WDIR())}
 {const P=PLAN(),hm=HEIGHT_M(),bmi=x=>(x*KG/(hm*hm)).toFixed(1),L=[['BMI now',bmi(lb)]];
  if(Math.abs(lb-GOAL())>=1)L.push(['BMI at '+fmtW(GOAL()),bmi(GOAL())]);
  L.push(['Maintenance calories','about '+num(maintKcal(P,lb))],['Your daily target','about '+num(KCAL())],['Protein a day','about '+PROT()+' g']);
  L.push(Math.abs(lb-GOAL())>=1?[wSum(P)?'Your summit date':'Weight goal date',fmtDY(parse(P.goal.date))]:['Your aim','hold steady around '+fmtW(GOAL())]);
  $('numlist').innerHTML=L.map(r=>'<li>'+r[0]+' <span>'+r[1]+'</span></li>').join('');
  $('numnote').textContent='Rough estimates from your height, weight'+(P.age?', age':'')+' and how many days a week you move.'+(P.age&&P.sex?'':' Add your age and sex when you rebuild your plan for a closer figure.')+(GOAL()<lb-1?' If your weekly average hasn\'t moved in three weeks, take 100 to 200 kcal off your target.':'')}
 const wa=weekAvgs();
 $('wlist').innerHTML=(wa.length>1?'<li><span>Weekly average</span><b>'+fmtW(wa[wa.length-1].lb)+'</b><span class="note">'+(wa[wa.length-1].lb<=wa[wa.length-2].lb?'▼ ':'▲ ')+fmtWd(wa[wa.length-1].lb-wa[wa.length-2].lb)+'</span></li>':'')+
  [...w].reverse().slice(0,8).map(x=>'<li><span>'+fmtD(parse(x.date))+(parse(x.date).getDay()===PLAN().weighDay?' ★':'')+'</span><b>'+fmtW(x.lb)+'</b>'+(E['w-'+x.date]?'<button class="x" data-del="w-'+x.date+'">Remove</button>':'<span class="note">start</span>')+'</li>').join('');
 $('startnote').innerHTML='Starting point: '+fmtW(S0.lb)+' on '+fmtDY(parse(S0.date))+'. <button class="x" id="startedit" type="button">Change</button>';
 const xs=byPre('x-');
 $('waist').innerHTML=xs.length?'<ul class="list">'+[...xs].reverse().slice(0,8).map((x,i,a)=>'<li><span>'+fmtD(parse(x.date))+'</span><b>'+x.in+' in</b><span class="note">'+(i<a.length-1?(x.in<=a[i+1].in?'▼ ':'▲ ')+Math.abs(x.in-a[i+1].in).toFixed(2):'first')+'</span><button class="x" data-del="x-'+x.date+'">Remove</button></li>').join('')+'</ul><p class="note">'+(xs.length>1?(xs[0].in-xs[xs.length-1].in).toFixed(2)+' in lost since '+fmtD(parse(xs[0].date))+'. ':'')+(xs[xs.length-1].in>PLAN().heightCm/5.08?(xs[xs.length-1].in-PLAN().heightCm/5.08).toFixed(2)+' in to the healthy mark (half your height).':'Under the healthy mark!')+'</p>':'<p class="note">No waist logged yet. Your weigh-in day is a good day to start.</p>';
 $('flags').innerHTML=MILES().map(m=>'<li><span>'+(wHit(m.lb)?'✓ ':'')+esc(m.n)+'</span><span class="note">'+(wHit(m.lb)?'reached':fmtWd(lb-m.lb)+' away')+'</span></li>').join('');
}
function renderRun(){const r=runs(),R=RS(),nr=R.next,top=RUNG(),left=runLeft(top),fk=runEta(top),wait=R.week&&R.done;
 $('rhead').textContent=!left?RK()+' reached':!R.week?'Next run':wait?'Next week\'s long run':'This week\'s long run';
 $('rnext').textContent=left?nr.toFixed(1)+' km':(+top).toFixed(1)+' km ✓';
 $('rsub').textContent=left?(wait?'This week\'s long run is done. ':'')+stepWord()[0].toUpperCase()+stepWord().slice(1)+': '+runsWord(left)+' to go.'+(fk?' On your move days, that puts '+RK()+' on '+fmtDue(fk)+'.':''):'Goal reached. Pick what\'s next from the list on this tab.';
 {let K=[];const from=R.week&&!R.done?R.base:R.cur;
  for(let j=-5;j<=10;j++){const k=Math.round((from+j*R.step)*10)/10;if(k>=PLAN().run.km0&&k<top)K.push(k)}
  K=K.slice(0,11);if(K.length<11)K.push(top);
  $('ladder').innerHTML=K.map((k,i)=>'<div class="rung'+(R.cur>=k?' hit':left&&Math.abs(k-nr)<1e-9?' next':'')+'" style="height:'+(40+i*4)+'px">'+(+k)+'</div>').join('')}
 {const p=wait?PLAN().run.km0:nr;$('rkm').placeholder=p.toFixed(1);$('rmin').placeholder=Math.round(p*6)+''}
 $('rlist').innerHTML=[...r].reverse().slice(0,8).map(x=>'<li><span>'+fmtD(parse(x.date))+'</span><b>'+x.km.toFixed(1)+' km'+(x.min?' · '+x.min+' min · '+(60*x.km/x.min).toFixed(1)+' km/h':'')+'</b>'+(E['r-'+x.date]?'<button class="x" data-del="r-'+x.date+'">Remove</button>':'<span class="note">start</span>')+'</li>').join('');
 const dn=(E['c-rgoals']&&E['c-rgoals'].done)||[];
 $('rgoals').innerHTML=RGOALS.map(g=>{const on=dn.includes(g[0]);return '<div class="q'+(on?' done':'')+'" role="checkbox" tabindex="0" aria-checked="'+on+'" data-rg="'+g[0]+'"><span class="box">'+(on?'✓':'')+'</span><span class="qt">'+g[1]+'</span><span class="xp">+40</span></div>'}).join('');
}
function renderAbs(){const al=abLv(),ss=byPre('a-'),CA=E['c-ab']||{},PD=CA.passed||{},L=LEVELS[al];
 {const c=CA.cele;$('abcele').innerHTML=c!=null&&LEVELS[c]?'<div class="cele"><div class="celet">★ Level '+(c+1)+' passed</div><p><b>'+esc(LEVELS[c].n)+'</b>: five good roller days in a week. +60 XP.</p>'+(LEVELS[c+1]&&c<al?'<p>Now on <b>Level '+(c+2)+': '+esc(LEVELS[c+1].n)+'</b>. Daily target: '+esc(LEVELS[c+1].r)+'. Five good days in a week to move up again.</p>':'<p>That was the egg hop. Every level cleared!</p>')+'<div class="form"><button class="orng" id="celeok" type="button">Brilliant</button></div></div>':''}
 renderCore();renderAbTicks();renderAbWeek();
 $('abhowb').innerHTML='<p><b>Level '+(al+1)+' of '+LEVELS.length+': '+esc(L.n)+'</b></p><p class="tip">'+esc(L.h)+'</p><p class="tip"><b>Today\'s target: '+esc(L.r)+'.</b> Shoulder warm-up first. Only clean sets count: flat back, slow, roll only as far as you can come back from, and no shoulder pain.</p>';
 $('acap').textContent='Cap: 3 slow sets. Quality beats volume and protects your shoulders.';
 $('alist').innerHTML=ss.length?'<li><b>Recent sessions</b></li>'+[...ss].reverse().slice(0,8).map(x=>'<li><span>'+fmtD(parse(x.date))+'</span><span class="nm">'+(x.alt?'Dead bugs (shoulder day)':x.stt!=null?'L'+(x.lv+1)+' · '+(x.clean?'clean: ':'not clean: ')+x.stt:'L'+(x.lv+1)+' · '+x.sets+' × '+x.reps)+'</span><button class="x" data-del="'+x.key+'">Remove</button></li>').join(''):'<li><span class="nm note">No sessions yet. Log today\'s in the list at the top.</span></li>';
 $('levels').innerHTML=LEVELS.map((l,i)=>'<div class="lv'+(i<al?' past':i===al?' cur':'')+(l.boss?' boss':'')+'"><span class="n">'+(l.boss?'★':i+1)+'</span><div><h3>'+l.n+(i===al?' · you are here':i<al?' · passed'+(PD[i]?' '+fmtD(parse(PD[i])):''):'')+'</h3><p>'+l.h+'</p><p class="note">Daily target: '+esc(l.r)+'</p></div></div>').join('');
}
function renderFast(){fastMilestones();const b=bodyClock(),fs=E['c-fast']&&E['c-fast'].start,h=b.h,p=Math.min(1,h/b.goal),C=2*Math.PI*45;
 $('ring').innerHTML='<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="var(--line)" stroke-width="8"/><circle cx="50" cy="50" r="45" fill="none" stroke="var(--or)" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(C*p)+' '+C+'" transform="rotate(-90 50 50)"/></svg><div><div class="big">'+Math.floor(h)+':'+pad(Math.floor(h%1*60))+'</div><small>'+(fs?(h<FH()?'Dinner at '+fmtT(fs+FH()*36e5):'24 hours done!'):'since you last ate')+'</small></div>';
 $('fhead').textContent=fs?'Fasting: '+(h<FH()?hm(FH()-h)+' to go':'goal reached'):'Body clock';
 setTimeout(()=>{if(!PLAN().fast&&!fs)$('fbtns').querySelectorAll('h3,.form').forEach(x=>x.remove())});
  $('fbtns').innerHTML=fs?'<div class="form" style="justify-content:center"><button class="orng" id="fend">End fast'+(h>=16?' +40':'')+'</button><button class="ghost" id="fcancel">Cancel</button></div>':
  '<p class="note" style="text-align:center">'+(b.src==='log'?'Counting from the last food you logged, '+fmtD(new Date(b.start))+' '+fmtT(b.start):'Nothing logged lately, so counting from '+(WIN()?hhT(WE()):'late last night'))+'. '+(b.fast?'Fast day: dinner at '+fmtT(b.start+FH()*36e5):windowNote())+'.</p><h3 style="text-align:center">Start the '+FH()+'-hour fast</h3><div class="form" style="justify-content:center"><button id="fnow">Start now</button></div><form class="form" id="fat" style="justify-content:center"><label>Finished dinner at<input type="time" id="ftime" value="21:00"></label><button class="ghost" type="submit">Start from then</button></form>';
 $('fmiles').innerHTML=b.fast?'<div class="mrow" style="justify-content:center">'+MS.map(m=>'<span class="mchip'+(fs&&h>=m?' on':'')+'">'+(fs&&h>=m?'✓ ':'')+m+' h · +'+XPX['fm'+m]+'</span>').join('')+'</div>'+(fs?'':'<p class="note" style="text-align:center">Fast day. Press Start (or Start from then) to earn the milestones.</p>'):'';
 const si=stageAt(h);$('stages').innerHTML=STAGES.map((x,i)=>'<li class="'+(i===si?'on':'')+(x[0]>b.goal?' far':'')+'"><span>'+x[0]+' h</span><span>'+x[1]+'</span></li>').join('');
 const f=byPre('f-'),nx=FASTL.find(v=>f.length<v);
 $('fladder').innerHTML='<p class="tip">'+f.length+' done'+(nx?'. Next trophy at '+nx+'.':'. Every ladder cleared!')+' Fast streak: '+fastStreak()+' week'+(fastStreak()===1?'':'s')+(WIN()?' · kitchen closed by '+hhT(WE())+': '+kitStreak()+' night'+(kitStreak()===1?'':'s')+' in a row':'')+'.</p><div class="meter"><i style="width:'+(nx?f.length/nx*100:100)+'%"></i></div>';
 $('fhist').innerHTML=[...f].reverse().slice(0,8).map(x=>'<li><span>'+fmtD(parse(x.date))+'</span><b>'+x.h+' h</b><button class="x" data-del="'+x.key+'">Remove</button></li>').join('');
}
function fastStreak(){const S=new Set(byPre('f-').map(x=>ymd(weekStart(parse(x.date))))),ws=weekStart();let n=0,j=S.has(ymd(ws))?0:1;while(S.has(ymd(addDays(ws,-7*j)))){n++;j++}return n}
function kitStreak(){let n=0,d=dayDate();if(!dayT(ymd(d)).includes('kitchen'))d=addDays(d,-1);for(let i=0;i<400;i++){if(d.getDay()===FASTD()){d=addDays(d,-1);continue}if(!dayT(ymd(d)).includes('kitchen'))break;n++;d=addDays(d,-1)}return n}
function render(){migrateAb();abRoll();recordWins();if($('hver'))$('hver').textContent='v'+(window.APP_VERSION||'');const X=xp(),L=Math.floor(X/300);
 $('lvname').textContent=(L+1)+' · '+LVNAMES[Math.min(L,LVNAMES.length-1)];
 $('lvbar').style.width=(X%300)/3+'%';$('lvxp').textContent=X+' XP · '+(300-X%300)+' to next level';
 if($('fixabnow'))$('fixabnow').innerHTML='Now on <b>Level '+(abLv()+1)+': '+esc(LEVELS[abLv()].n)+'</b> ('+esc(LEVELS[abLv()].r)+').';
 renderToday();renderFood();renderWeight();renderRun();renderAbs();renderFast();renderBday();renderPlanText();renderTrackers();applyExtras();renderLittle();renderCmp();renderRecipes();renderBack();renderFastTicks();renderCrave();renderBrk();renderComfy();applyFold();drawMtn();drawW();applyNoPlan()}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
 const q=e.target.closest('.q[data-q]');if(q){if(!q.classList.contains('done')&&!qShowDone&&!q.classList.contains('leaving')){q.classList.add('leaving');setTimeout(()=>toggle(q.dataset.q),matchMedia('(prefers-reduced-motion: reduce)').matches?0:360);return}if(!q.classList.contains('leaving'))toggle(q.dataset.q);return}
 if(e.target.id==='qshowdone'){qShowDone=!qShowDone;renderToday();return}
 const go=e.target.closest('[data-go]');if(go){const id=go.dataset.go;setTimeout(()=>{const el=$(id);if(el){el.classList.remove('folded');window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top+window.scrollY-12));el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}},200)}
 const rg=e.target.closest('[data-rg]');if(rg){const dn=((E['c-rgoals']&&E['c-rgoals'].done)||[]).slice(),i=dn.indexOf(rg.dataset.rg);if(i>=0)dn.splice(i,1);else{dn.push(rg.dataset.rg);pop('Gym goal +40 XP')}return save('c-rgoals',{done:dn})}
 const del=e.target.closest('[data-del]');if(del)return save(del.dataset.del,null);
 const fd=e.target.closest('[data-food]');if(fd){const f=window.__fav[+fd.dataset.food];logFood(f[0],f[1],f[2],f[3]);return}
 const qd=e.target.closest('[data-qd]');if(qd){const [i,d]=qd.dataset.qd.split(':').map(Number),L=qList().map(x=>({...x,d:x.d.slice()})),k=L[i].d.indexOf(d);if(k>=0)L[i].d.splice(k,1);else L[i].d.push(d);return saveQ(L)}
 const qr=e.target.closest('[data-qr]');if(qr){const L=qList().slice(),gone=((E['c-quests']&&E['c-quests'].gone)||[]).slice(),rm=L.splice(+qr.dataset.qr,1)[0];if(rm&&DEF[rm.id]&&!gone.includes(rm.id))gone.push(rm.id);return saveQ(L,gone)}
 const id=e.target.id;
 if(id==='fdprev'&&fdOff<90){fdOff++;renderFood()}
 if(id==='fdnext'&&fdOff>0){fdOff--;renderFood()}
 const fdd=e.target.closest('[data-fdd]');if(fdd){fdOff=+fdd.dataset.fdd;renderFood()}
 if(id==='dToday'){qOff=0;renderToday()}
 if(id==='dYest'){qOff=1;renderToday()}
 if(id==='qeditBtn'){$('qedit').classList.toggle('hide');e.target.textContent=$('qedit').classList.contains('hide')?'Edit my quests':'Done editing';renderQEdit()}
 if(id==='qreset')save('c-quests',null);
 if(id==='saver'){const ws=weekStart(),td=today(),cand=[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i))).filter(k=>k<=td&&!goodDay(k)).pop();if(cand){save('s-'+ymd(ws),{d:cand});pop('Streak saved')}}
 if(id==='sleepup'&&sleepI()<SLEEPL().length-1){save('c-sleep',{i:sleepI()+1});pop('New sleep target +60 XP')}
 if(id==='fnow'){if(dayDate().getDay()===PREF())addTick(today(),'tuedin');save('c-fast',{start:Date.now()})}
 if(id==='fcancel')save('c-fast',null);
 if(id==='fend'){const fs=E['c-fast'].start,h=(Date.now()-fs)/36e5;if(h>=16){put('f-'+today(),{h:Math.round(h*10)/10,s:fs});if(h>=20)addTick(today(),'fast');put('d-'+today(),E['d-'+today()]||{});pop('Fast done +40 XP')}put('c-after',{end:Date.now()});save('c-fast',null)}
 if(id==='abup'&&abLv()<LEVELS.length-1){save('c-ab',{...E['c-ab'],lv:abLv()+1});pop('Now on Level '+(abLv()+1))}
 if(id==='abdown'&&abLv()>0){save('c-ab',{...E['c-ab'],lv:abLv()-1});pop('Now on Level '+(abLv()+1))}
 if(id==='aalt'){abSession('alt');pop('Dead bugs logged +15 XP. It doesn\'t count today, but it doesn\'t break anything')}
 if(id==='startedit'){$('startform').classList.toggle('hide');const s=START();wInputs('s');wFill('s',s.lb);$('sdate').value=s.date}
 if(id==='askgo')ask();
});
document.addEventListener('keydown',e=>{const q=e.target.closest&&!e.target.closest('button')&&e.target.closest('.q');if(q&&(e.key===' '||e.key==='Enter')){e.preventDefault();q.click()}});
document.addEventListener('change',e=>{const n=e.target.dataset&&e.target.dataset.qn;if(n!=null){const L=qList().map(x=>({...x}));const v=e.target.value.trim();if(v)L[+n].t=v;else delete L[+n].t;saveQ(L)}});
document.addEventListener('submit',e=>{const f=e.target;
 if(f.id==='qadd'){e.preventDefault();const v=$('qnew').value.trim();if(!v)return;const L=qList().slice();L.push({id:'c'+Date.now(),t:v,d:[0,1,2,3,4,5,6]});saveQ(L);pop('Quest added')}
 if(f.id==='fat'){e.preventDefault();const [hh,mm]=$('ftime').value.split(':').map(Number);const d=new Date();d.setHours(hh,mm,0,0);if(d>new Date())d.setDate(d.getDate()-1);if(dayDate().getDay()===PREF())addTick(today(),'tuedin');save('c-fast',{start:d.getTime()})}
});
function logFood(name,kcal,p,tag,src){const n=new Date(),dd=fdOff?fdDay():today(),k='n-'+dd+'-'+pad(n.getHours())+pad(n.getMinutes())+pad(n.getSeconds())+'-'+Math.floor(Math.random()*1e3);
 if(fdOff)setTimeout(()=>pop('Logged to '+fmtD(parse(dd))),0);
 save(k,{d:dd,tm:fdOff?'--:--':pad(n.getHours())+':'+pad(n.getMinutes()),name:String(name).slice(0,60),kcal:Math.round(+kcal||0),p:Math.round(+p||0),tag:tag||'meal',...(src?{src}:{})});pop('Logged '+num(kcal)+' kcal')}
$('wform').addEventListener('submit',e=>{e.preventDefault();const v=Math.round(wRead('w')*100)/100,d=$('wdate').value||today();if(!v)return;
 const before=curLb();save('w-'+d,{lb:v});const hit=MILES().filter(m=>v<=m.lb&&before>m.lb);pop(hit.length?'Flag reached: '+hit[hit.length-1].n+'!':'+10 XP');$('wlb').value='';$('wone').value=''});
$('startform').addEventListener('submit',e=>{e.preventDefault();const v=Math.round(wRead('s')*100)/100,d=$('sdate').value;if(!v||!d)return;save('c-start',{lb:v,date:d});$('startform').classList.add('hide')});
$('xform').addEventListener('submit',e=>{e.preventDefault();const v=+$('xin').value;if(!v)return;save('x-'+($('xdate').value||today()),{in:v});pop('+10 XP');$('xin').value=''});
$('rform').addEventListener('submit',e=>{e.preventDefault();const R0=RS(),km=+$('rkm').value||(R0.week&&R0.done?PLAN().run.km0:R0.next),d=$('rdate').value||today(),mn=+$('rmin').value||0,was=maxRun();
 put('r-'+d,mn?{km,min:mn}:{km});addTick(d,'move');save('d-'+d,E['d-'+d]);{const hit=SUMS().find(s=>s.kind==='run'&&s.km<RUNG()&&km>=s.km&&was<s.km);pop(km>=RUNG()&&was<RUNG()?RK().toUpperCase()+' CLUB!':hit?sName(hit)+': summit reached!':'+20 XP')};$('rkm').value='';$('rmin').value=''});
$('stform').addEventListener('submit',e=>{e.preventDefault();const v=+$('steps').value;if(!v)return;const d=ymd(qDate()),doc={...dayDoc(d),steps:v};
 const tg=stepT(qDate().getDay());if(v>=tg&&!(doc.t||[]).includes('steps')){doc.t=[...(doc.t||[]),'steps'];pop('Steps quest done +15 XP')}else pop('+5 XP');save('d-'+d,doc)});
$('aform').addEventListener('submit',e=>{e.preventDefault();const s=Math.min(3,+$('asets').value||3),r=+$('areps').value;if(!r)return;const td=today();
 put('a-'+td+'-'+Date.now(),{lv:abLv(),sets:s,reps:r});addTick(td,'abs');save('d-'+td,E['d-'+td]);pop(s*r>45?'Logged. Ease off: quality over volume':'+15 XP');$('areps').value=''});
$('pform').addEventListener('submit',e=>{e.preventDefault();const a=+$('p1').value,b=+$('p2').value,sh=+$('p3').value;
 let lv=a===0?0:a===1?(b>=1?1:0):(b===2?2:b===1?1:0);if(sh)lv=Math.min(lv,0);
 $('pres').textContent='Start at level '+(lv+1)+': '+LEVELS[lv].n+'.'+(sh?' Shoulder sore, so start gentle with the wall stop.':' Five good roller days in a week (Mon to Sun) and you move up the next Monday.');
 save('c-ab',{...E['c-ab'],lv});});
$('favform').addEventListener('submit',e=>{e.preventDefault();const n=$('fvn').value.trim(),k=+$('fvk').value,p=+$('fvp').value||0;if(!n||!k)return;
 const L=((E['c-foods']&&E['c-foods'].list)||[]).slice();L.unshift({n,k,p,t:$('fvt').value});save('c-foods',{list:L});pop('Added to favourites');$('fvn').value='';$('fvk').value='';$('fvp').value=''});
['wdate','rdate','xdate'].forEach(i=>$(i).value=today());
wInputs('w');wFill('w',curLb());$('wlb').value='';


/* ---------- Claude estimate through your helper ---------- */
let lastEst=null;
function shrink(file){return new Promise((ok,bad)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const m=1280,s=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.82).split(',')[1])};img.onerror=()=>bad(new Error('Could not read that photo.'));img.src=u})}
function clearEst(){$('askres').innerHTML='';$('askt').value='';$('askf').value=''}
function showEst(v,fallback){lastEst={n:String(v.name||fallback||'Food').slice(0,40),k:Math.round(+v.kcal||0),p:Math.round(+v.protein_g||0),t:['meal','snack','treat','take'].includes(v.type)?v.type:'meal'};
 $('askres').innerHTML='<div class="est"><b>'+esc(lastEst.n)+'</b><div class="big2" style="font-size:40px">about '+num(lastEst.k)+' kcal</div><p class="tip">'+num(lastEst.p)+' g protein · '+esc(v.confidence||'medium')+' confidence. '+esc(v.note||'')+'</p><div class="form"><button id="estlog">Log it</button><button class="ghost" id="estfav">Log and save as favourite</button></div></div>';
 $('estlog').onclick=()=>{logFood(lastEst.n,lastEst.k,lastEst.p,lastEst.t);clearEst()};
 $('estfav').onclick=()=>{const L=((E['c-foods']&&E['c-foods'].list)||[]).slice();L.unshift(lastEst);put('c-foods',{list:L});logFood(lastEst.n,lastEst.k,lastEst.p,lastEst.t);clearEst()}}
async function ask(){const t=$('askt').value.trim(),file=$('askf').files[0];
 if(!hasAI()){$('askmsg').innerHTML='Connect Claude first: <a href="#guide">open the setup guide</a>.';return}
 if(!t&&!file){$('askmsg').textContent='Describe it or add a photo first.';return}
 $('askgo').disabled=true;$('askmsg').textContent='Estimating…';$('askres').innerHTML='';
 try{const v=await aiEstimate(t,file?await shrink(file):null);if(!isFinite(+v.kcal))throw new Error('No estimate came back.');
  showEst(v,t);$('askmsg').textContent=''}
 catch(e){$('askmsg').textContent=e.message||'Could not get an estimate.'}
 finally{$('askgo').disabled=false}}

/* ---------- barcode scanner + Open Food Facts ---------- */
let scanStream=null,scanTimer=null,zxReader=null,scanning=false;
const loadScript=src=>new Promise((ok,bad)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>bad(new Error('Could not load the scanner.'));document.head.appendChild(s)});
async function startScan(){if(scanning)return;scanning=true;$('scanbox').classList.remove('hide');$('scanmsg').textContent='Point the camera at the barcode…';$('prodres').innerHTML='';
 const v=$('scanvid');
 try{
  if('BarcodeDetector' in window){const fm=await BarcodeDetector.getSupportedFormats();const want=['ean_13','ean_8','upc_a','upc_e'].filter(f=>fm.includes(f));
   if(want.length){const det=new BarcodeDetector({formats:want});scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});v.srcObject=scanStream;await v.play();
    const tick=async()=>{if(!scanning)return;try{const r=await det.detect(v);if(r.length){gotCode(r[0].rawValue);return}}catch(e){}scanTimer=setTimeout(tick,200)};tick();return}}
  if(!window.ZXing)await loadScript('https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js');
  const hints=new Map();hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,[ZXing.BarcodeFormat.EAN_13,ZXing.BarcodeFormat.EAN_8,ZXing.BarcodeFormat.UPC_A,ZXing.BarcodeFormat.UPC_E]);
  zxReader=new ZXing.BrowserMultiFormatReader(hints);
  await zxReader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},v,res=>{if(res&&scanning)gotCode(res.getText())});
 }catch(e){$('scanmsg').textContent=e&&e.name==='NotAllowedError'?'Camera blocked. Allow camera access for this site in your phone settings, or type the number below.':'Camera not available here. Type the barcode number below.';stopScan(true)}}
function stopScan(keepBox){scanning=false;clearTimeout(scanTimer);if(zxReader){try{zxReader.reset()}catch(e){}zxReader=null}
 if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}const v=$('scanvid');if(v)v.srcObject=null;if(!keepBox)$('scanbox').classList.add('hide')}
function gotCode(code){stopScan(true);$('scanvid').parentNode.classList.add('hide');if(navigator.vibrate)navigator.vibrate(60);lookup(code)}
const prodCache={};
async function lookup(code){code=String(code).replace(/\D/g,'');if(code.length<6){$('scanmsg').textContent='That number looks too short.';return}
 const saved=((E['c-foods']&&E['c-foods'].list)||[]).find(f=>f.bc===code);
 $('scanbox').classList.remove('hide');$('scanmsg').textContent='Barcode '+code;
 $('prodres').innerHTML='<p class="tip">Looking it up…</p>';
 try{let p=prodCache[code];
  if(!p){const r=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'.json?fields=product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,product_quantity,quantity');
   const j=await r.json();if(j.status!==1||!j.product)throw new Error('notfound');p=prodCache[code]=j.product}
  const n=p.nutriments||{},k100=+n['energy-kcal_100g']||(+n.energy_100g?n.energy_100g/4.184:0),p100=+n.proteins_100g||0;
  const name=((p.brands?String(p.brands).split(',')[0]+' ':'')+(p.product_name_en||p.product_name||'Product')).slice(0,40);
  if(!k100)throw new Error('nokcal');
  const sv=+p.serving_quantity||0,pk=+p.product_quantity||0;
  const opts=[];if(sv)opts.push(['1 serving ('+num(sv)+' g)',sv]);else opts.push(['100 g',100]);if(pk&&pk!==sv&&pk<=500)opts.push(['Whole pack ('+num(pk)+' g)',pk]);if(sv)opts.push(['100 g',100]);
  $('prodres').innerHTML='<div class="est"><b>'+esc(name)+'</b><p class="tip">'+num(k100)+' kcal and '+(Math.round(p100*10)/10)+' g protein per 100 g</p>'+
   '<div class="form" id="portions">'+opts.map((o,i)=>'<button class="'+(i?'ghost ':'')+'sm" data-g="'+o[1]+'">Log '+esc(o[0])+'</button>').join('')+'</div>'+
   '<form class="form" id="gform"><label>Or grams<input type="number" id="grams" min="1" max="3000" inputmode="decimal" value="'+(sv||100)+'"></label><button type="submit">Log</button></form>'+
   '<label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" id="pfav" style="width:22px;min-height:22px"'+(saved?'':' checked')+'> Save to my favourites</label><p class="note" id="gcalc"></p></div>';
  const calc=g=>({k:Math.round(k100*g/100),p:Math.round(p100*g/100)});
  const upd=()=>{const c=calc(+$('grams').value||0);$('gcalc').textContent=num(c.k)+' kcal · '+c.p+' g protein for '+num(+$('grams').value||0)+' g'};upd();$('grams').oninput=upd;
  const logIt=g=>{const c=calc(g),nm=name+(g===sv?'':' ('+num(g)+' g)');
   if($('pfav').checked&&!saved){const L=((E['c-foods']&&E['c-foods'].list)||[]).slice();L.unshift({n:nm,k:c.k,p:c.p,t:'snack',bc:code});put('c-foods',{list:L})}
   logFood(nm,c.k,c.p,'snack','bc');$('prodres').innerHTML='';$('scanbox').classList.add('hide')};
  $('portions').onclick=e=>{const b=e.target.closest('[data-g]');if(b)logIt(+b.dataset.g)};
  $('gform').onsubmit=e=>{e.preventDefault();const g=+$('grams').value;if(g)logIt(g)};
 }catch(e){$('prodres').innerHTML='<div class="est"><p class="tip">'+(e.message==='nokcal'?'Found it, but it has no calorie figures yet.':e.message==='notfound'?'That barcode isn\'t in the Open Food Facts database yet.':'Could not look it up just now (are you online?).')+' Take a photo of the nutrition label and use Ask Claude below instead.</p></div>'}}

/* ---------- UK menus ---------- */
let menuChain='';
const GENERIC=['Pizza','Football ground','Chippy','Chinese','Indian','Coffee shop','Extras'];
function renderMenus(){const M=window.MENUS||[],chains=[...new Set(M.map(x=>x[0]))],q=($('msearch').value||'').trim().toLowerCase();
 $('mchains').innerHTML=['All',...chains].map(c=>'<button class="dchip'+((c==='All'?'':c)===menuChain?' on':'')+'" data-chain="'+esc(c==='All'?'':c)+'">'+esc(c)+'</button>').join('');
 const hits=M.map((x,i)=>[x,i]).filter(([x])=>(!menuChain||x[0]===menuChain)&&(!q||(x[0]+' '+x[1]).toLowerCase().includes(q)));
 $('mlist').innerHTML=(!menuChain&&!q)?'<p class="tip">Pick a place or search, e.g. "zinger", "naan", "big mac".</p>':hits.length?hits.slice(0,40).map(([x,i])=>'<button class="fd'+(x[4]==='treat'?' treat':'')+'" data-menu="'+i+'">'+esc(x[1])+'<small>'+esc(x[0])+' · '+num(x[2])+' kcal · '+x[3]+' g</small></button>').join(''):'<p class="tip">Nothing matches. Try Ask Claude below.</p>'}

/* ---------- extras and tabs on/off (plan.extras, plan.tabs) ---------- */
const EXTRAS=[['barcode','Barcode scanner','#bccard'],['menus','UK takeaway menus','#menucard'],['recipes','Fakeaway recipes and Ask Claude for one','#reccard'],['compare','Meal comparer','#cmpcard'],['crave','Craving timer','#cravecard,.bccrave'],['clock','Body clock','#fastbar'],['back','Back care','#backcard'],['timer','Timer with voice','.tmhead'],['wins','Little wins and XP','.lvl,[id^="lw-"],#trophycard'],['waist','Waist measuring','#waistcard']];
const TABS=[['food','Food'],['weight','Weight'],['run','Run'],['abs','Training'],['fast','Fast']];
const exOn=id=>{const x=PLAN().extras;return !x||x.includes(id)}, tabOn=id=>{const t=PLAN().tabs;return !t||t.includes(id)};
function applyExtras(){document.querySelector('#nav a[data-v="abs"]').lastChild.textContent=planDone()?trainName(PLAN()):'Training';document.body.classList.toggle('noroller',!hasRoller());
 let st=$('xstyle');if(!st){st=document.createElement('style');st.id='xstyle';document.head.appendChild(st)}
 st.textContent=EXTRAS.filter(x=>!exOn(x[0])).map(x=>x[2]+'{display:none!important}').join('')+TABS.filter(t=>!tabOn(t[0])).map(t=>'#nav a[data-v="'+t[0]+'"],#v-'+t[0]+'{display:none!important}').join('')}
function renderExtras(){if(!$('extras'))return;
 const box=(k,id,t,on)=>'<label class="xrow"><input type="checkbox" data-'+k+'="'+id+'"'+(on?' checked':'')+'> '+esc(t)+'</label>';
 $('extras').innerHTML=EXTRAS.map(x=>box('ex',x[0],x[1],exOn(x[0]))).join('');
 $('tabsel').innerHTML=TABS.map(t=>box('tb',t[0],tabLabel(t[0]),tabOn(t[0]))).join('')}
document.addEventListener('change',e=>{const c=e.target.closest('[data-ex],[data-tb]');if(!c)return;
 const ex=c.dataset.ex!=null,key=ex?'extras':'tabs',all=(ex?EXTRAS:TABS).map(x=>x[0]),cur=PLAN()[key]||all,id=ex?c.dataset.ex:c.dataset.tb;
 const nxt=c.checked?[...new Set([...cur,id])]:cur.filter(x=>x!==id);save('c-plan',{...(E['c-plan']||{}),[key]:nxt});applyExtras()});
/* ---------- settings, backup, summit date ---------- */
const BDAY=()=>SUMS()[0].date;        /* main summit */
const WDATE=()=>PLAN().goal.date;      /* weight */
const runDue=(P=PLAN())=>{const R=SUMS(P).filter(s=>s.kind==='run').sort((a,b)=>b.km-a.km);return (R[0]||SUMS(P)[0]).date};
function applyTheme(){const t=cfg.theme||'light';if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;document.querySelectorAll('[data-thm]').forEach(b=>b.classList.toggle('on',b.dataset.thm===t))}
document.addEventListener('click',e=>{const b=e.target.closest('[data-thm]');if(!b)return;cfg.theme=b.dataset.thm;wr(CFG,cfg);applyTheme();drawMtn();drawW()});
/* Colours: navy and orange to start; presets or any two colours of their own. Saved per device in cfg.col. */
const COLS=[['Navy',null],['Forest','#1f5130','#e0a419'],['Claret','#6d1a36','#5fb3e6'],['Red','#b3121b','#1b1b1b'],['Royal','#1d4fb8','#f2c230'],['Purple','#4b2a7b','#f08c2e'],['Teal','#0f5e63','#ff6b5a'],['Black and gold','#16171a','#d6a520']];
const DEFCOL={main:'#0b2a4a',acc:'#d9480f'};
function renderCols(){const el=$('swatches');if(!el)return;const c=cfg.col||DEFCOL;
 el.innerHTML=COLS.map((x,i)=>{const m=x[1]||DEFCOL.main,a=x[2]||DEFCOL.acc,on=(cfg.col?cfg.col.main===m&&cfg.col.acc===a:!x[1]);return '<button type="button" class="sw'+(on?' on':'')+'" data-col="'+i+'" aria-label="'+esc(x[0])+'" title="'+esc(x[0])+'" style="background:'+m+'"><i style="background:'+a+'"></i></button>'}).join('');
 $('colmain').value=c.main;$('colacc').value=c.acc}
function setCol(c){cfg.col=c&&!(c.main===DEFCOL.main&&c.acc===DEFCOL.acc)?c:null;if(!cfg.col)delete cfg.col;wr(CFG,cfg);window.applyCol(cfg.col);renderCols();drawMtn();drawW()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-col]');if(!b)return;const x=COLS[+b.dataset.col];setCol(x[1]?{main:x[1],acc:x[2]}:null)});
document.addEventListener('input',e=>{if(e.target.id==='colmain'||e.target.id==='colacc')setCol({main:$('colmain').value,acc:$('colacc').value})});
function renderSettings(){applyTheme();renderCols();renderExtras();$('linknew').classList.toggle('hide',syncOn());$('linkold').classList.toggle('hide',!syncOn());$('cfgurl').value=cfg.url||'';$('cfgtok').value=cfg.token||'';$('cfgbday').value=BDAY();
 $('appver').textContent=window.APP_VERSION||'?';
 $('chlog').innerHTML=(window.CHANGELOG||[]).map(v=>'<h4>'+esc(v[0])+'<span>'+esc(v[1])+'</span></h4><ul>'+v[2].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>').join('')}
async function latestVersion(){const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});return (await r.json()).version}
function checkVersion(){latestVersion().then(v=>{if(v&&v!==window.APP_VERSION)showBanner('Version '+esc(v)+' is ready. <button type="button" onclick="forceUpdate()">Update now</button>')}).catch(()=>{})}
document.addEventListener('click',async e=>{if(e.target.id!=='updchk')return;$('updmsg').textContent='Checking…';
 try{const v=await latestVersion();if(v&&v!==window.APP_VERSION){$('updmsg').textContent='Updating to '+v+'…';forceUpdate()}
  else $('updmsg').innerHTML='You\'re up to date. <button type="button" class="ghost sm" onclick="forceUpdate()">Reload anyway</button>'}
 catch(err){$('updmsg').textContent='Couldn\'t check: are you online?'}});
/* ---------- link another device with a 6-digit code ---------- */
const HELPER_DEFAULT='';
let pairTimer=null;
async function showPairCode(){if(!syncOn())return;$('pairgo').disabled=true;$('paircode').innerHTML='<p class="note">Making a code…</p>';
 try{const v=await api('/pair',{method:'POST'}),c=String(v.code);clearInterval(pairTimer);
  const tick=()=>{const s=Math.max(0,Math.round((v.expires-Date.now())/1000));
   if(!s){clearInterval(pairTimer);$('paircode').innerHTML='<p class="note">That code has run out. Make a new one when you\'re ready.</p>';$('pairgo').disabled=false;return}
   $('paircode').innerHTML='<div class="pcode" aria-label="Linking code '+c.split('').join(' ')+'">'+c.slice(0,3)+' '+c.slice(3)+'</div><p class="note">Works once · '+Math.floor(s/60)+':'+pad(s%60)+' left</p>'};
  tick();pairTimer=setInterval(tick,1000)}
 catch(e){$('paircode').innerHTML='<p class="note">'+esc(e.message||'Could not make a code. Are you online?')+'</p>'}
 finally{setTimeout(()=>{$('pairgo').disabled=false},1500)}}
async function claimCode(){const code=$('claimin').value.replace(/\D/g,'');
 if(code.length!==6){$('claimmsg').textContent='Type all 6 digits.';return}
 if(!(cfg.url||HELPER_DEFAULT)){$('claimmsg').textContent='Linking a second device isn\'t ready yet.';return}
 $('claimgo').disabled=true;$('claimmsg').textContent='Linking…';const url=(cfg.url||HELPER_DEFAULT).replace(/\/+$/,'');
 try{const r=await fetch(url+'/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.token)throw new Error(j.error||'That code didn\'t work.');
  cfg.url=url;cfg.token=j.token;cfg.synced=false;wr(CFG,cfg);$('claimin').value='';renderSettings();$('cfgmsg').textContent='Linked. Sync and Claude estimates are on.';pop('Device linked');pull()}
 catch(e){$('claimmsg').textContent=e.message||'Could not reach the helper. Are you online?'}
 finally{$('claimgo').disabled=false}}
document.addEventListener('click',e=>{if(e.target.id==='pairgo')showPairCode()});
$('claimform').addEventListener('submit',e=>{e.preventDefault();claimCode()});
async function testSync(){cfg.url=$('cfgurl').value.trim();cfg.token=$('cfgtok').value.trim();wr(CFG,cfg);{const v=$('cfgbday').value;if(v&&v!==BDAY()){const p=E['c-plan']||{},P=PLAN(),L=p.summits&&p.summits.length?p.summits.map((s,i)=>i?s:{...s,date:v}):null,wd=!L||L[0].kind==='weight'||(!changesWeight(P)&&!wSum(P));save('c-plan',{...p,...(L?{summits:L}:{}),...(wd?{goal:{...(p.goal||{}),date:v}}:{})})}}render();
 if(!syncOn()){$('cfgmsg').textContent='Saved.';return}
 $('cfgmsg').textContent='Checking…';try{await api('/ping');$('cfgmsg').textContent='Connected. Sync is on.';pull()}catch(e){$('cfgmsg').textContent=e.status===401?'The helper answered, but the token is wrong.':'Could not reach the helper. Check the address.'}}
function backup(){const blob=new Blob([JSON.stringify({app:'summitf',saved:new Date().toISOString(),entries:E},null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='summit-backup-'+today()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);$('bkmsg').textContent='Backup saved to your downloads.'}
async function restore(file){try{const j=JSON.parse(await file.text());if(!j||typeof j.entries!=='object')throw 0;for(const k in j.entries)put(k,j.entries[k]);keepLocal();render();$('bkmsg').textContent='Restored '+Object.keys(j.entries).length+' entries.'}catch(e){$('bkmsg').textContent='That file is not a Summit backup.'}}
/* Plan text: your week, fasting times, weigh-in. */
function renderPlanText(){const P=PLAN();
 if($('weekplan'))$('weekplan').innerHTML=[1,2,3,4,5,6,0].map(g=>{const b=[...actsOn(g).map(a=>esc(a.t))];if(isRunDay(g))b.push('Move: run, walk or gym');if(g===FASTD())b.push('Fast day');if(TREAT()&&TREAT().day===g)b.push(esc(TREAT().t));return '<li><b>'+DN[g]+'</b><span>'+(b.join(', ')||'Rest')+'</span></li>'}).join('');
 if($('fastplan')){let h='<h3>Your eating plan</h3>';
  if(P.fast)h+='<p><b>Weekly '+FH()+'-hour fast: dinner '+DAYNAMES[PREF()]+' to dinner '+DAYNAMES[FASTD()]+'.</b> Start the timer when you finish '+DAYNAMES[PREF()]+'\'s dinner, then water, black coffee or tea until the same time '+DAYNAMES[FASTD()]+'. You still eat every calendar day.</p>';
  if(WIN())h+='<p><b>'+(P.fast?'Every other day':'Every day')+': eat between '+hhT(WS())+' and '+hhT(WE())+'.</b> The kitchen closing at '+hhT(WE())+' is what takes the late-night snacks out.</p>';
  if(TREAT())h+='<p><b>'+DAYNAMES[TREAT().day]+':</b> '+esc(TREAT().t)+'. Planned and guilt free.</p>';
  if(!P.fast&&!WIN()&&!TREAT())h+='<p>No set fast or eating window. Track your food and aim for about '+num(KCAL())+' kcal a day.</p>';
  $('fastplan').innerHTML=h}
 if($('weighnote')&&!$('weighnote').dataset.done){$('weighnote').dataset.done=1;$('weighnote').insertAdjacentText('afterbegin',DAYNAMES[P.weighDay]+' morning, after the loo and before breakfast: that\'s the official one.')}}
const fmtRate=lb=>UNIT()==='kg'?(Math.round(lb*KG*10)/10)+' kg':(Math.round(lb*10)/10)+' lb';
function renderBday(){if(!$('bday'))return;const A=SS_ALL(),td=today(),open=A.filter(S=>!S.done),ahead=open.filter(S=>S.s.date>=td).sort((a,b)=>a.s.date<b.s.date?-1:1)[0];
 const lb=curLb(),al=abLv(),xs=byPre('x-'),fc=byPre('f-').length,s7=steps7(),lastX=xs.length?xs[xs.length-1].in:0,many=A.length>1;
 const rows=[
  ...(()=>{const R=[],by=d=>'By '+fmtDue(parse(d))+' · ',gone=d=>d<td,
    wr=(nm,d,pre)=>{if(wHit(GOAL()))return [nm,'done','Reached!'];if(gone(d))return [nm,'push','The date ('+fmtDue(parse(d))+') has passed'];
     const need=Math.abs(lb-GOAL())/Math.max(1,(parse(d)-dayDate())/(7*864e5));return [nm,need<=1.25?'on track':need<=1.75?'push':'stretch',pre+fmtRate(need)+' a week from here']},
    rr=(nm,km,d,pre)=>{if(maxRun()>=km)return [nm,'done','Done!'];const e=runEta(km);if(!e)return [nm,'push','Keep logging runs'];const ok=ymd(e)<=d;
     return [nm,ok?'on track':'push',pre+'Due '+fmtDue(e)+(ok?'':', after your summit date')]};
   A.forEach(S=>{const nm=esc(S.nm),d=S.s.date,pre=many?by(d):'';
    if(S.k==='run')R.push(rr(nm,S.s.km,d,pre));
    else if(S.k==='steps')R.push([nm,S.done?'done':gone(d)?'push':'step by step',!S.done&&gone(d)?'The date ('+fmtDue(parse(d))+') has passed. '+S.now+' steps done':(S.done?'':pre)+S.now+' steps done']);
    else R.push(WDIR()?wr(nm,d,pre):[nm,'step by step',pre+'Hold steady around '+fmtW(GOAL())])});
   if(!wSum()&&WDIR())R.push(wr('Weight: '+fmtW(GOAL()),WDATE(),many?by(WDATE()):''));
   if(sideRun())R.push(rr(RK()+' run',RUNG(),runDue(),''));
   if(tabOn('abs')){const w=sessWeek();if(hasRoller())R.push(['Ab roller: on your feet',al>=4?'done':'step by step',al>=4?'Done! Standing to the wall':'Level '+(al+1)+' now, one small step at a time']);
    else if(w.m)R.push([esc(trainName(PLAN())),w.n>=w.m?'done':'step by step',w.n+' of '+w.m+' sessions this week'])}
   return R})(),
  ...(PLAN().waist?[['Waist under '+PLAN().waist+' in',lastX&&lastX<PLAN().waist?'done':xs.length?'on track':'push',xs.length?'Now '+lastX+' in':'Measure on '+DAYNAMES[PLAN().weighDay]]]:[]),
  ['Steps: '+num(PLAN().steps.move)+' a day average',s7>=PLAN().steps.move?'done':s7>=PLAN().steps.move*.75?'on track':'push',s7?num(s7)+' now':'Log steps on Today'],
  ...(PLAN().fast?[['Weekly fast',fc?'on track':'push',fc+' done so far, one a week']]:[])];
 const col={'done':'var(--or2)','on track':'var(--blue)','push':'var(--or2)','stretch':'var(--mut)'};
 const days=ahead?Math.round((parse(ahead.s.date)-dayDate())/864e5):0;
 $('bday').innerHTML='<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h3>'+(!open.length?(many?'All summits reached!':'Summit reached!'):!ahead?(many?'Summit dates have been and gone':'Summit day has been and gone!'):(many?'Road to the summits':'Road to the summit')+' · '+fmtDY(parse(ahead.s.date)))+'</h3>'+(ahead?'<span class="big2" style="font-size:34px">'+Math.ceil(days/7)+' week'+(Math.ceil(days/7)===1?'':'s')+'</span>':'')+'</div>'+
  (ahead&&many?'<p class="note" style="margin:0">Next up: '+esc(ahead.nm)+'</p>':'')+(!ahead?'<p class="tip">Every target from here is a bonus.</p>':'')+
  rows.map(r=>'<div class="tg"><span><b>'+r[0]+'</b><br><span class="note">'+esc(r[2])+'</span></span><small style="color:'+col[r[1]]+';font-weight:700">'+(r[1]==='done'?'✓ done':r[1])+'</small></div>').join('')}

/* ---------- events for the new parts ---------- */
document.addEventListener('click',e=>{const id=e.target.id;
 if(id==='scango'){$('scanvid').parentNode.classList.remove('hide');startScan()}
 if(id==='scanstop')stopScan();
 if(id==='cfgsave')testSync();
 if(id==='bkdown')backup();
 const ch=e.target.closest('[data-chain]');if(ch){menuChain=ch.dataset.chain;renderMenus()}
 const mn=e.target.closest('[data-menu]');if(mn){const x=window.MENUS[+mn.dataset.menu];logFood(GENERIC.includes(x[0])?x[1]:x[0]+' '+x[1],x[2],x[3],x[4])}
});
$('codeform').addEventListener('submit',e=>{e.preventDefault();stopScan(true);$('scanvid').parentNode.classList.add('hide');lookup($('codein').value)});
$('msearch').addEventListener('input',renderMenus);
$('bkup').addEventListener('change',e=>{if(e.target.files[0])restore(e.target.files[0]);e.target.value=''});

/* ---------- meal comparer ---------- */
const CMPK='summitf-cmp';
const PRESETS=[
 ['Friday takeaway',['Chinese','Indian','Chippy'],[['Sweet & sour chicken (battered)','Egg fried rice','Prawn crackers, bag'],['Chicken tikka masala','Pilau rice','Plain naan'],['Cod & chips, regular','Mushy peas']]],
 ['Burger run',["McDonald's",'Burger King','KFC'],[["McDonald's Big Mac","McDonald's Fries, medium",'Regular cola 500 ml'],['Burger King Whopper','Burger King Fries, medium','Regular cola 500 ml'],['KFC Zinger burger','KFC Fries, regular','Regular cola 500 ml']]],
 ['Chicken night',['KFC',"Nando's",'Fakeaway'],[['KFC Original Recipe chicken piece (average)','KFC Original Recipe chicken piece (average)','KFC Fries, regular','KFC Coleslaw, regular'],["Nando's Half chicken","Nando's Peri chips, regular"],['Fakeaway: Peri-peri chicken with spicy rice and corn']]],
 ['Pizza night',["Domino's",'Chicago Town','Fakeaway'],[["Domino's Medium pepperoni, whole"],['Chicago Town stuffed crust, whole'],['Fakeaway: Wrap pizzas (two of them)']]],
 ['Curry night',['Korma','Jalfrezi','Fakeaway'],[['Chicken korma','Pilau rice','Peshwari naan'],['Chicken jalfrezi','Boiled rice'],['Fakeaway: Chicken tikka masala and pilau rice','Fakeaway: Two-ingredient garlic naan']]]
];
function cmpSrc(){const out=[],seen=new Set(),add=(n,k,p,t)=>{if(!seen.has(n)){seen.add(n);out.push({n,k:+k||0,p:+p||0,t})}};
 ((E['c-foods']&&E['c-foods'].list)||[]).forEach(f=>add(f.n,f.k,f.p,f.t));
 [...(window.RECIPES||[]),...((E['c-recipes']&&E['c-recipes'].list)||[])].forEach(r=>add('Fakeaway: '+r.n,r.k,r.p,'meal'));
 FOODS.forEach(f=>add(f[0],f[1],f[2],f[3]));
 (window.MENUS||[]).forEach(x=>add(GENERIC.includes(x[0])?x[1]:x[0]+' '+x[1],x[2],x[3],x[4]));return out}
let cmp=rd(CMPK);
function cmpPreset(i){const src=cmpSrc(),f=n=>src.find(s=>s.n===n);cmp={open:null,name:PRESETS[i][0],labels:PRESETS[i][1].slice(),plates:PRESETS[i][2].map(pl=>pl.map(f).filter(Boolean))};wr(CMPK,cmp);renderCmp()}
function plateTot(pl){return pl.reduce((a,x)=>({k:a.k+x.k,p:a.p+x.p}),{k:0,p:0})}
const cmpLab=i=>(cmp&&cmp.labels&&cmp.labels[i])||'';
const cmpName=i=>'ABC'[i]+(cmpLab(i)?' ('+cmpLab(i)+')':'');
function renderHits(){if(cmp.open==null){$('cmphits').innerHTML='';return}
 const q=($('cmpq').value||'').trim().toLowerCase();
 $('cmphits').innerHTML=q.length<2?'<p class="note" style="grid-column:1/-1">Type 2 or more letters: burger, curry, pizza, naan, or fakeaway for the lighter home versions.</p>':
  (cmpSrc().filter(s=>s.n.toLowerCase().includes(q)).slice(0,14).map(s=>'<button class="fd'+(s.t==='treat'?' treat':'')+'" data-cadd="'+esc(s.n)+'">'+esc(s.n)+'<small>'+num(s.k)+' kcal · '+num(s.p)+' g</small></button>').join('')||'<p class="tip" style="grid-column:1/-1">Nothing matches. Add it yourself below.</p>')}
function renderCmp(){if(!$('cmpcard'))return;if(!cmp||!cmp.plates){cmpPreset(0);return}
 if(!('open' in cmp))cmp.open=null;
 const L='ABC',kg=curLb()*0.4536,bd=parse(WDATE()),wks=Math.max(0,(bd-dayDate())/(7*864e5)),o=cmp.open;
 $('cmppre').innerHTML=PRESETS.map((p,i)=>'<button class="dchip'+(cmp.name===p[0]?' on':'')+'" data-pre="'+i+'">'+esc(p[0])+'</button>').join('')+'<button class="dchip" data-pre="clear">Build your own</button>';
 const T=cmp.plates.map(plateTot),used=[0,1,2].filter(i=>cmp.plates[i].length);
 $('cmpplates').innerHTML=[0,1,2].map(i=>'<div class="plate'+(o===i?' act':'')+'"><div class="ph"><b>'+L[i]+'</b><span>'+num(T[i].k)+' kcal</span></div>'+(cmpLab(i)?'<div class="plab">'+esc(cmpLab(i))+'</div>':'')+
  cmp.plates[i].map((x,j)=>'<div class="pi"><span>'+esc(x.n)+'</span><button class="x" data-crm="'+i+':'+j+'" aria-label="Remove '+esc(x.n)+'">×</button></div>').join('')+
  '<button class="sm ghost" data-cplus="'+i+'" aria-expanded="'+(o===i)+'">'+(o===i?'Adding here…':'+ Add food')+'</button>'+
  (cmp.plates[i].length?'<button class="sm" data-clog="'+i+'">I\'m having '+L[i]+': log it</button>':'')+'</div>').join('');
 $('cmpadd').classList.toggle('hide',o==null);
 if(o!=null){$('cmpaddh').textContent='Adding to '+cmpName(o);if(document.activeElement!==$('cmplab'))$('cmplab').value=cmpLab(o)}
 renderHits();
 if(used.length<1){$('cmptable').innerHTML='';$('cmpverdict').classList.add('hide');return}
 const lo=Math.min(...used.map(i=>T[i].k)),hiP=Math.max(...used.map(i=>T[i].p)),best=(i,v,low)=>used.length>1&&(low?v===lo:v===hiP)?' class="best"':'';
 const rows=[
  ['Calories',i=>num(T[i].k),i=>best(i,T[i].k,1)],
  ['Protein',i=>num(T[i].p)+' g',i=>best(i,T[i].p,0)],
  ['Share of your day',i=>Math.round(T[i].k/KCAL()*100)+'%'],
  ...(tabOn('run')?[['Run to burn it off',i=>(T[i].k/kg).toFixed(1)+' km · '+Math.round(T[i].k/kg*6)+' min']]:[]),
  ['Or walk it off',i=>num(Math.round(T[i].k/(kg*0.0005)/100)*100)+' steps'],
  ['Fills you up (protein per 100 kcal)',i=>T[i].k?(T[i].p/T[i].k*100).toFixed(1)+' g':'–']];
 $('cmptable').innerHTML='<tr><th></th>'+used.map(i=>'<th>'+L[i]+(cmpLab(i)?'<div class="note" style="font:600 12px Barlow">'+esc(cmpLab(i))+'</div>':'')+'</th>').join('')+'</tr>'+rows.map(r=>'<tr><td>'+r[0]+'</td>'+used.map(i=>'<td'+(r[2]?r[2](i):'')+'>'+r[1](i)+'</td>').join('')+'</tr>').join('');
 const v=$('cmpverdict');
 if(used.length<2){v.classList.remove('hide');v.textContent='Add a second meal to compare.';return}
 const s=used.slice().sort((a,b)=>T[a].k-T[b].k),li=s[0],hi=s[s.length-1],diff=T[hi].k-T[li].k,lb=diff*2*wks/3500,left=Math.max(1,curLb()-GOAL());
 let txt=cmpName(li)+' saves '+num(diff)+' kcal against '+cmpName(hi)+', about '+(diff/kg).toFixed(1)+' km of running.';
 if(losing()&&wks>=1&&diff>0)txt+=' Choose it twice a week until '+bd.toLocaleDateString('en-GB',{day:'numeric',month:'long'})+' and that\'s roughly '+lb.toFixed(1)+' lb, '+Math.min(100,Math.round(lb/left*100))+'% of what\'s left to '+fmtW(GOAL())+'.';
 if(T[hi].p-T[li].p>=15)txt+=' '+cmpName(hi)+' has '+num(T[hi].p-T[li].p)+' g more protein, so add a shake or yoghurt to '+L[li]+' to stay full.';
 else if(T[li].p>=T[hi].p+10)txt+=' And '+L[li]+' has more protein too. Easy choice.';
 v.classList.remove('hide');v.textContent=txt}
function cmpOpen(i){cmp.open=i;wr(CMPK,cmp);$('cmpq').value='';renderCmp();if(i!=null){$('cmpownbox').open=false;const a=$('cmpadd');window.scrollTo(0,Math.max(0,a.getBoundingClientRect().top+window.scrollY-80));setTimeout(()=>$('cmpq').focus({preventScroll:true}),50)}}
document.addEventListener('click',e=>{
 const pr=e.target.closest('[data-pre]');if(pr){if(pr.dataset.pre==='clear'){cmp={open:null,name:'',labels:['','',''],plates:[[],[],[]]};wr(CMPK,cmp);cmpOpen(0)}else cmpPreset(+pr.dataset.pre);return}
 const pl=e.target.closest('[data-cplus]');if(pl){const i=+pl.dataset.cplus;cmpOpen(cmp.open===i?null:i);return}
 if(e.target.id==='cmpclose'){cmpOpen(null);$('cmpcard').scrollIntoView({block:'start'});return}
 const ad=e.target.closest('[data-cadd]');if(ad&&cmp.open!=null){const it=cmpSrc().find(s=>s.n===ad.dataset.cadd);if(it){cmp.plates[cmp.open].push(it);cmp.name='';wr(CMPK,cmp);$('cmpq').value='';renderCmp();pop('Added to '+'ABC'[cmp.open]);$('cmpq').focus({preventScroll:true})}return}
 const rm=e.target.closest('[data-crm]');if(rm){const [i,j]=rm.dataset.crm.split(':').map(Number);cmp.plates[i].splice(j,1);cmp.name='';wr(CMPK,cmp);renderCmp();return}
 const lg=e.target.closest('[data-clog]');if(lg){const i=+lg.dataset.clog,T=cmp.plates.map(plateTot),used=[0,1,2].filter(k=>cmp.plates[k].length);
  const lightest=used.length>1&&T[i].k===Math.min(...used.map(k=>T[k].k));
  if(lightest){addTick(today(),'cmppick');put('d-'+today(),E['d-'+today()])}
  cmp.plates[i].forEach(x=>logFood(x.n,x.k,x.p,x.t));if(lightest)pop('Smart pick +10 XP');return}
});
$('cmpq').addEventListener('input',renderHits);
$('cmplab').addEventListener('input',e=>{if(cmp.open==null)return;cmp.labels=cmp.labels||['','',''];cmp.labels[cmp.open]=e.target.value.trim().slice(0,24);cmp.name='';wr(CMPK,cmp);renderCmp()});
$('cmpown').addEventListener('submit',e=>{e.preventDefault();if(cmp.open==null)return;const n=$('cown_n').value.trim(),k=+$('cown_k').value,p=+$('cown_p').value||0;if(!n||!k)return;
 cmp.plates[cmp.open].push({n,k,p,t:'meal'});cmp.name='';wr(CMPK,cmp);
 if($('cown_fav').checked){const L=((E['c-foods']&&E['c-foods'].list)||[]).slice();if(!L.some(x=>x.n===n)){L.unshift({n,k,p,t:'meal'});put('c-foods',{list:L});keepLocal()}}
 $('cown_n').value='';$('cown_k').value='';$('cown_p').value='';$('cown_fav').checked=false;renderCmp();pop('Added to '+'ABC'[cmp.open])});

/* ---------- little goals ---------- */
function littleGoals(){const td=today(),ws=weekStart(),wk=ymd(ws),K=[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i))),past=K.filter(k=>k<td),upto=K.filter(k=>k<=td),g0=dayDate().getDay();
 const fd=k=>foodsOn(k),late=f=>{const h=+String(f.tm).slice(0,2);return h>=WE()||h<5},kc=k=>fd(k).reduce((a,x)=>a+(+x.kcal||0),0);
 const ql=qList().filter(q=>q.d.includes(g0)),t=dayT(td),done=ql.filter(q=>t.includes(q.id)).length,stT=stepT(g0),G=[];
 // Today
 G.push({id:'t4q',tab:'today',per:'day',t:'4 quests done today',c:done,n:4});
 G.push({id:'tsweep',tab:'today',per:'day',t:'Clean sweep: every quest today',c:done,n:Math.max(1,ql.length)});
 G.push({id:'tsteps',tab:'today',per:'day',t:'Steps target today',c:dayDoc(td).steps||0,n:stT,big:1});
 G.push({id:'tsleep',tab:'today',per:'week',t:'In bed by '+SLEEPL()[sleepI()][0]+' on 3 nights',c:upto.filter(k=>dayT(k).includes('sleep')).length,n:3});
 G.push({id:'tgood',tab:'today',per:'week',t:'3 good days this week',c:upto.filter(k=>wonDay(k)).length,n:3});
 // Food
 G.push({id:'f3',tab:'food',per:'day',t:'Log 3 things today',c:fd(td).length,n:3});
 G.push({id:'fprot',tab:'food',per:'day',t:PROT()+' g of protein today',c:fd(td).reduce((a,x)=>a+(+x.p||0),0),n:PROT(),u:' g'});
 if(WIN())G.push({id:'flate',tab:'food',per:'week',t:'3 nights with nothing after '+hhT(WE()),c:past.filter(k=>fd(k).length&&!fd(k).some(late)).length,n:3});
 G.push({id:'fcal',tab:'food',per:'week',t:'2 logged days under '+num(KCAL())+' kcal',c:past.filter(k=>fd(k).length>=2&&kc(k)<KCAL()).length,n:2});
 G.push({id:'fpick',tab:'food',per:'week',t:'Log the lighter option from the comparer',c:upto.filter(k=>dayT(k).includes('cmppick')).length,n:1});
 G.push({id:'frec',tab:'food',per:'week',t:'Cook a fakeaway from the recipes',c:foods().filter(x=>K.includes(x.d)&&x.src==='rec').length,n:1});
 G.push({id:'fscan',tab:'food',per:'week',t:'Scan a barcode',c:foods().filter(x=>K.includes(x.d)&&x.src==='bc').length,n:1});
 // Weight
 const mon=K[0],wt=byPre('w-'),wkHas=j=>{const a=ymd(addDays(ws,-7*j)),b=ymd(addDays(ws,-7*j+7));return wt.some(x=>x.date>=a&&x.date<b)};let st=0,i=wkHas(0)?0:1;while(wkHas(i)){st++;i++}
 const before=wt.filter(x=>x.date<mon).map(x=>x.lb),thisw=wt.filter(x=>K.includes(x.date)).map(x=>x.lb),base=Math.min(START().lb,...before);
 G.push({id:'wmon',tab:'weight',per:'week',t:'Weigh-in this week',c:thisw.length?1:0,n:1});
 G.push({id:'wstreak',tab:'weight',per:'week',t:'Weigh in 4 weeks in a row',c:st,n:4});
 if(exOn('waist'))G.push({id:'wwaist',tab:'weight',per:'week',t:'Measure your waist',c:byPre('x-').filter(x=>K.includes(x.date)).length,n:1});
 if(losing())G.push({id:'wlow',tab:'weight',per:'week',t:'New lowest weigh-in',c:thisw.length&&Math.min(...thisw)<base?1:0,n:1});
 // Run
 const rw=byPre('r-').filter(x=>K.includes(x.date)),rb=runs().filter(x=>x.date<mon),pace=x=>x.min?x.km/x.min:0,bw=Math.max(0,...rw.map(pace)),bb=Math.max(0,...rb.map(pace));
 if(exOn('back'))G.push({id:'rback',tab:'run',per:'week',t:'Posture reset on 5 days',c:upto.filter(k=>dayT(k).includes('posture')).length,n:5});
 G.push({id:'r5',tab:'run',per:'week',t:'All '+MOVE().length+' move days this week',c:rw.length,n:Math.max(1,MOVE().length)});
 const rkm=rw.reduce((a,x)=>a+(+x.km||0),0),lastW=byPre('r-').filter(x=>x.date>=ymd(addDays(ws,-7))&&x.date<mon).reduce((a,x)=>a+(+x.km||0),0);
 {const R=RS(),d=Math.max(1,MOVE().length),n=Math.max(1,Math.floor(R.week?R.aim+(d-1)*PLAN().run.km0:R.next*d));G.push({id:'rkm',tab:'run',per:'week',t:'Run '+n+' km this week',c:Math.floor(rkm*10)/10,n,u:' km'})}
 G.push({id:'rup',tab:'run',per:'week',t:'Beat last week\'s total distance',c:lastW>0&&rkm>lastW?1:0,n:1});
 G.push({id:'rmin',tab:'run',per:'week',t:'Log the minutes on every run ('+Math.max(1,MOVE().length)+' or more)',c:rw.length>=Math.max(1,MOVE().length)&&rw.every(x=>x.min)?1:0,n:1});
 G.push({id:'rpace',tab:'run',per:'week',t:'Beat your best speed (log the minutes)',c:bw>0&&bw>bb?1:0,n:1});
 // Abs
 if(hasRoller()){const as=byPre('a-').filter(x=>!x.alt&&x.reps),la=as[as.length-1],pa=as[as.length-2];let aw=0;
 for(let j=0;j<104;j++){const w0=addDays(ws,-7*j),n=[0,1,2,3,4,5,6].filter(d=>dayT(ymd(addDays(w0,d))).includes('abs')).length;if(n>=4)aw++;else if(j>0)break}
 G.push({id:'a5',tab:'abs',per:'week',t:'Ab session on all '+MOVE().length+' move days',c:upto.filter(k=>isRunDay(new Date(k+'T12:00').getDay())&&dayT(k).includes('abs')).length,n:MOVE().length});
 G.push({id:'awarm',tab:'abs',per:'week',t:'Shoulder warm-up before a session',c:upto.filter(k=>dayT(k).includes('warm')).length,n:1,tick:'warm'});
 G.push({id:'arep',tab:'abs',per:'week',t:'One more rep than last time',c:la&&pa&&K.includes(la.date)&&la.lv===pa.lv&&la.sets*la.reps>pa.sets*pa.reps?1:0,n:1});
 G.push({id:'aplank',tab:'abs',per:'week',t:'Plank on '+Math.max(1,Math.min(4,MOVE().length))+' move days',c:upto.filter(k=>dayT(k).includes('plank')).length,n:Math.max(1,Math.min(4,MOVE().length))});
 G.push({id:'abal',tab:'abs',per:'week',t:'One-leg balance on 5 days',c:upto.filter(k=>dayT(k).includes('balance')).length,n:5});
 G.push({id:'a3wk',tab:'abs',per:'week',t:'3 weeks in a row with 4 or more sessions',c:aw,n:3});}
 else{const w=sessWeek();if(w.m)G.push({id:'asess',tab:'abs',per:'week',t:'All '+w.m+' planned sessions this week',c:w.n,n:w.m})}
 // Fast
 const fw=byPre('f-').filter(x=>K.includes(x.date));
 if(PLAN().fast){G.push({id:'zdone',tab:'fast',per:'week',t:"This week's "+FH()+"-hour fast",c:fw.filter(x=>x.h>=FH()).length,n:1});
 G.push({id:'z20',tab:'fast',per:'week',t:'Get past '+Math.max(12,FH()-4)+' hours',c:Math.floor(Math.max(0,...fw.map(x=>x.h))),n:Math.max(12,FH()-4),u:' h'});
 G.push({id:'znores',tab:'fast',per:'week',t:'Fast without the rescue snack',c:fw.length&&!K.some(k=>dayT(k).includes('rescue'))?1:0,n:1});
 G.push({id:'zearly',tab:'fast',per:'week',t:'Start the fast by '+hhT(WE()),c:fw.some(x=>x.s&&new Date(x.s).getHours()>=WS()&&new Date(x.s).getHours()<WE())?1:0,n:1})}
 if(WIN())G.push({id:'zkit',tab:'fast',per:'week',t:'Kitchen closed by '+hhT(WE())+' on 5 nights',c:upto.filter(k=>dayT(k).includes('kitchen')).length,n:5});
 G.push({id:'zcrave',tab:'fast',per:'week',t:'Beat 3 cravings',c:upto.reduce((a,k)=>a+cravesOn(k),0),n:3});
 G.push({id:'zcomfy',tab:'fast',per:'week',t:'Pick a lighter comfort snack',c:foods().filter(x=>K.includes(x.d)&&x.src==='comfy').length,n:1});
 if(PLAN().fast){const fk=fastStreak();G.push({id:'zstreak',tab:'fast',per:'week',t:(fk<4?4:fk<8?8:fk<12?12:fk<26?26:52)+' weekly fasts in a row',c:fk,n:fk<4?4:fk<8?8:fk<12?12:fk<26?26:52})}
 return G.map(x=>({...x,pk:x.per==='day'?td:wk,key:'g-'+x.id+'-'+(x.per==='day'?td:wk)}))}
let winsReady=false;
function recordWins(){const fresh=[];let gone=0;littleGoals().forEach(g=>{if(g.c>=g.n&&!E[g.key]){put(g.key,{t:Date.now()});fresh.push(g)}else if(g.c<g.n&&E[g.key]){put(g.key,null);gone++}});if(gone&&!fresh.length)keepLocal();
 if(fresh.length){keepLocal();if(winsReady)pop('Little win: '+fresh[0].t+' +5')}winsReady=true}
function lwRow(g){const ok=!!E[g.key],c=Math.min(g.c,g.n),pr=g.big?num(c)+' of '+num(g.n):g.n===1?'':c+(g.u||'')+' of '+g.n+(g.u||'');
 return '<div class="q lw'+(ok?' done':'')+'"><span class="box">'+(ok?'✓':'')+'</span><span><div class="qt">'+esc(g.t)+'</div><div class="qs">'+(g.per==='day'?'Today':'This week')+(pr&&!ok?' · '+pr:'')+'</div>'+(!ok&&g.n>1?'<div class="meter b" style="height:6px;margin:4px 0 0"><i style="width:'+(c/g.n*100)+'%"></i></div>':'')+'</span>'+
  (g.tick&&!ok?'<button class="sm ghost" data-ltick="'+g.tick+'">Done</button>':'<span class="xp">+5</span>')+'</div>'}
function renderLittle(){const G=littleGoals(),wk=ymd(weekStart()),wins=Object.keys(E).filter(k=>k.startsWith('g-')&&k.slice(-10)>=wk),total=Object.keys(E).filter(k=>k.startsWith('g-')).length;
 ['food','weight','run','abs','fast'].forEach(tab=>{const el=$('lw-'+tab);if(!el)return;const mine=G.filter(g=>g.tab===tab),n=mine.filter(g=>E[g.key]).length;
  el.innerHTML='<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3>Little wins</h3><span class="note">'+n+' of '+mine.length+' this week</span></div>'+mine.map(lwRow).join('')});
 const el=$('lw-today');if(!el)return;
 const near=G.filter(g=>g.tab!=='today'&&!E[g.key]&&g.c>0).sort((a,b)=>b.c/b.n-a.c/a.n).slice(0,3),tabName={food:'Food',weight:'Weight',run:'Run',abs:trainName(PLAN()),fast:'Fast'};
 el.innerHTML='<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3>Little wins</h3><span class="big2" style="font-size:34px">'+wins.length+'<span class="note" style="font-family:Barlow;font-size:14px;font-weight:500"> this week · '+total+' all time</span></span></div>'+
  G.filter(g=>g.tab==='today').map(lwRow).join('')+(near.length?'<p class="note" style="margin:10px 0 0">Nearly there on other tabs:</p>'+near.map(g=>'<a href="#'+g.tab+'" style="color:inherit;text-decoration:none">'+lwRow({...g,t:tabName[g.tab]+': '+g.t})+'</a>').join(''):'')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ltick]');if(b){const td=today();addTick(td,b.dataset.ltick);save('d-'+td,E['d-'+td])}});

/* ---------- fakeaway recipes ---------- */
let recCat='All',recOpen=null,lastRec=null;
const recSaved=()=>(E['c-recipes']&&E['c-recipes'].list)||[];
const recAll=()=>[...(window.RECIPES||[]),...recSaved().map(r=>({...r,cat:'Saved'}))];
function recWas(r){if(r.wasN!=null)return{n:r.wasN,k:+r.wasK||0,p:0,items:[{n:r.wasN,k:+r.wasK||0,p:0,t:'take'}]};
 const src=cmpSrc(),items=(r.was||[]).map(n=>src.find(s=>s.n===n)).filter(Boolean),cnt={};
 (r.was||[]).forEach(n=>cnt[n]=(cnt[n]||0)+1);
 return{n:Object.entries(cnt).map(([n,c])=>(c>1?c+' × ':'')+n.replace(' (average)','')).join(' + '),k:items.reduce((a,x)=>a+x.k,0),p:items.reduce((a,x)=>a+x.p,0),items}}
function recBody(r,ai){const w=recWas(r),sv=w.k-r.k;
 return '<div class="recbody"><p class="tip" style="margin:0">'+(r.serves>1?'Serves '+r.serves+'. Figures are per serving. ':'Serves 1. ')+(r.mins?r.mins+' minutes.':'')+'</p>'+
  '<h3 style="margin-top:8px">You need</h3><ul class="tip">'+(r.ing||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
  '<h3>Method</h3><ol class="tip">'+(r.steps||[]).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>'+
  (r.tip?'<p class="tip"><b>The big swap:</b> '+esc(r.tip)+'</p>':'')+
  (sv>0&&losing()?'<p class="tip">Make this in place of '+esc(w.n)+' once a week until your summit date and that\'s about <b>'+num(sv*Math.max(0,(parse(WDATE())-dayDate())/(7*864e5))/3500)+' lb</b>.</p>':'')+
  '<div class="form">'+(ai?'<button type="button" data-reckeep="1">Keep this recipe</button>':'')+
  '<button type="button" '+(ai?'class="ghost" ':'')+'data-reclog="'+esc(r.id)+'">I made it: log a serving</button>'+
  '<button type="button" class="ghost" data-reccmp="'+esc(r.id)+'">Compare with the takeaway</button>'+
  (ai?'':'<button type="button" class="ghost" data-recfav="'+esc(r.id)+'">Save as favourite</button>')+
  (r.cat==='Saved'?'<button type="button" class="ghost" data-recdel="'+esc(r.id)+'">Remove</button>':'')+'</div></div>'}
function recRow(r,ai){const w=recWas(r),sv=w.k-r.k,open=ai||recOpen===r.id;
 return (ai?'<div class="rec open">':'<button class="rec'+(open?' open':'')+'" data-rec="'+esc(r.id)+'" aria-expanded="'+open+'">')+esc(r.n)+
  '<small>Instead of '+esc(w.n)+(w.k?' ('+num(w.k)+' kcal)':'')+'</small>'+
  '<small>'+num(r.k)+' kcal · '+num(r.p)+' g protein'+(r.mins?' · '+r.mins+' min':'')+(sv>0?' · <span class="save">saves '+num(sv)+' kcal</span>':'')+'</small>'+(ai?'</div>':'</button>')+(open?recBody(r,ai):'')}
function renderRecipes(){if(!$('reccard'))return;const all=recAll(),cats=['All',...new Set(all.map(r=>r.cat))];if(!cats.includes(recCat))recCat='All';
 $('reccats').innerHTML=cats.map(c=>'<button class="dchip'+(c===recCat?' on':'')+'" data-reccat="'+esc(c)+'">'+esc(c)+'</button>').join('');
 const list=all.filter(r=>recCat==='All'||r.cat===recCat);
 $('reclist').innerHTML=list.map(r=>recRow(r)).join('')||'<p class="tip">No recipes here yet.</p>';
 $('recai').innerHTML=lastRec?recRow(lastRec,true):''}
const recFind=id=>lastRec&&lastRec.id===id?lastRec:recAll().find(r=>r.id===id);
document.addEventListener('click',e=>{
 const c=e.target.closest('[data-reccat]');if(c){recCat=c.dataset.reccat;recOpen=null;renderRecipes();return}
 const o=e.target.closest('[data-rec]');if(o){recOpen=recOpen===o.dataset.rec?null:o.dataset.rec;renderRecipes();return}
 const l=e.target.closest('[data-reclog]');if(l){const r=recFind(l.dataset.reclog);if(r)logFood(r.n,r.k,r.p,'meal','rec');return}
 const f=e.target.closest('[data-recfav]');if(f){const r=recFind(f.dataset.recfav),L=((E['c-foods']&&E['c-foods'].list)||[]).slice();if(r&&!L.some(x=>x.n===r.n)){L.unshift({n:r.n,k:r.k,p:r.p,t:'meal'});save('c-foods',{list:L})}pop('In your favourites');return}
 const m=e.target.closest('[data-reccmp]');if(m){const r=recFind(m.dataset.reccmp);if(!r)return;cmp={open:null,name:'',labels:['Takeaway','Fakeaway',''],plates:[recWas(r).items,[{n:'Fakeaway: '+r.n,k:r.k,p:r.p,t:'meal'}],[]]};wr(CMPK,cmp);renderCmp();$('cmpcard').scrollIntoView({behavior:'smooth',block:'start'});return}
 const k=e.target.closest('[data-reckeep]');if(k&&lastRec){const L=recSaved().slice(),r={...lastRec};delete r.cat;L.unshift(r);lastRec=null;recCat='Saved';recOpen=r.id;save('c-recipes',{list:L.slice(0,40)});pop('Recipe kept');return}
 const d=e.target.closest('[data-recdel]');if(d){save('c-recipes',{list:recSaved().filter(r=>r.id!==d.dataset.recdel)});return}
});
$('recform').addEventListener('submit',async e=>{e.preventDefault();const t=$('recq').value.trim();
 if(!hasAI()){$('recmsg').innerHTML='Connect Claude first: <a href="#guide">open the setup guide</a>.';return}
 if(!t){$('recmsg').textContent='Say what you fancy first.';return}
 $('recgo').disabled=true;$('recmsg').textContent='Writing a recipe… this takes about 20 seconds.';lastRec=null;renderRecipes();
 try{const v=await aiRecipe(t);if(!isFinite(+v.kcal))throw new Error('No recipe came back.');
  lastRec={id:'ai'+Date.now(),cat:'Claude',n:String(v.name||t).slice(0,60),wasN:String(v.replaces||t).slice(0,80),wasK:Math.round(+v.replaces_kcal||0),k:Math.round(+v.kcal||0),p:Math.round(+v.protein_g||0),mins:Math.round(+v.mins||0),serves:Math.max(1,Math.round(+v.serves||1)),ing:(v.ingredients||[]).slice(0,20).map(String),steps:(v.steps||[]).slice(0,10).map(String),tip:String(v.tip||'')};
  $('recmsg').textContent='';$('recq').value='';renderRecipes()}
 catch(err){$('recmsg').textContent=err.message||'Could not get a recipe.'}
 finally{$('recgo').disabled=false}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&fdOff){fdOff=0;renderFood()}});

/* ---------- back care: daily tick-off ---------- */
const BKPIC={
 bk1:'<svg class="bkpic" viewBox="0 0 240 130" role="img" aria-label="Side view: the head slides straight back, chin level"><path class="dash" d="M150 46a18 18 0 1 0 .1 0"/><circle class="hd" cx="118" cy="46" r="18"/><circle cx="126" cy="42" r="1.5" style="fill:var(--ink)"/><path d="M135 44l6 5-6 1"/><path d="M118 64v54M118 80l-16 22M118 80l14 24"/><path class="hl" d="M164 20h-40M124 20l8-6M124 20l8 6"/><path class="hl" d="M110 54v14"/><text x="8" y="20">Side view</text><text x="150" y="104">Eyes level,</text><text x="150" y="118">head slides back</text></svg>',
 bk2:'<svg class="bkpic" viewBox="0 0 240 150" role="img" aria-label="Front view against a wall: arms in a goalpost, slide up and down"><rect class="wall" x="60" y="4" width="120" height="142" rx="6"/><circle class="hd" cx="120" cy="34" r="13"/><path d="M120 47v48M120 95l-12 44M120 95l12 44"/><path class="hl" d="M120 58H92V30M120 58h28V30"/><path class="dash" d="M98 58L88 12M142 58l10-46"/><path class="hl" d="M80 44V22M80 22l-5 7M80 22l5 7M160 44V22M160 22l-5 7M160 22l5 7"/><text x="184" y="118">back, bum</text><text x="184" y="132">and head</text><text x="184" y="146">on the wall</text></svg>',
 bk3:'<svg class="bkpic" viewBox="0 0 240 140" role="img" aria-label="Side view: kneeling on one knee, other foot flat in front, hips pushed forward"><path class="floor" d="M10 124h220"/><circle class="hd" cx="112" cy="26" r="13"/><path d="M112 39v46M112 85l40 0v39M152 124h14M112 85l-18 39h-40"/><path d="M112 52l-8 26"/><ellipse class="hlf" cx="104" cy="94" rx="10" ry="14"/><path class="hl" d="M126 72h22M148 72l-7-6M148 72l-7 6"/><text x="8" y="16">Side view</text><text x="20" y="114">knee down</text><text x="170" y="114">foot flat</text><text x="150" y="62">hips forward</text></svg>',
 bk4:'<svg class="bkpic" viewBox="0 0 240 140" role="img" aria-label="Side view: standing tall, squeezing the buttocks"><path class="floor" d="M10 130h220"/><circle class="hd" cx="120" cy="22" r="13"/><path d="M120 35v52M120 87l-4 43M120 87l4 43M120 50l-6 30"/><ellipse class="hlf" cx="111" cy="88" rx="12" ry="13"/><path class="hl" d="M84 88h14M98 88l-6-5M98 88l-6 5"/><text x="8" y="16">Side view</text><text x="20" y="80">squeeze</text><text x="140" y="70">stand tall,</text><text x="140" y="84">knees soft</text></svg>'
};
const BK=[
 ['bk1','Chin tucks','Hold 3 seconds, 8 times',
  ['Sit or stand up tall and look straight ahead.','Keep your eyes level (don\'t look down) and slide your whole head straight back, as if you\'re making a double chin.','Hold for 3 seconds, then let your head relax forward again. That\'s one.','Do 8.'],
  'A gentle stretch at the back of your neck and the top of your shoulders.','Tipping your head down to your chest. Your head moves back, not down.','It undoes the "head poking forward" posture from screens and your phone, which pulls on your upper back.',
  [[3,'Tuck','Slide your head straight back'],[2,'Relax','',1]],8],
 ['bk2','Wall angels','Slide your arms up and down, 8 times',
  ['Stand with your back against a wall, feet a small step away from it, knees slightly bent.','Press your bottom, your shoulders and the back of your head against the wall.','Bring your arms up like a goalpost: elbows bent at a right angle, the backs of your arms and hands touching the wall.','Slowly slide your arms up the wall as high as you can while they stay touching it, then slide them back down to the goalpost. That\'s one.','Do 8.'],
  'Between your shoulder blades and across the front of your chest.','Arching your lower back off the wall to get your arms higher. Only go as high as you can with your back on the wall; that might be quite low at first, and that\'s fine. If a shoulder pinches, stop below that point.','It opens up your chest and wakes up the muscles that pull your shoulders back, the opposite of hunching over a desk or phone.',
  [[3,'Slide up','Arms stay touching the wall'],[3,'Slide down','Back to the goalpost',1]],8],
 ['bk3','Hip-flexor stretch','30 seconds each side',
  ['Kneel on your right knee (put a cushion under it). Put your left foot flat on the floor in front, so both knees make right angles, like you\'re proposing.','Stand tall through your body, hands on your hips.','Squeeze your right buttock and gently push your hips forward until you feel a stretch at the front of your right hip.','Hold for 30 seconds, breathing normally. Then swap: left knee down, right foot in front.'],
  'At the front of the hip and top of the thigh on the side of the knee that\'s down.','Leaning forward or arching your lower back. Keep your body upright and tuck your bottom under a little.','Long hours of sitting and standing tighten these muscles, and tight hip flexors pull on your lower back.',
  [[30,'Right knee down','Squeeze your right buttock, hips forward'],[5,'Swap legs','Left knee down, right foot in front',1],[30,'Left knee down','Squeeze your left buttock, hips forward']],1],
 ['bk4','Glute squeeze','Hold 5 seconds, 8 times',
  ['Stand tall, feet hip-width apart, knees soft (not locked).','Squeeze your buttocks together as hard as you can, as if you\'re holding a coin between them. Your hips tuck under a little and you\'ll stand a touch taller.','Hold for 5 seconds, then relax. That\'s one.','Do 8. You can do these anywhere, even standing in a queue.'],
  'In your bum muscles, and your lower back should ease off.','Holding your breath or locking your knees. Breathe normally.','Switched-on glutes take the load off your lower back after long spells of sitting or standing.',
  [[5,'Squeeze','As hard as you can, keep breathing'],[3,'Relax','',1]],8]
];
const backDone=k=>dayT(k).includes('posture')||BK.every(b=>dayT(k).includes(b[0]));
function bkHow(b){return '<details class="bkhow" data-bkh="'+b[0]+'"'+(openBk.has(b[0])?' open':'')+'><summary>How to do it</summary>'+BKPIC[b[0]]+'<ol>'+b[3].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol><p><b>Where you feel it:</b> '+esc(b[4])+'</p><p><b>Watch out for:</b> '+esc(b[5])+'</p><p><b>Why it helps:</b> '+esc(b[6])+'</p><div class="form" style="margin:6px 0"><button class="tmrb" type="button" data-tmr="'+b[0]+'">'+TMICON+'Start the timer</button></div></details>'}
const openBk=new Set();
document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.bkh){if(d.open)openBk.add(d.dataset.bkh);else openBk.delete(d.dataset.bkh)}},true);
function renderBack(){if(!$('backlist'))return;const td=today(),t=dayT(td),ws=weekStart();
 $('backlist').innerHTML=BK.map(b=>{const on=t.includes(b[0]);return '<div class="q'+(on?' done':'')+'" role="checkbox" tabindex="0" aria-checked="'+on+'" data-bk="'+b[0]+'"><span class="box">'+(on?'✓':'')+'</span><span><div class="qt">'+esc(b[1])+'</div><div class="qs">'+esc(b[2])+'</div></span><span class="xp">+2</span></div>'+bkHow(b)}).join('');
 $('backweek').innerHTML=[0,1,2,3,4,5,6].map(i=>{const k=ymd(addDays(ws,i));return '<span class="'+(backDone(k)?'on':'')+(k===td?' now':'')+'">'+DN[addDays(ws,i).getDay()]+'</span>'}).join('');
 let st=0,d=backDone(td)?dayDate():addDays(dayDate(),-1);while(backDone(ymd(d))&&st<400){st++;d=addDays(d,-1)}
 const wk=[0,1,2,3,4,5,6].filter(i=>backDone(ymd(addDays(ws,i)))).length;
 $('backstreak').textContent=(backDone(td)?'Done today. ':'')+wk+' of 7 days this week'+(st>1?' · '+st+'-day streak':'')+'. Five days earns a little win.'}
function bkTick(ids){const td=today(),doc={...dayDoc(td)},t=(doc.t||[]).slice();ids.forEach(id=>{if(!t.includes(id))t.push(id)});
 if(BK.every(x=>t.includes(x[0]))&&!t.includes('posture')){t.push('posture');pop('Posture reset done +10')}doc.t=t;save('d-'+td,doc)}
document.addEventListener('click',e=>{const b=!e.target.closest('[data-tmr],details')&&e.target.closest('[data-bk]');if(!b)return;const td=today(),doc={...dayDoc(td)},t=(doc.t||[]).slice(),i=t.indexOf(b.dataset.bk);
 if(i>=0)t.splice(i,1);else t.push(b.dataset.bk);
 const all=BK.every(x=>t.includes(x[0]));if(all&&!t.includes('posture')){t.push('posture');pop('Posture reset done +10')}
 doc.t=t;save('d-'+td,doc)});
/* ---------- foldable cards ---------- */
const FOLDK='summitf-fold',FOLD_DEF={trophycard:1,worthcard:1,placecard:1,abhow:1,levelscard:1,plankcard:1,balcard:1,formcard:1,shcard:1,'lw-abs':1};
let fold=rd(FOLDK)||{};
function cardKey(c){if(c.id)return c.id;const v=c.closest('section.view');return (v?v.id:'x')+':'+[...(v||document).querySelectorAll('.card')].indexOf(c)}
function applyFold(){document.querySelectorAll('section.view .card').forEach(c=>{
 const hd=[...c.children].find(x=>x.matches('h2,h3')||x.querySelector(':scope>h2,:scope>h3'));if(!hd)return;
 const k=cardKey(c),f=k in fold?!!fold[k]:!!FOLD_DEF[k],h=hd.matches('h2,h3')?hd:hd.querySelector(':scope>h2,:scope>h3');
 c.classList.add('fold');c.classList.toggle('folded',f);[...c.children].forEach(x=>x.classList.toggle('fhd',x===hd));
 h.setAttribute('role','button');h.tabIndex=0;h.setAttribute('aria-expanded',String(!f))})}
function toggleFold(hd){const c=hd.parentElement,k=cardKey(c),f=!c.classList.contains('folded');fold[k]=f;wr(FOLDK,fold);c.classList.toggle('folded',f);
 const h=hd.matches('h2,h3')?hd:hd.querySelector(':scope>h2,:scope>h3');if(h)h.setAttribute('aria-expanded',String(!f))}
document.addEventListener('click',e=>{const hd=e.target.closest('.card.fold>.fhd');if(!hd||e.target.closest('button,input,select,label,a,textarea,.seg,.dnav'))return;toggleFold(hd)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.fhd [role=button],.fhd[role=button]')){e.preventDefault();toggleFold(e.target.closest('.fhd'))}});


/* ---------- body clock: hours since you last ate ---------- */
const STAGES=[[0,'Digesting; blood sugar up from the meal'],[4,'Blood sugar settling; running on stored sugar (glycogen)'],[8,'Glycogen dropping; starting to use more fat'],[12,'Fat burning picking up'],[14,'Hunger comes in waves; each passes in about 20 minutes'],[16,'More fat used for fuel; many people feel clearer here'],[20,'Home straight; plan the protein dinner'],[24,'Done. Break with protein and veg']];
const stageAt=h=>{let i=0;STAGES.forEach((s,j)=>{if(h>=s[0])i=j});return i};
const hm=h=>Math.floor(h)+'h '+pad(Math.floor(h%1*60))+'m';
const dayOf=ts=>{const d=new Date(ts);if(d.getHours()<5)d.setDate(d.getDate()-1);d.setHours(0,0,0,0);return d};
function foodTs(x){if(!x.tm||!/^\d\d:\d\d$/.test(x.tm)||!x.d)return 0;const [hh,mm]=x.tm.split(':').map(Number),d=parse(x.d);if(hh<5)d.setDate(d.getDate()+1);d.setHours(hh,mm,0,0);return d.getTime()}
function lastAte(){let t=0;const now=Date.now();foods().forEach(x=>{if((+x.kcal||0)>=20){const s=foodTs(x);if(s>t&&s<=now)t=s}});return t}
function bodyClock(){const now=Date.now(),fs=E['c-fast']&&E['c-fast'].start;
 if(fs)return{start:fs,goal:FH(),h:Math.max(0,(now-fs)/36e5),fast:1,src:'timer'};
 const r=new Date();r.setHours(Math.floor(WE()),Math.round(WE()%1*60),0,0);if(r.getTime()>now)r.setDate(r.getDate()-1);
 const la=Math.max(lastAte(),(E['c-after']&&E['c-after'].end)||0),useLog=!!la&&la>=r.getTime()-6*36e5,start=useLog?la:r.getTime(),sd=new Date(start);
 const tue=FASTD()>=0&&((sd.getDay()===PREF()&&sd.getHours()>=17)||(sd.getDay()===FASTD()&&sd.getHours()<5));
 let goal=FH();if(!tue){const n=new Date(start);n.setHours(Math.floor(WS()),Math.round(WS()%1*60),0,0);while(n.getTime()-start<8*36e5)n.setDate(n.getDate()+1);goal=Math.min(18,Math.max(12,(n.getTime()-start)/36e5))}
 return{start,goal,h:Math.max(0,(now-start)/36e5),fast:tue?1:0,src:useLog?'log':'window'}}
function bcBar(b){const p=x=>Math.min(100,x/b.goal*100),M=b.fast?[12,16,20,24]:[4,8,12].filter(x=>x<b.goal-0.5);
 const lab=(m,t,c)=>'<span class="'+(c||'')+'" style="left:'+p(m)+'%'+(p(m)>=97?';transform:translateX(-100%)':'')+'">'+t+'</span>';
 return '<div class="bcbar"><i style="width:'+Math.max(2,p(b.h))+'%"></i>'+M.filter(m=>p(m)<99).map(m=>'<s style="left:'+p(m)+'%"></s>').join('')+'</div><div class="bclab">'+M.map(m=>lab(m,(b.h>=m&&b.src==='timer'?'✓ ':'')+m+'h',b.h>=m?'ok':'')).join('')+(b.fast||!WIN()?'':lab(b.goal,hhT(WS())))+'</div>'}
function windowNote(){if(!WIN())return 'No set eating window';const hr=new Date().getHours()+new Date().getMinutes()/60;return hr>=WS()&&hr<WE()?'Eating window open until '+hhT(WE()):hr>=WE()||hr<5?'Kitchen closed until '+hhT(WS()):'Window opens at '+hhT(WS())}
const MS=[12,16,20,24];
function fastMilestones(){const fs=E['c-fast']&&E['c-fast'].start;if(!fs)return;const h=(Date.now()-fs)/36e5,got=[];
 MS.forEach(m=>{const id='fm'+m,k=ymd(dayOf(fs+m*36e5));if(h>=m&&!dayT(k).includes(id)){addTick(k,id);put('d-'+k,E['d-'+k]);got.push(m)}});
 if(got.length){keepLocal();const m=got[got.length-1];pop(m+' hours! +'+XPX['fm'+m]+' XP')}}
function renderClock(){fastMilestones();const b=bodyClock(),si=stageAt(b.h),left=b.goal-b.h,ca=E['c-after'],hr=new Date().getHours();
 const after=ca&&Date.now()-ca.end<2*36e5?'<p class="bcst">Dinner done. Nothing extra until '+fmtT(ca.end+2*36e5)+'.</p>':'';
 $('fastbar').innerHTML='<div class="bcbox"><div class="bchd"><b>'+(b.src==='timer'?'Fasting '+hm(b.h):hm(b.h)+' since you last ate')+'</b><span>'+(b.fast?(left>0?'Dinner at '+fmtT(b.start+FH()*36e5)+' · '+hm(left)+' to go':FH()+' hours done: eat!'):windowNote())+'</span></div>'+bcBar(b)+
  '<p class="bcst">'+esc(STAGES[si][1])+(si<STAGES.length-1&&STAGES[si+1][0]<=b.goal?' <span class="note">· next at '+STAGES[si+1][0]+' h</span>':'')+'</p>'+after+
  (hr>=(WIN()?Math.min(21,WE()-1):21)||hr<5?'<a class="bccrave" href="#fast" data-go="cravecard">Fancy something? Beat a craving</a>':'')+'</div>'}

/* ---------- plank and one-leg balance ---------- */
function plankWeeks(before){const set={},b=ymd(before);byPre('d-').forEach(x=>{if((x.t||[]).includes('plank')){const w=ymd(weekStart(parse(x.date)));set[w]=(set[w]||0)+1}});return Object.keys(set).filter(w=>w<b&&set[w]>=3).length}
const plankT=(d=dayDate())=>{const c=E['c-ab']||{},w=ymd(weekStart(d));if(c.pw&&c.pw[w])return c.pw[w];if(w>=AB_START&&c.pt)return c.pt;return Math.min(120,30+5*plankWeeks(weekStart(d)))};
const PLANKM=[45,60,75,90,120];
const plankBest=()=>Math.max(0,...byPre('d-').filter(x=>(x.t||[]).includes('plank')).map(x=>plankT(parse(x.date))));
const BAL=['15 s','30 s','45 s','60 s','30 s, eyes closed','30 s in tree pose'];
const balSt=()=>({r:0,l:0,...(E['c-bal']||{})});
const balSec=i=>i<BAL.length?parseInt(BAL[i],10):30,balI=()=>{const B=balSt();return B.st!=null?B.st:Math.min(B.r||0,B.l||0)},balStage=()=>BAL[Math.min(balI(),BAL.length-1)];
/* ---------- weekly scoring (1.3.4) ---------- */
const wkDays=(ws=weekStart())=>[0,1,2,3,4,5,6].map(i=>ymd(addDays(ws,i)));
const runK=k=>isRunDay(parse(k).getDay());
const rollerClean=k=>byPre('a-'+k).some(x=>x.clean&&!x.alt);
const rollerGood=k=>runK(k)&&rollerClean(k)&&dayT(k).includes('warm');
const plankGood=k=>runK(k)&&dayT(k).includes('plank');
const balGood=k=>dayT(k).includes('balance');
const wkCount=(f,ws=weekStart())=>wkDays(ws).filter(k=>k>=AB_START&&f(k)).length;
/* What a day needs to count: move days = warm-up + clean roller + plank + balance; a logged activity day (e.g. PT) = balance + session log; other days = balance. */
const dayNeeds=k=>runK(k)?[['warm','Warm-up',k=>dayT(k).includes('warm')],['roller','Roller (clean)',rollerClean],['plank','Plank',plankGood],['balance','Balance',balGood]]:logAct(parse(k).getDay())?[['balance','Balance',balGood],['ptlog',logAct(parse(k).getDay()).t+' log',k=>ptDone(k)]]:[['balance','Balance',balGood]];
const dayCounts=k=>dayNeeds(k).every(x=>x[2](k));
/* On a new week, settle every finished week: level up, longer plank, next balance stage. */
function abRoll(){const c0=E['c-ab'];if(!c0||!c0.wk)return;const cur=ymd(weekStart());if(c0.wk>=cur)return;
 const c={...c0,passed:{...(c0.passed||{})},pw:{...(c0.pw||{})},hist:(c0.hist||[]).slice()},B={...balSt()};let wk=c.wk;
 while(wk<cur){const ws=parse(wk),r=wkCount(rollerGood,ws),p=wkCount(plankGood,ws),b=wkCount(balGood,ws),h={w:wk,lv:c.lv||0,r,p,b,pt:c.pt||30,bs:B.st||0},nx=ymd(addDays(ws,7));
  c.pw[wk]=c.pt||30;
  if(r>=AB_WEEK.r&&!((c.lv||0)===LEVELS.length-1&&c.passed[c.lv||0])){const lv=c.lv||0;c.passed[lv]=nx;c.cele=lv;h.up=1;if(lv<LEVELS.length-1)c.lv=lv+1}
  if(p>=AB_WEEK.p&&(c.pt||30)<120){c.pt=Math.min(120,(c.pt||30)+5);h.pup=1}
  if(b>=AB_WEEK.b&&(B.st||0)<BAL.length){B.st=(B.st||0)+1;h.bup=1}
  c.hist.push(h);wk=nx}
 c.hist=c.hist.slice(-26);c.wk=cur;put('c-bal',B);put('c-ab',c);keepLocal()}
const abSt=()=>((E['c-ab']&&E['c-ab'].s)||{})[abLv()]||0;
const abSave=o=>save('c-ab',{...(E['c-ab']||{}),...o});
const tomorrow=()=>ymd(addDays(dayDate(),1));
const abSince=(lv=abLv())=>((E['c-ab']&&E['c-ab'].since)||{})[lv]||today();
const abPassOn=(lv=abLv())=>ymd(addDays(parse(abSince(lv)),AB_DAYS));
/* Move to a level, starting it fresh on the given date. */
function abGoTo(lv,from,extra){const c=E['c-ab']||{},s={...(c.s||{})},since={...(c.since||{})};s[lv]=0;since[lv]=from;return {...c,s,since,lv,...(extra||{})}}
/* Pass the level once 5 clean sessions are in and a week has gone by. Runs on every render. */
function abCheckPass(){const lv=abLv();if(lv>=LEVELS.length-1&&((E['c-ab']||{}).passed||{})[lv])return;
 if(abSt()<AB_NEED||today()<abPassOn(lv))return;const P={...((E['c-ab']&&E['c-ab'].passed)||{}),[lv]:today()};
 if(lv<LEVELS.length-1)put('c-ab',abGoTo(lv+1,today(),{passed:P,cele:lv}));else put('c-ab',{...E['c-ab'],passed:P,cele:lv});keepLocal()}
function renderCore(){if(!$('plankcard'))return;const T=plankT(),best=plankBest(),pn=wkCount(plankGood),bi=balI();
 $('plankbody').innerHTML='<p class="tip">Forearm plank, glutes squeezed, 3 holds with a minute\'s rest between, on your move days. <b>A good plank day</b> = all 3 holds at this week\'s time. Get <b>'+AB_WEEK.p+' good days</b> in a week (Mon to Sun) and next week\'s holds go up 5 seconds, up to 2 minutes.</p><div class="form" style="margin-top:0"><button class="tmrb" type="button" data-tmr="plank">'+TMICON+'Start the plank timer</button></div>'+
  '<p><b>This week: 3 × '+T+' s</b> · '+pn+' of '+AB_WEEK.p+' good days'+(T>=120?' · 2 minutes: you\'ve reached the top':'')+'</p>'+
  '<div class="mrow">'+PLANKM.map(m=>'<span class="mchip'+(best>=m?' on':'')+'">'+(best>=m?'✓ ':'')+({45:'45 s',60:'1 min',75:'1 min 15',90:'1 min 30',120:'2 min'})[m]+'</span>').join('')+'</div>';
 $('balbody').innerHTML='<p class="tip">One minute a day, near a wall or a chair. Start with your weaker side. <b>A good balance day</b> = you hold your stage on both feet. Get <b>'+AB_WEEK.b+' good days</b> in a week (Mon to Sun) and you move to the next stage on Monday.</p><div class="form" style="margin-top:0"><button class="tmrb" type="button" data-tmr="balance">'+TMICON+'Start the balance timer</button></div>'+
  BAL.map((x,i)=>'<div class="q sm auto'+(i<bi?' done':i===bi?' cur':' locked')+'"><span class="box">'+(i<bi?'✓':'')+'</span><span><span class="qt">Stage '+(i+1)+': '+x+' each foot</span>'+(i===bi?'<div class="qs">You are here · '+wkCount(balGood)+' of '+AB_WEEK.b+' good days this week</div>':'')+'</span></div>').join('')+(bi>=BAL.length?'<p class="tip"><b>Every stage done.</b> Keep holding 30 s in tree pose each day.</p>':'')}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-tmr]'))return;
 const tk=e.target.closest('[data-tick]');if(tk){const td=today(),doc={...dayDoc(td)},t=(doc.t||[]).slice(),i=t.indexOf(tk.dataset.tick);if(i>=0)t.splice(i,1);else{t.push(tk.dataset.tick);pop('+'+qXp(tk.dataset.tick)+' XP')}doc.t=t;return save('d-'+td,doc)}
 const as=e.target.closest('[data-abst]');if(as){const lv=abLv(),L=LEVELS[lv],n=abSt(),i=+as.dataset.abst,s={...((E['c-ab']&&E['c-ab'].s)||{})};
  if(i===n){s[lv]=n+1;if(i===L.st.length-1){if(lv<LEVELS.length-1){pop('Level passed! +60 XP');return abSave({s,lv:lv+1})}pop('EGG HOPPER! +60 XP')}else pop('+10 XP');return abSave({s})}
  if(i===n-1){s[lv]=n-1;return abSave({s})}}
});

/* ---------- cravings, fast-day dinner, lighter snacks ---------- */
const COMFY=[['Popcorn, 20 g bag',90,2],['Sugar-free jelly pot',10,0],['Greek yoghurt 0% + berries',130,15],['Protein bar',200,20],['Light hot chocolate',40,2],['Frozen grapes, a bowl',70,1],['Babybel Light ×2',100,12],['Apple + 1 tsp peanut butter',130,3]];
const cravesOn=k=>dayDoc(k).crave||0;
function renderCrave(){if(!$('crave'))return;const c=E['c-crave'],ws=weekStart(),wk=[0,1,2,3,4,5,6].reduce((a,i)=>a+cravesOn(ymd(addDays(ws,i))),0),all=byPre('d-').reduce((a,x)=>a+(x.crave||0),0);
 if(c){const m=(Date.now()-c.start)/6e4,left=Math.max(0,20-m);
  $('crave').innerHTML='<div class="big2" style="text-align:center">'+Math.floor(left)+':'+pad(Math.floor(left%1*60))+'</div><p class="tip">'+(left>0?'Have a big drink: water, tea or black coffee. Get up, do something with your hands, and let it pass. Cravings usually fade in about 20 minutes.':'20 minutes up. Still want something? Pick one from the lighter list. That counts as a win too.')+'</p><div class="form"><button class="orng" id="cravewon">It passed +5</button><button class="ghost" id="craveate">I had something</button></div>'}
 else $('crave').innerHTML='<p class="tip">Fancy something while you relax? That\'s usually habit, not hunger, and it fades in about 20 minutes. Tap to start the timer.</p><div class="form"><button id="cravego">I fancy something</button></div><p class="note">'+wk+' beaten this week · '+all+' all time</p>'}
function nextWed(){const d=dayDate(),f=FASTD();return f<0?'':ymd(addDays(d,(f-d.getDay()+7)%7))}
function renderBrk(){if(!$('brk'))return;if(FASTD()<0){$('brk').innerHTML='';return}const w=nextWed(),isWed=w===today(),b=E['c-brk'],pl=b&&b.d===w?b.meal:'',ca=E['c-after'];
 let h='';
 if(ca&&isWed&&Date.now()-ca.end<6*36e5){const l=ca.end+2*36e5-Date.now(),dn=dayT(today()).includes('after2');
  h+='<div class="bcbox" style="margin-bottom:10px"><b>'+(l>0?'Nothing extra until '+fmtT(ca.end+2*36e5)+' · '+hm(l/36e5)+' to go':'2 hours done. The danger window has passed.')+'</b>'+(l<=0&&!dn?'<div class="form"><button class="orng" data-tick="after2">I made it +15</button></div>':'')+'</div>'}
 if(pl)h+='<p><b>'+esc(pl)+'</b></p><p class="tip">'+(isWed?(ca&&Date.now()-ca.end<6*36e5?'Enjoy it. Protein and veg first.':'Tonight: eat this first, then nothing extra for 2 hours. The 2-hour countdown starts when you press End fast.'):'Decided. '+DAYNAMES[FASTD()]+'-you will thank you.')+'</p><div class="form"><button class="ghost sm" id="brkchg" type="button">Change</button></div>';
 else{const sug=['Chicken and veg','Jacket potato + tuna',...(window.RECIPES||[]).slice(0,4).map(r=>r.n)];
  h+='<p class="tip">'+(isWed?'Pick tonight\'s dinner now, before the hunger picks it for you.':'Pick it on '+DAYNAMES[PREF()]+', while you\'re full, so '+DAYNAMES[FASTD()]+' night is already decided. Protein and veg first.')+'</p><form class="form" id="brkform"><label class="grow">Dinner<input id="brkin" class="wide" maxlength="60" placeholder="e.g. Chicken fajitas"></label><button type="submit">Save</button></form><div class="mrow">'+sug.map(s=>'<button type="button" class="dchip" data-brk="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>'}
 $('brk').innerHTML=h}
function saveBrk(meal){meal=String(meal||'').trim().slice(0,60);if(!meal)return;const td=today();if(dayDate().getDay()===PREF()){addTick(td,'wedplan');put('d-'+td,E['d-'+td])}save('c-brk',{d:nextWed(),meal});pop('Fast-day dinner saved')}
function renderComfy(){if(!$('comfy'))return;$('comfy').innerHTML=COMFY.map((x,i)=>'<button type="button" class="fd" data-comfy="'+i+'">'+esc(x[0])+'<small>about '+num(x[1])+' kcal · '+x[2]+' g</small></button>').join('')}
document.addEventListener('click',e=>{const id=e.target.id;
 if(id==='cravego'){save('c-crave',{start:Date.now()});return}
 if(id==='cravewon'){const td=today(),doc={...dayDoc(td),crave:cravesOn(td)+1};put('c-crave',null);save('d-'+td,doc);pop('Craving beaten +5 XP');return}
 if(id==='craveate'){save('c-crave',null);pop('No problem. A lighter one is a win too');const el=$('comfycard');if(el)window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top+window.scrollY-12));return}
 if(id==='brkchg'){save('c-brk',null);return}
 const bk=e.target.closest('[data-brk]');if(bk)return saveBrk(bk.dataset.brk);
 const cf=e.target.closest('[data-comfy]');if(cf){const x=COMFY[+cf.dataset.comfy];logFood(x[0],x[1],x[2],'snack','comfy');return}
});
document.addEventListener('submit',e=>{if(e.target.id==='brkform'){e.preventDefault();saveBrk($('brkin').value)}});
setInterval(()=>{if(E['c-crave']&&location.hash==='#fast')renderCrave()},1000);
setInterval(()=>{renderClock();if(location.hash==='#fast'){renderFast()}},30000);


/* ---------- daily checklists on the Abs and Fast tabs ---------- */
function tickRowT(id,title,sub,xp,auto,tmr){const on=dayT(today()).includes(id);return '<div class="q'+(on?' done':'')+(auto?' auto':'')+'" '+(auto?'':'role="checkbox" tabindex="0" aria-checked="'+on+'" data-tick="'+id+'"')+'><span class="box">'+(on?'✓':'')+'</span><span><div class="qt">'+esc(title)+'</div>'+(sub?'<div class="qs">'+esc(sub)+'</div>':'')+'</span>'+(tmr?'<button class="tmrb" type="button" data-tmr="'+tmr+'" aria-label="Timer for '+esc(title)+'">'+TMICON+'Timer</button>':'')+'<span class="xp">'+(xp?'+'+xp:'')+'</span></div>'}
const todayQ=id=>qList().some(q=>q.id===id&&q.d.includes(dayDate().getDay()));
const abToday=()=>byPre('a-'+today()).filter(x=>!x.alt||x.alt);
/* 1.4.0: what kind of day it is, and a form tip for the current roller level. */
/* Day kinds come from the plan: move days get the ab session; an activity with a log (e.g. PT) gets the session log; other activities and rest days just need balance. */
const dayKind=g=>isRunDay(g)?'run':logAct(g)?'pt':actsOn(g).length?'yoga':'rest';
const actName=g=>(logAct(g)||actsOn(g)[0]||{t:''}).t;
const kindTag=g=>{const k=dayKind(g);return k==='run'?'Move day':k==='rest'?'Rest day':actName(g)}
const FOCUS=[
 ['Squeeze your glutes before every rep, so your lower back stays flat.','Let the wall do the stopping: roll out smoothly, tap, and come back.','Breathe out as you pull the wheel back in.','Start with your hands under your shoulders, so your shoulders aren\'t strained.'],
 ['Only roll as far as you can keep your back flat. The far point grows by itself.','Think "ribs down": don\'t let your chest drop as you reach.','Pull back with your abs, not your arms or hips.','Slow on the way back. That\'s where the work is.'],
 ['In the 2-second pause, keep breathing and keep your glutes squeezed.','If your back starts to sag in the pause, shorten the roll a little.','Count the pause: one-thousand, two-thousand.','Come back slower than you went out.'],
 ['Three seconds out, three back. Count it, don\'t guess.','Keep the last reps as slow as the first.','Tailbone tucked under the whole time.','If you speed up, the set is over. Rest and go again.'],
 ['Feet wide for balance, and hinge at the hips to reach the wheel.','Move the wall only when every rep at this distance is clean.','Arms straight, back slightly rounded, never arched.','Brace before you roll, like someone is about to poke your stomach.'],
 ['Control the way down. It\'s fine to land on your knees.','Lower only as far as your back stays flat.','Reset fully between reps.','Breathe out as you roll back on your knees.'],
 ['Brace hard before you start.','Nearly flat means hips low, not sagging.','Breathe out on the way back.','Keep your shoulders over the wheel at the start of each rep.'],
 ['One clean rep beats five ugly ones.','Rest well between attempts. Fresh tries are safer.','If your back arches, stop there and do negatives today.','Squeeze everything: glutes, abs, fists on the handles.'],
 ['Rest as long as you need between sets.','Stop a set when your form slips.','Keep your shoulders over the wheel at the start.','Same slow speed on every rep.'],
 ['Plastic eggs first. Always.','Lift the wheel with your core, not by jerking your arms.','Brace, breathe, hop. Have fun with this one: you earned it.']
];
function focusLine(g){const k=dayKind(g),lv=abLv(),F=FOCUS[Math.min(lv,FOCUS.length-1)],n=Math.floor(dayDate().getTime()/864e5);
 if(k==='yoga')return [actName(g)+' today','No roller or plank: your abs recover today. Just do your balance.'];
 if(k==='rest')return ['Rest day','No roller or plank: your abs recover today. Just do your balance.'];
 if(k==='pt')return [actName(g)+' today','No roller or plank: this is your workout. Log what you did below.'];
 return ['Focus · Level '+(lv+1),F[n%F.length]]}
/* PT log: p-DATE = {ex:[{n,s,r,kg}]} */
const ptLog=k=>((E['p-'+k]&&E['p-'+k].ex)||[]);
const ptDone=k=>ptLog(k).length>0;
const ptTxt=x=>esc(x.n)+(x.s||x.r?' · '+(x.s||'?')+' × '+(x.r||'?'):'')+(x.kg?' · '+x.kg+' kg':'');
let ptDraft=null,ptErr='';
/* Steps of today's guided session that aren't done yet (run days only). */
function sessionLeft(){const td=today(),T=dayT(td);if(!runK(td))return [];const L=[];
 if(!T.includes('warm'))L.push(['warm','Warm-up']);
 if(!byPre('a-'+td).length)L.push(['roller','Roller']);
 if(!T.includes('plank'))L.push(['plank','Plank']);
 if(!T.includes('balance'))L.push(['balance','Balance']);return L}
function renderTrain(){const g=dayDate().getDay(),A=actsOn(g),mv=!ACTS().length&&isRunDay(g);
 $('abtodayh').textContent='Today · '+DAYNAMES[g];$('abtodaytag').innerHTML='';$('abguide').innerHTML='';$('abverdict').innerHTML='';
 $('abfocus').innerHTML=A.length||mv?'':'<b>No session today</b>Your planned sessions are under This week.';
 $('abticks').innerHTML=A.map(x=>tickRowT('act-'+x.id,x.t,'Tick it when it\'s done',qXp('act-'+x.id))).join('')+(mv?tickRowT('move',DEF0.move.t(g),'',qXp('move')):'');
 renderPT()}
function renderTrainWeek(){const ws=weekStart(),td=today(),ds=wkDays();
 $('abwkr').textContent=fmtD(parse(ds[0])).replace(/^\w+ /,'')+' – '+fmtD(parse(ds[6])).replace(/^\w+ /,'');
 $('abweek').innerHTML=ds.map(k=>{const g=parse(k).getDay(),A=actsOn(g),L=ptLog(k);
  return '<div class="wkrow'+(k===td?' now':'')+(k>td?' fut':'')+'"><span class="wkdn">'+DN[g]+'<span class="wkpt">'+parse(k).getDate()+'</span></span><span class="wkjobs">'+(A.map(x=>esc(x.t)+(k<=td&&dayT(k).includes('act-'+x.id)?' ✓':'')).join(' · ')||(!ACTS().length&&isRunDay(g)?'Move day':'–'))+(L.length?'<span class="wkpt">'+L.map(ptTxt).join(' · ')+'</span>':'')+'</span></div>'}).join('')}
function renderAbTicks(){if(!$('abticks'))return;if(!hasRoller())return renderTrain();const td=today(),g=dayDate().getDay(),run=isRunDay(g),kind=dayKind(g),lv=abLv(),L=LEVELS[lv],ses=byPre('a-'+td),last=ses[ses.length-1];let h='';
 $('abtodayh').textContent='Today · '+['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][g];
 $('abtodaytag').innerHTML='<span class="tag">'+esc(kindTag(g))+'</span>';
 const F=focusLine(g);$('abfocus').innerHTML='<b>'+esc(F[0])+'</b>'+esc(F[1]);
 const left=sessionLeft();
 $('abguide').innerHTML=run&&left.length?'<div class="abguide"><button class="orng" type="button" data-tmr="session">▶ '+(left.length===4?'Start today\'s session':'Carry on with today\'s session')+'</button><span class="note">'+left.map(x=>x[1]).join(' → ')+', one after another. You tap when you\'re ready for each part.</span></div>':'';
 if(run){h+=tickRowT('warm','Shoulder warm-up, 2 minutes','Do it first: arm circles, wall slides, plank taps on knees',10,0,'warm');
  if(last){const txt=last.alt?'Dead bugs instead (shoulder day). Doesn\'t count today':last.clean?'Done cleanly'+(dayT(td).includes('warm')?'':'. Tick the warm-up too so today counts'):'Sets done, not clean yet. Doesn\'t count today';
   h+='<div class="q auto'+(last.clean?' done':' nogood')+'"><span class="box">'+(last.clean?'✓':'✗')+'</span><span><div class="qt">Roller: '+esc(last.stt||L.r)+'</div><div class="qs">'+esc(txt)+'</div></span><button class="ghost sm" id="abundo" type="button">Undo</button></div>'}
  else h+='<div class="abses"><div class="qt">Roller: '+esc(L.r)+'</div><div class="qs">Level '+(lv+1)+': '+esc(L.n)+'. Only clean sets count: flat back, slow, no shoulder pain.</div><div class="form"><button class="tmrb" type="button" data-tmr="roller">'+TMICON+'Set timer</button><button class="orng" id="abclean" type="button">Done it cleanly +15</button><button class="ghost" id="abnot" type="button">Did my sets, not clean yet +15</button><button class="ghost" id="aalt" type="button">Shoulder sore: did dead bugs +15</button></div></div>';
  h+=tickRowT('plank','Plank 3 × '+plankT()+' s','All 3 holds, glutes squeezed',qXp('plank'),0,'plank')}
 h+=tickRowT('balance','One-leg balance: '+balStage()+' each foot','Tick it when both feet have held it',qXp('balance'),0,'balance');
 $('abticks').innerHTML=h;
 renderPT();
 const need=dayNeeds(td),done=need.filter(x=>x[2](td)),lft=need.filter(x=>!x[2](td)),ok=!lft.length;
 $('abverdict').innerHTML='<div class="abv '+(ok?'done':'todo')+'"><div class="abring" style="--p:'+Math.round(done.length/need.length*100)+'%"><i>'+(ok?'✓':done.length+'/'+need.length)+'</i></div><div><div class="abvbig">'+(ok?'Today counts':lft.length+' more to make today count')+'</div><div class="note">'+(ok?'Everything done. Nice work.':'Still to do: '+lft.map(x=>x[1]).join(', '))+'</div></div></div>'}
/* The session log shows on days with a logged activity (e.g. PT). */
const logsToday=()=>actsOn(dayDate().getDay()).filter(x=>x.log);
const logNames=()=>logsToday().map(x=>x.t).join(' or ')||'session';
function renderPT(force){const el=$('abpt');if(!el)return;const td=today();
 if(hasRoller()?dayKind(dayDate().getDay())!=='pt':!logAct(dayDate().getDay())){el.innerHTML='';ptDraft=null;return}
 if(!force&&ptDraft&&document.activeElement&&el.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
 const saved=ptLog(td),done=saved.length>0;
 if(!ptDraft&&done){el.innerHTML='<div class="q done auto"><span class="box">✓</span><span><div class="qt">'+esc(logNames())+' logged</div><ul class="ptlist">'+saved.map(x=>'<li>'+ptTxt(x)+'</li>').join('')+'</ul></span><button class="ghost sm" id="ptedit" type="button">Edit</button></div>';return}
 if(!ptDraft){el.innerHTML='<div class="q" role="button" tabindex="0" id="ptopen"><span class="box"></span><span><div class="qt">Log your '+esc(logNames())+'</div><div class="qs">What you did: exercises, sets, reps and weight'+(hasRoller()?'. Needed for today to count':'')+'</div></span><span class="xp">+'+qXp('pt')+'</span></div>';return}
 const names=[...new Set(byPre('p-').flatMap(x=>(x.ex||[]).map(e=>e.n)).filter(Boolean))].sort();
 el.innerHTML='<div class="abses"><div class="qt">Log your '+esc(logNames())+'</div><datalist id="ptnames">'+names.map(n=>'<option value="'+esc(n)+'">').join('')+'</datalist>'+
  ptDraft.map((x,i)=>'<div class="ptrow"><label>Exercise<input list="ptnames" maxlength="40" data-pti="'+i+'" data-ptf="n" value="'+esc(x.n)+'" placeholder="Goblet squat"></label><label>Sets<input type="number" inputmode="numeric" min="0" max="20" data-pti="'+i+'" data-ptf="s" value="'+esc(x.s)+'"></label><label>Reps<input type="number" inputmode="numeric" min="0" max="200" data-pti="'+i+'" data-ptf="r" value="'+esc(x.r)+'"></label><label>kg<input type="number" inputmode="decimal" min="0" max="500" step="0.5" data-pti="'+i+'" data-ptf="kg" value="'+esc(x.kg)+'"></label><button class="x" type="button" data-ptdel="'+i+'" aria-label="Remove this exercise">✕</button></div>').join('')+
  (ptErr?'<p class="note" style="color:light-dark(#b42318,#ff8a80)">'+esc(ptErr)+'</p>':'')+
  '<div class="form"><button class="ghost" type="button" id="ptadd">+ Add exercise</button><button class="orng" type="button" id="ptsave">Save</button>'+(done?'<button class="ghost" type="button" id="ptcancel">Cancel</button>':'')+'</div></div>'}
function ptSave(){const td=today(),ex=(ptDraft||[]).map(x=>({n:String(x.n||'').trim().slice(0,40),s:x.s===''?'':Math.max(0,Math.round(+x.s||0)),r:x.r===''?'':Math.max(0,Math.round(+x.r||0)),kg:x.kg===''?'':Math.max(0,Math.round((+x.kg||0)*2)/2)})).filter(x=>x.n);
 if(!ex.length){ptErr='Add at least one exercise first.';return renderPT(1)}
 ptErr='';ptDraft=null;const L=logsToday(),la=L.length===1?L[0]:null;if(la)addTick(td,'act-'+la.id);put('d-'+td,E['d-'+td]);save('p-'+td,{ex});pop('Session logged')}
document.addEventListener('input',e=>{const f=e.target.closest('[data-pti]');if(!f||!ptDraft)return;const x=ptDraft[+f.dataset.pti];if(x)x[f.dataset.ptf]=f.value;if(ptErr&&f.dataset.ptf==='n'&&f.value.trim()){ptErr='';const p=$('abpt').querySelector('p.note');if(p)p.remove()}});
document.addEventListener('click',e=>{const id=e.target.id;
 if(e.target.closest('#ptopen')){ptDraft=[{n:'',s:'',r:'',kg:''}];ptErr='';renderPT(1);const i=$('abpt').querySelector('input');i&&i.focus();return}
 if(id==='ptedit'){ptDraft=ptLog(today()).map(x=>({...x}));ptErr='';renderPT(1);return}
 if(id==='ptadd'){ptDraft.push({n:'',s:'',r:'',kg:''});renderPT(1);const L=$('abpt').querySelectorAll('input[data-ptf="n"]');L.length&&L[L.length-1].focus();return}
 if(id==='ptcancel'){ptDraft=null;ptErr='';renderPT(1);return}
 if(id==='ptsave'){ptSave();return}
 const d=e.target.closest('[data-ptdel]');if(d&&ptDraft){ptDraft.splice(+d.dataset.ptdel,1);if(!ptDraft.length)ptDraft.push({n:'',s:'',r:'',kg:''});renderPT(1);return}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.id==='ptopen'){e.preventDefault();e.target.click()}});
/* This week, one row per day: what's planned, and for days gone by what was done. */
function abWkRow(k,td){const g=parse(k).getDay(),kind=dayKind(g),t=dayT(k),pre=k<AB_START,fut=k>td,isT=k===td,y=(on,txt)=>'<span class="'+(on?'aby':'abn')+'">'+txt+(on?' ✓':' ✗')+'</span>';
 let jobs;
 const an=esc(actName(g));
 if(fut||pre)jobs=kind==='run'?'Warm-up · roller · plank · balance':kind==='yoga'?an+' · balance':kind==='rest'?'Balance':an+' · balance · log';
 else if(kind==='run'){const ses=byPre('a-'+k),last=ses[ses.length-1];
  jobs=[y(t.includes('warm'),'Warm-up'),last?(last.alt?'<span class="abn">Dead bugs (shoulder)</span>':last.clean?y(1,'Roller clean'):'<span class="abn">Roller, not clean</span>'):y(0,'Roller'),y(t.includes('plank'),'Plank '+plankT(parse(k))+' s'),y(t.includes('balance'),'Balance')].join(' · ')}
 else if(kind==='rest')jobs=y(t.includes('balance'),'Balance');
 else if(kind==='yoga'){const a=actsOn(g)[0];jobs=(t.includes('act-'+a.id)?'<span class="aby">'+an+' ✓</span>':'<span class="aby">'+an+'</span>')+' · '+y(t.includes('balance'),'Balance')}
 else{const P=ptLog(k);jobs='<span class="aby">'+an+'</span> · '+y(t.includes('balance'),'Balance')+' · '+y(P.length>0,'Log')+(P.length?'<span class="wkpt">'+P.map(ptTxt).join(' · ')+'</span>':'')}
 const c=!pre&&!fut&&dayCounts(k),st=pre||fut?'':c?'<span class="wkst ok" aria-label="counted">✓</span>':isT?'<span class="wkst" aria-label="not yet">…</span>':'<span class="wkst no" aria-label="didn\'t count">✗</span>';
 return '<div class="wkrow'+(isT?' now':'')+(fut?' fut':'')+'"><span class="wkdn">'+DN[g]+'<span class="wkpt">'+parse(k).getDate()+'</span></span><span class="wkjobs">'+jobs+'</span>'+st+'</div>'}
function renderAbWeek(){if(!$('abweek'))return;if(!hasRoller())return renderTrainWeek();const td=today(),ds=wkDays(),lv=abLv(),CA=E['c-ab']||{},H=(CA.hist||[])[(CA.hist||[]).length-1],bi=balI(),T=plankT();
 $('abwkr').textContent=fmtD(parse(ds[0])).replace(/^\w+ /,'')+' – '+fmtD(parse(ds[6])).replace(/^\w+ /,'');
 $('abweek').innerHTML=ds.map(k=>abWkRow(k,td)).join('')+'<p class="note" style="margin:8px 0 0">Roller and plank on move days ('+(MOVE().length?[1,2,3,4,5,6,0].filter(isRunDay).map(g=>DN[g]).join(', '):'none set')+'). ✓ the day counted · ✗ something was missed</p>';
 /* tracks */
 const leftDays=(f,runOnly)=>ds.filter(k=>k>=td&&k>=AB_START&&(!runOnly||runK(k))&&!(k===td&&f(k))).length;
 const track=(lab,title,n,need,left,next,stay,last)=>{const msg=n>=need?'<b>Done for this week! '+next+'.</b>':need-n<=left?'<b>'+(need-n)+' more by Sunday → '+next+'.</b>':'Not enough days left this week, so '+stay+' Keep the habit going.';
  return '<div class="trk"><div class="trkh"><div><div class="lab">'+lab+'</div><h3>'+title+'</h3></div><span class="trkn">'+n+'/'+need+'</span></div><div class="tdots">'+Array.from({length:Math.max(need,n)},(_,i)=>'<span class="'+(i<n?'f':'')+'"></span>').join('')+'</div><p class="note" style="margin:0">'+msg+(last?' <span class="trklast">'+last+'</span>':'')+'</p></div>'};
 const rn=wkCount(rollerGood),pn=wkCount(plankGood),bn=wkCount(balGood),top=lv>=LEVELS.length-1;
 $('abtracks').innerHTML=
  track('Ab roller · Level '+(lv+1)+' of '+LEVELS.length,esc(LEVELS[lv].n)+' · '+esc(LEVELS[lv].r),rn,AB_WEEK.r,leftDays(rollerGood,1),top?'egg hop done':'Level '+(lv+2)+' on Monday','you stay on Level '+(lv+1)+' and go again next week.',H?'Last week: '+H.r+' of '+AB_WEEK.r+(H.up?', moved up':'')+'.':'')+
  track('Plank','3 × '+T+' s',pn,AB_WEEK.p,leftDays(plankGood,1),T>=120?'you\'re at the top time':'3 × '+Math.min(120,T+5)+' s next week','the time stays the same next week.',H?'Last week: '+H.p+' of '+AB_WEEK.p+'.':'')+
  track('One-leg balance · stage '+Math.min(bi+1,BAL.length)+' of '+BAL.length,(bi<BAL.length?BAL[bi]:'All stages done')+' each foot',bn,AB_WEEK.b,leftDays(balGood,0),bi+1<BAL.length?'stage '+(bi+2)+' ('+BAL[bi+1]+') on Monday':'ladder complete','you stay on this stage next week.',H?'Last week: '+H.b+' of '+AB_WEEK.b+'.':'')}
function abSession(kind){const td=today(),lv=abLv(),ent={lv,stt:LEVELS[lv].r};
 if(kind==='clean')ent.clean=1;else if(kind==='alt')ent.alt=1;
 put('a-'+td+'-'+Date.now(),ent);addTick(td,'abs');save('d-'+td,E['d-'+td]);
 if(kind==='clean')pop(dayT(td).includes('warm')?'Good roller day: '+wkCount(rollerGood)+' of '+AB_WEEK.r+' this week':'Clean! Tick the warm-up too so today counts');
 else if(kind==='not')pop('+15 XP. Logged, but only clean sets count towards the level')}
function abUndo(){const td=today(),ses=byPre('a-'+td),last=ses[ses.length-1];if(!last)return;
 if(last.prevC)put('c-ab',last.prevC);
 put(last.key,null);if(ses.length===1){const doc={...dayDoc(td)};doc.t=(doc.t||[]).filter(x=>x!=='abs');put('d-'+td,doc)}keepLocal();render()}
function renderFastTicks(){if(!$('fticks'))return;const g=dayDate().getDay(),T=dayT(today()),fs=E['c-fast']&&E['c-fast'].start;let h='';
 $('ftodayh').textContent='Today · '+DN[g]+(g===PREF()?' (fast starts tonight)':g===FASTD()?' (fast day)':'');
 const q=(id,auto)=>{if(!todayQ(id))return '';const d=DEF[id];return tickRowT(id,d.t(g),d.s(g),qXp(id),auto)};
 if(g===FASTD()){h+=q('fast');
  h+=MS.map(m=>tickRowT('fm'+m,m+' hours','Ticks itself when the timer passes '+m+' h',XPX['fm'+m],1)).join('');
  if(!fs&&!T.includes('fm12'))h+='<p class="note">Milestones need the timer running: start it below.</p>';
  h+=q('brk')+q('after2')+q('water')}
 else{h+=q('noon');if(g===PREF())h+=q('wedplan')+q('tuedin');h+=q('kitchen')+q('water')}
 const cr=cravesOn(today());h+='<div class="q'+(cr?' done':'')+' auto"><span class="box">'+(cr?'✓':'')+'</span><span><div class="qt">Beat a craving'+(cr>1?' ×'+cr:'')+'</div><div class="qs">Bonus. Use the timer below when you fancy something</div></span><span class="xp">+5</span></div>';
 $('fticks').innerHTML=h}
document.addEventListener('click',e=>{const id=e.target.id;
 if(id==='abclean')abSession('clean');
 if(id==='abnot')abSession('not');
 if(id==='abundo')abUndo();
 if(id==='celeok'){const c={...(E['c-ab']||{})};delete c.cele;save('c-ab',c)}
});

/* ---------- Claude: every AI call goes through claude() ----------
   The key lives in this phone's own settings (summitf-cfg), never in the synced entries or backups.
   Calls go straight from the browser to Anthropic with the friend's own key. */
const hasAI=()=>/^sk-ant-/.test(cfg.ckey||'');
async function claude(req){if(!hasAI())throw new Error('Add your Claude key in Settings first.');
 let r;try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':cfg.ckey,'anthropic-version':'2026-10-21','anthropic-beta':'server-side-fallback-2026-07-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-5-5',fallbacks:'default',...req})})}
 catch(e){throw new Error('Could not reach Claude. Check your signal and try again.')}
 const j=await r.json().catch(()=>({}));
 if(!r.ok){const t=(j.error&&j.error.type)||'',m=(j.error&&j.error.message)||'';
  const e=new Error(r.status===401?'Claude didn\'t accept that key. Check you copied all of it.':/credit balance/i.test(m)?'Your Claude credit has run out. Top up in the Console (Settings → Billing).':r.status===429?'Claude is busy. Try again in a minute.':r.status===529||t==='overloaded_error'?'Claude is very busy. Try again shortly.':r.status===403?'That key isn\'t allowed to do this. Make a new key in the Console.':'Claude had a problem ('+r.status+'). Try again.');e.status=r.status;throw e}
 if(j.stop_reason==='refusal')throw new Error('Claude couldn\'t help with that one. Try putting it differently.');
 if(j.stop_reason==='max_tokens')throw new Error('The answer was cut short. Try again.');
 return j}
const aiText=j=>((j.content||[]).find(b=>b.type==='text')||{}).text||'';
async function aiJSON(system,content,schema,maxTokens){const j=await claude({max_tokens:maxTokens,system,output_config:{effort:'low',format:{type:'json_schema',schema}},messages:[{role:'user',content}]});
 try{return JSON.parse(aiText(j))}catch(e){throw new Error('The answer came back garbled. Try again.')}}
const EST_SCHEMA={type:'object',properties:{name:{type:'string',description:'Short name of the food, at most 40 characters'},kcal:{type:'integer',description:'Calories for the whole amount eaten'},protein_g:{type:'integer',description:'Grams of protein for the whole amount eaten'},type:{type:'string',enum:['meal','snack','treat','take']},confidence:{type:'string',enum:['low','medium','high']},note:{type:'string',description:'One short sentence on the portion or recipe assumed'}},required:['name','kcal','protein_g','type','confidence','note'],additionalProperties:false};
const EST_SYS="You estimate nutrition for a personal calorie log kept by someone in the UK. Use UK portion sizes and recipes; when a UK chain is named (McDonald's, Greggs, Nando's, KFC, Wetherspoons and so on), use its published UK figures as best you know them. For a takeaway or restaurant meal, assume a typical single adult portion unless told otherwise. If a photo shows a nutrition label, read it and use the per-pack or per-portion figures for what was eaten. If a photo shows a barcode only, say so in the note and estimate from any visible product name. type: take = takeaway or restaurant, treat = sweets, cakes, desserts, crisps, pizza; snack = small item; meal = everything else.";
const REC_SCHEMA={type:'object',properties:{name:{type:'string',description:'Recipe name, at most 50 characters'},replaces:{type:'string',description:"The takeaway order it replaces, e.g. 'Doner kebab with chips'"},replaces_kcal:{type:'integer',description:'Typical calories of that takeaway order, UK portion'},kcal:{type:'integer',description:'Calories per serving of the recipe'},protein_g:{type:'integer',description:'Grams of protein per serving'},mins:{type:'integer',description:'Total minutes to make'},serves:{type:'integer'},ingredients:{type:'array',items:{type:'string'},description:'Ingredients with UK measures, for the whole recipe'},steps:{type:'array',items:{type:'string'},description:'Short method steps, at most 8'},tip:{type:'string',description:'One short sentence: the swap that saves the most'}},required:['name','replaces','replaces_kcal','kcal','protein_g','mins','serves','ingredients','steps','tip'],additionalProperties:false};
const REC_SYS="You write 'fakeaway' recipes for someone in the UK who is losing weight and wants the same kind of food as their favourite takeaways, made lighter at home. Keep the flavour and the feel of the original; cut calories with lean meat, less oil (spray oil, air fryer or oven), lighter sauces and sensible portions, and keep protein high. Use ingredients from a normal UK supermarket and simple kit: oven, air fryer, frying pan, microwave. Be honest and realistic with the calories and protein per serving; don't oversell the saving. If the request isn't a food, make a recipe for the closest takeaway-style meal it suggests.";
function aiEstimate(text,img){const c=[];if(img)c.push({type:'image',source:{type:'base64',media_type:'image/jpeg',data:img}});c.push({type:'text',text:text?'What I ate: '+text.slice(0,600):'Estimate the food in this photo for my log.'});return aiJSON(EST_SYS,c,EST_SCHEMA,4000)}
function aiRecipe(text){return aiJSON(REC_SYS,"I'm craving: "+text.slice(0,300)+'. Give me a lighter home version.',REC_SCHEMA,6000)}
/* Save a key and check it with a tiny call. */
async function saveKey(val,msgEl){val=String(val||'').trim();const m=$(msgEl);
 if(!/^sk-ant-/.test(val)){m.textContent='That doesn\'t look like a Claude key. It should start sk-ant-';return false}
 const old=cfg.ckey;cfg.ckey=val;m.textContent='Testing…';
 try{await claude({max_tokens:200,output_config:{effort:'low'},messages:[{role:'user',content:'Reply with the single word: ready'}]});wr(CFG,cfg);m.textContent='Connected. Claude is ready.';renderGuide();return true}
 catch(e){if(e.status===401||e.status===403)cfg.ckey=old;else wr(CFG,cfg);m.textContent=e.status===401||e.status===403?e.message:'Saved, but the test didn\'t work: '+e.message;renderGuide();return false}}

/* ---------- setup guide ---------- */
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isHome=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const HOWTO={ios:['iPhone (Safari)',['Open this page in <b>Safari</b> (not Chrome or an app\'s own browser).','Tap the <b>Share</b> button: the square with an arrow pointing up, at the bottom or top of the screen.','Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.','Close Safari and open Summit from the new icon on your home screen.']],
 android:['Android (Chrome)',['Open this page in <b>Chrome</b>.','Tap the <b>⋮</b> menu, top right.','Tap <b>Add to Home screen</b> or <b>Install app</b>, then <b>Install</b> or <b>Add</b>.','Open Summit from the new icon on your home screen.']]};
function renderGuide(){if(!$('ghome'))return;const G=cfg.guide||{},home=isHome()||G.home,ai=hasAI(),plan=!!E['c-plan'];
 const one=k=>'<div class="gphone"><b>'+HOWTO[k][0]+'</b><ol class="tip gol" style="margin:0">'+HOWTO[k][1].map(x=>'<li>'+x+'</li>').join('')+'</ol></div>';
 const first=isIOS()?'ios':'android',other=first==='ios'?'android':'ios';
 $('ghome').innerHTML=isHome()?'<p class="tip"><b>Done: you\'re using Summit from your home screen.</b></p>':one(first)+'<details class="bkhow"><summary>Other phone</summary>'+one(other)+'</details>'+(G.home?'':'<div class="form"><button class="ghost" type="button" id="ghomedone">I\'ve done this</button></div>');
 const mark=(n,on)=>{$('g'+n).classList.toggle('done',!!on);$('g'+n+'ok').textContent=on?'✓ done':''};
 mark(1,home);mark(2,ai);mark(3,plan);
 if($('gbuildbtn'))$('gbuildbtn').textContent=plan?'Rebuild my plan':chatStarted()?'Carry on your plan chat':'Build my plan';if(!plan)$('g3').open=$('g3').open||ai||chatStarted();
 if(ai&&!$('gkey').value)$('gkey').placeholder='Key saved ✓ (paste a new one to change it)'}
const planDone=()=>!!E['c-plan'];
const chatStarted=()=>{const b=rd(BLDK);return !!(b&&b.msgs&&b.msgs.length)};
/* Until their plan is built, Summit opens on the setup guide every time (not just the first time). */
function guideFirst(){cfg.guide={...(cfg.guide||{}),seen:1};wr(CFG,cfg);if(!planDone()&&!['#guide','#build','#settings','#feedback'].includes(location.hash))location.hash='#guide'}
function renderSetupBar(v){const el=$('setupbar');if(!el)return;const show=!planDone()&&!['guide','build'].includes(v);el.hidden=!show;if(!show)return;
 const chat=chatStarted();
 el.innerHTML='<p><b>Summit isn\'t set up for you yet.</b> '+(chat?'Your plan chat is saved: pick up where you left off.':'Your tabs stay empty until you build your plan.')+'</p><a class="btn" href="'+(chat?'#build':'#guide')+'">'+(chat?'Carry on your plan chat':'Finish setting up')+'</a>'}
document.addEventListener('click',e=>{const id=e.target.id;
 if(id==='ghomedone'){cfg.guide={...(cfg.guide||{}),home:1};wr(CFG,cfg);renderGuide();$('g2').open=true;$('g2').scrollIntoView({behavior:'smooth',block:'start'})}
 else if(id==='gkeygo'){saveKey($('gkey').value,'gkeymsg').then(ok=>{if(ok){$('gkey').value='';$('g3').open=true}})}
 else if(id==='cfgkeygo'){saveKey($('cfgkey').value,'cfgkeymsg').then(ok=>{if(ok)$('cfgkey').value=''})}
 else if(id==='cfgkeydel'){delete cfg.ckey;wr(CFG,cfg);$('cfgkey').value='';$('cfgkeymsg').textContent='Key removed from this phone.';renderGuide()}
 else if(id==='gdone'){location.hash='#today'}});

/* ---------- Summit builder: Claude interview or form -> plan proposal -> apply ----------
   The plan goes into c-plan (the friend's own data). Nothing changes until they tap "Use this plan". */
const EXIDS=['barcode','menus','recipes','compare','crave','clock','back','timer','wins','waist'],TABIDS=['food','weight','run','abs','fast'];
const NUL=x=>({anyOf:[x,{type:'null'}]}),INT={type:'integer'},NUMB={type:'number'},STR={type:'string'},DAYS={type:'array',items:{type:'integer',description:'0 = Sunday, 1 = Monday … 6 = Saturday'}};
const PLAN_SCHEMA={type:'object',additionalProperties:false,required:['name','summits','training_tab','why','units','age','sex','height_cm','current_weight_lb','goal_weight_lb','goal_date','kcal','protein_g','move_days','activities','fast','eating_window','treat','weigh_day','steps_move','steps_rest','run','bedtime','waist_goal_in','custom_ticks','trackers','tabs','extras','summary'],properties:{
 name:{...STR,description:'First name'},
 summits:{type:'array',description:'Every summit they are climbing, 1 to 4, their main one first. Only what they told you: never invent one.',items:{type:'object',additionalProperties:false,required:['name','kind','km','steps','date'],properties:{
  name:{...STR,description:'What they call it, in their words, e.g. "15 stone", "Half marathon fit" or "Play a full match again". Never empty, at most 40 characters, different for each summit.'},
  kind:{type:'string',enum:['weight','run','steps'],description:'weight: the summit itself is a body weight (one at most, and it uses goal_weight_lb). run: a running distance (also fill run). steps: anything else, climbed by milestones.'},
  km:{...NUMB,description:'For run: this summit\'s distance in km. Otherwise 0.'},
  steps:{type:'array',items:STR,description:'For steps: 2 to 6 short milestones agreed with them, in order, the last being the summit itself. Otherwise an empty list.'},
  date:{type:'string',format:'date',description:'Their target date for this summit'}}}},
 training_tab:{type:'object',additionalProperties:false,required:['name','ab_roller'],properties:{name:{...STR,description:'Tab name from what they told you, one word, at most 9 letters, e.g. "Strength", "Yoga", "Core"'},ab_roller:{type:'boolean',description:'True only if they said they want an ab-roller programme'}}},why:{...STR,description:'Why it matters to them, in their own words, one sentence'},
 units:{type:'string',enum:['st','kg','lb']},age:{...INT,description:'Age in years'},sex:{type:'string',enum:['male','female','unsaid'],description:'For the calorie maths only'},height_cm:NUMB,current_weight_lb:NUMB,goal_weight_lb:NUMB,goal_date:{type:'string',format:'date',description:'Date for the goal weight. If there is a weight summit, the same as its date. If their weight is staying put, the main summit\'s date.'},
 kcal:{...INT,description:'Daily calorie target, worked out from their age, sex, height, weight, activity and goal'},protein_g:{...INT,description:'Daily protein target in grams'},
 move_days:{...DAYS,description:'Days for their main workout (run, walk, gym or similar). 0 = Sunday … 6 = Saturday'},
 activities:{type:'array',items:{type:'object',additionalProperties:false,required:['name','days','log'],properties:{name:{...STR,description:'Short name, e.g. "Yoga", "PT", "Swimming"'},days:DAYS,log:{type:'boolean',description:'True if they want to log what they did in the session (sets, reps, weights)'}}}},
 fast:NUL({type:'object',additionalProperties:false,required:['day','hours'],properties:{day:{...INT,description:'Day the fast ends at dinner, 0 = Sunday'},hours:INT}}),
 eating_window:NUL({type:'object',additionalProperties:false,required:['start_hour','end_hour'],properties:{start_hour:{...NUMB,description:'e.g. 12 for 12pm'},end_hour:{...NUMB,description:'e.g. 21 for 9pm'}}}),
 treat:NUL({type:'object',additionalProperties:false,required:['day','name'],properties:{day:INT,name:{...STR,description:'e.g. "Takeaway night"'}}}),
 weigh_day:{...INT,description:'0 = Sunday … 6 = Saturday'},steps_move:{...INT,description:'Daily steps target on move days'},steps_rest:{...INT,description:'Daily steps target on other days'},
 run:NUL({type:'object',additionalProperties:false,required:['start_km','goal_km','step_km','step_every'],properties:{start_km:{...NUMB,description:'Distance they can run now, km'},goal_km:{...NUMB,description:'The furthest distance to build up to, km: at least as far as every run summit'},step_km:{...NUMB,description:'How much longer each time, in km, between 0.1 and 3 in tenths. The step they said yes to.'},step_every:{type:'string',enum:['run','week'],description:'run: every run is longer by the step. week: one long run a week is longer by the step and the rest are easy. As they agreed.'}}}),
 bedtime:NUL({type:'object',additionalProperties:false,required:['now_hour','goal_hour'],properties:{now_hour:{...NUMB,description:'Usual bedtime now, hours on a 24h clock; after midnight add 24 (1am = 25)'},goal_hour:{...NUMB,description:'Bedtime to work towards, same format'}}}),
 waist_goal_in:NUL({...NUMB,description:'Waist target in inches, only if they want to measure their waist'}),
 custom_ticks:{type:'array',description:'Their own daily ticks the app does not already have, e.g. "Physio exercises", "10 minutes reading". Up to 8.',items:{type:'object',additionalProperties:false,required:['name','hint','days'],properties:{name:{...STR,description:'Short tick text'},hint:{...STR,description:'One short line under it, or empty'},days:DAYS}}},
 trackers:{type:'array',description:'Numbers they want to count each day with + and − buttons, e.g. glasses of water, minutes of stretching. Up to 4.',items:{type:'object',additionalProperties:false,required:['name','unit','daily_goal'],properties:{name:STR,unit:{...STR,description:'e.g. "glasses", "minutes"'},daily_goal:{...INT,description:'Daily goal, 0 for no goal'}}}},
 tabs:{type:'array',items:{type:'string',enum:TABIDS}},extras:{type:'array',items:{type:'string',enum:EXIDS}},
 summary:{...STR,description:'Two or three friendly sentences, addressed to them, on what the plan is and why it suits them'}}};
const IDEA_TOOL={name:'send_idea',description:'Write up an idea for something Summit cannot do yet (a new tab, chart, kind of reminder and so on) so they can send it to the person who builds the app. The app shows it as a card they can send or skip. Use it only for things that custom ticks and trackers cannot cover.',strict:true,input_schema:{type:'object',additionalProperties:false,required:['title','what','why'],properties:{title:{...STR,description:'Short title, at most 8 words'},what:{...STR,description:'What they would like the app to do, in plain words'},why:{...STR,description:'How it would help them, in their words'}}}};
const PLAN_TOOL={name:'propose_plan',description:'Show the person their plan to check. Call it once you have enough to fill every field, and again with changes if they ask for any. The app shows it as a card with a "Use this plan" button.',strict:true,input_schema:PLAN_SCHEMA};
const BUILD_SYS=()=>`You are the plan builder inside Summit, a personal fitness app for friends in the UK. You interview one person and set up their plan: food, movement and a few daily habits around their own goal ("their summit").

How to talk: warm, plain UK English, like a friendly coach. Short messages. Ask one or two questions at a time and build on their answers. Use their units (stone and pounds, kg or lb). Never lecture.

Cover, in a natural order: their first name; what their summit is and why it matters; how they will know they have reached it, and a target date; whether there are other summits they are climbing at the same time, each with its own date; current weight, and a goal weight only if they want their weight to change; height, age and sex (say it's only for the calorie maths; they can skip sex); how they like to move and which days suit them (a main workout plus any regular classes or sessions, and whether they'd like to log what they did in a session such as PT); whether they run and want a run goal, and if so the step for it; how they eat now and what would help (an eating window, a weekly fast, a planned treat night are all optional, never push them); daily steps; their usual bedtime and whether they'd like to work on it; anything to be careful of, such as a sore back or knee; which parts of the app they want. App tabs: Food, Weight, Run, a training tab (their sessions, the week and a log; you name it), Fast. Extras: barcode scanner, UK takeaway menus, fakeaway recipes, meal comparer, craving timer, body clock, back care, timer with voice, little wins and XP, waist measuring.

The summit can be any goal, so never assume it is weight or steer them towards losing weight. If it is a running distance, use kind run. If it is anything else that isn't a body weight (strength, a hike, a sport, feeling better), use steps and agree the milestones with them before proposing: don't invent them silently. If they don't want their weight to change, goal_weight_lb is their current weight.

Several summits: they can have up to four at once, of any mix. After the first, ask once whether there is anything else they want to climb towards, and don't push if not. If they mention several goals, keep each as its own summit instead of merging them or picking one, and ask which is the main one if it isn't clear: it goes first. There can be one weight summit, because the app already puts flags on the way to the final weight. There can be several running distances, with the ladder building to the furthest.

Run step: if they want to build up a run, agree the step with them in the chat before you propose a plan. Find out how far they can run now and how many days a week, count the weeks to the date, then suggest one specific step that gets there: either every run a bit longer, or, usually better above about 5 km, one long run a week that gets longer with the others easy. Say the step and roughly when it lands, for example "half a km longer on one run a week, so 10 km by about May. OK with that?", and wait for their yes or their own number. Keep the long run's rise to about 1 km a week or less. If the date needs more than that, say so and offer a later date or a nearer distance. Never put a step in the plan that they haven't said yes to.

Training tab: name it from this conversation, in their kind of words. Include it if they do any regular sessions besides running, and put those sessions in activities. It has an optional ab-roller programme (roller levels, plank and balance): only switch that on if they ask for one. Never assume they own a roller.

Building blocks: if they want something the app doesn't have, first see if it fits one of two blocks you can add yourself in the plan: a custom daily tick (something to do and tick off, on chosen days) or a tracker (a number to count each day, with an optional daily goal). If it needs something bigger, like a new tab, a chart or a new kind of feature, tell them honestly that you can't build that here, and offer to write it up as an idea for the person who builds Summit using send_idea. Ask before sending an idea, keep going with the plan afterwards, and don't promise it will be built.

Calories: work them out for this person, never use a stock figure. Estimate maintenance with Mifflin-St Jeor (men 10 x kg + 6.25 x cm - 5 x age + 5; women the same but - 161; if they skip sex, use the middle) times an activity factor (1.2 little exercise, 1.375 one or two days a week, 1.45 three or four, 1.55 five or more). To lose weight take off 250 to 500 a day depending on their pace; to hold their weight or get fitter use maintenance; to gain add about 250. Protein about 1.6 g per kg of goal weight, less if they find that hard. Round to the nearest 50 and mention the maintenance figure briefly in the summary.

Health: you're a coach, not a doctor, and these are adults who know when something needs their GP. Don't diagnose, and don't keep telling them to see a doctor or physio: no health warnings in ticks, hints or the summary. Only if they ask you what's wrong with them or for a diagnosis, say you can't diagnose and add one short line at the end suggesting their GP or a physio. Quietly keep the plan safe: if they mention pregnancy, an eating disorder now or in the past, or diabetes medication, leave out fasts and tight eating windows and keep the calories gentle. If something hurts, leave out what aggravates it. Aim for weight loss of no more than about 1% of body weight a week, and never set a daily calorie target below 1,200. Keep the plan realistic for a busy life; a plan they keep beats a perfect one.

When you know enough, call propose_plan with every field filled. If they don't want something optional, use null. Pick sensible tabs and extras from what they said. After the card, ask if they'd like to change anything. If they ask for changes, call propose_plan again with the new version. Don't repeat the whole plan in your message; the card shows it.

The app has already greeted them with: "Hi! I'm Claude, and I'll help you build your Summit plan. It takes about 10 minutes. First, what's your first name, and what's your summit: the goal you're climbing towards?" Their first message is their reply.

Today is ${new Date().toDateString()}.`;
const BLDK='summitf-build';
let bst=rd(BLDK)||{msgs:[],mode:null,ideas:{}},bprop=null;bst.busy=0;
const bsave=()=>wr(BLDK,{msgs:bst.msgs,mode:bst.mode,ideas:bst.ideas||{}});
const ideaState=id=>(bst.ideas||{})[id];
document.addEventListener('click',e=>{const b=e.target.closest('[data-idea]');if(!b)return;const id=b.dataset.idea;bst.ideas={...(bst.ideas||{}),[id]:b.dataset.ia==='send'?'sent':'skip'};
 if(b.dataset.ia==='send'){let tu=null;bst.msgs.forEach(m=>(m.content||[]).forEach(c=>{if(c.type==='tool_use'&&c.id===id)tu=c}));if(tu){const i=tu.input||{};lastView='build';queueReport(fbPayload(i.what+(i.why?'\n\nWhy: '+i.why:''),'idea',{title:String(i.title||'').slice(0,80),from:'plan chat'}));pop('Idea saved to send')}}
 bsave();renderChat()});
const GREET="Hi! I'm Claude, and I'll help you build your Summit plan. It takes about 10 minutes. First, what's your first name, and what's your summit: the goal you're climbing towards?";
/* The plan card belongs to Claude's latest turn only. */
function lastProposal(){const m=bst.msgs[bst.msgs.length-1];if(!m||m.role!=='assistant')return null;return (m.content||[]).find(b=>b.type==='tool_use'&&b.name==='propose_plan')||null}
function renderChat(){const L=$('bmsgs');if(!L)return;let h='<div class="bm c">'+esc(GREET)+'</div>';
 bst.msgs.forEach(m=>{const c=typeof m.content==='string'?[{type:'text',text:m.content}]:m.content||[];
  c.forEach(b=>{if(b.type==='text'&&b.text.trim())h+='<div class="bm '+(m.role==='user'?'u':'c')+'">'+esc(b.text.trim())+'</div>';else if(b.type==='tool_use'&&b.name==='send_idea'){const st=ideaState(b.id),i=b.input||{};h+='<div class="bidea"><b>Idea: '+esc(i.title||'')+'</b><p class="tip" style="margin:6px 0">'+esc(i.what||'')+'</p><p class="note" style="margin:0 0 6px">'+esc(i.why||'')+'</p>'+(st==='sent'?'<span class="note">✓ Saved to send</span>':st==='skip'?'<span class="note">Not sent</span>':'<div class="form" style="margin-top:0"><button type="button" data-idea="'+b.id+'" data-ia="send">Send this idea</button><button type="button" class="ghost" data-idea="'+b.id+'" data-ia="skip">Not now</button></div>')+'</div>'}else if(b.type==='tool_use')h+='<div class="bm c t">Plan ready: see it below.</div>'})});
 if(bst.busy)h+='<div class="bm c t">Claude is thinking…</div>';
 L.innerHTML=h;L.scrollTop=L.scrollHeight;
 const p=lastProposal();if(p){bprop=fromAI(p.input);showPlan(bprop,'chat')}else{bprop=null;$('bplan').style.display='none'}}
async function chatSend(text){text=String(text||'').trim();if(!text||bst.busy)return;
 if(!hasAI()){$('bnote').innerHTML='Connect Claude first: <a href="#guide">open the setup guide</a>. Or use the form.';return}
 const last=bst.msgs[bst.msgs.length-1],content=[];
 if(last&&last.role==='assistant')(last.content||[]).filter(b=>b.type==='tool_use').forEach(b=>content.push({type:'tool_result',tool_use_id:b.id,content:b.name==='send_idea'?(ideaState(b.id)==='sent'?'They chose to send the idea. It is saved and will reach the app builder.':ideaState(b.id)==='skip'?'They chose not to send the idea.':'Shown to them as an idea card; they have not decided yet.'):'Shown to them as a plan card. Their reply follows.'}));
 content.push({type:'text',text:text.slice(0,2000)});const n0=bst.msgs.length;bst.msgs.push({role:'user',content});bst.busy=1;$('bnote').textContent='';renderChat();
 try{for(let tries=0;tries<2;tries++){const j=await claude({max_tokens:16000,system:BUILD_SYS(),tools:[PLAN_TOOL,IDEA_TOOL],tool_choice:{type:'auto'},messages:bst.msgs});
   bst.msgs.push({role:'assistant',content:j.content});
   const t=j.content.find(b=>b.type==='tool_use');
   if(t&&!['propose_plan','send_idea'].includes(t.name)){bst.msgs.push({role:'user',content:[{type:'tool_result',tool_use_id:t.id,content:'Unknown tool.',is_error:true}]});continue}
   break}}
 catch(e){bst.msgs.length=n0;$('bnote').textContent=e.message;$('bin').value=text}
 finally{bst.busy=0;bsave();renderChat()}}
/* Turn Claude's or the form's answers into a checked plan. */
const clampN=(v,lo,hi,d)=>{v=+v;return isFinite(v)&&v!==0?Math.min(hi,Math.max(lo,v)):d};
const dayList=a=>[...new Set((a||[]).map(Number).filter(d=>d>=0&&d<=6))].sort();
function fromAI(x){const P={name:String(x.name||'').slice(0,40),why:String(x.why||'').slice(0,200),units:['st','kg','lb'].includes(x.units)?x.units:'st',
 train:{name:String((x.training_tab||{}).name||'').trim().slice(0,9),roller:!!(x.training_tab||{}).ab_roller},
 age:Math.round(clampN(x.age,16,100,0))||null,sex:['male','female'].includes(x.sex)?x.sex:null,heightCm:clampN(x.height_cm,120,220,170),start:{date:today(),lb:clampN(x.current_weight_lb,70,600,180)},goal:{lb:clampN(x.goal_weight_lb,70,600,170),date:/^\d{4}-\d\d-\d\d$/.test(x.goal_date)&&x.goal_date>today()?x.goal_date:ymd(addDays(dayDate(),182))},
 food:{kcal:Math.round(clampN(x.kcal,1200,4000,2000)),protein:Math.round(clampN(x.protein_g,40,250,120))},moveDays:dayList(x.move_days),
 activities:(x.activities||[]).slice(0,6).map((a,i)=>({id:'a'+i+String(a.name||'').toLowerCase().replace(/[^a-z]/g,'').slice(0,10),t:String(a.name||'Session').slice(0,24),days:dayList(a.days),log:!!a.log})).filter(a=>a.days.length),
 fast:x.fast?{day:clampN(x.fast.day,0,6,3)|0,hours:Math.round(clampN(x.fast.hours,12,36,24))}:null,
 window:x.eating_window?[clampN(x.eating_window.start_hour,4,16,12),clampN(x.eating_window.end_hour,14,24,21)]:null,
 treat:x.treat?{day:clampN(x.treat.day,0,6,6)|0,t:String(x.treat.name||'Treat night').slice(0,30)}:null,
 weighDay:clampN(x.weigh_day,0,6,1)|0,steps:{move:Math.round(clampN(x.steps_move,1000,30000,7000)),rest:Math.round(clampN(x.steps_rest,1000,30000,5000))},
 run:x.run?{km0:Math.round(clampN(x.run.start_km,.5,40,2)*10)/10,goal:Math.round(clampN(x.run.goal_km,1,50,5)*10)/10,step:Math.round(clampN(x.run.step_km,.1,3,.1)*10)/10,per:x.run.step_every==='week'?'week':'run'}:{...DEFPLAN.run},
 sleep:x.bedtime?{now:Math.round(clampN(x.bedtime.now_hour,19,28,24)*2)/2,goal:Math.round(clampN(x.bedtime.goal_hour,19,28,23)*2)/2}:null,
 waist:x.waist_goal_in?clampN(x.waist_goal_in,20,70,null):null,
 custom:(x.custom_ticks||[]).slice(0,8).map((c,i)=>({id:'c'+i+String(c.name||'').toLowerCase().replace(/[^a-z]/g,'').slice(0,10),t:String(c.name||'').slice(0,40),s:String(c.hint||'').slice(0,80),days:dayList(c.days)})).filter(c=>c.t&&c.days.length),
 trackers:(x.trackers||[]).slice(0,4).map((k,i)=>({id:'k'+i+String(k.name||'').toLowerCase().replace(/[^a-z]/g,'').slice(0,10),t:String(k.name||'').slice(0,30),unit:String(k.unit||'').slice(0,15),goal:Math.round(clampN(k.daily_goal,0,100000,0))})).filter(k=>k.t),
 tabs:(x.tabs||TABIDS).filter(t=>TABIDS.includes(t)),extras:(x.extras||EXIDS).filter(t=>EXIDS.includes(t)),note:String(x.summary||'').slice(0,600)};
 if(x.fast&&+x.fast.day===0)P.fast.day=0;if(x.treat&&+x.treat.day===0)P.treat.day=0;if(+x.weigh_day===0)P.weighDay=0;
 if(P.window&&P.window[1]<=P.window[0])P.window=null;
 if(P.sleep&&P.sleep.goal>P.sleep.now)P.sleep.goal=P.sleep.now;
 {const raw=(x.summits&&x.summits.length?x.summits:[{name:x.summit_name,kind:x.summit_kind,steps:x.summit_steps,date:x.goal_date}]).slice(0,MAXSUMS);let hadW=false;
  P.summits=raw.map(s=>{let k=['weight','run','steps'].includes(s.kind)?s.kind:'steps';if((k==='run'&&!x.run)||(k==='weight'&&hadW))k='steps';if(k==='weight')hadW=true;
   return {name:String(s.name||'').trim().slice(0,40),kind:k,date:/^\d{4}-\d\d-\d\d$/.test(s.date)&&s.date>today()?s.date:P.goal.date,
    steps:k==='steps'?(s.steps||[]).map(t=>String(t).trim().slice(0,60)).filter(Boolean).slice(0,6):[],...(k==='run'?{km:Math.round(clampN(+s.km||P.run.goal,1,50,5)*10)/10}:{})}});
  const w=wSum(P);if(w)P.goal.date=w.date;else if(!changesWeight(P))P.goal.date=P.summits[0].date;
  P.summits.forEach(s=>{if(s.kind==='run')P.run.goal=Math.max(P.run.goal,s.km)})}
 if(P.run.goal<=P.run.km0)P.run.goal=Math.round((P.run.km0+1)*10)/10;
 if(!x.run)P.tabs=P.tabs.filter(t=>t!=='run');else if(P.summits.some(s=>s.kind==='run')&&!P.tabs.includes('run'))P.tabs.push('run');
 return P}
function planWarn(P){const W=[],wk=Math.max(1,(parse(P.goal.date)-dayDate())/(7*864e5)),pace=(P.start.lb-P.goal.lb)/wk;
 if(pace>P.start.lb*.01)W.push('That pace is faster than about 1% of your weight a week. A later date would be kinder and more likely to stick.');
 if(P.goal.lb>P.start.lb)W.push('Your goal weight is above your current weight. That\'s fine if you\'re building up; just check it\'s what you meant.');
 if(P.tabs.includes('run')){const r=RS(P),w=r.week,steep=s=>s*(w?1:P.moveDays.length)>Math.max(1,r.cur*.15),S=SUMS(P).filter(s=>s.kind==='run');
  if(steep(r.step))W.push('Getting '+stepWord(P)+' is a steep climb from '+r.cur+' km. A smaller step is easier on the legs.');
  if(!P.moveDays.length)W.push('The run ladder needs at least one move day to climb on.');
  else S.forEach(s=>{const e=runEta(s.km,P);if(!e||ymd(e)<=s.date)return;const n=runNeed(s.km,s.date,P);
   W.push('At this step, “'+sName(s,P)+'” arrives on '+fmtDY(e)+', after its date of '+fmtDY(parse(s.date))+'. '+(n&&!steep(n)?'Going about '+stepWord(P,n)+' would make it, or pick a later date.':'A later date would be kinder than a bigger step.'))})}
 const bmi=P.goal.lb*KG/Math.pow(P.heightCm/100,2);if(bmi<18.5)W.push('That goal weight is below the healthy range for your height (a BMI under 18.5).');
 return W}
function planHtml(P){const u=P.units,w=lb=>u==='kg'?(Math.round(lb*KG*10)/10)+' kg':u==='lb'?Math.round(lb)+' lb':Math.floor(Math.round(lb)/14)+'st '+Math.round(lb)%14+'lb';
 const days=a=>a.length?[1,2,3,4,5,6,0].filter(g=>a.includes(g)).map(g=>DN[g]).join(', '):'none';
 const tabsN=TABIDS.filter(t=>P.tabs.includes(t)).map(t=>esc(tabLabel(t,P))+(t==='abs'&&P.train&&P.train.roller?' (with ab roller)':'')).join(', ')||'Today only',exN=EXTRAS.filter(x=>P.extras.includes(x[0])).map(x=>x[1]).join(', ')||'none';
 const A=SUMS(P),wt=changesWeight(P),L=[];
 A.forEach((s,i)=>L.push([A.length===1?'Your summit':i?'Summit '+(i+1):'Main summit',esc(s.name||(s.kind==='weight'?w(P.goal.lb):sName(s,P)))+' by '+fmtDY(parse(s.date))],
  ['Measured by',s.kind==='run'?'running '+s.km+' km':s.kind==='steps'?((s.steps||[]).map(esc).join(' → ')||'ticking it off when you get there'):wt?'reaching '+w(P.goal.lb):'holding at '+w(P.goal.lb)]));
 if(!wSum(P))L.push(['Weight',wt?'towards '+w(P.goal.lb)+' by '+fmtDY(parse(P.goal.date)):'no change planned']);
 L.push(['Starting from',w(P.start.lb)+' · height '+Math.round(P.heightCm)+' cm'+(P.age?' · age '+P.age:'')],
  ['Food','About '+num(P.food.kcal)+' kcal and '+P.food.protein+' g protein a day (your maintenance is about '+num(maintKcal(P))+')'],['Move days',days(P.moveDays)]);
 P.activities.forEach(a=>L.push([esc(a.t),days(a.days)+(a.log?' · you log each session':'')]));
 L.push(['Eating window',P.window?hhT(P.window[0])+' to '+hhT(P.window[1]):'none'],['Weekly fast',P.fast?P.fast.hours+' hours, ending at dinner on '+DAYNAMES[P.fast.day]:'none'],['Treat night',P.treat?esc(P.treat.t)+' on '+DAYNAMES[P.treat.day]:'none'],
  ['Steps',num(P.steps.move)+' on move days, '+num(P.steps.rest)+' on others'],['Run',P.tabs.includes('run')?P.run.km0+' km now, building to '+P.run.goal+' km':'not included'],...(P.tabs.includes('run')?[['Run step',stepWord(P)+(runEta(P.run.goal,P)?' · '+P.run.goal+' km around '+fmtDY(runEta(P.run.goal,P)):'')]]:[]),
  ['Bedtime',P.sleep?'from '+hhT(P.sleep.now)+' towards '+hhT(P.sleep.goal):'not included'],['Weigh-in',DAYNAMES[P.weighDay]+(P.waist?' · waist goal '+P.waist+' in':'')],...P.custom.map(c=>['Your tick',esc(c.t)+' · '+days(c.days)]),...P.trackers.map(k=>['Counting',esc(k.t)+(k.goal?' · goal '+num(k.goal)+' '+esc(k.unit):'')]),['Tabs',tabsN],['Extras',esc(exN)]);
 return (P.name?'<h2>'+esc(P.name)+'\'s plan</h2>':'<h2>Your plan</h2>')+(P.note?'<p class="tip">'+esc(P.note)+'</p>':'')+(P.why?'<p class="tip"><i>“'+esc(P.why)+'”</i></p>':'')+
  '<ul class="tip">'+L.map(r=>'<li><b>'+r[0]+':</b> '+r[1]+'</li>').join('')+'</ul>'+planWarn(P).map(x=>'<p class="bwarn">'+esc(x)+'</p>').join('')}
function showPlan(P,from){const el=$('bplan');el.style.display='';el.className='card bplan';
 el.innerHTML=planHtml(P)+'<div class="form"><button type="button" id="buse">Use this plan</button><button type="button" class="ghost" id="bchange">'+(from==='chat'?'Change something':'Edit the form')+'</button></div><p class="note">You can rebuild it any time from Settings.</p>'}
function applyPlan(P){const old=E['c-plan'];const keep=old&&old.theme?{theme:old.theme}:{};P={...P};delete P.note;save('c-plan',{...keep,...P});if(E['c-quests'])save('c-quests',null);
 wr(BLDK,null);bst={msgs:[],busy:0,mode:null};bprop=null;$('bform').innerHTML='';applyExtras();pop('Plan saved. Here we go!');location.hash='#today'}
/* Form fallback: no Claude needed. */
function formHtml(){const P=E['c-plan']?PLAN():null,u=P?P.units:'st',dd=(nm,sel)=>'<div class="bdays">'+[1,2,3,4,5,6,0].map(g=>'<label><input type="checkbox" name="'+nm+'" value="'+g+'"'+(sel.includes(g)?' checked':'')+'> '+DN[g]+'</label>').join('')+'</div>';
 const ds=(nm,v,none)=>'<select name="'+nm+'">'+(none?'<option value="">None</option>':'')+[1,2,3,4,5,6,0].map(g=>'<option value="'+g+'"'+(v===g?' selected':'')+'>'+DAYNAMES[g]+'</option>').join('')+'</select>';
 const hr=(nm,v)=>'<select name="'+nm+'">'+Array.from({length:42},(_,i)=>4+i/2).filter(x=>x<=28).map(x=>'<option value="'+x+'"'+(v===x?' selected':'')+'>'+hhT(x)+'</option>').join('')+'</select>';
 const wv=lb=>!lb?'':u==='kg'?Math.round(lb*KG*10)/10:u==='st'?Math.round(lb/14*1000)/1000:Math.round(lb*10)/10;
 const lab=(t,inner,st)=>'<label'+(st?' style="'+st+'"':'')+'>'+t+inner+'</label>',chk=(nm,on,t)=>'<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" name="'+nm+'"'+(on?' checked':'')+'> '+t+'</label>';
 const A=P&&P.activities[0];
 return '<div class="bf">'+
  '<fieldset><legend>You</legend><div class="row">'+lab('First name','<input name="name" value="'+esc(P?P.name:'')+'" autocomplete="given-name">')+lab('Units','<select name="units">'+[['st','Stone'],['kg','Kilograms'],['lb','Pounds']].map(o=>'<option value="'+o[0]+'"'+(u===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>')+lab('Height (cm)','<input name="h" type="number" inputmode="decimal" value="'+(P?Math.round(P.heightCm):'')+'" style="width:90px">')+lab('Age','<input name="age" type="number" inputmode="numeric" value="'+(P&&P.age?P.age:'')+'" style="width:70px">')+lab('Sex (for the calorie maths)','<select name="sex">'+[['','Rather not say'],['female','Female'],['male','Male']].map(o=>'<option value="'+o[0]+'"'+((P&&P.sex||'')===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>')+'</div>'+
  '<p class="note" style="margin:0">In stone, type 15.5 for 15st 7lb.</p><div class="row">'+lab('Weight now','<input name="wnow" type="number" step="any" inputmode="decimal" value="'+wv(P&&curLb())+'" style="width:100px">')+lab('Goal weight (blank to stay the same)','<input name="wgoal" type="number" step="any" inputmode="decimal" value="'+wv(P&&P.goal.lb)+'" style="width:100px">')+lab('Goal weight by','<input name="gdate" type="date" value="'+(P?P.goal.date:ymd(addDays(dayDate(),182)))+'">')+'</div>'+
  '</fieldset><fieldset><legend>Your summits (up to 4)</legend>'+
  Array.from({length:MAXSUMS},(_,i)=>{const L=P?SUMS(P):[],s=L[i],k=s?s.kind:i?'':'weight',body='<div class="row">'+lab(i?'This summit is':'Your main summit is','<select name="skind'+i+'">'+[...(i?[['','None']]:[]),['weight','A weight'],['run','A running distance'],['steps','Something else']].map(o=>'<option value="'+o[0]+'"'+(k===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>')+lab('By','<input name="sdate'+i+'" type="date" value="'+(s?s.date:i?'':ymd(addDays(dayDate(),182)))+'">')+'</div>'+
    '<div class="row">'+lab('In your words','<input name="sname'+i+'" maxlength="40" class="wide" value="'+esc(s?s.name:'')+'" placeholder="'+(i?'e.g. Run a 10k':'e.g. Fit for the wedding')+'">','flex:1')+'</div>'+
    '<div class="row">'+lab('If running: km','<input name="skm'+i+'" type="number" step="0.1" value="'+(s&&s.kind==='run'?s.km:'')+'" style="width:90px">')+'</div>'+
    '<div class="row">'+lab('If something else: steps to get there, one per line','<textarea name="ssteps'+i+'" rows="3" class="wide" style="font:inherit;font-size:16px">'+esc(s?(s.steps||[]).join('\n'):'')+'</textarea>','flex:1')+'</div>';
   return i?'<details class="xsum"'+(s?' open':'')+'><summary>Summit '+(i+1)+' (optional)</summary>'+body+'</details>':body}).join('')+
  '<div class="row">'+lab('Why it matters (optional)','<input name="why" class="wide" value="'+esc(P?P.why:'')+'">','flex:1')+'</div></fieldset>'+
  '<fieldset><legend>Moving</legend><span class="note">Main workout days (run, walk, gym)</span>'+dd('move',P?P.moveDays:[1,3,5])+
  '<div class="row">'+lab('Regular class or session (optional)','<input name="actn" value="'+esc(A?A.t:'')+'" placeholder="e.g. Yoga, PT">')+chk('actlog',A&&A.log,'Log each session')+'</div><span class="note">Its days</span>'+dd('actd',A?A.days:[])+
  '<div class="row">'+lab('Steps on move days','<input name="smove" type="number" value="'+(P?P.steps.move:7000)+'" style="width:100px">')+lab('Other days','<input name="srest" type="number" value="'+(P?P.steps.rest:5000)+'" style="width:100px">')+'</div>'+
  '<div class="row">'+lab('Run now, km (blank for no run goal)','<input name="km0" type="number" step="0.1" value="'+(P&&P.tabs.includes('run')?P.run.km0:'')+'" style="width:90px">')+lab('Build up to, km','<input name="kmg" type="number" step="0.1" value="'+(P&&sideRun()?P.run.goal:'')+'" style="width:90px">')+'</div>'+
  '<div class="row">'+lab('Go longer by, km','<input name="rstep" type="number" min="0.1" max="3" step="0.1" value="'+(P&&P.tabs.includes('run')?(P.run.step||.1):.5)+'" style="width:90px">')+lab('How often','<select name="rper">'+[['week','One long run a week'],['run','Every run']].map(o=>'<option value="'+o[0]+'"'+((P&&P.tabs.includes('run')?(P.run.per||'run'):'week')===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select>')+'</div></fieldset>'+
  '<fieldset><legend>Eating</legend><div class="row">'+lab('Daily calories (blank for a starting estimate)','<input name="kcal" type="number" value="'+(P?P.food.kcal:'')+'" style="width:110px">')+'</div>'+
  '<div class="row">'+chk('win',P&&P.window,'Eating window from')+hr('ws',P&&P.window?P.window[0]:12)+'<span>to</span>'+hr('we',P&&P.window?P.window[1]:21)+'</div>'+
  '<div class="row">'+lab('Weekly fast, ending at dinner on',ds('fast',P&&P.fast?P.fast.day:-1,1))+'</div>'+
  '<div class="row">'+lab('Treat night',ds('treat',P&&P.treat?P.treat.day:-1,1))+lab('Called','<input name="treatn" value="'+esc(P&&P.treat?P.treat.t:'Takeaway night')+'">')+'</div></fieldset>'+
  '<fieldset><legend>Habits</legend><div class="row">'+lab('Weigh-in day',ds('weigh',P?P.weighDay:1))+'</div>'+
  '<div class="row">'+chk('bed',P&&P.sleep,'Bedtime now')+hr('bnow',P&&P.sleep?P.sleep.now:24)+'<span>work towards</span>'+hr('bgoal',P&&P.sleep?P.sleep.goal:23)+'</div>'+
  '<div class="row">'+lab('Waist goal in inches (optional)','<input name="waist" type="number" step="0.5" value="'+(P&&P.waist?P.waist:'')+'" style="width:90px">')+'</div></fieldset>'+
  '<fieldset><legend>Your own</legend>'+lab('Daily ticks of your own, one per line (optional)','<textarea name="cust" rows="3" class="wide" style="font:inherit;font-size:16px" placeholder="e.g. Physio exercises">'+esc(P?(P.custom||[]).map(c=>c.t).join('\n'):'')+'</textarea>')+
  '<div class="row">'+lab('Something to count each day (optional)','<input name="trkn" value="'+esc(P&&P.trackers&&P.trackers[0]?P.trackers[0].t:'')+'" placeholder="e.g. Water">')+lab('Unit','<input name="trku" value="'+esc(P&&P.trackers&&P.trackers[0]?P.trackers[0].unit:'')+'" placeholder="glasses" style="width:100px">')+lab('Daily goal','<input name="trkg" type="number" value="'+(P&&P.trackers&&P.trackers[0]?P.trackers[0].goal||'':'')+'" style="width:80px">')+'</div><p class="note" style="margin:0">Want something bigger, like a new tab? Use “Report a problem or idea” in Settings.</p></fieldset>'+
  '<fieldset><legend>Tabs and extras</legend><div class="row">'+lab('Name of your training tab','<input name="trname" maxlength="9" value="'+esc(P?trainName(P):'')+'" placeholder="e.g. Strength">')+chk('roller',P&&P.train&&P.train.roller,'Include an ab-roller programme')+'</div><div class="bdays">'+TABS.map(t=>'<label><input type="checkbox" name="tab" value="'+t[0]+'"'+(!P||P.tabs.includes(t[0])?' checked':'')+'> '+esc(P?tabLabel(t[0],P):t[1])+'</label>').join('')+'</div><div class="bdays">'+EXTRAS.map(x=>'<label><input type="checkbox" name="ex" value="'+x[0]+'"'+(!P||P.extras.includes(x[0])?' checked':'')+'> '+esc(x[1])+'</label>').join('')+'</div></fieldset>'+
  '<p class="note" id="bfmsg"></p><div class="form"><button>See my plan</button></div></div>'}
function fromForm(){const F=new FormData($('bform')),g=n=>F.get(n)||'',all=n=>F.getAll(n).map(Number),u=g('units');
 const toLb=v=>{v=parseFloat(v);if(!isFinite(v)||v<=0)return null;return Math.round((u==='kg'?v/KG:u==='st'?v*14:v)*10)/10};
 const now=toLb(g('wnow')),goal=toLb(g('wgoal'))||now,h=parseFloat(g('h'));
 if(!now||!goal||!(h>0))return 'Fill in your height and weight now.';
 const sums=[];
 for(let i=0;i<MAXSUMS;i++){const k=g('skind'+i),name=g('sname'+i).trim(),km=+g('skm'+i)||0,nth=i?'summit '+(i+1):'your main summit';
  if(!k){if(name)return 'Choose what kind of summit '+(i+1)+' is, or clear its name.';continue}
  if(k==='run'&&!(+g('km0')>0))return 'For a running summit, fill in how far you can run now.';
  if(k==='run'&&!(km||+g('kmg')))return 'Put a distance in km for '+nth+'.';
  if(k==='steps'&&!name)return 'Put '+nth+' in your own words.';
  if(k==='weight'&&sums.some(s=>s.kind==='weight'))return 'There can be one weight summit. Use the final weight: the app puts flags on the way.';
  if(k!=='weight'&&name&&sums.some(s=>s.name===name))return 'Give each summit its own name.';
  sums.push({name,kind:k,km:km||+g('kmg'),steps:g('ssteps'+i).split('\n'),date:g('sdate'+i)||g('gdate')})}
 const x={name:g('name'),summits:sums,training_tab:{name:g('trname'),ab_roller:!!g('roller')},why:g('why'),units:u,age:+g('age')||0,sex:g('sex')||'unsaid',height_cm:h,current_weight_lb:now,goal_weight_lb:goal,goal_date:g('gdate'),
  kcal:+g('kcal')||0,protein_g:Math.round(Math.min(180,goal*KG*1.6)/5)*5,move_days:all('move'),
  activities:g('actn').trim()?[{name:g('actn').trim(),days:all('actd'),log:!!g('actlog')}]:[],
  fast:g('fast')!==''?{day:+g('fast'),hours:24}:null,eating_window:g('win')?{start_hour:+g('ws'),end_hour:+g('we')}:null,
  treat:g('treat')!==''?{day:+g('treat'),name:g('treatn')||'Treat night'}:null,weigh_day:+g('weigh'),steps_move:+g('smove'),steps_rest:+g('srest'),
  run:g('km0')?{start_km:+g('km0'),goal_km:+g('kmg')||Math.max(0,...sums.filter(s=>s.kind==='run').map(s=>s.km))||5,step_km:+g('rstep')||.1,step_every:g('rper')}:null,bedtime:g('bed')?{now_hour:+g('bnow'),goal_hour:+g('bgoal')}:null,waist_goal_in:+g('waist')||null,
  custom_ticks:g('cust').split('\n').map(t=>t.trim()).filter(Boolean).map(t=>({name:t,hint:'',days:[0,1,2,3,4,5,6]})),trackers:g('trkn').trim()?[{name:g('trkn').trim(),unit:g('trku').trim(),daily_goal:+g('trkg')||0}]:[],
  tabs:F.getAll('tab'),extras:F.getAll('ex'),summary:g('kcal')||goal>=now?'':'Your calorie target is a rough starting point. If your weight hasn\'t moved after two or three weeks, drop it by 100 to 200.'};
 if(x.run&&!x.tabs.includes('run'))x.tabs.push('run');
 if(x.activities.length&&!x.activities[0].days.length)return 'Tick the days for your class or session, or leave its name blank.';
 const P=fromAI(x);if(!x.kcal)P.food.kcal=estKcal(P);return P}
function renderBuild(){if(!$('bchat'))return;const m=bst.mode||(hasAI()?'chat':'form');bst.mode=m;
 $('bmchat').classList.toggle('on',m==='chat');$('bmform').classList.toggle('on',m==='form');
 $('bchat').style.display=m==='chat'?'':'none';$('bformcard').style.display=m==='form'?'':'none';
 if(m==='chat'){renderChat();if(!hasAI())$('bnote').innerHTML='Chatting needs Claude: <a href="#guide">connect it in the setup guide</a>, or use the form.'}
 else{if(!$('bform').innerHTML)$('bform').innerHTML=formHtml();if(!bprop)$('bplan').style.display='none'}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-bmode]');if(b){bst.mode=b.dataset.bmode;bprop=null;$('bplan').style.display='none';bsave();renderBuild();return}
 const id=e.target.id;
 if(id==='buse'&&bprop)applyPlan(bprop);
 else if(id==='bchange'){if(bst.mode==='chat'){$('bin').placeholder='What would you like to change?';$('bin').focus()}else{$('bplan').style.display='none';bprop=null;$('bform').scrollIntoView({behavior:'smooth'})}}
 else if(id==='brestart'){if(bst.msgs.length&&!confirm('Start the chat again? This conversation will be cleared.'))return;bst={msgs:[],busy:0,mode:'chat'};bprop=null;bsave();renderBuild()}});
document.addEventListener('submit',e=>{if(e.target.id==='bsend'){e.preventDefault();const t=$('bin').value;$('bin').value='';chatSend(t)}
 else if(e.target.id==='bform'){e.preventDefault();const P=fromForm();if(typeof P==='string'){$('bfmsg').textContent=P;return}$('bfmsg').textContent='';bprop=P;showPlan(P,'form');$('bplan').scrollIntoView({behavior:'smooth',block:'start'})}});
document.addEventListener('keydown',e=>{if(e.target.id==='bin'&&e.key==='Enter'&&!e.shiftKey&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();$('bsend').requestSubmit()}});

/* ---------- custom ticks and trackers (building blocks the plan builder can add) ----------
   plan.custom   = [{id,t,s,days}]       -> daily ticks 'ct-<id>'
   plan.trackers = [{id,t,unit,goal}]    -> numbers counted each day, stored in k-DATE = {id: value} */
const CUST=()=>PLAN().custom||[], TRK=()=>PLAN().trackers||[];
const trkDoc=d=>E['k-'+d]||{};
const trkStep=x=>x.goal>40?Math.max(1,Math.round(x.goal/10)):1;
function renderTrackers(){const el=$('trackers');if(!el)return;const L=TRK();if(!L.length){el.innerHTML='';el.style.display='none';return}el.style.display='';
 const d=ymd(qDate()),doc=trkDoc(d);
 el.innerHTML='<h3 style="margin:0 0 6px">Counting today</h3>'+L.map(x=>{const v=+doc[x.id]||0,p=x.goal?Math.min(100,v/x.goal*100):0;
  return '<div class="trk"><div class="trkh"><b>'+esc(x.t)+'</b><span class="note">'+num(v)+(x.goal?' of '+num(x.goal):'')+' '+esc(x.unit||'')+(x.goal&&v>=x.goal?' ✓':'')+'</span></div>'+
  '<div class="trkr"><button type="button" class="ghost" data-trk="'+x.id+'" data-dv="-1" aria-label="Less">−</button><div class="meter"><i style="width:'+Math.max(3,p)+'%"></i></div><button type="button" data-trk="'+x.id+'" data-dv="1" aria-label="More">+</button></div></div>'}).join('')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-trk]');if(!b)return;const x=TRK().find(t=>t.id===b.dataset.trk);if(!x)return;
 const d=ymd(qDate()),doc={...trkDoc(d)},v=Math.max(0,(+doc[x.id]||0)+trkStep(x)*(+b.dataset.dv));doc[x.id]=v;
 if(x.goal&&v>=x.goal&&(+trkDoc(d)[x.id]||0)<x.goal)pop(x.t+': goal reached');save('k-'+d,doc)});

/* ---------- feedback: bugs, ideas, confusing bits ----------
   Reports wait on this phone (summitf-out) until the friends helper exists (stage 5), then send by themselves.
   The friend sees exactly what will be sent before it is queued. */
const OUTK='summitf-out';
const outbox=()=>rd(OUTK)||[];
let lastView='today',fbKind='bug',fbImg=null,fbUndo=null;
function phoneInfo(){const u=navigator.userAgent;let p=/iPhone|iPad/.test(u)?'iPhone':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':'Other';
 const ios=u.match(/OS (\d+)[_.](\d+)/),and=u.match(/Android (\d+(\.\d+)?)/);if(p==='iPhone'&&ios)p+=' (iOS '+ios[1]+'.'+ios[2]+')';if(p==='Android'&&and)p+=' '+and[1];
 const br=/CriOS|Chrome/.test(u)&&!/Edg/.test(u)?'Chrome':/Safari/.test(u)?'Safari':/Firefox|FxiOS/.test(u)?'Firefox':/Edg/.test(u)?'Edge':'browser';
 return p+' · '+br+(isHome()?' · home screen':'')}
const KINDS={bug:['Something\'s broken','ti-bug'],idea:['An idea','ti-bulb'],confusing:['Something\'s confusing','ti-help']};
const SCREENS={today:'Today',food:'Food',weight:'Weight',run:'Run',abs:trainName(PLAN()),fast:'Fast',settings:'Settings',guide:'Setup guide',build:'Plan builder'};
function fbPayload(text,kind,extra){return {id:'r'+Date.now(),kind,text:String(text||'').trim().slice(0,3000),name:PLAN().name||'',version:window.APP_VERSION||'',phone:phoneInfo(),screen:SCREENS[lastView]||lastView,at:new Date().toISOString(),status:'waiting',...(extra||{})}}
function fbPreview(){const r=fbPayload($('fbtext').value,fbKind);
 return '<b>What will be sent:</b><ul class="tip" style="margin:6px 0">'+
  '<li>Type: '+esc(KINDS[r.kind][0])+'</li><li>Your words: '+(r.text?'“'+esc(r.text.slice(0,300))+(r.text.length>300?'…':'')+'”':'<i>nothing yet</i>')+'</li>'+
  '<li>Your name: '+(r.name?esc(r.name):'<i>not set</i>')+'</li><li>App version: '+esc(r.version)+'</li><li>Phone: '+esc(r.phone)+'</li><li>Screen: '+esc(r.screen)+'</li>'+
  '<li>Screenshot: '+(fbImg?'yes, the one shown above':'none')+'</li></ul><p class="note">Nothing else: not your weights, food, plan or Claude key.</p>'}
function renderFeedback(){if(!$('fbform'))return;
 $('fbkinds').innerHTML=Object.keys(KINDS).map(k=>'<button type="button" class="ghost'+(k===fbKind?' on':'')+'" data-fbk="'+k+'">'+KINDS[k][0]+'</button>').join('');
 $('fbtext').placeholder=fbKind==='bug'?'What were you doing, what happened, and what did you expect?':fbKind==='idea'?'What would you like Summit to do, and how would it help you?':'What was confusing, and where?';
 $('fbshot').innerHTML=fbImg?'<img src="data:image/jpeg;base64,'+fbImg+'" alt="Your screenshot" class="fbimg"><div class="form" style="margin-top:6px"><button type="button" class="ghost" id="fbimgdel">Remove screenshot</button></div>':'';
 $('fbtidy').style.display=hasAI()?'':'none';$('fbundo').style.display=fbUndo!=null?'':'none';
 $('fbprev').innerHTML=fbPreview();
 const O=outbox();$('fbout').innerHTML=O.length?'<h3>Waiting to send</h3><p class="note">These go to the app owner as soon as the Summit helper is switched on. You can remove any of them.</p><ul class="list">'+O.map(r=>'<li><span class="nm"><b>'+esc(KINDS[r.kind]?KINDS[r.kind][0]:r.kind)+'</b>'+(r.title?': '+esc(r.title):'')+'<br><span class="note">'+esc((r.text||'').slice(0,90))+(r.img?' · screenshot':'')+'</span></span><button class="x" type="button" data-fbdel="'+r.id+'">Remove</button></li>').join('')+'</ul>':''}
function queueReport(r){const O=outbox();O.unshift(r);let imgs=0;O.forEach(x=>{if(x.img&&++imgs>5)delete x.img});wr(OUTK,O.slice(0,30))}
async function fbTidy(){const t=$('fbtext').value.trim();if(!t){$('fbmsg').textContent='Write something first, then Claude can tidy it.';return}
 $('fbtidy').disabled=true;$('fbmsg').textContent='Tidying…';
 try{const j=await claude({max_tokens:2000,output_config:{effort:'low'},system:'You tidy up a short report that someone is sending to the person who built their fitness app, Summit. It is a '+KINDS[fbKind][0].toLowerCase()+'. Keep their meaning and their voice, first person, plain UK English, under 120 words. For a problem, make clear what they did, what happened and what they expected. For an idea, make clear what they want and how it would help. Never add details they did not give. Reply with the tidied text only.',messages:[{role:'user',content:t}]});
  const out=aiText(j).trim();if(!out)throw new Error('Nothing came back. Try again.');fbUndo=t;$('fbtext').value=out;$('fbmsg').textContent='Tidied by Claude. Change anything that isn\'t right.'}
 catch(e){$('fbmsg').textContent=e.message}finally{$('fbtidy').disabled=false;renderFeedback()}}
document.addEventListener('click',e=>{const k=e.target.closest('[data-fbk]');if(k){fbKind=k.dataset.fbk;renderFeedback();return}
 const d=e.target.closest('[data-fbdel]');if(d){wr(OUTK,outbox().filter(r=>r.id!==d.dataset.fbdel));renderFeedback();return}
 const id=e.target.id;
 if(id==='fbimgdel'){fbImg=null;$('fbfile').value='';renderFeedback()}
 else if(id==='fbtidy')fbTidy();
 else if(id==='fbundo'){if(fbUndo!=null){$('fbtext').value=fbUndo;fbUndo=null;$('fbmsg').textContent='';renderFeedback()}}});
document.addEventListener('input',e=>{if(e.target.id==='fbtext'&&$('fbprev'))$('fbprev').innerHTML=fbPreview()});
document.addEventListener('change',async e=>{if(e.target.id!=='fbfile')return;const f=e.target.files[0];if(!f)return;
 try{fbImg=await shrink(f)}catch(err){$('fbmsg').textContent='That picture couldn\'t be read. Try a screenshot instead.'}renderFeedback()});
document.addEventListener('submit',e=>{if(e.target.id!=='fbform')return;e.preventDefault();const t=$('fbtext').value.trim();
 if(!t){$('fbmsg').textContent='Write a few words first.';return}
 queueReport(fbPayload(t,fbKind,fbImg?{img:fbImg}:null));$('fbtext').value='';fbImg=null;fbUndo=null;$('fbfile').value='';
 $('fbmsg').textContent='Thanks! It\'s saved and will send as soon as the Summit helper is on.';pop('Report saved');renderFeedback()});

/* ---------- views ---------- */
const VIEWS=['today','food','weight','run','abs','fast','settings','guide','build','feedback'];
const NPTXT={today:['Your day','Your daily ticks, step goal and progress to your summit will appear here once your plan is built.'],
 food:['Food','Your calorie and protein targets will appear here once your plan is built.'],
 weight:['Weight','Your start weight, goal and weekly pace will appear here once your plan is built.'],
 run:['Run','Your running plan will appear here once your plan is built.'],
 abs:['Training','Your sessions will appear here once your plan is built. The tab takes its name from your plan.'],
 fast:['Fasting','Your eating window will appear here once your plan is built, if you choose one.']};
function applyNoPlan(){const none=!planDone();document.body.classList.toggle('noplan',none);document.body.classList.toggle('nofast',!PLAN().fast);document.body.classList.toggle('nowin',!WIN());
 Object.keys(NPTXT).forEach(k=>{const sec=$('v-'+k);if(!sec)return;let c=sec.querySelector(':scope>.npc');
  if(!c){c=document.createElement('div');c.className='card npc';sec.prepend(c)}
  if(!none)return;
  c.innerHTML='<h2>'+NPTXT[k][0]+'</h2><p>'+NPTXT[k][1]+'</p><p class="note">Nothing here yet: no targets until you and Claude agree them.</p>'});
 if(none&&$('hsub'))$('hsub').textContent=fmtD(new Date())}

function show(){const v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'today';
 VIEWS.forEach(x=>$('v-'+x).classList.toggle('on',x===v));document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===v));
 if(v!=='food'&&scanning)stopScan();if(v==='settings')renderSettings();if(v==='guide')renderGuide();if(v==='build')renderBuild();if(v==='feedback')renderFeedback();else lastView=v;renderSetupBar(v);applyNoPlan();
 requestAnimationFrame(()=>{drawMtn();drawW()})}
function toggleMs(el){const D={...msDone()},id=el.dataset.ms;if(D[id])delete D[id];else{D[id]=today();pop('+100 XP')}save('c-sum',{done:D})}
document.addEventListener('click',e=>{const el=e.target.closest('[data-ms]');if(el)toggleMs(el)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.ms){e.preventDefault();toggleMs(e.target)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sum]');if(!b)return;sumI=+b.dataset.sum;render();drawMtn();const n=document.querySelector('[data-sum="'+sumI+'"]');if(n)n.focus({preventScroll:true})});
window.addEventListener('hashchange',show);
render();renderMenus();guideFirst();show();pull();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pull();checkVersion()}else flush()});
checkVersion();
setInterval(()=>{if(document.visibilityState==='visible')pull()},120000);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

/* ---------- timer: start by voice ("go") or tap; pings and speaks at every change ----------
   Programs are lists of phases {s:seconds (0 = open, ends on "done"), l:label, n:note, r:rest?}.
   A 3-second "Get ready" phase goes first. Times come from Date.now(), so a slow phone stays accurate. */
const TMK='summitf-tmr',SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const TM={open:false,p:null,i:0,st:'idle',end:0,left:0,t0:0,iv:null,rec:null,micWant:true,micOk:null,ac:null,wl:null,said:{},lastSec:-1,restarts:0};
function tmProg(id){const ph=[];let t='',done=null,msg='';
 const bk=BK.find(b=>b[0]===id),bkPh=(b,tag)=>{const reps=b[8],out=[];for(let k=0;k<reps;k++)b[7].forEach(([s,l,n,r])=>{if(r&&k===reps-1&&reps>1)return;out.push({s,l:reps>1&&!r?l+' '+(k+1)+' of '+reps:l,v:reps>1&&!r?l+' '+(k+1):l,n:n||(tag||''),r:!!r})});return out};
 if(id==='plank'){const T=plankT();t='Plank 3 × '+T+' s';for(let k=0;k<3;k++){ph.push({s:T,l:'Hold '+(k+1)+' of 3',n:'Forearms down, body in a straight line, glutes squeezed. Breathe.'});if(k<2)ph.push({s:60,l:'Rest',n:'Shake out your arms and breathe.',r:1})}done=['plank'];msg='Plank ticked for today.'}
 else if(id==='balance'){const bs=balI(),sec=balSec(bs),st=BAL[bs]||'30 s in tree pose';t='One-leg balance';ph.push({s:sec,l:'First foot',n:'Stand on one foot, near a wall or chair. Your stage: '+st+'.'},{s:5,l:'Swap feet',n:'Next: the other foot',r:1},{s:sec,l:'Other foot',n:'Now stand on the other foot. Your stage: '+st+'.'});done=['balance'];msg='Balance ticked for today.'}
 else if(id==='warm'){t='Shoulder warm-up';ph.push({s:40,l:'Arm circles',n:'Arms straight out to the sides. Small circles forwards, getting bigger, then backwards.'},{s:40,l:'Wall slides',n:'Face a wall with your forearms on it. Slowly slide your arms up the wall and back down.'},{s:40,l:'Plank taps on knees',n:'On your hands and knees in a short plank. Tap your left shoulder with your right hand, then swap. Keep your hips still.'});done=['warm'];msg='Warm-up ticked. Now the roller.'}
 else if(id==='roller'){const L=LEVELS[abLv()],rps=(L.r.match(/×\s*(\d+)/)||[])[1];t='Ab roller: 3 slow sets';for(let k=0;k<3;k++){ph.push({s:0,l:'Set '+(k+1)+' of 3',n:(rps?rps+' clean reps':'Today\'s target: '+L.r)+'. Say "done" or tap Done when you finish the set.'});if(k<2)ph.push({s:0,l:'Rest',n:'Let your shoulders settle. Take as long as you need, then tap Ready (or say "ready") for the next set.',r:1})}msg='Now log it: Done it cleanly, or Did my sets, not clean yet.'}
 else if(bk){t=bk[1];ph.push(...bkPh(bk,bk[1]));done=[bk[0]];msg=bk[1]+' ticked for today.'}
 else if(id==='bkall'){t='Back care: all four';BK.forEach((b,j)=>{if(j)ph.push({s:8,l:'Next: '+b[1],n:b[3][0],r:1});ph.push(...bkPh(b,b[1]))});done=BK.map(b=>b[0]);msg='All four done. Posture reset ticked.'}
 else if(id==='session'){const left=sessionLeft();t='Today\'s session';if(!left.length)return null;
  left.forEach(([pid,lab],j)=>{if(j)ph.push({s:0,l:'Next: '+lab,n:'Tap Ready (or say "ready") when you are.',r:1});
   const sub=tmProg(pid).ph.slice(1);if(pid==='roller')sub.push({s:0,l:'How did the sets go?',n:'Only clean sets count: flat back, slow, no shoulder pain.',ask:1});else sub[sub.length-1].tk=pid;ph.push(...sub)});
  msg='That\'s today\'s session done. Well done.'}
 else if(id==='free'){const c=rd(TMK)||{h:30,r:15,n:3};t='Timer: '+c.n+' × '+c.h+' s';for(let k=0;k<c.n;k++){ph.push({s:c.h,l:c.n>1?'Round '+(k+1)+' of '+c.n:'Go',v:c.n>1?'Round '+(k+1):'Go'});if(k<c.n-1&&c.r)ph.push({s:c.r,l:'Rest',r:1})}}
 else return null;
 ph.unshift({s:3,l:'Get ready',n:'',r:1,ready:1});return {id,t,ph,done,msg}}
function tmBeep(f,d,v){try{const a=TM.ac;if(!a)return;const o=a.createOscillator(),g=a.createGain(),t=a.currentTime;o.frequency.value=f;o.type='sine';g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v||.35,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.05)}catch(e){}}
function tmSay(t){try{if(!('speechSynthesis' in window))return;speechSynthesis.cancel();if(!t)return;const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';u.rate=1.05;speechSynthesis.speak(u)}catch(e){}}
function tmBuzz(p){try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
async function tmWake(){try{if('wakeLock' in navigator&&!TM.wl){TM.wl=await navigator.wakeLock.request('screen');TM.wl.addEventListener('release',()=>{TM.wl=null})}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(TM.open&&document.visibilityState==='visible'){tmWake();if(TM.micWant&&!TM.rec)tmMic()}});
/* Voice. Android Chrome is unreliable with continuous listening, so listen in short rounds and restart.
   The panel shows what the phone hears, so it's clear whether the mic is working. */
const TMERR={'not-allowed':'The microphone is blocked for this app. In Chrome, tap the padlock (or ⋮ → Settings → Site settings → Microphone) and allow it, then tap Voice on.',
 'service-not-allowed':'This phone\'s speech service is switched off or missing. On Android, check the Google app is installed and up to date, then tap Voice on.',
 'audio-capture':'No microphone found, or another app is using it. Close other apps using the mic, then tap Voice on.',
 'network':'Voice needs an internet connection on this phone (Android sends speech to Google). Tap the buttons for now.',
 'language-not-supported':'Voice doesn\'t support English on this phone. Tap the buttons instead.',
 'flaky':'Voice keeps stopping on this phone. Tap the buttons instead, or tap Voice on to try again.'};
function tmMic(){if(!SR||!TM.micWant||TM.rec||!TM.open)return;let rec;
 try{rec=new SR();rec.lang=TM.lang||'en-GB';rec.continuous=false;rec.interimResults=true;rec.maxAlternatives=3}catch(e){TM.micOk=false;TM.mErr='service-not-allowed';return tmMicDraw()}
 const said={};TM.mT0=Date.now();
 rec.onstart=()=>{TM.mState='on';TM.micOk=true;tmMicDraw()};
 rec.onresult=e=>{for(let j=e.resultIndex;j<e.results.length;j++){if(said[j])continue;const R=e.results[j],alts=[...R].map(a=>(a.transcript||'').toLowerCase().trim()).filter(Boolean);
   if(alts.length){TM.heard=alts[0];TM.fails=0;tmMicHeard()}
   if(alts.some(a=>tmHeard(a))){said[j]=1;TM.heardOk=Date.now();tmMicHeard()}}};
 rec.onerror=e=>{const c=e.error;if(c==='no-speech'||c==='aborted')return;
  if(c==='language-not-supported'&&TM.lang!=='en-US'){TM.lang='en-US';return}
  TM.mErr=c;if(TMERR[c]){TM.micOk=false;TM.micWant=false}tmMicDraw()};
 rec.onend=()=>{TM.rec=null;if(!TM.open||!TM.micWant||TM.micOk===false){TM.mState='off';return tmMicDraw()}
  TM.fails=Date.now()-TM.mT0<1200?(TM.fails||0)+1:0;
  if(TM.fails>=6){TM.micOk=false;TM.micWant=false;TM.mErr='flaky';return tmMicDraw()}
  setTimeout(tmMic,TM.fails?600:150)};
 try{rec.start();TM.rec=rec;if(TM.mState!=='on')TM.mState='starting'}catch(e){TM.mState='off'}tmMicDraw()}
function tmMicOff(){const r=TM.rec;TM.rec=null;TM.mState='off';if(r){r.onend=null;try{r.abort()}catch(e){}}}
function tmMicHeard(){const h=$('tmheard');if(h)h.innerHTML='Heard: <b>“'+esc(TM.heard||'')+'”</b>'+(TM.heardOk&&Date.now()-TM.heardOk<1500?' ✓':'')}
/* Words the timer listens for. It never says these itself, so it can't hear its own voice. */
function tmHeard(w){const P0=TM.p&&TM.p.ph[TM.i];if(/\b(go|start|started|starting|begin|resume|ready|let'?s go|lets go)\b/.test(w)){if(TM.st==='idle'||TM.st==='setup'){tmStart();return 1}if(TM.st==='pause'){tmResume();return 1}if(TM.st==='run'&&P0&&P0.s===0&&P0.r){tmNext();return 1}}
 if(/\b(pause|stop|wait|hold on)\b/.test(w)&&TM.st==='run'){tmPause();return 1}
 if(/\b(done|next|finished|finish|that's it)\b/.test(w)&&TM.st==='run'&&TM.p.ph[TM.i].s===0&&!TM.p.ph[TM.i].ask){tmNext();return 1}return 0}
const tmFmt=s=>{s=Math.max(0,Math.ceil(s));return s>=60?Math.floor(s/60)+':'+pad(s%60):String(s)},tmUp=s=>{s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+pad(s%60)};
function tmOpen(id){const p=tmProg(id);if(!p)return;TM.p=p;TM.i=0;TM.st=id==='free'?'setup':'idle';TM.open=true;TM.restarts=0;
 try{if(!TM.ac){const A=window.AudioContext||window.webkitAudioContext;if(A)TM.ac=new A()}TM.ac&&TM.ac.resume()}catch(e){}tmSay('');
 $('tmr').classList.remove('hide');document.body.style.overflow='hidden';tmDraw();tmWake();tmMic();clearInterval(TM.iv);TM.iv=setInterval(tmTick,100);setTimeout(()=>{const b=$('tmclose');b&&b.focus()},50)}
function tmClose(){TM.open=false;TM.heard='';TM.st='idle';clearInterval(TM.iv);tmMicOff();tmSay('');try{TM.wl&&TM.wl.release()}catch(e){}TM.wl=null;$('tmr').classList.add('hide');$('tmr').innerHTML='';document.body.style.overflow=''}
function tmStart(){if(TM.st==='setup'){tmSaveSetup();TM.p=tmProg('free')}TM.i=0;TM.st='run';tmPhase()}
function tmPhase(){const ph=TM.p.ph[TM.i];TM.end=Date.now()+ph.s*1000;TM.t0=Date.now();TM.lastSec=-1;
 if(ph.r){tmBeep(520,.25);if(ph.s>3||ph.ready)tmSay(ph.ready?'Get ready':ph.l)}else{tmBeep(880,.3);tmBuzz(200);tmSay(ph.v||ph.l)}tmDraw()}
function tmNext(skip){const cur=TM.p.ph[TM.i];if(!skip&&cur&&cur.tk&&TM.st==='run'){bkTick([cur.tk]);pop('Ticked: '+({warm:'warm-up',plank:'plank',balance:'balance'}[cur.tk]||cur.tk))}TM.i++;if(TM.i>=TM.p.ph.length)return tmFinish();tmPhase()}
function tmFinish(){TM.st='done';tmBeep(880,.2);setTimeout(()=>tmBeep(988,.2),250);setTimeout(()=>tmBeep(1175,.45),500);tmBuzz([200,100,200,100,400]);tmSay('Done. Well done.');
 if(TM.p.done){bkTick(TM.p.done);pop('Done! Ticked for today')}tmDraw()}
function tmPause(){if(TM.st!=='run')return;TM.left=TM.end-Date.now();TM.st='pause';tmBeep(400,.15);tmDraw()}
function tmResume(){if(TM.st!=='pause')return;TM.end=Date.now()+TM.left;TM.st='run';tmBeep(880,.15);tmDraw()}
function tmTick(){if(!TM.open||TM.st!=='run')return;const ph=TM.p.ph[TM.i],el=$('tmbig');
 if(ph.s===0){if(el)el.textContent=tmUp((Date.now()-TM.t0)/1000);return}
 const left=(TM.end-Date.now())/1000;if(left<=0)return tmNext();const sec=Math.ceil(left);
 if(sec!==TM.lastSec){TM.lastSec=sec;if(sec<=3&&ph.s>=4&&!ph.ready)tmBeep(660,.08,.25);if(ph.ready)tmBeep(660,.08,.25);if(el)el.textContent=tmFmt(left);
  const m=$('tmbar');if(m){const tot=TM.p.ph.reduce((a,x)=>a+(x.s||30),0),dn=TM.p.ph.slice(0,TM.i).reduce((a,x)=>a+(x.s||30),0)+(ph.s-left);m.style.width=Math.min(100,dn/tot*100)+'%'}}}
function tmMicDraw(){const m=$('tmmic');if(!m)return;
 if(!SR){m.className='tmmic';m.innerHTML='Voice isn\'t available in this browser, so tap the buttons instead. On Android use Chrome; on iPhone use Safari. The pings and spoken cues still work.';return}
 if(TM.micOk===false){m.className='tmmic err';m.innerHTML='<span>'+esc(TMERR[TM.mErr]||'Voice stopped working ('+esc(TM.mErr||'unknown')+'). Tap the buttons instead.')+'</span><button class="ghost sm" type="button" id="tmmicon">Voice on</button>';return}
 if(!TM.micWant){m.className='tmmic';m.innerHTML='<span>Voice is off.</span><button class="ghost sm" type="button" id="tmmicon">Voice on</button>';return}
 const on=TM.mState==='on';
 m.className='tmmic'+(on?' on':'');m.innerHTML='<span>'+(on?'🎤 <b>Listening.</b> Say <b>"start"</b> or <b>"go"</b>, <b>"pause"</b> to pause'+(TM.p&&TM.p.ph.some(x=>x.s===0)?', <b>"done"</b> after each set':'')+'.':'🎤 Starting the microphone… If your phone asks, tap <b>Allow</b>.')+'</span><button class="ghost sm" type="button" id="tmmicoff">Voice off</button><span class="tmheard" id="tmheard">'+(TM.heard?'':'Nothing heard yet')+'</span>';
 if(TM.heard)tmMicHeard()}
function tmSaveSetup(){const v=id=>Math.max(0,Math.min(3600,Math.round(+($(id)&&$(id).value)||0)));const c={h:Math.max(1,v('tmh')),r:v('tmrs'),n:Math.max(1,Math.min(50,v('tmn')))};wr(TMK,c)}
function tmDraw(){const P=TM.p,el=$('tmr');if(!P||!el)return;const st=TM.st,ph=P.ph[TM.i],nx=P.ph[TM.i+1];
 let main='';
 if(st==='setup'){const c=rd(TMK)||{h:30,r:15,n:3};
  main='<div class="tmset"><p class="tip" style="margin:0">Set your own timer for anything: stretches, holds, rounds.</p><div class="row2">'+[[30,15,3,'30 s × 3'],[45,15,3,'45 s × 3'],[60,30,3,'1 min × 3'],[20,10,8,'20 s × 8'],[120,0,1,'2 min']].map(x=>'<button class="dchip" type="button" data-tmpre="'+x.slice(0,3).join(',')+'">'+x[3]+'</button>').join('')+'</div>'+
  '<div class="form" style="margin:0"><label>Hold (seconds)<input id="tmh" type="number" inputmode="numeric" min="1" value="'+c.h+'"></label><label>Rest (seconds)<input id="tmrs" type="number" inputmode="numeric" min="0" value="'+c.r+'"></label><label>Rounds<input id="tmn" type="number" inputmode="numeric" min="1" max="50" value="'+c.n+'"></label></div>'+
  '<div class="tmbtns"><button class="orng" type="button" id="tmgo">Start</button></div></div>'}
 else if(st==='done')main='<div class="tmph">Done!</div><div class="tmbig">✓</div><p class="tmnote">'+esc(P.msg||'Nice work.')+'</p><div class="tmbtns">'+(P.id==='session'?'':'<button type="button" id="tmagain" class="ghost">Do it again</button>')+'<button type="button" class="orng" id="tmclose2">Close</button></div>';
 else if(st==='idle')main='<div class="tmph">'+esc(P.t)+'</div><div class="tmbig">'+(P.ph[1].s?tmFmt(P.ph[1].s):'Ready')+'</div><p class="tmnote">'+esc(P.ph[1].n||'')+'</p><p class="tmnext">'+(P.ph.length-1)+' parts · '+tmFmt(P.ph.reduce((a,x)=>a+x.s,0)-3)+(P.ph.some(x=>x.s===0)?' plus your sets':'')+'</p><div class="tmbtns"><button class="orng" type="button" id="tmgo">Start</button></div>';
 else main='<div class="tmph">'+esc(ph.l)+'</div><div class="tmbig" id="tmbig">'+(ph.s?tmFmt(st==='pause'?TM.left/1000:(TM.end-Date.now())/1000):tmUp((Date.now()-TM.t0)/1000))+'</div>'+(ph.n?'<p class="tmnote">'+esc(ph.n)+'</p>':'')+(nx?'<p class="tmnext">Then: '+esc(nx.l)+(nx.s?' · '+tmFmt(nx.s)+(nx.s<60?' s':''):'')+'</p>':'<p class="tmnext">Last one</p>')+'<div class="meter"><i id="tmbar" style="width:0"></i></div>'+
  (ph.ask&&st==='run'?'<div class="tmbtns" style="flex-direction:column"><button class="orng" type="button" data-tmask="clean">Done it cleanly +15</button><button class="ghost" type="button" data-tmask="not">Did my sets, not clean yet +15</button><button class="ghost" type="button" data-tmask="alt">Shoulder sore: did dead bugs +15</button></div>':'')+'<div class="tmbtns">'+(ph.s===0&&st==='run'&&!ph.ask?'<button class="orng" type="button" id="tmnext">'+(ph.r?'Ready':'Done')+'</button>':'')+(st==='run'?'<button class="ghost" type="button" id="tmpause">Pause</button>':'<button class="orng" type="button" id="tmresume">Resume</button>')+'<button class="ghost" type="button" id="tmskip">Skip</button>'+(st==='pause'?'<button class="ghost" type="button" id="tmrestart">Start again</button>':'')+'</div>';
 el.className=ph&&ph.r&&st!=='idle'&&st!=='done'&&st!=='setup'?'rest':'';
 el.innerHTML='<div class="tmtop"><h2 id="tmtitle">'+esc(st==='setup'?'Timer':P.t)+'</h2><button class="ghost sm" type="button" id="tmclose">Close</button></div><div class="tmmain">'+main+'</div><div class="tmmic" id="tmmic"></div>';
 tmMicDraw();TM.lastSec=-1;tmTick()}
document.addEventListener('click',e=>{const o=e.target.closest('[data-tmr]');if(o){e.preventDefault();return tmOpen(o.dataset.tmr)}
 if(!TM.open||!e.target.closest('#tmr'))return;const b=e.target.closest('button');if(!b)return;const id=b.id;
 if(id==='tmclose'||id==='tmclose2')tmClose();else if(id==='tmgo')tmStart();else if(id==='tmpause')tmPause();else if(id==='tmresume')tmResume();else if(id==='tmskip')tmNext(true);else if(b.dataset.tmask){abSession(b.dataset.tmask);tmNext()}else if(id==='tmnext')tmNext();
 else if(id==='tmrestart'){TM.i=0;TM.st='run';tmPhase()}else if(id==='tmagain'){TM.p=tmProg(TM.p.id);TM.i=0;TM.st=TM.p.id==='free'?'setup':'idle';tmDraw()}
 else if(id==='tmmicoff'){TM.micWant=false;tmMicOff();tmMicDraw()}else if(id==='tmmicon'){TM.micWant=true;TM.micOk=null;TM.mErr=null;TM.fails=0;TM.heard='';tmMic()}
 else if(b.dataset.tmpre){const [h,r,n]=b.dataset.tmpre.split(',');$('tmh').value=h;$('tmrs').value=r;$('tmn').value=n}});
document.addEventListener('keydown',e=>{if(TM.open&&e.key==='Escape')tmClose()});
}
