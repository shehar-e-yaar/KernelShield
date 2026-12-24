#!/usr/bin/env bash
set -euo pipefail
cd /root/ks-live
export KS_PRIVATE_LAB=1
mkdir -p evidence
snapshot(){
  curl -fsS http://127.0.0.1:8080/api/v1/overview > "evidence/$1.json"
  grep -q '"mode":"LIVE"' "evidence/$1.json"
}
snapshot before
trap 'build/ks resume alpha --confirm-lab || true' EXIT
build/ks pause alpha --confirm-lab >evidence/pause.json
sleep 2
snapshot frozen
sleep 4
snapshot peers
build/ks resume alpha --confirm-lab >evidence/resume.json
trap - EXIT
sleep 3
snapshot after
cat evidence/{pause,resume}.json
