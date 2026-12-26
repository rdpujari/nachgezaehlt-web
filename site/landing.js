// Landing page: the Gegenprobe sequence in the hero, two quiet moments further down, and the calculator.
// Without JavaScript, and with reduced motion, the hero is the completed state and has no button.
import { getLang, t } from "./i18n.js";
import { estimate, euros, hours, LIMITS } from "./calculator.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- the Gegenprobe: three sheets spread on one baseline, two errors circled, the result ruled off ---------- */
// Step 0 is the pile (result already on the invoice). CSS carries steps 2 to 4 (transitions keyed on html[data-step]);
// the Web Animations API carries the spread (one FLIP animation per sheet). hero-boot.js sets data-step before paint.
const h = document.documentElement;
const stage = document.getElementById("stage");
const btn = document.getElementById("run");
const row = document.getElementById("run-row");
const hint = document.getElementById("hint");
const status = document.getElementById("status");

if (stage) {
  const inv = stage.querySelector(".invoice");
  // the ruler sits under the Butter row of the invoice; the sheets rotate about that same row
  const measure = () => {
    const tb = inv.querySelector("table");
    h.style.setProperty("--row-y", `${tb.offsetTop + tb.tHead.offsetHeight + tb.tBodies[0].rows[0].offsetHeight}px`);
  };
  measure();
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener("resize", measure);
  document.addEventListener("nz:lang", () => requestAnimationFrame(measure));

  // A slow module can arrive after the fallback has shown the finished
  // papers. Keep them in place and let the visitor replay the sequence.
  if (btn && !reduced.matches) {
    h.classList.add("run");
    row.hidden = false;
    hint.hidden = false;
    const sheets = [...stage.querySelectorAll(".sheet")];
    let timers = [];
    let replayTimer, replayObserver;
    let mode = h.dataset.step === undefined ? "done" : "idle"; // idle | playing | done
    let said = -1;
    const T = { align: 1400, qty: 1300, price: 1300 };
    // Live-region sentences, one per step. Amounts use the format of the language.
    const SAY = [
      ["Rechnung, Lieferschein und Bestellung liegen übereinander. Zu viel berechnet: 38,00 € netto.", "Invoice, delivery note and order lie on top of each other. Overcharged: €38.00 net."],
      ["Die drei Belege liegen nebeneinander, die Zeile Butter auf einer Linie.", "The three documents lie side by side, the butter line on one baseline."],
      ["Lieferschein: 20 kg geliefert, berechnet 25 kg. 5 kg × 6,40 € = 32,00 € zu viel.", "Delivery note: 20 kg delivered, 25 kg billed. 5 kg × €6.40 = €32.00 too much."],
      ["Bestellung: vereinbart 6,10 € je kg, berechnet 6,40 €. 20 kg × 0,30 € = 6,00 € zu viel.", "Order: €6.10 per kg agreed, €6.40 billed. 20 kg × €0.30 = €6.00 too much."],
      ["Ergebnis: Geschuldet 122,00 €. Zu viel berechnet 38,00 € netto, 32,00 € Menge und 6,00 € Preis.", "Result: €122.00 owed. Overcharged by €38.00 net, €32.00 for quantity and €6.00 for price."],
    ];
    const WORDS = {
      run: ["Gegenprobe machen", "Run the check"],
      skip: ["Zum Ergebnis", "Skip to the result"],
      again: ["Noch einmal", "Again"],
      hint0: ["Drei Schritte, etwa fünf Sekunden", "Three steps, about five seconds"],
      hintRun: ["Läuft. Ein Klick springt zum Ende.", "Running. One click skips to the end."],
      hintDone: ["Die Belege legen sich wieder übereinander.", "The documents stack up again."],
    };
    const w = (k) => t(WORDS[k][0], WORDS[k][1]);
    const say = (i) => { said = i; status.textContent = t(SAY[i][0], SAY[i][1]); };
    const render = () => {
      btn.textContent = w(mode === "playing" ? "skip" : mode === "done" ? "again" : "run");
      btn.classList.toggle("ghost", mode !== "idle");
      hint.textContent = w(mode === "playing" ? "hintRun" : mode === "done" ? "hintDone" : "hint0");
    };
    const set = (n) => { if (n >= 4) delete h.dataset.step; else h.dataset.step = String(n); };
    const step = () => (h.dataset.step === undefined ? 4 : Number(h.dataset.step));

    function spread() {
      const first = sheets.map((s) => ({ x: s.offsetLeft, y: s.offsetTop, t: getComputedStyle(s).transform }));
      set(1);
      window.dispatchEvent(new Event("nz:spread"));
      sheets.forEach((s, i) => {
        const to = getComputedStyle(s).transform;
        // layout offsets ignore transforms: the old transform is replayed from the old box
        const dx = first[i].x - s.offsetLeft, dy = first[i].y - s.offsetTop;
        const from = `translate(${dx}px,${dy}px) ${first[i].t === "none" ? "" : first[i].t}`;
        // A page pivots near its binding, then settles on the original baseline.
        const end = to === "none" ? "" : to;
        const turn = [42,-58,-66][i] * (innerWidth < 1110 ? .72 : 1);
        s.animate([
          {transform: from},
          {transform: `translate(${dx*.52}px,${dy*.55-14}px) perspective(1150px) rotateY(${turn}deg) rotateZ(${i-1}deg)`,offset:.42},
          {transform: `translate(0,-3px) perspective(1150px) rotateY(${-turn*.055}deg) ${end}`,offset:.82},
          {transform: to}
        ], {duration:1080,delay:i*92,easing:"cubic-bezier(.27,.63,.36,1)",fill:"backwards"});
      });
    }
    function finish() { mode = "done"; render(); }
    function cancelReplay() {
      clearTimeout(replayTimer);
      replayObserver?.disconnect();
      replayTimer = replayObserver = undefined;
    }
    function play() {
      if(reduced.matches){jump(4);say(4);finish();return;}
      cancelReplay();
      mode = "playing"; render();
      spread(); say(1);
      timers.push(setTimeout(() => { set(2); say(2); }, T.align));
      timers.push(setTimeout(() => { set(3); say(3); }, T.align + T.qty));
      timers.push(setTimeout(() => { set(4); say(4); timers.push(setTimeout(finish, 900)); }, T.align + T.qty + T.price));
    }
    function stop() {
      window.dispatchEvent(new Event("nz:cancel"));
      cancelReplay();
      timers.forEach(clearTimeout); timers = [];
      sheets.forEach((s) => s.getAnimations().forEach((a) => a.cancel()));
    }
    function jump(n) {
      stop();
      h.classList.add("instant");
      set(n);
      void h.offsetWidth;
      requestAnimationFrame(() => h.classList.remove("instant"));
    }
    btn.addEventListener("click", () => {
      if (mode === "playing") { jump(4); say(4); finish(); return; }
      if (step() === 0) { play(); return; }
      jump(0); say(0); mode = "idle"; render();
    });
    document.addEventListener("nz:lang", ({ detail }) => {
      if (detail.replay && !reduced.matches) {
        const resume = mode !== "idle" || replayTimer !== undefined || !!replayObserver;
        stop();
        set(0);
        mode = "idle";
        said = -1;
        status.textContent = "";
        // Let the cow and underline enter first. A click during the entrance
        // starts the check immediately and cancels this scheduled replay.
        if (resume) {
          const schedule = () => {
            replayTimer = setTimeout(() => {
              replayTimer = undefined;
              if (!reduced.matches) play();
            }, 800);
          };
          // A footer switch should not run the comparison out of sight.
          if ("IntersectionObserver" in window) {
            replayObserver = new IntersectionObserver(([entry], observer) => {
              if (observer !== replayObserver) return;
              clearTimeout(replayTimer);
              if (entry.isIntersecting) schedule();
            });
            replayObserver.observe(btn);
          } else schedule();
        }
      }
      render();
      if (said >= 0) say(said);
    });
    reduced.addEventListener("change", () => {
      if(reduced.matches){jump(4);finish();row.hidden=true;hint.hidden=true;}
      else {row.hidden=false;hint.hidden=false;}
    });
    render();
    h.dataset.ready = "1"; // tells hero-boot.js the sequence is wired; without it the page falls back to the completed state
  }
}

/* ---------- two quiet moments, once each, and only after the reader starts to scroll ---------- */
// The copies in "Was es findet" settle under their invoice; "Bleibt im Browser" is stamped. Nothing is armed
// before the first scroll, so a page that is never scrolled (or printed, or captured whole) shows the end state.
if (!reduced.matches && "IntersectionObserver" in window) {
  const fsets = document.querySelector(".fsets");
  const cards = [...fsets.querySelectorAll(".fset")];
  const stampMark = document.querySelector("[data-stamp]");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { threshold: 0.6 });
  function arm(replay) {
    removeEventListener("scroll", firstScroll);
    io.disconnect();
    fsets.classList.remove("armed");
    for (const card of cards) card.classList.remove("in");
    stampMark?.classList.remove("armed", "in");
    if (reduced.matches) return;
    const below = (el) => el.getBoundingClientRect().top > innerHeight * 0.9;
    const items = replay ? cards : cards.filter(below);
    const targets = [...items, ...(stampMark && (replay || below(stampMark)) ? [stampMark] : [])];
    if (!targets.length) return;
    if (items.length) fsets.classList.add("armed");
    for (const card of cards) if (!items.includes(card)) card.classList.add("in");
    if (targets.includes(stampMark)) stampMark.classList.add("armed");
    void document.body.offsetHeight; // the armed state is drawn before anything settles
    targets.forEach((t) => io.observe(t));
  }
  const firstScroll = () => arm(false);
  addEventListener("scroll", firstScroll, { passive: true });
  document.addEventListener("nz:lang", ({ detail }) => { if (detail.replay) arm(true); });
}

/* ---------- the calculator ---------- */
const form = document.getElementById("calculator");
if (form) {
  const out = (id) => document.getElementById(id);
  const fields = ["invoices", "checkedPct", "minutes", "errorPct", "avgAmount"];
  function render() {
    const values = Object.fromEntries(fields.map((name) => [name, form.elements[name].value]));
    const r = estimate(values);
    const lang = getLang();
    // A field that is empty or out of range is marked and says why, right under it.
    for (const name of fields) {
      const input = form.elements[name];
      const bad = !r.valid && r.invalid.includes(name);
      input.setAttribute("aria-invalid", String(bad));
      const msg = document.getElementById(`${input.id}-msg`);
      const [min, max] = LIMITS[name];
      const fmt = (n) => n.toLocaleString(lang === "en" ? "en-GB" : "de-DE");
      msg.textContent = !bad ? "" : input.value.trim() === ""
        ? t("Bitte eine Zahl eintragen.", "Please enter a number.")
        : t(`Bitte eine Zahl von ${fmt(min)} bis ${fmt(max)}.`, `Please enter a number from ${fmt(min)} to ${fmt(max)}.`);
      msg.hidden = !bad;
    }
    out("calc-out").classList.toggle("stale", !r.valid);
    out("o-stale").hidden = r.valid;
    out("o-stale").textContent = r.valid ? "" : t("Sobald die markierten Felder stimmen, steht hier das Ergebnis.", "Once the marked fields are filled in correctly, the result appears here.");
    if (!r.valid) {
      for (const id of ["o-low", "o-high", "o-year", "o-time-all", "o-time-now"]) out(id).textContent = "–";
      return;
    }
    out("o-low").textContent = euros(r.monthLow, lang);
    out("o-high").textContent = euros(r.monthHigh, lang);
    out("o-year").textContent = `${euros(r.yearLow, lang)} ${t("–", "to")} ${euros(r.yearHigh, lang)}`;
    out("o-time-all").textContent = hours(r.hoursAll, lang);
    out("o-time-now").textContent = hours(r.hoursToday, lang);
  }
  form.addEventListener("input", render);
  form.addEventListener("submit", (e) => e.preventDefault());
  document.addEventListener("nz:lang", render);
  render();
}
