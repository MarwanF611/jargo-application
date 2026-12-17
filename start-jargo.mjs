// Starts all of Jargo with one command, and stops all of it together:
//   - the dashboard + API (web/, port 3000)
//   - the phone app (mobile/, Expo, port 8081)
//   - the local translation model (Ollama), only when OLLAMA_MODEL is set in web/.env.local
//
// Run: node start-jargo.mjs   (or double-click start-jargo.cmd)
// Stop: Ctrl+C or close the window. When one part stops, the others stop too,
// so nothing keeps using memory in the background.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const isWindows = process.platform === "win32";
const OLD_PORTS = [3000, 3001, 3002, 8081];

const log = (msg) => console.log(`[jargo] ${msg}`);

function readEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
  );
}

/** Stops whatever still listens on the old ports (earlier runs, old versions). */
function freePorts(ports) {
  if (!isWindows) {
    for (const port of ports) spawnSync("sh", ["-c", `lsof -ti tcp:${port} | xargs -r kill -9`]);
    return;
  }
  const list = ports.join(",");
  const ps = `Get-NetTCPConnection -State Listen -LocalPort ${list} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique`;
  const out = spawnSync("powershell", ["-NoProfile", "-Command", ps], { encoding: "utf8" }).stdout ?? "";
  for (const pid of out.split(/\s+/).filter((p) => /^\d+$/.test(p) && p !== "0" && p !== "4")) {
    spawnSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
    log(`oud proces ${pid} gestopt`);
  }
}

function findOllama() {
  const candidates = isWindows
    ? [join(process.env.LOCALAPPDATA ?? "", "Programs", "Ollama", "ollama.exe"), "ollama"]
    : ["ollama"];
  for (const c of candidates) {
    if (c !== "ollama" && !existsSync(c)) continue;
    const r = spawnSync(c, ["--version"], { stdio: "ignore", shell: false });
    if (r.status === 0) return c;
  }
  return null;
}

function stopOllama() {
  if (isWindows) {
    spawnSync("taskkill", ["/IM", "ollama app.exe", "/T", "/F"], { stdio: "ignore" });
    spawnSync("taskkill", ["/IM", "ollama.exe", "/T", "/F"], { stdio: "ignore" });
  } else {
    spawnSync("pkill", ["-f", "ollama serve"], { stdio: "ignore" });
  }
}

const children = [];
let stopping = false;
let useOllama = false;

function start(name, command, args, options = {}) {
  const child = spawn(command, args, { stdio: "inherit", shell: isWindows, ...options });
  children.push({ name, child });
  child.on("exit", (code) => {
    if (stopping) return;
    log(`${name} is gestopt${code ? ` (code ${code})` : ""}: alles wordt afgesloten.`);
    stopAll(code ?? 0);
  });
  return child;
}

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  log("alles afsluiten…");
  for (const { child } of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (isWindows) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill("SIGTERM");
  }
  if (useOllama) stopOllama();
  process.exit(code);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
process.on("SIGHUP", () => stopAll(0));

// ---- 1. clean start: old versions off ----
log(`oude processen op poorten ${OLD_PORTS.join(", ")} stoppen…`);
freePorts(OLD_PORTS);

// ---- 2. local translation model ----
const env = readEnv(join(root, "web", ".env.local"));
const model = env.OLLAMA_MODEL?.trim();
const ollama = model ? findOllama() : null;
useOllama = Boolean(model && ollama);
if (model && !ollama) {
  log("OLLAMA_MODEL staat aan, maar Ollama is niet geïnstalleerd. Installeer het met: winget install --id Ollama.Ollama -e");
}
if (useOllama) {
  // Only run Ollama together with Jargo: stop a copy that started on its own,
  // and take it out of Windows startup.
  stopOllama();
  const startup = join(homedir(), "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "Ollama.lnk");
  if (isWindows && existsSync(startup)) {
    rmSync(startup);
    log("Ollama start niet meer vanzelf met Windows, alleen nog samen met Jargo.");
  }
  log(`lokaal vertaalmodel starten (${model})…`);
  start("Ollama", ollama, ["serve"], {
    shell: false,
    stdio: "ignore",
    // The model leaves memory 5 minutes after the last translation.
    env: { ...process.env, OLLAMA_KEEP_ALIVE: process.env.OLLAMA_KEEP_ALIVE ?? "5m" },
  });
  // Wait until it answers, then download the model the first time (a few GB).
  for (let i = 0; i < 30; i++) {
    const ok = await fetch("http://127.0.0.1:11434/api/version").then((r) => r.ok, () => false);
    if (ok) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const tags = await fetch("http://127.0.0.1:11434/api/tags").then((r) => r.json(), () => ({ models: [] }));
  const have = (tags.models ?? []).some((m) => m.name === model || m.name === `${model}:latest`);
  if (!have) {
    log(`model ${model} downloaden (eenmalig)…`);
    const pull = spawnSync(ollama, ["pull", model], { stdio: "inherit" });
    if (pull.status !== 0) log("downloaden mislukt; vertalen werkt pas als het model er is.");
  }
}

// ---- 3. dashboard + API, then the phone app ----
log("dashboard en API starten op http://localhost:3000 …");
start("Dashboard", "npm", ["--prefix", "web", "run", "dev", "--", "-H", "0.0.0.0", "-p", "3000"], { cwd: root });
log("app (Expo) starten op poort 8081 …");
start("App", "npx", ["expo", "start", "--lan", "--port", "8081"], { cwd: join(root, "mobile") });
