#!/usr/bin/env node
/*
 * UniShield 360 - agent deploy portal server
 * ------------------------------------------
 * Zero-dependency static file server for the "unishield360" folder (deploy page,
 * env.config.js and the downloads/ installers).
 *
 * Usage:
 *   npm start                     -> http(s)://0.0.0.0:3096
 *   PORT=3096 npm start           -> same, explicit port
 *   HTTPS_KEY=... HTTPS_CERT=...  -> use your own certificate
 *
 * HTTPS:
 *   If a key + certificate are found (in unishield360/certs/server.key and
 *   server.crt, or via HTTPS_KEY / HTTPS_CERT), the server runs over HTTPS.
 *   When they are missing and `openssl` is available, a self-signed
 *   certificate for CERT_IP (default 100.124.11.107) is generated on first
 *   start so "https://<ip>:3096" works out of the box. Otherwise it falls
 *   back to plain HTTP.
 *
 * Exe builder proxy:
 *   POST /api/build-exe is forwarded to the separate build-exe server
 *   (default 127.0.0.1:8097) so the "Download pre-configured installer"
 *   button works when that service is running. If it is not reachable the
 *   page falls back to downloading the setup script.
 */

"use strict";

const http = require("http");
const https = require("https");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const PORT = parseInt(process.env.PORT, 10) || 3096;
const HOST = process.env.HOST || "0.0.0.0";

const ROOT = path.join(__dirname, "unishield360");
const INDEX_FILE = "deploy-agent.html";

const CERT_DIR = path.join(ROOT, "certs");
const CERT_KEY = process.env.HTTPS_KEY || path.join(CERT_DIR, "server.key");
const CERT_CRT = process.env.HTTPS_CERT || path.join(CERT_DIR, "server.crt");
const CERT_IP = process.env.CERT_IP || process.env.SERVER_IP || "100.124.11.107";

const BUILD_API_HOST = process.env.BUILD_API_HOST || "127.0.0.1";
const BUILD_API_PORT = parseInt(process.env.BUILD_API_PORT, 10) || 8097;

// Load the exe builder in-process so the portal needs no separate :8097 service.
let builder = null;
try {
  builder = require("./unishield360/build-exe-server.js");
} catch (e) {
  console.warn("exe builder could not be loaded: " + e.message);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".exe": "application/octet-stream",
  ".msi": "application/octet-stream",
  ".msix": "application/octet-stream",
  ".deb": "application/octet-stream",
  ".rpm": "application/octet-stream",
  ".pkg": "application/octet-stream",
  ".wpk": "application/octet-stream"
};

function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
}

// Generate a self-signed certificate for the given IP (SAN=IP) if missing.
function ensureCertificate() {
  if (fs.existsSync(CERT_KEY) && fs.existsSync(CERT_CRT)) return true;

  try {
    fs.mkdirSync(CERT_DIR, { recursive: true });
  } catch (_) { /* ignore */ }

  const args = [
    "req", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "825",
    "-keyout", CERT_KEY,
    "-out", CERT_CRT,
    "-subj", "/CN=" + CERT_IP,
    "-addext", "subjectAltName=IP:" + CERT_IP
  ];
  try {
    const r = spawnSync("openssl", args, { stdio: "ignore" });
    if (r.status === 0 && fs.existsSync(CERT_KEY) && fs.existsSync(CERT_CRT)) {
      console.log("Generated self-signed certificate for IP " + CERT_IP);
      return true;
    }
  } catch (_) { /* openssl not available */ }
  return false;
}

// Forward the exe-builder API to the separate build-exe server. `upstreamPath`
// lets the page live under a sub-folder while still hitting the builder's
// canonical "/api/build-exe" route.
function proxyBuildApi(req, res, upstreamPath) {
  const options = {
    host: BUILD_API_HOST,
    port: BUILD_API_PORT,
    method: req.method,
    path: upstreamPath || req.url,
    headers: Object.assign({}, req.headers, { host: BUILD_API_HOST + ":" + BUILD_API_PORT })
  };
  const upstream = http.request(options, function (up) {
    res.writeHead(up.statusCode || 502, up.headers);
    up.pipe(res);
  });
  upstream.on("error", function () {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("build-exe server unreachable at " + BUILD_API_HOST + ":" + BUILD_API_PORT);
  });
  req.pipe(upstream);
}

function sendError(res, code, msg) {
  res.writeHead(code, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(msg);
}

// ---- Dynamic one-shot installer: GET /install.sh?manager=...&pkg=...&fim=... ----
// (and the Windows equivalent: GET /install.ps1?manager=...&pkg=...&fim=...)
const INSTALL_TEMPLATE = path.join(ROOT, "install.sh.template");
const INSTALL_PS1_TEMPLATE = path.join(ROOT, "install.ps1.template");
// Metricbeat 8.10.4 packages are withheld pending Elastic License 2.0 / SSPL
// review, so only 7.10.2 (Apache-2.0) variants are offered.
const INSTALL_PKGS = ["agent", "metricbeat-7102", "combined-7102"];

function shSingleQuote(v) {
  return "'" + String(v).replace(/'/g, "'\\''") + "'";
}

function psSingleQuote(v) {
  return "'" + String(v).replace(/'/g, "''") + "'";
}

// Shared query validation for /install.sh and /install.ps1.
function parseInstallParams(req) {
  const q = new URL(req.url, "http://localhost").searchParams;
  const bad = (msg) => ({ error: msg, status: 400 });
  const pick = (name, def, re, maxLen) => {
    let v = (q.get(name) || "").trim();
    if (!v) return def;
    if ((maxLen && v.length > maxLen) || (re && !re.test(v))) return undefined;
    return v;
  };

  const manager = pick("manager", "100.110.74.122", /^[A-Za-z0-9._:-]{1,255}$/, 255);
  if (manager === undefined) return bad("Invalid manager");
  const mport = pick("mport", "1514", /^\d{1,5}$/, 5);
  if (mport === undefined) return bad("Invalid mport");
  const proto = pick("proto", "tcp", /^(tcp|udp)$/, 3);
  if (proto === undefined) return bad("Invalid proto");
  const eport = pick("eport", "1515", /^\d{1,5}$/, 5);
  if (eport === undefined) return bad("Invalid eport");
  const name = pick("name", "", /^[A-Za-z0-9 ._-]{0,255}$/, 255);
  if (name === undefined) return bad("Invalid name");
  const group = pick("group", "default", /^[A-Za-z0-9._-]{1,64}$/, 64);
  if (group === undefined) return bad("Invalid group");
  const ls = pick("ls", manager + ":5044", /^[A-Za-z0-9._:\[\]-]{1,255}$/, 255);
  if (ls === undefined) return bad("Invalid ls");
  const pkg = pick("pkg", "combined-7102", null, 32);
  if (INSTALL_PKGS.indexOf(pkg) === -1) return bad("Invalid pkg");
  const audit = pick("audit", "1", /^(0|1)$/, 1);
  if (audit === undefined) return bad("Invalid audit");

  const fimRaw = (q.get("fim") || "").trim();
  const fimDirs = [];
  if (fimRaw) {
    for (const part of fimRaw.split(",")) {
      const d = part.trim();
      if (!d) continue;
      if (d.length > 512 || !/^[A-Za-z0-9 ._\/\\:-]+$/.test(d)) return bad("Invalid fim directory: " + d);
      fimDirs.push(d);
    }
  }

  return { manager, mport, proto, eport, name, group, ls, pkg, audit, fimDirs };
}

function renderInstallTemplate(req, pathname, templatePath, scriptName, quoteFn, mapFn) {
  const params = parseInstallParams(req);
  if (params.error) return params;

  const scheme = req.socket && req.socket.encrypted ? "https" : "http";
  const host = req.headers.host || "localhost";
  const prefix = pathname.slice(0, pathname.length - scriptName.length);
  const downloadsBase = scheme + "://" + host + prefix + "downloads";

  const map = mapFn(params, downloadsBase, quoteFn);

  let tpl;
  try {
    tpl = fs.readFileSync(templatePath, "utf8");
  } catch (e) {
    return { error: "Install template missing", status: 500 };
  }
  let body = tpl.replace(/__([A-Z_]+)__/g, (m, k) => (k in map ? map[k] : m));
  if (scriptName.endsWith(".sh")) {
    // CRLF in a checkout/portal copy breaks bash (`set: pipefail: invalid option name`).
    body = body.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  }
  return { body: body };
}

function buildInstallScript(req, pathname) {
  return renderInstallTemplate(req, pathname, INSTALL_TEMPLATE, "install.sh", shSingleQuote,
    (p, downloadsBase, quote) => ({
      MANAGER: quote(p.manager),
      MPORT: quote(p.mport),
      PROTO: quote(p.proto),
      EPORT: quote(p.eport),
      AGENT_NAME: quote(p.name),
      GROUP: quote(p.group),
      LS_HOST: p.ls,
      PKG: quote(p.pkg),
      AUDIT: quote(p.audit),
      DOWNLOADS_BASE: quote(downloadsBase),
      FIM_DIRS: p.fimDirs.map(quote).join(" ")
    }));
}

function buildInstallPs1Script(req, pathname) {
  return renderInstallTemplate(req, pathname, INSTALL_PS1_TEMPLATE, "install.ps1", psSingleQuote,
    (p, downloadsBase, quote) => ({
      MANAGER: quote(p.manager),
      MPORT: quote(p.mport),
      PROTO: quote(p.proto),
      EPORT: quote(p.eport),
      AGENT_NAME: quote(p.name),
      GROUP: quote(p.group),
      LS_HOST: quote(p.ls),
      PKG: quote(p.pkg),
      DOWNLOADS_BASE: quote(downloadsBase),
      FIM_DIRS: p.fimDirs.map(quote).join(", ")
    }));
}

function serveFile(req, res, filePath) {
  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (_) {
    return sendError(res, 404, "Not found");
  }
  if (stat.isDirectory()) { filePath = path.join(filePath, INDEX_FILE); try { stat = fs.statSync(filePath); } catch (_) { return sendError(res, 404, "Not found"); } }

  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    "Content-Type": mimeFor(filePath),
    "Accept-Ranges": "bytes",
    "Cache-Control": (ext === ".html" || ext === ".js" || ext === ".json")
      ? "no-store"
      : "public, max-age=3600"
  };

  const range = req.headers.range;
  if (range && /^bytes=/.test(range)) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    let start = m && m[1] !== "" ? parseInt(m[1], 10) : 0;
    let end = m && m[2] !== "" ? parseInt(m[2], 10) : stat.size - 1;
    if (isNaN(start) || isNaN(end) || start > end || start >= stat.size) {
      res.writeHead(416, { "Content-Range": "bytes */" + stat.size });
      return res.end();
    }
    end = Math.min(end, stat.size - 1);
    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + stat.size;
    headers["Content-Length"] = end - start + 1;
    res.writeHead(206, headers);
    if (req.method === "HEAD") return res.end();
    return fs.createReadStream(filePath, { start: start, end: end }).pipe(res);
  }

  headers["Content-Length"] = stat.size;
  res.writeHead(200, headers);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(filePath).pipe(res);
}

function handleRequest(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch (_) {
    return sendError(res, 400, "Bad request");
  }

  if (pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    const mk = builder && builder.getMakensis ? builder.getMakensis() : null;
    return res.end(JSON.stringify({ ok: true, ts: Date.now(), makensis: mk, builderInProcess: !!builder }));
  }

  // Dynamic one-shot Linux installer (one-liner on the deploy page):
  //   curl -k -o u360-install.sh 'https://<host>:3096/install.sh?manager=...' && sudo bash u360-install.sh
  if (pathname.endsWith("/install.sh")) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendError(res, 405, "Method not allowed");
    }
    const r = buildInstallScript(req, pathname);
    if (r.error) return sendError(res, r.status || 400, r.error);
    res.writeHead(200, {
      "Content-Type": "text/x-shellscript; charset=utf-8",
      "Content-Disposition": 'inline; filename="u360-install.sh"',
      "Cache-Control": "no-store",
      "Content-Length": Buffer.byteLength(r.body)
    });
    if (req.method === "HEAD") return res.end();
    return res.end(r.body);
  }

  // Dynamic one-shot Windows installer (one-liner on the deploy page):
  //   powershell -NoProfile -ExecutionPolicy Bypass -Command "curl.exe -sk -o u360-install.ps1 'https://<host>:3096/install.ps1?...'; .\u360-install.ps1"
  if (pathname.endsWith("/install.ps1")) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendError(res, 405, "Method not allowed");
    }
    const r = buildInstallPs1Script(req, pathname);
    if (r.error) return sendError(res, r.status || 400, r.error);
    res.writeHead(200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'inline; filename="u360-install.ps1"',
      "Cache-Control": "no-store",
      "Content-Length": Buffer.byteLength(r.body)
    });
    if (req.method === "HEAD") return res.end();
    return res.end(r.body);
  }

  // Match "/api/build-exe" even when the page is served from a sub-folder
  // (e.g. "/unishield360/api/build-exe") and normalize it for the builder.
  const buildIdx = pathname.indexOf("/api/build-exe");
  if (buildIdx !== -1) {
    if (builder && typeof builder.handleBuild === "function") {
      if (req.method === "POST") return builder.handleBuild(req, res);
      if (req.method === "GET" && /\/health$/.test(pathname)) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        return res.end(JSON.stringify({ ok: true, makensis: builder.getMakensis(), inProcess: true }));
      }
      return sendError(res, 405, "Method not allowed");
    }
    return proxyBuildApi(req, res, pathname.slice(buildIdx));
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendError(res, 405, "Method not allowed");
  }

  // Metricbeat 8.10.4 artifacts (Elastic License 2.0 / SSPL) are not
  // distributed until license review clears; refuse direct downloads too.
  if (/\/downloads\/.*(8\.10\.4|8104)/i.test(pathname)) {
    return sendError(res, 404, "Not found (license review pending)");
  }

  const rel = pathname === "/" ? "/" + INDEX_FILE : pathname;
  const resolved = path.normalize(path.join(ROOT, rel));

  // Prevent path traversal outside ROOT.
  if (resolved !== ROOT && resolved.indexOf(ROOT + path.sep) !== 0) {
    return sendError(res, 403, "Forbidden");
  }

  serveFile(req, res, resolved);
}

function start() {
  const useTls = ensureCertificate();
  let server;
  let scheme;

  if (useTls) {
    try {
      const opts = { key: fs.readFileSync(CERT_KEY), cert: fs.readFileSync(CERT_CRT) };
      server = https.createServer(opts, handleRequest);
      scheme = "https";
    } catch (e) {
      console.warn("TLS setup failed (" + e.message + "), falling back to HTTP.");
    }
  }
  if (!server) {
    server = http.createServer(handleRequest);
    scheme = "http";
  }

  server.listen(PORT, HOST, function () {
    console.log("UniShield 360 portal listening on " + scheme + "://" + HOST + ":" + PORT);
    console.log("Serving root: " + ROOT);
    console.log("Deploy page:   " + scheme + "://<server>:" + PORT + "/" + INDEX_FILE);
    console.log("Exe builder:   proxied /api/build-exe -> " + BUILD_API_HOST + ":" + BUILD_API_PORT);
    if (HOST === "0.0.0.0") {
      const ifaces = os.networkInterfaces();
      for (const name of Object.keys(ifaces)) {
        for (const info of ifaces[name] || []) {
          if (info.family === "IPv4" && !info.internal) {
            console.log("  -> " + scheme + "://" + info.address + ":" + PORT + "/" + INDEX_FILE);
          }
        }
      }
    }
  });
}

start();
