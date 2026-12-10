// Headless logic check for Houseplant Havoc (no browser): node test/logic-check.js .  (from the repo folder)
// Long absences, gifts and unlocks, 240 daily puzzles, every line of dialogue, and a simulated Housewarming week.
const fs=require('fs'), path=require('path'), root=process.argv[2];
const ctxStub=new Proxy({}, {get:(t,k)=> k==='measureText'?()=>({width:10}):(typeof k==='string'&&k.startsWith('create'))?()=>({addColorStop(){}}):()=>{} , set:()=>true});
global.window=global; global.location={search:'',hash:''}; global.navigator={};
global.document={createElement:()=>({getContext:()=>ctxStub,width:0,height:0,style:{}}),documentElement:{classList:{contains:()=>false}},addEventListener(){} };
global.Image=function(){}; const store={}; global.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]};
for (const f of ['riso','scene','plants','sim','goals','week','daily','words']) { try { eval(fs.readFileSync(path.join(root,'js',f+'.js'),'utf8')); } catch(e){ console.log('LOAD FAIL',f,e.message); } }
const HH=global.HH, Sim=HH.Sim, P=HH.P, H=Sim.HOUR; let bad=0; const fail=(m)=>{bad++; console.log('FAIL',m);};
const L=HH.S.computeLayout(1200,700), Lp=HH.S.computeLayout(390,800);
function check(W,label){ const seen={}; W.plants.forEach(p=>{ ['m','g'].forEach(k=>{ if(!isFinite(p[k])) fail(label+' '+p.species+' '+k+'='+p[k]); }); if(p.m<0||p.m>1.7) fail(label+' m out of range '+p.m); if(seen[p.spot]) fail(label+' two plants on spot '+p.spot); seen[p.spot]=1; if(Sim.spotsOpen(W).indexOf(p.spot)<0) fail(label+' plant on closed spot '+p.spot); }); }
// 1) long mode: a new sill, then absences of every size; gifts arrive; nothing breaks
let t0=Date.UTC(2026,11,1,15); let W=Sim.newWorld(t0); W.flags.intro=true;
Sim.addPlant(W,'fiddle',2,{g:1.6,m:0.6}); Sim.addPlant(W,'pothos',3,{jar:true,jarStart:t0,rootAt:t0+H,rooted:0,g:0,m:1});
let now=t0; for (const gap of [0.5,1,3,8,20,48,24*7,24*30,2,0.1,24*90]) { now+=gap*H; const r=Sim.catchUp(W,now); for(let i=0;i<3;i++){ const G=Sim.maybeGift(W,now); } Sim.checkUnlocks(W); check(W,'away '+gap+'h'); if(r && r.events===undefined) fail('catchUp no events'); }
console.log('long: plants', W.plants.length, 'species', W.seen.join(','));
// stateOf never "dead"
W.plants.forEach(p=>{ const st=Sim.stateOf(p,now); if(st && ['dry','wet','fussed','light'].indexOf(st)<0) console.log('state',st); });
// 2) daily: 120 days, two layouts; always solvable when not off
let dOff=0, dN=0, kinds={}; for (const LL of [L,Lp]) for (let i=0;i<120;i++){ const d=HH.Daily.make(W,LL,t0+i*24*H); dN++; if(HH.Daily.off(d)){dOff++; continue;} if(!HH.Daily.solvable(W,LL,d)) fail('daily unsolvable '+d.date); if(HH.Daily.allHappy(W,LL,d) && !d.easy) fail('daily already solved but not easy'); const k=d.twist.id+(d.weather?'+'+d.weather:''); kinds[k]=(kinds[k]||0)+1; const st=HH.Daily.story(W,d); if(/\{|undefined|NaN/.test(st.head+JSON.stringify(st.chat))) fail('daily story text '+st.head); const sh=HH.Daily.share(W,LL,d); if(/undefined|NaN/.test(sh)) fail('share text'); }
console.log('daily: off', dOff,'/',dN, 'kinds', Object.keys(kinds).length);
// 3) words: every line fills, salts cleanly, no stray braces/brackets
const Wd=HH.W; let lines=0; const sampleP={name:'Gary',species:'pothos'};
function scan(s,where){ lines++; const f=Wd.salt(Wd.fill(s,sampleP)); if(/[\[\]]/.test(f.replace(/\[i\]/g,''))) fail('bracket left in '+where+': '+f); if(/\{(?!b\})[a-z]+\}/.test(f)) fail('brace left '+where+': '+f); }
for (const sp in Wd.LINES) for (const k in Wd.LINES[sp]) Wd.LINES[sp][k].forEach(s=>scan(s,sp+'.'+k));
for (const sp in Wd.CHAT) Wd.CHAT[sp].forEach(s=>scan(s,'chat.'+sp));
for (const sp in Wd.CENSORED) Wd.CENSORED[sp].forEach(s=>scan(s,'censored.'+sp));
Wd.ARGUE.forEach(a=>a.forEach(s=>scan(s.replace('{b}','Mona'),'argue')));
HH.Week.LESSONS.forEach((l,i)=>scan(HH.Week.lessonText(l,{name:'Fiona'},null,'Gary'),'lesson'+i));
console.log('words checked', lines);
// 4) week: 7 simulated days with a sensible player, party grades
let wk=HH.Week.newRun(t0), WW=Sim.newWorld(t0); WW.flags.intro=true; Sim.addPlant(WW,'fiddle',2,{g:1.6,m:0.7}); 
for (let d=1; d<=6; d++){ WW.lastSeen=wk.now; wk.now+=24*H; Sim.catchUp(WW,wk.now); wk.day=d; const sp=HH.Week.giftToday(wk); if(sp){ const s=Sim.bestSpot(WW,sp); if(s!=null) Sim.addPlant(WW,sp,s,{g:1.4,m:0.7}); } WW.plants.forEach(p=>{ if(!p.jar) p.m=0.7; if(Sim.isRootbound(p)) Sim.repot(WW,p); }); check(WW,'week day '+d); }
for (const LL of [L,Lp]) { const pr=HH.Week.party(WW,LL,wk.now); if(!(pr.stars>=1&&pr.stars<=5)) fail('stars '+pr.stars); pr.lines.forEach(s=>{ if(/[\[\]{}]|undefined/.test(Wd.salt(s))) fail('party line '+s); }); console.log('party stars', pr.stars, pr.title); }
console.log(bad? bad+' FAILURES':'ALL OK');
