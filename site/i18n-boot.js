// Runs before the page paints. If the page is not in the wanted language (German by default), the page waits hidden
// until i18n.js has switched it, so the wrong language never flashes. It also marks that JS runs.
(function () {
  var root = document.documentElement, want = "de"; // German unless the visitor chose otherwise
  try {
    var m = location.search.match(/[?&]lang=(en|de)(?:&|$)/);
    want = m ? m[1] : localStorage.getItem("nachgezaehlt.lang") || "de";
  } catch (e) { /* storage blocked: stay in the page's language */ }
  root.classList.add("js");
  if ((want === "en" || want === "de") && want !== (root.lang || "de").slice(0, 2)) {
    // Start the optional dictionary in parallel with the page modules.
    const base = document.currentScript.src;
    for (const file of ["i18n-en.js", "i18n-en-app.js", "names-en.js"]) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = new URL(file, base).href;
      document.head.append(link);
    }
    root.classList.add("i18n-wait");
    setTimeout(function () { root.classList.remove("i18n-wait"); }, 700);
  }
})();
