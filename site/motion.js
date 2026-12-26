(()=>{
'use strict';
const q=(s,r=document)=>r.querySelector(s),all=(s,r=document)=>[...r.querySelectorAll(s)];
const root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion: reduce)');
const header=q('header.site'),hero=q('.hero');let gs=window.gsap;
let raf=0;
function position(){
  raf=0;
  header?.classList.toggle('glass',scrollY>45);
  if(!hero||reduce.matches)return;
  const amount=Math.max(0,Math.min(1,scrollY/hero.offsetHeight));
  hero.style.setProperty('--warmth',amount.toFixed(2));
}
addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(position)},{passive:true});
position();

// A single transparent atlas, decoded only on letter pages.
let envelope;
function prepare(){
 if(!envelope&&!reduce.matches){envelope=new Image();envelope.src='objects/letters.webp';}
}
if(!hero)for(const event of ['pointerover','focusin','pointerdown'])document.addEventListener(event,e=>{
 if(e.target.closest?.('.letter, #check, #letterCard'))prepare()
},{passive:true});
function unfold(sheet){
 if(reduce.matches||!sheet||!sheet.offsetWidth)return;
 prepare();
 const box=sheet.parentElement;
 q('.mail-fold',box)?.remove();
 if(!envelope?.naturalWidth){envelope?.decode().then(()=>{if(sheet.isConnected&&sheet.offsetWidth)unfold(sheet)}).catch(()=>{});return;}
 const fold=document.createElement('span');
 fold.className='mail-fold';fold.setAttribute('aria-hidden','true');
 sheet.before(fold);
 const a=sheet.getBoundingClientRect(),b=fold.getBoundingClientRect();
 const width=Math.min(385,a.width*.93);
 fold.style.left='';
 fold.style.transform='translate('+(a.left-b.left+(a.width-width)/2)+'px,'+(a.top-b.top)+'px)';
 fold.style.width=width+'px';
 fold.style.height=width*5/6+'px';
 const start=performance.now();
 function tick(now){
   if(!fold.isConnected)return;
   const index=Math.max(0,Math.min(15,Math.floor((now-start-65)/55)));
   fold.style.backgroundPosition=(index%4*100/3)+'% '+(Math.floor(index/4)*100/3)+'%';
   if(index<15)requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
 fold.addEventListener('animationend',e=>{if(e.target===fold)fold.remove()});
 setTimeout(()=>fold.remove(),1700);
}
document.addEventListener('toggle',e=>{
 if(e.target.matches('.letter details[open]'))unfold(q('.letter-sheet',e.target));
},true);
if(!hero){
 const draft=q('.app-letter');
 if(draft&&window.IntersectionObserver){
   const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting&&draft.dataset.opened!=='yes'){
      draft.dataset.opened='yes';unfold(draft);
    }else if(!entry.isIntersecting&&!draft.offsetWidth)delete draft.dataset.opened;
   });
   observer.observe(draft);
 }
 return;
}
let loading;
function warm(){
 if(reduce.matches||gs)return Promise.resolve();
 return loading ||= new Promise(resolve=>{
  const el=document.createElement('script');
  el.src='vendor/gsap.min.js';
  el.onload=()=>{gs=window.gsap;resolve()};
  el.onerror=()=>{loading=null;resolve()};
  document.head.append(el);
 });
}
for(const event of ['pointerenter','focus','pointerdown'])q('#run').addEventListener(event,warm);
const stage=q('#stage'),invoice=q('.invoice',stage),result=q('#result');
let curl,beam;
const seal=document.createElement('span');
seal.className='press-tool';seal.setAttribute('aria-hidden','true');stage.append(seal);
function imprint(){
 if(!gs||reduce.matches)return;
 const a=stage.getBoundingClientRect(),r=result.getBoundingClientRect(),zoom=a.width/stage.offsetWidth;
 const x=(r.left+r.width/2-a.left)/zoom,y=(r.top+r.height/2-a.top)/zoom;
 const w=seal.offsetWidth;
 gs.killTweensOf(seal);
 gs.timeline({onComplete:()=>gs.set(seal,{clearProps:'all'})})
 .set(seal,{left:0,top:0,x:x-w*.18,y:y-w*1.75,opacity:0,rotation:16,scale:1.16})
 .to(seal,{duration:.22,opacity:1,rotation:-7,x:x-w*.5,y:y-w*1.28,ease:'power2.out'})
 .to(seal,{duration:.16,rotation:-4,y:y-w*.79,scale:.94,ease:'power3.in'})
 .to(seal,{duration:.08,y:y-w*.82,scale:1})
 .to(seal,{duration:.4,y:y-w*1.86,x:x+w*.16,rotation:12,opacity:0,ease:'power2.in'});
}
function resetStamp(){
 if(gs){gs.killTweensOf(seal);gs.set(seal,{clearProps:'all'});gs.killTweensOf(result);gs.set(result,{clearProps:'transform'})}
}

function cleanup(){
 curl?.kill();curl=null;beam?.kill();beam=null;
 all('.page-bend,.search-beam',stage).forEach(n=>n.remove());
 invoice.classList.remove('turning');
}
// Adjacent strips share their projected edges as the paper rolls around its binding.
function bend(){
 if(reduce.matches||!gs)return;
 const frames=window.paperFrames;
 if(!frames?.length)return;
 const width=invoice.offsetWidth,height=invoice.offsetHeight,n=frames[0].length;
 const overlay=document.createElement('div');
 overlay.className='page-bend';overlay.inert=true;overlay.setAttribute('aria-hidden','true');
 const strips=[];
 for(let i=0;i<n;i++){
   const strip=document.createElement('div'),page=invoice.cloneNode(true);
   page.removeAttribute('aria-labelledby');page.removeAttribute('id');
   all('[id],[data-i18n],[data-i18n-attr],[aria-controls]',page).forEach(el=>{
     for(const a of ['id','data-i18n','data-i18n-attr','aria-controls'])el.removeAttribute(a);
   });
   page.style.cssText='position:absolute;inset:0 auto auto 0;margin:0;transform:none;width:'+width+'px;height:'+height+'px;left:'+(-i*width/n)+'px';
   strip.style.width=(width/n+1)+'px';
   strip.append(page);overlay.append(strip);strips.push(strip);
 }
 invoice.append(overlay);invoice.classList.add('turning');
 const anim={t:0};
 curl=gs.to(anim,{t:1,duration:1.04,ease:'none',onUpdate(){
   const phase=anim.t*(frames.length-1),frame=Math.floor(phase),next=Math.min(frame+1,frames.length-1);
   let x=0,z=0;
   strips.forEach((s,i)=>{
     const angle=frames[frame][i]+(frames[next][i]-frames[frame][i])*(phase-frame);
     s.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+angle+'rad)';
     s.style.setProperty('--shade',Math.abs(angle)*.23);
     x+=Math.cos(angle)*width/n;z-=Math.sin(angle)*width/n;
   });
 },onComplete(){overlay.remove();invoice.classList.remove('turning');curl=null}});
}
addEventListener('nz:spread',()=>{cleanup();if(gs)bend();else warm().then(()=>{if(root.dataset.step==='1'&&!curl)bend()})});
// Keep the control and the stamped amount together on short mobile screens.
q('#run').addEventListener('click',e=>{
 if(!e.isTrusted||e.detail===0||reduce.matches||innerWidth>=1110||root.dataset.step!=='0')return;
 requestAnimationFrame(()=>{
   if(root.dataset.step!=='1')return;
   const control=q('#run').getBoundingClientRect();
   const missing=result.getBoundingClientRect().bottom+40-innerHeight;
   const distance=Math.min(missing,control.top-header.offsetHeight-12);
   if(distance>5&&missing>40)scrollBy({top:distance,behavior:'smooth'});
 });
},true);
addEventListener('nz:cancel',()=>{cleanup();resetStamp()});
function illuminate(key){
 if(reduce.matches||!gs)return;
 const spot=q('[data-fig="billed-'+key+'"] button',invoice);
 if(!spot)return;
 const r=spot.getBoundingClientRect(),a=invoice.getBoundingClientRect();
 const x=(r.left+r.width/2-a.left)*invoice.offsetWidth/a.width,y=(r.top+r.height/2-a.top)*invoice.offsetHeight/a.height;
 const layer=document.createElement('div');
 layer.className='search-beam';layer.setAttribute('aria-hidden','true');invoice.append(layer);
 layer.style.setProperty('--y',y+'px');
 beam=gs.timeline({onComplete(){layer.remove();beam=null}});
 beam.fromTo(layer,{'--x':(key==='qty'?0:invoice.offsetWidth)+'px',opacity:0},{'--x':x+'px',opacity:1,duration:.46,ease:'power2.out'}).to(layer,{opacity:0,duration:.28},.95);
}
const watcher=new MutationObserver(()=>{
 const step=root.dataset.step;
 if(step==='1')return;
 if(step==='0')resetStamp();
 cleanup();
 if(root.classList.contains('instant')||reduce.matches)return;
 if(step==='2'||step==='3')illuminate(step==='2'?'qty':'price');
 if(!step&&gs){
   imprint();
   gs.fromTo(result,{scale:1.28,rotation:-7},{delay:.38,immediateRender:false,rotation:0,scale:1,duration:.45,ease:'back.out(2)',clearProps:'scale,transform',overwrite:true});
 }
});
watcher.observe(root,{attributes:true,attributeFilter:['data-step']});
const reset=()=>{hero.style.removeProperty('--lean-x');hero.style.removeProperty('--lean-y')};
hero.addEventListener('pointermove',e=>{
 if(root.dataset.step!=='0'||reduce.matches)return;
 hero.style.setProperty('--lean-x',Math.round((e.clientX/innerWidth-.5)*36)+'px');
 hero.style.setProperty('--lean-y',Math.round((e.clientY/innerHeight-.5)*21)+'px');
});
hero.addEventListener('pointerleave',reset);
hero.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!reduce.matches){hero.classList.remove('nuzzle');void hero.offsetWidth;hero.classList.add('nuzzle')}
});
function enter(node,action){
 if(!node||!window.IntersectionObserver)return;
 const io=new IntersectionObserver(([e])=>{
   if(e.isIntersecting&&!reduce.matches){action(node);io.unobserve(node)}
 },{threshold:.18});io.observe(node);
}
const pulse=(el,cls)=>{if(reduce.matches)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)};
all('.fset').forEach(card=>{
 enter(card,c=>pulse(c,'float-food'));
 card.addEventListener('pointermove',e=>{
   if(reduce.matches||e.pointerType!=='mouse')return;
   const box=card.getBoundingClientRect();
   card.style.setProperty('--drift',(22*((e.clientX-box.left)/box.width-.5))+'px');
 });
 card.addEventListener('pointerdown',()=>pulse(card,'float-food'));
});
const lines=q('.rlines');
all('li',lines).forEach((el,i)=>el.style.setProperty('--line',i));
enter(lines,l=>pulse(l,'read-lines'));
lines.addEventListener('pointerdown',()=>lines.classList.remove('read-lines'));
const range=q('.out-range'),calculator=q('#calc-out');
function pour(){
 if(!calculator.classList.contains('stale'))pulse(range,'pouring');
}
enter(calculator,pour);
new MutationObserver(pour).observe(q('#o-high'),{childList:true,characterData:true,subtree:true});
document.addEventListener('nz:lang',()=>{cleanup();resetStamp();reset();lines.classList.remove('read-lines');enter(lines,l=>pulse(l,'read-lines'))});
reduce.addEventListener('change',()=>{cleanup();resetStamp();reset();position();all('.mail-fold').forEach(n=>n.remove())});
})();
