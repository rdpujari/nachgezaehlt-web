(()=>{
'use strict';
const q=(s,r=document)=>r.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const header=q('header.site');
let raf=0;
function position(){
  raf=0;
  header?.classList.toggle('glass',scrollY>45);
}
addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(position)},{passive:true});
position();

// A single transparent atlas, decoded only on letter pages.
let envelope;
function prepare(){
 if(!envelope&&!reduce.matches){envelope=new Image();envelope.src='objects/letters.webp';}
}
for(const event of ['pointerover','focusin','pointerdown'])document.addEventListener(event,e=>{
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
 const draft=q('.app-letter');
 if(draft&&window.IntersectionObserver){
   const observer=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting&&draft.dataset.opened!=='yes'){
      draft.dataset.opened='yes';unfold(draft);
    }else if(!entry.isIntersecting&&!draft.offsetWidth)delete draft.dataset.opened;
   });
   observer.observe(draft);
 }
})();
