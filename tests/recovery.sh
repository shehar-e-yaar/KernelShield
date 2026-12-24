#!/usr/bin/env bash
set -euo pipefail
ks=$(realpath "$1")
config=$(dirname "$(realpath "$0")")/../configs
cd "$(mktemp -d)"
ln -s "$config" configs
"$ks" init
version=$("$ks" backup | grep -oE '[0-9]{13}"' | tail -1 | cut -c1-13)
printf 'benign update\n' >runtime/canary.txt
"$ks" restore "$version" --confirm-lab
cmp runtime/restored-*/canary.txt runtime/backup-*/copy
grep -q 'benign update' runtime/canary.txt
printf 'corrupt test copy\n' >"runtime/backup-$version/copy"
if "$ks" restore "$version" --confirm-lab; then exit 1; fi
echo "Restore, preservation and tamper rejection passed"
