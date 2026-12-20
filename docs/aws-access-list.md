# AWS / UniShield360 Access List

Last updated: 2026-12-20

> This file lists access **locations, hosts, keys filenames and endpoints** only.
> Private key contents, passwords and tokens are intentionally **not** stored here.
> Do not commit `.pem` files or real credentials to git.

## 1. Explicitly provided EC2 access

| Host / DNS | Public IP | Region | SSH user | Key file | OS | Arch | Hostname / private IP | Access status |
|------------|-----------|--------|----------|----------|----|------|-----------------------|---------------|
| `ec2-3-216-78-238.compute-1.amazonaws.com` | `3.216.78.238` | us-east-1 | `admin` (sudo) | `agent test different region.pem` | Debian 13 (trixie) | aarch64 | `ip-172-31-11-119` / `172.31.11.119` (Tailscale `100.125.98.22`) | ✅ SSH/admin sudo OK; agent `081 ip-172-31-11-119`; auditd baseline fixed (old arm64 package still uses `wazuh-agent.service`) |
| `ec2-13-218-171-241.compute-1.amazonaws.com` | `13.218.171.241` | us-east-1 | `admin` (sudo/root used) | `agent test different region.pem` | Debian 13 (trixie) | x86_64 | `agent-debian-arm` / `172.31.23.226` (Tailscale `100.116.230.85`) | ✅ SSH/admin sudo OK; repaired old half-installed `wazuh-agent`; agent `112 debian-amd`; combined package + auditd 42 rules + full use-case suite PASS |
| `ec2-3-80-84-144.compute-1.amazonaws.com` | `3.80.84.144` | us-east-1 | `ec2-user` (sudo) | `agent test different region.pem` | Red Hat Enterprise Linux 10.3 (Coughlan) | x86_64 | `ip-172-31-25-234.ec2.internal` / `172.31.25.234` (Tailscale `100.107.125.50`) | ✅ SSH/sudo OK; agent `118 Red-Hat-amd64-2` connected; installed `audit` 4.2.1; auditd active/enabled 42 rules; full use-case suite PASS |
| `ec2-52-91-19-27.compute-1.amazonaws.com` | `52.91.19.27` | us-east-1 | `ec2-user` (sudo) | `agent test different region.pem` | Red Hat Enterprise Linux 10.3 (Coughlan) | aarch64 | `ip-172-31-83-212.ec2.internal` / `172.31.83.212` (Tailscale `100.90.138.50`) | ✅ SSH/sudo OK; agent `117 Red-hat-aarch64` connected; installed `audit` 4.2.1; auditd active/enabled 42 rules; full use-case suite PASS |
| `ec2-16-171-196-143.eu-north-1.compute.amazonaws.com` | `16.171.196.143` | eu-north-1 | `ubuntu` (sudo) | `agent testing key.pem` | Ubuntu 24.04.5 LTS | x86_64 | `ip-172-31-45-72` / `172.31.45.72` | ✅ SSH OK; instance `i-08d0e613470823572`; agent `107 ubuntu-amd64`; auditd runtime + OpenSearch simulation PASS |
| `ec2-13-53-199-219.eu-north-1.compute.amazonaws.com` | `13.53.199.219` | eu-north-1 | `rocky` (sudo; `root` rejected) | `agent testing key.pem` | Rocky Linux 9.9 | x86_64 | `ip-172-31-1-122.eu-north-1.compute.internal` / `172.31.1.122` (Tailscale `100.91.126.2`) | ✅ Clean uninstall + fresh install; agent `119 u360-rocky9-x86` connected; auditd 42 rules; full suite PASS |
| `ec2-13-63-56-21.eu-north-1.compute.amazonaws.com` | `13.63.56.21` | eu-north-1 | `rocky` (sudo; `root` rejected) | `agent testing key.pem` | Rocky Linux 9.9 | aarch64 | `ip-172-31-15-174.eu-north-1.compute.internal` / `172.31.15.174` (Tailscale `100.75.202.85`) | ✅ Clean uninstall + fresh install; agent `122 u360-rocky9-arm` connected; auditd 42 rules; full suite PASS |
| `ec2-3-133-99-25.us-east-2.compute.amazonaws.com` | `3.133.99.25` | us-east-2 | `ec2-user` (cached sudo only) | `agent key 3.pem` | SUSE Linux Enterprise Server 16.1 | x86_64 | `ip-172-31-20-27` / `172.31.20.27` | ✅ Clean uninstall + fresh zypper install; agent `121 u360-sles16-amd64` connected; auditd active 31 rules; OpenSearch keys PASS; sudo timestamp issue #51 |
| `ec2-18-224-110-46.us-east-2.compute.amazonaws.com` | `18.224.110.46` | us-east-2 | `ec2-user` (sudo) | `agent key 3.pem` | CentOS Stream 9 | x86_64 | `ip-172-31-16-78.us-east-2.compute.internal` / `172.31.16.78` | ✅ Clean uninstall + fresh install; agent `120 u360-centos9-amd64` connected; auditd 42 rules; full suite PASS |
| `ec2-13-49-148-179.eu-north-1.compute.amazonaws.com` | `13.49.148.179` | eu-north-1 | `ubuntu` | `agent testing key.pem` | Ubuntu | arm64 | `172.31.4.30` | ❌ TCP 22 closed/timeout; instance `i-0ecdb2cb327c590c2`; no setup done |

### SSH commands used

```powershell
# us-east-1 Debian 13 arm64
ssh -i "agent test different region.pem" admin@ec2-3-216-78-238.compute-1.amazonaws.com

# us-east-1 Debian 13 amd64
ssh -i "agent test different region.pem" admin@ec2-13-218-171-241.compute-1.amazonaws.com

# eu-north-1 Ubuntu 24.04 amd64
ssh -i "agent testing key.pem" ubuntu@ec2-16-171-196-143.eu-north-1.compute.amazonaws.com

# us-east-1 RHEL 10.3 amd64 / aarch64
ssh -i "agent test different region.pem" ec2-user@ec2-3-80-84-144.compute-1.amazonaws.com
ssh -i "agent test different region.pem" ec2-user@ec2-52-91-19-27.compute-1.amazonaws.com

# eu-north-1 Rocky 9.9 x86_64 / aarch64 (use rocky, not root)
ssh -i "agent testing key.pem" rocky@ec2-13-53-199-219.eu-north-1.compute.amazonaws.com
ssh -i "agent testing key.pem" rocky@ec2-13-63-56-21.eu-north-1.compute.amazonaws.com

# us-east-2 SLES 16.1 / CentOS Stream 9
ssh -i "agent key 3.pem" ec2-user@ec2-3-133-99-25.us-east-2.compute.amazonaws.com
ssh -i "agent key 3.pem" ec2-user@ec2-18-224-110-46.us-east-2.compute.amazonaws.com
```

## 2. Key files (filenames only)

| Key file (repo root) | Purpose / used on | Windows note | Locked temp copy used for SSH |
|----------------------|-------------------|--------------|-------------------------------|
| `agent testing key.pem` | eu-north-1 EC2 hosts (`ubuntu` / `rocky`) | Original ACL too open for Windows OpenSSH (`UNPROTECTED PRIVATE KEY FILE`) | `C:\Users\gopal\AppData\Local\Temp\opencode\u360keys\testing.pem` |
| `agent test different region.pem` | us-east-1 Debian EC2 hosts (`admin`) + RHEL 10 (`ec2-user`) | Original ACL too open for Windows OpenSSH | `C:\Users\gopal\AppData\Local\Temp\opencode\u360keys\eu-north-1.pem` (copy verified working on us-east-1 hosts) |
| `agent key 3.pem` | us-east-2 SLES 16.1 + CentOS Stream 9 (`ec2-user`) | Original ACL too open for Windows OpenSSH | `C:\Users\gopal\AppData\Local\Temp\opencode\u360keys\key3.pem` |

- Never print, paste or commit private key contents.
- Both original `.pem` files are untracked in the working tree; keep them out of commits.
- To use a copy safely on Windows:
  ```powershell
  icacls "<copy>.pem" /inheritance:r /grant:r "$($env:USERNAME):(R)"
  ```

## 3. Services, endpoints and IPs

| Access / service | Address / port | Auth / note | Status |
|------------------|----------------|-------------|--------|
| Wazuh manager | `100.110.74.122` (SSH 22; agent 1514/tcp; enrollment 1515/tcp) | Manager name `CGConsultany2` | Used by test agents (e.g. `107`, `081`, `112`–`115`) |
| Logstash beats input | `100.110.74.122:5044` | TLS, `ssl.verification_mode: none`; Metricbeat sends here | Established on agents |
| Deploy portal (Tailscale current) | `http://100.85.19.10:3096` (also `/deploy-agent.html`, `/install.sh`, `/downloads/...`) | HTTP from this workspace/Tailscale IP; no credentials needed | Live tested 2026-12-20; `/install.sh` ~12,074–12,076 bytes |
| Deploy portal / OpenSearch host (Tailscale) | `100.124.11.107` | Portal `https://100.124.11.107:3096`; OpenSearch `https://100.124.11.107:9200`; SSH port `2232` | Portal/OpenSearch host; basic-auth credentials not stored here |
| Public OpenSearch API | `https://49.50.109.223/es/` | Cluster `wazuh-cluster`, node `node-1`, version `7.10.2`; `/es/` health/search reachable without auth in tests | Used for alert/archive verification (`wazuh-alerts-4.x-*`, `wazuh-archives-4.x-*`) |
| Other Tailscale host | `100.91.162.21:22` | SSH port reachable in first probe; login not attempted | Reachable |
| Other VPS (non-AWS) | `86.38.243.67:65002` | SSH port reachable in first probe; login not attempted | Reachable |
| Old / unreachable probes | `13.51.146.25:22`; `49.50.115.243:2232` | unreachable in earlier probes | Unreachable |

### AWS account / network metadata

- AWS account: `135425822884`
- Region for eu-north-1 instances: `eu-north-1`
- VPC: `vpc-0adb76871feb12895`
- us-east-1 hosts: `ec2-3-216-78-238` (Debian 13 arm64), `ec2-13-218-171-241` (Debian 13 amd64)
- AWS CLI: installed at `C:\Program Files\Amazon\AWSCLIV2\aws.exe`; current `~/.aws/credentials` invalid/expired (`InvalidClientTokenId` / `AuthFailure`), so security-group changes were not done via CLI.
- Workspace machine public IP observed earlier: `103.120.254.89`; Tailscale IP: `100.85.19.10`.

## 4. Host configuration status (latest)

| Host | Agent / service state | Auditd state | Notes |
|------|-----------------------|--------------|-------|
| `ec2-13-218-171-241` (`agent-debian-arm`, x86_64) | `unishield-agent` + `unishield-metric-agent` active/enabled; agent `112 debian-amd` connected | `auditd` active/enabled; `50-unishield360-soc.rules` 0640; 42 rules loaded; localfile 1 | Repaired broken old `wazuh-agent`; full use-case suite (`scripts/auditd-use-cases.sh`) PASS; OpenSearch archives/alerts verified |
| `ec2-3-216-78-238` (`ip-172-31-11-119`, arm64) | old pre-rebrand arm64 package; `wazuh-agent` active; agent `081` connected | `auditd` active/enabled; 42 rules loaded; legacy `siem-base.rules` archived; localfile 1 | Arm64 combined DEB rebuild/portal upload (#42) still pending |
| `ec2-3-80-84-144` (`ip-172-31-25-234`, RHEL 10.3 x86_64) | `wazuh-agent` active/enabled; agent `118 Red-Hat-amd64-2` connected (duplicate name fixed) | installed `audit` 4.2.1; active/enabled; 42 rules; localfile 1 | Full use-case suite PASS; symlink watch resolution fixed |
| `ec2-52-91-19-27` (`ip-172-31-83-212`, RHEL 10.3 aarch64) | `wazuh-agent` active/enabled; agent `117 Red-hat-aarch64` connected | installed `audit` 4.2.1; active/enabled; 42 rules; localfile 1 | Full use-case suite PASS |
| `ec2-16-171-196-143` (`ip-172-31-45-72`, Ubuntu 24.04) | agent `107 ubuntu-amd64` connected; Metricbeat/Logstash established | `auditd` active/enabled; 42 rules loaded; localfile 1 | Runtime auditd + OpenSearch simulation verified |
| Portal host `100.85.19.10` / `100.124.11.107` | amd64 DEB current (28,484,782 bytes); arm64 DEB old (34,552,102 bytes) | n/a | Portal `/install.sh` current; arm64 artifact upload pending |
