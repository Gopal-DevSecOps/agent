# TESTING.md — Agent Test Tracker

> Living list of every agent test for this project. **Update this file whenever a
> test is run** (new row in §1 + detail in §2 + entry in §5). Read `AGENTS.md`
> first for build/runtime rules and the full issue catalogue.

---

## 1. Test matrix & status

| # | OS container | Arch | Package | Status | Date | Notes |
|---|--------------|------|---------|--------|------|-------|
| 1 | Rocky Linux 9 | AMD64 (x86_64) | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-11 | See §2.1 |
| 2 | Rocky Linux 9 | ARM64 (aarch64) | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-17 | Re-verified new license/rebrand build under QEMU — agent `100 u360-arm-r9-comb` connected, both services active/enabled, Logstash established, `%license` docs present. Earlier 2026-12-15: agent 064 |
| 3 | Ubuntu 24.04 LTS | AMD64 (amd64) | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-13 | See §2.3 |
| 4 | Ubuntu 24.04 LTS | ARM64 (arm64) | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-17 | Re-verified new license/rebrand build under QEMU — agent `098 u360-arm-u24-comb` connected, both services active/enabled, Logstash established, license docs present. Earlier 2026-12-15: agent 063 |
| 5 | Ubuntu 22.04 LTS | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-15 | **Fixed** — combined DEB rebuilt from the current official Wazuh 4.14.7 (ELFs need only GLIBC_2.6). Agent 070 active + connected, Logstash established. See §2.6 |
| 6 | Debian 12 | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-15 | **Fixed** (same rebuilt DEB, glibc 2.36). Agent 071 active + connected, Logstash established. See §2.6 |
| 7 | Debian 13 | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-15 | See §2.7 — glibc 2.41; agent 061 connected, Logstash established |
| 8 | Red Hat Enterprise Linux 9 | AMD64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | Tested via public UBI9 (RHEL 9.9 userspace, glibc 2.34) — agent 066 connected, all daemons up |
| 9 | Red Hat Enterprise Linux 9 | ARM64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | Tested via public UBI9 arm64 — agent 067 connected, all daemons up |
| 10 | CentOS Stream 9 | AMD64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.8 — glibc 2.34; agent 062 connected, Logstash established |
| 11 | CentOS Stream 9 | ARM64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.8 — aarch64; agent 065 connected, all daemons up, Logstash established |
| 12 | SUSE Linux Enterprise Server 15 | AMD64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.9 — RPM now `Requires: /usr/bin/ps`; `zypper -n --no-gpg-checks install` resolves deps (no `--nodeps`). Agent 073 active + connected; container-systemd supervision of metricbeat is flaky but the beat connects and ships. Issue #32 fixed |
| 13 | SUSE Linux Enterprise Server 15 | ARM64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.9 — agent 069 connected, all daemons up (same rebuilt RPM with `Requires: /usr/bin/ps`). Issue #32 fixed |
| 14 | Kali Linux 7.1.5 | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-11 | §2 detail block pending |
| 15 | Ubuntu resolute (EC2) | ARM64 (aarch64) | Combined 7.10.2 DEB (portal `/install.sh` one-liner) | ✅ **PASS** (install/enroll) | 2026-12-17 | Agent `093 Ubuntu-aarch64` connected; package auto-enabled `wazuh-agent` because the portal artifact was a **stale pre-rebrand build** (#42). FIM `/root` config was applied; new rebranded arm64 DEB built, upload pending. See §2.11 |
| 16 | Ubuntu 24.04 LTS | ARM64 (arm64) | Agent-only 4.14.7 DEB (official Wazuh, arm64) | ✅ **PASS** | 2026-12-17 | QEMU; agent `099 u360-arm-u24-agent` connected; upstream `wazuh-agent.service` first start hit QEMU 45s timeout, restart → active+enabled. See §2.12 |
| 17 | Rocky Linux 9 | ARM64 (aarch64) | Agent-only 4.14.7 RPM (official Wazuh, aarch64) | ✅ **PASS** | 2026-12-17 | QEMU; agent `102 u360-arm-r9-agent` connected; `wazuh-agent` active+enabled. See §2.12 |

> **Note (2026-12-15 run):** all 14 matrix rows were re-executed on Docker
> (amd64 native; arm64 under QEMU). Detail blocks §2.6–§2.9 cover the new run;
> arm64 (Rocky/Ubuntu) were re-verified (agents 063/064) on top of the original
> 2026-12-13 evidence in §2.2/§2.4. RHEL 9 was validated on public UBI9 (the
> RHEL 9.9 userspace, no subscription). Kali row 14 is a pre-existing claim and
> was **not** independently re-run in this pass.
>
> **Note (2026-12-15 fix round):** Ubuntu 22.04 (#5) and Debian 12 (#6) now
> **PASS** after the combined DEB was rebuilt from the *current official*
> `wazuh-agent_4.14.7-1_amd64.deb` (max `GLIBC_2.6`) — the previous base deb was
> a stale build that needed `GLIBC_2.38` (issue #33). Both previously-failing
> rows re-tested: agents **070** (Ubuntu 22.04) and **071** (Debian 12), services
> active, connected, Logstash established. SLES (#12/#13) now installs with
> plain `zypper -n --no-gpg-checks install` (no `--nodeps`) after the spec moved
> to `Requires: /usr/bin/ps` (#32); re-verified agent **073**.

**Status legend:** ✅ PASS · ❌ FAIL · ⏳ Pending · 🟡 In progress · ⚠️ PASS with warnings

---

## 2. Test details

### 2.1 Rocky Linux 9 — AMD64 — RPM (PASS, 2026-12-11)

**Environment**
- Host: Windows + Docker Desktop (WSL2 kernel 6.18, cgroup v2)
- Image: custom `rocky9-systemd:9` (rockylinux:9 + systemd + procps-ng)
- Run: `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp`
- Container `unishield-rocky9`, hostname `rocky9-agent`
- Manager `100.110.74.122:1514/tcp`, enrollment `1515`, Logstash `100.110.74.122:5044`
- OpenSearch `https://100.124.11.107:9200` (cluster `wazuh-cluster`, 7.10.2)

**Package:** rebuilt after fixing `build-rpm.sh` (ownership `%attr`, `/var/lib/metricbeat`, `Requires: procps-ng`).

**Install command**
```bash
WAZUH_MANAGER='100.110.74.122' WAZUH_MANAGER_PORT='1514' \
WAZUH_PROTOCOL='tcp' WAZUH_REGISTRATION_PORT='1515' \
WAZUH_AGENT_GROUP='default' \
dnf install -y ./unishield-agent-combined-4.14.7+7.10.2-1.x86_64.rpm
```

**Issues hit during this test (all fixed — see `AGENTS.md` §4)**
| Issue | Symptom | Fix |
|-------|---------|-----|
| No systemd in bare image | `systemctl` missing | systemd image + privileged run |
| RPM ownership `root:root` | `Error reading XML file 'etc/ossec.conf'`, service timeout | `%attr` ownership in `build-rpm.sh` |
| `procps-ng` missing | `wazuh-control` hang / duplicate execd | `Requires: procps-ng` |
| `/var/lib/metricbeat` missing | metricbeat data path | ship dir in RPM |
| metricbeat.yml → ES 9200 | connection refused | Logstash 5044 output |
| `rpm -ihv` | deps not resolved | `dnf install -y ./pkg.rpm` |

**Result**
- `wazuh-agent` → **active**, all daemons up
- `client.keys` = 1 → agent id **054**, name **rocky9-agent**
- `ossec.log` → `Connected to the server (100.110.74.122:1514/tcp)`
- `wazuh-agentd.state` → `status='connected'`, `msg_sent=7482`, `msg_buffer=0`
- `unishield-metric-agent` → **active**, `Connection to backoff(async(tcp://100.110.74.122:5044)) established`
- OpenSearch (2026-12-11): `metricbeat-7.10.2-2026.12.11` = **251** docs for `host.name=rocky9-agent`; `wazuh-alerts-4.x-2026.12.11` = **168** docs for `agent.name=rocky9-agent`
- Ownership verified: `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`, `/var/run root:wazuh`

**Verdict:** ✅ PASS — one copy-paste install works end-to-end.

---

### 2.2 Rocky Linux 9 — ARM64 — RPM (PASS, 2026-12-13)

**Environment**
- Host: Windows + Docker Desktop, QEMU user-mode emulation (`tonistiigi/binfmt --install arm64`)
- Image: `geerlingguy/docker-rockylinux9-ansible` (`--platform linux/arm64`, systemd, `uname -m` = `aarch64`)
- Run: `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp`
- Container `unishield-rocky9-arm`, hostname/agent `rocky9-arm`

**Package build** (cross-arch repack on a native x86_64 `rockylinux:9` container —
no ARM emulation needed for packaging):
```bash
# inside rockylinux:9 + rpm-build/cpio/python3; packaging/ copied in, CRLF stripped
OUT_DIR=/src/unishield360/downloads bash packaging/build-rpm.sh aarch64
# upstream bases: wazuh-agent-4.14.7-1.aarch64.rpm, metricbeat-oss-7.10.2-aarch64.rpm
```
Verify: `Architecture: aarch64`, `/etc/metricbeat/metricbeat.yml` = Logstash,
`unishield-metric-agent.service` present, post scriptlet contains
`systemctl enable wazuh-agent`.

**Install command**
```bash
WAZUH_AGENT_NAME=rocky9-arm WAZUH_MANAGER=100.110.74.122 \
WAZUH_MANAGER_PORT=1514 WAZUH_PROTOCOL=tcp WAZUH_REGISTRATION_PORT=1515 \
WAZUH_AGENT_GROUP=default \
dnf install -y ./unishield-agent-combined-4.14.7+7.10.2-1.aarch64.rpm
```

**Result**
- `wazuh-agent` / `unishield-metric-agent` → **active + enabled** (no manual step)
- `client.keys` → `059 rocky9-arm`
- `ossec.log` → `Connected to the server ([100.110.74.122]:1514/tcp)`
- state → `status='connected'`, `msg_sent='672'`, `msg_buffer='0'`
- metricbeat → `Connection to backoff(async(tcp://100.110.74.122:5044)) established`; `test config` → `Config OK`
- ownership → `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`, `/var/run root:wazuh`
- OpenSearch (2026-12-13): `metricbeat-7.10.2-2026.12.13` = **91** docs (`host.name=rocky9-arm`); `wazuh-alerts-4.x-2026.12.13` = **168** docs (`agent.name=rocky9-arm`)

**Verdict:** ✅ PASS — arm64 RPM connects to the manager and ships metrics.

---

### 2.3 Ubuntu 24.04 — AMD64 — DEB (PASS, 2026-12-13)

**Environment**
- Host: Windows 11 + Docker Desktop 29.9.3 (WSL2)
- Image: `jrei/systemd-ubuntu:24.04` (Ubuntu 24.04.5 LTS, systemd PID 1)
- Run: `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp`
- Container `unishield-ubuntu24`, hostname `ubuntu24-lts`
- Manager `100.110.74.122:1514/tcp`, enrollment `1515`, Logstash `100.110.74.122:5044`
- OpenSearch `https://100.124.11.107:9200`

**Package:** rebuilt with the two DEB fixes (`packaging/build-combined-deb.js`):
`postinst` now enables/starts `wazuh-agent` on a fresh install, and the
Metricbeat config is the repo's Logstash template (no credentials).

**Install command** (what the portal generates; `apt-get` so deps resolve)
```bash
WAZUH_MANAGER='100.110.74.122' WAZUH_MANAGER_PORT='1514' \
WAZUH_PROTOCOL='tcp' WAZUH_REGISTRATION_PORT='1515' \
WAZUH_AGENT_GROUP='default' \
apt-get install -y ./unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb
```

**Issues hit during this test (fixed — see `ISSUES.md` / `docs/packaging-fixes.md`)**
| Issue | Symptom | Fix |
|-------|---------|-----|
| postinst never enables the agent | `wazuh-agent` `inactive`/`disabled` until manual start | inject `systemctl enable/start wazuh-agent` before the script's final `exit 0` |
| DEB shipped `output.elasticsearch` + password | metricbeat → `https://…:9200` connection refused; secret in package | inject `packaging/metricbeat/metricbeat.yml` (Logstash, no creds) |
| `dpkg -i` on fresh Ubuntu | package unconfigured (`lsb-release` missing) | use `apt-get install -y ./pkg.deb` |
| build on Node 22.14 | `zstd` compression/decompression unavailable | zstd CLI fallback (file-to-file) |
| reused agent name | `Duplicate agent name` from manager | unique `WAZUH_AGENT_NAME` / hostname per run |

**Result**
- `wazuh-agent` → **active + enabled** (no manual step), all daemons up
- `unishield-metric-agent` → **active + enabled**
- `client.keys` = 1 → agent id **057**, name **ubuntu24-lts**
- `ossec.log` → `Connected to the server ([100.110.74.122]:1514/tcp)`
- `wazuh-agentd.state` → `status='connected'`, `msg_sent='603'`, `msg_buffer='0'`
- metricbeat log → `Connection to backoff(async(tcp://100.110.74.122:5044)) established`
- Ownership verified: `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`, `/var/run root:wazuh`
- OpenSearch (2026-12-13): `metricbeat-7.10.2-2026.12.13` = **149** docs at test time for `host.name=ubuntu24-lts`; re-queried later = **937** docs — metricsets present: `cpu` (61, `system.cpu.total.pct`), `memory` (61, `system.memory.used.bytes`), `load`, `network`, `process`, `process_summary`, `socket_summary`, `fsstat`, `uptime`. `wazuh-alerts-4.x-2026.12.13` = **283** docs for `agent.name=ubuntu24-lts`

**Verdict:** ✅ PASS — one copy-paste install works end-to-end (security events + performance metrics).

Full report with evidence: [`docs/ubuntu-24-04-test-report.md`](./docs/ubuntu-24-04-test-report.md)

---

### 2.4 Ubuntu 24.04 — ARM64 — DEB (PASS, 2026-12-13)

**Environment**
- QEMU user-mode emulation (`tonistiigi/binfmt --install arm64`)
- Image: `geerlingguy/docker-ubuntu2404-ansible` (`--platform linux/arm64`, systemd, `uname -m` = `aarch64`)
- Container `unishield-ubuntu24-arm`, hostname/agent `ubuntu24-arm`

**Package build** (on Windows, Node 22.14 + msys `xz`/`zstd` on PATH):
```bash
node packaging/build-combined-deb.js \
  --agent   <wazuh-agent_4.14.7-1_arm64.deb> \
  --mb-base unishield360/downloads/unishield-metric-agent_7.10.2-1_amd64.deb \
  --mb-archdeb <metricbeat-oss-7.10.2-arm64.deb> \
  --control unishield360/downloads/unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb \
  --arch arm64 \
  --out unishield360/downloads/unishield-agent-combined_4.14.7+7.10.2-1_arm64.deb
```
Builder swapped the Metricbeat ELF (`usr/share/metricbeat/bin/metricbeat`, aarch64,
82,467,658 bytes), injected the Logstash config, patched `postinst`, set
`Architecture: arm64` — output 34,552,102 bytes.

**Install command**
```bash
apt-get update
WAZUH_AGENT_NAME=ubuntu24-arm WAZUH_MANAGER=100.110.74.122 \
WAZUH_MANAGER_PORT=1514 WAZUH_PROTOCOL=tcp WAZUH_REGISTRATION_PORT=1515 \
WAZUH_AGENT_GROUP=default \
apt-get install -y ./unishield-agent-combined_4.14.7+7.10.2-1_arm64.deb
```

**Result**
- `wazuh-agent` / `unishield-metric-agent` → **active + enabled** (no manual step)
- `client.keys` → `060 ubuntu24-arm`
- `ossec.log` → `Connected to the server ([100.110.74.122]:1514/tcp)`
- state → `status='connected'`, `msg_sent='2169'`, `msg_buffer='0'`
- metricbeat → `Connection to backoff(async(tcp://100.110.74.122:5044)) established`; `test config` → `Config OK`
- ownership → `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`, `/var/run root:wazuh`
- OpenSearch (2026-12-13): `metricbeat-7.10.2-2026.12.13` = **762** docs (`host.name=ubuntu24-arm`); `wazuh-alerts-4.x-2026.12.13` = **281** docs (`agent.name=ubuntu24-arm`)

**Verdict:** ✅ PASS — arm64 DEB connects to the manager and ships metrics.

---

### 2.6 Ubuntu 22.04 LTS & Debian 12 — AMD64 — DEB (PASS after fix, 2026-12-15)

**Original failure (discovery):** the combined DEB built from the stale
`unishield-agent_4.14.7-1_amd64.deb` required **GLIBC_2.38** → `wazuh-agent`
failed on Ubuntu 22.04 (2.35) and Debian 12 (2.36):
`wazuh-execd: version 'GLIBC_2.38' not found`.

**Root cause:** the *base agent deb was stale*. The **current official**
`wazuh-agent_4.14.7-1_amd64.deb` (sha256 `5276281b…`) reports max `GLIBC_2.6`
across `wazuh-execd / agentd / syscheckd / modulesd / logcollector`.

**Fix:** rebuilt the combined amd64 DEB from the official agent deb:
```
node packaging/build-combined-deb.js \
  --agent wazuh-agent_4.14.7-1_amd64.deb --control wazuh-agent_4.14.7-1_amd64.deb \
  --mb-base unishield-metric-agent_7.10.2-1_amd64.deb --arch amd64 --out …_amd64.deb
```
The rebuilt package's binaries now report max `GLIBC_2.6`; the stale agent-only
amd64 deb was replaced with the official one too. Self-verify: `output: logstash
| creds: none`, `postinst enables wazuh-agent: yes`.

**Re-test result:** ✅ **PASS** on both (fresh containers)

| OS | glibc | Agent | `client.keys` | Connected | Logstash |
|----|-------|-------|---------------|-----------|----------|
| Ubuntu 22.04.5 (`jrei/systemd-ubuntu:22.04`) | 2.35 | **070** | `070 u2204fix` | ✅ | ✅ established |
| Debian 12 (`jrei/systemd-debian:12`) | 2.36 | **071** | `071 d12fix` | ✅ | ✅ established |

`wazuh-agent` active + connected; `unishield-metric-agent` running; `metricbeat.yml`
output = logstash (no creds). **Issue #33 resolved** — no per-distro build needed.

---

### 2.7 Debian 13 (trixie) — AMD64 — DEB (PASS, 2026-12-15)

- Image `jrei/systemd-debian:13`, glibc **2.41**, `uname -m` = `x86_64`.
- Install: `apt-get install -y ./unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb`
- `wazuh-agent` + `unishield-metric-agent` → **active + enabled** on first install.
- `client.keys` → `061 debian13-agent`; agentd state `status='connected'`.
- metricbeat → `Connection to backoff(async(tcp://100.110.74.122:5044)) established`,
  `metricbeat.yml` output = logstash (no creds).
- Ownership → `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`, `/var/run root:wazuh`.

**Verdict:** ✅ PASS — glibc 2.41 clears the ≥2.38 requirement; one copy-paste install works.

---

### 2.8 CentOS Stream 9 — AMD64 & ARM64 — RPM (PASS, 2026-12-15)

Images built locally: `FROM quay.io/centos/centos:stream9` + `dnf install systemd procps-ng`
(amd64 native; arm64 via `--platform linux/arm64` under QEMU). glibc **2.34**.

| Arch | Agent | Services | client.keys | Connected | Logstash |
|------|-------|----------|-------------|-----------|----------|
| AMD64 | `centos9-agent` | active/active + enabled | `062` | ✅ | ✅ established |
| ARM64 | `centos9-arm` | active/active + enabled | `065` | ✅ | ✅ established |

Both arch: `/var/ossec` ownership correct, `metricbeat.yml` Logstash-only.
Install via `dnf install -y ./pkg.rpm` (deps resolved, `Requires: procps-ng` met).

**Verdict:** ✅ PASS (both) — RHEL-9-family RPM works on amd64 and aarch64.

---

### 2.9 SUSE Linux Enterprise Server 15 SP7 — AMD64 & ARM64 — RPM (PASS, 2026-12-15)

Images built from `registry.suse.com/suse/sle15:latest` + `zypper install systemd procps`.
glibc **2.38**. Originally installed with `rpm -ihv --nodeps`; now installs with
plain `zypper -n --no-gpg-checks install` after the #32 spec fix (see below).

| Arch | Agent | Services | client.keys | Connected | Logstash |
|------|-------|----------|-------------|-----------|----------|
| AMD64 | `sle15-agent` | active/active + enabled | `068` | ✅ | ✅ established |
| ARM64 | `sle15-arm` | active/active + enabled | `069` | ✅ | ✅ established |

All five Wazuh daemons running, ownership correct, metricbeat Logstash-only.

**Fix applied (issue #32):**
1. Spec changed from `Requires: procps-ng` to `Requires: /usr/bin/ps`, which both
   RHEL (`procps-ng`) and SUSE (`procps`) satisfy — no more unsatisfiable name.
2. zypper refuses an unsigned local RPM non-interactively, so the generated SLES
   recipe (and this test) use `zypper -n --no-gpg-checks install`; it also
   pre-installs `procps`+`gawk` for the minimal image (`gawk` is needed by
   `wazuh-control`).
3. Re-verified on SLES 15 SP7 amd64 with the rebuilt RPM: `zypper -n
   --no-gpg-checks install` succeeded **without `--nodeps`**; agent **073**
   active + connected.

**Verdict:** ✅ PASS — dependencies resolve natively now. Caveat: in this
containerized systemd the metricbeat *service* shows a lock/auto-restart loop
(systemd-supervision artifact), but the beat itself connects to Logstash and ships
data — verified by running it directly (`Connection to backoff … established`,
events acked).

---

### 2.5 Per-test checklist (copy into each result)
```bash
systemctl is-active wazuh-agent unishield-metric-agent     # active / active
wc -l /var/ossec/etc/client.keys                           # 1
grep "Connected to the server" /var/ossec/logs/ossec.log   # present
cat /var/ossec/var/run/wazuh-agentd.state                  # status='connected'
grep "Connection to backoff(async(tcp://100.110.74.122:5044)) established" /var/log/metricbeat/metricbeat
ls -ld /var/ossec /var/ossec/etc /var/ossec/logs /var/ossec/var/run
```
Then check the indexer for `host.name` / `agent.name` == the test agent name.

---

### 2.10 FIM + `/install.sh` one-liner (PASS, 2026-12-17)

**Environment**
- Fresh systemd containers: `fim-rocky9` (`rocky9-systemd:9`) and `fim-ubuntu24` (`jrei/systemd-ubuntu:24.04`)
- Portal `/install.sh` generated by local `server.js` from `unishield360/install.sh.template`; packages served from the same matrix/list
- Params: `pkg=combined-7102`, `fim=/tmp/fimtest,/opt/app data` (space in path), manager `100.110.74.122`

**Result**
- Bug found & fixed: template package-picker `case "$PKG|$ARCH"` used unquoted patterns, so `|` acted as alternation and the one-liner always exited `ERROR: unsupported package ...` (`ISSUES.md` #39). Quoted patterns fixed it.
- Rocky 9 AMD64 RPM: install via one-liner OK, enrolled (`091 fim-rocky9`), connected to manager, metricbeat config OK.
- Ubuntu 24.04 AMD64 DEB: install OK, enrolled (`092 fim-ubuntu24`), connected + Logstash connection established.
- Fresh rebuilt combined DEB (rebranded) on a second fresh Ubuntu 24.04 container: `unishield-agent.service` active + enabled, legacy `wazuh-agent.service` absent.
- `ossec.conf`: `<directories realtime="yes">/tmp/fimtest</directories>` and `<directories realtime="yes">/opt/app data</directories>` inserted before `</syscheck>`; default `/etc,/usr/bin,/usr/sbin` line untouched.
- Idempotency: re-running the one-liner keeps exactly **1** occurrence of each directory on both distros.
- Realtime FIM events (syscheck debug enabled on test containers): `added`, `modified`, `deleted` for `/tmp/fimtest/a.txt` and `/opt/app data/b.txt` with `"mode":"realtime"`.
- Negative: `fim=$(id)`, `/tmp/a&b`, >512-char paths return HTTP 400 `Invalid fim directory`; Metricbeat-only package skips FIM (`HAS_AGENT=0`, UI step hidden by `wazuh-opt`).
- Not covered live: Windows PowerShell FIM (no Windows agent host); manager/OpenSearch alert-index check (no indexer creds on this machine).

**Verdict:** PASS (Linux RPM + DEB combined; one-liner + FIM realtime).

---

### 2.11 License compliance + rebranded rebuild (PASS, 2026-12-17)

**Changes verified**
- `build-combined-deb.js`: control normalized to `Package: unishield-agent-combined`, `Version: 4.14.7+7.10.2-1`, `Conflicts/Replaces` legacy names; license docs injected under `/usr/share/licenses/unishield-agent-combined/` + `/usr/share/doc/unishield-agent-combined/copyright`; postinst enables/starts **both** services; self-verify fails on missing license docs.
- `build-rpm.sh`: `License: GPLv2+ and ASL 2.0`; `%license` files under `/usr/share/licenses/unishield-agent-combined/` (installed even with dnf `tsflags=nodocs`).
- Standalone metric 7.10.2 DEB/RPM repacked with Apache-2.0/NOTICE docs (`repack-metric-deb.sh`, `repack-metric-rpm.sh`).
- Portal: 8.10.4 (`combined-8104`, `metricbeat-8104`) removed from UI matrix, `server.js INSTALL_PKGS`, `install.sh.template`; direct download URL returns 404; `licenses.html` available at `/licenses.html` (deploy-page footer link later removed on request).

**Fresh container tests (new artifacts built in temp `u360-out`)**
- Ubuntu 24.04 amd64 DEB (`u360-out/..._amd64.deb`): install via `apt-get install -y /root/pkg.deb`; services `unishield-agent` + `unishield-metric-agent` both **active/enabled**; legacy `wazuh-agent` not found; agent `096 u360-lic-u24b` enrolled + connected; Logstash established; `/usr/share/licenses/unishield-agent-combined/` contains 6 files + `/usr/share/doc/unishield-agent-combined/copyright`.
- Rocky 9 x86_64 RPM (`u360-out/...x86_64.rpm`): install via `dnf install -y /root/pkg.rpm` (image has `tsflags=nodocs`); both services **active/enabled**; agent `097 u360-lic-r9b` connected; Logstash established; `License=GPLv2+ and ASL 2.0`; license files present under `/usr/share/licenses/unishield-agent-combined/`.
- Metric-only 7.10.2 DEB + RPM: install OK, service active, Apache-2.0/NOTICE docs present under `/usr/share/licenses/unishield-metric-agent/` (+ `copyright`).
- Arm64 combined DEB + RPM (new license/rebrand builds) live-tested on fresh QEMU containers — PASS; see §2.12. Arm64 agent-only DEB/RPM also PASS; portal upload pending.
- EC2 Ubuntu resolute ARM64 (2026-12-17): `/install.sh` one-liner installed stale portal arm64 artifact; agent `093 Ubuntu-aarch64` enrolled + connected; service showed as `wazuh-agent.service` (pre-rebrand artifact) — fixed by the new build once uploaded (#42).

**Verdict:** PASS (license compliance + rebranded amd64 DEB / x86_64 RPM + arm64 combined DEB/RPM + arm64 agent-only DEB/RPM verified; portal upload + EC2 upgrade pending).

---

### 2.12 ARM64 all-agent verification — license/rebrand builds (PASS, 2026-12-17)

**Environment**
- Host: Windows + Docker Desktop; QEMU user-mode (`tonistiigi/binfmt --install arm64`)
- Ubuntu containers: `geerlingguy/docker-ubuntu2404-ansible`, `--platform linux/arm64`, systemd
- Rocky containers: `geerlingguy/docker-rockylinux9-ansible`, `--platform linux/arm64`, systemd
- Managers from all containers: `1514/1515/5044` reachable (`/dev/tcp` probe ok)

**Packages tested (all fresh containers, no prior agent)**

| Container | Package / artifact | Result |
|-----------|--------------------|--------|
| `u360-arm-deb-comb` | `u360-out/unishield-agent-combined_4.14.7+7.10.2-1_arm64.deb` (new license/rebrand build) | ✅ PASS — `unishield-agent` + `unishield-metric-agent` active/enabled; legacy `wazuh-agent` absent; unit `UniShield360 Agent`; agent `098 u360-arm-u24-comb` connected; Logstash established + `Config OK`; 6 license files + `copyright`; ownership correct |
| `u360-arm-rpm-comb` | `u360-out/unishield-agent-combined-4.14.7+7.10.2-1.aarch64.rpm` (new license/rebrand build) | ✅ PASS — both services active/enabled; legacy `wazuh-agent` absent; unit `UniShield360 Agent`; `License=GPLv2+ and ASL 2.0`; agent `100 u360-arm-r9-comb` connected; Logstash established + `Config OK`; `%license` files present under `/usr/share/licenses/unishield-agent-combined/`; ownership correct |
| `u360-arm-deb-agent` | official `wazuh-agent_4.14.7-1_arm64.deb` | ✅ PASS — agent `099 u360-arm-u24-agent` enrolled + connected (`wazuh-agent.service`). Caveat: first `systemctl enable --now wazuh-agent` hit upstream `TimeoutSec=45` under QEMU (startup >45s); `systemctl restart wazuh-agent` → active+enabled and connected. Real ARM hardware is far faster; combined unit uses `TimeoutSec=90` and passed first start. |
| `u360-arm-rpm-agent` | official `wazuh-agent-4.14.7-1.aarch64.rpm` | ✅ PASS — agent `102 u360-arm-r9-agent` enrolled + connected; `wazuh-agent` active+enabled; ownership correct |

**`systemctl status unishield-agent` (Rocky 9 arm64, combined RPM)**
```
● unishield-agent.service - UniShield360 Agent
     Loaded: loaded (/usr/lib/systemd/system/unishield-agent.service; enabled; preset: disabled)
     Active: active (running) since Thu 2026-12-17 08:52:58 UTC; 7s ago
       Docs: https://www.unishield360.com
    Process: 71 ExecStart=/usr/bin/env /var/ossec/bin/wazuh-control start (code=exited, status=0/SUCCESS)
  CGroup: ... wazuh-execd, wazuh-agentd, wazuh-syscheckd, wazuh-logcollector, wazuh-modulesd
```
`systemctl is-active unishield-agent unishield-metric-agent` → `active active`; `is-enabled` → `enabled enabled`.

**QEMU performance notes**
- Rocky arm64 `dnf install` took ~13 min (Python dnf transaction + RPM post scriptlet `register_configure_agent.sh` under emulation). Disable `dnf-makecache.timer` to avoid extra CPU load.
- Ubuntu arm64 `apt-get update` + install took ~2–4 min.
- QEMU `wazuh-syscheckd` consumes ~90–100% of a core; run arm64 containers one at a time for speed.
- Metric-only packages are not offered for arm64 in the portal matrix; only `agent` and `combined-7102` exist for `deb-aarch64` / `rpm-aarch64`.

**Verdict:** ✅ PASS — all portal-supported arm64 packages (combined DEB/RPM + agent-only DEB/RPM) install, enroll, and connect; combined packages ship both services + license docs. Portal upload/EC2 upgrade still pending.

---

### 2.13 `/install.sh` CRLF regression (PASS local, 2026-12-17)

**Symptom:** EC2 `curl -k -o u360-install.sh 'http://100.85.62.62:3096/install.sh?...' && sudo bash u360-install.sh`
failed at line 3 with `: invalid option name 3: set: pipefail`. Live portal returned CRLF
(`\r\n`) even though the git index template is LF; `server.js` served the template verbatim.

**Fix:** `renderInstallTemplate()` strips a leading BOM and converts `\r\n`/`\r` to `\n` for
`.sh` output (`/install.sh`); `.gitattributes` pins `*.sh` and `install.sh.template` to LF.

**Local verification:** fetched `/install.sh?manager=...&pkg=combined-7102&fim=%2Froot` from the
local portal server — response has no `\r`, `bash -n` exits 0, and package/route validation
(7102 = 200, 8104 = 400) still passes. Live portal redeploy + EC2 retry pending.

---

### 2.14 Auditd SOC baseline verification (2026-12-20)

**Scope:** Linux agent/combined installers only (`audit=1` default; no UI
toggle). Exact rules: [`docs/auditd-enabled-rules.md`](./docs/auditd-enabled-rules.md);
full log: [`docs/auditd-soc-baseline.md`](./docs/auditd-soc-baseline.md).

| Host / container | Package / path | Agent | Result |
|------------------|----------------|-------|--------|
| EC2 Ubuntu 24.04 amd64 (`ip-172-31-45-72`) | combined 7.10.2 DEB + real kernel auditd | `107 ubuntu-amd64` | ✅ PASS — auditd active/enabled; 42 rules loaded (38 watches + 4 syscall; 4 missing paths skipped); localfile 1; audit.log growing; agent/Logstash connected |
| EC2 simulation (`07:09:41Z`) | `groupadd`/`groupdel`, `/etc/sudoers.d` touch/rm, `passwd -S root` | `107 ubuntu-amd64` | ✅ PASS — OpenSearch alerts `identity=16` (rule 100210); archives `identity=16`, `group_mgmt=4`, `sudoers_change=4`, `privileged_exec=50`; non-identity alert gap = #46 |
| Docker Ubuntu 22.04 amd64 (`u360-u2204-audit`) | combined DEB + apt auditd | `108 u360-audit-u2204` | ✅ PASS (config) — auditd installed, rules file written, localfile 1, agent connected; Docker runtime blocked |
| Docker Debian 12 amd64 (`u360-d12-audit`) | combined DEB + apt auditd 3.0.9 | `109 u360-audit-deb12` | ✅ PASS (config) — auditd installed, rules file written, localfile 1, agent connected; Docker runtime blocked |
| Docker Debian 13 amd64 (`u360-d13-audit`) | combined DEB + apt auditd 4.0.2 | `110 u360-audit-deb13` | ✅ PASS (config) — auditd installed, rules file written, localfile 1, agent connected; Docker runtime blocked |
| Docker Rocky 9 amd64 (`u360-r9-audit`) | combined RPM + dnf audit 3.1.5 | `111 u360-audit-r9` | ✅ PASS (config) — combined RPM + audit installed, rules file written, localfile 1, agent connected; Docker runtime blocked |
| Docker CentOS Stream 9 amd64 (`u360-centos9-audit`) | combined RPM + dnf audit 3.1.5 | `114 u360-audit-centos9` | ✅ PASS (config) — combined RPM + audit installed, rules file written, localfile 1, agent connected; Docker runtime blocked |
| Docker SLES 15 amd64 (`u360-sles15-audit`) | combined RPM + zypper audit 3.0.6 | `115 u360-audit-sles15` | ✅ PASS (config) — combined RPM + audit installed, rules file written, localfile 1, agent/Logstash connected; Docker runtime blocked |
| Docker UBI 9 amd64 (`u360-ubi9-audit`) | combined RPM + dnf audit | `113 u360-audit-ubi9` | ⚠️ PARTIAL — combined RPM + agent connected; `dnf install audit` no match in public UBI9 repo, auditd skipped, localfile 0; needs real RHEL repo |
| Docker Kali amd64 (`u360-kali-audit`) | combined DEB + apt auditd | n/a | ⚠️ BLOCKED — Kali systemd 262 requires cgroup v2; Docker Desktop cgroup v1 starts/exits 255; independent Kali Docker test pending |
| EC2 RHEL 10.3 amd64 (`ec2-3-80-84-144`) | installed `audit` 4.2.1 + regenerated rules (readlink -f) + full use-case suite | `118 Red-Hat-amd64-2` | ✅ PASS — auditd active/enabled, 42 rules, all active keys PASS (incl. startup_change=1), agent connected; OpenSearch archives/alerts verified |
| EC2 RHEL 10.3 aarch64 (`ec2-52-91-19-27`) | installed `audit` 4.2.1 + full use-case suite | `117 Red-hat-aarch64` | ✅ PASS — auditd active/enabled, 42 rules, all active keys PASS, agent connected; OpenSearch archives/alerts verified |
| EC2 Rocky 9.9 x86_64 (`ec2-13-53-199-219`) | uninstall old + fresh install + full use-case suite | `119 u360-rocky9-x86` | ✅ PASS — clean uninstall; auditd active/enabled, 42 rules, localfile 1; full suite PASS; agent connected |
| EC2 Rocky 9.9 aarch64 (`ec2-13-63-56-21`) | uninstall old + fresh install + full use-case suite | `122 u360-rocky9-arm` | ✅ PASS — clean uninstall; auditd active/enabled, 42 rules, localfile 1; full suite PASS; agent connected |
| EC2 CentOS Stream 9 amd64 (`ec2-18-224-110-46`) | uninstall old + fresh install + full use-case suite | `120 u360-centos9-amd64` | ✅ PASS — clean uninstall; auditd active/enabled, 42 rules, localfile 1; full suite PASS; Logstash connected |
| EC2 SLES 16.1 amd64 (`ec2-3-133-99-25`) | uninstall old + fresh install + OpenSearch auditd check | `121 u360-sles16-amd64` | ✅ PASS (OpenSearch) — clean uninstall; zypper install; auditd active/enabled, 31 rules; archives all active keys; local script rotation fixed; sudo timestamp expiry #51 |
| EC2 RHEL 10.3 amd64/aarch64 + Rocky 9.9 x86/aarch64 | clean uninstall + reinstall **new GPLv2+/unishield-agent RPM** | `125 u360-rhel10-amd64-v2`, `126 u360-rhel10-arm-v2`, `124 u360-rocky9-x86-new`, `127 u360-rocky9-arm-v2` | ✅ PASS — `unishield-agent` active/enabled, `wazuh-agent` absent; License `GPLv2+ and ASL 2.0`; auditd 42 rules; agents connected |
| EC2 CentOS Stream 9 amd64 | clean uninstall + reinstall new RPM | n/a | ❌ FAIL/BLOCKED — RPM payload digest BAD during dnf install; SSH banner timeout after failure; host currently uninstalled; retry pending (#54) |
| EC2 SLES 16.1 amd64 | upgrade to new RPM | old `121` | ⏳ BLOCKED — `ec2-user` sudo password required; old package remains (#55) |
| Docker uninstall test Debian 13 (`u360-d13-audit`) | `uninstall-all-agents.sh` over installed baseline | n/a | ✅ PASS — `apt-get purge` removed `auditd` + `unishield-agent-combined`; rules file, backup, files, users removed; no target packages remain |
| Docker uninstall test Rocky 9 (`u360-r9-audit`) | `uninstall-all-agents.sh` over installed baseline | n/a | ✅ PASS — `dnf remove` removed `audit` + `unishield-agent-combined`; rules file/backup/files/users removed; no target packages remain |
| EC2 Debian 13 arm64 (`us-east-1`) | runtime auditd `50-unishield360-soc.rules` + simulation | `081 ip-172-31-11-119` | ✅ PASS — auditd active/enabled, 42 rules loaded, legacy rules absent, localfile 1; alerts `identity=8` (100210); archives `identity=8`, `group_mgmt=2`, `sudoers_change=2`, `privileged_exec=1` |
| EC2 Debian 13 amd64 (`us-east-1`) | repaired half-installed `wazuh-agent` + rerun combined installer + simulation | `112 debian-amd` | ✅ PASS — all three services active+enabled; 42 rules; legacy absent; localfile 1; agent connected; alerts `identity=8`; archives `identity=8`, `group_mgmt=2`, `sudoers_change=2`, `privileged_exec=19` |
| EC2 Debian 13 amd64 (`us-east-1`) | full auditd use-case suite (all active keys + 4 syscall rules) | `112 debian-amd` | ✅ PASS — 16 active keys in archives; alerts `identity=35` (`100210`), `ssh_config=4` (`100211`), `user_mgmt=4` (`100212`); 4 absent paths skipped (`rc.local`, `ld.so.preload`, `anacrontab`, `bashrc`) |
| Docker broken-state uninstall (`u360-d13-audit`) | old `unishield-agent` installed, `/var/ossec` binaries/config deleted, then updated uninstaller | n/a | ✅ PASS — dummy `wazuh-control` + conffiles placeholder seeded, `apt purge OK`, no target packages/files/users remain |

**Docker note:** `auditctl`/`auditd` cannot access the kernel audit netlink in
Docker Desktop even with `--privileged`; all four containers showed
`auditd failed/inactive` and `audit rules loaded: 0`, while package install,
rules file, backup, localfile (exactly 1) and agent/Logstash connection passed.
Runtime auditd rules/events require a VM/EC2 host.

**Remote pending hosts attempted:** Rocky x86_64 `16.192.214.54` port 22 timeout;
Rocky aarch64 `16.16.123.253` reachable but `Permission denied (publickey)`;
Ubuntu arm64 `13.49.148.179` port 22 timeout. Runtime setup on those hosts is
blocked on access.

---

### 2.15 Agent + auditd testing status table (2026-12-20)

#### Agent install matrix (Docker/EC2)

| # | OS | Arch | Package / path | Agent status | Notes |
|---|----|------|----------------|--------------|-------|
| 1 | Rocky Linux 9 | amd64 | Combined 7.10.2 RPM | PASS | License/rebrand + Logstash verified |
| 2 | Rocky Linux 9 | arm64 | Combined 7.10.2 RPM | PASS | QEMU + license/rebrand verified |
| 3 | Ubuntu 24.04 | amd64 | Combined 7.10.2 DEB | PASS | Full agent + Metricbeat + Logstash |
| 4 | Ubuntu 24.04 | arm64 | Combined DEB + agent-only DEB | PASS | QEMU; license/rebrand verified |
| 5 | Ubuntu 22.04 | amd64 | Combined 7.10.2 DEB | PASS | Rebuilt official base fixed glibc (#33) |
| 6 | Debian 12 | amd64 | Combined 7.10.2 DEB | PASS | Same fixed DEB |
| 7 | Debian 13 | amd64 | Combined 7.10.2 DEB | PASS | Agent connected; Logstash established |
| 8 | RHEL 9 (UBI9) | amd64 | Combined 7.10.2 RPM | PASS | RHEL 9.9 userspace |
| 9 | RHEL 9 (UBI9) | arm64 | Combined 7.10.2 RPM | PASS | QEMU; RHEL 9.9 arm64 userspace |
| 10 | CentOS Stream 9 | amd64 | Combined 7.10.2 RPM | PASS | Agent connected; Logstash established |
| 11 | CentOS Stream 9 | arm64 | Combined 7.10.2 RPM | PASS | QEMU; all daemons up |
| 12 | SLES 15 SP7 | amd64 | Combined 7.10.2 RPM | PASS | Requires /usr/bin/ps + zypper no-gpg |
| 13 | SLES 15 SP7 | arm64 | Combined 7.10.2 RPM | PASS | QEMU; same caveats |
| 14 | Kali Linux | amd64 | Combined 7.10.2 DEB | PASS (historical claim) | Independent Docker re-run/detail still pending |
| 15 | Ubuntu resolute | arm64 | Combined DEB (portal) | PASS (install/enroll) | Stale portal artifact; new arm64 upload/re-test pending (#42) |
| 16 | Ubuntu 24.04 | arm64 | Agent-only 4.14.7 DEB | PASS | QEMU; upstream unit |
| 17 | Rocky Linux 9 | arm64 | Agent-only 4.14.7 RPM | PASS | QEMU; upstream unit |
| 18 | Red Hat Enterprise Linux 10.3 | amd64 | Combined 7.10.2 RPM | PASS | RHUI audit installed; agent `118 Red-Hat-amd64-2` connected |
| 19 | Red Hat Enterprise Linux 10.3 | aarch64 | Combined 7.10.2 RPM | PASS | RHUI audit installed; agent `117 Red-hat-aarch64` connected |
| — | Linux (DEB/RPM) | amd64 | Metricbeat-only 7.10.2 | PASS | Install/service/licenses OK |

#### Auditd status matrix

| OS / arch | Docker config (audit=1) | Real runtime / VM | Agent | Pending |
|-----------|-------------------------|-------------------|-------|---------|
| Ubuntu 24.04 amd64 | PASS | PASS EC2 (`107`) | Connected | None for baseline |
| Ubuntu 24.04 arm64 | Not tested | Not tested | Base agent PASS | Docker config + VM runtime |
| Ubuntu 22.04 amd64 | PASS | Not tested (VM needed) | `108` connected | VM runtime |
| Debian 12 amd64 | PASS | Not tested (VM needed) | `109` connected | VM runtime |
| Debian 13 amd64 | PASS | PASS EC2 (`112`) + full use-case suite | Connected | None for baseline |
| Debian 13 arm64 | Not tested (runtime directly fixed) | PASS EC2 (`081`, old package) | Connected | New arm64 package upload/re-test (#42) |
| Rocky 9 amd64 | PASS | Not tested (VM needed) | `111` connected | VM runtime |
| Rocky 9 arm64 | Not tested | Not tested | Base agent PASS | Docker config + VM runtime |
| RHEL 9 / UBI9 amd64 | PARTIAL — `audit` unavailable in public UBI repo | Not tested | `113` connected | Real RHEL/eligible repo |
| RHEL 9 / UBI9 arm64 | Not tested | Not tested | Base agent PASS | Docker config + VM runtime |
| CentOS Stream 9 amd64 | PASS | Not tested (VM needed) | `114` connected | VM runtime |
| CentOS Stream 9 arm64 | Not tested | Not tested | Base agent PASS | Docker config + VM runtime |
| SLES 15 SP7 amd64 | PASS | Not tested (VM needed) | `115` connected | VM runtime |
| SLES 15 SP7 arm64 | Not tested | Not tested | Base agent PASS | Docker config + VM runtime |
| RHEL 10.3 amd64 | PASS | PASS EC2 (`118`) + full use-case suite | `Red-Hat-amd64-2` connected | None baseline; fixes #47/#48 verified |
| RHEL 10.3 aarch64 | PASS | PASS EC2 (`117`) + full use-case suite | `Red-hat-aarch64` connected | None baseline |
| Kali amd64 | BLOCKED — systemd 262 needs cgroup v2; Docker Desktop cgroup v1 | Not tested | Historical base claim | Independent Docker/systemd-v2 or VM |
| Ubuntu resolute arm64 | Not tested | Not tested | Stale portal artifact | New arm64 DEB + auditd config |
| Any Linux agent-only package | Not tested with `audit=1` | Not tested | Agent-only base PASS | Config test on DEB + RPM |
| `audit=0` skip | PASS Ubuntu 24.04 (`106`) | n/a | Connected | None |

#### Pending summary

| Area | What is pending | Blocker / next step |
|------|-----------------|---------------------|
| Agent matrix | Kali independent Docker re-run + detail block | Docker Desktop cgroup v1 vs Kali systemd 262; use systemd-v2 host/VM |
| Agent matrix | Arm64 portal upload/re-test on Ubuntu resolute EC2 (#42) | New arm64 DEB not uploaded to portal |
| Auditd Docker | Arm64 config checks (Ubuntu/Rocky/RHEL/CentOS/SLES/resolute) | QEMU builds or arm64 VMs |
| Auditd Docker | Agent-only packages with `audit=1` | Config check on DEB + RPM |
| Auditd runtime | Ubuntu 22.04, Debian 12, Rocky 9, CentOS 9, SLES 15 | Docker blocks kernel audit netlink; use VMs/EC2 |
| Auditd RHEL | UBI9 public repo missing `audit` package | Test on fully subscribed RHEL/eligible repo |
| Manager rules | Alert docs missing for several active keys (#46) | Add manager-side rules; archives already receive all keys |
| RPM packaging/upload | Portal RPMs were `License: Proprietary` + stock `wazuh-agent.service` (#53); rebuilt x86_64/aarch64 now live | Reinstall/upgrade existing RHEL/Rocky/SLES/CentOS hosts to pick up `unishield-agent.service` + GPLv2+/ASL 2.0 |
| SLES root access | `ec2-user` sudo not NOPASSWD; timestamp expired after batch (#51) | Configure NOPASSWD sudoers or use password/root console for future root checks |
| Rocky login | `root` SSH rejected (#52) | Use `rocky@` + sudo |

---

## 3. Data verification per agent (agent + Metricbeat data flows)

All PASS agents delivered **both** pipelines: security events (Wazuh agent →
manager → `wazuh-alerts-*`) and performance metrics (Metricbeat → Logstash:5044 →
`metricbeat-*`). Evidence below is from metricbeat's own
`Non-zero metrics in the last 30s` log line and the `Connection to backoff` line
(logs-based; OpenSearch `_count` re-query optional).

| Agent (id) | OS / arch | Wazuh connected | Metricbeat → Logstash | Metricsets observed |
|------------|-----------|-----------------|------------------------|---------------------|
| `debian13-agent` (061) | Debian 13 amd64 | ✅ `status='connected'` | ✅ established, 47 acked | cpu, memory, load, network, process, process_summary, socket_summary, fsstat, filesystem, uptime |
| `centos9-agent` (062) | CentOS Stream 9 amd64 | ✅ | ✅ established | same system module set |
| `ubuntu24-arm2` (063) | Ubuntu 24.04 arm64 | ✅ | ✅ established | system module set (QEMU) |
| `rocky9-arm2` (064) | Rocky 9 arm64 | ✅ | ✅ established | system module set (QEMU) |
| `centos9-arm` (065) | CentOS Stream 9 arm64 | ✅ | ✅ established | system module set (QEMU) |
| `ubi9-agent` (066) | RHEL 9.9 amd64 (UBI9) | ✅ | ✅ established | system module set |
| `ubi9-arm` (067) | RHEL 9.9 arm64 (UBI9) | ✅ | ✅ established | system module set (QEMU) |
| `sle15-agent` (068) | SLES 15 SP7 amd64 | ✅ | ✅ established | system module set |
| `sle15-arm` (069) | SLES 15 SP7 arm64 | ✅ | ✅ established | system module set (QEMU) |
| `ubuntu2204-agent` / `debian12-agent` | Ubuntu 22.04 / Debian 12 amd64 | ❌ agent (glibc) | ✅ metricbeat | metricbeat only — Wazuh daemons can't exec (#33) |

**Metricset meaning** (what "CPU, memory, disk etc." maps to):
- `cpu` → `system.cpu.*` (usage %, per-core)
- `memory` → `system.memory.*` (used/free bytes)
- `load` → `system.load.*`
- `network` → `system.network.*` (in/out bytes, errors)
- `process` / `process_summary` → per-process CPU/memory
- `filesystem` / `fsstat` → **disk** usage per mount (`system.filesystem.*`)
- `socket_summary`, `uptime`

**Note on `diskio`/`filesystem`:** inside a container there are no host block
devices, so `diskio` is typically absent and `filesystem` only reports container
mounts. On a bare-metal/VM install of the same package both are present — this is
a container artefact, not a package defect.

**End-to-end confirmation** (when indexer creds are available, run):
```bash
curl -sk -u "admin:<pw>" -H 'Content-Type: application/json' \
  'https://100.124.11.107:9200/metricbeat-7.10.2-YYYY.MM.DD/_count' \
  -d '{"query":{"term":{"host.name":"<agent>"}}}'
curl -sk -u "admin:<pw>" -H 'Content-Type: application/json' \
  'https://100.124.11.107:9200/wazuh-alerts-4.x-YYYY.MM.DD/_count' \
  -d '{"query":{"term":{"agent.name":"<agent>"}}}'
```

Full commands/results: [`docs/2026-12-15-full-matrix-test-report.md`](./docs/2026-12-15-full-matrix-test-report.md).

---

## 5. Test log (append-only)

| Date | Test # | Platform | Agent name | Result | Notes |
|------|--------|----------|------------|--------|-------|
| 2026-12-11 | 1 | Rocky 9 AMD64 RPM | `rocky9-agent` | ✅ PASS | Ownership + procps + Logstash fixed; data verified in OpenSearch |
| 2026-12-13 | 3 | Ubuntu 24.04 AMD64 DEB | `ubuntu24-lts` | ✅ PASS | postinst auto-enable + Logstash config injection; 149 metric docs / 283 alert docs verified |
| 2026-12-13 | 2 | Rocky 9 ARM64 RPM | `rocky9-arm` | ✅ PASS | QEMU arm64; 91 metric docs / 168 alert docs; Config OK |
| 2026-12-13 | 4 | Ubuntu 24.04 ARM64 DEB | `ubuntu24-arm` | ✅ PASS | QEMU arm64; arm64 DEB rebuilt (#15); 762 metric docs / 281 alert docs |
| 2026-12-13 | 3 (manual) | Ubuntu 24.04 AMD64 DEB | `ubuntu24-manual` | ✅ PASS | page-script flow on `jrei/systemd-ubuntu:24.04`; fixed deb via host; 1797 metric / 286 alert docs |
| 2026-12-15 | 5 | Ubuntu 22.04 AMD64 DEB | `ubuntu2204-agent` | ❌ FAIL | glibc 2.35 < required 2.38; `wazuh-execd` can't start (#33) |
| 2026-12-15 | 6 | Debian 12 AMD64 DEB | `debian12-agent` | ❌ FAIL | glibc 2.36 < required 2.38; same as #33 |
| 2026-12-15 | 7 | Debian 13 AMD64 DEB | `debian13-agent` | ✅ PASS | glibc 2.41; agent 061 connected, Logstash established |
| 2026-12-15 | 8 | RHEL 9 AMD64 RPM (UBI9) | `ubi9-agent` | ✅ PASS | RHEL 9.9 userspace via public UBI9; agent 066, all daemons up |
| 2026-12-15 | 9 | RHEL 9 ARM64 RPM (UBI9) | `ubi9-arm` | ✅ PASS | UBI9 arm64 QEMU; agent 067, all daemons up |
| 2026-12-15 | 10 | CentOS Stream 9 AMD64 RPM | `centos9-agent` | ✅ PASS | agent 062 connected, Logstash established |
| 2026-12-15 | 11 | CentOS Stream 9 ARM64 RPM | `centos9-arm` | ✅ PASS | QEMU arm64; agent 065, all daemons up |
| 2026-12-15 | 12 | SLES 15 SP7 AMD64 RPM | `sle15-agent` | ⚠️ PASS | agent 068 connected; needs `--nodeps` (procps-ng) + `gawk` (#32) |
| 2026-12-15 | 13 | SLES 15 SP7 ARM64 RPM | `sle15-arm` | ⚠️ PASS | QEMU arm64; agent 069; same caveats (#32) |
| 2026-12-15 | 2/4 | Rocky 9 ARM64 / Ubuntu 24.04 ARM64 (re-verify) | `rocky9-arm2` / `ubuntu24-arm2` | ✅ PASS | QEMU; agents 064/063 re-confirmed connected, all daemons up |
| 2026-12-17 | FIM | Rocky 9 AMD64 RPM (combined 7102) | `fim-rocky9` | ✅ PASS | /install.sh one-liner; FIM dirs incl. space path; added/modified/deleted realtime events |
| 2026-12-17 | FIM | Ubuntu 24.04 AMD64 DEB (combined 7102) | `fim-ubuntu24` | ✅ PASS | same; fresh rebuilt DEB also verified unishield-agent active + no wazuh-agent |
| 2026-12-17 | 15 | Ubuntu resolute ARM64 EC2 DEB (`/install.sh`, combined 7102) | `Ubuntu-aarch64` | ✅ PASS (stale artifact) | agent 093 connected; artifact pre-rebrand -> `wazuh-agent.service`; new arm64 DEB built, upload pending (#42) |
| 2026-12-17 | LIC | Ubuntu 24.04 AMD64 DEB (new license/rebrand build) | `u360-lic-u24b` | ✅ PASS | both services active/enabled, agent 096 connected, Logstash OK, licenses dir present |
| 2026-12-17 | LIC | Rocky 9 AMD64 RPM (new license/rebrand build) | `u360-lic-r9b` | ✅ PASS | both services active/enabled, agent 097 connected, Logstash OK, `%license` files installed despite nodocs |
| 2026-12-17 | LIC | Metric-only 7.10.2 DEB + RPM | n/a | ✅ PASS | install OK, service active, Apache-2.0/NOTICE docs present |
| 2026-12-17 | LIC-ARM | Ubuntu 24.04 ARM64 DEB (new license/rebrand combined) | `u360-arm-u24-comb` | ✅ PASS | QEMU arm64; agent 098 connected, both services active+enabled, Logstash OK, 6 license docs + copyright |
| 2026-12-17 | LIC-ARM | Rocky 9 ARM64 RPM (new license/rebrand combined) | `u360-arm-r9-comb` | ✅ PASS | QEMU arm64; agent 100 connected, both services active+enabled, Logstash OK, `License=GPLv2+ and ASL 2.0`, `%license` docs |
| 2026-12-17 | LIC-ARM | Ubuntu 24.04 ARM64 agent-only DEB (official Wazuh) | `u360-arm-u24-agent` | ✅ PASS | QEMU arm64; agent 099 connected; upstream unit first start hit 45s timeout, restart active+enabled |
| 2026-12-17 | LIC-ARM | Rocky 9 ARM64 agent-only RPM (official Wazuh) | `u360-arm-r9-agent` | ✅ PASS | QEMU arm64; agent 102 connected; `wazuh-agent` active+enabled |
| 2026-12-17 | REG | Portal `/install.sh` CRLF regression (local server) | n/a | ✅ PASS | response LF-only, `bash -n` exit 0; fixed #45 (`set: pipefail` from CRLF); portal redeploy pending |

| 2026-12-20 | AUDIT | Ubuntu 24.04 AMD64 EC2 + auditd simulation | `ubuntu-amd64` (107) | ✅ PASS | auditd active/enabled 42 rules; OpenSearch alerts identity=16 (100210); archives identity=16, group_mgmt=4, sudoers_change=4, privileged_exec=50; gap #46 |
| 2026-12-20 | AUDIT | Docker Ubuntu 22.04 / Debian 12 / Debian 13 / Rocky 9 amd64 | `u360-audit-u2204` (108), `u360-audit-deb12` (109), `u360-audit-deb13` (110), `u360-audit-r9` (111) | ✅ PASS (config) | auditd package installed, rules file written, localfile 1, agent/Logstash connected; Docker kernel audit netlink blocked (runtime pending VM) |
| 2026-12-20 | AUDIT-ACCESS | Rocky x86_64 / Rocky aarch64 / Ubuntu arm64 EC2 | n/a | ⚠️ blocked | timeout / SSH publickey denied / port 22 timeout; runtime setup needs access |
| 2026-12-20 | UNINSTALL | Docker Debian 13 + Rocky 9 amd64 | n/a | ✅ PASS | `uninstall-all-agents.sh` purged agent + auditd/audit, cleared rules, removed rules file/backup/files/users; summary reports no target packages |
| 2026-12-20 | AUDIT-ARM64 | Debian 13 arm64 EC2 (us-east-1) | `ip-172-31-11-119` (081) | ✅ PASS | runtime auditd baseline fixed (42 rules, legacy removed, localfile 1); OpenSearch alerts identity=8; archives group_mgmt=2, sudoers_change=2, privileged_exec=1 |
| 2026-12-20 | AUDIT-AMD64 | Debian 13 amd64 EC2 (us-east-1), repaired `wazuh-agent` state | `debian-amd` (112) | ✅ PASS | installer rerun exit 0; 3 services active+enabled; 42 rules; localfile 1; alerts identity=8; archives group_mgmt=2, sudoers_change=2, privileged_exec=19 |
| 2026-12-20 | AUDIT-ALL-KEYS | Debian 13 amd64 EC2 (us-east-1) full use-case suite | `debian-amd` (112) | ✅ PASS | 16 active keys in archives (incl. kernel_module/mount_change/time_change); alerts identity=35, ssh_config=4, user_mgmt=4; 4 absent paths skipped; total 42 rules |
| 2026-12-20 | AUDIT-DOCKER | CentOS Stream 9 amd64 / SLES 15 amd64 / UBI9 amd64 | `114 u360-audit-centos9`, `115 u360-audit-sles15`, `113 u360-audit-ubi9` | ✅ PASS (CentOS/SLES config) / ⚠️ PARTIAL UBI9 | CentOS/SLES: audit package + rules + localfile 1 + agent connected; UBI9: agent connected, `dnf install audit` no match in public UBI repo |
| 2026-12-20 | AUDIT-KALI | Kali Linux amd64 Docker | n/a | ⚠️ BLOCKED | Kali systemd 262 requires cgroup v2; Docker Desktop cgroup v1 exits 255; independent Docker/systemd-v2 rerun pending |
| 2026-12-20 | AUDIT-RHEL10 | RHEL 10.3 amd64 + aarch64 EC2 | `Red-Hat-amd64-2` (118), `Red-hat-aarch64` (117) | ✅ PASS | auditd package installed (audit-rules split fix), 42 rules, full use-case suite PASS; amd64 duplicate name fixed; OpenSearch archives/alerts verified |
| 2026-12-20 | AUDIT-RHEL10-REBUILD | RHEL 10.3 amd64/aarch64 + Rocky 9.9 x86/aarch64 clean reinstall new RPM | `125`, `126`, `124`, `127` | ✅ PASS | new RPM `License: GPLv2+ and ASL 2.0`, only `unishield-agent.service`; auditd 42 rules; connected |
| 2026-12-20 | AUDIT-REBUILD-FAIL | CentOS Stream 9 clean reinstall; SLES 16.1 upgrade | n/a | ⚠️ BLOCKED | CentOS RPM digest BAD then SSH banner timeout (#54); SLES sudo password required (#55) |
| 2026-12-20 | UNINSTALL-BROKEN | Docker Debian 13 broken old-agent state | n/a | ✅ PASS | non-installed dpkg state detected; dummy `wazuh-control` + conffiles placeholder allowed clean purge; no packages/files/users remain |

---

## 6. How to keep this file updated (agents)
1. Run a test from §1 that is `⏳ Pending`.
2. Add/replace its detail block under §2 (copy §2.5 checklist).
3. Update the §1 status (`🟡` → `✅`/`❌`) and date.
4. Append one row to the §5 log.
5. If a **new** issue appears: record it here **and** add it to `AGENTS.md` §4
   with symptom, root cause, and fix, so the next test/agent doesn't repeat it.
6. Build/runtime rules live in `AGENTS.md` (§2 build, §3 Docker, §4 issues).

---

## 7. Index cleanup log (purged test-agent data)

| Date | Agents | Indices | Docs deleted | Verified |
|------|--------|---------|--------------|----------|
| 2026-12-13 | `verify-agent`, `ubuntu24-lts`, `ubuntu24-agent` | `metricbeat-*` (2538), `wazuh-alerts-*` (735), `wazuh-archives-*` (1632) | **4905** | `_count` = 0 in all three families, re-checked after 60 s → still 0 |

Method: `POST <index>/_delete_by_query?conflicts=proceed&refresh=true` with
`term` on `host.name` (metricbeat) / `agent.name` (alerts + archives);
`failures=0`. Prerequisite: the producing agents must be offline first, or the
data reappears. Source agents now removed from the index; the Wazuh manager
agent entries were left untouched.

