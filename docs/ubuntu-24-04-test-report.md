# Ubuntu 24.04 LTS — combined agent test report

**Date:** 2026-12-13 · **Result:** ✅ **PASS** (after 2 packaging fixes)
**Issue ids touched:** #9, #10, #11, #12, #13 (see `ISSUES.md`)

---

## 1. Why this test

`TESTING.md` §1 row 3 (Ubuntu 24.04 AMD64, combined DEB 7.10.2) was pending.
The goal is the project success criterion: **one copy-paste install on a clean
host → Wazuh events reach the manager AND Metricbeat metrics reach
Logstash/OpenSearch, with nothing manual.**

Ubuntu is the "other" packaging family (DEB) and its install path differs from
the already-passing Rocky/RPM test: `apt`/`dpkg`, `postinst` scriptlets and a
different metricbeat unit. A passing RPM run does **not** imply a passing DEB.

## 2. Environment

| Component | Value |
|-----------|-------|
| Host | Windows 11 + Docker Desktop 29.9.3 (WSL2) |
| Image | `jrei/systemd-ubuntu:24.04` (Ubuntu 24.04.5 LTS, systemd as PID 1) |
| Run flags | `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp` |
| Container | `unishield-ubuntu24`, hostname `ubuntu24-lts` |
| Package | `unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` (rebuilt, see §5) |
| Manager | `100.110.74.122:1514/tcp`, enrollment `1515` |
| Logstash | `100.110.74.122:5044` (TLS, verification off) |
| Indexer | `https://100.124.11.107:9200` |

**Why the systemd image:** a plain `ubuntu:24.04` has no init system, so
`systemctl` fails and services never start (same rule as AGENTS.md §3 for Rocky).

## 3. Install (exactly what the portal generates, minus the download URL)

```bash
apt-get update
WAZUH_MANAGER=100.110.74.122 WAZUH_MANAGER_PORT=1514 \
WAZUH_PROTOCOL=tcp WAZUH_REGISTRATION_PORT=1515 \
WAZUH_AGENT_GROUP=default \
apt-get install -y ./unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb
```

`apt-get install ./pkg.deb` (not `dpkg -i`) so dependencies resolve — the fresh
container was missing `lsb-release` (`Depends:` in the control file). This is
the same reason AGENTS.md §7 requires `dnf install ./pkg.rpm` for RPM.

## 4. Results

### 4.1 Before the fixes (first attempt) — 2 real bugs

| Check | Result | Reason |
|-------|--------|--------|
| `wazuh-agent` service | ❌ `inactive`, `disabled` | upstream `postinst` never enables/starts on a fresh install (issue #9) — had to run `systemctl start` by hand |
| enrollment | ❌ `client.keys` empty until manual start | follows from #9 |
| `metricbeat.yml` output | ❌ `output.elasticsearch: https://100.110.74.122:9200` + **hardcoded `admin` password** | DEB builder reused the old metric-agent config (issue #10); connection refused |
| ownership | ✅ `root:wazuh` / `wazuh:wazuh` as required | DEB payload keeps ownership (unlike the old RPM rebuild) |

### 4.2 After the fixes (fresh container) — PASS

```
=== 1. services ===            active / active
=== 1. services (enabled) ===  enabled / enabled          # survives reboot, no manual step
=== 2. enrollment ===          1 /var/ossec/etc/client.keys
                               057 ubuntu24-lts
=== 3. ossec.log ===           2026/12/13 07:03:48 wazuh-agentd: INFO: (4102): Connected to the server ([100.110.74.122]:1514/tcp).
=== 4. agentd state ===        status='connected'  msg_sent='603'  msg_buffer='0'
=== 5. metricbeat log ===      Connection to backoff(async(tcp://100.110.74.122:5044)) established
=== 6. metricbeat.yml ===      output.logstash: hosts: ["100.110.74.122:5044"]
=== 7. metricbeat test config  Config OK
=== 8. ownership ===           /var/ossec root:wazuh · /etc + /logs wazuh:wazuh · /var/run root:wazuh
=== 9. processes ===           metricbeat, wazuh-execd, wazuh-agentd, wazuh-syscheckd, wazuh-logcollector, wazuh-modulesd
=== 10. unit enablement ===    enabled / enabled
```

### 4.3 End-to-end data in the indexer (index `2026.12.13`)

```json
GET /metricbeat-7.10.2-2026.12.13/_count  {"query":{"term":{"host.name":"ubuntu24-lts"}}}
→ {"count":149,"_shards":{"total":1,"successful":1,"skipped":0,"failed":0}}

GET /wazuh-alerts-4.x-2026.12.13/_count  {"query":{"term":{"agent.name":"ubuntu24-lts"}}}
→ {"count":283,"_shards":{"total":1,"successful":1,"skipped":0,"failed":0}}
```

Both directions confirmed: **security events** (agent → manager → indexer) and
**performance metrics** (metricbeat → Logstash → indexer).

**Metricset breakdown** (re-queried after the test; the agent kept shipping, so
the index grew from 149 → 937 docs for this host):

| metricset | docs | proof field |
|-----------|------|-------------|
| `process` | 438 | `system.process.*` |
| `network` | 182 | `system.network.*` |
| `cpu` | 61 | `system.cpu.total.pct` present |
| `load` | 61 | `system.load.*` |
| `memory` | 61 | `system.memory.used.bytes` present |
| `process_summary` | 61 | — |
| `socket_summary` | 61 | — |
| `fsstat` | 11 | `system.fsstat.*` |
| `uptime` | 1 | — |

CPU, memory, load, network and per-process metrics are all present → the
performance-metrics path is genuinely live, not just "connection established".

Query used (run from WSL; Windows PowerShell mangles the JSON body when
calling `curl.exe`, and the JSON must be complete — a missing `}` gives the
misleading `json_e_o_f_exception`):

```bash
curl -sk -u "admin:<password>" -H 'Content-Type: application/json' \
  --data-binary @mb-ms.json \
  'https://100.124.11.107:9200/metricbeat-7.10.2-2026.12.13/_search'
# body: {"size":0,"query":{"term":{"host.name":"ubuntu24-lts"}},
#        "aggs":{"ms":{"terms":{"field":"metricset.name","size":40}}}}
```

`diskio` / `filesystem` metricsets are **not** in the index because the test
host is a container (no host block-device stats); they are expected on a
bare-metal/VM run with the same package.

## 5. What changed because of this test

1. `packaging/build-combined-deb.js` — inject `enable + start wazuh-agent` into
   `postinst` **before** its final `exit 0`; inject the Logstash
   `metricbeat.yml` from `packaging/metricbeat/`; add a `zstd` CLI fallback
   (Node 22.14 has no `zlib.zstd`). See [`packaging-fixes.md`](./packaging-fixes.md).
2. `unishield360/deploy-agent.html` — DEB install commands now use
   `apt-get install -y ./pkg.deb`. See [`deploy-agent-script-fixes.md`](./deploy-agent-script-fixes.md).
3. `downloads/unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` replaced with
   the fixed build (the portal serves this file directly).

## 6. Notes for the next test

- **Use a unique agent name per run.** Reusing `ubuntu24-agent` produced
  `ERROR: Duplicate agent name` from the manager (issue #13) — a stale agent
  from the previous run still existed. Pass `WAZUH_AGENT_NAME=…` or set the
  container hostname.
- Recreate the container for every run; never reuse one that already installed
  the package.
- arm64 DEB (row 4) still needs the rebuilt package (issue #15): the current
  arm64 combined file predates the fixes and needs an arm64 `wazuh-agent` +
  `metricbeat-oss` input to rebuild.
