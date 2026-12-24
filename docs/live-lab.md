# Live monitoring in Ubuntu WSL

The active lab uses a private Linux Docker Engine 29.1.3 inside the Ubuntu distribution. This allows the collector to resolve real host PIDs and cgroup v2 inodes. Docker Desktop remains separate. The Docker socket is root-only in /run/ks-lab. No default Docker socket was created. The service units are transient. The workspace holds the unprivileged web service, source and captured evidence. The reviewed privileged binaries and lab scripts are in /root/ks-live inside Ubuntu.

## Using the installed lab

1. Open http://127.0.0.1:8080/ and leave replay off. Start-KernelShield.cmd runs the dashboard if it is stopped. The Command Center should display LIVE, three workers, 16 attached tracepoints and collector CPU and resident memory.
2. The process view shows sampled syscall exits. Successful write counters continue to accumulate even when only one in 32 writes is sent over the ring. The private workers run a heartbeat and 1,024 writes of 4 KiB to the same temporary file about once per second. Each has a 16 MiB tmpfs, read-only root, no network, no added capabilities, a 64 MiB memory limit and a 16-task limit. The test intentionally generates steady, benign I/O.
3. Stop-Live-Lab.cmd removes the three disposable workers and stops only the dedicated monitor and Docker engine. It leaves the dashboard, evidence, runtime packages and image cache. Start-Live-Lab.cmd starts the private lab again after a clean stop. These launchers depend on the installed Ubuntu environment. They are not a Windows Docker Desktop setup. No automatic startup was enabled.
4. For supervised control from an Ubuntu administrator shell, use the commands below. The dashboard has no Docker credentials. Do not perform this in a shared or production environment.

```sh
cd /root/ks-live
export KS_PRIVATE_LAB=1
build/ks pause alpha --confirm-lab
build/ks resume alpha --confirm-lab
```

If WSL stops without cleanup, the engine may retain the worker names. Start the private engine, examine its worker states, and run the lab stop procedure before recreating workers. The default Compose file is a different, lighter heartbeat workload. It should not be used to reproduce the measured rates.

## Reproduction in a fresh Ubuntu 26.04 lab

Build from reviewed source in an administrator-owned tree at /root/ks-live. Use the native prerequisites listed in the README. Put scripts/private-lab.sh and tests/containment.sh at the top of that tree. The following commands assume no prior lab or active collector and are for an authorized lab administrator. Download the distribution packages using signed APT indexes. No system Docker installation is necessary.

```sh
cd /root/ks-live
mkdir -p pkgs tools
(cd pkgs && apt-get download docker.io containerd runc busybox-static libnftables1 libnftnl11)
for f in pkgs/*.deb; do dpkg-deb -x "$f" tools; done
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j2 --target ks attach live
build/attach
bash private-lab.sh engine
# Wait for the private Docker socket to answer _ping.
bash private-lab.sh workers
bash private-lab.sh monitor
```

Use a separate unprivileged ks-web instance as described in the README. Once the web overview is LIVE with advancing counters, run the following from the root-owned lab directory. Save existing evidence separately before repeating.

```sh
export KS_PRIVATE_LAB=1
bash containment.sh
systemctl stop ks-lab-monitor
( trap 'bash private-lab.sh monitor' EXIT; build/live )
```

Copy the resulting evidence directory into benchmarks/ in the web project to display the saved measurements. Run node live-smoke.mjs from frontend with Chrome installed. See [measurements](live-results.md).

## Interpretation

CPU percentages for processes and worker groups use 100% for one logical CPU. Host busy percentage uses all WSL CPUs. Collector RSS covers mapped resident pages including shared libraries. It excludes kernel allocations, Docker services and the separate dashboard. The ring has a configured 256 KiB capacity. No claim is made about the entire host memory cost. The worker memory statistic sums cgroup memory.current. Kernel tracepoint execution is not fully charged to the collector. Background work and VM scheduling can dominate host differences. Worker wall-clock throughput is paced by sleep, so these results do not measure maximum throughput or disk performance.
