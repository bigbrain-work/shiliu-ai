#!/usr/bin/env node
// Fails on any npm audit advisory of moderate severity or higher, except reviewed exceptions.
// Pass the lockfile from the audited installation to enable version-scoped exceptions.
import { readFile } from "node:fs/promises";

// Existing exception for an unused HTTP server path.
const ALLOWED = new Map([
  [
    "GHSA-rmxm-3fg6-px4f",
    "@hono/node-server serveStatic path decoding. The CLI only uses the MCP SDK client; the SDK's HTTP " +
      "server code is never loaded. The fix (2.x) requires Node >= 20 while the CLI supports Node >= 18.14.1. " +
      "Remove this exception when the minimum Node version is raised.",
  ],
]);
// Accepted for the Node 18 CLI until the archive reader or supported runtime changes.
// Skill installation uses this reader. The exception accepts the remaining risk.
const TAR_7_5_22_ADVISORIES = new Set([
  "GHSA-25mm-r35j-6hgm",
  "GHSA-343g-5v7x-x325",
  "GHSA-3wwj-8j6r-q339",
  "GHSA-4pf9-5fpx-xmr6",
  "GHSA-5qxq-cgm8-6j7r",
  "GHSA-6wwr-g865-f46r",
  "GHSA-72fp-85cc-g945",
  "GHSA-7c32-79xj-j3jp",
  "GHSA-9239-v992-p74f",
  "GHSA-98v3-7xjr-fg83",
  "GHSA-9hmx-4f52-v64x",
  "GHSA-ffhw-4r4q-5cwv",
  "GHSA-gvrf-jx37-rjv5",
  "GHSA-hqgx-p3r3-2cfg",
  "GHSA-jmj2-9c5q-vw73",
  "GHSA-mhqm-9wj8-w7r4",
  "GHSA-mpg7-vg3p-wc3m",
  "GHSA-p96f-8xj2-g85p",
  "GHSA-ph3c-p786-j4rp",
  "GHSA-qv2w-fc3h-pm27",
  "GHSA-rgjp-p5j7-w36x",
  "GHSA-wpwg-r92p-fjjh",
  "GHSA-xm6h-2993-3ch9",
]);
const SEVERITY = { info: 0, low: 1, moderate: 2, high: 3, critical: 4 };

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-npm-audit.mjs <npm-audit.json> [audited-package-lock.json]");
  process.exit(2);
}
const report = JSON.parse(await readFile(file, "utf8"));
if (report.error || !report.vulnerabilities) {
  console.error("npm audit did not produce a report:", report.error?.summary ?? "missing vulnerabilities");
  process.exit(1);
}

const blocking = [];
const allowed = new Set();
const lockfile = process.argv[3];
const packages = lockfile ? JSON.parse(await readFile(lockfile, "utf8")).packages : {};
for (const [name, vulnerability] of Object.entries(report.vulnerabilities)) {
  const isAcceptedTarVersion = name === "tar" && vulnerability.nodes?.length > 0 &&
    vulnerability.nodes.every((path) => packages?.[path]?.version === "7.5.22");
  for (const advisory of vulnerability.via ?? []) {
    // String entries point at another vulnerable package; its own advisory is checked there.
    if (typeof advisory !== "object" || (SEVERITY[advisory.severity] ?? 4) < SEVERITY.moderate) continue;
    const id = String(advisory.url ?? "").split("/").pop();
    if (ALLOWED.has(id)) allowed.add(id);
    else if (isAcceptedTarVersion && advisory.name === "tar" && TAR_7_5_22_ADVISORIES.has(id)) {
      console.log(`Accepted ${id}: tar@7.5.22 (Node 18 CLI archive reader).`);
    }
    else blocking.push(`${name}: ${advisory.title} (${advisory.url}) [${advisory.severity}]`);
  }
}
for (const id of allowed) console.log(`Allowed ${id}: ${ALLOWED.get(id)}`);
if (blocking.length > 0) {
  console.error(`Blocking npm audit advisories:\n${blocking.join("\n")}`);
  process.exit(1);
}
console.log("npm audit: no blocking advisories.");
