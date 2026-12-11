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
         "$ROOT/var/log/metricbeat"
install -m 0755 "$MB_BIN" "$ROOT/usr/share/metricbeat-oss/metricbeat"
install -m 0644 "$TPL/metricbeat.yml" "$ROOT/etc/metricbeat/metricbeat.yml"
install -m 0644 "$TPL/system.yml"     "$ROOT/etc/metricbeat/modules.d/system.yml"
install -m 0644 "$TPL/system.yml"     "$ROOT/usr/share/metricbeat-oss/modules.d/system.yml"
install -m 0644 "$TPL/unishield-metric-agent.service" "$ROOT/etc/systemd/system/unishield-metric-agent.service"

# Drop any stock metricbeat unit paths pulled in from the metricbeat RPM (we use our own).
rm -rf "$ROOT/usr/share/metricbeat" "$ROOT/etc/systemd/system/metricbeat.service" \
       "$ROOT/usr/lib/systemd/system/metricbeat.service" "$ROOT/etc/metricbeat/metricbeat.reference.yml" 2>/dev/null || true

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
  /usr/share/metricbeat-oss \
  /usr/share/metricbeat-oss/metricbeat \
  /usr/share/metricbeat-oss/modules.d \
  /usr/share/metricbeat-oss/modules.d/system.yml \
  /var/log/metricbeat ; do
  printf '%s\n' "$p" >> "$WORK/filelist"
done
sort -u "$WORK/filelist" -o "$WORK/filelist"

echo ">> extracting agent scriptlets"
rpm -qp --scripts "$WORK/agent.rpm" > "$WORK/scripts.txt" 2>/dev/null || true

mkdir -p "$WORK/rpmbuild"/{BUILD,BUILDROOT,RPMS,SOURCES,SPECS,SRPMS}
SPEC="$WORK/rpmbuild/SPECS/$NAME.spec"

python3 - "$WORK/scripts.txt" "$WORK/filelist" "$ARCH" "$NAME" "$VERSION" "$RELEASE" "$ROOT" "$SPEC" <<'PY'
import sys, re, os
scripts_path, filelist_path, arch, name, version, release, src_root, out = sys.argv[1:9]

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

files = [l for l in open(filelist_path, encoding='utf-8').read().splitlines() if l.strip()]

post_extra = """
systemctl daemon-reload >/dev/null 2>&1 || :
systemctl enable wazuh-agent >/dev/null 2>&1 || :
systemctl enable unishield-metric-agent >/dev/null 2>&1 || :
systemctl restart wazuh-agent >/dev/null 2>&1 || :
systemctl restart unishield-metric-agent >/dev/null 2>&1 || :
exit 0
"""

spec = f"""%global debug_package %{{nil}}
%global _build_id_links none
Name: {name}
Version: {version}
Release: {release}
Summary: UniShield360 Agent + Metricbeat OSS (combined)
License: Proprietary
AutoReqProv: yes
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
%files -f {filelist_path}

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

echo "DONE: $OUT_RPM"
