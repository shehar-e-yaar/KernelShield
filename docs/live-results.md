# KernelShield live lab results

Ubuntu 26.04 on WSL2, kernel 6.6.87.2-microsoft-standard-WSL2, Intel Core i7-1355U, 12 logical CPUs visible to Linux and about 3.59 GiB of VM memory. Docker Engine 29.1.3 used a private socket and VFS storage driver. Workers wrote only to tmpfs. This run does not establish performance on the proposed Fedora / AMD platform.

## Functional verification

All 16 syscall entry and exit tracepoints attached. The Docker inspector matched each full container ID against its running init process and cgroup v2 directory. Three worker identities were verified. A Chrome check read live snapshots three seconds apart, verified increasing bytes and process samples for all three workers and checked the WebSocket and historical benchmark panel. See the [overview](live-overview.png) and [benchmark capture](live-benchmark.png).

One confirmed administrator pause took 66 ms and resume took 44 ms, measured from after the initial identity check through Docker state confirmation. In the four-second observation between frozen and peers snapshots, alpha recorded zero new bytes while beta and gamma each recorded 16,777,480 bytes. All three counters advanced after resume. See [before](../benchmarks/evidence/before.json), [frozen](../benchmarks/evidence/frozen.json), [peer check](../benchmarks/evidence/peers.json) and [after](../benchmarks/evidence/after.json). One action pair is insufficient for a latency distribution.

## Cost of observation

Five pairs used alternating order, three seconds of warm-up and six measured seconds per condition. Docker workers and the dashboard service stayed running throughout. The CLI collector and its BPF links were absent during baseline and present during monitored trials. No ring reservation drops were reported in the measured windows. Sampled write events and queue rotation mean this is not a completeness guarantee.

| Metric | Off mean | On mean | Paired mean change | Median change | Sample SD of change |
|---|---:|---:|---:|---:|---:|
| WSL busy CPU, % of all CPUs | 0.453 | 0.740 | +0.287 pp | +0.278 pp | 0.302 pp |
| Collector CPU, % of one logical CPU | 0 | 0.667 | +0.667 pp | +0.667 pp | 0.118 pp |
| Collector resident MiB | 0 | 15.262 | +15.262 | +15.246 | 0.105 |
| Combined worker CPU, % of one logical CPU | 3.024 | 3.602 | +0.578 pp | +0.695 pp | 0.322 pp |
| Combined worker cgroup MiB | 14.070 | 13.932 | −0.138 | −0.211 | 0.183 |

The host CPU change is noisy relative to its sample SD. The small worker memory decrease is not evidence of savings. The collector RSS is a process footprint, not total system memory overhead. Shared libraries, kernel memory, VM scheduling and background tasks limit attribution. No disk throughput or general ransomware protection conclusion follows from this benign workload.

[Raw trials](../benchmarks/evidence/trials.jsonl) · [Aggregate results](../benchmarks/evidence/live.json) · [Reproduction](live-lab.md)
