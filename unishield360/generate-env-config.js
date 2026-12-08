#!/usr/bin/env node
/*
 * generate-env-config.js
 * Reads ".env" (next to this file) and writes "env.config.js" exposing the
 * values to the browser as window.UNISHIELD_ENV. No external dependencies.
 *
 * Usage:  node generate-env-config.js
 *
 * Only the keys listed in ALLOWED are emitted, so accidental secrets in .env
 * are not leaked to the (public) browser config.
 */
const fs = require("fs");
const path = require("path");

const ALLOWED = [
  "MANAGER_HOST", "MANAGER_PORT", "ENROLL_PORT", "PROTOCOL",
  "OS_URL", "OS_USER", "OS_PASS", "MB_INDEX", "AGENT_NAME",
  "LS_HOST"
];

const dir = __dirname;
const envPath = path.join(dir, ".env");
const outPath = path.join(dir, "env.config.js");

if (!fs.existsSync(envPath)) {
  console.error("ERROR: .env not found at " + envPath);
  console.error("Copy .env.example to .env and fill in values.");
  process.exit(1);
}

const raw = fs.readFileSync(envPath, "utf8");
const env = {};
for (const line of raw.split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const eq = t.indexOf("=");
  if (eq < 0) continue;
  let key = t.slice(0, eq).trim();
  let val = t.slice(eq + 1).trim();
  // strip surrounding quotes
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  env[key] = val;
}

const out = {};
for (const k of ALLOWED) {
  if (Object.prototype.hasOwnProperty.call(env, k)) out[k] = env[k];
}

const js =
  "/* AUTO-GENERATED from .env — do not edit. Run: node generate-env-config.js */\n" +
  "window.UNISHIELD_ENV = " + JSON.stringify(out, null, 2) + ";\n";

fs.writeFileSync(outPath, js, "utf8");
console.log("Wrote " + outPath + " (" + Object.keys(out).length + " keys: " + Object.keys(out).join(", ") + ")");
