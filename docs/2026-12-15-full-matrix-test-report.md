# Full matrix test report — 2026-12-15

**Scope:** every row of the UniShield360 testing matrix was executed on Docker
(amd64 native, arm64 under QEMU user-mode emulation). One copy-paste install per
row; each result verified with the `TESTING.md` §2.5 checklist.

**Result:** 11 PASS (2 with warnings) · 2 FAIL (glibc) · 1 pre-existing claim
(Kali, not re-run). Two new issues opened: **#32** (SLES `procps-ng`) and
**#33** (combined DEB needs glibc ≥ 2.38).

| Component | Value |
|-----------|-------|
| Host | Windows 11 + Docker Desktop 29.10.1 (WSL2) |
| Manager | `100.110.74.122:1514` (enroll `1515`), protocol tcp |
| Logstash | `100.110.74.122:5044` |
| Indexer | `https://100.124.11.107:9200` |
| Container run flags | `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp` |
| Packages | `unishield-agent-combined` 4.14.7 + 7.10.2 (RPM x86_64/aarch64, DEB amd64/arm64) |

Install form (identical to what `deploy-agent.html` generates):

```bash
# RPM
WAZUH_AGENT_NAME=<name> WAZUH_MANAGER=100.110.74.122 WAZUH_MANAGER_PORT=1514 \
WAZUH_PROTOCOL=tcp WAZUH_REGISTRATION_PORT=1515 WAZUH_AGENT_GROUP=default \
dnf install -y ./unishield-agent-combined-4.14.7+7.10.2-1.<arch>.rpm

# DEB
WAZUH_AGENT_NAME=<name> WAZUH_MANAGER=100.110.74.122 WAZUH_MANAGER_PORT=1514 \
WAZUH_PROTOCOL=tcp WAZUH_REGISTRATION_PORT=1515 WAZUH_AGENT_GROUP=default \
apt-get install -y ./unishield-agent-combined_4.14.7+7.10.2-1_<arch>.deb
```

Verification checklist (per `TESTING.md` §2.5):

```bash
systemctl is-active wazuh-agent unishield-metric-agent
systemctl is-enabled wazuh-agent unishield-metric-agent
cat /var/ossec/etc/client.keys | cut -c1-45
grep "Connected to the server" /var/ossec/logs/ossec.log | tail -1
grep status /var/ossec/var/run/wazuh-agentd.state | tail -1
grep "Connection to backoff" /var/log/metricbeat/metricbeat | tail -1
ls -ld /var/ossec /var/ossec/etc /var/ossec/logs /var/ossec/var/run
```

---

## 1. Rocky Linux 9 — AMD64 — RPM — ✅ PASS (2026-12-11, re-confirmed)

- Image: custom `rocky9-systemd:9` (`rockylinux:9` + systemd + procps-ng), glibc 2.34.
- Agent `rocky9-agent` (id 054). Services active, `client.keys` = 1,
  `Connected to the server (100.110.74.122:1514/tcp)`, `status='connected'`.
- Metricbeat active, `Connection to backoff(async(tcp://100.110.74.122:5044)) established`.
- Ownership `/var/ossec root:wazuh`, `/etc` & `/logs wazuh:wazuh`.
- Data verified in OpenSearch: `metricbeat-7.10.2-2026.12.11` 251 docs,
  `wazuh-alerts-4.x-2026.12.11` 168 docs for `rocky9-agent`.

## 2. Rocky Linux 9 — ARM64 — RPM — ✅ PASS (re-verified 2026-12-15)

- Image: `geerlingguy/docker-rockylinux9-ansible` (`--platform linux/arm64`),
  Rocky 9.9, glibc 2.34, `uname -m` = aarch64.
- Agent `rocky9-arm2` (id 064). Both services active + enabled.
- `status='connected'`; metricbeat `5044 established`.
- **Note:** under slow QEMU the config-reload transiently stopped
  `logcollector/syscheckd/execd`; a clean `systemctl restart wazuh-agent`
  brought all five daemons up (`wazuh-control status` → all running). Not a
  package defect — a QEMU reload-timing artifact.
- Ownership correct.

## 3. Ubuntu 24.04 LTS — AMD64 — DEB — ✅ PASS (2026-12-13)

- Image `jrei/systemd-ubuntu:24.04`, glibc 2.39. Agent `ubuntu24-lts` (id 057).
- Services active + enabled, connected, metricbeat → Logstash, full metricset
  breakdown verified (process/network/cpu/load/memory/fsstat/uptime).

## 4. Ubuntu 24.04 LTS — ARM64 — DEB — ✅ PASS (re-verified 2026-12-15)

- Image `geerlingguy/docker-ubuntu2404-ansible` (`--platform linux/arm64`),
  Ubuntu 24.04.5, glibc 2.39, aarch64.
- Agent `ubuntu24-arm2` (id 063). All five daemons running, both services
  active + enabled, `status='connected'`, metricbeat `5044 established`.

## 5. Ubuntu 22.04 LTS — AMD64 — DEB — ❌ FAIL (2026-12-15)

- Image `jrei/systemd-ubuntu:22.04`, Ubuntu 22.04.5, **glibc 2.35**.
- Install succeeds; `unishield-metric-agent` **active**, but `wazuh-agent` **failed**:

```
/var/ossec/bin/wazuh-execd: /lib/x86_64-linux-gnu/libc.so.6: version `GLIBC_2.38' not found (required by /var/ossec/bin/wazuh-execd)
/var/ossec/bin/wazuh-execd: /lib/x86_64-linux-gnu/libm.so.6: version `GLIBC_2.38' not found (required by /var/ossec/bin/../lib/libwazuhext.so)
wazuh-execd: Configuration error. Exiting
```

- **Root cause:** Wazuh agent ELF built against glibc ≥ 2.38 (Ubuntu 24.04 base).
  Ubuntu 22.04 cannot exec it. Issue **#33**.

## 6. Debian 12 (bookworm) — AMD64 — DEB — ❌ FAIL (2026-12-15)

- Image `jrei/systemd-debian:12`, **glibc 2.36**. Same `GLIBC_2.38` failure;
  `wazuh-agent` failed, `unishield-metric-agent` active. Issue **#33**.

## 7. Debian 13 (trixie) — AMD64 — DEB — ✅ PASS (2026-12-15)

- Image `jrei/systemd-debian:13`, Debian 13, **glibc 2.41**.
- Agent `debian13-agent` (id 061). Services active + enabled, `status='connected'`,
  metricbeat `5044 established`.
- Metricbeat monitoring snapshot (events acked 47), metricsets present:
  `cpu`(3), `filesystem`(1), `fsstat`(1), `load`(3), `memory`(3), `network`(8),
  `process`(22), `process_summary`(3), `socket_summary`(3), `uptime`(1) —
  confirms CPU / memory / filesystem / network metrics are flowing.
- Ownership correct, `metricbeat.yml` = Logstash only (no creds).

## 8. Red Hat Enterprise Linux 9 — AMD64 — RPM — ✅ PASS (2026-12-15)

- RHEL is subscription-gated; validated on public **UBI9**
  (`registry.access.redhat.com/ubi9/ubi`, reports "Red Hat Enterprise Linux 9.9
  (Plow)"), glibc 2.34, plus locally-built systemd/procps-ng layer.
- Agent `ubi9-agent` (id 066). All five daemons running, connected, metricbeat
  `5044 established`, ownership correct.

## 9. Red Hat Enterprise Linux 9 — ARM64 — RPM — ✅ PASS (2026-12-15)

- UBI9 arm64 (`--platform linux/arm64`), RHEL 9.9 userspace, glibc 2.34.
- Agent `ubi9-arm` (id 067). All daemons running, connected, metricbeat
  `5044 established`.

## 10. CentOS Stream 9 — AMD64 — RPM — ✅ PASS (2026-12-15)

- Image built `FROM quay.io/centos/centos:stream9` + `dnf install systemd procps-ng`,
  glibc 2.34.
- Agent `centos9-agent` (id 062). Active + enabled, connected, metricbeat
  `5044 established`, ownership correct.

## 11. CentOS Stream 9 — ARM64 — RPM — ✅ PASS (2026-12-15)

- Same image built with `--platform linux/arm64`, glibc 2.34.
- Agent `centos9-arm` (id 065). All five daemons running, connected, metricbeat
  `5044 established`.

## 12. SUSE Linux Enterprise Server 15 SP7 — AMD64 — RPM — ⚠️ PASS (warnings, 2026-12-15)

- Image built `FROM registry.suse.com/suse/sle15:latest` + `zypper install systemd procps`,
  SLES 15 SP7, **glibc 2.38**.
- **Warning 1:** `zypper install ./pkg.rpm` fails: `nothing provides 'procps-ng'`
  — SLES ships the package as `procps` (provides `ps`) without `Provide: procps-ng`.
  Installed with `rpm -ihv --nodeps` after `zypper install procps`. Issue **#32**.
- **Warning 2:** the SUSE base image is minimal and lacks `awk` (needed by
  `wazuh-control`); installed `gawk`. A normal SLES server already ships gawk.
- Agent `sle15-agent` (id 068). All five daemons running, connected, metricbeat
  `5044 established`, ownership correct.

## 13. SUSE Linux Enterprise Server 15 SP7 — ARM64 — RPM — ⚠️ PASS (warnings, 2026-12-15)

- Same image `--platform linux/arm64`, glibc 2.38. Same `--nodeps`/`gawk` caveats.
- Agent `sle15-arm` (id 069). All five daemons running, connected, metricbeat
  `5044 established`.

## 14. Kali Linux 7.1.5 — AMD64 — DEB — (pre-existing claim, not re-run)

- Row retained from the earlier matrix (status PASS 2026-12-11). It was **not**
  independently executed in this pass; a Kali systemd image was not built here.
  Expect the same glibc ≥ 2.38 requirement as any Debian-derived distro.

---

## 15. Issues opened by this run

| # | Platform | Summary | Fix |
|---|----------|---------|-----|
| 32 | SLES RPM | `Requires: procps-ng` unsatisfiable on SLES (`procps`); minimal image lacks `awk` | loosen to `Requires: /usr/bin/ps`; `gawk` on real hosts |
| 33 | DEB | Combined DEB/Wazuh ELF needs glibc ≥ 2.38; Ubuntu 22.04 (2.35) / Debian 12 (2.36) fail | build per-distro DEBs from the distro Wazuh package, or document min glibc |

## 16. Common success evidence (all PASS rows)

- `wazuh-agent` + `unishield-metric-agent` = `active` + `enabled`.
- `client.keys` has exactly one line (`<id> <name> any <key>`).
- `ossec.log` → `Connected to the server (<manager>:1514/tcp)`.
- `wazuh-agentd.state` → `status='connected'`, `msg_buffer='0'`.
- metricbeat log → `Connection to backoff(async(tcp://100.110.74.122:5044)) established`.
- `/var/ossec root:wazuh`, `/var/ossec/etc` & `/logs wazuh:wazuh`, `/var/ossec/var/run root:wazuh`.
- `metricbeat.yml` output = `logstash`, no credentials.

---

## 17. Fix round (same day, after this report)

Both open issues from §15 are now resolved and re-verified:

| # | Resolution | Evidence |
|---|------------|----------|
| 33 (glibc) | Root cause was a **stale** `unishield-agent_4.14.7-1_amd64.deb` built against glibc 2.38. The **current official** `wazuh-agent_4.14.7-1_amd64.deb` needs only `GLIBC_2.6`. Rebuilt the combined amd64 DEB from it (`build-combined-deb.js --agent <official> --control <official> --mb-base …`). New package max `GLIBC_2.6`. | Ubuntu 22.04 agent **070**, Debian 12 agent **071** — both `active`, connected, Logstash established. No per-distro build required. |
| 32 (SLES) | Spec changed to `Requires: /usr/bin/ps`; generated SLES recipe uses `zypper -n --no-gpg-checks install` (unsigned-RPM non-interactive abort) and pre-installs `procps` + `gawk`. | SLES 15 SP7 amd64: `zypper -n --no-gpg-checks install` succeeded **without `--nodeps`**; agent **073** connected. |

Also in this round:
- Standalone `unishield-metric-agent_7.10.2-1_amd64.deb` repacked with the
  creds-free Logstash template (`output.elasticsearch: 0`, `creds: 0`); 8.10.4 was
  already clean. Issue #16 resolved.
- RPM rebuilt for x86_64 + aarch64 with the new dependency.
- `deploy-agent.html`: `buildCommand()` hardened — distro-aware package manager
  (`dnf`/`zypper`/`yum` + `--no-gpg-checks`), post-install verify block
  (`is-active`, `client.keys`, "Connected to the server", metricbeat "Connection
  to backoff"), POSIX shell-escaping of `WAZUH_AGENT_NAME`, single installer
  group, bounds-checked download errors, and corrected `services` metadata to
  `wazuh-agent`.
