#!/usr/bin/env node

// File bridge: Antigravity publishes BOARD.md/reports; Control Tower consumes events.
import fs from "node:fs";
import path from "node:path";

const rootArg = process.argv.slice(2).find((arg) => !arg.startsWith("-"));
const root = path.resolve(rootArg ?? path.join(import.meta.dirname, ".."));
const boardPath = path.join(root, "BOARD.md");
const reportsPath = path.join(root, "reports");
const eventPath = path.join(root, ".tmp", "control-tower-events.jsonl");
fs.mkdirSync(path.dirname(eventPath), { recursive: true });

function signature(filePath) {
  try { const s = fs.statSync(filePath); return `${s.size}:${s.mtimeMs}`; }
  catch { return "missing"; }
}
function reports() {
  try {
    return fs.readdirSync(reportsPath)
      .filter((n) => /\.(md|json)$/.test(n))
      .map((name) => { const full = path.join(reportsPath, name); const s = fs.statSync(full); return { name, size: s.size, mtimeMs: s.mtimeMs }; })
      .sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, 10);
  } catch { return []; }
}
function emit(type, details = {}) {
  const event = { timestamp: new Date().toISOString(), source: "antigravity-file-bridge", type, root, ...details };
  fs.appendFileSync(eventPath, `${JSON.stringify(event)}\n`, "utf8");
  process.stdout.write(`${JSON.stringify(event)}\n`);
}

let board = signature(boardPath);
let known = new Map(reports().map((r) => [r.name, `${r.size}:${r.mtimeMs}`]));
emit("bridge-ready", { board, latestReports: reports() });
function scan() {
  const nextBoard = signature(boardPath);
  if (nextBoard !== board) { board = nextBoard; emit("board-changed", { board }); }
  for (const report of reports()) {
    const next = `${report.size}:${report.mtimeMs}`;
    if (known.get(report.name) !== next) { known.set(report.name, next); emit("report-changed", { report }); }
  }
}
if (process.argv.includes("--once")) { scan(); process.exit(0); }
const watcher = fs.watch(root, () => scan());
const interval = setInterval(scan, 2000);
function stop() { clearInterval(interval); watcher.close(); emit("bridge-stopped"); }
process.on("SIGINT", stop); process.on("SIGTERM", stop);
