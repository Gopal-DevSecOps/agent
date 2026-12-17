# ISSUES.md — Master issue register (all known issues)

> Single source of truth for every issue found while building/deploying/testing
> the UniShield360 agent packages and the deploy portal. Each row has the
> **symptom**, **root cause (reason)**, **fix** and **current status**.
>
> Related docs:
> - [`AGENTS.md`](./AGENTS.md) — build/runtime rules + the original issue catalogue (§4)
> - [`TESTING.md`](./TESTING.md) — live test tracker (matrix + per-test results)
> - [`docs/`](./docs/) — detailed reports (Ubuntu test, script fixes, packaging, security)

**Status legend:** ✅ Fixed & verified · 🟡 Fixed, needs re-test · ⚠️ Mitigated · ❌ Open · ℹ️ Note

Last updated: 2026-12-15 (fix round: rebuilt combined DEB from official Wazuh 4.14.7 (glibc 2.6) → Ubuntu 22.04 + Debian 12 now PASS; RPM rebuilt with `Requires: /usr/bin/ps`; SLES zypper `--no-gpg-checks` PASS; standalone metric DEBs creds-free; deploy-page script hardening)

---

## 1. Package / runtime issues (RPM + DEB)

| # | Sev | Platform | Symptom | Root cause (reason) | Fix | Status |
|---|-----|----------|---------|---------------------|-----|--------|
| 1 | Critical | RPM | `systemctl: command not found`, services never start | bare `rockylinux:9` image has no systemd — this is a *test-env* rule, not a package bug | systemd image + `--privileged --cgroupns=host` (AGENTS.md §3) | ✅ (test env) |
| 2 | Critical | RPM | `ERROR (1226): Error reading XML file 'etc/ossec.conf'`; agent won't start | rebuilt RPM installed `/var/ossec` as `root:root`; the `wazuh` user cannot read it. RPM ownership lives in the header, not the cpio payload | per-path `%attr(mode,user,group)` generated from `rpm -qp --dump` in `packaging/build-rpm.sh` | ✅ (Rocky test) |
| 3 | High | RPM | `wazuh-control` hangs, duplicate `wazuh-execd` | `procps-ng` (`ps`) missing — `wazuh-control` depends on it | `Requires: procps-ng` in the spec | ✅ |
| 4 | High | RPM | Metricbeat cannot write its data dir | unit uses `--path.data /var/lib/metricbeat` but the RPM did not ship it | ship `%attr(0755,root,root) %dir /var/lib/metricbeat` | ✅ |
| 5 | High | RPM | Metricbeat logs `connect: connection refused` to `https://…:9200` | packaged `metricbeat.yml` shipped `output.elasticsearch` + hardcoded creds; the intended target is Logstash | template switched to `output.logstash:5044`, no secrets (`packaging/metricbeat/metricbeat.yml`) | ✅ (RPM) / see #10 (DEB) |
| 6 | Medium | RPM | systemd kills the service at 45 s while `wazuh-control` waits up to 60 s | `TimeoutSec=45` < `MAX_ITERATION=60` | `TimeoutSec=90` | ✅ |
| 7 | Medium | RPM | `rpm -ihv` fails on missing deps / reinstall | `rpm -i` does not resolve deps/obsoletes | generated scripts use `dnf install -y ./pkg.rpm` | ✅ |
| 8 | Low | Portal | hardcoded admin credential in `html/test.html` | secret committed | removed / use placeholder; rotate credential | ✅ |
| 9 | **Critical** | **DEB** | After `install`, **`wazuh-agent` was `disabled` + `inactive`** — agent only started manually | the upstream Wazuh `postinst` only **restarts** the agent on an *upgrade* (`if [ ! -z "$2" ]` + `wazuh.restart` marker); on a fresh install it never enables/starts the unit. The combined deb appended a Metricbeat enable block but no Wazuh one | `packaging/build-combined-deb.js` now injects an `enable + start wazuh-agent` block **before the script's final `exit 0`** (appending after `exit 0` is unreachable — this was the first, wrong attempt) | ✅ verified (Ubuntu 24.04) |
| 10 | **Critical** | **DEB** | Metricbeat tried `https://100.110.74.122:9200` (refused) instead of Logstash; **hardcoded admin password inside the shipped `metricbeat.yml`** | the DEB builder reused the `unishield-metric-agent` base `.deb`, whose config still had `output.elasticsearch` + `username/password`. The Logstash fix had only been applied to the RPM path | `packaging/build-combined-deb.js` now **injects `packaging/metricbeat/metricbeat.yml`** (Logstash output, no credentials) into the combined `.deb`; self-verify prints `output: logstash \| creds: none` | ✅ verified (Logstash connected, 149 docs) |
| 11 | High | DEB | Fresh Ubuntu: `dpkg -i` leaves the package unconfigured | `dpkg -i` does not resolve dependencies (`lsb-release` was missing). AGENTS.md only mandated `dnf` for RPM; the DEB path still used `dpkg -i` | generated install scripts (agent, combined, metricbeat) now use `sudo apt-get install -y ./pkg.deb` | ✅ |
| 12 | Medium | Build host | `build-combined-deb.js` crashed / `zstd ... No space left on device` | Node 22.14 has **no** `zlib.zstdCompressSync`; the fallback piped 30–60 MB through a Windows pipe which failed | builder falls back to the `zstd` CLI using **file-to-file** (-o) instead of stdout piping | ✅ |
| 13 | ℹ️ Note | Test env | `Duplicate agent name: ubuntu24-agent` → enrollment rejected | the manager still had the previous test's agent with the same name | use a unique `WAZUH_AGENT_NAME` / hostname per test, or delete the old agent on the manager | ℹ️ test rule |
| 14 | ℹ️ Note | Test env | `systemctl` unavailable | plain `ubuntu:24.04` has no init | use a systemd image (`jrei/systemd-ubuntu:24.04`) + privileged run | ℹ️ test rule |
| 15 | ✅ Fixed | DEB arm64 | `unishield-agent-combined_..._arm64.deb` shipped the *old* config + postinst | it was built before fixes #9/#10; no arm64 `wazuh-agent`/`metricbeat-oss` inputs were on hand | rebuilt with `build-combined-deb.js --arch arm64` (arm64 agent + `--mb-archdeb metricbeat-oss-7.10.2-arm64.deb`); verified on Ubuntu 24.04 arm64 under QEMU (agent `060`, 762 metric / 281 alert docs) | ✅ verified (Ubuntu 24.04 ARM64) |
| 16 | ✅ Fixed | DEB standalone | `unishield-metric-agent_7.10.2-1_amd64.deb` shipped `output.elasticsearch` + hardcoded admin creds | the base deb was built externally and never patched; 8.10.4 was already clean | repacked `7.10.2` replacing `/etc/metricbeat/metricbeat.yml` with `packaging/metricbeat/metricbeat.yml` (Logstash output, no creds); verified `output.elasticsearch: 0`, `creds: 0` | ✅ Fixed (rotate old secret anyway) |
| 31 | 🟡 Action needed | Portal | `https://100.124.11.107:3096/downloads/...` still serves the **old** DEB/RPMs | fixed artifacts now exist locally (`unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` = 28,376,016 B, aarch64/x86_64 RPMs rebuilt, metric `7.10.2` repacked) but are not uploaded to the portal host | upload the rebuilt artifacts to `unishield360/downloads/` on the portal host, then re-test from the page | 🟡 action needed |
| 32 | ✅ Fixed | SLES RPM | `zypper install ./pkg.rpm` failed: `nothing provides 'procps-ng'` and later aborted on "Package header is not signed" | spec hard-coded `Requires: procps-ng` (SLES ships `procps`, which owns `/usr/bin/ps`); zypper also refuses an unsigned local RPM non-interactively | spec now `Requires: /usr/bin/ps` (resolvable on RHEL+SUSE); the generated SLES recipe uses `zypper -n --no-gpg-checks install` + pre-installs `procps gawk`. Verified on SLES 15 SP7: no `--nodeps`, agent `073` connected. See TESTING.md §2.9 | ✅ verified (SLES 15) |
| 33 | ✅ Fixed | DEB (glibc) | Combined DEB installed but `wazuh-agent` failed on Ubuntu 22.04 (glibc 2.35) and Debian 12 (2.36): `wazuh-execd: version 'GLIBC_2.38' not found` | root cause was the **stale base** `unishield-agent_4.14.7-1_amd64.deb` whose ELFs were built against glibc 2.38. The **current official** `wazuh-agent_4.14.7-1_amd64.deb` needs only **GLIBC_2.6** | rebuilt the combined DEB with `build-combined-deb.js --agent wazuh-agent_4.14.7-1_amd64.deb --control <same> --mb-base …`; the new package reports max `GLIBC_2.6`. Verified: Ubuntu 22.04 agent `070` + Debian 12 agent `071`, both `active`, connected, metricbeat→Logstash. Also replaced the stale agent-only amd64 deb | ✅ verified (Ubuntu 22.04, Debian 12) |

---

## 2. Deploy-page (`unishield360/deploy-agent.html`) script issues

All fixed and validated: generated scripts parse with the PowerShell AST parser
(5 × `.ps1`) and `bash -n` (15 × `.sh`).

| # | Sev | Symptom | Root cause (reason) | Fix |
|---|-----|---------|---------------------|-----|
| 17 | High | Windows **Combined 7.10.2** installed only the agent (no Metricbeat) although the UI lists metrics | the matrix pointed `combined-7102` at `unishield-agent-4.14.7.exe` (agent-only); the config patch then found no `metricbeat.yml` | matrix entries now carry `mbFile`; the script downloads **both** installers and runs both silently |
| 18 | High | **MSI 32-bit and 64-bit produced identical commands**; `unishield-agent-4.14.7-8104.exe` was used as "combined 8.10.4" but its payload could not be verified (NSIS is compressed; no `metricbeat`/`ossec` strings, size doesn't add up) | there is only one Windows installer; the 32-bit option and the `-8104` "combined" file were speculative | single **"Windows 64-bit (x64)"** platform; combined = agent `.exe` + the matching `unishield-metric-agent-*.exe` (verifiable two-file install). `-8104.exe` no longer referenced |
| 19 | High | Metricbeat config patch could **delete the `metricbeat` service** and not recreate it; could **patch an unrelated** `metricbeat.yml` | old `psOutputPatch` deleted the service before checking the exe, and fell back to `Get-ChildItem` across `Program Files`, `Program Files (x86)`, `%USERPROFILE%` and `.` | bounded candidate list (only known install dirs) + bounded fallback; service is recreated **only** when `metricbeat.exe` sits next to the patched config, otherwise a clear WARN |
| 20 | Medium | A failed download still ran the installer | no exit-code check after `curl.exe` | every download is followed by `if ($LASTEXITCODE -ne 0) { … exit 1 }` |
| 21 | Medium | Agent-only Windows script still ran the Metricbeat patch and `Get-Service metricbeat`; combined passed `/LSHOST` even for agent-only | no "has Metricbeat" gating | gated on the package's `mbver` (`hasMb`); agent-only never touches Metricbeat |
| 22 | Medium | `services` metadata used display names / wrong names (`unishield-agent`, `UniShield360 Agent`) | metadata never reconciled with the real unit/service names | Linux/macOS → `wazuh-agent`; Windows → `WazuhSvc`; combined adds `metricbeat` |
| 23 | Medium | A Linux Metricbeat package that is neither `.deb` nor `.rpm` fell through to the **PowerShell** generator | missing else-branch | explicit error string instead of falling through |
| 24 | Low | Windows agents never received a Wazuh group | the code filtered `default` out of the group list | `default` is always included (it cannot be deselected in the UI either) |
| 25 | Low | Dead OpenSearch plumbing (`osUrl`/`osUser`/`osPass`/`mbIndex` hidden fields still read by the generator; `mbIndex` auto-sync; `normOsUrl`; `downloadInstaller`; `mode`/`mbIndex` params) | leftover from the "report to Elasticsearch" era | removed the fields, listeners, sync block and dead functions; `mbContentLines(lsHost)` / `psOutputPatch(paths, lsHost)` / `linuxOutputPatch(lsHost)` simplified |
| 34 | High | RPM install command on SLES fails (`dnf: command not found`, then `procps-ng` dependency, then unsigned-RPM abort) | the generated RPM recipe hard-coded `dnf install -y ./pkg.rpm`; SLES uses `zypper`, ships `procps` (not `procps-ng`), and refuses unsigned local RPMs non-interactively (#32) | `rpmInstall()` helper detects `dnf`/`zypper`/`yum`; zypper path pre-installs `procps`+`gawk` and uses `--no-gpg-checks`; falls back to `rpm -i --nodeps` if needed. **Done** |
| 35 | High | No post-install confirmation: a DEB/RPM could "install" yet the agent never comes up, with no clear diagnostic | generated recipes printed only `systemctl status` and had no automated pass/fail check (#33) | added a `linuxVerify()` block (services `is-active`, `client.keys`, "Connected to the server", metricbeat "Connection to backoff"). The glibc failure itself is fixed by the rebuilt package (#33), so no glibc preflight is emitted. **Done** |
| 36 | Medium | Empty agent name / duplicate name silently rejected; a name containing `'` can break the Linux one-liner; multi-group via comma is unreliable | no shell-escaping of `WAZUH_AGENT_NAME` on Linux, no duplicate-name warning, and `WAZUH_AGENT_GROUP` only reliably takes one group (#13, #24) | `shQuote()` escapes the name for POSIX shells; `pickGroup()` sends a single installer group (multi-group = manager-side); Windows group uses the same single-group picker. **Done** |
| 37 | High | Fresh cloud host (e.g. EC2): `apt-get install -y ./pkg.deb` fails with `wazuh-agent:amd64 : Depends: libc6:amd64 (>= 2.7) but it is not installable` / `Solving dependencies... Error!`, even though the package is valid | fresh cloud images ship with empty/stale APT lists; the generated DEB recipe ran `apt-get install` without `apt-get update` first, so apt has no candidate for `Depends: libc6, lsb-release, adduser, procps`. (Docker tests passed because they ran `apt-get update` separately.) | all three generated DEB recipes (agent-only, combined, metricbeat-only) now run `sudo apt-get update || { echo 'apt-get update failed'; exit 1; }` before install. Validate by clearing `/var/lib/apt/lists/*` on a fresh container. **Done** |
| 38 | Medium | Linux agent service is `wazuh-agent` (Wazuh-branded unit name); operators asked for `systemctl start unishield-agent` | shared packages ship the stock Wazuh unit file + init script + internal installer templates referring to `wazuh-agent.service`, and the deploy page/`install.sh.template` hardcoded the name | `build-rpm.sh` + `build-combined-deb.js` ship `packaging/agent/unishield-agent.service` at `/usr/lib/systemd/system/`, drop stock unit/init files, rename internal templates, rebrand scriptlet/maintainer-script refs, and migrate a legacy enabled `wazuh-agent` unit. Deploy page + `install.sh.template` resolve `$AGENT_SVC` at runtime (works for old/official aarch64 packages too). **DEB verified on Ubuntu 24.04 (2026-12-17); fresh RPM container verification pending** |
| 39 | High | Portal `/install.sh` one-liner always fails with `ERROR: unsupported package '<pkg>' for arch '<arch>' on this platform` | `unishield360/install.sh.template` package picker used `case "$PKG|$ARCH" in` with unquoted patterns (e.g. `combined-7102|x86_64)`); bash parses `|` in a case pattern as alternation, so the literal `PKG|ARCH` string never matches | quote every pattern in both branches (`"combined-7102|x86_64")` etc.) — **Done**, live-verified on Rocky 9 + Ubuntu 24.04 (TESTING.md §2.10) |

---

## 3. Security findings

| # | Sev | Finding | Reason / impact | Fix / recommendation | Status |
|---|-----|---------|-----------------|----------------------|--------|
| 26 | **Critical** | OpenSearch admin credential committed in **`note.txt`** (workspace root, untracked) | `admin` + password for `https://100.124.11.107:9200` in plain text | delete the file from the repo host, **rotate the credential**, keep it in an env/secret store | ❌ action needed |
| 27 | **Critical** | Same admin credential **hardcoded in `html/u360/assets/index-pPwWs_v8.js`** (Basic auth), plus `X-API-Key: u360-analyst-dev-key` for the chat API | anyone who opens the SOC console bundle can read the indexer password | move auth behind the reverse proxy / issue per-user keys; rotate both secrets; rebuild the bundle | ❌ action needed |
| 28 | Critical | Hardcoded credential **inside shipped packages** (combined DEB/RPM + standalone metric DEB) | secret travels to every host that installs the agent | combined DEB amd64 rebuilt + RPM use `packaging/metricbeat/metricbeat.yml`; standalone `7.10.2` metric DEB repacked creds-free (#16); 8.10.4 already clean. **Rotate the old credential regardless** | ✅ fixed in packages (rotation pending) |
| 29 | High | `curl -k` / `ssl.verification_mode: "none"` everywhere | self-signed portal cert → no TLS verification on download and on the metricbeat→Logstash hop | documented trade-off; use a trusted cert or pin the fingerprint when the environment allows | ⚠️ by design |
| 30 | Medium | Backups/scratch files in the repo: `deploy-agent.html.bak-*`, `index-pPwWs_v8.js.bak*` (~35), `.broken`, `detection-gap-analysis.html.bak-*` | stale copies still contain the old hardcoded credentials and the old buggy scripts; they confuse review | delete them (they are not referenced by any page) | ❌ action needed |

---

## 4. How to use this file

1. Found a new issue → add a row above with symptom, **reason**, fix, status.
2. Fixed it → set status ✅; if it can be re-tested, add it to `TESTING.md` and
   record the evidence under [`docs/`](./docs/).
3. Anything touching secrets → add it to §3 and rotate the secret.
