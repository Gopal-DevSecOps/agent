# License Compliance — UniShield360 Agent Packages (2026-12-17)

> This is an engineering compliance record, not legal advice. Legal should review
> redistribution of rebranded GPLv2/Apache-2.0 binaries before public release.

## Scope

Applies to UniShield360 Linux packages:

| Package | Contents | Licenses |
|---------|----------|----------|
| `unishield-agent-combined` (DEB amd64/arm64, RPM x86_64/aarch64) | Wazuh Agent 4.14.7 + Metricbeat OSS 7.10.2 | GPLv2 + OpenSSL exception (Wazuh); Apache-2.0 (Metricbeat) |
| `unishield-metric-agent` 7.10.2 (DEB amd64, RPM x86_64) | Metricbeat OSS 7.10.2 | Apache-2.0 |
| `unishield-agent` 4.14.7 agent-only packages | Wazuh Agent 4.14.7 | GPLv2 + OpenSSL exception |

## What was wrong before

- RPM spec declared `License: Proprietary` although the payload is GPLv2 + Apache-2.0.
- No Wazuh GPLv2 license text / source offer, and no Metricbeat Apache-2.0
  `LICENSE`/`NOTICE`, were shipped in RPM or combined DEB.
- Standalone metric 7.10.2 DEB/RPM had `License: Apache-2.0` (RPM) but no license
  documents.
- Metricbeat **8.10.4** artifacts were offered in the deploy page / `/install.sh`
  although Metricbeat 8.10.4 is under Elastic License 2.0 / SSPL (not Apache-2.0).

## Fix implemented

### Package documents

- Assets in `packaging/licenses/`:
  - `wazuh-LICENSE.txt` — verbatim Wazuh v4.14.7 `LICENSE` (GPLv2 + OpenSSL exception)
    from `https://raw.githubusercontent.com/wazuh/wazuh/v4.14.7/LICENSE`
  - `Apache-2.0.txt` — Apache License 2.0 text
  - `THIRD-PARTY-NOTICES.txt` — components, versions, modifications, source links,
    GPLv2 §3(b) written offer (`support@unishield360.com`, 3 years)
  - `deb-copyright.txt` / `metric-deb-copyright.txt` — Debian copyright summaries
  - `metric-only-notices.txt` — metric-only package notice
- Metricbeat `LICENSE.txt` / `NOTICE.txt` are extracted at build time from the
  official Elastic package (`metricbeat-oss-7.10.2-*.deb` / `metricbeat-oss-7.10.2-*.rpm`);
  the ~8.5 MB upstream NOTICE is not committed to git.
- Consolidated doc path (combined packages):
  - `/usr/share/licenses/unishield-agent-combined/`
    (`LICENSE-Wazuh-GPLv2`, `LICENSE-Apache-2.0`, `LICENSE-Metricbeat-Apache-2.0`,
    `NOTICE-Metricbeat`, `Wazuh-copyright`, `THIRD-PARTY-NOTICES`, `copyright`)
  - `/usr/share/doc/unishield-agent-combined/copyright` (Debian summary)
- Metric-only path: `/usr/share/licenses/unishield-metric-agent/` plus
  `/usr/share/doc/unishield-metric-agent/copyright`.
- Why `/usr/share/licenses/`: Rocky images use dnf `tsflags=nodocs` (skips
  `/usr/share/doc` docs) and Ubuntu/Debian container images use
  `path-exclude=/usr/share/doc/*` (only `copyright` survives). RPM marks the files
  `%license` so they install even with `nodocs`; DEB full texts sit outside the
  excluded docs tree.

### Builders

- `packaging/build-combined-deb.js`
  - Control normalized: `Package: unishield-agent-combined`,
    `Version: 4.14.7+7.10.2-1`, UniShield maintainer/homepage/description,
    `Conflicts/Replaces` legacy `wazuh-agent`, `metricbeat`, `unishield-agent`,
    `unishield-metric-agent`.
  - Injects license docs + `copyright`; self-verify fails if required files missing.
  - Injects `postinst` block enabling/starting **both** `unishield-agent` and
    `unishield-metric-agent`.
  - New args: `--mb-official <official metricbeat-oss deb>` (license docs for native
    amd64), `--version <deb version>`.
- `packaging/build-rpm.sh`
  - `License: GPLv2+ and ASL 2.0`.
  - Stages `packaging/licenses/` + official Metricbeat docs into
    `/usr/share/licenses/unishield-agent-combined/`; emits `%license` entries.
  - Verify step fails if any required license file is absent.
- `packaging/repack-metric-deb.sh`, `packaging/repack-metric-rpm.sh` — add Apache-2.0
  docs to the prebuilt metric-only 7.10.2 packages (RPM `License: Apache-2.0`,
  `%license` files).

### Portal

- `unishield360/licenses.html` — public license/notice page (components, source links,
  written offer, modifications); served directly at `/licenses.html` (footer link removed
  from the deploy UI on request).
- `metricbeat-8104` / `combined-8104` removed from `deploy-agent.html`
  (`PACKAGE_TYPES`, `MATRIX`, `<option>`), `server.js` `INSTALL_PKGS`, and
  `install.sh.template`.
- `server.js` returns `404 Not found (license review pending)` for any
  `/downloads/*8.10.4*` or `*8104*` path.
- Still to do on the portal host: move existing 8.10.4 artifacts out of the served
  `unishield360/downloads/` directory (the 404 guard blocks them, but moving is cleaner).

### Modifications to upstream (documented in THIRD-PARTY-NOTICES + licenses.html)

- Agent systemd unit renamed to `unishield-agent.service` (`Description=UniShield360
  Agent`); stock `wazuh-agent.service` and SysV init script removed; inherited
  maintainer scripts/templates updated to the new unit name. Modified files remain
  under their upstream licenses; copyright notices preserved.
- Metricbeat config replaced with Logstash output template (no embedded credentials),
  installed under `/usr/share/metricbeat-oss`.
- Packaging/install helpers rewritten for UniShield360 combined layout.

## Source / written offer

- Wazuh 4.14.7 source: https://github.com/wazuh/wazuh/tree/v4.14.7
  (official packages: https://packages.wazuh.com/4.x/)
- Metricbeat OSS 7.10.2 source: https://github.com/elastic/beats/tree/v7.10.2
- GPLv2 §3(b) offer: 3-year written offer included in `THIRD-PARTY-NOTICES` and
  `licenses.html`, contact `support@unishield360.com`; cost no more than physical
  source distribution. Modified build scripts are part of this repo.

## Verification performed (2026-12-17, fresh containers)

- **Ubuntu 24.04 amd64 DEB** (`u360-lic-u24b`): `unishield-agent` +
  `unishield-metric-agent` active/enabled, `wazuh-agent` absent, agent connected,
  Logstash established; `/usr/share/licenses/unishield-agent-combined/` has all files
  and `/usr/share/doc/unishield-agent-combined/copyright` present.
- **Rocky 9 x86_64 RPM** (`u360-lic-r9b`, image `tsflags=nodocs`): both services
  active/enabled, agent connected, Logstash established;
  `License=GPLv2+ and ASL 2.0`; `%license` files installed under
  `/usr/share/licenses/unishield-agent-combined/`.
- **Metric-only 7.10.2 DEB + RPM**: install OK, service active, Apache-2.0/NOTICE docs
  present under `/usr/share/licenses/unishield-metric-agent/`.
- **Arm64 combined DEB + RPM** (new license/rebrand builds, QEMU fresh containers,
  2026-12-17): both services active/enabled, legacy `wazuh-agent` absent, license docs
  present; agents `098 u360-arm-u24-comb` and `100 u360-arm-r9-comb` connected,
  Logstash established. Official agent-only arm64 DEB/RPM also verified (agents `099`
  and `102` connected). See `TESTING.md` §2.12. Portal upload pending (EC2 host had
  installed the stale pre-rebrand artifact).

## Remaining / follow-ups

1. Upload rebuilt 7.10.2 artifacts (DEB amd64/arm64, RPM x86_64/aarch64, metric-only
   DEB/RPM) to portal `unishield360/downloads/`; deploy updated `server.js`,
   `deploy-agent.html`, `install.sh.template`, `licenses.html`; move/remove 8.10.4
   artifacts from the portal host.
2. Re-run EC2 arm64 upgrade with the new arm64 artifact after upload
   (`apt-get install --reinstall -y ./new_arm64.deb` or fresh host) and verify
   `systemctl status unishield-agent` (active, `UniShield360 Agent`) and FIM `/root`.
   QEMU fresh-container arm64 combined DEB/RPM tests already PASS (2026-12-17).
3. Windows `.exe` installers (agent-only / metric-only / combined): notices are not yet
   bundled inside the NSIS/EXE installers; `licenses.html` covers online notices.
   Repackage or attach `THIRD-PARTY-NOTICES` when Windows distribution is in scope.
4. Legal review of rebranding/redistribution under GPLv2 + Apache-2.0 before public
   release; keep this record updated.
