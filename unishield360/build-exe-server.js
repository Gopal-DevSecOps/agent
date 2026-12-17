#!/usr/bin/env node
/*
 * UniShield 360 - self-contained pre-configured .exe builder
 * ----------------------------------------------------------
 * The deploy page POSTs the already-generated PowerShell install script plus
 * the target package filename. This service compiles a single NSIS .exe that
 * contains BOTH:
 *   - the real installer binary (e.g. unishield-agent-4.14.7.exe)
 *   - the install.ps1 with all UI settings (manager, ports, protocol, agent
 *     name, groups, Logstash output) already baked in
 *
 * When run as Administrator on the target, the .exe extracts both files,
 * applies the installer silently with the baked settings, patches ossec.conf
 * and metricbeat.yml, and restarts the services. Nothing is downloaded at
 * install time (fully offline).
 *
 * Requirements:
 *   - Node.js >= 14
 *   - NSIS (makensis) on PATH   ->  Linux: apt-get install -y nsis
 *                                   Windows: install NSIS and add to PATH
 *
 * Run:
 *   node build-exe-server.js                 (listens on 0.0.0.0:8097)
 *   PORT=8097 DOWNLOADS_DIR=/path node build-exe-server.js
 *
 * Endpoint:
 *   POST /api/build-exe   { "script": "...", "name": "setup.exe", "package": "unishield-agent-4.14.7.exe" }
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
const BUILD_TIMEOUT_MS = 300000;
const DOWNLOADS_DIR = process.env.DOWNLOADS_DIR || path.join(__dirname, "downloads");

// Only one makensis build at a time (large installers can be memory heavy).
let BUILDING = false;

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

let MAKENSIS = findMakensis();

function getMakensis() {
  if (!MAKENSIS) MAKENSIS = findMakensis();
  return MAKENSIS;
}

function safeName(name) {
  const base = String(name || "UniShield360-Setup.exe").replace(/[^A-Za-z0-9._-]/g, "_");
  return /\.exe$/i.test(base) ? base : base + ".exe";
}

// Only allow a plain Windows installer filename that exists in DOWNLOADS_DIR.
function resolvePackage(pkg) {
  if (typeof pkg !== "string" || !pkg.trim()) return null;
  const base = path.basename(pkg.trim());
  if (!/^[A-Za-z0-9._+-]+\.(exe|msi)$/i.test(base)) return null;
  const full = path.join(DOWNLOADS_DIR, base);
  if (full !== path.join(DOWNLOADS_DIR, path.basename(full))) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  return { name: base, path: full };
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

// Turn the browser script into a self-contained one:
//  - drop the runtime download lines (installers come from the bundle)
//  - reference every embedded installer by absolute $PSScriptRoot path
//  - log everything to ProgramData and surface failures via exit code
// `pkgs` may be one package object or an array (combined = agent + Metricbeat).
function bundleScript(script, pkgs) {
  const list = (Array.isArray(pkgs) ? pkgs : (pkgs ? [pkgs] : [])).filter(function (p) { return p && p.name; });
  let s = script.replace(/^curl\.exe[^\r\n]*$/gm, "# installer provided by the bundle (no download needed)");

  for (const pkg of list) {
    const esc = pkg.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("\\.\\\\" + esc, "g");
    s = s.replace(re, function () { return '"$PSScriptRoot\\' + pkg.name + '"'; });
  }

  const pre = [
    "$ErrorActionPreference = 'Stop'",
    "$__u360Log = 'C:\\ProgramData\\Unishield360'",
    "New-Item -ItemType Directory -Path $__u360Log -Force | Out-Null",
    "try { Start-Transcript -Path (Join-Path $__u360Log 'install.log') -Append -Force | Out-Null } catch {}",
    "trap { try { Stop-Transcript | Out-Null } catch {}; Write-Host ('ERROR: ' + $_); exit 1 }",
    "Set-Location -LiteralPath $PSScriptRoot"
  ].concat(list.map(function (pkg) {
    return "if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot '" + pkg.name + "'))) { Write-Host 'ERROR: embedded installer missing: " + pkg.name + "'; exit 1 }";
  })).join("\r\n");

  const post = "\r\ntry { Stop-Transcript | Out-Null } catch {}\r\n";
  return pre + "\r\n" + s + post;
}

// NSIS `File` needs native backslash paths; a forward-slash path containing a
// space is silently rejected ("no files found"). Escape `$` for NSIS strings.
function nsiSourcePath(p) {
  return String(p).split("$").join("$$");
}

function buildNsi(outPath, scriptPath, pkgs) {
  const list = (Array.isArray(pkgs) ? pkgs : (pkgs ? [pkgs] : [])).filter(function (p) { return p && p.path && p.name; });
  const sp = nsiSourcePath(scriptPath);
  const op = outPath.replace(/\\/g, "/");
  const lines = [
    "SetCompressor zlib",
    "RequestExecutionLevel admin",
    "SilentInstall silent",
    'VIProductVersion "4.14.7.0"',
    'VIAddVersionKey "ProductName" "Unishield 360 Agent"',
    'VIAddVersionKey "CompanyName" "Unishield 360"',
    'VIAddVersionKey "FileDescription" "Unishield 360 pre-configured agent installer"',
    'VIAddVersionKey "FileVersion" "4.14.7.0"',
    'VIAddVersionKey "ProductVersion" "4.14.7.0"',
    'VIAddVersionKey "LegalCopyright" "Unishield 360"',
    'OutFile "' + op + '"',
    "Section",
    '  SetOutPath "$TEMP\\u360setup"'
  ];
  for (const pkg of list) {
    const pp = nsiSourcePath(pkg.path);
    lines.push('  File /oname=' + pkg.name + ' "' + pp + '"');
  }
  lines.push('  File /oname=u360install.ps1 "' + sp + '"');
  lines.push('  ExecWait \'powershell -NoProfile -ExecutionPolicy Bypass -File "$TEMP\\u360setup\\u360install.ps1"\' $0');
  lines.push('  StrCmp $0 0 u360_ok');
  lines.push('  MessageBox MB_ICONSTOP|MB_OK "Unishield 360 install failed (exit code $0).$\\r$\\nSee log: C:\\ProgramData\\Unishield360\\install.log"');
  lines.push('u360_ok:');
  lines.push('  SetOutPath "$TEMP"');
  lines.push('  RMDir /r "$TEMP\\u360setup"');
  lines.push("SectionEnd");
  lines.push("");
  return lines.join("\r\n");
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* ignore */ }
}

function handleBuild(req, res) {
  if (!MAKENSIS) MAKENSIS = findMakensis();
  if (!MAKENSIS) {
    return send(res, 503, "makensis not found on server. Install NSIS (apt-get install -y nsis) or set MAKENSIS.");
  }
  if (BUILDING) {
    return send(res, 503, "busy: another exe build is in progress, please retry in a moment");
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

    // Combined packages carry two installers (agent + Metricbeat): the page
    // sends them in `packages`; the single `package` field stays supported.
    const requested = Array.isArray(payload.packages) && payload.packages.length
      ? payload.packages
      : (payload.package ? [payload.package] : []);
    if (!requested.length || requested.length > 3) {
      return send(res, 400, "unknown or missing package (not found in downloads)");
    }
    const pkgs = [];
    const seen = new Set();
    for (const item of requested) {
      const pkg = resolvePackage(item);
      if (!pkg) return send(res, 400, "unknown or missing package (not found in downloads)");
      if (!seen.has(pkg.name)) { seen.add(pkg.name); pkgs.push(pkg); }
    }

    const outName = safeName(payload.name);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "u360-build-"));
    const scriptPath = path.join(dir, "u360install.ps1");
    const nsiPath = path.join(dir, "setup.nsi");
    const outPath = path.join(dir, "UniShield360-Setup.exe");

    try {
      // BOM so Windows PowerShell 5.1 reliably reads it as UTF-8.
      fs.writeFileSync(scriptPath, "\uFEFF" + bundleScript(script, pkgs), "utf8");
      fs.writeFileSync(nsiPath, buildNsi(outPath, scriptPath, pkgs), "utf8");
    } catch (e) {
      cleanup(dir);
      return send(res, 500, "write failed: " + e.message);
    }

    BUILDING = true;
    execFile(MAKENSIS, [nsiPath], { timeout: BUILD_TIMEOUT_MS }, function (e) {
      if (e || !fs.existsSync(outPath)) {
        BUILDING = false;
        cleanup(dir);
        return send(res, 500, "build failed: " + (e ? e.message : "no output"));
      }

      let stat;
      try { stat = fs.statSync(outPath); }
      catch (e2) { BUILDING = false; cleanup(dir); return send(res, 500, "read failed: " + e2.message); }

      res.writeHead(200, {
        "Content-Type": "application/vnd.microsoft.portable-executable",
        "Content-Disposition": 'attachment; filename="' + outName + '"',
        "Content-Length": stat.size,
        "Cache-Control": "no-store"
      });

      const stream = fs.createReadStream(outPath);
      stream.on("error", function () {
        try { res.destroy(); } catch (_) { /* ignore */ }
        cleanup(dir);
        BUILDING = false;
      });
      stream.on("close", function () {
        cleanup(dir);
        BUILDING = false;
      });
      stream.pipe(res);
    });
  });
}

const server = http.createServer(function (req, res) {
  const url = (req.url || "").split("?")[0];
  if (req.method === "GET" && (url === "/health" || url === "/api/build-exe/health")) {
    return send(res, 200, JSON.stringify({ ok: true, makensis: MAKENSIS || null, downloads: DOWNLOADS_DIR, busy: BUILDING }));
  }
  if (req.method === "POST" && (url === "/api/build-exe" || url === "/build-exe")) {
    return handleBuild(req, res);
  }
  send(res, 404, "not found");
});

if (require.main === module) {
  server.listen(PORT, HOST, function () {
    console.log("UniShield 360 build-exe server listening on http://" + HOST + ":" + PORT);
    console.log("makensis: " + (MAKENSIS || "NOT FOUND (install NSIS: apt-get install -y nsis)"));
    console.log("downloads: " + DOWNLOADS_DIR);
  });
}

module.exports = {
  bundleScript: bundleScript,
  buildNsi: buildNsi,
  resolvePackage: resolvePackage,
  handleBuild: handleBuild,
  getMakensis: getMakensis
};
