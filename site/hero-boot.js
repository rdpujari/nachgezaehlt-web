// Runs before the first paint of the landing page. With JavaScript and motion allowed the hero starts as a pile
// (html[data-step="0"]) and html gets "run". Without JavaScript, or with reduced motion, nothing is set: the static
// markup, the completed state, shows, and the demo link is the one solid button.
// If the hero script does not say it is ready (html[data-ready], set by landing.js) within 3 s, or one of its files
// fails to load, "run" and the step are taken away again: the completed state and the solid demo link show.
(function () {
  var h = document.documentElement;
  // Suppress offscreen photos before the first style calculation. Leave them
  // visible by default for print, no JS and browsers without an observer.
  if ("IntersectionObserver" in window) {
    h.classList.add("defer-examples");
    document.addEventListener("DOMContentLoaded", function () {
      try {
        const observer = new IntersectionObserver(function (entries) {
          for (const entry of entries) if (entry.isIntersecting) {
            entry.target.classList.add("in-range");
            observer.unobserve(entry.target);
          }
        }, { rootMargin: "480px 0px" });
        document.querySelectorAll(".fsets .fset").forEach(card => observer.observe(card));
      } catch { h.classList.remove("defer-examples"); }
    }, { once: true });
  }
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    h.classList.add("run"); h.dataset.step = "0";
    var fail = function () {
      if (h.dataset.ready) return;
      h.classList.remove("run"); delete h.dataset.step;
    };
    setTimeout(fail, 3000);
    addEventListener("error", function (e) {
      var t = e.target;
      if ((e.filename && e.filename.includes("/_vercel/")) || t && t.tagName === "SCRIPT" && t.src && new URL(t.src,location.href).pathname.startsWith("/_vercel/")) return;
      if (t === window || (t && t.tagName === "SCRIPT" && /\.js(\?|$)/.test(t.src || ""))) fail();
    }, true);
  } catch (e) { /* no matchMedia: the completed state stays */ }
})();