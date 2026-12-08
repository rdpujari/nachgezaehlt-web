// The demo page: picks one of the four invented invoices and runs it live through match.js.
// The chosen example lives in the address (?fall=…), so a reload, a shared link or a language switch keeps it.
import { getLang } from "./i18n.js";
import { render } from "./result-view.js";
import { FIXTURES } from "./fixtures.js";

const box = document.getElementById("ergebnis");
const links = [...document.querySelectorAll("[data-fall]")];
const fromAddress = () => {
  const name = new URL(location.href).searchParams.get("fall");
  return FIXTURES[name] ? name : "butter-simple";
};
let current = fromAddress();

function show(name, { focus = false } = {}) {
  current = name;
  box.innerHTML = render(FIXTURES[name], getLang(), { name, exampleNames: true });
  for (const a of links) {
    if (a.dataset.fall === name) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (focus) box.focus({ preventScroll: true });
}

for (const a of links) {
  a.addEventListener("click", (event) => {
    event.preventDefault();
    const url = new URL(location.href);
    url.searchParams.set("fall", a.dataset.fall);
    history.replaceState(history.state, "", url.search + url.hash);
    show(a.dataset.fall, { focus: true });
  });
}
document.addEventListener("nz:lang", () => show(current));
show(current);
