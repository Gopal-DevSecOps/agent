#!/usr/bin/env bash
# uninstall-all-agents.sh
# Ek hi script se Linux par sab agents uninstall: Wazuh/UniShield agent + Metricbeat (unishield-metric-agent) + auditd SOC baseline + leftovers + wazuh user/group.
# Run:  sudo bash uninstall-all-agents.sh
# Note: root chahiye; script khud sudo se re-exec ho jaati hai.
set -uo pipefail

LOG="/tmp/uninstall-all-agents.log"
log() {
  local line
  line="$(date '+%Y-%m-%dT%H:%M:%S')  $*"
  echo "$line"
  echo "$line" >>"$LOG"
}

# ---- root check ----
if [ "$(id -u)" -ne 0 ]; then
  echo "Root privileges required - re-running with sudo ..."
  exec sudo bash "$0" "$@"
fi

echo "===== UNINSTALL ALL AGENTS $(date '+%Y-%m-%dT%H:%M:%S') =====" >"$LOG"
log "===== START ====="

# ---- detect package manager ----
PKG_MGR=""
if command -v apt-get >/dev/null 2>&1; then PKG_MGR=apt
elif command -v dnf   >/dev/null 2>&1; then PKG_MGR=dnf
elif command -v zypper >/dev/null 2>&1; then PKG_MGR=zypper
elif command -v yum   >/dev/null 2>&1; then PKG_MGR=yum
else PKG_MGR=rpm; fi
log "package manager: $PKG_MGR"

# ============ 0) AUDITD BASELINE cleanup ============
log "===== AUDITD ====="
if command -v auditctl >/dev/null 2>&1; then
  auditctl -D >>"$LOG" 2>&1 && log "auditctl: runtime rules cleared" || log "auditctl -D warn"
fi
for f in /etc/audit/rules.d/50-unishield360-soc.rules /etc/audit/rules.d/51-unishield360-extra.rules /etc/audit/rules.d/siem-base.rules; do
  [ -f "$f" ] || continue
  if [ "$f" = "/etc/audit/rules.d/50-unishield360-soc.rules" ] || \
     [ "$f" = "/etc/audit/rules.d/51-unishield360-extra.rules" ] || \
     grep -qE 'audit-wazuh-|setup-auditd\.sh|UniShield360 SOC' "$f" 2>/dev/null; then
    rm -f "$f" && log "deleted $f" || log "FAILED $f"
  fi
done
if [ -d /root/auditd-backup ]; then
  rm -rf /root/auditd-backup && log "deleted /root/auditd-backup" || log "FAILED /root/auditd-backup"
fi

# ============ 1) SERVICES stop + disable ============
log "===== SERVICES ====="
SERVICES="unishield-agent wazuh-agent unishield-metric-agent metricbeat metricbeat-oss ossec ossec-agent WazuhSvc auditd audit-rules"
for s in $SERVICES; do
  if systemctl is-active --quiet "$s" 2>/dev/null || systemctl is-enabled --quiet "$s" 2>/dev/null; then
    systemctl disable --now "$s" 2>/dev/null && log "disabled+stopped $s" || log "disable fail $s"
  elif [ -f "/etc/systemd/system/$s.service" ] || [ -f "/usr/lib/systemd/system/$s.service" ]; then
    systemctl disable --now "$s" 2>/dev/null && log "disabled+stopped $s (unit found)" || log "disable fail $s"
  fi
  if command -v service >/dev/null 2>&1 && service "$s" status >/dev/null 2>&1; then
    service "$s" stop 2>/dev/null && log "service stop $s"
  fi
  if systemctl is-active --quiet "$s" 2>/dev/null; then
    systemctl stop "$s" 2>/dev/null || service "$s" stop 2>/dev/null || true
    log "post-disable stop attempt $s"
  fi
done

# ============ 2) PROCESSES kill ============
log "===== PROCESSES ====="
for pat in 'wazuh-' 'ossec-' 'metricbeat'; do
  pids="$(pgrep -f "$pat" 2>/dev/null || true)"
  if [ -n "$pids" ]; then
    # shellcheck disable=SC2086
    kill -9 $pids 2>/dev/null && log "killed ($pat): $pids" || log "kill fail ($pat): $pids"
  fi
done

# ============ 3) PACKAGES remove ============
log "===== PACKAGES ====="

# Broken/partial installs may have deleted /var/ossec files but left dpkg
# maintainer scripts installed; upstream prerm/postrm then fail on missing
# wazuh-control or an empty tmp/conffiles glob. Seed only what is missing.
if [ "$PKG_MGR" = "apt" ]; then
  if [ ! -e /var/ossec/bin/wazuh-control ]; then
    mkdir -p /var/ossec/bin
    printf '#!/bin/sh\nexit 0\n' >/var/ossec/bin/wazuh-control
    chmod 755 /var/ossec/bin/wazuh-control
    log "seeded missing /var/ossec/bin/wazuh-control"
  fi
  mkdir -p /var/ossec/tmp/conffiles
  if [ -z "$(ls -A /var/ossec/tmp/conffiles 2>/dev/null)" ]; then
    : >/var/ossec/tmp/conffiles/placeholder
    log "seeded non-hidden /var/ossec/tmp/conffiles/placeholder"
  fi
fi

installed_pkgs() {
  case "$PKG_MGR" in
    apt)   dpkg-query -W -f='${db:Status-Status} ${Package}\n' 2>/dev/null | awk '$1 != "not-installed" {print $2}' | sort -u ;;
    dnf|yum) rpm -qa --qf '%{NAME}\n' 2>/dev/null ;;
    zypper) rpm -qa --qf '%{NAME}\n' 2>/dev/null ;;
    rpm)   rpm -qa --qf '%{NAME}\n' 2>/dev/null ;;
  esac
}

FOUND_PKGS=""
ALL_PKGS="$(installed_pkgs)"
for p in $ALL_PKGS; do
  case "$p" in
    unishield-agent|unishield-agent-*|unishield-agent-combined*|unishield-metric-agent*|\
    wazuh-agent*|wazuh-manager*|metricbeat*|ossec|ossec-hids*|auditd|audit|audit-rules*)
      FOUND_PKGS="$FOUND_PKGS $p" ;;
  esac
done

if [ -z "${FOUND_PKGS// /}" ]; then
  log "no agent packages installed"
else
  log "removing:$FOUND_PKGS"
  case "$PKG_MGR" in
    apt)
      if DEBIAN_FRONTEND=noninteractive apt-get purge -y $FOUND_PKGS >>"$LOG" 2>&1; then
        log "apt purge OK"
      else
        log "apt purge had errors - fallback dpkg --purge --force-all"
        dpkg --purge --force-all $FOUND_PKGS >>"$LOG" 2>&1 && log "dpkg purge fallback OK" || log "dpkg purge fallback had errors (see log)"
      fi
      apt-get autoremove -y >>"$LOG" 2>&1 || true
      ;;
    dnf)
      if dnf remove -y $FOUND_PKGS >>"$LOG" 2>&1; then log "dnf remove OK"; else log "dnf remove had errors - fallback rpm -e --nodeps"; for p in $FOUND_PKGS; do rpm -e --nodeps "$p" >>"$LOG" 2>&1 && log "rpm -e --nodeps $p" || log "rpm fallback failed $p"; done; fi ;;
    yum)
      if yum remove -y $FOUND_PKGS >>"$LOG" 2>&1; then log "yum remove OK"; else log "yum remove had errors - fallback rpm -e --nodeps"; for p in $FOUND_PKGS; do rpm -e --nodeps "$p" >>"$LOG" 2>&1 && log "rpm -e --nodeps $p" || log "rpm fallback failed $p"; done; fi ;;
    zypper)
      if zypper -n remove $FOUND_PKGS >>"$LOG" 2>&1; then log "zypper remove OK"; else log "zypper remove had errors - fallback rpm -e --nodeps"; for p in $FOUND_PKGS; do rpm -e --nodeps "$p" >>"$LOG" 2>&1 && log "rpm -e --nodeps $p" || log "rpm fallback failed $p"; done; fi ;;
    rpm)
      for p in $FOUND_PKGS; do rpm -e "$p" >>"$LOG" 2>&1 && log "rpm -e $p" || log "rpm -e $p failed"; done
      ;;
  esac
fi

# ============ 4) LEFTOVER FILES ============
log "===== FILES ====="
DIRS="/var/ossec /etc/ossec /var/lib/ossec /var/ossec-backup
/etc/metricbeat /usr/share/metricbeat-oss /usr/share/metricbeat
/var/log/metricbeat /var/lib/metricbeat /etc/metricbeat-oss
/var/lib/wazuh /etc/wazuh /var/log/wazuh"
for d in $DIRS; do
  if [ -e "$d" ]; then
    rm -rf "$d" && log "deleted $d" || log "FAILED $d"
  fi
done

UNITS="/etc/systemd/system/unishield-metric-agent.service
/usr/lib/systemd/system/unishield-metric-agent.service
/etc/systemd/system/metricbeat.service /usr/lib/systemd/system/metricbeat.service
/etc/systemd/system/unishield-agent.service /usr/lib/systemd/system/unishield-agent.service
/etc/systemd/system/wazuh-agent.service /usr/lib/systemd/system/wazuh-agent.service"
for u in $UNITS; do
  if [ -e "$u" ]; then rm -f "$u" && log "deleted $u"; fi
done
systemctl daemon-reload 2>/dev/null || true
systemctl reset-failed 2>/dev/null || true
log "systemd daemon-reload done"

# ============ 5) USER / GROUP ============
log "===== USER/GROUP ====="
for u in wazuh metricbeat; do
  if id "$u" >/dev/null 2>&1; then
    userdel -r "$u" 2>/dev/null && log "userdel $u" || { userdel "$u" 2>/dev/null && log "userdel $u (no home)" || log "userdel $u FAILED"; }
  fi
done
for g in wazuh metricbeat; do
  if getent group "$g" >/dev/null 2>&1; then
    groupdel "$g" 2>/dev/null && log "groupdel $g" || log "groupdel $g FAILED (maybe still in use)"
  fi
done

# ============ SUMMARY / VERIFY ============
log "===== AFTER ====="
log "-- services --"
for s in $SERVICES; do
  st="$(systemctl is-active "$s" 2>/dev/null || true)"
  [ -n "$st" ] && [ "$st" != "inactive" ] && [ "$st" != "unknown" ] && log "svc $s: $st"
done
log "-- packages --"
REMAIN=""
ALL2="$(installed_pkgs)"
for p in $ALL2; do
  case "$p" in
    unishield-agent|unishield-agent-*|unishield-agent-combined*|unishield-metric-agent*|\
    wazuh-agent*|wazuh-manager*|metricbeat*|ossec|ossec-hids*|auditd|audit|audit-rules*)
      REMAIN="$REMAIN $p" ;;
  esac
done
if [ -z "${REMAIN// /}" ]; then log "koi target package installed nahi"; else log "BAKI packages:$REMAIN"; fi
log "-- files --"
for d in /var/ossec /etc/metricbeat /usr/share/metricbeat-oss /var/log/metricbeat \
         /etc/audit/rules.d/50-unishield360-soc.rules /etc/audit/rules.d/51-unishield360-extra.rules /root/auditd-backup; do
  [ -e "$d" ] && log "BAKI file: $d"
done
log "-- user --"
id wazuh >/dev/null 2>&1 && log "BAKI user: wazuh" || log "wazuh user: removed"
id metricbeat >/dev/null 2>&1 && log "BAKI user: metricbeat" || log "metricbeat user: removed"
log "===== DONE ====="
echo ""
echo "Log: $LOG"
