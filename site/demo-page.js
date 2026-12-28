// The demo page: picks one of the four invented invoices and runs it live through match.js.
// The chosen example lives in the address (?fall=…), so a reload, a shared link or a language switch keeps it.
import { getLang, updateSwitches } from "./i18n.js";
import { render } from "./result-view.js";
import { FIXTURES } from "./fixtures.js";

import { mountDelivery } from "./delivery.js";

const box = document.getElementById("ergebnis");
const links = [...document.querySelectorAll("[data-fall]")];
const fromAddress = () => {
  const name = new URL(location.href).searchParams.get("fall");
  return Object.prototype.hasOwnProperty.call(FIXTURES, name) ? name : "butter-simple";
};
let current = fromAddress();

let active, delivery;
function draw() {
  box.innerHTML = render(active, getLang(), { name: current, exampleNames: true });
  connectResults();
}

function show(name, { focus = false } = {}) {
  delivery?.destroy();
  delivery = null;
  current = name;
  active = FIXTURES[name];
  if (name === "unresolved-no-delivery-note") {
    const line = { ...active.lines[0] };
    active = { ...active, lines: [line] };
    delivery = mountDelivery(box, [{ line, index: 0 }], (_, value, unit) => {
      line.deliveredQty = value;
      line.deliveryUnit = unit;
      draw();
    }, true);
  }
  draw();
  for (const a of links) {
    if (a.dataset.fall === name) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (focus && delivery) delivery.focus();
  else if (focus) box.focus({ preventScroll: true });
}

for (const a of links) {
  a.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set("fall", a.dataset.fall);
    if (/^#(?:finding-\d+|quantity|price)$/.test(url.hash)) url.hash = "";
    history.replaceState(history.state, "", url.search + url.hash);
    updateSwitches();
    show(a.dataset.fall, { focus: true });
  });
}
document.addEventListener("nz:lang", () => {
  const open = box.querySelector(".letter details")?.open;
  draw();
  delivery?.translate();
  if(open) box.querySelector(".letter details").open = true;
});
show(current);

// Add navigation to existing text without maintaining a second set of translations or figures.
function connectResults() {
  const jump = (label, destination, id) => {
    destination.id = id;
    destination.tabIndex = -1;
    const a = document.createElement('a');
    a.href = '#' + id;
    a.textContent = label;
    a.addEventListener('click', event => {
      if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      box.querySelectorAll('.trace').forEach(el => el.classList.remove('trace'));
      destination.focus({ preventScroll: true });
      destination.scrollIntoView({block:'center', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      destination.classList.add('trace');
    });
    return a;
  };
  const sets = [...box.querySelectorAll('.fset')];
  for (const [i,row] of box.querySelectorAll('.llist li').entries()) {
    const status = row.querySelector('.st.off, .st.hand');
    const finding = sets.find(el=>el.querySelector('h3').textContent===row.querySelector('.it').textContent);
    if(status && finding) status.replaceChildren(jump(status.textContent, finding, 'finding-'+i));
  }
  const split = box.querySelector('p.split');
  if (split) {
    const [sum, ...parts] = split.textContent.split('. ');
    const labels = sum.split(' + ');
    if (parts.length && labels.length===2) {
      const targets = ['quantity','price'].map(kind=>box.querySelector('[data-diff$="-'+kind+'"]'));
      // Only link single amounts. The restaurant totals span several different rows.
      if (sets.length===1 && targets.every(Boolean)) {
        split.replaceChildren(jump(labels[0],targets[0],'quantity'), ' + ', jump(labels[1],targets[1],'price'), '. '+parts.join('. '));
      }
    }
  }
  const letter = box.querySelector('.letter');
  if (letter) box.querySelector('.summary').after(letter);
}
