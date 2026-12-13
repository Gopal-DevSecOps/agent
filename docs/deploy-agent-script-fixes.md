# Deploy-page install script fixes (`unishield360/deploy-agent.html`)

The page generates a copy-paste install command per platform/package. Every fix
below was checked mechanically:

- the page's own `<script>` is evaluated with a DOM stub (Node),
- `buildCommand()` is called for **every** available matrix combination,
- each PowerShell output is parsed with `[System.Management.Automation.Language.Parser]`,
- each bash output is checked with `bash -n`.

Current result: **20 combinations generated, 5 PowerShell scripts parse,
15 bash scripts parse — 0 errors.** (15 matrix cells are intentionally
unavailable and therefore skipped.)

Issue ids refer to [`ISSUES.md`](../ISSUES.md) §2.

---

## 1. Windows Combined actually installs Metricbeat (#17)

**Before:** `msi-64|combined-7102` → `unishield-agent-4.14.7.exe` only. The
combined label promised metrics, the recipe ran the metricbeat config patch,
but no `metricbeat.yml`/`metricbeat.exe` existed on disk. The patch fell into a
recursive search, warned, and the user silently ended up with an agent-only box.

**After:** matrix entries carry `mbFile`:

```js
"msi-64|combined-7102": { file: "unishield-agent-4.14.7.exe",
                          mbFile: "unishield-metric-agent-7.10.2.exe", ... }
"msi-64|combined-8104": { file: "unishield-agent-4.14.7.exe",
                          mbFile: "unishield-metric-agent-8.10.4.exe", ... }
```

The script downloads both installers (each with an exit-code check), runs the
agent silently with the manager/enrollment arguments, then runs the Metricbeat
installer silently, then patches its output to Logstash.

**Reason for two files instead of one "combined" exe:** the only combined-looking
Windows file (`unishield-agent-4.14.7-8104.exe`, 82 MB) is an NSIS installer with
a compressed payload — it is impossible to verify from the file that it contains
Metricbeat (no `metricbeat`/`ossec` strings, and its size does not match
agent + metricbeat). Shipping two known-good installers is verifiable; relying on
an unverified artifact is not. The `-8104.exe` file is no longer referenced.

## 2. One honest Windows platform instead of "32-bit"/"64-bit" (#18)

**Before:** `msi-32` and `msi-64` mapped to the **same four files**. There is no
separate 32-bit build in `downloads/`.

**After:** a single `msi-64` platform labelled **"Windows 64-bit (x64)"**; all
`msi-32` matrix rows removed. Nothing in the UI can now promise a 32-bit
installer that does not exist.

## 3. `psOutputPatch` can no longer destroy the service or patch the wrong file (#19)

**Before**

- path was hardcoded, then a fallback searched `C:\Program Files`,
  `C:\Program Files (x86)`, `%USERPROFILE%` **and the current directory**
  recursively — the first hit anywhere could be patched;
- the `metricbeat` service was **stopped and deleted first**, and only re-created
  `if (Test-Path $mbExe)`. A layout mismatch = service deleted, never re-created.

**After**

- signature is `psOutputPatch(candidatePaths, lsHost)`;
- candidates are the four known layouts
  (`…\ossec-agent\metricbeat-oss\metricbeat.yml`,
  `C:\Program Files\metricbeat-oss\metricbeat.yml`, …);
- if none exists, a **bounded** search runs only inside the known install dirs;
- if nothing is found → `WARN … metric output NOT changed` (no destructive action);
- the service is re-created **only** when `metricbeat.exe` is confirmed next to
  the patched config; otherwise the existing service is left untouched.

## 4. Failed downloads stop the script (#20)

Every `curl.exe` download is followed by

```powershell
if ($LASTEXITCODE -ne 0) { Write-Host 'Download failed: <file>'; exit 1 }
```

so `Start-Process` never runs against a partial/missing installer. (The bash
recipes already chained with `&&`.)

## 5. Metricbeat steps are gated on the package type (#21)

`var hasMb = !!p.mbver;` — true only for `metricbeat-*` / `combined-*`.
Consequences:

- agent-only Windows script: no `/LSHOST` argument, no Metricbeat download,
  no config patch, `Get-Service WazuhSvc` only;
- combined: adds the Metricbeat install, the patch and
  `Get-Service WazuhSvc, metricbeat`.

## 6. Real service names in the matrix metadata (#22)

| Platform family | Before | After |
|-----------------|--------|-------|
| Linux/macOS agent | `unishield-agent` | `wazuh-agent` |
| Windows agent | `UniShield360 Agent` | `WazuhSvc` |
| Windows combined | `UniShield360 Agent, metricbeat` | `WazuhSvc, metricbeat` |

## 7. No PowerShell for Linux packages (#23)

The Linux Metricbeat branch (`metricbeat-linux`) now returns an explicit
`# ERROR: unsupported Metricbeat package …` for anything that is neither
`.deb` nor `.rpm`, instead of falling through into the Windows generator.

## 8. Wazuh group is always sent on Windows (#24)

`default` cannot be deselected in the UI, but the Windows generator filtered it
out, so a default-only selection sent **no** group at all. Now the full selected
set (which always contains `default`) is exported as `WAZUH_AGENT_GROUP`.

## 9. DEB installs resolve dependencies (#11)

- agent, combined and metricbeat DEB recipes: `dpkg -i <file>` →
  `sudo apt-get install -y ./<file>`.
- Reason: `dpkg -i` does not pull `Depends:` (`lsb-release` was missing on a
  fresh Ubuntu 24.04), leaving the package unconfigured. Mirror of the existing
  `dnf install ./pkg.rpm` rule.

## 10. Dead OpenSearch plumbing removed (#25)

Removed:

- hidden form fields `osUrl`, `osUser`, `osPass`, `mbIndex` and their listeners;
- the `mbIndex` auto-sync block and `mbIndexUserEdited`;
- unused `normOsUrl()`, `downloadInstaller()`, the `mode`/`os*`/`mbIndex`
  parameters of `mbContentLines()`, `psOutputPatch()` and `linuxOutputPatch()`;
- the duplicate `var enroll` declaration in the Windows branch.

Reason: Metricbeat reports to Logstash only. Keeping hidden fields that the
generator still read encouraged "secret in the browser" designs (the old backups
literally shipped `admin` + password defaults) and made the code hard to audit.

---

## How to re-run the verification

```powershell
# 1) generate every script from the page source with a DOM stub
node gen-scripts.js unishield360\deploy-agent.html out\

# 2) parse all PowerShell outputs
Get-ChildItem out\*.ps1 | ForEach-Object {
  $t=$null;$e=$null
  [System.Management.Automation.Language.Parser]::ParseFile($_.FullName,[ref]$t,[ref]$e) | Out-Null
  if($e.Count){ "$($_.Name): $($e[0].Message)" }
}

# 3) bash -n the Linux outputs
bash -lc 'for f in out/*.sh; do bash -n "$f" || echo "FAIL $f"; done'
```

The harness also asserts: no `dpkg -i`, no references to the removed
OpenSearch fields, no broad recursive search, combined scripts contain a
Metricbeat step, agent-only scripts do not.
