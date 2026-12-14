// main.js — the Kaushiki Solar CRM (opened at /crm).
// Ported from the "Solar CRM" artifact. Data lives in Firebase (Firestore);
// only signed-in staff (users with a document in the "staff" collection) can see it.

import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { collection, deleteDoc, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore'
import { auth, firebaseReady, db as fs } from '../firebase.js'
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)
Chart.defaults.font.family = 'Inter, system-ui, sans-serif'
Chart.defaults.font.size = 12
Chart.defaults.color = '#5b5f6e'
const SERIES = ['#257de0', '#f47230'] // 1: enquiries / main value, 2: became customers

// Gives the CRM code the same small database API the artifact used, backed by Firestore.
const fsdb = {
  collection: (path) => ({
    onSnapshot: (next, error) => onSnapshot(collection(fs, path), next, error),
  }),
  doc: (path) => ({
    set: (data) => setDoc(doc(fs, path), data),
    delete: () => deleteDoc(doc(fs, path)),
    onSnapshot: (next, error) => onSnapshot(doc(fs, path), (s) => next({ exists: s.exists(), data: () => s.data() }), error),
  }),
}

/* ================= CRM (from the artifact) ================= */
const STAGES=[['enquiry','New enquiry'],['contacted','Contacted'],['survey','Site survey'],['quoted','Quotation sent'],['negotiation','Negotiation'],['booked','Booked'],['installing','Installation'],['netmeter','Net metering'],['subsidy','Subsidy'],['done','Commissioned'],['lost','Lost']];
const SL=Object.fromEntries(STAGES),ORDER=STAGES.map(s=>s[0]);
const CUST=['booked','installing','netmeter','subsidy','done'],OPEN=['enquiry','contacted','survey','quoted','negotiation'];
const VIEWS=['dashboard','pipeline','leads','followups','projects','aftersales','setup'];
const DEF={company:'Kaushiki Solar',team:'',sources:'Website,Facebook ads,Google ads,IndiaMART,JustDial,Referral,Walk-in,Phone call',rate:55000,gst:8.9,tariff:8,units:4,s1:30000,s3:18000,cap:78000,soc:18000,panelW:25,invW:5};
const DISTRICTS=['Varanasi','Ghazipur'];
const TYPES=['Residential','Housing society','Commercial','Industrial','Institution'];
let cfg={...DEF};
const leads=new Map(),timers={},busy={},again={},dirty=new Set();
let isAdm=true,dashData=null,charts=[];
let db=null,mode='loading',view='dashboard',openId=null,tab='overview',showLost=false,sortBy='new',delArm=null;
const filt={stage:'',district:'',source:'',owner:'',pri:'',q:''};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>+v||0;
const dv=(v,d)=>(v===undefined||v===null||v==='')?num(d):num(v);
const td=(o=0)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const inr=n=>'₹'+Math.round(num(n)).toLocaleString('en-IN');
const lakh=n=>{n=num(n);return n>=1e7?'₹'+(n/1e7).toFixed(2)+' Cr':n>=1e5?'₹'+(n/1e5).toFixed(1)+' L':inr(n)};
const fdate=s=>{if(!s)return'';const p=String(s).split('-').map(Number);if(p.length<3)return esc(s);return new Date(p[0],p[1]-1,p[2]).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:p[0]!==new Date().getFullYear()?'numeric':undefined})};
const ftime=t=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const lst=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const get=(o,p)=>p.split('.').reduce((a,k)=>a?.[k],o);
const setp=(o,p,v)=>{const ks=p.split('.');let a=o;ks.slice(0,-1).forEach(k=>{if(typeof a[k]!=='object'||!a[k])a[k]={};a=a[k]});a[ks.at(-1)]=v};
const sum=(a,f)=>a.reduce((s,x)=>s+num(f(x)),0);
const isCust=l=>CUST.includes(l.stage);
const digits=p=>String(p||'').replace(/\D/g,'').slice(-10);

function subsidy(l,kw){kw=num(kw);const t=l.type||'Residential';
 if(t==='Residential')return Math.min(Math.min(kw,2)*num(cfg.s1)+Math.max(0,Math.min(kw,3)-2)*num(cfg.s3),num(cfg.cap));
 if(t==='Housing society')return kw*num(cfg.soc);return 0}
function calc(l){const q=l.quote||{};const kw=num(q.kw),rate=dv(q.rate,cfg.rate),gp=dv(q.gst,cfg.gst);
 const base=Math.max(0,kw*rate-num(q.disc)),gst=base*gp/100,total=base+gst;
 const sub=(q.subOverride!==undefined&&q.subOverride!=='')?num(q.subOverride):subsidy(l,kw);
 const net=Math.max(0,total-sub),units=kw*num(cfg.units)*365,save=units*num(cfg.tariff);
 const paid=sum(l.payments||[],p=>p.amt);
 return{kw,rate,gp,base,gst,total,sub,net,units,save,payback:save?net/save:0,paid,bal:total-paid}}
function sugg(l){const b=num(l.bill);if(!b)return 0;return Math.max(1,Math.round((b/num(cfg.tariff||8))/(num(cfg.units||4)*30)*2)/2)}
function val(l){const c=calc(l);if(c.total)return c.total;return sugg(l)*num(cfg.rate)*(1+num(cfg.gst)/100)}
function kwOf(l){return num(l.quote?.kw)||num(l.survey?.kw)||sugg(l)}

/* ---------- storage ---------- */
function status(t,err){const s=$('#sync');s.textContent=t;s.className=err?'err':'mut'}
function local(){if(db)return;try{localStorage.setItem('solarcrm',JSON.stringify({leads:[...leads.values()],cfg}))}catch(e){}}
function save(l,now){l.updatedAt=Date.now();leads.set(l.id,l);dirty.add(l.id);clearTimeout(timers[l.id]);timers[l.id]=setTimeout(()=>write(l.id),now?0:600);status('Saving…')}
async function write(id){if(busy[id]){again[id]=1;return}const l=leads.get(id);if(!l){dirty.delete(id);return}busy[id]=1;
 try{if(db)await db.doc('leads/'+id).set(JSON.parse(JSON.stringify(l)));else local();status(db?'All changes saved · shared with your team':'Saved in this browser only')}
 catch(e){status('Could not save — you may only have view access',1)}
 busy[id]=0;if(again[id]){again[id]=0;write(id)}else dirty.delete(id)}
async function removeLead(id){if(!isAdm)return;const l=leads.get(id);leads.delete(id);closePanel();render();
 try{if(db)await db.doc('leads/'+id).delete();else local()}catch(e){status('Could not delete',1)}
 toast(`Deleted ${l.name||'lead'}`,()=>{save(l,1);render()})}
function saveCfg(){if(!isAdm)return;clearTimeout(timers.__cfg);timers.__cfg=setTimeout(async()=>{try{if(db)await db.doc('config/main').set({...cfg});else local();status('Setup saved')}catch(e){status('Could not save setup',1)}},600)}

let unsubs=[],firstSnap=true;
function startData(){if(unsubs.length)return;db=fsdb;mode='loading';firstSnap=true;status('Connecting…');
 $('#view').innerHTML='<p class="mut" style="padding:40px 0">Loading your enquiries…</p>';
 const slow=setTimeout(()=>{if(mode==='loading')status('Still connecting…')},10000);
 unsubs.push(db.collection('leads').onSnapshot(snap=>{clearTimeout(slow);mode='db';const seen=new Set();
  const fresh=firstSnap?[]:snap.docChanges().filter(c=>c.type==='added'&&!leads.has(c.doc.id)&&c.doc.data().source==='Website');firstSnap=false;
  snap.docs.forEach(s=>{seen.add(s.id);if(dirty.has(s.id))return;leads.set(s.id,{...JSON.parse(JSON.stringify(s.data())),id:s.id})});
  if(!snap.metadata?.fromCache)for(const id of [...leads.keys()])if(!seen.has(id)&&!dirty.has(id))leads.delete(id);
  if(!dirty.size)status('Live · shared with your team');render(true);
  if(fresh.length)toast(fresh.length===1?`New website enquiry: ${fresh[0].doc.data().name}`:`${fresh.length} new website enquiries`)},
  ()=>{clearTimeout(slow);status('Could not load data — check your access',1)}));
 unsubs.push(db.doc('config/main').onSnapshot(s=>{if(s.exists)cfg={...DEF,...JSON.parse(JSON.stringify(s.data()))};render(true)},()=>{}));
}
function stopData(){unsubs.forEach(u=>u());unsubs=[];Object.values(timers).forEach(clearTimeout);leads.clear();dirty.clear();
 killCharts();dashData=null;isAdm=true;fuTab='';cfg={...DEF};mode='loading';db=null;closePanel();$('#modal').hidden=true;
 $('#view').innerHTML='';$('#panel').innerHTML='';$('#modal').innerHTML='';$('#q').value='';filt.q=''}

/* ---------- charts ---------- */
function killCharts(){charts.forEach(c=>c.destroy());charts=[]}
function barChart(id,rows,names,{horizontal=false,money=false}={}){const el=document.getElementById(id);if(!el)return;
 const fmt=v=>money?lakh(v):Math.round(v).toLocaleString('en-IN');const val=horizontal?'x':'y',cat=horizontal?'y':'x';
 // bars about 22px thick; bars of one group sit 2px apart
 const box=el.parentNode,len=horizontal?box.clientHeight-40:box.clientWidth-60,catPct=Math.min(.8,names.length*24/Math.max(1,len/rows.length));
 charts.push(new Chart(el,{type:'bar',
  data:{labels:rows.map(r=>r[0]),datasets:names.map((n,i)=>({label:n,data:rows.map(r=>r[i+1]),backgroundColor:SERIES[i],hoverBackgroundColor:SERIES[i],borderRadius:4,borderSkipped:'start',categoryPercentage:catPct,barPercentage:.9}))},
  options:{indexAxis:cat,responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},
   plugins:{legend:{display:false},tooltip:{backgroundColor:'#14110f',padding:10,cornerRadius:8,boxPadding:4,titleFont:{weight:'600'},callbacks:{label:c=>` ${c.dataset.label}: ${fmt(c.parsed[val])}`}}},
   scales:{[val]:{beginAtZero:true,grid:{color:'#eceef3'},border:{display:false},ticks:{precision:0,maxTicksLimit:6,callback:v=>fmt(v)}},
           [cat]:{grid:{display:false},border:{color:'#d9dce4'},ticks:{autoSkip:false}}}}}))}
function drawCharts(){killCharts();if(view!=='dashboard'||!dashData||!$('#chStage'))return;const d=dashData;
 barChart('chStage',d.stage,['Leads'],{horizontal:true});
 barChart('chMonth',d.month,['Enquiries','Became customers']);
 barChart('chSrc',d.src.length?d.src:[['No leads yet',0,0]],['Enquiries','Became customers'],{horizontal:true});
 barChart('chDist',d.dist,['Enquiries','Became customers']);
 if(d.team.length)barChart('chTeam',d.team,['Value won'],{horizontal:true,money:true})}

/* ---------- render ---------- */
function render(remote){
 $('#coName').textContent=cfg.company||'Kaushiki Solar';
 document.querySelectorAll('#nav a').forEach(a=>{a.classList.toggle('on',a.getAttribute('href')==='#'+view);if(a.getAttribute('href')==='#setup')a.hidden=!isAdm});
 const v=$('#view');
 if(remote&&v.contains(document.activeElement)&&document.activeElement.matches('input,select,textarea')){if(view==='leads')renderTable()}
 else if(view==='leads'&&remote&&$('#tbl'))renderTable();
 else{if(view==='setup'&&!isAdm)view='dashboard';v.innerHTML=({dashboard:vDash,pipeline:vPipe,leads:vLeads,followups:vFollow,projects:vProj,aftersales:vAfter,setup:vSetup})[view]();if(view==='leads')renderTable();drawCharts()}
 if(openId){if(!leads.has(openId))closePanel();else if(!(remote&&$('#panel').contains(document.activeElement)))renderPanel()}}

function emptyState(){return `<section class="empty"><h2>No enquiries yet</h2><p class="mut">Enquiries sent from the website form appear here on their own. You can also add one by hand, or import a CSV of leads you already have.</p><div class="tools"><button class="p" data-a="new">+ New enquiry</button><button data-a="import">Import CSV</button></div></section>`}
const FU_TYPES=['Call','WhatsApp','Site visit','Meeting','Email','Payment reminder'];
const OUTCOMES=['Spoke: interested','Spoke: needs time','No answer','Phone off / busy','Not interested','Site visit done','Quotation discussed','Payment promised'];
const NO_CONTACT=['No answer','Phone off / busy'];
let fuTab='',fuOwner='',fuDist='';
function daysTo(d){const p=String(d).split('-').map(Number);const n=new Date();n.setHours(0,0,0,0);return Math.round((new Date(p[0],p[1]-1,p[2])-n)/864e5)}
function dueTxt(l){if(!l.followUp)return '<span class="due"><b class="mut">Not set</b></span>';const n=daysTo(l.followUp);
 const rel=n<0?`${-n} day${n===-1?'':'s'} overdue`:n===0?'Today':n===1?'Tomorrow':`In ${n} days`;
 return `<span class="due ${n<0?'bad':n===0?'warn':''}"><b>${rel}</b><small>${fdate(l.followUp)}</small></span>`}
function lastNote(l){const a=[...(l.activity||[])].sort((x,y)=>(y.t||0)-(x.t||0)).find(x=>x.k!=='Stage');return a?`<span class="mut">Last: ${esc(String(a.x).slice(0,80))}</span>`:''}
function nextStep(l){return `<span class="tchip">${esc(l.fuType||'Call')}</span>${l.fuNote?esc(l.fuNote):lastNote(l)}`}
function dueList(arr){if(!arr.length)return `<p class="mut">Nothing due. Nice work.</p>`;
 return `<div class="mini">${arr.map(l=>`<div class="mrow" data-a="open" data-id="${esc(l.id)}"><button class="tick" data-a="fuDone" data-id="${esc(l.id)}" title="Mark done" aria-label="Mark follow-up with ${esc(l.name)} done"></button><div class="who"><b>${esc(l.name)}</b><span class="small">${nextStep(l)}</span></div>${dueTxt(l)}</div>`).join('')}</div>`}
function waLink(l,t,text){const d=digits(l.phone);if(d.length!==10)return'';return `<a class="btn" href="https://wa.me/91${d}${text?'?text='+encodeURIComponent(text):''}" target="_blank" rel="noopener">${t}</a>`}

function vDash(){const all=[...leads.values()];if(!all.length)return emptyState();
 const cust=all.filter(isCust),open=all.filter(l=>OPEN.includes(l.stage)),lost=all.filter(l=>l.stage==='lost');
 const conv=Math.round(cust.length/all.length*100),closed=cust.length+lost.length,win=closed?Math.round(cust.length/closed*100):0;
 const C=cust.map(calc),kw=sum(C,c=>c.kw),booked=sum(C,c=>c.total),paid=sum(C,c=>c.paid);
 const subP=sum(cust.filter(l=>(l.net?.subStatus||'')!=='Credited'),l=>calc(l).sub);
 const due=all.filter(l=>l.followUp&&l.followUp<=td()&&!['done','lost'].includes(l.stage)).sort((a,b)=>a.followUp<b.followUp?-1:1);
 const srcs=[...new Set([...lst(cfg.sources),...all.map(l=>l.source).filter(Boolean)])].map(s=>{const a=all.filter(l=>l.source===s),c=a.filter(isCust).length;return[s,a.length,`${c}/${a.length} · ${a.length?Math.round(c/a.length*100):0}%`,c]}).filter(r=>r[1]).sort((a,b)=>b[1]-a[1]);
 const team=[...new Set([...lst(cfg.team),...all.map(l=>l.owner).filter(Boolean)])].map(o=>{const a=all.filter(l=>l.owner===o),c=a.filter(isCust);return[o,sum(c,l=>calc(l).total),`${c.length} won · ${lakh(sum(c,l=>calc(l).total))}`]}).filter(r=>all.some(l=>l.owner===r[0]));
 const months=[];for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);months.push([d.getFullYear(),d.getMonth()])}
 const mrows=months.map(([y,m])=>{const a=all.filter(l=>{const d=new Date(l.createdAt||0);return d.getFullYear()===y&&d.getMonth()===m});const c=a.filter(isCust).length;return[new Date(y,m,1).toLocaleDateString('en-IN',{month:'short',year:'2-digit'}),a.length,`${a.length} · ${c} won`,c]});
 const dists=DISTRICTS.map(d=>{const a=all.filter(l=>l.district===d||(!l.district&&String(l.city||'').includes(d)));return[d,a.length,a.filter(isCust).length]});
 dashData={stage:STAGES.map(([k,n])=>[n,all.filter(l=>l.stage===k).length]),month:mrows.map(r=>[r[0],r[1],r[3]]),src:srcs.map(r=>[r[0],r[1],r[3]]),dist:dists,team:team.map(r=>[r[0],r[1]])};
 return `<div class="band"><div class="in"><h2>${cust.length} customer${cust.length===1?'':'s'} from ${all.length} enquir${all.length===1?'y':'ies'}</h2><p>${conv}% of all enquiries converted · ${win}% win rate on closed deals · ${open.length} still open</p>
 <div class="big"><div><b>${lakh(booked)}</b><span>Booked value</span></div><div><b>${kw.toFixed(1)} kW</b><span>Capacity sold</span></div><div><b>${lakh(sum(open,val))}</b><span>Open pipeline (${open.length})</span></div><div><b>${due.length}</b><span>Follow-ups due now</span></div></div></div></div>
 <div class="kpis"><div><b>${lakh(paid)}</b><span>Collected</span></div><div><b>${lakh(booked-paid)}</b><span>Balance to collect</span></div><div><b>${lakh(subP)}</b><span>Subsidy not yet credited</span></div><div><b>${all.filter(l=>l.stage==='installing').length}</b><span>Installations running</span></div><div><b>${all.filter(l=>['netmeter','subsidy'].includes(l.stage)).length}</b><span>Waiting on DISCOM / subsidy</span></div><div><b>${lost.length}</b><span>Lost</span></div></div>
 <div class="grid2"><section class="blk cardx"><h3>Pipeline by stage</h3><p class="sub">Leads in each stage today</p><div class="chartbox tall"><canvas id="chStage" role="img" aria-label="Leads in each stage"></canvas></div></section>
 <section class="blk"><h3 style="margin-bottom:10px">Follow-ups due</h3>${dueList(due.slice(0,6))}${due.length>6?`<p><a href="#followups">See all ${due.length}</a></p>`:''}</section>
 <section class="blk cardx"><h3>Enquiries per month</h3><p class="sub">Last 6 months, by date of enquiry</p><div class="lg"><span><i style="background:${SERIES[0]}"></i>Enquiries</span><span><i style="background:${SERIES[1]}"></i>Became customers</span></div><div class="chartbox"><canvas id="chMonth" role="img" aria-label="Enquiries and customers per month"></canvas></div></section>
 <section class="blk cardx"><h3>Leads by source</h3><p class="sub">Which sources turn into customers</p><div class="lg"><span><i style="background:${SERIES[0]}"></i>Enquiries</span><span><i style="background:${SERIES[1]}"></i>Became customers</span></div><div class="chartbox"><canvas id="chSrc" role="img" aria-label="Enquiries and customers by source"></canvas></div></section>
 <section class="blk cardx"><h3>By district</h3><p class="sub">Varanasi and Ghazipur</p><div class="lg"><span><i style="background:${SERIES[0]}"></i>Enquiries</span><span><i style="background:${SERIES[1]}"></i>Became customers</span></div><div class="chartbox"><canvas id="chDist" role="img" aria-label="Enquiries and customers by district"></canvas></div></section>
 <section class="blk cardx"><h3>Team: value won</h3><p class="sub">Booked value including GST, per person</p>${team.length?'<div class="chartbox"><canvas id="chTeam" role="img" aria-label="Booked value per team member"></canvas></div>':'<p class="mut">Assign leads to team members (Assigned to) to see this chart.</p>'}</section></div>`}

function vPipe(){const all=[...leads.values()].filter(l=>!filt.q||match(l));
 const st=STAGES.filter(s=>showLost||s[0]!=='lost');
 return `<div class="vh"><div><h2>Pipeline</h2><p class="mut small" style="margin:4px 0 0">Drag a card to another stage, or use Next on a phone.</p></div><div class="tools"><label class="btn"><input type="checkbox" id="lostT" ${showLost?'checked':''} style="width:auto;min-height:0"> Show lost</label></div></div>
 <div class="board">${st.map(([k,n])=>{const a=all.filter(l=>l.stage===k).sort((x,y)=>(x.followUp||'9')<(y.followUp||'9')?-1:1);return `<div class="col" data-stage="${k}"><h4>${n}<span class="mut">${a.length}</span></h4><div class="sum">${lakh(sum(a,val))} · ${sum(a,kwOf).toFixed(1)} kW</div>${a.map(card).join('')}</div>`}).join('')}</div>`}
function card(l){const od=l.followUp&&l.followUp<td()&&!['done','lost'].includes(l.stage);const i=ORDER.indexOf(l.stage);const nx=(i>=0&&i<9)?ORDER[i+1]:null;
 return `<div class="card" draggable="true" data-id="${esc(l.id)}" data-a="open"><b><span class="dot ${esc(l.priority||'Warm')}"></span>${esc(l.name)}</b><div class="m">${esc(l.city||'')}${l.city?' · ':''}${esc(l.type||'')}</div><div class="m">${kwOf(l)?kwOf(l)+' kW · ':''}${lakh(val(l))}${l.owner?' · '+esc(l.owner):''}</div><div class="f">${l.followUp&&!['done','lost'].includes(l.stage)?`<span class="chip ${od?'bad':''}">${fdate(l.followUp)}</span>`:'<span></span>'}${nx?`<button data-a="next" data-id="${esc(l.id)}">Next ›</button>`:''}</div></div>`}

function match(l){const q=filt.q.toLowerCase();return [l.name,l.phone,l.city,l.district,l.email,l.address,l.consumerNo].some(x=>String(x||'').toLowerCase().includes(q))}
function opts(arr,v,all){return `<option value="">${all}</option>`+arr.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(x)}</option>`).join('')}
function vLeads(){if(!leads.size)return emptyState();
 return `<div class="vh"><h2>Leads</h2><div class="tools"><button data-a="import">Import CSV</button><button data-a="csv">Copy CSV</button></div></div>
 <div class="filters"><input id="fq" type="search" placeholder="Search" value="${esc(filt.q)}"><select id="fstage">${`<option value="">All stages</option><option value="open" ${filt.stage==='open'?'selected':''}>All open</option><option value="cust" ${filt.stage==='cust'?'selected':''}>All customers</option>`+STAGES.map(([k,n])=>`<option value="${k}" ${filt.stage===k?'selected':''}>${n}</option>`).join('')}</select><select id="fdist">${opts(DISTRICTS,filt.district,'Both districts')}</select><select id="fsource">${opts(lst(cfg.sources),filt.source,'All sources')}</select><select id="fowner">${opts(lst(cfg.team),filt.owner,'Everyone')}</select><select id="fpri">${opts(['Hot','Warm','Cold'],filt.pri,'Any priority')}</select><select id="fsort">${[['new','Newest first'],['fu','Follow-up date'],['val','Highest value'],['name','Name A–Z']].map(([k,n])=>`<option value="${k}" ${sortBy===k?'selected':''}>${n}</option>`).join('')}</select></div><div id="tbl"></div>`}
function filtered(){return [...leads.values()].filter(l=>(!filt.q||match(l))&&(!filt.stage||(filt.stage==='open'?OPEN.includes(l.stage):filt.stage==='cust'?isCust(l):l.stage===filt.stage))&&(!filt.district||l.district===filt.district)&&(!filt.source||l.source===filt.source)&&(!filt.owner||l.owner===filt.owner)&&(!filt.pri||l.priority===filt.pri))
 .sort((a,b)=>sortBy==='fu'?((a.followUp||'9')<(b.followUp||'9')?-1:1):sortBy==='val'?val(b)-val(a):sortBy==='name'?String(a.name).localeCompare(b.name):(b.createdAt||0)-(a.createdAt||0))}
function renderTable(){const t=$('#tbl');if(!t)return;const a=filtered();
 t.innerHTML=`<p class="small mut">${a.length} of ${leads.size} leads · ${lakh(sum(a,val))}</p><table class="stack"><thead><tr><th>Name</th><th>Phone</th><th>City</th><th>District</th><th>Source</th><th>Bill / month</th><th>Stage</th><th>Owner</th><th>Follow-up</th><th>Value</th></tr></thead><tbody>${a.map(l=>`<tr data-a="open" data-id="${esc(l.id)}"><td><span class="dot ${esc(l.priority||'Warm')}"></span><b>${esc(l.name)}</b></td><td>${esc(l.phone)}</td><td>${esc(l.city)}</td><td>${esc(l.district)}</td><td>${esc(l.source)}</td><td>${l.bill?inr(l.bill):''}</td><td><span class="chip ${l.stage==='lost'?'bad':isCust(l)?'ok':'acc'}">${esc(SL[l.stage]||l.stage)}</span></td><td>${esc(l.owner)}</td><td>${l.followUp&&!['done','lost'].includes(l.stage)?`<span class="${l.followUp<td()?'chip bad':''}">${fdate(l.followUp)}</span>`:''}</td><td>${lakh(val(l))}</td></tr>`).join('')}</tbody></table>`}

const FU_TABS=[['overdue','Overdue'],['today','Today'],['tomorrow','Tomorrow'],['week','Next 7 days'],['later','Later'],['none','Not scheduled']];
function fuGroups(){const t=td(),tm=td(1),w=td(7);const a=[...leads.values()].filter(l=>!['done','lost'].includes(l.stage)&&(!fuOwner||l.owner===fuOwner)&&(!fuDist||l.district===fuDist));const h=a.filter(l=>l.followUp);
 return{overdue:h.filter(l=>l.followUp<t),today:h.filter(l=>l.followUp===t),tomorrow:h.filter(l=>l.followUp===tm),week:h.filter(l=>l.followUp>tm&&l.followUp<=w),later:h.filter(l=>l.followUp>w),none:a.filter(l=>!l.followUp)}}
function vFollow(){const g=fuGroups();if(!fuTab)fuTab=g.overdue.length?'overdue':'today';
 const rows=g[fuTab].slice().sort((a,b)=>(a.followUp||'')<(b.followUp||'')?-1:(a.followUp||'')>(b.followUp||'')?1:(b.createdAt||0)-(a.createdAt||0));
 const msg={overdue:'Nothing overdue. Nice work.',today:'Nothing due today.',tomorrow:'Nothing planned for tomorrow.',week:'Nothing planned for the next 7 days.',later:'Nothing planned further ahead.',none:'Every open lead has a follow-up date.'}[fuTab];
 return `<div class="vh"><div><h2>Follow-ups</h2><p class="mut small" style="margin:4px 0 0">${g.overdue.length} overdue · ${g.today.length} due today · ${g.none.length} open lead${g.none.length===1?'':'s'} not scheduled</p></div>
 <div class="tools"><select id="fuOwner" aria-label="Owner" style="width:auto">${opts(lst(cfg.team),fuOwner,'Everyone')}</select><select id="fuDist" aria-label="District" style="width:auto">${opts(DISTRICTS,fuDist,'Both districts')}</select></div></div>
 <div class="segs scroll" role="tablist">${FU_TABS.map(([k,n])=>`<button role="tab" aria-selected="${fuTab===k}" class="seg ${fuTab===k?'on':''} ${k==='overdue'&&g.overdue.length?'hot':''}" data-a="fuTab" data-k="${k}">${n}<span class="cnt">${g[k].length}</span></button>`).join('')}</div>
 ${rows.length?`<table class="stack fu"><thead><tr><th class="ck"><span class="sr">Done</span></th><th>Due</th><th>Lead</th><th>Next step</th><th>Phone</th><th>Area</th><th>Owner</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${rows.map(l=>{const d=digits(l.phone);return `<tr data-a="open" data-id="${esc(l.id)}">
<td class="ck"><button class="tick" data-a="fuDone" data-id="${esc(l.id)}" title="Mark done and log what happened" aria-label="Mark follow-up with ${esc(l.name)} done"></button></td>
<td>${dueTxt(l)}</td><td><b>${esc(l.name)}</b><div class="small mut">${esc(SL[l.stage]||l.stage)}${l.bill?' · '+inr(l.bill)+'/month bill':''}</div></td>
<td class="ns">${nextStep(l)}</td><td>${d.length===10?`<a href="tel:+91${d}">${esc(l.phone)}</a>`:esc(l.phone||'')}</td><td>${esc(l.city||l.district||'')}</td><td>${esc(l.owner||'—')}</td>
<td><div class="rowacts">${waLink(l,'WhatsApp')}<button data-a="fuPlan" data-id="${esc(l.id)}">${l.followUp?'Reschedule':'Schedule'}</button></div></td></tr>`}).join('')}</tbody></table>`:`<div class="empty sm"><p class="mut">${msg}</p></div>`}`}
function fuDialog(l,done){const m=$('#modal');m.hidden=false;
 m.innerHTML=`<form class="box" id="fuF" data-id="${esc(l.id)}" data-done="${done?1:''}"><h2 style="font-size:20px;margin-bottom:4px">${done?'Follow-up done':l.followUp?'Reschedule follow-up':'Schedule follow-up'}</h2><p class="mut small" style="margin:0 0 14px">${esc(l.name)}${l.phone?' · '+esc(l.phone):''} · ${esc(SL[l.stage]||l.stage)}</p>
 ${done?`<div class="fg"><label class="fl"><span>What did you do?</span><select name="k">${FU_TYPES.map(x=>`<option ${x===(l.fuType||'Call')?'selected':''}>${x}</option>`).join('')}</select></label><label class="fl"><span>Result</span><select name="o">${OUTCOMES.map(x=>`<option>${x}</option>`).join('')}</select></label><label class="fl wide"><span>Notes</span><textarea name="x" rows="2" placeholder="Wants 3 kW, will decide after talking to family…"></textarea></label><label class="fl wide"><span>Move to stage</span><select name="s">${STAGES.map(([k,n])=>`<option value="${k}" ${l.stage===k?'selected':''}>${n}</option>`).join('')}</select></label></div><h3 style="font-size:15px;margin:18px 0 8px">Next follow-up</h3>`:''}
 <div class="fg"><label class="fl"><span>Date</span><input type="date" name="d" value="${done?td(2):(l.followUp||td(1))}"></label><label class="fl"><span>Type</span><select name="t">${FU_TYPES.map(x=>`<option ${x===(done?'Call':(l.fuType||'Call'))?'selected':''}>${x}</option>`).join('')}</select></label><label class="fl wide"><span>Next step</span><input name="n" maxlength="200" value="${done?'':esc(l.fuNote||'')}" placeholder="Send quotation, confirm survey time…"></label></div>
 <div class="quick">${[['Tomorrow',1],['In 3 days',3],['Next week',7],['In 2 weeks',14]].map(([n,d])=>`<button type="button" data-a="fuQuick" data-d="${d}">${n}</button>`).join('')}${done?'<button type="button" data-a="fuNone">No more follow-up</button>':''}</div>
 <div class="tools" style="margin-top:18px"><button class="p" type="submit">Save</button><button type="button" data-a="closeModal">Cancel</button></div></form>`;
 m.querySelector(done?'textarea':'input[name=d]').focus()}
function saveFu(f){const l=leads.get(f.dataset.id);if(!l)return;const v=Object.fromEntries(new FormData(f));const done=!!f.dataset.done;
 l.activity=l.activity||[];
 l.followUp=v.d||'';l.fuType=v.d?v.t:'';l.fuNote=v.d?v.n.trim():'';
 $('#modal').hidden=true;
 const to=done&&v.s&&v.s!==l.stage?v.s:done&&l.stage==='enquiry'&&!NO_CONTACT.includes(v.o)?'contacted':'';
 if(to)changeStage(l,to);
 if(done)l.activity.unshift({t:Date.now()+1,k:v.k,x:[v.o,v.x.trim()].filter(Boolean).join(' — ')});
 save(l);render();
 toast(v.d?`${l.name}: next follow-up ${fdate(v.d)}`:`${l.name}: no more follow-ups planned`)}
function chipS(v,good,warnList){if(!v)return'<span class="chip">Not started</span>';return `<span class="chip ${v===good?'ok':(warnList||[]).includes(v)?'warn':'acc'}">${esc(v)}</span>`}
function vProj(){const a=[...leads.values()].filter(isCust).sort((x,y)=>ORDER.indexOf(x.stage)-ORDER.indexOf(y.stage));
 if(!a.length)return `<div class="vh"><h2>Projects</h2></div><p class="mut">Booked customers appear here with installation, net metering, subsidy and payment status.</p>`;
 const C=a.map(calc);
 return `<div class="vh"><h2>Projects</h2><p class="mut" style="margin:0">${a.length} customers · ${sum(C,c=>c.kw).toFixed(1)} kW · ${lakh(sum(C,c=>c.bal))} to collect</p></div>
 <table class="stack"><thead><tr><th>Customer</th><th>Stage</th><th>kW</th><th>Value</th><th>Balance</th><th>Installation</th><th>Net metering</th><th>Subsidy</th></tr></thead><tbody>${a.map((l,i)=>{const c=C[i];return `<tr data-a="open" data-id="${esc(l.id)}"><td><b>${esc(l.name)}</b><div class="small mut">${esc(l.city||'')}</div></td><td>${esc(SL[l.stage])}</td><td>${c.kw||''}</td><td>${lakh(c.total)}</td><td><span class="${c.bal>0?'chip warn':'chip ok'}">${c.bal>0?lakh(c.bal):'Paid'}</span></td><td>${chipS(l.install?.status,'Completed')}</td><td>${chipS(l.net?.status,'Meter installed')}</td><td>${l.type==='Residential'||l.type==='Housing society'?chipS(l.net?.subStatus,'Credited'):'<span class="mut small">Not eligible</span>'}</td></tr>`}).join('')}</tbody></table>`}

function addYears(d,y){if(!d)return'';const p=d.split('-').map(Number);return (p[0]+num(y))+'-'+String(p[1]).padStart(2,'0')+'-'+String(p[2]).padStart(2,'0')}
function amcEnd(l){const s=l.service||{};const y={'1 year':1,'3 years':3,'5 years':5}[s.amc];return y&&s.amcStart?addYears(s.amcStart,y):''}
function vAfter(){const a=[...leads.values()].filter(l=>l.stage==='done'||l.service?.commissioned);
 const tk=[];a.forEach(l=>(l.service?.tickets||[]).forEach(t=>tk.push([l,t])));tk.sort((x,y)=>(x[1].st==='Closed')-(y[1].st==='Closed')||(y[1].t||0)-(x[1].t||0));
 const soon=td(60);
 return `<div class="vh"><h2>After-sales</h2><p class="mut" style="margin:0">${a.length} systems commissioned · ${tk.filter(x=>x[1].st!=='Closed').length} open service tickets</p></div>
 <section class="blk"><h3>Service tickets</h3>${tk.length?tk.map(([l,t])=>`<div class="item"><div class="who"><b>${esc(t.x)}</b><span class="small mut">${esc(l.name)} · ${ftime(t.t)}</span></div><span class="chip ${t.st==='Closed'?'ok':t.st==='In progress'?'warn':'bad'}">${esc(t.st||'Open')}</span><button data-a="open" data-id="${esc(l.id)}" data-tab="service">Open</button></div>`).join(''):'<p class="mut">No tickets yet. Add one from a customer’s After-sales tab.</p>'}</section>
 <section class="blk"><h3>Warranty and AMC</h3>${a.length?`<table class="stack"><thead><tr><th>Customer</th><th>Commissioned</th><th>Panel warranty to</th><th>Inverter warranty to</th><th>AMC</th><th>AMC ends</th></tr></thead><tbody>${a.map(l=>{const s=l.service||{},e=amcEnd(l);return `<tr data-a="open" data-id="${esc(l.id)}" data-tab="service"><td><b>${esc(l.name)}</b></td><td>${fdate(s.commissioned)}</td><td>${fdate(addYears(s.commissioned,dv(s.panelW,cfg.panelW)))}</td><td>${fdate(addYears(s.commissioned,dv(s.invW,cfg.invW)))}</td><td>${esc(s.amc||'None')}</td><td>${e?`<span class="chip ${e<td()?'bad':e<=soon?'warn':''}">${e<td()?'Expired ':e<=soon?'Renew soon · ':''}${fdate(e)}</span>`:''}</td></tr>`}).join('')}</tbody></table>`:'<p class="mut">Commissioned systems appear here.</p>'}</section>`}

const CF=[['company','Company name'],['team','Sales and installation team (comma separated)'],['sources','Lead sources (comma separated)'],['rate','Default price per kW before GST (₹)','num'],['gst','Effective GST on solar system (%)','num'],['tariff','Average electricity tariff (₹ per unit)','num'],['units','Generation per kW per day (units)','num'],['s1','Subsidy per kW, first 2 kW (₹)','num'],['s3','Subsidy for the 3rd kW (₹)','num'],['cap','Maximum residential subsidy (₹)','num'],['soc','Housing society subsidy per kW (₹)','num'],['panelW','Panel warranty (years)','num'],['invW','Inverter warranty (years)','num']];
function vSetup(){const samples=[...leads.values()].filter(l=>l.sample).length;
 return `<div class="vh"><h2>Setup</h2></div><p class="mut" style="max-width:70ch">These values drive quotations, subsidy estimates and payback. Subsidy defaults follow PM Surya Ghar residential rates; check the current rates on pmsuryaghar.gov.in and change them here if they move.</p>
 <div class="fg" id="cfgF">${CF.map(([k,l,t])=>`<label class="fl ${k==='team'||k==='sources'?'wide':''}"><span>${esc(l)}</span><input data-c="${k}" ${t==='num'?'type=number step=any inputmode=decimal':''} value="${esc(cfg[k])}"></label>`).join('')}</div>
 <section class="blk"><h3>Your data</h3><p class="mut">Leads are stored in your Firebase database (Firestore) and shared live with everyone on your team list. Website enquiries arrive in <b>New enquiry</b> automatically.</p>
 <div class="tools"><button data-a="csv">Copy all leads as CSV</button><button data-a="import">Import CSV</button>${samples?`<button class="d" data-a="clearSample">${delArm==='sample'?`Confirm: delete ${samples} sample leads`:`Remove ${samples} sample leads`}</button>`:''}</div>
 <p class="small mut">CSV import reads columns named name, phone, email, city, district, address, source, type, bill, owner, notes.</p></section>
 <section class="blk"><h3>Team logins</h3><p class="mut" style="max-width:70ch">To give someone access: in the Firebase console open <b>Authentication → Users → Add user</b> and create their email and password. Copy their <b>User UID</b>, then in <b>Firestore Database</b> open the <b>staff</b> collection and add a document whose ID is that UID (add a field <code>name</code> with their name). To remove access, delete that staff document. Add their name to the team list above so you can assign leads to them.</p></section>`}

/* ---------- panel ---------- */
const F={
 overview:[['name','Customer name'],['phone','Phone','tel'],['email','Email','email'],['type','Customer type','sel',TYPES],['district','District','sel',DISTRICTS],['city','City / area'],['pin','PIN code'],['address','Address','area'],['source','Lead source','sel','src'],['owner','Assigned to','sel','team'],['priority','Priority','sel',['Hot','Warm','Cold']],['bill','Monthly electricity bill (₹)','num'],['discom','DISCOM'],['consumerNo','Consumer / CA number'],['load','Sanctioned load (kW)','num'],['notes','Notes','area']],
 survey:[['survey.date','Survey date','date'],['survey.by','Surveyed by','sel','team'],['survey.roof','Roof type','sel',['RCC flat','Metal sheet','Tiled / sloped','Ground mount','Carport']],['survey.area','Shadow-free roof area (sq ft)','num'],['survey.shadow','Shading','sel',['None','Partial (morning/evening)','Heavy']],['survey.phase','Supply','sel',['Single phase','Three phase']],['survey.floors','Floors to roof','num'],['survey.orient','Roof facing','sel',['South','East-West','North','Flat']],['survey.kw','Recommended size (kW)','num'],['survey.notes','Survey notes (cable route, inverter spot, earthing)','area']],
 quote:[['quote.kw','System size (kW)','num'],['quote.panel','Panels','text','e.g. 545 Wp mono PERC, DCR'],['quote.inverter','Inverter','text','e.g. 5 kW on-grid'],['quote.structure','Structure','sel',['Standard elevated','High-rise elevated','Flush mount','Ground mount']],['quote.rate','Price per kW before GST (₹)','num'],['quote.gst','GST %','num'],['quote.disc','Discount (₹)','num'],['quote.subOverride','Subsidy override (₹)','num','auto'],['quote.finance','Payment','sel',['Full payment','Bank loan','EMI']],['quote.status','Quote status','sel',['Draft','Sent','Revised','Accepted','Rejected']],['quote.sent','Sent on','date'],['quote.valid','Valid till','date']],
 install:[['install.status','Installation status','sel',['Material ordered','Dispatched','In progress','Completed']],['install.team','Installation team','sel','team'],['install.dispatch','Material dispatched','date'],['install.start','Start date','date'],['install.end','Completed on','date'],['install.inverterSerial','Inverter serial no.'],['install.panelSerials','Panel serial numbers','area'],['install.notes','Installation notes','area']],
 net:[['net.portal','PM Surya Ghar registration no.'],['net.appNo','DISCOM net-meter application no.'],['net.applied','Net metering applied','date'],['net.status','Net metering status','sel',['Applied','Feasibility approved','Inspection done','Meter installed']],['net.inspection','Inspection date','date'],['net.meterDate','Net meter installed','date'],['net.subStatus','Subsidy status','sel',['Applied','Under review','Approved','Credited','Rejected']],['net.subApplied','Subsidy applied','date'],['net.subCredited','Subsidy credited on','date'],['net.subAmt','Subsidy amount received (₹)','num'],['net.notes','Notes','area']],
 service:[['service.commissioned','Commissioned on','date'],['service.panelW','Panel warranty (years)','num'],['service.invW','Inverter warranty (years)','num'],['service.amc','AMC plan','sel',['None','1 year','3 years','5 years']],['service.amcStart','AMC start','date'],['service.monitor','Monitoring app login / ID']]};
// Which section of the lead record belongs to each stage (the record opens there)
const STAGE_TAB={enquiry:'activity',contacted:'activity',survey:'survey',quoted:'quote',negotiation:'quote',booked:'pay',installing:'install',netmeter:'net',subsidy:'net',done:'service',lost:'activity'};
const STAGE_HINT={survey:'Fill in the site survey details below, then move the lead to Quotation sent.',quoted:'Prepare and send the quotation below. Move to Negotiation or Booked when the customer replies.',negotiation:'Adjust the price or discount below and resend. Record the advance in Payments when they book.',booked:'Record the advance and instalments below. Move to Installation when material is ordered.',installing:'Track material, dates and serial numbers below. Move to Net metering when installation is complete.',netmeter:'Track the DISCOM net-meter application below. Move to Subsidy once the meter is installed.',subsidy:'Track the PM Surya Ghar subsidy below. Move to Commissioned once it is credited.',done:'Warranty, AMC and service tickets for this customer.'};
const TABS=[['activity','Activity'],['survey','Site survey'],['quote','Quotation'],['pay','Payments'],['install','Installation'],['net','Net metering & subsidy'],['service','After-sales']];
function oList(o){return o==='team'?lst(cfg.team):o==='src'?lst(cfg.sources):o}
function fld(f,l){const [p,lab,t,o,ph]=[f[0],f[1],f[2],f[3],t2ph(f)];const v=get(l,p);const id='f_'+p.replace('.','_');let inp;
 if(t==='sel'){const ol=oList(o);const all=v&&!ol.includes(v)?[...ol,v]:ol;inp=`<select id="${id}" data-f="${p}"><option value="">—</option>${all.map(x=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select>`}
 else if(t==='area')inp=`<textarea id="${id}" data-f="${p}" rows="3">${esc(v)}</textarea>`;
 else inp=`<input id="${id}" data-f="${p}" type="${t==='num'?'number':t||'text'}" ${t==='num'?'step="any" inputmode="decimal"':''} value="${esc(v)}" ${ph?`placeholder="${esc(ph)}"`:''}>`;
 return `<label class="fl ${t==='area'?'wide':''}"><span>${esc(lab)}</span>${inp}</label>`}
function t2ph(f){if(f[0]==='quote.gst')return cfg.gst+' (default)';if(f[0]==='quote.rate')return cfg.rate+' (default)';if(f[2]==='text'||f[2]==='num')return f[3];return ''}
function grid(k,l){return `<div class="fg">${F[k].map(f=>fld(f,l)).join('')}</div>`}

function openLead(id,t){openId=id;tab=t||STAGE_TAB[leads.get(id)?.stage]||'activity';delArm=null;$('#panel').hidden=false;$('#shade').hidden=false;renderPanel();$('#panel').scrollTop=0}
function closePanel(){openId=null;$('#panel').hidden=true;$('#shade').hidden=true}
function sideCards(l){const c=calc(l),s=sugg(l),open=!['done','lost'].includes(l.stage),id=esc(l.id);
 const nfu=open?`<div class="pcard"><h4>Next follow-up</h4>${l.followUp?`<div class="nfu">${dueTxt(l)}<span class="tchip">${esc(l.fuType||'Call')}</span></div>${l.fuNote?`<p style="margin:8px 0 0">${esc(l.fuNote)}</p>`:''}<div class="tools" style="margin-top:12px"><button class="p sm" data-a="fuDone" data-id="${id}">Mark done</button><button class="sm" data-a="fuPlan" data-id="${id}">Reschedule</button></div>`:`<p class="mut" style="margin:0 0 10px">No follow-up planned.</p><button class="sm" data-a="fuPlan" data-id="${id}">Schedule follow-up</button>`}</div>`:'';
 const deal=`<div class="pcard"><h4>Deal</h4>${c.kw?`<div class="kv"><span>System</span><b>${c.kw} kW</b></div><div class="kv"><span>Quotation</span><b>${inr(c.total)}</b></div>${c.sub?`<div class="kv"><span>Subsidy (estimated)</span><b>${inr(c.sub)}</b></div>`:''}<div class="kv"><span>Received</span><b>${inr(c.paid)}</b></div><div class="kv"><span>Balance</span><b style="color:${c.bal>0?'var(--warn)':'var(--ok)'}">${inr(c.bal)}</b></div>`:s?`<p style="margin:0">A ${inr(l.bill)} monthly bill suggests about <b>${s} kW</b> (≈ ${lakh(val(l))}).</p>`:'<p class="mut" style="margin:0">Add the monthly bill or a quotation to see the deal value.</p>'}</div>`;
 return nfu+deal+`<div class="pcard"><h4>About</h4>${grid('overview',l)}</div>`}
function renderPanel(){const l=leads.get(openId);if(!l)return;const p=$('#panel');const st=p.scrollTop;if(!TABS.some(t=>t[0]===tab))tab='activity';
 const d=digits(l.phone),cur=ORDER.indexOf(l.stage);
 const meta=[l.phone&&esc(l.phone),esc(l.city||l.district||''),l.source&&'Source: '+esc(l.source),'Owner: '+esc(l.owner||'Unassigned'),l.createdAt&&'Created '+ftime(l.createdAt)].filter(Boolean).join(' · ');
 p.innerHTML=`<div class="ph"><div class="t"><div><h2 id="pName">${esc(l.name||'New enquiry')}</h2><div class="small mut">${meta}${l.sample?' · sample lead':''}</div></div><button data-a="close" aria-label="Close">✕</button></div>
 <div class="stepper scroll" aria-label="Stage">${STAGES.filter(s=>s[0]!=='lost').map(([k,n],i)=>`<button class="st ${l.stage!=='lost'&&i<cur?'past':''} ${l.stage===k?'cur':''}" ${l.stage===k?'aria-current="step"':''} data-a="setStage" data-s="${k}" title="Move to ${n}">${n}</button>`).join('')}<button class="st lostb ${l.stage==='lost'?'cur':''}" data-a="setStage" data-s="lost" title="Mark as lost">Lost</button></div>
 ${l.stage==='lost'?`<label class="fl" style="margin:8px 0 0;max-width:320px"><span>Reason lost</span><select data-f="lostReason"><option value="">—</option>${['Price too high','Chose competitor','Roof not suitable','No subsidy eligibility','Not interested now','Could not reach','Loan not approved'].map(x=>`<option ${l.lostReason===x?'selected':''}>${x}</option>`).join('')}</select></label>`:''}
 <div class="acts">${d.length===10?`<a class="btn" href="tel:+91${d}">Call</a>`:''}${waLink(l,'WhatsApp')}<button data-a="log" data-id="${esc(l.id)}">Log activity</button><button data-a="fuPlan" data-id="${esc(l.id)}">${l.followUp?'Reschedule follow-up':'Schedule follow-up'}</button>${isAdm?`<button class="d" data-a="del">${delArm===l.id?'Confirm delete':'Delete'}</button>`:''}</div></div>
 <div class="pgrid"><aside class="pside">${sideCards(l)}</aside><div class="pmain"><div class="tabs scroll">${TABS.map(([k,n])=>{const cur=STAGE_TAB[l.stage]===k&&k!=='activity';return `<button data-tab="${k}" class="${tab===k?'on':''} ${cur?'stg':''}" ${cur?'title="Current stage"':''}>${n}</button>`}).join('')}</div><div class="pb">${STAGE_TAB[l.stage]===tab&&STAGE_HINT[l.stage]?`<div class="stagehint"><b>${esc(SL[l.stage])}</b> ${STAGE_HINT[l.stage]}</div>`:''}${tabBody(l)}</div></div></div>`;
 p.scrollTop=st}
function tabBody(l){
 if(tab==='survey'){const a=num(l.survey?.area);return grid('survey',l)+(a?`<div class="note">${a} sq ft of shadow-free roof fits about <b>${Math.floor(a/100*2)/2} kW</b> (about 100 sq ft per kW).${sugg(l)?` Bill suggests ${sugg(l)} kW.`:''}</div>`:'')}
 if(tab==='quote'){const s=num(l.survey?.kw)||sugg(l);return `${s&&!num(l.quote?.kw)?`<div class="note">Suggested size ${s} kW. <button data-a="useSugg" data-v="${s}">Use ${s} kW</button></div>`:''}${grid('quote',l)}<div class="calc" id="calc">${calcBox(l)}</div><div class="tools"><button class="p" data-a="copyQuote">Copy quotation</button>${waLink(l,'Send on WhatsApp',quoteText(l))}<button data-a="markSent">Mark as sent</button></div>`}
 if(tab==='pay'){const c=calc(l);const P=(l.payments||[]).slice().sort((a,b)=>a.d<b.d?1:-1);return `<div class="calc"><div class="r"><span>Order value (incl. GST)</span><b>${inr(c.total)}</b></div><div class="r"><span>Received</span><b>${inr(c.paid)}</b></div><div class="r t"><span>Balance</span><span>${inr(c.bal)}</span></div></div>
  <h3>Record a payment</h3><div class="fg" style="margin:10px 0"><label class="fl"><span>Date</span><input type="date" id="payD" value="${td()}"></label><label class="fl"><span>Amount (₹)</span><input type="number" id="payA" inputmode="decimal" step="any"></label><label class="fl"><span>Mode</span><select id="payM">${['UPI','Bank transfer','Cheque','Cash','Loan disbursement'].map(x=>`<option>${x}</option>`).join('')}</select></label><label class="fl"><span>Note</span><input id="payN" placeholder="Advance, 2nd instalment…"></label></div><button class="p" data-a="addPay">Add payment</button>
  <section class="blk">${P.length?P.map(p=>`<div class="item"><div class="who"><b>${inr(p.amt)}</b><span class="small mut">${fdate(p.d)} · ${esc(p.m)}${p.n?' · '+esc(p.n):''}</span></div><button class="d" data-a="delPay" data-pid="${esc(p.id)}">Remove</button></div>`).join(''):'<p class="mut">No payments yet.</p>'}</section>`}
 if(tab==='install')return grid('install',l);
 if(tab==='net'){const c=calc(l);const el=l.type==='Residential'||l.type==='Housing society';return `${el?`<div class="note">Expected subsidy for ${c.kw||'—'} kW: <b>${inr(c.sub)}</b>${num(l.net?.subAmt)?` · received ${inr(l.net.subAmt)}`:''}</div>`:`<div class="note">${esc(l.type||'This customer type')} is not covered by the PM Surya Ghar residential subsidy.</div>`}${grid('net',l)}`}
 if(tab==='service'){const s=l.service||{};const T=(s.tickets||[]).slice().sort((a,b)=>(b.t||0)-(a.t||0));const e=amcEnd(l);
  return `${grid('service',l)}${s.commissioned?`<div class="note">Panels covered to ${fdate(addYears(s.commissioned,dv(s.panelW,cfg.panelW)))} · inverter to ${fdate(addYears(s.commissioned,dv(s.invW,cfg.invW)))}${e?` · AMC ends ${fdate(e)}`:''}</div>`:''}
  <section class="blk"><h3>Service tickets</h3><div class="fg" style="margin:10px 0"><label class="fl wide"><span>Issue</span><input id="tkX" placeholder="Low generation, inverter error, panel cleaning…"></label></div><button class="p" data-a="addTk">Add ticket</button>
  ${T.map(t=>`<div class="item"><div class="who"><b>${esc(t.x)}</b><span class="small mut">${ftime(t.t)}</span></div><select data-tk="${esc(t.id)}" style="width:auto">${['Open','In progress','Closed'].map(x=>`<option ${t.st===x?'selected':''}>${x}</option>`).join('')}</select></div>`).join('')}</section>`}
 if(tab==='activity'){const A=[...(l.activity||[])].sort((x,y)=>(y.t||0)-(x.t||0));let last='';const now=new Date(),yd=new Date();yd.setDate(now.getDate()-1);
  const day=t=>{const d=new Date(t);return d.toDateString()===now.toDateString()?'Today':d.toDateString()===yd.toDateString()?'Yesterday':d.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:d.getFullYear()!==now.getFullYear()?'numeric':undefined})};
  return `<div class="composer"><textarea id="acX" rows="2" aria-label="What happened" placeholder="What happened? e.g. Spoke to customer, wants 3 kW with loan…"></textarea><div class="row2"><select id="acK" aria-label="Activity type">${['Call','WhatsApp','Site visit','Meeting','Email','Note'].map(x=>`<option>${x}</option>`).join('')}</select><button class="p" data-a="addAct">Save activity</button><span class="small mut">To log a call and plan the next one, use <b>Mark done</b> on the follow-up card.</span></div></div>
  <section class="tlw">${A.length?A.map(a=>{const dd=day(a.t),h=dd!==last?`<div class="tl-day">${dd}</div>`:'';last=dd;return h+`<div class="tl k-${esc(String(a.k).replace(/[^A-Za-z]/g,''))}"><span class="ic"></span><div class="k"><b>${esc(a.k==='Stage'?'Stage changed':a.k)}</b>${new Date(a.t).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}</div><div class="x">${esc(a.x)}</div></div>`}).join(''):'<p class="mut">No activity yet.</p>'}</section>`}
 return ''}
function calcBox(l){const c=calc(l);if(!c.kw)return '<span class="mut">Enter a system size to see the price, subsidy and payback.</span>';
 return `<div class="r"><span>${c.kw} kW × ${inr(c.rate)}${num(l.quote?.disc)?` − discount ${inr(l.quote.disc)}`:''}</span><span>${inr(c.base)}</span></div><div class="r"><span>GST ${c.gp}%</span><span>${inr(c.gst)}</span></div><div class="r t"><span>Quotation total</span><span>${inr(c.total)}</span></div><div class="r"><span>Subsidy (estimated)</span><span>− ${inr(c.sub)}</span></div><div class="r t"><span>Effective cost to customer</span><span>${inr(c.net)}</span></div><div class="r small mut"><span>Generation ≈ ${Math.round(c.units).toLocaleString('en-IN')} units/year · saves ≈ ${inr(c.save)}/year</span><span>Payback ≈ ${c.payback?c.payback.toFixed(1)+' years':'—'}</span></div>`}
function quoteText(l){const c=calc(l),q=l.quote||{};if(!c.kw)return '';
 return `${cfg.company} — Rooftop solar quotation\n\nDear ${l.name},\nSystem: ${c.kw} kW on-grid rooftop solar\n${q.panel?'Panels: '+q.panel+'\n':''}${q.inverter?'Inverter: '+q.inverter+'\n':''}${q.structure?'Structure: '+q.structure+'\n':''}\nPrice: ${inr(c.base)}\nGST (${c.gp}%): ${inr(c.gst)}\nTotal: ${inr(c.total)}\n${c.sub?`PM Surya Ghar subsidy (estimated, credited to you): ${inr(c.sub)}\nEffective cost: ${inr(c.net)}\n`:''}\nExpected generation: about ${Math.round(c.units).toLocaleString('en-IN')} units a year\nEstimated savings: about ${inr(c.save)} a year · payback about ${c.payback.toFixed(1)} years\n${q.valid?'Valid till: '+fdate(q.valid)+'\n':''}\nIncludes installation, net-metering paperwork and subsidy application support.`}

/* ---------- actions ---------- */
function changeStage(l,s){if(!s||l.stage===s)return;const from=l.stage;l.stage=s;if(openId===l.id)tab=STAGE_TAB[s]||tab;(l.activity=l.activity||[]).unshift({t:Date.now(),k:'Stage',x:`${SL[from]||from} → ${SL[s]}`});
 if(CUST.includes(s)&&!l.bookedAt)l.bookedAt=Date.now();if(s==='done'){l.service=l.service||{};if(!l.service.commissioned)l.service.commissioned=td()}
 if(s==='quoted'&&l.quote&&!l.quote.status)l.quote.status='Sent';save(l);render()}
function newLeadForm(){const m=$('#modal');m.hidden=false;
 m.innerHTML=`<form class="box" id="nlf"><h2 style="font-size:22px;margin-bottom:14px">New enquiry</h2><div class="fg">
 <label class="fl wide"><span>Customer name *</span><input name="name" required autocomplete="off"></label><label class="fl"><span>Phone</span><input name="phone" type="tel"></label><label class="fl"><span>District</span><select name="district">${DISTRICTS.map(x=>`<option>${x}</option>`).join('')}</select></label><label class="fl"><span>City / area</span><input name="city"></label>
 <label class="fl"><span>Customer type</span><select name="type">${TYPES.map(x=>`<option>${x}</option>`).join('')}</select></label><label class="fl"><span>Lead source</span><select name="source">${lst(cfg.sources).map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>
 <label class="fl"><span>Monthly bill (₹)</span><input name="bill" type="number" inputmode="decimal"></label><label class="fl"><span>Assign to</span><select name="owner"><option value="">—</option>${lst(cfg.team).map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>
 <label class="fl wide"><span>Requirement / notes</span><textarea name="notes" rows="2"></textarea></label></div>
 <div class="tools" style="margin-top:16px"><button class="p" type="submit">Create enquiry</button><button type="button" data-a="closeModal">Cancel</button></div></form>`;
 m.querySelector('input').focus()}
function createLead(fd){const l={id:uid(),stage:'enquiry',priority:'Warm',createdAt:Date.now(),followUp:td(),payments:[],activity:[]};
 for(const [k,v] of fd.entries())if(v!=='')l[k]=k==='bill'?num(v):v.trim();
 l.activity.unshift({t:Date.now(),k:'Created',x:`Enquiry received${l.source?' via '+l.source:''}`});save(l,1);return l}
function toast(t,undo){const e=$('#toast');e.innerHTML=`<span>${esc(t)}</span>${undo?'<button id="undoB">Undo</button>':''}`;e.style.display='flex';clearTimeout(toast.t);
 if(undo)$('#undoB').onclick=()=>{undo();e.style.display='none'};toast.t=setTimeout(()=>e.style.display='none',6000)}
async function copy(text,ok){try{await navigator.clipboard.writeText(text);toast(ok)}catch(e){const m=$('#modal');m.hidden=false;m.innerHTML=`<div class="box"><h2 style="font-size:22px">Copy this text</h2><textarea rows="14" id="cpT">${esc(text)}</textarea><p><button data-a="closeModal">Done</button></p></div>`;$('#cpT').select()}}
const COLS=['name','phone','email','city','district','address','pin','type','source','owner','priority','stage','bill','followUp','kW','value','paid','notes'];
function csv(){const q=v=>{v=String(v??'');return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 return [COLS.join(','),...[...leads.values()].map(l=>{const c=calc(l);return COLS.map(k=>q(k==='kW'?kwOf(l):k==='value'?Math.round(val(l)):k==='paid'?c.paid:k==='stage'?SL[l.stage]:l[k])).join(',')})].join('\n')}
function parseCSV(t){const rows=[];let r=[],f='',q=false;for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(f);rows.push(r);r=[];f=''}else f+=c}if(f||r.length){r.push(f);rows.push(r)}return rows.filter(x=>x.some(v=>v.trim()))}
$('#csvIn').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;const rows=parseCSV(await file.text());e.target.value='';if(rows.length<2){toast('No rows found in that file');return}
 const h=rows[0].map(x=>x.trim().toLowerCase());const ix=k=>h.findIndex(x=>x===k||x.startsWith(k));let n=0;
 rows.slice(1).forEach(r=>{const g=k=>{const i=ix(k);return i>=0?(r[i]||'').trim():''};const name=g('name');if(!name)return;
  const l={id:uid(),stage:'enquiry',priority:'Warm',createdAt:Date.now(),followUp:td(),payments:[],activity:[{t:Date.now(),k:'Created',x:'Imported from CSV'}],name,phone:g('phone'),email:g('email'),city:g('city'),district:DISTRICTS.find(x=>x.toLowerCase()===g('district').toLowerCase())||'',address:g('address'),source:g('source'),type:TYPES.find(x=>x.toLowerCase()===g('type').toLowerCase())||'Residential',bill:num(g('bill').replace(/[^\d.]/g,''))||'',owner:g('owner'),notes:g('notes')};
  const st=STAGES.find(s=>s[1].toLowerCase()===g('stage').toLowerCase());if(st)l.stage=st[0];save(l,1);n++});
 toast(`Imported ${n} leads`);render()});

document.addEventListener('click',e=>{const tb=e.target.closest('[data-tab]');
 if(tb&&tb.closest('#panel')&&!tb.dataset.a){tab=tb.dataset.tab;renderPanel();return}
 const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;const id=b.dataset.id;const l=leads.get(id||openId);
 if(a!=='open'&&b.tagName==='DIV'&&e.target.closest('button,a'))return;
 if(a==='new'){newLeadForm()}
 else if(a==='import'){$('#csvIn').click()}
 else if(a==='csv'){copy(csv(),`Copied ${leads.size} leads as CSV — paste into Excel or Google Sheets`)}
 else if(a==='open'){if(e.target.closest('button:not([data-a=open]),a'))return;openLead(id,b.dataset.tab)}
 else if(a==='close'){closePanel()}
 else if(a==='closeModal'){$('#modal').hidden=true}
 else if(a==='next'&&l){e.stopPropagation();const i=ORDER.indexOf(l.stage);changeStage(l,ORDER[i+1])}
 else if(a==='snooze'&&l){l.followUp=td(num(b.dataset.d));save(l);render();toast(`${l.name}: follow-up ${fdate(l.followUp)}`)}
 else if(a==='log'&&l){openLead(l.id,'activity');setTimeout(()=>$('#acX')?.focus(),50)}
 else if(a==='del'&&l){if(delArm===l.id)removeLead(l.id);else{delArm=l.id;renderPanel()}}
 else if(a==='useSugg'&&l){setp(l,'quote.kw',num(b.dataset.v));save(l);renderPanel()}
 else if(a==='copyQuote'&&l){const t=quoteText(l);if(!t){toast('Add a system size first');return}copy(t,'Quotation copied — paste into WhatsApp or email')}
 else if(a==='markSent'&&l){setp(l,'quote.status','Sent');setp(l,'quote.sent',td());if(ORDER.indexOf(l.stage)<ORDER.indexOf('quoted'))changeStage(l,'quoted');else{save(l);renderPanel()}toast('Quotation marked as sent')}
 else if(a==='addPay'&&l){const amt=num($('#payA').value);if(!amt){$('#payA').focus();return}(l.payments=l.payments||[]).push({id:uid(),d:$('#payD').value||td(),amt,m:$('#payM').value,n:$('#payN').value.trim()});
  (l.activity=l.activity||[]).unshift({t:Date.now(),k:'Payment',x:`Received ${inr(amt)} by ${$('#payM').value}`});if(OPEN.includes(l.stage))changeStage(l,'booked');else{save(l);renderPanel()}toast(`Payment of ${inr(amt)} recorded`)}
 else if(a==='delPay'&&l){const old=l.payments.slice();l.payments=l.payments.filter(p=>p.id!==b.dataset.pid);save(l);renderPanel();toast('Payment removed',()=>{l.payments=old;save(l);renderPanel()})}
 else if(a==='addTk'&&l){const x=$('#tkX').value.trim();if(!x){$('#tkX').focus();return}l.service=l.service||{};(l.service.tickets=l.service.tickets||[]).push({id:uid(),t:Date.now(),x,st:'Open'});(l.activity=l.activity||[]).unshift({t:Date.now(),k:'Service',x:'Ticket: '+x});save(l);renderPanel()}
 else if(a==='addAct'&&l){const x=$('#acX').value.trim();if(!x){$('#acX').focus();return}(l.activity=l.activity||[]).unshift({t:Date.now(),k:$('#acK').value,x});if(l.stage==='enquiry')changeStage(l,'contacted');else{save(l);render()}toast('Activity saved')}
 else if(a==='fuTab'){fuTab=b.dataset.k;render()}
 else if(a==='fuDone'&&l){fuDialog(l,true)}
 else if(a==='fuPlan'&&l){fuDialog(l,false)}
 else if(a==='fuQuick'){b.closest('form').elements.d.value=td(num(b.dataset.d))}
 else if(a==='fuNone'){b.closest('form').elements.d.value=''}
 else if(a==='setStage'&&l){changeStage(l,b.dataset.s)}
 else if(a==='clearSample'){if(delArm!=='sample'){delArm='sample';render();return}delArm=null;[...leads.values()].filter(x=>x.sample).forEach(x=>{leads.delete(x.id);if(db)db.doc('leads/'+x.id).delete().catch(()=>{})});local();render();toast('Sample leads removed')}
});
$('#panel').addEventListener('input',e=>{const t=e.target;const l=leads.get(openId);if(!l)return;
 if(t.dataset.f){const v=t.type==='number'?(t.value===''?'':+t.value):t.value;setp(l,t.dataset.f,v);save(l);
  if(t.dataset.f==='name')$('#pName').textContent=t.value||'New enquiry';
  if(/^(quote\.|type$)/.test(t.dataset.f)&&$('#calc'))$('#calc').innerHTML=calcBox(l);
  if(view!=='leads')clearTimeout(renderPanel.t),renderPanel.t=setTimeout(()=>{if(!$('#view').contains(document.activeElement)){$('#view').innerHTML=({dashboard:vDash,pipeline:vPipe,followups:vFollow,projects:vProj,aftersales:vAfter,setup:vSetup})[view]();drawCharts()}},800);else renderTable()}});
$('#panel').addEventListener('change',e=>{const t=e.target;const l=leads.get(openId);if(!l)return;
 if(t.id==='pStage'){changeStage(l,t.value);return}
 if(t.dataset.tk){const k=(l.service?.tickets||[]).find(x=>x.id===t.dataset.tk);if(k){k.st=t.value;save(l)}return}
 if(t.dataset.f==='lostReason'){setp(l,'lostReason',t.value);save(l)}});
$('#modal').addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='fuF'){saveFu(e.target);return}const l=createLead(new FormData(e.target));$('#modal').hidden=true;render();openLead(l.id)});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')$('#modal').hidden=true});
$('#shade').addEventListener('click',closePanel);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#modal').hidden)$('#modal').hidden=true;else if(openId)closePanel()}});
$('#newBtn').addEventListener('click',newLeadForm);
$('#q').addEventListener('input',e=>{filt.q=e.target.value;if(view!=='leads'&&view!=='pipeline'){location.hash='leads';return}if(view==='leads'){const f=$('#fq');if(f)f.value=filt.q;renderTable()}else render()});
$('#view').addEventListener('input',e=>{const t=e.target;
 if(t.id==='fq'){filt.q=t.value;$('#q').value=t.value;renderTable()}
 if(t.dataset.c){cfg[t.dataset.c]=t.type==='number'?(t.value===''?'':+t.value):t.value;$('#coName').textContent=cfg.company||'Kaushiki Solar';saveCfg()}});
$('#view').addEventListener('change',e=>{const t=e.target;const m={fstage:'stage',fdist:'district',fsource:'source',fowner:'owner',fpri:'pri'};
 if(m[t.id]){filt[m[t.id]]=t.value;renderTable()}if(t.id==='fsort'){sortBy=t.value;renderTable()}if(t.id==='fuOwner'){fuOwner=t.value;render()}if(t.id==='fuDist'){fuDist=t.value;render()}if(t.id==='lostT'){showLost=t.checked;render()}});
let dragId=null;
$('#view').addEventListener('dragstart',e=>{const c=e.target.closest('.card');if(!c)return;dragId=c.dataset.id;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',dragId)}catch(_){}});
$('#view').addEventListener('dragover',e=>{const c=e.target.closest('.col');if(!c||!dragId)return;e.preventDefault();document.querySelectorAll('.col.over').forEach(x=>x!==c&&x.classList.remove('over'));c.classList.add('over')});
$('#view').addEventListener('dragleave',e=>{const c=e.target.closest('.col');if(c&&!c.contains(e.relatedTarget))c.classList.remove('over')});
$('#view').addEventListener('drop',e=>{const c=e.target.closest('.col');if(!c||!dragId)return;e.preventDefault();const l=leads.get(dragId);dragId=null;if(l)changeStage(l,c.dataset.stage)});
$('#view').addEventListener('dragend',()=>{dragId=null;document.querySelectorAll('.col.over').forEach(x=>x.classList.remove('over'))});
function route(){const h=location.hash.slice(1);view=VIEWS.includes(h)?h:'dashboard';delArm=null;if(mode!=='loading')render();window.scrollTo(0,0)}
window.addEventListener('hashchange',route);route();

/* ================= Sign-in ================= */
const gate=$('#gate'),app=$('#app'),gMsg=$('#gMsg');
function gateMode(m,msg='',err=false){app.hidden=true;gate.hidden=false;
 $('#gIn').hidden=m!=='in';$('#gOut').hidden=m!=='denied';gMsg.textContent=msg;gMsg.className='small '+(err?'bad':'mut')}
function authErr(e){const c=e?.code||'';
 if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-email'].includes(c))return 'Wrong email or password.';
 if(c==='auth/too-many-requests')return 'Too many tries. Wait a few minutes, or use Forgot password.';
 if(c==='auth/network-request-failed')return 'No internet connection. Check your network and try again.';
 if(c==='auth/user-disabled')return 'This account has been switched off. Ask the admin.';
 return 'Could not sign in ('+(c||'unknown error')+').'}
async function signOutNow(){for(const id of [...dirty]){clearTimeout(timers[id]);try{await write(id)}catch(e){}}await signOut(auth)}

if(!firebaseReady){gateMode('off','Firebase is not set up yet. Put your Firebase web-app settings in the .env file (see .env.example), then build and deploy again.',true)}
else{
 gateMode('wait','Checking sign-in…');
 onAuthStateChanged(auth,async u=>{
  if(!u){stopData();gateMode('in');return}
  gateMode('wait','Checking your access…');
  let ok=false,me=null;try{const sd=await getDoc(doc(fs,'staff',u.uid));ok=sd.exists();me=sd.data()}catch(e){console.error(e)}
  if(auth.currentUser!==u)return;
  if(!ok){stopData();$('#gWho').textContent=u.email;$('#gUid').textContent=u.uid;gateMode('denied');return}
  const r=String(me?.role??'').trim().toLowerCase();isAdm=r===''||r==='admin';
  gate.hidden=true;app.hidden=false;$('#outBtn').title='Signed in as '+u.email+(isAdm?' (admin)':' (sales)');$('#roleTag').textContent=isAdm?'Admin':'Sales';startData()});
}
$('#gForm').addEventListener('submit',async e=>{e.preventDefault();if($('#gIn').hidden)return;
 const em=$('#gEmail').value.trim(),pw=$('#gPass').value;if(!em||!pw)return;
 $('#gGo').disabled=true;gMsg.className='small mut';gMsg.textContent='Signing in…';
 try{await signInWithEmailAndPassword(auth,em,pw);$('#gPass').value=''}catch(err){gateMode('in',authErr(err),true)}
 $('#gGo').disabled=false});
$('#gForgot').addEventListener('click',async()=>{const em=$('#gEmail').value.trim();
 if(!em){gateMode('in','Type your email above first, then press Forgot password.',true);$('#gEmail').focus();return}
 try{await sendPasswordResetEmail(auth,em)}catch(e){if(e?.code==='auth/network-request-failed'){gateMode('in',authErr(e),true);return}}
 gateMode('in','If that email has a CRM login, a password-reset link is on its way. Check the spam folder too.')});
$('#gOutBtn').addEventListener('click',()=>signOut(auth));
$('#outBtn').addEventListener('click',signOutNow);
