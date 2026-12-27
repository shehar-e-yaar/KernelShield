#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $EUID != 0 ]] || { echo "Run bash scripts/vmware/setup.sh without sudo"; exit 1; }
. /etc/os-release
echo "$PRETTY_NAME"
[[ $(uname -m) == x86_64 && -d /run/systemd/system && -f /sys/fs/cgroup/cgroup.controllers ]] || { echo "Use x86-64 Ubuntu with systemd and cgroup v2"; exit 1; }
sudo apt-get update --error-on=any
packages=(g++ make cmake clang linux-libc-dev libbpf-dev libelf-dev libssl-dev libcurl4-openssl-dev libsqlite3-dev libgtest-dev nlohmann-json3-dev libspdlog-dev libjsoncpp-dev libdrogon-dev libtrantor-dev busybox-static curl python3)
if ! sudo sh -c 'command -v dockerd' >/dev/null; then packages+=(docker.io); fi
sudo apt-get install --no-remove "${packages[@]}"
bash scripts/vmware/build.sh
sudo install -d -m 700 /root/ks-live /root/ks-live/build /root/ks-live/configs
sudo install -m 700 scripts/vmware/private-lab.sh /root/ks-live/private-lab.sh
sudo install -m 700 build/ks /root/ks-live/build/ks
sudo install -m 600 build/sensor.bpf.o /root/ks-live/build/sensor.bpf.o
sudo install -m 600 configs/policy.json /root/ks-live/configs/policy.json
echo "Ready. Run bash scripts/vmware/start.sh"
