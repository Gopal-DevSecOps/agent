# Auditd SOC Baseline — Implementation & Verification Log

Date: 2026-12-20
Scope: Linux agent installs (`agent` / `combined-7102`), first validated on
Ubuntu 24.04 amd64. Metricbeat-only, Windows and macOS are unchanged.

> Exact list of everything enabled in auditd (packages, global settings, all
> watches/keys, syscall rules, Wazuh localfile, what is not enabled):
> [`auditd-enabled-rules.md`](./auditd-enabled-rules.md).

## 1. Goal

One install command must do everything, including the auditd SOC baseline:

```bash
curl -k -o u360-install.sh 'https://<portal>/install.sh?manager=<ip>&pkg=combined-7102&audit=1' && sudo bash u360-install.sh
```

The dynamic `/install.sh` script (and the page's **Download install.sh**
script) performs, in order:

1. download + install the selected package through the distro package manager,
2. enable/start the agent unit (`unishield-agent`, or legacy `wazuh-agent`),
3. write the Metricbeat Logstash config and restart `unishield-metric-agent`,
4. insert FIM `<directories realtime="yes">` entries into `ossec.conf`,
5. **install auditd if missing, write the SOC audit rules, load them, add the
   audit log `<localfile>` to `ossec.conf` and restart the agent**,
6. print verification evidence.

## 2. Installer control

| Item | Value |
|------|-------|
| Query parameter | `audit=1` (default) / `audit=0` |
| Invalid value | HTTP 400 `Invalid audit` from `/install.sh` |
| Deploy page UI | **No Auditd step/toggle** — removed; auditd is always on for eligible Linux installs |
| Applies to | Linux packages that include the agent (`agent`, `combined-7102`) |
| Not applied to | Metricbeat-only packages, Windows, macOS |
| Generated query | `buildInstallQuery()` always sends `audit=1` for eligible Linux packages |
| Generated script | `linuxAuditPatch()` mirrors the template and is always appended for eligible Linux packages; **Download install.sh** behaves the same |

## 3. What the auditd block does

1. If `auditctl` is missing, install the distro package (`auditd` via apt, `audit`
   via dnf/zypper/yum). Install failure prints a `WARN` and does not abort the
   agent install.
2. Back up `/etc/audit/rules.d` once to `/root/auditd-backup/rules.d`.
3. Write `/etc/audit/rules.d/50-unishield360-soc.rules` (mode 0640):
   - header: `-D`, `-b 8192`, `--backlog_wait_time 60000`, `-f 1`
   - `-e 2` (immutable) is **not** set, so rules stay editable during testing
   - watches are emitted **only for paths that exist** on the target host
   - syscall rules use `arch=b64`
4. `systemctl enable --now auditd`.
5. `augenrules --load` (fallback `auditctl -R <rules file>`).
6. If `ossec.conf` exists and does not already contain
   `<location>/var/log/audit/audit.log</location>`, insert:

   ```xml
     <localfile>
       <log_format>audit</log_format>
       <location>/var/log/audit/audit.log</location>
     </localfile>
   ```

   Then restart `$AGENT_SVC`. The `grep -Fq` guard makes re-runs idempotent.
7. Verification prints: `auditd` active state, loaded rule count
   (`auditctl -l | wc -l`) and the `ossec.conf` audit localfile count.

All auditd failures are warnings; the agent install remains the primary goal and
verification shows the actual state.

### Rule groups (keys)

| Key | Perm | Paths (only if they exist on the host) |
|-----|------|----------------------------------------|
| `identity` | `wa` | `/etc/passwd`, `/etc/shadow`, `/etc/group`, `/etc/gshadow` |
| `user_mgmt` | `x` | `/usr/sbin/useradd`, `/usr/sbin/userdel`, `/usr/sbin/usermod` |
| `group_mgmt` | `x` | `/usr/sbin/groupadd`, `/usr/sbin/groupdel`, `/usr/sbin/groupmod` |
| `sudoers_change` | `wa` | `/etc/sudoers`, `/etc/sudoers.d` |
| `privileged_exec` | `x` | `/usr/bin/sudo`, `/usr/bin/su`, `/usr/bin/passwd` |
| `ssh_config` | `wa` | `/etc/ssh/sshd_config`, `/etc/ssh/sshd_config.d` |
| `ssh_keys` | `wa` | `/root/.ssh/authorized_keys` |
| `cron_change` | `wa` | `/etc/crontab`, `/etc/cron.d`, `/etc/cron.daily`, `/etc/cron.hourly`, `/etc/cron.monthly`, `/etc/cron.weekly`, `/var/spool/cron`, `/var/spool/cron/crontabs`, `/etc/anacrontab` |
| `systemd_change` | `wa` | `/etc/systemd/system`, `/lib/systemd/system` |
| `startup_change` | `wa` | `/etc/rc.local` |
| `shell_config` | `wa` | `/etc/profile`, `/etc/profile.d`, `/etc/bash.bashrc`, `/etc/bashrc` |
| `audit_config` | `wa` | `/etc/audit/auditd.conf`, `/etc/audit/rules.d`, `/etc/audit/audit.rules`, `/etc/audit/plugins.d` |
| `library_change` | `wa` | `/etc/ld.so.preload` |
| `system_config` | `wa` | `/etc/fstab` |
| `kernel_config` | `wa` | `/etc/modules`, `/etc/modprobe.d` |

Syscall rules (`always,exit`, `arch=b64`):

- `init_module`, `finit_module` → `kernel_module`
- `delete_module` → `kernel_module`
- `mount`, `umount2` → `mount_change`
- `adjtimex`, `settimeofday` → `time_change`

## 4. Files changed

| File | Change |
|------|--------|
| `unishield360/install.sh.template` | `AUDIT=__AUDIT__`; auditd install/rules/localconfig block; audit verify lines |
| `server.js` | `parseInstallParams()` validates `audit` (`0|1`, default `1`); `buildInstallScript()` maps `AUDIT` |
| `unishield360/deploy-agent.html` | `linuxAuditApplies()`, `AUDIT_WATCHES`/`AUDIT_SYSCALLS`, `linuxAuditPatch()`, audit lines in `linuxVerify()`, Linux script branches, `audit=1` in `buildInstallQuery()`. Auditd UI step/checkbox later removed and Run renumbered back to 7 |
| `AGENTS.md` | Behaviour, verification checklist and rules updated |
| `TESTING.md` | New auditd test rows/details |
| `docs/auditd-soc-baseline.md` | This document |

Not changed: `packaging/` builders, `unishield360/install.ps1.template`
(auditd is Linux-only; Linux artifacts get the baseline from the installer).

## 5. Build log — combined amd64 DEB (Ubuntu 24.04 x86_64)

| Item | Value |
|------|-------|
| License source | `https://artifacts.elastic.co/downloads/beats/metricbeat/metricbeat-oss-7.10.2-amd64.deb` |
| License source SHA256 | `D937B22B3CFFB189A86A1B16B2AC645D487EBB00D40684CA21C7887A031AE149` |
| Build date | 2026-12-20 |
| Output | `unishield360/downloads/unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb` (28,484,782 bytes) |

Build command (run from repo root, with `zstd`/`xz` on PATH):

```bash
node packaging/build-combined-deb.js \
  --agent unishield360/downloads/unishield-agent_4.14.7-1_amd64.deb \
  --mb-base unishield360/downloads/unishield-metric-agent_7.10.2-1_amd64.deb \
  --mb-official <official metricbeat-oss-7.10.2-amd64.deb> \
  --control unishield360/downloads/unishield-agent_4.14.7-1_amd64.deb \
  --arch amd64 \
  --out unishield360/downloads/unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb
```

Self-verify output (all green):

- `control Package: unishield-agent-combined | Version: 4.14.7+7.10.2-1 | Architecture: amd64`
- `license files (usr/share/licenses/unishield-agent-combined): 6 | copyright: yes | missing: none | upstream Wazuh copyright: yes`
- `data entries: 496 (agent 468 + mb 18 + docs 10)`
- `agent binary: var/ossec/bin/wazuh-agentd (x86_64)`
- `metricbeat binary: usr/share/metricbeat-oss/metricbeat (x86_64, 64548864 bytes)`
- `agent service unit: usr/lib/systemd/system/unishield-agent.service | legacy unit files: none | rebranded template: 1 | scripts: 1`
- `metric service unit: true`
- `metricbeat.yml injected: true | output: logstash | creds: none`
- `postinst enables unishield-agent: yes`

## 6. Verification plan / results

| Check | Where | Status |
|-------|-------|--------|
| Local render `/install.sh?audit=1`, `audit=0`, invalid `audit=2` | Windows host | ✅ PASS |
| Rendered script LF only + `bash -n` syntax | Windows host | ✅ PASS |
| Generated `linuxAuditPatch()` block `bash -n` | Windows host (Node) | ✅ PASS |
| Docker Ubuntu 24.04 systemd: install from new DEB + auditd block | Docker `unishield-ubuntu24-audit2` | ✅ PASS (agent/metricbeat/rules/localconfig) |
| Docker: auditd daemon + kernel `auditctl` load | Docker | ⚠️ BLOCKED by environment — `auditctl: Operation not permitted`; script warns non-fatally (auditd `failed`, rules loaded 0) |
| Docker: single-watch ossec.conf audit localfile (duplicate bug found + fixed) | Docker `unishield-ubuntu24-audit2` | ✅ PASS (`ossec audit localfile: 1`) |
| Docker: re-run installer idempotent (rules rewritten, localfile stays 1, backup once) | Docker `unishield-ubuntu24-audit2` | ✅ PASS |
| Docker: `audit=0` skips auditd install/rules/localfile | Docker `unishield-ubuntu24-audit0` | ✅ PASS (no `auditctl`, no `auditd` pkg, no rules file, localfile 0) |
| Docker: agent + metricbeat active/enrolled/connected | Docker both containers | ✅ PASS (`u360-docker-audit-02`, `u360-docker-audit0-01`; Logstash established) |
| EC2 Ubuntu 24.04 amd64: real auditd runtime, rules loaded, audit log forwarding, agent/metricbeat connected | target host (`ubuntu-amd64`, agent 107) | ✅ PASS — auditd active/enabled, 42 rules loaded (38 watches + 4 syscall; 4 absent paths skipped), localfile 1, audit.log growing, agent connected, Logstash established |
| EC2 Ubuntu 24.04 amd64: audit simulation + OpenSearch alert/archive delivery | target host / OpenSearch | ✅ PASS — agent 107: `groupadd`/`groupdel` (`group_mgmt`, `identity`), `touch`/`rm /etc/sudoers.d` (`sudoers_change`), `passwd -S root` (`privileged_exec`). `wazuh-alerts-4.x-2026.12.20` = 16 hits (`rule.id=100210`, key `identity`); `wazuh-archives-4.x-2026.12.20` = identity 16, group_mgmt 4, sudoers_change 4, privileged_exec 50 |
| Ubuntu 22.04 amd64 Docker: auditd install/rules/localfile | Docker `u360-u2204-audit` | ✅ PASS (config) — auditd installed, rules file written, localfile 1, agent 108 connected; runtime auditd failed / 0 rules due Docker netlink |
| Debian 12 amd64 Docker: auditd install/rules/localfile | Docker `u360-d12-audit` | ✅ PASS (config) — auditd 3.0.9 installed, rules file written, localfile 1, agent 109 connected; runtime blocked by Docker |
| Debian 13 amd64 Docker: auditd install/rules/localfile | Docker `u360-d13-audit` | ✅ PASS (config) — auditd 4.0.2 installed, rules file written, localfile 1, agent 110 connected; runtime blocked by Docker |
| Rocky Linux 9 amd64 Docker: RPM + audit install/rules/localfile | Docker `u360-r9-audit` | ✅ PASS (config) — combined RPM + audit 3.1.5 installed, rules file written, localfile 1, agent 111 connected; runtime blocked by Docker |
| CentOS Stream 9 amd64 Docker: RPM + audit install/rules/localfile | Docker `u360-centos9-audit` | ✅ PASS (config) — combined RPM + audit 3.1.5 installed, rules file written, localfile 1, agent 114 connected; runtime blocked by Docker |
| SLES 15 amd64 Docker: RPM + zypper audit install/rules/localfile | Docker `u360-sles15-audit` | ✅ PASS (config) — combined RPM + audit 3.0.6 installed, rules file written, localfile 1, agent 115 + Logstash connected; runtime blocked by Docker |
| UBI 9 amd64 Docker: RHEL-like package + dnf audit | Docker `u360-ubi9-audit` | ⚠️ PARTIAL — combined RPM + agent 113 connected; `dnf install audit` no match in public UBI9 repo, auditd skipped, localfile 0; real RHEL repo needed |
| Kali amd64 Docker: combined DEB + apt auditd | Docker build `u360-kali-systemd` | ⚠️ BLOCKED — Kali systemd 262 requires cgroup v2; Docker Desktop cgroup v1 exits 255; independent Docker/systemd-v2 or VM pending |
| EC2 RHEL 10.3 amd64 (`ec2-3-80-84-144`, agent 118 `Red-Hat-amd64-2`): auditd runtime + full use-case suite | host `ip-172-31-25-234` | ✅ PASS — root cause: `auditctl` came from `audit-rules` while daemon `audit` was missing; installed `audit` 4.2.1, auditd active/enabled, regenerated rules with `readlink -f` (42 rules), duplicate agent name fixed, full suite PASS incl. `startup_change=1`; OpenSearch archives/alerts verified |
| EC2 RHEL 10.3 aarch64 (`ec2-52-91-19-27`, agent 117 `Red-hat-aarch64`): auditd runtime + full use-case suite | host `ip-172-31-83-212` | ✅ PASS — installed `audit` 4.2.1 via RHUI, auditd active/enabled, 42 rules, full suite PASS; agent connected; OpenSearch archives/alerts verified |
| EC2 Rocky 9.9 x86_64 (`ec2-13-53-199-219`): uninstall old + fresh install + full use-case suite | host `ip-172-31-1-122`, agent 119 `u360-rocky9-x86` | ✅ PASS — old package/audit removed; fresh combined RPM + audit 3.1.5; auditd active/enabled; 42 rules; full suite PASS; agent connected |
| EC2 Rocky 9.9 aarch64 (`ec2-13-63-56-21`): uninstall old + fresh install + full use-case suite | host `ip-172-31-15-174`, agent 122 `u360-rocky9-arm` | ✅ PASS — old package/audit removed; fresh combined RPM + audit; auditd active/enabled; 42 rules; full suite PASS; agent connected |
| EC2 SLES 16.1 amd64 (`ec2-3-133-99-25`): uninstall old + fresh install + auditd | host `ip-172-31-20-27`, agent 121 `u360-sles16-amd64` | ✅ PASS — old package/audit removed; fresh zypper RPM + audit 4.0; auditd active/enabled; 31 rules (absent paths skipped); OpenSearch archives contain all active keys; local script false-FAIL due audit.log rotation fixed in script; sudo timestamp expiry issue #51 |
| EC2 CentOS Stream 9 amd64 (`ec2-18-224-110-46`): uninstall old + fresh install + full use-case suite | host `ip-172-31-16-78`, agent 120 `u360-centos9-amd64` | ✅ PASS — old package/audit removed; fresh combined RPM + audit 3.1.5; auditd active/enabled; 42 rules; full suite PASS; agent/Logstash connected |
| EC2 Debian 13 arm64 (us-east-1): runtime auditd baseline + OpenSearch | host `ip-172-31-11-119` (agent 081) | ✅ PASS — auditd active/enabled, 42 rules loaded, legacy `audit-wazuh` rules absent, `50-unishield360-soc.rules` 0640, localfile 1; simulation alerts 8 `identity` (rule 100210); archives `identity=8`, `group_mgmt=2`, `sudoers_change=2`, `privileged_exec=1` |
| EC2 Debian 13 amd64 (us-east-1): broken `wazuh-agent` repair + fresh combined install + auditd simulation | host `agent-debian-arm` (agent 112 `debian-amd`) | ✅ PASS — fixed half-installed `wazuh-agent` (dummy `wazuh-control` + non-hidden conffiles placeholder) and purged it; rerun installer exit 0; `unishield-agent`/`unishield-metric-agent`/`auditd` active+enabled; 42 rules loaded; legacy absent; localfile 1; simulation alerts `identity=8` (rule 100210); archives `identity=8`, `group_mgmt=2`, `sudoers_change=2`, `privileged_exec=19` |
| EC2 Debian 13 amd64: full auditd use-case suite (all active keys + 4 syscall rules) | host `agent-debian-arm` (agent 112 `debian-amd`) | ✅ PASS — 16 active key groups in archives: identity 35, user_mgmt 4, group_mgmt 5, sudoers_change 4, privileged_exec 129, ssh_config 4, ssh_keys 1, cron_change 11, systemd_change 8, shell_config 6, audit_config 8, system_config 1, kernel_config 5, kernel_module 2, mount_change 2, time_change 1; audit alerts: identity 35 (`100210`), ssh_config 4 (`100211`), user_mgmt 4 (`100212`); 4 absent paths skipped by design (`/etc/rc.local`, `/etc/ld.so.preload`, `/etc/anacrontab`, `/etc/bashrc`) |

### EC2 auditd -> OpenSearch simulation (2026-12-20, UTC)

Simulation executed on the enrolled EC2 agent (`107 ubuntu-amd64`) at
`2026-12-20T07:09:41Z`:

```bash
G="u360sim$(date +%s)"
sudo groupadd "$G"
sudo touch /etc/sudoers.d/u360sim
sudo passwd -S root >/dev/null
sudo rm -f /etc/sudoers.d/u360sim
sudo groupdel "$G"
```

Local `/var/log/audit/audit.log` showed matching records immediately:
`exe="/usr/sbin/groupadd" key="group_mgmt"` (`1797750581.342:900`),
`exe="/usr/bin/touch" key="sudoers_change"` (`1797750581.378:915`),
`exe="/usr/bin/passwd" key="privileged_exec"` (`1797750581.386:923`), and
`data.audit.key="identity"` file events.

OpenSearch query results (`https://49.50.109.223/es/`, no auth required for
`/es/`):

| Index | Query for agent 107 | Hits | Evidence |
|-------|---------------------|------|----------|
| `wazuh-alerts-4.x-2026.12.20` | `location:/var/log/audit/audit.log` | 16 | All `rule.id=100210`, `rule.groups=["local","auditd","auditd","identity"]`, `data.audit.key=identity`, `decoder.name=auditd`; `@timestamp` from `07:09:44.758Z` to `07:09:44.920Z` |
| `wazuh-archives-4.x-2026.12.20` | `data.audit.key:group_mgmt` | 4 | includes `data.audit.execve.a1=u360sim1797750581`, `data.audit.exe=/usr/sbin/groupadd`, `data.audit.command=groupadd` |
| `wazuh-archives-4.x-2026.12.20` | `data.audit.key:sudoers_change` | 4 | `data.audit.exe=/usr/bin/touch` / `rm`, `key=sudoers_change` |
| `wazuh-archives-4.x-2026.12.20` | `data.audit.key:privileged_exec` | 50 | `data.audit.exe=/usr/bin/passwd`, `/usr/bin/sudo`, `key=privileged_exec` |
| `wazuh-archives-4.x-2026.12.20` | `data.audit.key:identity` | 16 | `groupadd`/`groupdel` file writes (`openat`, `rename`) |

**Finding:** end-to-end forwarding works (agent -> manager -> OpenSearch). The
existing manager ruleset only produces alert documents for `identity`
(`rule.id=100210`); the other baseline keys are present in `wazuh-archives-*`
but have no alert rule. This is tracked as issue #46 (manager-side detection
rule gap; installer intentionally does not manage manager rules).

### Docker test details (2026-12-20)

Image: `geerlingguy/docker-ubuntu2404-ansible` (Ubuntu 24.04.5 LTS x86_64,
systemd), run `--privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /tmp`.
Rendered `/install.sh` with `pkg=combined-7102`, `fim=/root`, unique agent names;
`DOWNLOADS_BASE` pointed at the copied DEB (`file:///root/u360`) because the
Docker VM cannot reach the Windows localhost portal.

| Case | Container | Result |
|------|-----------|--------|
| `audit=1` fresh install | `unishield-ubuntu24-audit2` (`u360-docker-audit-02`) | Combined DEB installed; `unishield-agent` + `unishield-metric-agent` active; agent `105` connected to `100.110.74.122:1514`; Logstash backoff established; auditd package installed; rules file 52 lines written; `/root/auditd-backup/rules.d/audit.rules` backed up; ossec.conf audit localfile 1; FIM `/root` added |
| `audit=1` re-run | `unishield-ubuntu24-audit2` | `ossec audit localfile: 1` (no duplicate; duplicate-insertion bug fixed first); rules rewritten; backup not recreated; `WARN` auditd warnings remain non-fatal |
| `audit=0` fresh install | `unishield-ubuntu24-audit0` (`u360-docker-audit0-01`) | No `auditctl`, no `auditd` package, no rules file, audit localfile count `0`; agent `106` connected, metricbeat connected |

**Docker limitation (not a script bug):** inside Docker Desktop's Linux VM,
`auditctl -s` and `auditctl -l` return `Operation not permitted` even in a
`--privileged` container, so `auditd.service` fails and `augenrules --load`
cannot load rules (count 0). The installer handles this as designed: prints
`WARN: augenrules --load reported errors`, does not abort, and verification
reports `auditd: failed` / `audit rules loaded: 0`. Real auditd rule loading
and audit event generation must be verified on the EC2 host (normal VM kernel
audit, not a nested container).

**Bug found and fixed during Docker test:** the upstream Wazuh 4.14
`ossec.conf` has **two** `<ossec_config>` blocks (the second holds journald /
syslog / dpkg localfiles). The first insertion pattern matched every
`</ossec_config>` and added two duplicate audit localfiles. Fixed in both
`install.sh.template` and `deploy-agent.html` (`linuxAuditPatch`) to target
`0,/<\/ossec_config>/` (first closing tag only). Re-run verified count `1`.

### Local render checks (2026-12-20)

Local `node server.js` on port `3196`:

- `/install.sh?...&pkg=combined-7102&audit=1&fim=/root,/var/www` → HTTP 200, `AUDIT='1'`, `FIM_DIRS=('/root' '/var/www')`, LF-only (0 CR bytes), `bash -n` OK.
- `audit=0` → HTTP 200, `AUDIT='0'`, `bash -n` OK.
- No `audit` param → HTTP 200, `AUDIT='1'` (default ON).
- `audit=2` → HTTP 400 `Invalid audit`.
- `pkg=combined-8104` → HTTP 400 (withheld package still rejected).
- `pkg=metricbeat-7102&audit=1` → HTTP 200, `bash -n` OK (template guard `HAS_AGENT=1 && AUDIT=1` keeps auditd out).
- `server.js` `node --check` OK; inline `deploy-agent.html` script compiled with `new Function()` OK; extracted `linuxAuditPatch()` output `bash -n` OK.

Verification commands inside the Linux host/container:

```bash
systemctl is-active auditd; systemctl is-enabled auditd
sudo cat /etc/audit/rules.d/50-unishield360-soc.rules
sudo auditctl -l
sudo augenrules --check
sudo grep -c '<location>/var/log/audit/audit.log</location>' /var/ossec/etc/ossec.conf
sudo grep -n -A3 -B1 '<log_format>audit</log_format>' /var/ossec/etc/ossec.conf
sudo groupadd u360audittest && sudo groupdel u360audittest
sudo ausearch -k group_mgmt -ts recent | tail -20
```

### Full auditd use-case suite (Debian 13 amd64, agent 112, 2026-12-20)

Executed on `agent-debian-arm` (`ec2-13-218-171-241`) from
`2026-12-20T08:34:40Z` to `08:34:59Z` with safe, cleaned-up actions:
`touch` on watched files/dirs, temp user/group add-modify-delete, temp files
under watched dirs, harmless `sudo`/`su`/`passwd`, `modprobe dummy`/`rmmod`,
tmpfs mount/umount, and a read-only `adjtimex(2)` syscall (`syscall(159,NULL)`).

| Key | Action exercised | Archives docs | Audit alerts |
|-----|------------------|---------------|--------------|
| `identity` | touch passwd/shadow/group/gshadow | 35 | 35 (`rule.id=100210`) |
| `user_mgmt` | useradd + usermod + userdel | 4 | 4 (`100212`) |
| `group_mgmt` | groupadd + groupmod + groupdel | 5 | 0 |
| `sudoers_change` | touch `/etc/sudoers` + file in `/etc/sudoers.d` | 4 | 0 |
| `privileged_exec` | `sudo`, `su`, `passwd -S root` | 129 | 0 |
| `ssh_config` | touch `sshd_config` + file in `sshd_config.d` | 4 | 4 (`100211`) |
| `ssh_keys` | touch `/root/.ssh/authorized_keys` | 1 | 0 |
| `cron_change` | touch existing cron dirs/files + temp file in `/etc/cron.d` | 11 | 0 |
| `systemd_change` | touch dirs + temp files in both systemd dirs | 8 | 0 |
| `shell_config` | touch profile/profile.d/bash.bashrc + temp file | 6 | 0 |
| `audit_config` | touch auditd.conf, rules.d, audit.rules, plugins.d + temp file | 8 | 0 |
| `system_config` | touch `/etc/fstab` | 1 | 0 |
| `kernel_config` | touch `/etc/modules`, `/etc/modprobe.d` + temp file | 5 | 0 |
| `kernel_module` | `modprobe dummy` + `rmmod dummy` | 2 | 0 |
| `mount_change` | mount + umount tmpfs | 2 | 0 |
| `time_change` | direct syscall 159 (`adjtimex(NULL)`, no clock change) | 1 | 0 |
| `startup_change` | `/etc/rc.local` absent → watch skipped | 0 | 0 |
| `library_change` | `/etc/ld.so.preload` absent → watch skipped | 0 | 0 |

**Result:** all **16 active key groups** (including all 4 syscall rules) emitted
events and reached OpenSearch; `startup_change` and `library_change` have no
loaded watch because their only path is absent on this host. `/etc/anacrontab`
(cron_change) and `/etc/bashrc` (shell_config) are also absent, but those keys
still fired through their other paths. Loaded baseline rules: 42 = 38 watches +
4 syscall rules. Non-alerting keys are the manager-side detection gap in #46.
Repro script: [`scripts/auditd-use-cases.sh`](../scripts/auditd-use-cases.sh)
(safe actions, cleanup trap, PASS/FAIL on active keys).

## 7. Work log

- 2026-12-20: Started from the approved plan (auditd baseline automated in the
  Linux installer, default ON, first OS = Ubuntu 24.04 amd64).
- 2026-12-20: Downloaded official `metricbeat-oss-7.10.2-amd64.deb` (28,835,546
  bytes, SHA256 recorded above) to supply Metricbeat license/NOTICE docs.
- 2026-12-20: Rebuilt `unishield-agent-combined_4.14.7+7.10.2-1_amd64.deb`
  (28,484,782 bytes); self-verify passed (license docs 6, logstash output, no
  creds, rebranded unit, postinst enables agent).
- 2026-12-20: Edited `install.sh.template`, `server.js`, `deploy-agent.html`
  (details in §4).
- 2026-12-20: Local validation passed: HTTP 200 for `audit=1`/`audit=0`/default,
  HTTP 400 for `audit=2`; rendered scripts LF-only and `bash -n` clean;
  `server.js` syntax OK; page script + emitted `linuxAuditPatch()` syntax OK.
- 2026-12-20: Docker/Moby daemon was initially stopped on the Windows host;
  started Docker Desktop, pulled `geerlingguy/docker-ubuntu2404-ansible:latest`
  (Ubuntu 24.04.5 LTS systemd image).
- 2026-12-20: Docker `audit=1` run: combined DEB + auditd package installed,
  rules file + backup + ossec localfile + FIM written; agent connected and
  metricbeat Logstash established. Docker Desktop Linux VM denies audit netlink
  (`auditctl: Operation not permitted`), so auditd runtime/rules-loaded could
  not be exercised there; script warned as designed.
- 2026-12-20: Found + fixed duplicate audit localfile (two `</ossec_config>`
  blocks in upstream ossec.conf) → first-closing-tag `0,/<\/ossec_config>/`
  insertion in template + page helper. Fresh container re-run confirmed
  `ossec audit localfile: 1`; second full run idempotent.
- 2026-12-20: Docker `audit=0` fresh run: auditd not installed, no rules file,
  no audit localfile; agent + metricbeat work normally.
- 2026-12-20: EC2 Ubuntu 24.04.5 amd64 deployed via the portal `/install.sh`
  one-liner (`pkg=combined-7102&audit=1&fim=/root`). Initial run used wrong
  ports (`1515/1516/5045`) → enrollment failed; corrected to `1514/1515/5044`
  and enrollment succeeded as agent `107 ubuntu-amd64`. Verified: services
  active+enabled, agent connected, Logstash established, auditd active+enabled,
  42 rules loaded (`auditctl -l`), audit localfile 1, `/var/log/audit/audit.log`
  growing and analyzed by logcollector, FIM `/root` realtime present, rules
  file 0640 with no `-e 2`.
- 2026-12-20: Per operator request, removed the **Auditd SOC Baseline** step and
  checkbox from `deploy-agent.html`; auditd is now always enabled for eligible
  Linux agent/combined packages. The page always sends `audit=1`; the server
  still accepts an explicit `audit=0` override. Run step renumbered back to 7.
- 2026-12-20: EC2 simulation at `07:09:41Z`: `groupadd`/`groupdel`, `touch`/`rm
  /etc/sudoers.d/u360sim`, `passwd -S root`. Local `audit.log` generated
  `group_mgmt`, `sudoers_change`, `privileged_exec`, `identity` events; OpenSearch
  alerted 16 `identity` docs (rule 100210) and archived 4 `group_mgmt`, 4
  `sudoers_change`, 50 `privileged_exec` events for agent 107. Forwarding
  verified end-to-end; non-identity alert gap tracked as issue #46.
- 2026-12-20: Pending-OS auditd installer config checks in Docker: Ubuntu 22.04
  (`u360-u2204-audit`, agent 108), Debian 12 (`u360-d12-audit`, agent 109),
  Debian 13 (`u360-d13-audit`, agent 110), Rocky 9 amd64 (`u360-r9-audit`,
  agent 111). Each installed the agent package and auditd/audit, wrote
  `/etc/audit/rules.d/50-unishield360-soc.rules`, added exactly one audit
  localfile, and connected the agent/Logstash; Docker kernel audit netlink
  remains blocked (`auditd failed/inactive`, rules loaded 0) so runtime rule
  loading still needs VM/EC2.
- 2026-12-20: Remote pending OS access attempt: Rocky x86_64 `16.192.214.54`
  port 22 timeout; Rocky aarch64 `16.16.123.253` reachable but SSH publickey
  denied; Ubuntu arm64 `13.49.148.179` port 22 timeout. No runtime auditd setup
  possible on those hosts from this workstation without updated access.
- 2026-12-20: Fixed `unishield360/uninstall-all-agents.sh`: purges `auditd`/`audit`
  and `unishield-agent-combined`/Wazuh/Metricbeat, clears runtime audit rules
  (`auditctl -D`), removes `50-unishield360-soc.rules`, legacy `siem-base.rules`,
  and `/root/auditd-backup`, then verifies no target package/user/unit/files
  remain. Tested in Docker Debian 13 and Rocky 9 containers: exit 0, `koi target
  package installed nahi`, wazuh/metricbeat users removed, audit files gone.
- 2026-12-20: Fixed `unishield360/uninstall-all-agents.sh` for broken/partial
  installs: include all non-`not-installed` dpkg states, seed missing
  `/var/ossec/bin/wazuh-control` and non-hidden
  `/var/ossec/tmp/conffiles/placeholder` before purge, and fall back to
  `dpkg --purge --force-all`. Verified in Docker Debian 13 by installing old
  `unishield-agent`, deleting `/var/ossec/{bin,etc,tmp,...}`, then uninstalling:
  `apt purge OK`, no target package/file/user left.
- 2026-12-20: Debian 13 amd64 EC2 `agent-debian-arm` (`ec2-13-218-171-241`,
  agent 112 `debian-amd`): old uninstall had left `wazuh-agent` half-installed;
  `prerm` exited 127 on missing `/var/ossec/bin/wazuh-control` and `postrm` hit
  empty `tmp/conffiles/*`. Repaired with dummy `wazuh-control` + non-hidden
  conffiles placeholder, purged package, reran installer (exit 0). Verified:
  `unishield-agent`/`unishield-metric-agent`/`auditd` active+enabled, 42 rules,
  legacy absent, localfile 1, agent connected; simulation at `08:29Z` ->
  alerts `identity=8` (rule 100210); archives `identity=8`, `group_mgmt=2`,
  `sudoers_change=2`, `privileged_exec=19`.
- 2026-12-20: Debian 13 arm64 EC2 (`ip-172-31-11-119`, agent 081) runtime
  auditd fix applied: backed up `/etc/audit/rules.d`, moved legacy
  `siem-base.rules` to `/root/auditd-backup/`, wrote
  `50-unishield360-soc.rules` (56 lines, 0640), `augenrules --load` ->
  `auditd` active/enabled, 42 rules loaded, legacy `audit-wazuh` rules absent,
  localfile 1. Simulation at `08:08:07Z`: alerts `identity=8` (rule 100210);
  archives `identity=8`, `group_mgmt=2`, `sudoers_change=2`,
  `privileged_exec=1`. Note: installed arm64 package is still the older
  pre-rebrand build (service `wazuh-agent`); new arm64 DEB upload is #42.
- 2026-12-20: Full auditd use-case suite on Debian 13 amd64 (`agent-debian-arm`,
  agent 112): all 16 active keys reached `wazuh-archives-*` (counts above) and
  audit alerts fired for `identity`/`ssh_config`/`user_mgmt`; 4 absent paths
  skipped by design (`/etc/rc.local`, `/etc/ld.so.preload`, `/etc/anacrontab`,
  `/etc/bashrc`). Note: `ctypes` glibc `adjtimex(None)` did not emit an event;
  direct `syscall(159, NULL)` produced `key="time_change"` (no clock change).
- 2026-12-20: Additional pending-OS Docker config runs: CentOS Stream 9 amd64
  (`audit` 3.1.5, agent 114) and SLES 15 amd64 (`audit` 3.0.6 via zypper, agent
  115 + Logstash) passed config with rules file + localfile 1, runtime blocked by
  Docker. UBI9 agent 113 installed/connected but `dnf install audit` unavailable
  in public UBI9 repo (`audit=1` skipped, localfile 0). Kali image build hit
  systemd 262 requiring cgroup v2 vs Docker Desktop cgroup v1 (exit 255); Kali
  independent Docker rerun pending.
- 2026-12-20: Added reusable full use-case simulation script
  `scripts/auditd-use-cases.sh`; validated on Debian 13 amd64 EC2 (agent 112):
  `RESULT=PASS`, active-key checks all non-zero (time_change via raw
  `syscall(159,NULL)`), 4 absent paths reported skipped.
- 2026-12-20: RHEL 10.3 amd64/aarch64 EC2 (`ec2-3-80-84-144`, `ec2-52-91-19-27`):
  found RHEL 10 split (`auditctl`/`augenrules` in `audit-rules`, daemon in
  `audit`), so old check skipped daemon install and auditd.service was missing.
  Fixed installer to require `auditctl` **and** `/usr/sbin/auditd` or
  `/sbin/auditd`; installed `audit` 4.2.1 on both hosts; auditd active+enabled.
  Fixed watch generation to resolve symlinks with `readlink -f`
  (`/etc/rc.local` → `/etc/rc.d/rc.local` on RHEL 10). Fixed amd64 duplicate
  agent name (`Red-Hat-amd64` → `Red-Hat-amd64-2`; agent 118 connected; arm64
  agent 117 connected). Regenerated rules (42 loaded) and full use-case script
  passed on both hosts; OpenSearch archives contain all active keys and alerts
  fired for identity/user_mgmt/ssh_config. `uninstall-all-agents.sh` now also
  purges `audit-rules*`.
- 2026-12-20: AWS clean-uninstall/reinstall batch on pending hosts: Rocky 9.9
  x86_64 (agent 119 `u360-rocky9-x86`), Rocky 9.9 aarch64 (122
  `u360-rocky9-arm`), SLES 16.1 amd64 (121 `u360-sles16-amd64`), CentOS Stream 9
  amd64 (120 `u360-centos9-amd64`). `uninstall-all-agents.sh` cleaned each host
  (dnf/zypper `remove OK`; no target packages/users/files left), then portal
  `install.sh` with `audit=1` installed fresh and connected each agent. Rocky
  x86/arm + CentOS full suite PASS (42 rules); SLES 31 rules (absent paths) and
  OpenSearch archives show all active keys. Findings: SLES `ec2-user` sudo is
  not NOPASSWD/timestamp expires (#51); use-case local slice false-FAILed after
  audit.log rotation, fixed by inode/size rotation detection in script; Rocky
  `root` SSH login is rejected (use `rocky` + sudo).
- 2026-12-20: Rebuilt both combined RPMs with `packaging/build-rpm.sh` in a
  CentOS Stream 9 builder container: x86_64 29,516,920 bytes, aarch64
  27,441,424 bytes; self-verify shows `License: GPLv2+ and ASL 2.0`, only
  `/usr/lib/systemd/system/unishield-agent.service`, and all license docs.
  Local portal (`100.85.19.10:3096`) now serves these sizes live; issue #53
  packaging side fixed, existing RPM hosts still run old pre-rebuild package
  until reinstall/upgrade.
- 2026-12-20: New-RPM clean reinstall: RHEL 10.3 amd64/aarch64 (agents 125
  `u360-rhel10-amd64-v2`, 126 `u360-rhel10-arm-v2`) and Rocky 9.9 x86/aarch64
  (124 `u360-rocky9-x86-new`, 127 `u360-rocky9-arm-v2`) now run
  `unishield-agent.service`, License `GPLv2+ and ASL 2.0`, auditd active with
  42 rules, connected. CentOS Stream 9 uninstall succeeded but fresh dnf install
  failed on RPM payload digest (`BAD`), then SSH became unreachable (#54; no
  agent installed). SLES 16.1 upgrade blocked by sudo password/timestamp (#55;
  old package remains).
- Next: retry CentOS new-RPM install when SSH recovers and apply SLES upgrade
  with working sudo/root; continue remaining OS/arch auditd runtime checks and
  manager-side alert rules (#46).
