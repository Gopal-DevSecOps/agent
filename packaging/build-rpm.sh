#!/usr/bin/env bash
#
# Build a single combined RPM = UniShield360 (Wazuh) agent + Metricbeat OSS 7.10.2.
#
# Run this on a Linux build host (RHEL/Fedora/Rocky, or Debian/Ubuntu with the
# `rpm` package installed). It works for both native and cross-arch builds.
#
# Usage:
#   packaging/build-rpm.sh x86_64
#   packaging/build-rpm.sh aarch64
#
# Env overrides:
#   AGENT_RPM_URL, MB_RPM_URL, OUT_DIR
#
set -euo pipefail

ARCH="${1:-}"
case "$ARCH" in
  x86_64|aarch64) ;;
  *) echo "usage: $0 <x86_64|aarch64>" >&2; exit 2 ;;
esac

NAME="unishield-agent-combined"
VERSION="4.14.7+7.10.2"
RELEASE="1"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${OUT_DIR:-$ROOT_DIR/unishield360/downloads}"
TPL="$ROOT_DIR/packaging/metricbeat"
AGENT_TPL="$ROOT_DIR/packaging/agent"

AGENT_RPM_URL="${AGENT_RPM_URL:-https://packages.wazuh.com/4.x/yum/wazuh-agent-4.14.7-1.${ARCH}.rpm}"
MB_RPM_URL="${MB_RPM_URL:-https://artifacts.elastic.co/downloads/beats/metricbeat/metricbeat-oss-7.10.2-${ARCH}.rpm}"

need() { command -v "$1" >/dev/null 2>&1 || { echo "ERROR: missing required tool: $1" >&2; exit 1; }; }
need rpm; need rpmbuild; need rpm2cpio; need cpio; need curl; need python3; need find

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo ">> downloading sources for $ARCH"
curl -fsSL "$AGENT_RPM_URL" -o "$WORK/agent.rpm"
curl -fsSL "$MB_RPM_URL"    -o "$WORK/mb.rpm"

ROOT="$WORK/root"; mkdir -p "$ROOT"

echo ">> extracting agent rpm"
( cd "$ROOT" && rpm2cpio "$WORK/agent.rpm" | cpio -idm --quiet --no-absolute-filenames )

echo ">> extracting metricbeat binary"
mkdir -p "$WORK/mb"
( cd "$WORK/mb" && rpm2cpio "$WORK/mb.rpm" | cpio -idm --quiet --no-absolute-filenames )
MB_BIN="$(find "$WORK/mb" -type f -path '*/metricbeat/bin/metricbeat' -print -quit || true)"
if [ -z "$MB_BIN" ]; then
  MB_BIN="$(find "$WORK/mb" -type f -name metricbeat -print -quit || true)"
fi
[ -n "$MB_BIN" ] || { echo "ERROR: metricbeat binary not found in $MB_RPM_URL" >&2; exit 1; }
echo "   metricbeat binary: $MB_BIN"

echo ">> staging UniShield metricbeat layout"
mkdir -p "$ROOT/usr/share/metricbeat-oss/modules.d" \
         "$ROOT/etc/metricbeat/modules.d" \
         "$ROOT/etc/systemd/system" \
         "$ROOT/var/log/metricbeat" \
         "$ROOT/var/lib/metricbeat"
install -m 0755 "$MB_BIN" "$ROOT/usr/share/metricbeat-oss/metricbeat"
install -m 0644 "$TPL/metricbeat.yml" "$ROOT/etc/metricbeat/metricbeat.yml"
install -m 0644 "$TPL/system.yml"     "$ROOT/etc/metricbeat/modules.d/system.yml"
install -m 0644 "$TPL/system.yml"     "$ROOT/usr/share/metricbeat-oss/modules.d/system.yml"
install -m 0644 "$TPL/unishield-metric-agent.service" "$ROOT/etc/systemd/system/unishield-metric-agent.service"

# ---- License / notice docs (compliance) ----
# Upstream copyright/license notices stay in package docs; the UI/unit branding
# stays UniShield360. Metricbeat LICENSE/NOTICE come straight from the official
# Elastic RPM extracted at $WORK/mb.
echo ">> staging license documents"
# Fedora/RHEL convention + dnf `tsflags=nodocs` resilience: license/notice files
# live under /usr/share/licenses and are tagged %license (installed even when
# documentation is excluded).
DOCDIR="$ROOT/usr/share/licenses/unishield-agent-combined"
mkdir -p "$DOCDIR"
install -m 0644 "$ROOT_DIR/packaging/licenses/wazuh-LICENSE.txt" "$DOCDIR/LICENSE-Wazuh-GPLv2"
install -m 0644 "$ROOT_DIR/packaging/licenses/Apache-2.0.txt" "$DOCDIR/LICENSE-Apache-2.0"
install -m 0644 "$ROOT_DIR/packaging/licenses/THIRD-PARTY-NOTICES.txt" "$DOCDIR/THIRD-PARTY-NOTICES"
install -m 0644 "$ROOT_DIR/packaging/licenses/deb-copyright.txt" "$DOCDIR/copyright"
MB_NOTICE="$(find "$WORK/mb" -type f -path '*/usr/share/metricbeat/NOTICE.txt' -print -quit || true)"
MB_LICENSE_TXT="$(find "$WORK/mb" -type f -path '*/usr/share/metricbeat/LICENSE.txt' -print -quit || true)"
if [ -z "$MB_NOTICE" ] || [ -z "$MB_LICENSE_TXT" ]; then
  echo "ERROR: Metricbeat LICENSE.txt/NOTICE.txt not found in the official metricbeat RPM" >&2
  exit 1
fi
install -m 0644 "$MB_NOTICE" "$DOCDIR/NOTICE-Metricbeat"
install -m 0644 "$MB_LICENSE_TXT" "$DOCDIR/LICENSE-Metricbeat-Apache-2.0"
if [ -f "$ROOT/usr/share/doc/wazuh-agent/copyright" ]; then
  install -m 0644 "$ROOT/usr/share/doc/wazuh-agent/copyright" "$DOCDIR/Wazuh-copyright"
fi

# Drop any stock metricbeat unit paths pulled in from the metricbeat RPM (we use our own).
rm -rf "$ROOT/usr/share/metricbeat" "$ROOT/etc/systemd/system/metricbeat.service" \
       "$ROOT/usr/lib/systemd/system/metricbeat.service" "$ROOT/etc/metricbeat/metricbeat.reference.yml" 2>/dev/null || true

# ---- Rebrand the agent systemd unit: wazuh-agent.service -> unishield-agent.service ----
echo ">> rebranding agent unit (wazuh-agent -> unishield-agent)"
mkdir -p "$ROOT/usr/lib/systemd/system"
install -m 0644 "$AGENT_TPL/unishield-agent.service" "$ROOT/usr/lib/systemd/system/unishield-agent.service"
# Remove the upstream unit + SysV init script so ONLY unishield-agent.service exists
# (an init.d script left behind makes systemd's sysv-generator recreate wazuh-agent.service).
rm -f "$ROOT/usr/lib/systemd/system/wazuh-agent.service" \
      "$ROOT/etc/systemd/system/wazuh-agent.service" \
      "$ROOT/etc/rc.d/init.d/wazuh-agent" \
      "$ROOT/etc/init.d/wazuh-agent"
# Wazuh's internal installer templates (used by agent self-upgrade) reference the
# old unit name; rename the template and its references too.
: > "$WORK/rebrand_extra"
if [ -d "$ROOT/var/ossec/packages_files" ]; then
  while IFS= read -r tpl; do
    [ -n "$tpl" ] || continue
    new="${tpl%wazuh-agent.service}unishield-agent.service"
    mv "$tpl" "$new"
    sed -i 's/^Description=.*$/Description=UniShield360 Agent/' "$new"
    printf '/%s\n' "${new#"$ROOT"/}" >> "$WORK/rebrand_extra"
  done < <(find "$ROOT/var/ossec/packages_files" -type f -name 'wazuh-agent.service' 2>/dev/null || true)
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    sed -i 's/wazuh-agent\.service/unishield-agent.service/g' "$f"
  done < <(grep -rlI 'wazuh-agent\.service' "$ROOT/var/ossec/packages_files" 2>/dev/null || true)
fi

# RHEL9's brp-mangle-shebangs rejects the upstream `#!/usr/bin/env python`
# shebang (kaspersky.py) with a fatal ERROR on native builds; normalize it.
find "$ROOT/var/ossec" -type f -name '*.py' -exec \
  sed -i '1s|^#!/usr/bin/env python$|#!/usr/bin/env python3|' {} + 2>/dev/null || true

echo ">> building file list"
# Use the agent package's own file list (includes the empty dirs such as
# /var/ossec/logs that its %post relies on), keeping only entries present in
# the staged tree. Then append the Metricbeat additions.
: > "$WORK/filelist"
rpm -qpl "$WORK/agent.rpm" 2>/dev/null | while IFS= read -r p; do
  [ -n "$p" ] || continue
  if [ -e "$ROOT$p" ] || [ -L "$ROOT$p" ]; then
    printf '%s\n' "$p"
  fi
done >> "$WORK/filelist"
for p in \
  /etc/metricbeat \
  /etc/metricbeat/metricbeat.yml \
  /etc/metricbeat/modules.d \
  /etc/metricbeat/modules.d/system.yml \
  /etc/systemd/system/unishield-metric-agent.service \
  /usr/lib/systemd/system/unishield-agent.service \
  /usr/share/metricbeat-oss \
  /usr/share/metricbeat-oss/metricbeat \
  /usr/share/metricbeat-oss/modules.d \
  /usr/share/metricbeat-oss/modules.d/system.yml \
  /var/log/metricbeat \
  /var/lib/metricbeat \
  /usr/share/licenses/unishield-agent-combined ; do
  printf '%s\n' "$p" >> "$WORK/filelist"
done
# License/notice documents.
find "$DOCDIR" -type f | while IFS= read -r f; do
  printf '/%s\n' "${f#"$ROOT"/}"
done >> "$WORK/filelist"
# Files renamed during the service rebrand (Wazuh internal installer templates).
cat "$WORK/rebrand_extra" >> "$WORK/filelist" 2>/dev/null || true
sort -u "$WORK/filelist" -o "$WORK/filelist"

echo ">> extracting agent scriptlets"
rpm -qp --scripts "$WORK/agent.rpm" > "$WORK/scripts.txt" 2>/dev/null || true

echo ">> capturing source file ownership"
# RPM stores the authoritative owner/group/mode in its header, NOT in the cpio
# payload. Without this, the rebuilt package installs everything as root:root and
# the Wazuh agent (runs as user wazuh) cannot read /var/ossec/etc/ossec.conf.
rpm -qp --dump "$WORK/agent.rpm" 2>/dev/null > "$WORK/agent.dump" || true

mkdir -p "$WORK/rpmbuild"/{BUILD,BUILDROOT,RPMS,SOURCES,SPECS,SRPMS}
SPEC="$WORK/rpmbuild/SPECS/$NAME.spec"

python3 - "$WORK/scripts.txt" "$WORK/filelist" "$WORK/agent.dump" "$ARCH" "$NAME" "$VERSION" "$RELEASE" "$ROOT" "$SPEC" <<'PY'
import sys, re, os
scripts_path, filelist_path, dump_path, arch, name, version, release, src_root, out = sys.argv[1:10]

lines = open(scripts_path, encoding='utf-8', errors='replace').read().splitlines()
# rpm -qp --scripts prints "preinstall/postinstall/.../posttrans scriptlet (using ...):"
# headers. Detect every header generically so vendor bodies never leak into
# the previous section (this previously corrupted %post with a posttrans header).
header_re = re.compile(r'^([A-Za-z]+)\s+scriptlet\b.*:\s*$')
name_map = {
    'preinstall': 'pre',
    'postinstall': 'post',
    'preuninstall': 'preun',
    'postuninstall': 'postun',
    'pretrans': 'pretrans',
    'posttrans': 'posttrans',
}
sections = {'pre': '', 'post': '', 'preun': '', 'postun': '', 'pretrans': '', 'posttrans': ''}
cur = None
for line in lines:
    m = header_re.match(line.strip())
    if m:
        cur = name_map.get(m.group(1).lower())
        continue
    if cur:
        sections[cur] += line + '\n'

# Rebrand service references in the inherited Wazuh scriptlets:
# the `wazuh-agent` systemd service becomes `unishield-agent`. Paths such as
# /var/ossec/bin/wazuh-agentd and /etc/init.d/wazuh-agent stay untouched.
def rebrand_service(text):
    out = []
    for ln in text.splitlines():
        if re.search(r'\bsystemctl\b', ln) or re.search(r'\bservice\s', ln) or 'wazuh-agent.service' in ln:
            ln = re.sub(r'\bwazuh-agent\.service\b', 'unishield-agent.service', ln)
            ln = re.sub(r'\bwazuh-agent\b', 'unishield-agent', ln)
        out.append(ln)
    return '\n'.join(out) + ('\n' if text.endswith('\n') else '')

for _k in list(sections):
    sections[_k] = rebrand_service(sections[_k])

files = [l for l in open(filelist_path, encoding='utf-8').read().splitlines() if l.strip()]

# Parse the source RPM's per-path ownership/mode (authoritative metadata).
def _octal(s):
    try:
        return int(s, 8)
    except (TypeError, ValueError):
        return 0

src_attrs = {}
try:
    for dline in open(dump_path, encoding='utf-8', errors='replace').read().splitlines():
        parts = dline.split()
        if len(parts) < 7:
            continue
        p, mode, owner, group = parts[0], parts[4], parts[5], parts[6]
        m = _octal(mode)
        src_attrs[p] = ('%04o' % (m & 0o7777), owner, group, bool(m & 0o040000))
except FileNotFoundError:
    pass

# Ownership for the Metricbeat additions (not present in the source RPM).
addon_attrs = {
    '/etc/metricbeat': ('0755', 'root', 'root', True),
    '/etc/metricbeat/metricbeat.yml': ('0644', 'root', 'root', False),
    '/etc/metricbeat/modules.d': ('0755', 'root', 'root', True),
    '/etc/metricbeat/modules.d/system.yml': ('0644', 'root', 'root', False),
    '/etc/systemd/system/unishield-metric-agent.service': ('0644', 'root', 'root', False),
    '/usr/lib/systemd/system/unishield-agent.service': ('0644', 'root', 'root', False),
    '/usr/share/metricbeat-oss': ('0755', 'root', 'root', True),
    '/usr/share/metricbeat-oss/metricbeat': ('0755', 'root', 'root', False),
    '/usr/share/metricbeat-oss/modules.d': ('0755', 'root', 'root', True),
    '/usr/share/metricbeat-oss/modules.d/system.yml': ('0644', 'root', 'root', False),
    '/var/log/metricbeat': ('0755', 'root', 'root', True),
    '/var/lib/metricbeat': ('0755', 'root', 'root', True),
}

file_entries = []
for p in files:
    if p in src_attrs:
        perm, owner, group, isdir = src_attrs[p]
    elif p in addon_attrs:
        perm, owner, group, isdir = addon_attrs[p]
    else:
        isdir = os.path.isdir(os.path.join(src_root, p.lstrip('/')))
        perm, owner, group = ('0755', 'root', 'root') if isdir else ('0644', 'root', 'root')
    licdir = '/usr/share/licenses/unishield-agent-combined'
    if p == licdir or p.startswith(licdir + '/'):
        if isdir:
            file_entries.append('%%attr(%s,%s,%s) %%dir %s' % (perm, owner, group, p))
        else:
            # %license files are installed even when dnf uses tsflags=nodocs.
            file_entries.append('%%license %%attr(%s,%s,%s) %s' % (perm, owner, group, p))
        continue
    tag = '%dir ' if isdir else ''
    file_entries.append('%%attr(%s,%s,%s) %s%s' % (perm, owner, group, tag, p))

files_block = '\n'.join(file_entries)

post_extra = """
systemctl daemon-reload >/dev/null 2>&1 || :
# migrate from a legacy wazuh-agent unit (older package / official Wazuh package)
if [ -f /etc/systemd/system/multi-user.target.wants/wazuh-agent.service ]; then
  systemctl disable wazuh-agent >/dev/null 2>&1 || :
  rm -f /etc/systemd/system/multi-user.target.wants/wazuh-agent.service
fi
systemctl stop wazuh-agent >/dev/null 2>&1 || :
systemctl enable unishield-agent >/dev/null 2>&1 || :
systemctl enable unishield-metric-agent >/dev/null 2>&1 || :
systemctl restart unishield-agent >/dev/null 2>&1 || :
systemctl restart unishield-metric-agent >/dev/null 2>&1 || :
exit 0
"""

spec = f"""%global debug_package %{{nil}}
%global _build_id_links none
Name: {name}
Version: {version}
Release: {release}
Summary: UniShield360 Agent + Metricbeat OSS (combined)
License: GPLv2+ and ASL 2.0
AutoReqProv: yes
Requires: /usr/bin/ps
Conflicts: wazuh-agent, metricbeat, unishield-agent, unishield-metric-agent
Obsoletes: wazuh-agent, metricbeat, unishield-agent, unishield-metric-agent
Provides: unishield-agent, unishield-metric-agent

%description
Combined UniShield360 (Wazuh) agent and Metricbeat OSS 7.10.2 in one package.

%prep

%build

%install
rm -rf %{{buildroot}}
mkdir -p %{{buildroot}}
cp -a {src_root}/. %{{buildroot}}/
"""

for tag in ('pre', 'post', 'preun', 'postun', 'pretrans', 'posttrans'):
    body = sections[tag].strip('\n')
    if tag == 'post':
        body = (body + post_extra).strip('\n')
    if body:
        spec += f"\n%{tag}\n{body}\n"

spec += f"""
%files
{files_block}

%changelog
* Fri Dec 11 2026 UniShield <support@unishield360.com> - {version}-{release}
- Combined UniShield360 agent + Metricbeat OSS build
"""

open(out, 'w').write(spec)
print('spec written:', out)
PY

echo ">> rpmbuild ($ARCH)"
# Cross-arch builds (e.g. aarch64 on an x86_64 host) cannot run the host's
# brp-strip on foreign ELF payloads, so skip the post-install processing there.
RPMBUILD_EXTRA=()
if [ "$ARCH" != "$(uname -m)" ]; then
  RPMBUILD_EXTRA+=(--define '__os_install_post %{nil}')
fi
rpmbuild --define "_topdir $WORK/rpmbuild" --target "$ARCH" "${RPMBUILD_EXTRA[@]}" -bb "$SPEC"

mkdir -p "$OUT_DIR"
RPM_FILE="$(find "$WORK/rpmbuild/RPMS" -type f -name "$NAME-$VERSION-$RELEASE.$ARCH.rpm" -print -quit)"
[ -n "$RPM_FILE" ] || { echo "ERROR: built rpm not found" >&2; exit 1; }
cp -f "$RPM_FILE" "$OUT_DIR/"
OUT_RPM="$OUT_DIR/$(basename "$RPM_FILE")"

echo ">> verify"
rpm -qpi "$OUT_RPM" | egrep -i '^(Name|Version|Release|Architecture|Summary)' || true
echo "-- scriptlet sections (must include posttrans separately) --"
rpm -qp --scripts "$OUT_RPM" | grep -nE '^[A-Za-z]+ scriptlet' || true
echo "-- critical dirs (logs/tmp/queue must be present) --"
if rpm -qpl "$OUT_RPM" | grep -qE '^/var/ossec/(logs|tmp)(/|$)'; then
  rpm -qpl "$OUT_RPM" | grep -E '^/var/ossec/(logs|tmp|queue)(/|$)'
else
  echo "WARNING: /var/ossec logs/tmp dirs missing from package" >&2
fi
echo "-- agent service unit (must be unishield-agent.service only) --"
rpm -qpl "$OUT_RPM" | grep -E 'systemd/system/(unishield|wazuh)-agent\.service$|/init\.d/wazuh-agent$' || echo "WARNING: agent unit missing" >&2
echo "-- license metadata + docs --"
rpm -qp --qf 'License: %{LICENSE}\n' "$OUT_RPM" || true
MISSING_DOCS=""
RPM_PATHS="$(rpm -qpl "$OUT_RPM")"
for f in LICENSE-Wazuh-GPLv2 LICENSE-Apache-2.0 NOTICE-Metricbeat THIRD-PARTY-NOTICES copyright; do
  printf '%s\n' "$RPM_PATHS" | grep -qx "/usr/share/licenses/unishield-agent-combined/$f" || MISSING_DOCS="$MISSING_DOCS $f"
done
if [ -n "$MISSING_DOCS" ]; then
  echo "ERROR: license docs missing from RPM:$MISSING_DOCS" >&2; exit 1
fi
printf '%s\n' "$RPM_PATHS" | grep -E '^/usr/share/licenses/unishield-agent-combined/' | sort

echo "DONE: $OUT_RPM"
