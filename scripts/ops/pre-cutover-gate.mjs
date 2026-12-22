import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const configPath = resolve(root, "src/backend/internalConfig.js");

function readConstant(source, name, pattern) {
  const match = source.match(pattern);
  if (!match) throw new Error("PRE_CUTOVER_CONFIG_MISSING:" + name);
  return match[1];
}

function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10) === value;
}

export function evaluatePreCutoverGate({ maintenanceEnabled, cutoverDate, today }) {
  const failures = [];
  if (maintenanceEnabled !== false) failures.push("CMS_DRAFT_MAINTENANCE_MUST_BE_FALSE");
  if (!isCalendarDate(cutoverDate)) {
    failures.push("PRODUCTION_CUTOVER_DATE_INVALID");
  } else if (!isCalendarDate(today)) {
    failures.push("CURRENT_DATE_INVALID");
  } else if (cutoverDate > today) {
    failures.push("PRODUCTION_CUTOVER_DATE_NOT_REACHED");
  }
  return { pass: failures.length === 0, failures };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--strict-live")) {
    process.stderr.write("Usage: node scripts/ops/pre-cutover-gate.mjs [--strict-live]\n");
    process.exitCode = 2;
    return;
  }
  const strictLive = args.includes("--strict-live");
  const source = await readFile(configPath, "utf8");
  const maintenanceText = readConstant(
    source,
    "CMS_DRAFT_MAINTENANCE_ENABLED",
    /export const CMS_DRAFT_MAINTENANCE_ENABLED\s*=\s*(true|false)\s*;/
  );
  const cutoverDate = readConstant(
    source,
    "PRODUCTION_CUTOVER_DATE",
    /export const PRODUCTION_CUTOVER_DATE\s*=\s*"([^"]+)"\s*;/
  );
  const maintenanceEnabled = maintenanceText === "true";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = parts.filter((part) => part.type !== "literal")
    .map((part) => part.value).join("-");
  const result = evaluatePreCutoverGate({ maintenanceEnabled, cutoverDate, today });
  process.stdout.write(
    "CMS_DRAFT_MAINTENANCE_ENABLED=" + maintenanceText + "\n" +
    "PRODUCTION_CUTOVER_DATE=" + cutoverDate + "\n" +
    "TODAY_EUROPE_MADRID=" + today + "\n"
  );
  if (strictLive && !result.pass) {
    process.stderr.write("STRICT_LIVE_BLOCKED: " + result.failures.join(",") + "\n");
    process.exitCode = 1;
    return;
  }
  process.stdout.write(strictLive ? "STRICT_LIVE_PASS\n" : "PRE_CUTOVER_STATUS_ONLY\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(String(error?.message || error) + "\n");
    process.exitCode = 2;
  });
}
