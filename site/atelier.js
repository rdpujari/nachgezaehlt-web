// Display enhancements only. The original HTML remains complete without JS.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const one = (selector, node = document) => node.querySelector(selector);
const all = (selector, node = document) => Array.from(node.querySelectorAll(selector));

function questions() {
  all('.ledger > div').forEach((item, index) => {
    const term = one('dt',item), answer = one('dd',item);
    const button = document.createElement('button');
    button.type = 'button';
    answer.id = 'answer-' + index;
    button.setAttribute('aria-controls', answer.id);
    button.append(...term.childNodes);
    term.append(button);
    const expand = state => {
      button.setAttribute('aria-expanded', String(state));
      item.classList.toggle('folded', !state);
      if (state && !reduced.matches && answer.animate) {
        answer.animate([{opacity:.55,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
      }
    };
    button.addEventListener('click', () => expand(item.classList.contains('folded')));
    expand(index === 0);
  });
}

function receipt() {
  const block = one('.rich');
  const keys = {'item.butter':'butter','item.beef':'rinderhufte','item.lemons':'zitronen','item.parmesan':'parmesan-24-monate'};
  const groups = [];
  const small = matchMedia('(max-width:900px)');
  const clearHover = () => groups.forEach(g => g.nodes.forEach(node=>node.classList.remove('lit')));
  let current = null;
  function show(group) {
    current = group;
    for (const g of groups) {
      const active = g === current;
      for (const node of g.nodes) {
        node.classList.toggle('picked', active);
        one('button',node).setAttribute('aria-pressed',String(active));
      }
      g.extra.hidden = !active;
    }
  }
  for (const row of all('.rlines li',block)) {
    const name = one('.it',row);
    const k = keys[name.dataset.i18n];
    if (!k || !one('.st.off',row)) continue;
    const matches = all('.diffs li[data-diff^="'+k+'-"]',block);
    if (!matches.length) continue;
    const extra = document.createElement('div');
    extra.className = 'paired';
    extra.hidden = true;
    const nodes = [row,...matches];
    const g = {nodes,extra};
    groups.push(g);
    nodes.forEach((node,i)=>{
      const b = document.createElement('button');
      b.type='button';
      b.className='pair-toggle';
      node.id = k+'-row-'+i;
      const labels = Array.from(node.children).map((child,n)=> child.id=node.id+'-text-'+n);
      b.setAttribute('aria-labelledby',labels.join(' '));
      b.setAttribute('aria-controls',nodes.filter(el=>el!==node).map(el=>k+'-row-'+nodes.indexOf(el)).join(' '));
      node.append(b);
      node.addEventListener('pointerenter',e=>{
        if(e.pointerType==='mouse'){clearHover(); nodes.forEach(el=>el.classList.add('lit'));}
      });
      node.addEventListener('pointerleave',clearHover);
      b.addEventListener('focus',()=>nodes.forEach(el=>el.classList.add('lit')));
      b.addEventListener('blur',clearHover);
      b.addEventListener('click',()=>{
        clearHover();
        show(current===g?null:g);
        if (current && small.matches && i) {
          row.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
          one('button',row).focus({preventScroll:true});
        }
      });
    });
    row.append(extra);
  }
  // Extract only the translated labels and their displayed amounts. The engine is the sole source.
  function sync() {
    for (const g of groups) {
      g.extra.replaceChildren();
      for (const diff of g.nodes.slice(1)) {
        const p = document.createElement('p');
        p.textContent = one('.what',diff).textContent+' · '+one('.num',diff).textContent;
        g.extra.append(p);
      }
    }
  }
  document.addEventListener('nz:lang',sync);
  block.addEventListener('keydown',e=>{if(e.key==='Escape'){clearHover();show(null);}});
  sync();
  show(null);
}

function totals() {
  const panel = one('.calc-out');
  const outputs = all('.out-range output,.out-year output',panel);
  const old = outputs.map(el=>el.textContent);
  const changed = ()=>{
    outputs.forEach((el,i)=>{
      if(el.textContent === old[i])return;
      old[i]=el.textContent;
      if(reduced.matches || !el.animate || panel.classList.contains('stale'))return;
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{opacity:.55,transform:'translateY(.16em)'},{opacity:1,transform:'translateY(0)'}],{duration:235,easing:'cubic-bezier(.15,.82,.22,1)'});
    });
  };
  new MutationObserver(changed).observe(panel,{childList:true,subtree:true,characterData:true});
}

function choreography() {
  if (!('IntersectionObserver' in window) || reduced.matches) return;
  const observer = new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting) {
      entry.target.classList.add('impression');
      observer.unobserve(entry.target);
    }
  },{threshold:.27});
  const targets = all('.stamp li,.rich-sheet,.c-stamp');
  function observe() {
    observer.disconnect();
    for (const target of targets) {
      target.classList.remove('impression');
      if (!reduced.matches) observer.observe(target);
    }
  }
  observe();
  document.addEventListener('nz:lang', event => { if (event.detail.replay) observe(); });
}
questions();
receipt();
totals();
choreography();

// On small screens the open papers are taller than the viewport. Mirror the
// two equations in the space vacated by the folded copies. No extra narration.
function pocketProof(){
 const stage=one('#stage');
 if(!stage || !document.documentElement.classList.contains('run')) return;
 const strip=document.createElement('div');
 strip.className='pocket-proof';
 strip.setAttribute('aria-hidden','true');
 const refresh=()=>{
   strip.replaceChildren();
   for(const paper of all('.sheet.note,.sheet.order',stage)){
     const line=document.createElement('div');
     const label=document.createElement('span');
     const amount=document.createElement('strong');
     label.textContent=one('h2',paper).textContent;
     amount.textContent=one('.eq',paper).textContent;
     line.append(label,amount);
     strip.append(line);
   }
 };
 refresh();
 stage.prepend(strip);
 document.addEventListener('nz:lang',refresh);
}
pocketProof();

// Keep the V3 text nodes intact so the existing formatter owns both languages.
function paperDetails(){
 const stage=one('#stage');
 if(!stage)return;
 const root=document.documentElement;
 const hero=stage.closest('.hero');
 const run=one('#run');
 const pairs=['qty','price'].map((key,i)=>{
   const cell=one('[data-fig="billed-'+key+'"]',stage);
   const target=one(i?'.order .check':'.note .check',stage);
   const b=document.createElement('button');
   b.type='button';b.className='inspect-price';
   target.id='butter-'+key;target.tabIndex=-1;
   b.setAttribute('aria-controls',target.id);
   b.append(...cell.childNodes);cell.append(b);
   b.addEventListener('click',()=>{
     if(root.hasAttribute('data-step') && run && !run.closest('[hidden]')){
       if(root.dataset.step==='0')run.click();
       if(root.hasAttribute('data-step'))run.click();
     }
     target.focus({preventScroll:true});
     target.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
     if(!reduced.matches)target.animate([{backgroundColor:'#ffdf52'},{backgroundColor:'#ffdf52',offset:.65},{backgroundColor:'transparent'}],{duration:1600});
   });
   return {b,target};
 });
 function sync(){
   pairs.forEach(({b,target})=>b.setAttribute('aria-label',b.textContent+' · '+one('.what',target).textContent));
 }
 sync();document.addEventListener('nz:lang',sync);
 const reset=()=>hero.style.removeProperty('--cow-lean');
 hero.addEventListener('pointermove',e=>{
   if(reduced.matches||e.pointerType!=='mouse'||root.dataset.step!=='0')return;
   hero.style.setProperty('--cow-lean',((e.clientX/innerWidth-.5)*5).toFixed(1)+'deg');
 });
 hero.addEventListener('pointerleave',reset);
 reduced.addEventListener('change',reset);
}
paperDetails();
