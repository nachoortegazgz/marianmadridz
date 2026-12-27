import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10) === value;
}

export function evaluatePreCutoverGate({ cutoverDate, today }) {
  const failures = [];
  if (!isCalendarDate(cutoverDate)) {
    failures.push("RELEASE_CUTOVER_DATE_INVALID");
  } else if (!isCalendarDate(today)) {
    failures.push("CURRENT_DATE_INVALID");
  } else if (cutoverDate > today) {
    failures.push("RELEASE_CUTOVER_DATE_NOT_REACHED");
  }
  return { pass: failures.length === 0, failures };
}

async function main() {
  const args = process.argv.slice(2);
  const strictLive = args.includes("--strict-live");
  const dateArg = args.find((arg) => arg.startsWith("--cutover-date="));
  const unknown = args.filter((arg) => arg !== "--strict-live" && arg !== dateArg);
  if (unknown.length || (!strictLive && dateArg)) {
    process.stderr.write("Usage: node scripts/ops/pre-cutover-gate.mjs [--strict-live --cutover-date=YYYY-MM-DD]\\n");
    process.exitCode = 2;
    return;
  }
  if (!strictLive) {
    process.stdout.write("RELEASE_CUTOVER_DATE=UNSET\\nRELEASE_CUTOVER_STATUS_ONLY\\n");
    return;
  }
  if (!dateArg) {
    process.stderr.write("STRICT_LIVE_BLOCKED: RELEASE_CUTOVER_DATE_REQUIRED\\n");
    process.exitCode = 1;
    return;
  }
  const cutoverDate = dateArg.slice("--cutover-date=".length);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const today = parts.filter((part) => part.type !== "literal")
    .map((part) => part.value).join("-");
  const result = evaluatePreCutoverGate({ cutoverDate, today });
  process.stdout.write("RELEASE_CUTOVER_DATE=" + cutoverDate + "\\nTODAY_EUROPE_MADRID=" + today + "\\n");
  if (!result.pass) {
    process.stderr.write("STRICT_LIVE_BLOCKED: " + result.failures.join(",") + "\\n");
    process.exitCode = 1;
    return;
  }
  process.stdout.write("STRICT_LIVE_PASS\\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(String(error?.message || error) + "\\n");
    process.exitCode = 2;
  });
}
