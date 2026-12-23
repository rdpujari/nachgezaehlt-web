// A small static server for the QA scripts. It serves site/ and sends the same headers as vercel.json,
// so every page is checked under the real Content-Security-Policy. Node only, no packages.
//   node qa/serve.mjs [port]      (default 4173)
import { createServer } from "node:http";
import { readFileSync, statSync, existsSync } from "node:fs";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2",
  ".woff": "font/woff", ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".xml": "application/xml",
};
// vercel.json sources use "(.*)" groups only; every matching rule applies, a later rule wins on the same key.
const rules = config.headers.map((r) => ({ re: new RegExp("^" + r.source.replace(/\./g, "\\.").replace(/\(\\\.\*\)/g, "(.*)") + "$"), headers: r.headers }));

export function start(port = 4173) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(site, path));
    const headers = {};
    for (const r of rules) if (r.re.test(path)) for (const h of r.headers) headers[h.key] = h.value;
    // Vercel serves its Web Analytics script at this address in production; locally an empty script stands in,
    // so the pages load exactly as they do live, without counting anything.
    if (path === "/_vercel/insights/script.js") {
      res.writeHead(200, { ...headers, "Content-Type": "text/javascript; charset=utf-8", "Content-Length": 0 });
      return res.end();
    }
    if (!file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404, { ...headers, "Content-Type": "text/plain" });
      return res.end("not found");
    }
    const body = readFileSync(file);
    res.writeHead(200, { ...headers, "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Content-Length": body.length });
    res.end(req.method === "HEAD" ? undefined : body);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 4173;
  await start(port);
  console.log(`Serving site/ on http://127.0.0.1:${port}/ with the headers from vercel.json`);
}
