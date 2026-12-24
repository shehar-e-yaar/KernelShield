# Dependency notes

The sensor declares GPL for the kernel loader. Retain dependency notices when redistributing. Consult installed package copyright files and upstream license texts for exact versions.

- libbpf uses LGPL-2.1 or BSD-2-Clause terms. Linux headers have their own licensing and syscall exceptions.
- Drogon, Trantor, spdlog and nlohmann/json use MIT. GoogleTest uses BSD-3-Clause. SQLite is public domain. OpenSSL 3 uses Apache-2.0. libcurl uses the curl license.
- React, Vite, Tailwind, React Flow, Vitest and Motion use MIT. ECharts, Playwright and TypeScript use Apache-2.0. Lucide uses ISC with inherited artwork terms. GSAP has a separate standard license.
- CMake, GCC, Clang, Docker, BusyBox, fio and the browser are external tools. Images and toolchains are excluded from the archive.
- npm versions are locked. Native packages are distribution-managed. The recorded Ubuntu versions are a reproducibility reference, not a frozen Fedora environment.
