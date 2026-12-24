# Architecture and trust boundaries

```mermaid
flowchart LR
  D[Three Compose workers] --> T[Syscall entry and exit]
  T --> M[Scoped atomic counters]
  T --> R[256 KiB ring]
  M --> C[C++ collector]
  R --> C
  X[Docker inspect] --> C
  C --> F[Atomic JSON replacement]
  F --> W[Unprivileged Drogon]
  J[Fixture JSON] --> A[C++ replay analyzer] --> W
  W --> S[SQLite]
  W --> B[React via localhost]
  O[Administrator CLI] --> X
  U[Operator CLI] --> V[Versioned canary copy]
```

## API v1

Use http://127.0.0.1:8080 exactly. The Host check rejects aliases. GET /api/v1/{overview,containers,processes,kernel,incidents} returns the same bounded snapshot. Schema 1 carries mode, timestamp in Unix milliseconds, database availability and policy. LIVE adds attached, raw, containers, rows, processes and incidents. DEGRADED adds reason. A degraded timestamp can be the response time, not a sensor heartbeat. GET health adds host checks, snapshots adds up to 32 verified or invalid versions and benchmarks adds the latest evaluation file. GET replay?scenario=suspicious selects only lab/fixtures.json and returns synthetic rows numbered in seconds. Other allowed names are benign, backup, slow and canary. A malformed request returns HTTP 400 with an error string. POST /api/v1/demo/alpha requires the dashboard Origin and Host, an empty body, no query and X-Confirm-Lab set to alpha-v1. A 202 queues a fixed datagram to a group-restricted Unix socket. The collector accepts the request only for the private lab, checks alpha and limits runs to one every 12 seconds. The overview demo field reports the highest observed alpha score over three windows. Other activity during those windows can contribute. The web process cannot send a command, target ID or path.

The WebSocket at /api/v1/stream sends schema, sequence, timestamp and mode once per second. Sequence restarts with the server. It is a heartbeat. REST polling refreshes evidence independently. Chrome reconnects after two seconds. The collector publishes at /run/kernelshield/status.json by same-directory rename. Reader checks ownership, type, size, schema, mode and age. Processing is single-owner for libbpf and its queue. A mutex protects WebSocket clients. SQLite writes use transactions, a kind index and a bounded hash-linked history. The first retained link can reference a pruned record. The database does not authenticate its own history. A privileged attacker can rewrite it.

## Threat model

Only trusted operators on a private disposable host. Do not deploy on shared machines. The summary can be read by local users. Install privileged binaries, sensor object and config in an administrator-controlled tree. Never run the collector from a user-writable or synchronized folder. Docker socket access is privileged. Only the CLI and collector use it. Lab names, labels, process cgroup and full runtime ID must agree. A Docker administrator can forge labels. Restart monitoring after container replacement. A recreated ID between checks, host process migration and a stale PID are residual risks. The web service has no Docker group requirement. Keep its account outside that group. No boot flags or LSM changes are needed. No blocking policy is installed.

## Viva notes

- **What is observed?** Entry proves intent. A nonnegative exit counts success. A short write contributes only its returned bytes. Writes may target pipes and sockets. VFS is the filesystem abstraction, not a hook in this prototype. mmap, io_uring, writev, openat2 and other paths can escape measurement.
- **Why both maps and a ring?** Counters retain totals while a ring transports selected process samples. Default sampling takes roughly every 32nd successful write and all non-write exits. Failed writes can also be sampled. Reservation failures count as lost. The 128-record user queue rotates independently. Map reads across CPUs are approximate. The [kernel ring documentation](https://docs.kernel.org/bpf/ringbuf.html) explains reservation and ordering.
- **What does the verifier do?** It checks BPF program safety before loading. Successful compilation cannot establish attachment or correct coverage. BTF supports CO-RE reads of the process leader start time.
- **How are processes identified?** Host PID plus boot-relative leader start time separates reuse. PID namespaces can show different IDs inside a container. Cgroups group tasks for accounting and freezing. A cgroup inode is matched against inspected metadata, not used as a Docker ID.
- **How does pause differ from recovery?** Pausing suspends execution and may hold locks. It cannot undo completed writes. Resume explicitly and check peers. A copy-on-write snapshot would share unchanged blocks and require consistent application state. This implementation copies a single quiescent test file. It cannot recover other files or survive compromise of the trusted manifest.
- **Why false alarms?** Legitimate builds may generate write and rename bursts. Slow activity can stay below thresholds. A 1-second window plus polling cannot establish sub-500 ms alerts.
- **Scope comparison.** [Falco](https://falco.org/docs/) provides broader runtime detection and alerting. [Tetragon](https://tetragon.io/docs/overview/) supports in-kernel policy enforcement. KernelShield studies a small local pipeline with transparent rolling heuristics and separate operator actions. No novelty or superiority claim.

