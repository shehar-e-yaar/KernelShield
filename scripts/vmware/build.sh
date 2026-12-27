#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
test "$(id -u)" != 0 || { echo "Use a normal account without sudo."; exit 1; }
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j1
ctest --test-dir build --output-on-failure
if [ ! -e runtime/canary.txt ]; then ./build/ks init; ./build/ks backup; fi
