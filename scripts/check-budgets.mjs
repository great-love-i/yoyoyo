// Performance budgets for dist/ artifacts. Fails the build (and CI) when
// a bundle grows past its budget. Raise a budget only with a measured
// reason recorded in the commit message.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const size = (rel) => fs.statSync(path.join(root, rel)).size;

const budgets = [
  ["dist/css/home.css", 40_000],
  ["dist/css/contact.css", 32_000],
  ["dist/css/error.css", 28_000],
  ["dist/fonts/space-grotesk.woff2", 4_000],
  ["dist/js/home.js", 20_000],
  ["dist/js/contact.js", 20_000],
  ["dist/js/not-found.js", 20_000],
];

let failed = false;
for (const [rel, budget] of budgets) {
  const actual = size(rel);
  const status = actual <= budget ? "ok  " : "OVER";
  if (actual > budget) failed = true;
  console.log(`${status} ${rel.padEnd(34)} ${String(actual).padStart(7)} / ${budget} bytes`);
}

// The hero worker is lazy-loaded off the main thread and bundles Three.js
// (~600 KB tree-shaken); it gets its own budget instead of the page JS total.
const WORKER_FILE = "hero-worker.js";
const WORKER_BUDGET = 650_000;
const workerSize = size(`dist/js/${WORKER_FILE}`);
const workerOk = workerSize <= WORKER_BUDGET;
if (!workerOk) failed = true;
console.log(
  `${workerOk ? "ok  " : "OVER"} ${`dist/js/${WORKER_FILE}`.padEnd(34)} ${String(workerSize).padStart(7)} / ${WORKER_BUDGET} bytes`,
);

const jsDir = path.join(root, "dist", "js");
const jsTotal = fs
  .readdirSync(jsDir)
  .filter((f) => f !== WORKER_FILE)
  .reduce((sum, f) => sum + fs.statSync(path.join(jsDir, f)).size, 0);
const JS_TOTAL_BUDGET = 70_000;
console.log(`${jsTotal <= JS_TOTAL_BUDGET ? "ok  " : "OVER"} ${"dist/js total".padEnd(34)} ${String(jsTotal).padStart(7)} / ${JS_TOTAL_BUDGET} bytes`);
if (jsTotal > JS_TOTAL_BUDGET) failed = true;

if (failed) {
  console.error("Budget exceeded. See scripts/check-budgets.mjs.");
  process.exit(1);
}
console.log("All budgets met.");
