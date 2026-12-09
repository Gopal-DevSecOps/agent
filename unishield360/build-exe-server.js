#!/usr/bin/env node
/*
 * UniShield 360 - pre-configured .exe builder
 * -------------------------------------------
 * The deploy page POSTs the already-generated PowerShell install script to
 * this service; the service wraps it in a small self-extracting NSIS .exe
 * (runs as Administrator, executes the embedded install.ps1, then removes
 * itself). No secrets are needed here, the browser sends the final script.
 *
 * Requirements:
 *   - Node.js >= 14
 *   - NSIS (makensis) on PATH   ->  Linux: apt-get install -y nsis
 *                                   Windows: install NSIS and add to PATH
 *
 * Run:
 *   node build-exe-server.js          (listens on 0.0.0.0:8097)
 *   PORT=8097 node build-exe-server.js
 *
 * nginx (same origin as the deploy page) - proxy the API:
 *   location /api/build-exe {
 *       proxy_pass http://127.0.0.1:8097;
 *       proxy_read_timeout 180s;
 *       client_max_body_size 512k;
 *   }
 *
 * Endpoint:
 *   POST /api/build-exe   { "script": "<powershell>", "name": "setup.exe" }
 *   GET  /health          -> { ok, makensis }
 */

"use strict";

const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync, execFile } = require("child_process");

const PORT = parseInt(process.env.PORT, 10) || 8097;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY = 512 * 1024;
const BUILD_TIMEOUT_MS = 120000;

function findMakensis() {
  const candidates = [
    process.env.MAKENSIS,
    "makensis",
    "/usr/bin/makensis",
    "/usr/local/bin/makensis",
    "C:\\Program Files (x86)\\NSIS\\makensis.exe",
    "C:\\Program Files\\NSIS\\makensis.exe"
  ].filter(Boolean);
  for (const exe of candidates) {
    try {
      const r = spawnSync(exe, ["-VERSION"], { stdio: "ignore" });
      if (r.status === 0) return exe;
    } catch (_) { /* not found, try next */ }
  }
  return null;
}

const MAKENSIS = findMakensis();

function safeName(name) {
  const base = String(name || "UniShield360-Setup.exe").replace(/[^A-Za-z0-9._-]/g, "_");
  return /\.exe$/i.test(base) ? base : base + ".exe";
}

function send(res, code, body, headers) {
  res.writeHead(code, Object.assign({ "Content-Type": "text/plain; charset=utf-8" }, headers || {}));
  res.end(body);
}

function readBody(req, cb) {
  let size = 0;
  const chunks = [];
  req.on("data", function (c) {
    size += c.length;
    if (size > MAX_BODY) { req.destroy(); cb(new Error("payload too large")); return; }
    chunks.push(c);
  });
  req.on("end", function () { cb(null, Buffer.concat(chunks).toString("utf8")); });
  req.on("error", cb);
}

function buildNsi(dir, scriptPath, outPath) {
  // Forward slashes keep makensis happy on both Linux and Windows.
  const sp = scriptPath.replace(/\\/g, "/");
  const op = outPath.replace(/\\/g, "/");
  return [
    "SetCompressor /SOLID lzma",
    "RequestExecutionLevel admin",
    "SilentInstall silent",
    'OutFile "' + op + '"',
    "Section",
    '  SetOutPath "$TEMP\\u360setup"',
    '  File /oname=u360install.ps1 "' + sp + '"',
    '  ExecWait \'powershell -NoProfile -ExecutionPolicy Bypass -File "$TEMP\\u360setup\\u360install.ps1"\'',
    '  SetOutPath "$TEMP"',
    '  RMDir /r "$TEMP\\u360setup"',
    "SectionEnd",
    ""
  ].join("\r\n");
}

function handleBuild(req, res) {
  if (!MAKENSIS) {
    return send(res, 503, "makensis not found on server. Install NSIS (apt-get install -y nsis) or set MAKENSIS.");
  }
  readBody(req, function (err, raw) {
    if (err) return send(res, 413, err.message);
    let payload;
    try { payload = JSON.parse(raw); } catch (_) { return send(res, 400, "invalid JSON"); }
    const script = payload && payload.script;
    if (typeof script !== "string" || !script.trim()) return send(res, 400, "missing script");
    if (script.length > 300 * 1024) return send(res, 413, "script too large");
    // Basic guard: only allow the install scripts this page produces.
    if (!/\$ErrorActionPreference|curl(\.exe)?\s+-[sk]/i.test(script)) {
      return send(res, 400, "unexpected script content");
    }

    const outName = safeName(payload.name);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "u360-build-"));
    const scriptPath = path.join(dir, "u360install.ps1");
    const nsiPath = path.join(dir, "setup.nsi");
    const outPath = path.join(dir, "UniShield360-Setup.exe");

    try {
      // BOM so Windows PowerShell 5.1 reliably reads it as UTF-8.
      fs.writeFileSync(scriptPath, "\uFEFF" + script, "utf8");
      fs.writeFileSync(nsiPath, buildNsi(dir, scriptPath, outPath), "utf8");
    } catch (e) {
      cleanup(dir);
      return send(res, 500, "write failed: " + e.message);
    }

    execFile(MAKENSIS, [nsiPath], { timeout: BUILD_TIMEOUT_MS }, function (e) {
      if (e || !fs.existsSync(outPath)) {
        cleanup(dir);
        return send(res, 500, "build failed: " + (e ? e.message : "no output"));
      }
      let data;
      try { data = fs.readFileSync(outPath); }
      catch (e2) { cleanup(dir); return send(res, 500, "read failed: " + e2.message); }
      res.writeHead(200, {
        "Content-Type": "application/vnd.microsoft.portable-executable",
        "Content-Disposition": 'attachment; filename="' + outName + '"',
        "Content-Length": data.length,
        "Cache-Control": "no-store"
      });
      res.end(data);
      cleanup(dir);
    });
  });
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
}

const server = http.createServer(function (req, res) {
  const url = (req.url || "").split("?")[0];
  if (req.method === "GET" && (url === "/health" || url === "/api/build-exe/health")) {
    return send(res, 200, JSON.stringify({ ok: true, makensis: MAKENSIS || null }));
  }
  if (req.method === "POST" && (url === "/api/build-exe" || url === "/build-exe")) {
    return handleBuild(req, res);
  }
  send(res, 404, "not found");
});

server.listen(PORT, HOST, function () {
  console.log("UniShield 360 build-exe server listening on http://" + HOST + ":" + PORT);
  console.log("makensis: " + (MAKENSIS || "NOT FOUND (install NSIS: apt-get install -y nsis)"));
});
