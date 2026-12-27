#!/usr/bin/env bash
# Run from a reviewed root-owned copy under /root/ks-live on Ubuntu VMware.
set -euo pipefail
cd /root/ks-live
export PATH="$PWD/tools/usr/bin:$PWD/tools/usr/sbin:/usr/sbin:/usr/bin:/sbin:/bin"
export KS_PRIVATE_LAB=1
sock=/run/ks-lab/docker.sock
api(){ curl --noproxy "*" -fsS --max-time 30 --unix-socket "$sock" "$@"; }
case "$1" in
engine)
  install -d -m 700 /run/ks-lab
  systemd-run --unit=ks-lab-engine --collect --property=Delegate=yes --setenv=PATH="$PATH" \
    --setenv=LD_LIBRARY_PATH="$PWD/tools/usr/lib/x86_64-linux-gnu" \
    "$(command -v dockerd)" --host="unix://$sock" --group=root --data-root="$PWD/data" \
    --exec-root=/run/ks-lab/exec --pidfile=/run/ks-lab/daemon.pid --bridge=none \
    --iptables=false --ip6tables=false --ip-forward=false --ip-masq=false --storage-driver=vfs
  ;;
workers)
  mkdir -p image/bin image/lab image/tmp image/etc
  cp /bin/busybox image/bin/busybox
  tar -C image -cf image.tar .
  api -H "Content-Type: application/x-tar" --data-binary @image.tar "http://localhost/images/create?fromSrc=-&repo=ks-worker&tag=local"
  for name in alpha beta gamma; do
    # Short-lived writes to one tmpfs file with a fixed 4 MiB maximum.
    api -H 'Content-Type: application/json' -d "{
      \"Image\":\"ks-worker:local\",
      \"Cmd\":[\"/bin/busybox\",\"sh\",\"-ec\",\"while true; do /bin/busybox date > /lab/heartbeat; /bin/busybox dd if=/dev/zero of=/lab/sample bs=4096 count=1024 2>/dev/null; /bin/busybox sleep 1; done\"],
      \"Labels\":{\"org.kernelshield.lab\":\"disposable-v1\",\"com.docker.compose.project\":\"kernelshield\",\"com.docker.compose.service\":\"$name\"},
      \"HostConfig\":{\"NetworkMode\":\"none\",\"ReadonlyRootfs\":true,\"CapDrop\":[\"ALL\"],\"SecurityOpt\":[\"no-new-privileges:true\"],\"Memory\":67108864,\"PidsLimit\":16,\"Tmpfs\":{\"/lab\":\"size=16m\"}}}" \
      "http://localhost/containers/create?name=kernelshield-$name-1"
    api -X POST "http://localhost/containers/kernelshield-$name-1/start"
  done
  ;;
monitor)
  systemd-run --collect --unit=ks-lab-monitor --working-directory="$PWD" --setenv=KS_PRIVATE_LAB=1 --setenv=KS_AUTO_PAUSE=1 --setenv=KS_DEMO_GID="${SUDO_GID:?Run with sudo from your normal user}" "$PWD/build/ks" collect
  ;;
stop)
  systemctl stop ks-lab-monitor.service || true
  for name in alpha beta gamma; do
    api -X POST "http://localhost/containers/kernelshield-$name-1/stop?t=3"
    api -X DELETE "http://localhost/containers/kernelshield-$name-1"
  done
  systemctl stop ks-lab-engine.service
  ;;
*) echo "Choose engine, workers, monitor or stop"; exit 2;;
esac
