import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";
import { readdir, readFile } from "node:fs/promises";

function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10) === value;
}

async function collectSourceFiles(directory, root = directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (["tests", "__tests__", "node_modules"].includes(entry.name)) continue;
      files.push(...await collectSourceFiles(path, root));
    } else if (/\.(?:js|mjs|cjs)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      files.push({ path: path.slice(root.length + 1), content: await readFile(path, "utf8") });
    }
  }
  return files;
}

export function evaluatePreCutoverGate({ cutoverDate, today, sources = {} }) {
  const failures = [];
  if (!isCalendarDate(cutoverDate)) failures.push("RELEASE_CUTOVER_DATE_INVALID");
  else if (!isCalendarDate(today)) failures.push("CURRENT_DATE_INVALID");
  else if (cutoverDate > today) failures.push("RELEASE_CUTOVER_DATE_NOT_REACHED");

  const config = sources.internalConfig || "";
  const code = sources.allCode || "";

  if (!/SHAREPOINT_SYNC_CONFIG\s*=\s*Object\.freeze\([\s\S]{0,700}?ENABLED\s*:\s*false/.test(config)) {
    failures.push("SHAREPOINT_SYNC_ENABLED_FALSE_NOT_DECLARED");
  }
  if (!/AEAT_TPV_FISCAL_WRITES_ENABLED\s*=\s*false/.test(config)) {
    failures.push("AEAT_TPV_FISCAL_WRITES_NOT_DISABLED");
  }
  if (!/AEAT_ENVIRONMENT_CONFIG\s*=\s*Object\.freeze\([\s\S]{0,500}?PRODUCTION_APPROVED\s*:\s*false/.test(config)) {
    failures.push("AEAT_PRODUCTION_APPROVAL_NOT_FALSE");
  }
  if (!/AEAT_ENVIRONMENT_CONFIG\s*=\s*Object\.freeze\([\s\S]{0,500}?DEFAULT_ENVIRONMENT\s*:\s*["']TEST_EXTERNAL["'][\s\S]{0,200}?ALLOWED_ENVIRONMENTS\s*:\s*Object\.freeze\(\s*\[\s*["']TEST_EXTERNAL["']\s*\]\s*\)/.test(config)) {
    failures.push("AEAT_TEST_EXTERNAL_ONLY_NOT_DECLARED");
  }
  if (!/DEPOSIT_POLICY\s*=\s*Object\.freeze\([\s\S]{0,500}?DEFAULT_DEPOSIT_TYPE\s*:\s*["']FREE["'][\s\S]{0,200}?DEFAULT_DEPOSIT_AMOUNT_EUR\s*:\s*0(?:\D|$)/.test(config)) {
    failures.push("DEPOSIT_POLICY_FREE_ZERO_NOT_EXPLICIT");
  }
  if (!/DEPOSIT_POLICY\s*=\s*Object\.freeze\([\s\S]{0,500}?UNIVERSAL_CHANNELS_ENABLED\s*:\s*true/.test(config)) {
    failures.push("DEPOSIT_POLICY_CHANNELS_NOT_UNIVERSALLY_ENABLED");
  }
  const forbidden = /(?:export\s+(?:const|async\s+function|function)\s+(?:createExecutionTrace|cleanupSyntheticExecutionTraces|removeSyntheticExecutionTrace)|webMethod\s*\([^)]*\b(?:createExecutionTrace|cleanupSyntheticExecutionTraces)\b|EXECUTION_TRACE_CREATE|persistExecutionTrace)/;
  if (forbidden.test(code)) failures.push("SYNTHETIC_TRACE_BACKDOOR_PRESENT");

  return { pass: failures.length === 0, failures };
}

async function readGateSources(repositoryRoot) {
  const internalConfig = await readFile(resolve(repositoryRoot, "src/backend/internalConfig.js"), "utf8");
  const bookingPaths = [
    "src/backend/booking/bookingSaga.js",
    "src/backend/reservas.web.js",
    "src/backend/booking/bookingCore.js",
  ];
  const bookingPolicy = (await Promise.all(bookingPaths.map((path) =>
    readFile(resolve(repositoryRoot, path), "utf8")))).join("\n");
  const codeFiles = [
    ...await collectSourceFiles(resolve(repositoryRoot, "src/backend")),
    ...await collectSourceFiles(resolve(repositoryRoot, "src/public")),
  ];
  return { internalConfig, bookingPolicy, allCode: codeFiles.map((file) => file.content).join("\n") };
}

async function main() {
  const args = process.argv.slice(2);
  const strictLive = args.includes("--strict-live");
  const dateArg = args.find((arg) => arg.startsWith("--cutover-date="));
  const unknown = args.filter((arg) => arg !== "--strict-live" && arg !== dateArg);
  if (unknown.length || (!strictLive && dateArg)) {
    process.stderr.write("Usage: node scripts/ops/pre-cutover-gate.mjs [--strict-live --cutover-date=YYYY-MM-DD]\n");
    process.exitCode = 2;
    return;
  }
  if (!strictLive) {
    process.stdout.write("RELEASE_CUTOVER_DATE=UNSET\nRELEASE_CUTOVER_STATUS_ONLY\n");
    return;
  }
  if (!dateArg) {
    process.stderr.write("STRICT_LIVE_BLOCKED: RELEASE_CUTOVER_DATE_REQUIRED\n");
    process.exitCode = 1;
    return;
  }
  const cutoverDate = dateArg.slice("--cutover-date=".length);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const today = parts.filter((part) => part.type !== "literal").map((part) => part.value).join("-");
  const currentFile = fileURLToPath(import.meta.url);
  const repositoryRoot = resolve(dirname(currentFile), "../..");
  const sources = await readGateSources(repositoryRoot);
  const result = evaluatePreCutoverGate({ cutoverDate, today, sources });
  process.stdout.write("RELEASE_CUTOVER_DATE=" + cutoverDate + "\nTODAY_EUROPE_MADRID=" + today + "\n");
  if (!result.pass) {
    process.stderr.write("STRICT_LIVE_BLOCKED: " + result.failures.join(",") + "\n");
    process.exitCode = 1;
    return;
  }
  process.stdout.write("STRICT_LIVE_PASS\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(String(error?.message || error) + "\n");
    process.exitCode = 2;
  });
}
