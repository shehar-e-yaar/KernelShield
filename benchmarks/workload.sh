#!/usr/bin/env bash
# Run as a Docker operator after manually selecting the monitoring configuration.
set -euo pipefail
case "${1:-}" in disabled|raw|full) ;; *) echo 'Choose disabled, raw or full'; exit 2;; esac
id=$(docker compose -f lab/compose.yaml ps -q alpha)
test -n "$id"
test "$(docker inspect -f '{{index .Config.Labels "org.kernelshield.lab"}}' "$id")" = disposable-v1
out=$(mktemp -d benchmarks/run-XXXXXX)
uname -srmo >"$out/environment"
git rev-parse HEAD >>"$out/environment" 2>/dev/null || echo unversioned >>"$out/environment"
echo "$1 operator-selected" >>"$out/environment"
for run in warmup 1 2 3 4 5; do
 start=$(date +%s%N)
 docker exec "$id" sh -ec 'p=$(mktemp /lab/bench.XXXXXX); dd if=/dev/zero of="$p" bs=4096 count=1024; rm "$p"' 2>"$out/$run.log"
 echo "$run,$(( $(date +%s%N) - start ))" >>"$out/elapsed-ns.csv"
 if [[ $1 != disabled ]]; then
   sleep 2
   curl -fsS http://127.0.0.1:8080/api/v1/kernel >"$out/$run.json"
   grep -q '"mode":"LIVE"' "$out/$run.json"
 fi
done
echo "$out"
