#!/usr/bin/env bash
#
# Add Apache-2.0 / Metricbeat notice documents to a prebuilt
# unishield-metric-agent .rpm. Mirrors build-rpm.sh's ownership/scriptlet
# preservation and tags license files with %license (installed even when dnf
# uses tsflags=nodocs).
#
# Usage:
#   packaging/repack-metric-rpm.sh <in-metric-agent.rpm> <out.rpm> [official-metricbeat-oss.rpm]
#
set -euo pipefail

SRC="${1:?input metric-agent rpm}"
OUT="${2:?output rpm}"
MB_URL="${3:-https://artifacts.elastic.co/downloads/beats/metricbeat/metricbeat-oss-7.10.2-$(uname -m).rpm}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LIC_DIR="$ROOT_DIR/packaging/licenses"

need() { command -v "$1" >/dev/null 2>&1 || { echo "ERROR: missing required tool: $1" >&2; exit 1; }; }
need rpm; need rpmbuild; need rpm2cpio; need cpio; need python3; need find

ARCH="$(rpm -qp --qf '%{ARCH}' "$SRC")"
NAME="$(rpm -qp --qf '%{NAME}' "$SRC")"
VERSION="$(rpm -qp --qf '%{VERSION}' "$SRC")"
RELEASE="$(rpm -qp --qf '%{RELEASE}' "$SRC")"
SUMMARY="$(rpm -qp --qf '%{SUMMARY}' "$SRC")"
[ "$NAME" = "unishield-metric-agent" ] || { echo "ERROR: unexpected package: $NAME" >&2; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

if [ -f "$MB_URL" ]; then
  MB_RPM="$MB_URL"
else
  need curl
  MB_RPM="$WORK/mb.rpm"
  curl -fsSL "$MB_URL" -o "$MB_RPM"
fi

ROOT="$WORK/root"; mkdir -p "$ROOT"
echo ">> extracting metric-agent rpm"
( cd "$ROOT" && rpm2cpio "$SRC" | cpio -idm --quiet --no-absolute-filenames )
mkdir -p "$WORK/mb"
( cd "$WORK/mb" && rpm2cpio "$MB_RPM" | cpio -idm --quiet --no-absolute-filenames )

MB_LICENSE="$(find "$WORK/mb" -type f -path '*/usr/share/metricbeat/LICENSE.txt' -print -quit || true)"
MB_NOTICE="$(find "$WORK/mb" -type f -path '*/usr/share/metricbeat/NOTICE.txt' -print -quit || true)"
[ -n "$MB_LICENSE" ] && [ -n "$MB_NOTICE" ] || {
  echo "ERROR: Metricbeat LICENSE.txt/NOTICE.txt not found in official metricbeat rpm" >&2; exit 1;
}

DOCDIR="$ROOT/usr/share/licenses/unishield-metric-agent"
mkdir -p "$DOCDIR"
install -m 0644 "$MB_LICENSE" "$DOCDIR/LICENSE-Apache-2.0"
install -m 0644 "$MB_LICENSE" "$DOCDIR/LICENSE-Metricbeat-Apache-2.0"
install -m 0644 "$MB_NOTICE"  "$DOCDIR/NOTICE-Metricbeat"
install -m 0644 "$LIC_DIR/metric-only-notices.txt" "$DOCDIR/THIRD-PARTY-NOTICES"
install -m 0644 "$LIC_DIR/metric-deb-copyright.txt" "$DOCDIR/copyright"

: > "$WORK/filelist"
rpm -qpl "$SRC" 2>/dev/null | while IFS= read -r p; do
  [ -n "$p" ] || continue
  if [ -e "$ROOT$p" ] || [ -L "$ROOT$p" ]; then printf '%s\n' "$p"; fi
done >> "$WORK/filelist"
printf '%s\n' "/usr/share/licenses/unishield-metric-agent" >> "$WORK/filelist"
find "$DOCDIR" -type f | while IFS= read -r f; do
  printf '/%s\n' "${f#"$ROOT"/}"
done >> "$WORK/filelist"
sort -u "$WORK/filelist" -o "$WORK/filelist"

rpm -qp --scripts "$SRC" > "$WORK/scripts.txt" 2>/dev/null || true
rpm -qp --dump "$SRC" 2>/dev/null > "$WORK/agent.dump" || true

mkdir -p "$WORK/rpmbuild"/{BUILD,BUILDROOT,RPMS,SOURCES,SPECS,SRPMS}
SPEC="$WORK/rpmbuild/SPECS/$NAME.spec"

python3 - "$WORK/scripts.txt" "$WORK/filelist" "$WORK/agent.dump" "$ARCH" "$NAME" "$VERSION" "$RELEASE" "$SUMMARY" "$ROOT" "$SPEC" <<'PY'
import sys, re, os
scripts_path, filelist_path, dump_path, arch, name, version, release, summary, src_root, out = sys.argv[1:11]

lines = open(scripts_path, encoding='utf-8', errors='replace').read().splitlines()
header_re = re.compile(r'^([A-Za-z]+)\s+scriptlet\b.*:\s*$')
name_map = {'preinstall': 'pre', 'postinstall': 'post', 'preuninstall': 'preun',
            'postuninstall': 'postun', 'pretrans': 'pretrans', 'posttrans': 'posttrans'}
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

def _octal(s):
    try: return int(s, 8)
    except (TypeError, ValueError): return 0

src_attrs = {}
for dline in open(dump_path, encoding='utf-8', errors='replace').read().splitlines():
    parts = dline.split()
    if len(parts) < 7: continue
    p, mode, owner, group = parts[0], parts[4], parts[5], parts[6]
    m = _octal(mode)
    src_attrs[p] = ('%04o' % (m & 0o7777), owner, group, bool(m & 0o040000))

licdir = '/usr/share/licenses/unishield-metric-agent'
file_entries = []
for p in files:
    if p in src_attrs:
        perm, owner, group, isdir = src_attrs[p]
    else:
        isdir = os.path.isdir(os.path.join(src_root, p.lstrip('/')))
        perm, owner, group = ('0755', 'root', 'root') if isdir else ('0644', 'root', 'root')
    if p == licdir or p.startswith(licdir + '/'):
        if isdir:
            file_entries.append('%%attr(%s,%s,%s) %%dir %s' % (perm, owner, group, p))
        else:
            file_entries.append('%%license %%attr(%s,%s,%s) %s' % (perm, owner, group, p))
        continue
    tag = '%dir ' if isdir else ''
    file_entries.append('%%attr(%s,%s,%s) %s%s' % (perm, owner, group, tag, p))

files_block = '\n'.join(file_entries)
spec = f"""%global debug_package %{{nil}}
%global _build_id_links none
Name: {name}
Version: {version}
Release: {release}
Summary: {summary}
License: Apache-2.0
AutoReqProv: yes
Conflicts: metricbeat, unishield-agent-combined
Obsoletes: metricbeat

%description
{summary}

%prep

%build

%install
rm -rf %{{buildroot}}
mkdir -p %{{buildroot}}
cp -a {src_root}/. %{{buildroot}}/
"""
for tag in ('pre', 'post', 'preun', 'postun', 'pretrans', 'posttrans'):
    body = sections[tag].strip('\n')
    if body:
        spec += f"\n%{tag}\n{body}\n"
spec += f"""
%files
{files_block}

%changelog
* Thu Dec 17 2026 UniShield <support@unishield360.com> - {version}-{release}
- Added Apache-2.0 / Metricbeat license and notice documents
"""
open(out, 'w').write(spec)
print('spec written:', out)
PY

echo ">> rpmbuild ($ARCH)"
RPMBUILD_EXTRA=()
if [ "$ARCH" != "$(uname -m)" ]; then
  RPMBUILD_EXTRA+=(--define '__os_install_post %{nil}')
fi
rpmbuild --define "_topdir $WORK/rpmbuild" --target "$ARCH" "${RPMBUILD_EXTRA[@]}" -bb "$SPEC" >/dev/null
RPM_FILE="$(find "$WORK/rpmbuild/RPMS" -type f -name "$NAME-$VERSION-$RELEASE.$ARCH.rpm" -print -quit)"
[ -n "$RPM_FILE" ] || { echo "ERROR: built rpm not found" >&2; exit 1; }
cp -f "$RPM_FILE" "$OUT"
echo "DONE: $OUT"
echo "-- license metadata + docs --"
rpm -qp --qf 'License: %{LICENSE}\n' "$OUT"
rpm -qpl "$OUT" | grep -E '^/usr/share/licenses/unishield-metric-agent/' || { echo "ERROR: license docs missing" >&2; exit 1; }
