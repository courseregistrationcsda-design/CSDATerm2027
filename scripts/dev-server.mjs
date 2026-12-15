/**
 * scripts/dev-server.mjs — local live-preview server for the CSDA 2027 app.
 *
 * Serves the real index.html (and other static files) from the repo root,
 * handles POST /api/enroll by importing the REAL api/enroll.js handler, and
 * stubs POST /api/pool. Injects a tiny live-reload script so the browser
 * refreshes automatically whenever a source file changes — giving real-time
 * visibility of edits without waiting for a Vercel deploy.
 *
 * Binds to 0.0.0.0 so the platform live-preview proxy can reach it.
 * Emails run in dry-run by default locally (no SMTP creds) — see lib/email.js.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import enrollHandler from "../api/enroll.js";
import terminalHandler from "../api/submit-to-terminal.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

/** Live-reload polling script injected into served HTML. */
const RELOAD_SCRIPT = `
<script>
(function(){
  var last=null;
  function poll(){
    fetch('/__live', {cache:'no-store'}).then(function(r){return r.text();}).then(function(v){
      if(v!==last){ last=v; location.reload(); }
    }).catch(function(){});
  }
  poll(); setInterval(poll, 1500);
})();
</script>`;

/** Compute a version token from the source files we care about. */
function versionToken() {
  const files = ["index.html", "api/enroll.js", "lib/quote.js", "lib/templates.js", "lib/email.js", "lib/phase.js", "data/program.js"];
  let s = "";
  for (const f of files) {
    try {
      const st = fs.statSync(path.join(ROOT, f));
      s += f + ":" + st.mtimeMs + ":" + st.size + ";";
    } catch { /* skip missing */ }
  }
  return s;
}

/** Mock (req, res) pair so the real api/enroll.js handler can run unmodified. */
function mockRes() {
  const r = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(b) { this.body = b; return this; },
  };
  return r;
}

function send(res, code, body, headers = {}) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
    req.on("error", () => resolve(""));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pathname = decodeURIComponent(url.pathname);

  // --- Live reload version endpoint ---
  if (pathname === "/__live") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    res.end(versionToken());
    return;
  }

  // --- API: enroll (real handler) ---
  if (pathname === "/api/enroll" && req.method === "POST") {
    let raw = await readBody(req);
    let bodyObj = {};
    try { bodyObj = raw ? JSON.parse(raw) : {}; } catch { return send(res, 400, { ok: false, error: "Invalid JSON body." }); }
    const mr = mockRes();
    await enrollHandler({ method: "POST", body: bodyObj }, mr);
    return send(res, mr.statusCode, mr.body);
  }

  // --- API: pool (stub — acknowledge, minting a reference like the real fn) ---
  if (pathname === "/api/pool" && req.method === "POST") {
    await readBody(req);
    const ts = Date.now().toString(36).toUpperCase().slice(-6);
    const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
    return send(res, 200, { ok: true, reference: `CSDA-2027-${ts}${rand}` });
  }

  // --- API: submit-to-terminal (real handler) ---
  if (pathname === "/api/submit-to-terminal" && req.method === "POST") {
    let raw = await readBody(req);
    let bodyObj = {};
    try { bodyObj = raw ? JSON.parse(raw) : {}; } catch { return send(res, 400, { ok: false, error: "Invalid JSON body." }); }
    const mr = mockRes();
    await terminalHandler({ method: "POST", body: bodyObj }, mr);
    return send(res, mr.statusCode, mr.body);
  }

  // --- Static files ---
  let rel = pathname === "/" ? "/index.html" : pathname;
  // Prevent path traversal
  let filePath = path.normalize(path.join(ROOT, rel));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      // SPA fallback: unknown paths serve index.html
      if (pathname !== "/index.html") {
        return fs.readFile(path.join(ROOT, "index.html"), (e2, d2) => {
          if (e2) { res.writeHead(404); res.end("Not found"); return; }
          const html = d2.toString();
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(html.replace("</body>", RELOAD_SCRIPT + "</body>"));
        });
      }
      res.writeHead(404); res.end("Not found"); return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isHtml = ext === ".html";
    if (isHtml) {
      const html = data.toString();
      res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
      res.end(html.replace("</body>", RELOAD_SCRIPT + "</body>"));
    } else {
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(data);
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`CSDA dev preview → http://0.0.0.0:${PORT}/  (live-reload on)`);
  console.log(`Email env: EMAIL_DRY_RUN=${process.env.EMAIL_DRY_RUN ?? "(unset → dry-run)"}`);
});
