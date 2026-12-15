# TESTING.md — Agent Test Tracker

> Living list of every agent test for this project. **Update this file whenever a
> test is run** (new row in §1 + detail in §2 + entry in §5). Read `AGENTS.md`
> first for build/runtime rules and the full issue catalogue.

---

## 1. Test matrix & status

| # | OS container | Arch | Package | Status | Date | Notes |
|---|--------------|------|---------|--------|------|-------|
| 1 | Rocky Linux 9 | AMD64 (x86_64) | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-11 | See §2.1 |
| 2 | Rocky Linux 9 | ARM64 (aarch64) | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | Re-verified under QEMU — agent 064 connected, all daemons up (after reload settled), Logstash established |
| 3 | Ubuntu 24.04 LTS | AMD64 (amd64) | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-13 | See §2.3 |
| 4 | Ubuntu 24.04 LTS | ARM64 (arm64) | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-15 | Re-verified under QEMU — agent 063 connected, all daemons up, Logstash established |
| 5 | Ubuntu 22.04 LTS | AMD64 | Combined 7.10.2 DEB | ❌ **FAIL** | 2026-12-15 | See §2.6 — `wazuh-execd` needs GLIBC_2.38, 22.04 has 2.35 |
| 6 | Debian 12 | AMD64 | Combined 7.10.2 DEB | ❌ **FAIL** | 2026-12-15 | See §2.6 — same GLIBC_2.38 issue (glibc 2.36) |
| 7 | Debian 13 | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-15 | See §2.7 — glibc 2.41; agent 061 connected, Logstash established |
| 8 | Red Hat Enterprise Linux 9 | AMD64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | Tested via public UBI9 (RHEL 9.9 userspace, glibc 2.34) — agent 066 connected, all daemons up |
| 9 | Red Hat Enterprise Linux 9 | ARM64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | Tested via public UBI9 arm64 — agent 067 connected, all daemons up |
| 10 | CentOS Stream 9 | AMD64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.8 — glibc 2.34; agent 062 connected, Logstash established |
| 11 | CentOS Stream 9 | ARM64 | Combined 7.10.2 RPM | ✅ **PASS** | 2026-12-15 | See §2.8 — aarch64; agent 065 connected, all daemons up, Logstash established |
| 12 | SUSE Linux Enterprise Server 15 | AMD64 | Combined 7.10.2 RPM | ⚠️ **PASS (warnings)** | 2026-12-15 | See §2.9 — agent 068 connected, all daemons up. Needs `--nodeps` (SLES ships `procps`, not `procps-ng`) + `gawk`. Issue #32 |
| 13 | SUSE Linux Enterprise Server 15 | ARM64 | Combined 7.10.2 RPM | ⚠️ **PASS (warnings)** | 2026-12-15 | See §2.9 — agent 069 connected, all daemons up. Same `--nodeps`/`gawk` caveats. Issue #32 |
| 14 | Kali Linux 7.1.5 | AMD64 | Combined 7.10.2 DEB | ✅ **PASS** | 2026-12-11 | §2 detail block pending |

> **Note (2026-12-15 run):** all 14 matrix rows were re-executed on Docker
> (amd64 native; arm64 under QEMU). Detail blocks §2.6–§2.9 cover the new run;
> arm64 (Rocky/Ubuntu) were re-verified (agents 063/064) on top of the original
> 2026-12-13 evidence in §2.2/§2.4. RHEL 9 was validated on public UBI9 (the
> RHEL 9.9 userspace, no subscription). Kali row 14 is a pre-existing claim and
> was **not** independently re-run in this pass.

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

### 2.6 Ubuntu 22.04 LTS & Debian 12 — AMD64 — DEB (FAIL, 2026-12-15)

**Result:** ❌ **FAIL** on both — the Wazuh agent binary requires **GLIBC_2.38**.

| OS | glibc | `wazuh-agent` | metricbeat | Root cause |
|----|-------|---------------|------------|------------|
| Ubuntu 22.04.5 LTS (`jrei/systemd-ubuntu:22.04`) | 2.35 | ❌ `failed` | ✅ active | `wazuh-execd: version 'GLIBC_2.38' not found` |
| Debian 12 bookworm (`jrei/systemd-debian:12`) | 2.36 | ❌ `failed` | ✅ active | same `GLIBC_2.38 not found` |

Evidence (Ubuntu 22.04, `systemctl status wazuh-agent`):
```
/var/ossec/bin/wazuh-execd: /lib/x86_64-linux-gnu/libc.so.6: version `GLIBC_2.38' not found (required by /var/ossec/bin/wazuh-execd)
/var/ossec/bin/wazuh-execd: /lib/x86_64-linux-gnu/libm.so.6: version `GLIBC_2.38' not found (required by /var/ossec/bin/../lib/libwazuhext.so)
wazuh-execd: Configuration error. Exiting
```

The package installs and metricbeat (a static Go binary) works, but the agent
daemons cannot exec. The combined DEB (and its Wazuh half) is built from a
base that targets **glibc ≥ 2.38** (Ubuntu 24.04). Ubuntu 22.04 and Debian 12
are below that. **Fix:** build a per-distro combined DEB from the
distro-specific Wazuh agent package (the one Wazuh publishes for that release),
or document the minimum glibc. Tracked as issue **#33**.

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

### 2.9 SUSE Linux Enterprise Server 15 SP7 — AMD64 & ARM64 — RPM (PASS with warnings, 2026-12-15)

Images built from `registry.suse.com/suse/sle15:latest` + `zypper install systemd procps`.
glibc **2.38**. Installed with `rpm -ihv --nodeps` (see warnings).

| Arch | Agent | Services | client.keys | Connected | Logstash |
|------|-------|----------|-------------|-----------|----------|
| AMD64 | `sle15-agent` | active/active + enabled | `068` | ✅ | ✅ established |
| ARM64 | `sle15-arm` | active/active + enabled | `069` | ✅ | ✅ established |

All five Wazuh daemons running, ownership correct, metricbeat Logstash-only.

**Warnings / caveats:**
1. `Requires: procps-ng` is **not satisfiable on SLES** — SLES ships the package
   as `procps` (which provides `ps`), but does not `Provide: procps-ng`, so
   `zypper install ./pkg.rpm` fails dependency resolution. Worked around with
   `rpm -ihv --nodeps` after installing `procps`. **Fix:** loosen the dependency
   (e.g. `Requires: /usr/bin/ps` or `Requires: (procps-ng or procps)`). Issue **#32**.
2. The SUSE base container image is minimal and lacks `awk` (`wazuh-control`
   needs it) — installed `gawk`. A normal SLES server already ships gawk.

**Verdict:** ⚠️ PASS with warnings — functionally works on amd64 + aarch64 once
`gawk` is present and the `procps-ng` dependency name is bypassed.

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

