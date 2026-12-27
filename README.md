# KernelShield

KernelShield is a Linux lab prototype for observing file activity in real time, investigating suspicious behavior, and testing safe file recovery. It includes a web dashboard, a C++/eBPF backend, and a small isolated Docker lab for demos.

> **Important:** This is an educational/lab prototype for observing file activity. Do not rely on it to prevent real ransomware on a production computer.

![KernelShield Live Demo](docs/live-demo.png)

---

## Ubuntu VMware exhibition setup

For a fresh Git checkout, run these commands from the repository root inside an x86-64 Ubuntu VM with systemd, cgroup v2, Node.js 24 and npm. Use your normal Ubuntu account. Setup asks for sudo to install packages and stage the collector.

```bash
(cd frontend && npm ci && npm run build)
bash scripts/vmware/setup.sh
bash scripts/vmware/start.sh
```

Open http://127.0.0.1:8080 inside Ubuntu. On subsequent visits, run only the start command. If the web build fails with missing Trantor symbols, run `bash scripts/vmware/fix-kernelshield.sh` to build a compatible local library pair and start the lab.

The VMware launcher enables automatic pausing for verified private lab containers. A live alert after warmup (default threshold 65) triggers a pause attempt. Check the container status for confirmation. Replay never pauses containers. Resume Alpha in a second terminal with the following command.

```bash
sudo env KS_PRIVATE_LAB=1 /root/ks-live/build/ks resume alpha --confirm-lab
```

Press Ctrl+C in the web terminal, then run `bash scripts/vmware/stop.sh` to remove the disposable workers and their temporary files. The separate WSL launcher keeps manual containment.

## Before You Start (What You Need)

You need **one** of the following:
- **Linux PC** (Ubuntu recommended), **or**
- **Windows PC with WSL 2 (Ubuntu)** installed.

If you are on Windows and don't have Ubuntu yet, open PowerShell as Administrator and run:
```powershell
wsl --install -d Ubuntu
```
Restart your PC if Windows asks you to, then open Ubuntu once to finish setting up a username and password.

### Required tools (inside Ubuntu / Linux)
Open your Ubuntu terminal and install the build tools (one-time setup):
```bash
sudo apt update
sudo apt install -y g++ cmake make clang llvm linux-headers-$(uname -r) \
  libbpf-dev libcurl4-openssl-dev libssl-dev libsqlite3-dev \
  nlohmann-json3-dev libspdlog-dev libgtest-dev libjsoncpp-dev \
  libdrogon-dev libtrantor-dev nodejs npm
```

> If `libdrogon-dev` or `libtrantor-dev` are not available via `apt` on your distro, see the [technical notes below](#technical-details).

---

## Quick Start: Clone, Build & Run

Copy and paste these commands into your **Ubuntu / Linux terminal**:

### Step 1: Download (Clone) the project
```bash
git clone https://github.com/shehar-e-yaar/KernelShield.git
cd KernelShield
```

### Step 2: Build the project (one-time setup)
```bash
bash scripts/build.sh
```
This compiles the backend, runs the checks, and builds the web dashboard automatically. It may take a couple of minutes the first time.

### Step 3: Start the dashboard
```bash
./build-linux/ks-web
```
Keep that terminal window open.

### Step 4: Open it in your browser
Go to:
**http://127.0.0.1:8080/**

To stop the app, go back to the terminal and press **`Ctrl + C`**.

---

## Trying Out the Dashboard (No Docker Needed)

If you just want to explore the project right away without setting up Docker:

1. Open **http://127.0.0.1:8080/** in your browser.
2. Click **Run replay** on the Overview page to load a sample suspicious activity scenario.
3. Explore **Alerts**, **Activity log**, and **Demo lab**.
4. Click **Exit replay** to view **System health** and **Performance**.

---

## Optional: Running With the Live Docker Lab

This starts three small, isolated worker containers (`alpha`, `beta`, `gamma`) so the dashboard shows live kernel-level activity instead of replay data.

> Only run this on a private/test machine. It uses **Docker Engine with Compose v2** and the `busybox:1.37.0` image.

1. Start the three test containers:
   ```bash
   docker compose -f lab/compose.yaml up -d --pull never
   docker compose -f lab/compose.yaml ps
   ```
2. In an administrator terminal from the project folder, start the collector:
   ```bash
   sudo ./build-linux/ks collect
   ```
3. In another terminal, start the dashboard if it isn't already running:
   ```bash
   ./build-linux/ks-web
   ```
4. Open **http://127.0.0.1:8080/** — it should show **LIVE** mode with 3 workers.
5. In **Overview**, click **Run live demo → Start test** to trigger a safe test burst and watch the score rise.
6. When you're done, press **`Ctrl + C`** in the collector and web terminals, then stop the containers:
   ```bash
   docker compose -f lab/compose.yaml down
   ```

> **Windows shortcut:** On the original lab machine with the preinstalled `/root/ks-live` environment in Ubuntu WSL, you can double-click `Start-Live-Lab.cmd` and `Start-KernelShield.cmd` to start everything, and `Stop-Live-Lab.cmd` to stop it.

---

## Quick Test: Safe File Backup & Recovery (CLI)

From a second terminal inside the `KernelShield` folder:

```bash
# Replay a sample suspicious event
./build-linux/ks replay suspicious

# Create a test canary file and back it up
./build-linux/ks init
./build-linux/ks backup
```

Replace `VERSION` below with the version printed by the backup command (after making a harmless edit to `runtime/canary.txt`):

```bash
./build-linux/ks verify VERSION
./build-linux/ks restore VERSION --confirm-lab
```

---

## Common Issues

| Problem | Simple Fix |
| --- | --- |
| `http://127.0.0.1:8080/` won't load | Make sure `./build-linux/ks-web` is still running in your terminal. |
| Dashboard shows `DEGRADED` instead of `LIVE` | That's normal when the live collector/Docker lab isn't running. Use **Run replay** to explore the UI. |
| `bash scripts/build.sh` fails on missing packages | Check that the `apt install` step finished without errors, and verify Drogon/Trantor are installed. |
| Windows & Linux share the same folder | Build the frontend in only one environment (Linux/WSL recommended) to avoid conflicting `node_modules`. |

---

## Project Structure

- `src/`, `include/`, `kernel/` — C++20 backend and eBPF sensor
- `frontend/` — Web dashboard (React/Vite)
- `lab/` — Docker Compose setup for the 3-worker lab
- `scripts/` — Build and lab helper scripts
- `tests/` — API and integration tests
- `configs/` — Default detection policy
- `docs/` — Architecture, live lab guide, evaluation, and screenshots

---

## Technical Details

For full technical documentation, build requirements, measured results, and architecture details:
- [Live Lab Guide](docs/live-lab.md)
- [Measured Live Results](docs/live-results.md)
- [Architecture, API & Viva Notes](docs/architecture.md)
- [Evaluation](docs/evaluation.md)
- [Design Handoff](docs/design-handoff.md)
- [Dependencies](docs/dependencies.md)

Tested on Ubuntu 26.04 WSL with GCC 15.2, Clang 21, CMake 4.2, libbpf 1.6.3, Drogon 1.9.11, nlohmann/json 3.11.3, GoogleTest 1.17, OpenSSL 3.5.5, and Node 24.11.1.
