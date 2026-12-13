# Packaging fixes (`packaging/build-combined-deb.js`)

The Ubuntu 24.04 test exposed two critical DEB bugs and one build-host
incompatibility. All three are fixed in `packaging/build-combined-deb.js`
and verified by rebuilding the combined amd64 `.deb`. Issue ids refer to
[`ISSUES.md`](../ISSUES.md) §1.

---

## 1. `postinst` never enabled the Wazuh agent (#9)

**Symptom:** after `apt-get install ./unishield-agent-combined_….deb` the
service was `inactive` and `disabled`; only a manual `systemctl start` brought
the agent up (and it was still not `enabled`).

**Reason:** the agent files/scripts come from the upstream Wazuh `.deb`. Its
`postinst` restarts the agent **only on upgrade**:

```sh
if [ ! -z "$2" ]; then                # $2 = previously-installed version
    if [ -f ${WAZUH_TMP_DIR}/wazuh.restart ] ; then
        systemctl restart wazuh-agent.service
```

On a fresh install (`$2` empty) it never calls `systemctl enable/start`. The
combined package appended a Metricbeat enable block but nothing for Wazuh — the
RPM path was fixed earlier (AGENTS.md issue list) but the DEB path was not.

**Fix:** the builder appends a block to `postinst` **before the script's final
`exit 0`**:

```sh
# --- Unishield 360: enable + start the Wazuh agent on a fresh install ---
if [ "$1" = "configure" ]; then
    systemctl daemon-reload >/dev/null 2>&1 || true
    systemctl enable wazuh-agent >/dev/null 2>&1 || true
    systemctl start wazuh-agent >/dev/null 2>&1 || true
fi
```

**Trap discovered:** the first attempt appended the block at the *end of the
file*. The upstream script ends with `exit 0`, so the block was unreachable and
the service stayed disabled. The fix inserts before the last `exit 0`
(`pi.search(/\nexit 0\s*$/)`). Verified: `tail postinst` shows the block above
`exit 0`, and a fresh install reports `enabled` for both units.

## 2. Metricbeat pointed at Elasticsearch 9200 with a hardcoded password (#10)

**Symptom:** `metricbeat` logged

```
Failed to connect to backoff(elasticsearch(https://100.110.74.122:9200)): connection refused
```

and `grep output /etc/metricbeat/metricbeat.yml` showed

```yaml
output.elasticsearch:
  hosts: ["https://100.110.74.122:9200"]
  username: "admin"
  password: "<real password>"
```

**Reason:** the builder takes the Metricbeat half from a pre-existing
`unishield-metric-agent_….deb`. That base package was built before the
"Logstash only" rule and still carried `output.elasticsearch` with credentials.
The RPM builder had already been switched to the Logstash template
(`packaging/metricbeat/metricbeat.yml`), but the DEB builder is a separate
code path and was never updated.

**Fix:** the builder now replaces
`etc/metricbeat/metricbeat.yml` inside the data archive with
`packaging/metricbeat/metricbeat.yml` (Logstash output, no credentials) before
repacking. Self-verify prints:

```
metricbeat.yml injected: true | output: logstash | creds: none
```

**Why the template and not a sed:** the template is the single source of truth
shared with the RPM build, so the two families cannot drift again.

## 3. `zstd` needed on a Node 22.14 build host (#12)

**Symptom:** `zstd: error 70 : Write error : No space left on device` — and on
newer runs, `zstandard decompression is not implemented` style failures.

**Reason:** the script used `zlib.zstdCompressSync`/`zstdDecompressSync`, which
exist only from Node **22.15**. This host runs Node **22.14**, so the script
relied on a newer Node. The first fallback tried also failed because it piped
30–60 MB through a Windows stdout pipe.

**Fix:** `zstdDecompress`/`zstdCompress` use zlib when available, otherwise the
`zstd` CLI **file-to-file** (`zstd -d in -o out`), which avoids the pipe limit.
The CLI is discovered on `PATH` and in `C:\msys64\ucrt64\bin`.

---

## 4. How to rebuild

Inputs (all in `unishield360/downloads/`):

- `unishield-agent_4.14.7-1_amd64.deb` — agent data + `postinst`
- `unishield-metric-agent_7.10.2-1_amd64.deb` — Metricbeat base (config is replaced)
- `unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` — control archive source

```powershell
node packaging/build-combined-deb.js `
  --agent     unishield360\downloads\unishield-agent_4.14.7-1_amd64.deb `
  --mb-base   unishield360\downloads\unishield-metric-agent_7.10.2-1_amd64.deb `
  --control   unishield360\downloads\unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb `
  --arch      amd64 `
  --out       unishield360\downloads\unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb
```

> Use the **original** package as `--control`. The postinst patch is guarded by
> `grep -q "systemctl enable wazuh-agent"`, so re-using an already-patched file
> as input would skip the fix.

Self-verify (printed by the builder):

```
control Architecture: Architecture: amd64
agent binary: var/ossec/bin/wazuh-agentd (x86_64)
metricbeat binary: usr/share/metricbeat-oss/metricbeat (x86_64, … bytes)
metric service unit: true
metricbeat.yml injected: true | output: logstash | creds: none
postinst enables wazuh-agent: yes
```

Then repeat the checklist from `TESTING.md` §2.5 on a **fresh** container and
update `TESTING.md`.

## 5. Still open / cross-arch

- **arm64 combined DEB** (#15): **fixed** — rebuilt with
  `--arch arm64 --mb-archdeb metricbeat-oss-7.10.2-arm64.deb`; verified on
  Ubuntu 24.04 arm64 (see `docs/arm64-test-report.md`).
- **aarch64 RPM**: `build-rpm.sh aarch64` already cross-builds on an x86_64
  host (it downloads the official aarch64 sources and passes `--target`);
  verified on Rocky 9 arm64. Run it inside `rockylinux:9` (needs `rpm`,
  `rpm-build`, `cpio`, `python3`) — do not install `rpm2cpio` (part of `rpm`)
  or `curl` (conflicts with `curl-minimal`).
- **Standalone `unishield-metric-agent_*.deb`** (#16): built outside this repo
  and still ship the Elasticsearch config + credential. Either add a small
  builder for them (reuse the config-injection code) or patch them in place.
- The RPM builder (`build-rpm.sh`) already had the Logstash template and the
  ownership fix; no change was needed for these tests.
