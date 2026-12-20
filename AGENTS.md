# AGENTS.md — UniShield360 Agent Deploy Project

> Read this before touching the code. It captures the **project target**, the
> **build/test workflow**, and every **issue + solution** discovered while
> testing the combined agent in Docker. Follow it so you don't reintroduce the
> same bugs.

**Test tracker → [`TESTING.md`](./TESTING.md)** — live list of all agent tests
(matrix, status, per-test results). Update it after every test run.

---

## 1. Project target

This repo is a **one-click agent deploy portal**.

- `server.js` serves `unishield360/deploy-agent.html` over HTTP(S) (default port `3096`).
- From that page an operator selects **platform + package**, fills manager /
  Logstash details, and gets **one copy-paste script**.
- That script must, in one go:
  1. download the combined package (Wazuh agent + Metricbeat),
  2. enroll the Wazuh agent to the manager,
  3. write the Metricbeat config (Logstash output),
  4. enable + start both services.

**Success = copy-paste the script on a clean host → agent reports to the manager
AND metrics land in Logstash/OpenSearch. Nothing else manual.**

### Linux one-liner install (dynamic `/install.sh`)
For Linux platforms (rpm/deb) the page shows only a one-line command instead of
the full script:
`curl -k -o u360-install.sh 'https://<host>:3096/install.sh?manager=...&pkg=...&fim=...' && sudo bash u360-install.sh`
`server.js` serves `GET /install.sh` (also `<prefix>/install.sh`), validates the
query params, substitutes them into `unishield360/install.sh.template` and
returns the script (`text/x-shellscript`, `no-store`). `renderInstallTemplate()` normalizes
shell output to LF (CRLF checkouts caused `set: pipefail: invalid option name`, #45); `.gitattributes`
keeps `*.sh` and `install.sh.template` LF. The template auto-detects
arch (`uname -m`) + package manager (apt/dnf/zypper/yum), picks the package from
the same matrix as the page, downloads/installs it, writes the Metricbeat
Logstash config, applies FIM dirs and verifies. A **Download install.sh** button
gives the same script as a file (client-side blob built from `buildCommand()`).
Windows has the same one-liner flow: `powershell -NoProfile -ExecutionPolicy Bypass -Command "curl.exe -sk -o u360-install.ps1 'https://<host>:3096/install.ps1?manager=...&pkg=...' ; .\u360-install.ps1"` — `server.js` serves `GET /install.ps1` from `unishield360/install.ps1.template` with the same query validation (PowerShell single-quote escaping, `$FIM_DIRS` array), and a **Download install.ps1** button gives the full script as a file. `Download pre-configured .exe` stays Windows-only. macOS still shows the full bash script.

### File Integrity Monitoring (FIM) form input
The deploy page has an optional **FIM** step (multiple directories, added one by
one). For every directory the generated script inserts
`<directories realtime="yes">PATH</directories>` before `</syscheck>` in
`ossec.conf` (Linux: `/var/ossec/etc/ossec.conf`, Windows:
`C:\Program Files (x86)\ossec-agent\ossec.conf`), restarts the Wazuh service,
and leaves the default `/etc,/usr/bin,/usr/sbin` line untouched. Insertion is
idempotent (`grep -Fq` / `.Contains` guard) and paths are validated
(`fimCleanDir`: only `A-Za-z0-9 . _ - / \ :`). Hidden for Metricbeat-only
packages (no `ossec.conf`).

### Auditd SOC baseline (Linux agent installs)
Auditd is **always enabled by default** for Linux packages that contain the
agent (`agent`, `combined-7102`). There is no deploy-page toggle; the page always
sends `audit=1` and always appends `linuxAuditPatch()` to the full script. The
server still accepts `audit=0` (default `1`; invalid → HTTP 400 `Invalid audit`)
for direct `/install.sh` calls. The installer installs `auditd`/`audit` if
missing, backs up `/etc/audit/rules.d` once, writes
`/etc/audit/rules.d/50-unishield360-soc.rules` (watch paths only if present,
`-e 2` intentionally not set), loads rules, adds the audit `<localfile>` to
`ossec.conf` once, and prints verification. Auditd failures are non-fatal
warnings. Exact controls: [`docs/auditd-enabled-rules.md`](./docs/auditd-enabled-rules.md).
Not applied to Metricbeat-only, Windows, or macOS installs.

Last verified 2026-12-20: Ubuntu 24.04 EC2 runtime + OpenSearch forwarding
(`wazuh-alerts-*` rule `100210` for `identity`; `wazuh-archives-*` contains
`group_mgmt`, `sudoers_change`, `privileged_exec` events). Docker config checks
passed on Ubuntu 22.04, Debian 12/13, Rocky 9 amd64; Debian 13 arm64 EC2
runtime + OpenSearch simulation also passed (agent 081), and Debian 13 amd64
runtime passed after repairing a half-installed `wazuh-agent` (agent 112);
RHEL 10.3 amd64/aarch64 EC2 runtime + full use-case suite passed after fixing
the `audit-rules`/`audit` split (agents 118/117) and resolving symlink watch
paths with `readlink -f`. Docker cannot load auditd kernel rules (use a VM/EC2
for runtime). Open detection-rule gap for keys without manager rules
(e.g. `group_mgmt`, `sudoers_change`, `privileged_exec`) is tracked as issue #46. `unishield360/uninstall-all-agents.sh` now clears
runtime audit rules, removes `50-unishield360-soc.rules`/legacy `siem-base.rules`
+ `/root/auditd-backup`, and purges `auditd`/`audit`/`audit-rules` along with agent packages
(verified Docker Debian 13 + Rocky 9, including simulated broken `wazuh-agent`
state; seeds missing `wazuh-control`/conffiles placeholder and falls back to
`dpkg --purge --force-all`). Current portal
RPM artifacts were rebuilt (License GPLv2+ and ASL 2.0 + `unishield-agent.service`);
existing RPM hosts need reinstall/upgrade to pick them up (#53).

`packaging/` builds the combined RPM/DEB. `unishield360/downloads/` holds the
installers (git-ignored, hosted separately).

### Environment used in testing
| Component | Value |
|-----------|-------|
| Wazuh manager | `100.110.74.122:1514` (agent), `1515` (enrollment) |
| Logstash (beats) | `100.110.74.122:5044` (TLS, verification disabled) |
| Deploy portal | `https://100.124.11.107:3096` (self-signed → `curl -k`) |
| OpenSearch/Elasticsearch | `https://100.124.11.107:9200` (cluster `wazuh-cluster`, 7.10.2) |
| Metricbeat index | `metricbeat-7.10.2-YYYY.MM.DD` |
| Wazuh alerts index | `wazuh-alerts-4.x-YYYY.MM.DD` |

Never hardcode real passwords in this repo. Read them from env/secret files.

---

## 2. Build the combined RPM

```bash
bash packaging/build-rpm.sh x86_64      # or aarch64
```

Requirements: `rpm`, `rpmbuild`, `rpm2cpio`, `cpio`, `curl`, `python3`, `find`.

Output: `unishield360/downloads/unishield-agent-combined-4.14.7+7.10.2-1.<arch>.rpm`

**The `.rpm` is git-ignored.** After building, upload it to the portal host's
`unishield360/downloads/` (or the copy-paste script will keep downloading the
old package).

### CRITICAL build rule — preserve ownership with `%attr`
`build-rpm.sh` rebuilds the package from `rpm2cpio | cpio` + a generated spec.
RPM file ownership lives in the **header**, not the cpio payload. If you list
files with `%files -f filelist` you silently drop it → everything installs as
`root:root` → the agent (runs as user `wazuh`) cannot read `/var/ossec/etc/ossec.conf`.

The script therefore reads `rpm -qp --dump <source.rpm>` and emits per-path
`%attr(mode,user,group)` lines. **Do not "simplify" this back to `%files -f`.**

Correct ownership the package must produce:
| Path | Mode | Owner:Group |
|------|------|-------------|
| `/var/ossec` | 0750 | `root:wazuh` |
| `/var/ossec/bin` | 0750 | `root:root` |
| `/var/ossec/etc` | 0770 | `wazuh:wazuh` |
| `/var/ossec/etc/ossec.conf` | 0660 | `root:wazuh` |
| `/var/ossec/logs` | 0770 | `wazuh:wazuh` |
| `/var/ossec/var` | 0750 | `root:wazuh` |
| `/var/ossec/var/run` | 0770 | `root:wazuh` |
| `/var/lib/metricbeat` | 0755 | `root:root` |

Also required in the spec:
- `Requires: /usr/bin/ps` (the `wazuh-control` script needs `ps`; a file dep is
  satisfied by both RHEL `procps-ng` and SUSE `procps`, unlike `Requires: procps-ng`).
- `/var/lib/metricbeat` must be shipped (unit uses it as `--path.data`).
- **Agent unit is rebranded**: both builders ship `packaging/agent/unishield-agent.service`
  at `/usr/lib/systemd/system/unishield-agent.service` (same `wazuh-control` ExecStart).
  Stock `wazuh-agent.service`, `init.d/wazuh-agent` and the internal
  `packages_files/.../templates/wazuh-agent.service` are removed/renamed; inherited
  scriptlets and deb maintainer scripts get `wazuh-agent` service refs rewritten to
  `unishield-agent`, and the post scriptlet stops/disables a legacy `wazuh-agent`
  unit before enabling `unishield-agent`. Deploy page + `install.sh.template` detect
  the unit at runtime (`$AGENT_SVC`) so old/official packages still work.
- **License/notice docs (compliance)**: RPM spec must use `License: GPLv2+ and ASL 2.0`
  (never `Proprietary`) and ship docs as `%license` under
  `/usr/share/licenses/unishield-agent-combined/` so dnf `tsflags=nodocs` still installs
  them. DEB ships full texts under `/usr/share/licenses/unishield-agent-combined/` plus
  `/usr/share/doc/unishield-agent-combined/copyright` (survives `path-exclude=/usr/share/doc/*`).
  Assets live in `packaging/licenses/`; Metricbeat `LICENSE.txt`/`NOTICE.txt` are extracted
  from the official Metricbeat package (DEB `--mb-archdeb`/`--mb-official`, RPM download).
  Standalone metric 7.10.2 packages are repacked with Apache-2.0 docs via
  `packaging/repack-metric-deb.sh` / `repack-metric-rpm.sh`.
- **Metricbeat 8.10.4 is withheld** (Elastic License 2.0 / SSPL): do not re-add
  `metricbeat-8104`/`combined-8104` to the deploy page, `/install.sh`, or allow direct
  downloads until license review clears it.

### Gotcha: Python `%` formatting
When generating `%attr(...)` in the embedded Python, escape the literal percent:
`'%%attr(%s,%s,%s) %s%s' % (...)`. A single `%attr` is interpreted as a format
specifier and raises `TypeError: not enough arguments for format string`.

### Gotcha: CRLF line endings
This repo is checked out on Windows with `core.autocrlf=true` (working tree CRLF,
index LF). If you copy `build-rpm.sh` into a Linux container/`docker cp` without
normalizing, bash fails with `set: pipefail: invalid option name`. Strip CR first:

```bash
find /root/build/packaging -type f -exec sed -i 's/\r$//' {} +
```

---

### Cross-arch builds (aarch64 / arm64)

Both builders cross-build from an x86_64 host — no ARM VM needed:

```bash
# RPM: run inside a native x86_64 rockylinux:9 with rpm rpm-build cpio python3
# (do NOT install rpm2cpio — it is part of rpm; do NOT install curl — curl-minimal conflict)
OUT_DIR=.../downloads bash packaging/build-rpm.sh aarch64      # downloads official aarch64 sources
```

```powershell
# DEB (amd64): use the original official agent deb as agent+control; --mb-official
# supplies the Metricbeat LICENSE.txt/NOTICE.txt (base metric deb has none)
node packaging\build-combined-deb.js --agent <wazuh-agent_4.14.7-1_amd64.deb> `
  --mb-base .../unishield-metric-agent_7.10.2-1_amd64.deb `
  --mb-official <metricbeat-oss-7.10.2-amd64.deb> `
  --control <wazuh-agent_4.14.7-1_amd64.deb> --arch amd64 `
  --out .../unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb

# DEB (arm64): official arm64 agent deb is both agent+control; --mb-archdeb is the
# official arm64 Metricbeat deb (ELF + license docs)
node packaging\build-combined-deb.js --agent <wazuh-agent_4.14.7-1_arm64.deb> `
  --mb-base .../unishield-metric-agent_7.10.2-1_amd64.deb `
  --mb-archdeb <metricbeat-oss-7.10.2-arm64.deb> `
  --control <wazuh-agent_4.14.7-1_arm64.deb> --arch arm64 --out .../..._arm64.deb
```

The builder normalizes the control file (`Package: unishield-agent-combined`,
`Version: 4.14.7+7.10.2-1`, `Conflicts/Replaces` legacy names). The metric-agent
amd64 `.deb` is a safe base for any arch: layout/config/unit are arch-neutral,
only the ELF is swapped. Test under QEMU with a **multi-arch systemd image**
(`geerlingguy/docker-*-ansible`, `--platform linux/arm64`); details + evidence in
`docs/arm64-test-report.md`.

---

## 3. Docker test environment

A bare `rockylinux:9` image has **no systemd** → `systemctl` fails, services
never start. Always test on a systemd-enabled image.

`Dockerfile`:
```dockerfile
FROM rockylinux:9
RUN dnf -y install systemd procps-ng && dnf clean all && rm -rf /var/cache/dnf
CMD ["/usr/sbin/init"]
```

Build + run:
```powershell
docker build -t rocky9-systemd:9 .

docker run -dit --name unishield-rocky9 --hostname rocky9-agent `
  --privileged --cgroupns=host `
  -v /sys/fs/cgroup:/sys/fs/cgroup:rw `
  --tmpfs /run --tmpfs /tmp `
  rocky9-systemd:9
```

Confirm systemd:
```bash
cat /proc/1/comm              # systemd
systemctl is-system-running   # running (degraded is acceptable)
```

### ARM64 (QEMU)

```powershell
docker run --privileged --rm tonistiigi/binfmt --install arm64
docker run -dit --name unishield-ubuntu24-arm --hostname ubuntu24-arm `
  --platform linux/arm64 --privileged --cgroupns=host `
  -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp `
  geerlingguy/docker-ubuntu2404-ansible      # or geerlingguy/docker-rockylinux9-ansible
```

Boot is slow (60 s+) and `apt-get update` ~40 s under emulation — use long
timeouts; the official `ubuntu:24.04`/`rockylinux:9` ARM images have no
systemd.

Install the combined agent (this is what the portal script does):
```bash
rpm -q procps-ng || dnf install -y procps-ng   # or rely on Requires via dnf

WAZUH_MANAGER='100.110.74.122' WAZUH_MANAGER_PORT='1514' \
WAZUH_PROTOCOL='tcp' WAZUH_REGISTRATION_PORT='1515' \
WAZUH_AGENT_GROUP='default' \
dnf install -y ./unishield-agent-combined-4.14.7+7.10.2-1.x86_64.rpm
```

> Use **`dnf install -y ./pkg.rpm`**, not `rpm -ihv`. `dnf` resolves
> dependencies, fires `Requires: procps-ng`, handles `Obsoletes`/conflicts, and
> supports reinstall. `deploy-agent.html` was changed accordingly.

---

## 4. Issues & solutions (all discovered during testing)

| # | Severity | Symptom | Root cause | Solution |
|---|----------|---------|------------|----------|
| 1 | Critical | `systemctl: command not found`, services never start | bare `rockylinux:9` has no systemd | systemd image + `--privileged --cgroupns=host` (see §3) |
| 2 | Critical | `ERROR (1226): Error reading XML file 'etc/ossec.conf'`; `wazuh-agentd did not start`; `Job for wazuh-agent.service failed because a timeout was exceeded` | rebuilt RPM installed `/var/ossec` as `root:root`; `wazuh` user can't traverse/read | `%attr` ownership in spec (see §2) |
| 3 | High | `wazuh-execd: Process N not used by Wazuh, removing ..`, duplicate execd, start hangs | `procps-ng` (`ps`) missing; `wazuh-control` depends on it | `Requires: procps-ng` / `dnf install -y procps-ng` |
| 4 | High | metricbeat can't write data dir | unit uses `--path.data /var/lib/metricbeat` but RPM didn't ship it | ship `/var/lib/metricbeat` (`%attr(0755,root,root) %dir ...`) |
| 5 | High | metricbeat logs `connect: connection refused` to `https://…:9200` | packaged `metricbeat.yml` shipped `output.elasticsearch` + hardcoded creds, but the intended target is Logstash | template now `output.logstash:5044`; no secrets |
| 6 | Medium | `systemd` kills service at 45s while `wazuh-control` waits up to 60s | `TimeoutSec=45` < `MAX_ITERATION=60` | set `TimeoutSec=90` (or PIDFile-based) |
| 7 | Medium | `rpm -ihv` fails on missing deps / already-installed / conflicts | `rpm -i` doesn't resolve deps or obsoletes | use `dnf install -y ./pkg.rpm` |
| 8 | Low | hardcoded admin credential in `html/test.html` | secret committed | remove and use placeholder/env; rotate the credential |
| 9 | Critical | after DEB install `wazuh-agent` is `inactive`+`disabled`; only manual start works | upstream Wazuh `postinst` only restarts on *upgrade* (`if [ ! -z "$2" ]`), never enables on a fresh install | `build-combined-deb.js` injects `systemctl enable/start wazuh-agent` **before** the script's final `exit 0` (appending after `exit 0` is unreachable) — verified on Ubuntu 24.04 |
| 10 | Critical | DEB metricbeat hits `https://…:9200` (refused) and ships a hardcoded admin password | DEB builder reused the old `unishield-metric-agent` base config; the Logstash fix existed only in the RPM path | `build-combined-deb.js` injects `packaging/metricbeat/metricbeat.yml` (Logstash, no creds); self-verify prints `output: logstash \| creds: none` |
| 11 | High | fresh Ubuntu: package left unconfigured | generated recipe used `dpkg -i` (no dependency resolution; `lsb-release` missing) | generated DEB recipes now use `apt-get install -y ./pkg.deb` (mirror of the `dnf` rule) |
| 12 | Medium | `build-combined-deb.js` fails with `zstd … No space left on device` | Node 22.14 has no `zlib.zstd*`; the first fallback piped 30–60 MB through a Windows stdout pipe | zstd CLI fallback, file-to-file (`zstd -d in -o out`) |
| 13 | ℹ️ | `Duplicate agent name: …` → enrollment rejected | a previous test enrolled the same name | use a unique `WAZUH_AGENT_NAME`/hostname per test, or delete the old agent on the manager |
| 14 | High | deploy page: Windows "Combined" installed only the agent; MSI 32/64 identical; config patch could delete the `metricbeat` service | matrix pointed combined at an agent-only `.exe`, no 32-bit build exists, and `psOutputPatch` used a broad recursive search + deleted the service first | combined = agent `.exe` + matching metricbeat `.exe`; single "Windows 64-bit" platform; bounded config paths; service re-created only when the exe is beside the config — see `docs/deploy-agent-script-fixes.md` |
| 15 | Medium | `systemctl start wazuh-agent` shown to operators/customers (Wazuh branding in the unit name) | package shipped upstream `wazuh-agent.service`; deploy page/templates hardcoded it | rebranded to `unishield-agent.service` (RPM+DEB builders, scriptlet rewrite, legacy unit migration), runtime detection `$AGENT_SVC` in deploy page + `install.sh.template` |
| 16 | High | `/install.sh` one-liner fails on every host: `ERROR: unsupported package '<pkg>' for arch '<arch>' on this platform` | package picker used `case "$PKG|$ARCH" in` with unquoted patterns like `combined-7102|x86_64)` — bash treats `|` as alternation, so the literal string never matches | quote every pattern in both branches in `unishield360/install.sh.template`; live-verified Rocky 9 + Ubuntu 24.04 (TESTING.md §2.10) |

### Notes that prevent false alarms
- **Old-glibc distros are fixed** (issue #33, resolved). The combined DEB must be
  built from the *current official* `wazuh-agent_4.14.7-1_<arch>.deb`, whose ELFs
  need only **GLIBC_2.6**. Rebuilding from a stale agent base (one built against
  glibc 2.38) makes `wazuh-execd` fail with `version 'GLIBC_2.38' not found` on
  Ubuntu 22.04 (2.35) and Debian 12 (2.36). With the official base both PASS
  (agents 070/071). No per-distro build needed — just keep the base deb fresh.
  See `TESTING.md` §2.6.
- **SLES RPM installs natively now** (issue #32, resolved): the spec uses
  `Requires: /usr/bin/ps` (satisfied by both `procps-ng` and SUSE `procps`), and
  the generated SLES recipe runs `zypper -n --no-gpg-checks install` (zypper
  refuses unsigned local RPMs non-interactively) plus pre-installs `procps` +
  `gawk`. Verified on SLES 15 SP7 (agent 073) — no `--nodeps`. See `TESTING.md` §2.9.
- `/var/ossec/etc/ossec.conf` is **not** in the rebuilt package's file list (it is
  recreated by the upstream `%post` scriptlet using the `WAZUH_*` env vars). It
  still exists after install and is correctly `root:wazuh`. Do not chase this.
- `100.110.74.122:9200` is **not** reachable in this environment. The reachable
  indexer is `100.124.11.107:9200`; Metricbeat reaches it **through Logstash
  `100.110.74.122:5044`**.
- `metricbeat test output` prints `WARN ... certificate chain verification is
  disabled` — expected, because `ssl.verification_mode: none`.

---

## 5. Verification checklist (a test only passes if all true)

```bash
# services
systemctl is-active unishield-agent unishield-metric-agent   # active / active
systemctl status wazuh-agent 2>&1 | grep -q 'could not be found' || true  # legacy unit must NOT exist
systemctl is-enabled unishield-agent                          # enabled

# enrollment + connection
wc -l /var/ossec/etc/client.keys                            # 1
grep "Connected to the server" /var/ossec/logs/ossec.log    # present
cat /var/ossec/var/run/wazuh-agentd.state                   # status='connected'

# metricbeat
grep "Connection to backoff(async(tcp://100.110.74.122:5044)) established" /var/log/metricbeat/metricbeat
/usr/share/metricbeat-oss/metricbeat test config -c /etc/metricbeat/metricbeat.yml   # Config OK

# ownership
ls -ld /var/ossec /var/ossec/etc /var/ossec/logs /var/ossec/var/run   # root:wazuh / wazuh:wazuh

# data end-to-end (OpenSearch at 100.124.11.107:9200)
# metricbeat-7.10.2-YYYY.MM.DD   -> host.name = <agent hostname>
# wazuh-alerts-4.x-YYYY.MM.DD    -> agent.name = <agent hostname>
```

Agent identity is `client.keys`: `<id> <name> any <key>` (e.g. `054 rocky9-agent`).
If `WAZUH_AGENT_NAME` is unset, the name defaults to the hostname.

---

## 6. After changing code

1. Rebuild the RPM: `bash packaging/build-rpm.sh x86_64` (or `aarch64`).
   Verify output: `License: GPLv2+ and ASL 2.0` and the `%license` docs under
   `/usr/share/licenses/unishield-agent-combined/`.
2. Rebuild the DEB: `node packaging/build-combined-deb.js --agent <official wazuh-agent deb>
   --mb-base .../unishield-metric-agent_7.10.2-1_amd64.deb --mb-official <official metricbeat-oss deb>
   --control <official wazuh-agent deb> --arch amd64 --out …`
   — for arm64 pass `--mb-archdeb metricbeat-oss-7.10.2-arm64.deb` and
   `--agent/--control wazuh-agent_4.14.7-1_arm64.deb` (see §2 cross-arch).
   The self-verify must print `control Package: unishield-agent-combined`,
   `license files (usr/share/licenses/unishield-agent-combined): 6 | copyright: yes | missing: none`,
   `output: logstash | creds: none`, `agent service unit: usr/lib/systemd/system/unishield-agent.service`
   (`legacy unit files: none`) and `postinst enables unishield-agent: yes`.
   Also repack the standalone metric 7.10.2 packages with
   `packaging/repack-metric-deb.sh` / `packaging/repack-metric-rpm.sh`.
3. Install on a **fresh** systemd container (not one that already had an
   agent) and run §5 — for both RPM (Rocky) and DEB (Ubuntu) when both changed.
   Check both services are `active`+`enabled` and `/usr/share/licenses/unishield-agent-combined/`
   exists (Rocky images use `tsflags=nodocs`; Ubuntu images exclude `/usr/share/doc`).
4. Upload the new `.rpm`/`.deb` to the portal host `unishield360/downloads/`.
5. Redeploy the portal so `deploy-agent.html` / `server.js` / `licenses.html` changes
   go live (`deploy-agent.sh` / `git pull` + `pm2 restart`).

## 7. Rules for agents editing this repo

- Never commit `*.rpm`, `*.deb`, certs, or secrets (see `.gitignore`).
- Keep `%attr` ownership generation in `build-rpm.sh`; test on a clean container.
- Keep Linux test scripts/bash files LF-normalized when copying into Linux.
- Prefer `dnf install ./pkg.rpm` over `rpm -ihv` in any generated install script.
- Prefer `apt-get install -y ./pkg.deb` over `dpkg -i` in any generated install script (dependencies).
- Every generated DEB recipe must run `sudo apt-get update` **before** `apt-get install -y ./pkg.deb`
  — fresh cloud images (e.g. EC2) have empty APT lists, otherwise apt reports
  `Depends: libc6:amd64 ... but it is not installable` (issue #37).
- DEB builds: `node packaging/build-combined-deb.js …` — the injected `postinst`
  block must stay **before** the script's final `exit 0`; use the original
  (unpatched) package as `--control`.
- Master issue register: [`ISSUES.md`](./ISSUES.md); detailed reports: [`docs/`](./docs/).
- Metricbeat reports to **Logstash only**; never emit an `output.elasticsearch`
  block from the deploy page.
- Agent service name is `unishield-agent` (never hardcode `wazuh-agent` in generated
  commands — use the `$AGENT_SVC` runtime detection from `linuxAgentSvcDetect()` /
  the template snippet so official aarch64 agent-only packages still work).
- Keep upstream copyright/license notices in package docs (never strip them). Use
  `License: GPLv2+ and ASL 2.0` in RPM, `%license` under `/usr/share/licenses/`, and
  never ship `License: Proprietary`. Required texts stay in docs; UI/unit branding stays
  UniShield360. Metricbeat 8.10.4 (Elastic License 2.0 / SSPL) stays withheld until
  license review clears it.
- Always validate with the §5 checklist before declaring success; add license checks:
  `ls /usr/share/licenses/unishield-agent-combined/` and `rpm -q --qf '%{LICENSE}'`
  (or `dpkg-query -W` for DEB).
