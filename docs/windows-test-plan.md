# Windows test plan — deploy-page PowerShell script

**Status:** ⏳ Pending (tracker rows 5–8 in `TESTING.md`)
**Target OS:** Windows 10/11 x64 · **Page:** `https://100.124.11.107:3096` → `Windows 64-bit (x64)`

---

## 1. Why

The Windows half of `deploy-agent.html` was **only statically validated**
(PowerShell AST parse of all 5 generated scripts). It has never been executed,
so these are unverified:

- Wazuh installer argument syntax (`/S /MANAGER=…` vs MSI properties),
- `agent-auth.exe` fallback when `client.keys` stays empty,
- Metricbeat install + the service re-create block (`sc.exe delete` → `New-Service`),
- the bounded `metricbeat.yml` search and Logstash rewrite,
- `hasMb` gating for agent-only packages.

## 2. Environment (pick one)

| Option | Pros | Notes |
|--------|------|-------|
| **Windows Sandbox** (Win 11 Pro/Ent) | disposable, clean host, safe | enable feature `Containers-DisposableClientVM`; shares network |
| Hyper-V / VirtualBox Win 11 VM | snapshot/rollback | needs ISO/VM ready |
| Spare physical PC | most realistic | slow to reset |

Do **not** run on a work laptop/host — the script installs services and edits
`C:\Program Files (x86)\ossec-agent`.

## 3. Test matrix (rows 5–8)

| Run | Package selection | Expect |
|-----|-------------------|--------|
| 5 | Combined 7.10.2 | `WazuhSvc` + `metricbeat` services Running/Automatic |
| 6 | Combined 8.10.4 | same, Metricbeat 8.10.4 |
| 7 | Agent Only | `WazuhSvc` only; **no** metricbeat download/service/patch |
| 8 | Metricbeat Only | `metricbeat` only; no agent enrollment |

Use a unique `WAZUH_AGENT_NAME` (e.g. `win11-test1`) — the manager rejects
duplicate names.

## 4. Steps (fresh Windows, **Administrator** PowerShell)

1. Open the page → platform **Windows 64-bit (x64)** → package → fill manager
   `100.110.74.122`, ports `1514`/`1515`, tcp, Logstash `100.110.74.122:5044`,
   group `default`, unique agent name.
2. Copy the generated **PowerShell** script, paste into the Admin prompt.
   Watch for: `Download failed`, `WARN: metricbeat.yml not found`,
   `agent-auth` output.
3. Verify:

```powershell
Get-Service WazuhSvc, metricbeat | Format-Table Name,Status,StartType
Get-Content 'C:\Program Files (x86)\ossec-agent\client.keys'        # <id> <name> any <key>
Select-String 'Connected to the server' 'C:\Program Files (x86)\ossec-agent\ossec.log' | Select -Last 1
netstat -ano | findstr ':1514'                                       # ESTABLISHED
& 'C:\Program Files (x86)\ossec-agent\metricbeat-oss\metricbeat.exe' test config -c 'C:\Program Files (x86)\ossec-agent\metricbeat-oss\metricbeat.yml'
Get-ChildItem 'C:\Program Files (x86)\ossec-agent\metricbeat-oss\logs' -ErrorAction SilentlyContinue
Select-String '5044' 'C:\Program Files (x86)\ossec-agent\metricbeat-oss\logs\*' | Select -Last 1
```

4. Indexer check (from any host with the admin creds):
   `metricbeat-7.10.2-<date>` → `host.name = <windows hostname>`;
   `wazuh-alerts-4.x-<date>` → `agent.name = <unique name>`.

## 5. Known risks / what to look for

| Risk | Symptom | Action |
|------|---------|--------|
| Installer arg mismatch | agent installed but not enrolled | check `ossec.log`; the script's `agent-auth` fallback should recover — confirm |
| Custom Metricbeat service name | `Get-Service metricbeat` missing / duplicate | record the installer's real service name; adjust matrix `services` |
| Defender/SmartScreen | installer or `agent-auth.exe` blocked | allow, retest; note for docs |
| Portal serves stale EXEs | wrong version downloaded | compare file size with local `downloads/` (ISSUES #31) |
| `C:\ProgramData\metricbeat` removal | metricbeat fails to start | check service binary path + logs dir |

## 6. After the run

Update `TESTING.md` rows 5–8 (status/date/notes), append the §5 log row, and if
a new bug appears add an `ISSUES.md` row + `AGENTS.md` §4 entry.
