// Screenshots for review, outside the repository. Folder: NZ_SCREENS, or ../work/screens/run-a next to the repo.
//   node qa/screens.cjs
const fs = require("node:fs"), path = require("node:path");
const { launch, serve, FIXTURES, revealAll } = require("./browser.cjs");
const dir = path.resolve(process.env.NZ_SCREENS || path.join(__dirname, "..", "..", "work", "screens", "run-a"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const srv = await serve();
  const b = await launch();
  const open = async (url, w, h, mobile) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
    const p = await ctx.newPage();
    await p.goto(srv.base + url); await p.waitForTimeout(700);
    return { ctx, p };
  };
  const shot = async (name, url, w, h, { full = true, reveal = false, mobile = false } = {}) => {
    const { ctx, p } = await open(url, w, h, mobile);
    if (reveal) { await revealAll(p); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300); }
    await p.screenshot({ path: path.join(dir, name + ".png"), fullPage: full });
    await ctx.close();
  };
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    await shot(`landing-${w}-first-view`, "index.html", w, h, { full: false, mobile });
    await shot(`landing-${w}-full`, "index.html", w, h, { reveal: true, mobile });
    // the sequence as a reader sees it: started by a click, paused 1950 ms in, then to its end
    const { ctx, p } = await open("index.html", w, h, mobile);
    await p.click("#run");
    await sleep(1950);
    await p.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    await p.screenshot({ path: path.join(dir, `reveal-${w}-mid.png`) });
    await p.evaluate(() => document.getAnimations().forEach((a) => a.play()));
    await sleep(4200);
    await p.screenshot({ path: path.join(dir, `reveal-${w}-end.png`) });
    await ctx.close();
    for (const f of FIXTURES) await shot(`demo-${f}-${w}`, `demo.html?fall=${f}`, w, h, { mobile });
    await shot(`app-${w}`, "app.html", w, h, { mobile });
  }
  await shot("landing-1440-en", "index.html?lang=en", 1440, 900, { full: false });
  await shot("impressum-1440", "impressum.html", 1440, 900);
  await shot("impressum-390", "impressum.html", 390, 844, { mobile: true });
  await shot("404-1440", "404.html", 1440, 900, { full: false });
  fs.copyFileSync(path.join(__dirname, "..", "site", "og-image.png"), path.join(dir, "og-image.png"));
  await b.close(); await srv.close();
  console.log(`RESULT: ${fs.readdirSync(dir).length} screenshots in ${dir}`);
})();
