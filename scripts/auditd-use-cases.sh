#!/usr/bin/env bash
# Safe auditd SOC baseline use-case simulation suite.
# Run on a host where the UniShield360 baseline is installed:
#   bash scripts/auditd-use-cases.sh
# Requires sudo; leaves no temporary users/groups/files/mounts/modules behind.
set -u

if [ "$(id -u)" -ne 0 ]; then
  if sudo -n true 2>/dev/null; then
    exec sudo -n bash "$0" "$@"
  else
    echo "Root/sudo required (run: sudo bash $0)" >&2
    exit 1
  fi
fi

TS="$(date +%s)"
U="u360uc${TS}"
G="u360ucg${TS}"
G2="${G}m"
TMPFILES=(
  /etc/sudoers.d/.u360uc-tmp
  /etc/ssh/sshd_config.d/.u360uc-tmp
  /etc/cron.d/.u360uc-tmp
  /etc/systemd/system/.u360uc-tmp
  /lib/systemd/system/.u360uc-tmp
  /etc/profile.d/.u360uc-tmp
  /etc/audit/rules.d/.u360uc-tmp
  /etc/audit/plugins.d/.u360uc-tmp
  /etc/modprobe.d/.u360uc-tmp
)
MNT=/mnt/u360uc-mnt
NEWLOG="/tmp/audit-uc-new.${TS}.log"
DUMMY_WAS_LOADED="$(lsmod 2>/dev/null | awk '$1=="dummy"{print 1}')"

cleanup() {
  userdel "$U" >/dev/null 2>&1 || true
  groupdel "$G" >/dev/null 2>&1 || true
  groupdel "$G2" >/dev/null 2>&1 || true
  for f in "${TMPFILES[@]}"; do rm -f "$f" >/dev/null 2>&1 || true; done
  rm -f "$NEWLOG" >/dev/null 2>&1 || true
  if mountpoint -q "$MNT" 2>/dev/null; then umount "$MNT" >/dev/null 2>&1 || true; fi
  rmdir "$MNT" >/dev/null 2>&1 || true
  if [ -z "$DUMMY_WAS_LOADED" ] && lsmod 2>/dev/null | awk '$1=="dummy"{found=1} END{exit !found}'; then
    /usr/sbin/rmmod dummy >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

ok() { echo "OK   $*"; }
skip() { echo "SKIP $*"; }
run() {
  local desc="$1"; shift
  if "$@" >/dev/null 2>&1; then ok "$desc"; else skip "$desc (rc=$?)"; fi
}

echo "START_UTC=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "HOST=$(hostname) ARCH=$(uname -m)"
START_SIZE="$(stat -c %s /var/log/audit/audit.log 2>/dev/null || echo 0)"
START_INODE="$(stat -c %i /var/log/audit/audit.log 2>/dev/null || echo 0)"
echo "AUDIT_LOG_START_SIZE=$START_SIZE INODE=$START_INODE"

# identity (all 4 watches)
run "identity touch /etc/passwd /etc/shadow /etc/group /etc/gshadow" \
  touch /etc/passwd /etc/shadow /etc/group /etc/gshadow

# user_mgmt (add / modify / delete)
run "user_mgmt useradd" useradd -M -s /usr/sbin/nologin "$U"
run "user_mgmt usermod" usermod -c "u360 audit test" "$U"
run "user_mgmt userdel" userdel "$U"

# group_mgmt (add / modify / delete)
run "group_mgmt groupadd" groupadd "$G"
run "group_mgmt groupmod" groupmod -n "$G2" "$G"
run "group_mgmt groupdel" groupdel "$G2"

# sudoers_change (file + directory watch)
run "sudoers_change touch /etc/sudoers" touch /etc/sudoers
run "sudoers_change file in /etc/sudoers.d" touch /etc/sudoers.d/.u360uc-tmp
run "sudoers_change cleanup temp" rm -f /etc/sudoers.d/.u360uc-tmp

# privileged_exec (sudo / su / passwd)
run "privileged_exec sudo" /usr/bin/sudo true
run "privileged_exec su" /usr/bin/su -s /bin/sh nobody -c true
run "privileged_exec passwd -S root" /usr/bin/passwd -S root

# ssh_config
run "ssh_config touch sshd_config" touch /etc/ssh/sshd_config
if [ -d /etc/ssh/sshd_config.d ]; then
  run "ssh_config file in sshd_config.d" touch /etc/ssh/sshd_config.d/.u360uc-tmp
  run "ssh_config cleanup temp" rm -f /etc/ssh/sshd_config.d/.u360uc-tmp
else
  skip "ssh_config sshd_config.d absent"
fi

# ssh_keys
if [ -e /root/.ssh/authorized_keys ]; then
  run "ssh_keys touch /root/.ssh/authorized_keys" touch /root/.ssh/authorized_keys
else
  skip "ssh_keys /root/.ssh/authorized_keys absent (watch not generated)"
fi

# cron_change (all existing watched paths)
CRON_PATHS=(/etc/crontab /etc/cron.d /etc/cron.daily /etc/cron.hourly /etc/cron.monthly /etc/cron.weekly /var/spool/cron /var/spool/cron/crontabs /etc/anacrontab)
for p in "${CRON_PATHS[@]}"; do
  if [ -e "$p" ]; then
    run "cron_change touch $p" touch "$p"
  else
    skip "cron_change path absent: $p"
  fi
done
if [ -d /etc/cron.d ]; then
  run "cron_change file in /etc/cron.d" touch /etc/cron.d/.u360uc-tmp
  run "cron_change cleanup temp" rm -f /etc/cron.d/.u360uc-tmp
fi

# systemd_change (dirs)
run "systemd_change touch /etc/systemd/system" touch /etc/systemd/system
run "systemd_change file /etc/systemd/system" touch /etc/systemd/system/.u360uc-tmp
run "systemd_change cleanup /etc/systemd/system" rm -f /etc/systemd/system/.u360uc-tmp
run "systemd_change touch /lib/systemd/system" touch /lib/systemd/system
run "systemd_change file /lib/systemd/system" touch /lib/systemd/system/.u360uc-tmp
run "systemd_change cleanup /lib/systemd/system" rm -f /lib/systemd/system/.u360uc-tmp

# startup_change
if [ -e /etc/rc.local ]; then
  run "startup_change touch /etc/rc.local" touch /etc/rc.local
else
  skip "startup_change /etc/rc.local absent (watch not generated)"
fi

# shell_config
for p in /etc/profile /etc/profile.d /etc/bash.bashrc /etc/bashrc; do
  if [ -e "$p" ]; then
    run "shell_config touch $p" touch "$p"
  else
    skip "shell_config path absent: $p"
  fi
done
if [ -d /etc/profile.d ]; then
  run "shell_config file /etc/profile.d" touch /etc/profile.d/.u360uc-tmp
  run "shell_config cleanup temp" rm -f /etc/profile.d/.u360uc-tmp
fi

# audit_config
for p in /etc/audit/auditd.conf /etc/audit/rules.d /etc/audit/audit.rules /etc/audit/plugins.d; do
  if [ -e "$p" ]; then
    run "audit_config touch $p" touch "$p"
  else
    skip "audit_config path absent: $p"
  fi
done
if [ -d /etc/audit/rules.d ]; then
  run "audit_config file /etc/audit/rules.d" touch /etc/audit/rules.d/.u360uc-tmp
  run "audit_config cleanup /etc/audit/rules.d" rm -f /etc/audit/rules.d/.u360uc-tmp
fi

# library_change
if [ -e /etc/ld.so.preload ]; then
  run "library_change touch /etc/ld.so.preload" touch /etc/ld.so.preload
else
  skip "library_change /etc/ld.so.preload absent (watch not generated)"
fi

# system_config
run "system_config touch /etc/fstab" touch /etc/fstab

# kernel_config
for p in /etc/modules /etc/modprobe.d; do
  if [ -e "$p" ]; then
    run "kernel_config touch $p" touch "$p"
  else
    skip "kernel_config path absent: $p"
  fi
done
if [ -d /etc/modprobe.d ]; then
  run "kernel_config file /etc/modprobe.d" touch /etc/modprobe.d/.u360uc-tmp
  run "kernel_config cleanup temp" rm -f /etc/modprobe.d/.u360uc-tmp
fi

# syscall: kernel_module (load/unload harmless dummy module)
if [ -x /usr/sbin/modprobe ] && /usr/sbin/modprobe -n dummy >/dev/null 2>&1; then
  if /usr/sbin/modprobe dummy >/dev/null 2>&1; then
    ok "kernel_module modprobe dummy"
    if [ -z "$DUMMY_WAS_LOADED" ]; then
      run "kernel_module rmmod dummy" /usr/sbin/rmmod dummy
    fi
  else
    skip "kernel_module modprobe dummy failed"
  fi
else
  skip "kernel_module dummy module/modprobe unavailable"
fi

# syscall: mount_change
mkdir -p "$MNT"
if mount -t tmpfs -o size=1m tmpfs "$MNT" >/dev/null 2>&1; then
  ok "mount_change mount tmpfs"
  run "mount_change umount tmpfs" umount "$MNT"
else
  skip "mount_change mount tmpfs failed"
fi
rmdir "$MNT" >/dev/null 2>&1 || true

# syscall: time_change (read-only adjtimex(2), does not change clock)
ADJTIMEX_NR=""
case "$(uname -m)" in
  x86_64) ADJTIMEX_NR=159 ;;
  aarch64|arm64) ADJTIMEX_NR=171 ;;
esac
if [ -n "$ADJTIMEX_NR" ]; then
  run "time_change read-only adjtimex(2) syscall $ADJTIMEX_NR" \
    python3 -c "import ctypes; ctypes.CDLL(None, use_errno=True).syscall($ADJTIMEX_NR, None)"
else
  skip "time_change unknown architecture $(uname -m)"
fi

sleep 5
END_SIZE="$(stat -c %s /var/log/audit/audit.log 2>/dev/null || echo 0)"
END_INODE="$(stat -c %i /var/log/audit/audit.log 2>/dev/null || echo 0)"
echo "AUDIT_LOG_END_SIZE=$END_SIZE INODE=$END_INODE"
if [ "$END_INODE" != "$START_INODE" ] || [ "$END_SIZE" -lt "$START_SIZE" ]; then
  echo "AUDIT_LOG_ROTATED=1 (reading current rotated file from start)"
  tail -c +1 /var/log/audit/audit.log > "$NEWLOG"
else
  tail -c +$((START_SIZE + 1)) /var/log/audit/audit.log > "$NEWLOG"
fi
echo "=== KEY COUNTS IN NEW AUDIT EVENTS ==="
FAILED=0
for k in identity user_mgmt group_mgmt sudoers_change privileged_exec ssh_config ssh_keys cron_change systemd_change startup_change shell_config audit_config library_change system_config kernel_config kernel_module mount_change time_change; do
  c="$(grep -ac "key=\"$k\"" "$NEWLOG" || true)"
  echo "$k=$c"
  if auditctl -l 2>/dev/null | grep -Eq "(-k $k|-F key=$k)"; then
    if [ "$c" -eq 0 ]; then
      echo "FAIL active key produced no event: $k"
      FAILED=1
    fi
  fi
done
echo "=== MISSING / SKIPPED WATCHES ON THIS HOST ==="
for p in /root/.ssh/authorized_keys /etc/anacrontab /etc/rc.local /etc/bashrc /etc/ld.so.preload; do
  if [ -e "$p" ]; then echo "EXISTS $p"; else echo "ABSENT $p"; fi
done
echo "LOADED_RULES=$(auditctl -l 2>/dev/null | wc -l)"
echo "END_UTC=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
if [ "$FAILED" -ne 0 ]; then
  echo "RESULT=FAIL"
  exit 1
fi
echo "RESULT=PASS"
