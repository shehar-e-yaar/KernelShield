# Evaluation and evidence

See [subsequent live measurements](live-results.md) for the private Docker run. The notes below describe the earlier replay-only environment.

- Ubuntu WSL from the project root ran `cmake -S . -B /tmp/ks-run`, `cmake --build /tmp/ks-run -j3`, `ctest --test-dir /tmp/ks-run --output-on-failure`, `./build/ks health`, `./build/evaluate`, `./build/ks-web` and `bash tests/api.sh`. See [CTest](ctest.txt), [health](preflight.json) and [HTTP contracts](api-test.txt).
- Six GoogleTest cases cover warm-up, burst, high-write backup, boundaries, rejected identifiers and default policy. The recovery integration test verifies a byte match in a fresh destination, preservation of the updated original and rejection of a corrupted copy.
- Windows frontend ran npm test (two assertions suites), npm run build and node smoke.mjs. Headless Chrome validated 14 replay routes, two suspicious findings, route restoration, WebSocket heartbeat and no horizontal overflow on the overview at [1440](overview-1440.png), [1024](overview-1024.png) and [390](overview-390.png). An initially hidden mobile heartbeat was fixed before rerunning. Vite reported a large main chunk and ignored client directives.
- Source was unversioned. No project commit identifier is available. No Docker socket was observed. No privileged sensor or Docker action was run.

## Replay

[Raw repeated timings](../benchmarks/raw.json) and [summary](../benchmarks/results.json) cover five unique hand-authored scenarios. Each has one warm-up and five timed executions. Timing includes reading and parsing the fixture file on the Windows mount, running the analyzer and constructing results. It excludes network delivery. Rates are per one-second fixture window. Timing repeats do not enlarge the detection sample.

| Expected | Alert | Quiet |
| --- | ---: | ---: |
| Suspicious | 2 | 1 |
| Benign | 0 | 2 |

Precision 2/2, recall 2/3, false positive rate 0/2. The slow fixture had insufficient evidence for an alert. The proposed recall target was missed. There is no statistical basis here for a general detection or false-positive claim. These elapsed times are not real attack latency.

## Additional live protocol for Compose

Use the same private host, power settings, worker image and dataset. Record commit or source digest and kernel. Run benchmarks/workload.sh disabled with no collector, raw with ks collect raw and full with ks collect. Confirm actual mode independently. The harness writes 4 MiB to a fresh file on the alpha tmpfs, then removes only that file. It includes Docker exec overhead. Keep one warm-up and five runs per configuration. Inspect CSV and snapshots. Raw mode still aggregates counters. A counters-only configuration, fio/sysbench comparisons and automated resource instrumentation remain to be implemented. Do not treat tmpfs as a disk benchmark.

For each configuration report mean, median and sample standard deviation. Time overhead equals 100 × (monitored − baseline) / baseline. Throughput loss reverses the subtraction. Compare CPU percentage points, RSS, map memory, IOPS, latency percentiles and successful write rates. Compute reservation loss from deltas in lost / (sent + lost), excluding intentional sampling. Report zero-denominator intervals as unavailable. Measure request through verified pause using CLI elapsed_ms, and check peer continuity separately. Keep recovery successes and failures with original and restored checksums. No live performance targets have been validated.

