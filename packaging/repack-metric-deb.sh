#!/usr/bin/env bash
#
# Add Apache-2.0 / Metricbeat notice documents to a prebuilt
# unishield-metric-agent .deb (Linux build host with dpkg-deb).
#
# Usage:
#   packaging/repack-metric-deb.sh <in-metric-agent.deb> <official-metricbeat-oss.deb> <out.deb>
#
set -euo pipefail

SRC="${1:?input metric-agent deb}"
OFFICIAL="${2:?official metricbeat-oss deb (for LICENSE.txt/NOTICE.txt)}"
OUT="${3:?output deb}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LIC_DIR="$ROOT_DIR/packaging/licenses"

need() { command -v "$1" >/dev/null 2>&1 || { echo "ERROR: missing tool: $1" >&2; exit 1; }; }
need dpkg-deb

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

dpkg-deb -R "$SRC" "$WORK/root"
dpkg-deb -R "$OFFICIAL" "$WORK/official"

MB_LICENSE="$(find "$WORK/official" -type f -path '*/usr/share/metricbeat/LICENSE.txt' -print -quit || true)"
MB_NOTICE="$(find "$WORK/official" -type f -path '*/usr/share/metricbeat/NOTICE.txt' -print -quit || true)"
[ -n "$MB_LICENSE" ] && [ -n "$MB_NOTICE" ] || {
  echo "ERROR: Metricbeat LICENSE.txt/NOTICE.txt not found in $OFFICIAL" >&2; exit 1;
}

DOC="$WORK/root/usr/share/doc/unishield-metric-agent"
LICOUT="$WORK/root/usr/share/licenses/unishield-metric-agent"
mkdir -p "$DOC" "$LICOUT"
# Full texts live outside /usr/share/doc so dpkg path-exclude=/usr/share/doc/*
# (common on container/minimal images) does not skip them; `copyright` stays in docs.
install -m 0644 "$MB_LICENSE" "$LICOUT/LICENSE-Apache-2.0"
install -m 0644 "$MB_LICENSE" "$LICOUT/LICENSE-Metricbeat-Apache-2.0"
install -m 0644 "$MB_NOTICE"  "$LICOUT/NOTICE-Metricbeat"
install -m 0644 "$LIC_DIR/metric-only-notices.txt" "$LICOUT/THIRD-PARTY-NOTICES"
install -m 0644 "$LIC_DIR/metric-deb-copyright.txt" "$DOC/copyright"

rm -rf "$WORK/out"
dpkg-deb --root-owner-group -b "$WORK/root" "$OUT" >/dev/null
echo "DONE: $OUT"
echo "-- license docs --"
dpkg-deb -c "$OUT" | grep -E 'usr/share/(doc|licenses)/unishield-metric-agent/'
