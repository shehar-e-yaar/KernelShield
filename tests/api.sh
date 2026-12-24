#!/usr/bin/env bash
set -euo pipefail
url=http://127.0.0.1:8080/api/v1
for route in health overview containers processes kernel incidents snapshots benchmarks replay?scenario=suspicious; do
  curl --max-time 5 -fsS "$url/$route" | grep -q '"schema":1'
  echo "$route passed"
done
for route in replay?scenario=invalid arbitrary; do
  test "$(curl -s -o /dev/null -w '%{http_code}' "$url/$route")" = 400
done
test "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: unrelated.invalid' "$url/overview")" = 400
echo "Invalid scenarios, endpoints and host rejected"
