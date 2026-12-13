# Security findings

Hardcoded secrets found while testing (issue ids refer to `ISSUES.md` §3).
These are **action items** — they need rotation outside this repository; code
changes alone do not undo the exposure.

---

## 1. OpenSearch admin password in plain text

**Where**

| Location | Detail |
|----------|--------|
| `note.txt` (workspace root, untracked) | `https://100.124.11.107:9200`, `User: admin`, `password: …` |
| `html/u360/assets/index-pPwWs_v8.js` (committed bundle) | Basic auth `admin:<password>` used for the `/es` proxy |
| `html/u360/assets/index-dbIwYd67.js` (legacy SOC v2 bundle) | same pattern |
| `unishield-metric-agent_*.deb`, `unishield-agent-combined_*_arm64.deb` | `output.elasticsearch` username/password in `metricbeat.yml` |
| `deploy-agent.html.bak-*` / `index-pPwWs_v8.js.bak*` (~35 files) | old copies with the same values |

**Why it matters:** the SOC console bundle is served to browsers, so anyone who
can open the page can read the indexer password and talk to OpenSearch directly.
Packages carry the secret to every installed host.

**Fix / recommendation**

1. **Rotate** the OpenSearch admin credential now; treat it as burned.
2. Remove `note.txt` from the deploy host (it is untracked, but present).
3. Move console auth behind the reverse proxy (server-side session / per-user
   API keys) and rebuild the bundle without embedded credentials.
4. Rebuild the affected `.deb` files with the Logstash-only template
   (`packaging/metricbeat/metricbeat.yml`, no `username`/`password`).
5. Delete the `.bak`/`.broken` files that still contain the old values.

## 2. Chat API key in the bundle

`X-API-Key: u360-analyst-dev-key` is embedded in `index-pPwWs_v8.js` for
`POST /chat`. Rotate it and issue per-user keys through the proxy.

## 3. TLS verification disabled

- generated install commands use `curl -k`;
- `metricbeat.yml` uses `ssl.verification_mode: none`.

**Reason (not a bug):** the portal and Logstash use self-signed certificates.
It is documented in AGENTS.md. If the environment ever gets a trusted
certificate (or a pinned fingerprint), remove `-k` and set
`ssl.verification_mode: certificate`.

## 4. What is already fixed

- The combined **amd64 DEB** rebuilt on 2026-12-13 no longer contains any
  credential and outputs to Logstash (`docs/packaging-fixes.md` §2).
- The deploy page no longer has hidden OpenSearch credential fields; the
  generator emits a Logstash-only block (`docs/deploy-agent-script-fixes.md` §10).

## 5. What remains open

| Item | Status |
|------|--------|
| Rotate indexer admin password | ❌ needed |
| Rotate `X-API-Key: u360-analyst-dev-key` | ❌ needed |
| Rebuild `unishield-metric-agent_*.deb` (7.10.2 / 8.10.4) | ❌ needed |
| Rebuild `unishield-agent-combined_*_arm64.deb` | ✅ done (2026-12-13, no creds, Logstash) |
| Upload rebuilt packages to the portal (it still serves old files) | ❌ needed (ISSUES #31) |
| Remove `note.txt` + `.bak`/`.broken` files | ❌ needed |
