#requires -Version 5.1
<#
  uninstall-all-agents.ps1
  Ek hi script se teeno agents uninstall: Unishield/Wazuh agent + Metricbeat + Sysmon.
  Run:  Right-click > "Run with PowerShell"  (UAC allow karo)
        ya:  powershell -ExecutionPolicy Bypass -File .\uninstall-all-agents.ps1
  Note: Sysmon driver loaded hota hai -> 100% remove ke liye ek REBOOT chahiye.
        Script reboot par files auto-delete schedule kar deta hai.
#>

# ---- self-elevate ----
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Start-Process powershell -Verb RunAs -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-File","`"$PSCommandPath`""
  exit
}

$log = Join-Path $env:TEMP "uninstall-all-agents.log"
function Log($m){ $line = "$((Get-Date -Format s))  $m"; Write-Host $line; Add-Content -Path $log -Value $line -Encoding UTF8 }
"===== UNINSTALL ALL $(Get-Date -Format s) =====" | Set-Content $log -Encoding UTF8

# ============ 1) UNISHIELD / WAZUH AGENT ============
Log "===== WAZUH / UNISHIELD ====="
# official uninstaller (agar maujood ho) - silent
$un = "C:\Program Files (x86)\ossec-agent\uninstall.exe"
if (Test-Path $un) { Log "running official uninstaller"; Start-Process $un -ArgumentList "/S" -Wait -ErrorAction SilentlyContinue }
Get-Process wazuh-agent,ossec-agent -ErrorAction SilentlyContinue | ForEach-Object { try { Stop-Process -Id $_.Id -Force; Log "killed $($_.ProcessName) $($_.Id)" } catch { Log "kill fail: $($_.Exception.Message)" } }
foreach ($s in @('WazuhSvc','OssecSvc')) { if ((sc.exe query $s 2>&1) -match 'STATE') { sc.exe stop $s | Out-Null; sc.exe delete $s | Out-Null; Log "deleted service $s" } }
foreach ($d in @('C:\Program Files (x86)\ossec-agent','C:\Program Files\ossec-agent','C:\ProgramData\ossec-agent','C:\ProgramData\ossec')) {
  if (Test-Path $d) { try { Remove-Item -LiteralPath $d -Recurse -Force; Log "deleted $d" } catch { Log "FAILED $d : $($_.Exception.Message)" } }
}
foreach ($k in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\OSSEC','HKLM:\SOFTWARE\WOW6432Node\ossec','HKLM:\SOFTWARE\ossec','HKLM:\SYSTEM\CurrentControlSet\Services\WazuhSvc')) {
  if (Test-Path $k) { try { Remove-Item -LiteralPath $k -Recurse -Force; Log "reg deleted $k" } catch { Log "reg FAILED $k : $($_.Exception.Message)" } }
}

# ============ 2) METRICBEAT ============
Log "===== METRICBEAT ====="
Get-Process metricbeat -ErrorAction SilentlyContinue | ForEach-Object { try { Stop-Process -Id $_.Id -Force; Log "killed metricbeat $($_.Id)" } catch { Log "kill metricbeat fail: $($_.Exception.Message)" } }
foreach ($s in @('metricbeat','metricbeat-oss','unishield-metric-agent')) { if ((sc.exe query $s 2>&1) -match 'STATE') { sc.exe stop $s | Out-Null; sc.exe delete $s | Out-Null; Log "deleted service $s" } }
foreach ($d in @('C:\ProgramData\metricbeat','C:\Program Files\metricbeat-oss','C:\Program Files (x86)\metricbeat-oss',"$env:USERPROFILE\metricbeat-oss")) {
  if (Test-Path $d) { try { Remove-Item -LiteralPath $d -Recurse -Force; Log "deleted $d" } catch { Log "FAILED $d : $($_.Exception.Message)" } }
}
foreach ($rk in @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run','HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run')) {
  try { Remove-ItemProperty -Path $rk -Name 'Metricbeat' -ErrorAction Stop; Log "removed Run key Metricbeat ($rk)" } catch { }
}

# ============ 3) SYSMON ============
Log "===== SYSMON ====="
if (Test-Path "C:\Windows\Sysmon64.exe") {
  Log "Sysmon64.exe -u"
  & "C:\Windows\Sysmon64.exe" -u 2>&1 | ForEach-Object { Log ("sysmon: " + ($_ -replace "`0",'')) }
}
foreach ($s in @('Sysmon64','SysmonDrv')) { if ((sc.exe query $s 2>&1) -match 'STATE') { sc.exe stop $s 2>&1 | Out-Null; sc.exe delete $s 2>&1 | Out-Null; Log "sc delete $s" } }
# files: turant delete try; na ho to reboot par auto-delete schedule
$key = 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager'
$pending = @()
try { $pending = @((Get-ItemProperty -Path $key -Name PendingFileRenameOperations -ErrorAction Stop).PendingFileRenameOperations) } catch { $pending = @() }
foreach ($f in @('C:\Windows\Sysmon64.exe','C:\Windows\SysmonDrv.sys')) {
  if (Test-Path $f) {
    try { Remove-Item -LiteralPath $f -Force -ErrorAction Stop; Log "deleted $f" }
    catch {
      $pending += "\??\$f"; $pending += ""
      Log "locked $f -> reboot par delete"
    }
  }
}
if ($pending.Count) { Set-ItemProperty -Path $key -Name PendingFileRenameOperations -Value ([string[]]$pending) -Type MultiString }

# ============ SUMMARY ============
Log "===== AFTER ====="
Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'wazuh|ossec|metricbeat|sysmon' } | ForEach-Object { Log "svc $($_.Name) $($_.Status)" }
Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -match 'wazuh|ossec|metricbeat|sysmon' } | ForEach-Object { Log "proc $($_.ProcessName) $($_.Id)" }
Log "===== DONE. Sysmon ke liye REBOOT zaroori ho sakta hai. ====="
Write-Host ""
Write-Host "Log: $log" -ForegroundColor Cyan
if ((Get-Service Sysmon64,SysmonDrv -ErrorAction SilentlyContinue)) { Write-Host "REBOOT karo Sysmon poora remove karne ke liye." -ForegroundColor Yellow }
