# ARM64 test report — Rocky 9 (RPM) & Ubuntu 24.04 (DEB)

**Date:** 2026-12-13 · **Result:** ✅ **PASS** (both) · **Issues:** closed #15
(arm64 DEB), part of #28 (no credentials in the rebuilt packages)

---

## 1. Why these tests

`TESTING.md` rows 2 and 4 covered ARM64 — the architecture used by Raspberry Pi,
AWS Graviton, Apple-silicon VMs and most ARM servers. The amd64 tests cannot
prove ARM64 because:

- the agent/metricbeat payloads are **different ELF binaries** (arch-specific),
- the DEB **RPM** packaging paths differ (RPM carries ownership in the header),
- the previously published arm64 DEB was built **before** the postinst/Logstash
  fixes (ISSUES #15), so it was known-bad.

## 2. Environment

| Component | Value |
|-----------|-------|
| Emulation | `tonistiigi/binfmt --install arm64` (QEMU user-mode) |
| Rocky image | `geerlingguy/docker-rockylinux9-ansible`, `--platform linux/arm64`, systemd |
| Ubuntu image | `geerlingguy/docker-ubuntu2404-ansible`, `--platform linux/arm64`, systemd |
| Containers | `unishield-rocky9-arm` / `unishield-ubuntu24-arm` |
| Manager | `100.110.74.122:1514` (enroll `1515`), Logstash `:5044` |

The geerlingguy images are multi-arch and ship systemd as PID 1, so `systemctl`
works — a bare `rockylinux:9`/`ubuntu:24.04` ARM image has no init system.

## 3. Builds (both run on the x86_64 Windows host — no ARM VM needed)

### RPM (cross-arch repack, native x86_64 `rockylinux:9` container)

`build-rpm.sh aarch64` downloads the official arm64 sources itself and builds
with `rpmbuild --target aarch64` (brp post-processing skipped for foreign ELF):

- `wazuh-agent-4.14.7-1.aarch64.rpm` (packages.wazuh.com)
- `metricbeat-oss-7.10.2-aarch64.rpm` (artifacts.elastic.co)

```bash
# in rockylinux:9 with rpm-build cpio python3 findutils
OUT_DIR=/src/unishield360/downloads bash packaging/build-rpm.sh aarch64
```

Gotchas (both are environment-only, not package bugs):

- `rpm2cpio` is **not** a separate package on Rocky 9 — it lives in `rpm`;
  `dnf install rpm2cpio` fails with "Unable to find a match".
- Do **not** install `curl` next to the preinstalled `curl-minimal` —
  dnf resolves a conflict; `curl-minimal` already provides `/usr/bin/curl`.
- `packaging/` must be CRLF-stripped before running (`sed -i 's/\r$//'`).

Output: `unishield-agent-combined-4.14.7+7.10.2-1.aarch64.rpm` (27,334,527 bytes),
`Architecture: aarch64`, post scriptlet enables both services.

### DEB (Node builder on Windows, `xz`/`zstd` from msys64 on PATH)

`build-combined-deb.js` swaps the Metricbeat ELF from the official Elastic arm64
`.deb` and keeps the arch-independent layout from the amd64 metric-agent base:

```powershell
node packaging\build-combined-deb.js `
  --agent   <wazuh-agent_4.14.7-1_arm64.deb> `
  --mb-base unishield360\downloads\unishield-metric-agent_7.10.2-1_amd64.deb `
  --mb-archdeb <metricbeat-oss-7.10.2-arm64.deb> `
  --control unishield360\downloads\unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb `
  --arch arm64 --out unishield360\downloads\unishield-agent-combined_4.14.7+7.10.2-1_arm64.deb
```

Timing note: the DEB was built on Windows because WSL had no `xz-decompress`
module; the script falls back to the `xz` **CLI**, which needs
`C:\msys64\usr\bin` on `PATH` (and `zstd` from `C:\msys64\ucrt64\bin`).

## 4. Results

| Check | Rocky 9 arm64 (RPM) | Ubuntu 24.04 arm64 (DEB) |
|-------|---------------------|--------------------------|
| `systemctl is-active` (both) | active / active | active / active |
| `systemctl is-enabled` (both) | enabled / enabled | enabled / enabled |
| client.keys | `059 rocky9-arm` | `060 ubuntu24-arm` |
| Connected to server | ✅ `[100.110.74.122]:1514/tcp` | ✅ `[100.110.74.122]:1514/tcp` |
| agentd state | `connected`, msg_sent 672 | `connected`, msg_sent 2169 |
| Metricbeat → Logstash | `5044 established`, `Config OK` | `5044 established`, `Config OK` |
| Ownership | `root:wazuh` / `wazuh:wazuh` | `root:wazuh` / `wazuh:wazuh` |
| metricbeat docs (2026-12-13) | 91 (re-query 1843) | 762 |
| wazuh-alerts docs (2026-12-13) | 168 (re-query 169) | 281 |

Both packages are the **same artifacts** a user would download — the fix path
(postinst auto-enable, Logstash-only config, no credentials) is exercised, not
hand-patched afterwards.

## 5. Notes

- QEMU is slow: an Ubuntu arm64 boot took >60 s and `apt-get update` ~40 s;
  use generous timeouts. The RPM test needed ~20 s after install before both
  units settled to `active`.
- Use a **unique** `WAZUH_AGENT_NAME` per run (`rocky9-arm`, `ubuntu24-arm`) —
  the manager rejects reused names.
- The amd64 `unishield-metric-agent` `.deb` was reused as the architecture-
  independent base for the arm64 build; only the ELF is swapped. This is safe
  because the layout/config/unit are arch-neutral — and it is why the same
  Logstash template lands in every arch.
- Still open: standalone `unishield-metric-agent_*.deb` (they ship the old
  Elasticsearch config + credential — #16), and the portal must be given the
  rebuilt arm64 DEB/RPM.
