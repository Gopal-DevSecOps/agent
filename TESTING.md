# TESTING.md — Agent Test Tracker

> Living list of every agent test for this project. **Update this file whenever a
> test is run** (new row in §1 + detail in §2 + entry in §5). Read `AGENTS.md`
> first for build/runtime rules and the full issue catalogue.

---

## 1. Test matrix & status

| # | OS container | Arch | Package | Status | Date | Notes |
|---|--------------|------|---------|--------|------|-------|
| 1 | Rocky Linux 9 | AMD64 (x86_64) | RPM `unishield-agent-combined-4.14.7+7.10.2-1.x86_64.rpm` | ✅ **PASS** | 2026-12-11 | See §2.1 — required ownership `%attr` + procps fix |
| 2 | Rocky Linux 9 | ARM64 (aarch64) | RPM `unishield-agent-combined-4.14.7+7.10.2-1.aarch64.rpm` | ⏳ Pending | — | Need QEMU/binfmt arm64 + aarch64 RPM build |
| 3 | Ubuntu 24.04 | AMD64 (amd64) | DEB `unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` | ✅ **PASS** | 2026-12-13 | See §2.3 — required postinst auto-enable + Logstash config injection |
| 4 | Ubuntu 24.04 | ARM64 (arm64) | DEB `unishield-agent-combined_4.14.7+7.10.2-1_arm64.deb` | ⏳ Pending | — | arm64 DEB predates the fixes (ISSUES #15) — rebuild first, then QEMU arm64 |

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

### 2.2 Rocky Linux 9 — ARM64 — RPM (Pending)

**Plan**
1. Enable arm64 emulation: `docker run --privileged --rm tonistiigi/binfmt --install arm64`
2. Build: `bash packaging/build-rpm.sh aarch64` (cross-arch skips brp-strip).
3. Run `rockylinux:9`/systemd arm64 container with `--platform linux/arm64`.
4. Install the aarch64 RPM with the same `WAZUH_*` env and run the §2.4 checklist.

**Watch for:** same ownership/`procps-ng` issues; cross-build may need
`--define '__os_install_post %{nil}'` (already in `build-rpm.sh`).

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

### 2.4 Ubuntu 24.04 — ARM64 — DEB (Pending)

**Blocker first:** the current `…_arm64.deb` in `downloads/` predates the
`postinst`/Logstash fixes (ISSUES #15). Rebuild it with
`packaging/build-combined-deb.js --arch arm64` using an arm64 `wazuh-agent` and
arm64 `metricbeat-oss` `.deb` as inputs.

**Then:** same steps as §2.3 on an arm64 image (`docker run --privileged --rm
tonistiigi/binfmt --install arm64`, `--platform linux/arm64`), run the §2.5
checklist.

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

## 5. Test log (append-only)

| Date | Test # | Platform | Agent name | Result | Notes |
|------|--------|----------|------------|--------|-------|
| 2026-12-11 | 1 | Rocky 9 AMD64 RPM | `rocky9-agent` | ✅ PASS | Ownership + procps + Logstash fixed; data verified in OpenSearch |
| 2026-12-13 | 3 | Ubuntu 24.04 AMD64 DEB | `ubuntu24-lts` | ✅ PASS | postinst auto-enable + Logstash config injection; 149 metric docs / 283 alert docs verified |

---

## 6. How to keep this file updated (agents)

1. Run a test from §1 that is `⏳ Pending`.
2. Add/replace its detail block under §2 (copy §2.5 checklist).
3. Update the §1 status (`🟡` → `✅`/`❌`) and date.
4. Append one row to the §5 log.
5. If a **new** issue appears: record it here **and** add it to `AGENTS.md` §4
   with symptom, root cause, and fix, so the next test/agent doesn't repeat it.
6. Build/runtime rules live in `AGENTS.md` (§2 build, §3 Docker, §4 issues).
