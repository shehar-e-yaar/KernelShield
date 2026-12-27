#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $EUID != 0 ]] || { echo "Run bash scripts/vmware/start.sh without sudo"; exit 1; }
lab(){ sudo /root/ks-live/private-lab.sh "$1"; }
api(){ sudo curl --noproxy '*' -fsS --max-time 3 --unix-socket /run/ks-lab/docker.sock "http://localhost/$1"; }
sudo -v
if ! systemctl is-active --quiet ks-lab-engine; then lab engine; fi
for i in {1..30}; do if api _ping >/dev/null 2>&1; then break; fi; sleep 1; done
api _ping >/dev/null || { sudo journalctl -u ks-lab-engine -n 12 --no-pager; exit 1; }
if ! api containers/kernelshield-alpha-1/json >/dev/null 2>&1; then
 lab workers
else
 for name in alpha beta gamma; do
  c=containers/kernelshield-$name-1
  if ! api "$c/json" | python3 -c 'import json,sys;sys.exit(not json.load(sys.stdin)["State"]["Running"])'; then
   sudo curl --noproxy '*' -fsS --unix-socket /run/ks-lab/docker.sock -X POST "http://localhost/$c/start"
  fi
 done
fi
if ! systemctl is-active --quiet ks-lab-monitor; then lab monitor; fi
ready=no
for i in {1..30}; do
 sleep 1
 if python3 -c 'import json,time; j=json.load(open("/run/kernelshield/status.json")); assert j["mode"]=="LIVE" and len(j["containers"])==3 and j["attached"]==16 and j["demo"]["available"] and abs(time.time()*1000-j["timestamp"])<3500' 2>/dev/null; then ready=yes; break; fi
done
if [[ $ready != yes ]]; then
 sudo journalctl -u ks-lab-monitor -n 15 --no-pager
 echo "Check the collector above before presenting."
 exit 1
fi
echo "LIVE. Open http://127.0.0.1:8080 in Ubuntu. Keep this terminal open."
exec ./build/ks-web
