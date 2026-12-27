#!/usr/bin/env bash
set -euo pipefail
trap 'echo "Repair stopped at line $LINENO. Please share the last 15 terminal lines."' ERR
cd "$(dirname "$0")/../.."
[[ $EUID != 0 && -f scripts/vmware/private-lab.sh && -f setup.sh && -f src/api/web.cpp ]] || { echo "Use your normal account in the VMware Ubuntu guest."; exit 1; }
echo "Checking build dependencies"
need=()
for pkg in git uuid-dev zlib1g-dev; do
 if ! dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -q 'install ok installed'; then need+=("$pkg"); fi
done
if (( ${#need[@]} )); then sudo apt-get install --no-remove "${need[@]}"; fi
base="$PWD/.ks-web-deps"
prefix="$base/local"
mkdir -p "$base"
if [[ ! -d "$base/src/.git" ]]; then
 git clone --branch v1.9.11 --depth 1 https://github.com/drogonframework/drogon.git "$base/src"
fi
git -C "$base/src" submodule update --init --depth 1 trantor
echo "Building the matching Drogon and Trantor libraries"
cmake -S "$base/src" -B "$base/build" -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
 -DCMAKE_INSTALL_PREFIX="$prefix" -DCMAKE_INSTALL_LIBDIR=lib -DCMAKE_INSTALL_RPATH="$prefix/lib" \
 -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_FLAGS_RELEASE="-O1 -DNDEBUG" \
 -DBUILD_SHARED_LIBS=ON -DUSE_SUBMODULE=ON -DBUILD_CTL=OFF -DBUILD_EXAMPLES=OFF \
 -DBUILD_TESTING=OFF -DBUILD_ORM=OFF -DBUILD_BROTLI=OFF -DBUILD_YAML_CONFIG=OFF
cmake --build "$base/build" -j1
cmake --install "$base/build"
test -f "$prefix/lib/libdrogon.so"
test -f "$prefix/lib/libtrantor.so"
cat > "$base/web.cmake" <<'CMAKE'
add_library(trantor SHARED IMPORTED)
set_target_properties(trantor PROPERTIES
 IMPORTED_LOCATION "${CMAKE_CURRENT_LIST_DIR}/local/lib/libtrantor.so"
 INTERFACE_INCLUDE_DIRECTORIES "${CMAKE_CURRENT_LIST_DIR}/local/include")
CMAKE
find src include kernel tests configs benchmarks -type f -newermt now -exec touch -m {} +
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DDROGON:FILEPATH="$prefix/lib/libdrogon.so" \
 -DCMAKE_PROJECT_KernelShield_INCLUDE:FILEPATH="$base/web.cmake"
cmake --build build --clean-first -j1
ldd build/ks-web | grep -E 'lib(drogon|trantor)'
for lib in libdrogon libtrantor; do
 ldd build/ks-web | grep -F "$prefix/lib/$lib.so" >/dev/null
done
bash scripts/vmware/build.sh
sudo install -d -m 700 /root/ks-live /root/ks-live/build /root/ks-live/configs
sudo install -m 700 scripts/vmware/private-lab.sh /root/ks-live/private-lab.sh
sudo install -m 700 build/ks /root/ks-live/build/ks
sudo install -m 600 build/sensor.bpf.o /root/ks-live/build/sensor.bpf.o
sudo install -m 600 configs/policy.json /root/ks-live/configs/policy.json
echo "Repair complete. Starting KernelShield."
exec bash scripts/vmware/start.sh
