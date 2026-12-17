/* =====================================================
   NASCD — main.js
   NAV is the single source for: desktop menu, mobile
   drawer and search. Later this array can be loaded
   from the admin dashboard (Firestore).
   ===================================================== */
const NAV=[
  {t:'Home',h:'index.html'},
  {t:'At a Glance',s:[['About NASCD','about.html','history mission vision'],['Why Study Here','why-nascd.html','why choose'],['Achievements','achievements.html','awards results'],['News & Events','news-events.html','news events']]},
  {t:'Administration',s:[['Governing Body','governing-body.html','board committee'],['Chairman & Principal','leadership-message.html','message principal chairman'],['Our Faculty','faculty.html','teachers'],['Staff Information','staff.html','staff']]},
  {t:'Admission',h:'admission.html',k:'apply circular form prospectus admit card waiting list result'},
  {t:'Academic',s:[['Academic Calendar','academic-calendar.html','holiday exam dates'],['Class Routine','class-routine.html','timetable'],['Syllabus','syllabus.html',''],['NCTB Books','nctb-books.html','textbook'],['Exam Results','exam-results.html','marks']]},
  {t:'Notices',h:'notices.html',k:'notice circular job'},
  {t:'Gallery',s:[['Photos','gallery-photos.html','photo'],['Videos','gallery-videos.html','video'],['Magazine','magazine.html','']]},
  {t:'Contact Us',h:'contact.html',k:'phone email address map'}
];
/* pages added in the website editor ("+ New page") join their menu group */
(window.__EV_MENU||[]).forEach(x=>{const g=NAV.find(n=>n.t===x.group&&n.s);const h=x.slug+'.html';
  if(g){if(!g.s.some(s=>s[1]===h))g.s.push([x.title,h,x.k||''])}else if(!NAV.some(n=>n.h===h))NAV.splice(NAV.length-1,0,{t:x.title,h})});
const page=location.pathname.split('/').pop()||'index.html';
const isOn=h=>h===page;

/* ---------- Build menus ---------- */
const dnav=document.getElementById('dnav'),mnav=document.getElementById('mnav');
dnav.innerHTML=NAV.map(i=>i.s
  ?`<div><button class="t has${i.s.some(x=>isOn(x[1]))?' on':''}">${i.t}</button><div class="dd">${i.s.map(x=>`<a href="${x[1]}">${x[0]}</a>`).join('')}</div></div>`
  :`<div><a class="t${isOn(i.h)?' on':''}" href="${i.h}">${i.t}</a></div>`).join('');
mnav.innerHTML=NAV.map(i=>i.s
  ?`<details><summary>${i.t}</summary><div>${i.s.map(x=>`<a href="${x[1]}">${x[0]}</a>`).join('')}</div></details>`
  :`<a href="${i.h}"${isOn(i.h)?' class="on"':''}>${i.t}</a>`).join('');

/* ---------- Drawer ---------- */
const drawer=document.getElementById('drawer'),scrim=document.getElementById('scrim');
const toggle=o=>{drawer.classList.toggle('open',o);scrim.classList.toggle('show',o);document.body.style.overflow=o?'hidden':''};
document.getElementById('burger').onclick=()=>toggle(true);
document.getElementById('dclose').onclick=()=>toggle(false);
scrim.onclick=()=>toggle(false);
addEventListener('resize',()=>{if(innerWidth>1180)toggle(false)});

/* ---------- Sticky header shadow ---------- */
const hdr=document.getElementById('hdr');
addEventListener('scroll',()=>hdr.classList.toggle('stuck',scrollY>8),{passive:true});

/* ---------- Date ---------- */
document.getElementById('today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});

/* ---------- Search (built from NAV) ---------- */
const PAGES=[];
NAV.forEach(i=>i.s?i.s.forEach(x=>PAGES.push([x[0],x[1],i.t,x[2]])):PAGES.push([i.t,i.h,'Page',i.k||'']));
const q=document.getElementById('q'),res=document.getElementById('res'),sbar=document.getElementById('sbar');
document.getElementById('sbtn').onclick=()=>{sbar.classList.toggle('open');if(sbar.classList.contains('open'))q.focus();else res.classList.remove('show')};
const find=v=>{v=v.trim().toLowerCase();return v?PAGES.filter(p=>(p[0]+' '+p[2]+' '+p[3]).toLowerCase().includes(v)).slice(0,6):[]};
q.addEventListener('input',()=>{
  const r=find(q.value);
  if(!q.value.trim()){res.classList.remove('show');return}
  res.innerHTML=r.length?r.map((p,i)=>`<a href="${p[1]}" class="${i?'':'f'}">${p[0]}<small>${p[2]}</small></a>`).join(''):'<div class="none">No matching page found.</div>';
  res.classList.add('show');
});
q.addEventListener('keydown',e=>{if(e.key==='Enter'){const r=find(q.value);if(r[0])location.href=r[0][1]}});
document.addEventListener('click',e=>{if(!e.target.closest('.sbar-in')&&!e.target.closest('#sbtn'))res.classList.remove('show')});

/* ---------- Audience tabs ---------- */
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('#tabs button').forEach(x=>x.classList.toggle('on',x===b));
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.id===b.dataset.t));
});

/* ---------- Calendar ---------- */
const M=['January','February','March','April','May','June','July','August','September','October','November','December'],D=['Su','Mo','Tu','We','Th','Fr','Sa'];
const n0=new Date();let cy=n0.getFullYear(),cm=n0.getMonth();
if(document.getElementById('cg')){
function cal(){
  const f=new Date(cy,cm,1).getDay(),n=new Date(cy,cm+1,0).getDate(),t=new Date();
  document.getElementById('ct').textContent=M[cm]+' '+cy;
  let h=D.map(x=>`<div class="h">${x}</div>`).join('');
  for(let k=0;k<f;k++)h+='<div></div>';
  for(let d=1;d<=n;d++){const w=(f+d-1)%7,isT=d===t.getDate()&&cm===t.getMonth()&&cy===t.getFullYear();h+=`<div class="${isT?'t':''} ${(w===0||w===6)?'w':''}">${d}</div>`}
  document.getElementById('cg').innerHTML=h;
}
document.getElementById('cp').onclick=()=>{cm--;if(cm<0){cm=11;cy--}cal()};
document.getElementById('cn').onclick=()=>{cm++;if(cm>11){cm=0;cy++}cal()};
cal();
}

/* ---------- Count-up numbers ---------- */
const io=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;io.unobserve(e.target);
  e.target.querySelectorAll('b').forEach(b=>{
    const end=+b.dataset.n,s=b.dataset.s;let st=null;
    const step=t=>{st=st||t;const p=Math.min((t-st)/1200,1);b.textContent=Math.round(end*p).toLocaleString()+(p===1?s:'');if(p<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
  });
}),{threshold:.4});
document.querySelectorAll('.nums').forEach(n=>io.observe(n));

/* ---------- Lightbox ---------- */
const lb=document.getElementById('lb'),lbb=document.getElementById('lbb');
const closeLb=()=>{if(!lb)return;lb.classList.remove('open');document.body.style.overflow=''};
if(lb){
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.tile');if(!t||window.__EDIT)return;const m=t.querySelector('img,svg');if(!m)return;lbb.innerHTML='';lbb.appendChild(m.cloneNode(true));lb.classList.add('open');document.body.style.overflow='hidden'});
document.getElementById('lbx').onclick=closeLb;
lb.addEventListener('click',e=>{if(e.target===lb)closeLb()});
}
addEventListener('keydown',e=>{if(e.key==='Escape'){closeLb();toggle(false)}});

/* ---------- Hero carousel ---------- */
let HERO_SLIDES=[
{img:'/image/hero-nascd-1.webp',eb:'Bangladesh Navy · Khilkhet, Dhaka',t:'Navy Anchorage <em>School and College</em> Dhaka',p:'Learning for life, from Pre-Primary to Class XII. A disciplined, caring community where academic excellence grows alongside integrity and patriotism.',b:[['Admission','admission.html','c'],['About NASCD','about.html','o']]},
  {img:'/image/hero-nascd2.webp',eb:'Our Campus',t:'A safe and inspiring <em>learning</em> environment',p:'Spacious classrooms, laboratories and playgrounds inside the secure Khilkhet Naval Area.',b:[['Why Study Here','why-nascd.html','c'],['Photo Gallery','gallery-photos.html','o']]},
  {img:'/image/hero-nascd3.webp',eb:'Admission Open',t:'Begin your child’s <em>journey</em> with us',p:'Apply online for Play Group and other classes. Check the circular, dates and eligibility.',b:[['Admission Circular','admission.html#circular','c'],['Contact Us','contact.html','o']]},
  {img:'/image/hero-nascd4.webp',eb:'EduView Diary Portal',t:'Daily lessons and homework, <em>in real time</em>',p:'Parents can follow their child’s diary, routine and results from any device.',b:[['Open Diary Portal','https://eduview-diary.web.app','c'],['Class Routine','class-routine.html','o']]}
];
const HERO_MS=5500;
function initHero(){
  const hero=document.getElementById('hero'),track=document.getElementById('hsTrack'),dots=document.getElementById('hsDots'),bar=document.getElementById('hsBar');
  if(!hero)return;
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  hero.style.setProperty('--t',HERO_MS+'ms');
  track.innerHTML=HERO_SLIDES.map((s,i)=>`<div class="hs${i?'':' on'}" role="group" aria-label="${i+1} of ${HERO_SLIDES.length}"><img src="${s.img}" alt="${s.eb}" ${i?'loading="lazy"':''} onerror="this.onerror=null;this.src='https://picsum.photos/seed/hero${i}/1200/900'"/><span class="hs-cap">${s.eb}</span></div>`).join('');
  dots.innerHTML=HERO_SLIDES.map((_,i)=>`<button aria-label="Go to slide ${i+1}"${i?'':' class="on"'}></button>`).join('');
  const slides=[...track.children],dts=[...dots.children];
  let cur=0;
  function restart(){bar.classList.remove('run');void bar.offsetWidth;if(!still)bar.classList.add('run')}
  function go(n){
    cur=(n+slides.length)%slides.length;
    slides.forEach((s,i)=>s.classList.toggle('on',i===cur));
    dts.forEach((d,i)=>d.classList.toggle('on',i===cur));
    restart();
  }
  bar.addEventListener('animationend',()=>go(cur+1));
  document.getElementById('hsNext').onclick=()=>go(cur+1);
  document.getElementById('hsPrev').onclick=()=>go(cur-1);
  dts.forEach((d,i)=>d.onclick=()=>go(i));
  const pause=p=>hero.classList.toggle('paused',p);
  hero.addEventListener('mouseenter',()=>pause(true));
  hero.addEventListener('mouseleave',()=>pause(false));
  document.addEventListener('visibilitychange',()=>pause(document.hidden));
  let x0=null;
  hero.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;pause(true)},{passive:true});
  hero.addEventListener('touchend',e=>{
    const dx=e.changedTouches[0].clientX-x0;
    if(Math.abs(dx)>50)go(dx<0?cur+1:cur-1);
    pause(false);x0=null;
  },{passive:true});
  restart();
}
/* slides saved in the website editor replace the ones above */
if(window.__SAVED&&Array.isArray(window.__SAVED.slides)&&window.__SAVED.slides.length)HERO_SLIDES=window.__SAVED.slides;
initHero();
