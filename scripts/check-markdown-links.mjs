#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const inputs = process.argv.slice(2);
const files = (inputs.length
  ? inputs.map((value) => path.resolve(root, value))
  : walk(root)).filter((file) => {
    const lower = file.toLowerCase();
    return (lower.endsWith(".md") || lower.endsWith(".mdx")) && !isArchived(file);
  });

function isArchived(file) {
  return path.relative(root, file).split(path.sep).some((segment) => segment.toLowerCase() === "archive");
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === ".wix") return [];
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function slugHeading(value) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/\!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|\*|_|~~|`/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-")
    .replace(/-+/g, "-");
}

function headingsFor(content) {
  const headings = new Set();
  const counts = new Map();
  for (const match of content.matchAll(/^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = slugHeading(match[1]);
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    headings.add(count ? `${base}-${count}` : base);
  }
  for (const match of content.matchAll(/<a\s+(?:[^>]*?\s)?id=["']([^"']+)["']/gi)) headings.add(match[1]);
  return headings;
}

const errors = [];
let checked = 0;
const seen = new Set();

function inspectTarget(source, rawTarget, line) {
  let target = rawTarget.trim().replace(/^<|>$/g, "");
  if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target) || target.startsWith("#")) {
    if (target.startsWith("#")) {
      const fragment = decodeURIComponent(target.slice(1));
      if (!headingsFor(fs.readFileSync(source, "utf8")).has(fragment)) {
        errors.push(`${path.relative(root, source)}:${line}: missing heading #${fragment}`);
      }
    }
    return;
  }
  target = target.split(/[?#]/, 1)[0];
  if (!target) return;
  let decoded;
  try { decoded = decodeURIComponent(target); }
  catch { errors.push(`${path.relative(root, source)}:${line}: invalid URL encoding in ${rawTarget}`); return; }
  const rootCandidate = path.resolve(root, decoded.startsWith("/") ? decoded.slice(1) : decoded);
  const relativeCandidate = path.resolve(path.dirname(source), decoded);
  const resolved = decoded.startsWith("/") || fs.existsSync(rootCandidate)
    ? rootCandidate
    : relativeCandidate;
  const candidates = [resolved, path.join(resolved, "README.md"), path.join(resolved, "index.md")];
  const destination = candidates.find((candidate) => fs.existsSync(candidate));
  if (!destination) {
    errors.push(`${path.relative(root, source)}:${line}: missing local target ${rawTarget}`);
    return;
  }
  const fragmentMatch = rawTarget.match(/#([^#]+)$/);
  if (fragmentMatch && /\.mdx?$/i.test(destination)) {
    const fragment = decodeURIComponent(fragmentMatch[1]);
    if (!headingsFor(fs.readFileSync(destination, "utf8")).has(fragment)) {
      errors.push(`${path.relative(root, source)}:${line}: missing heading ${rawTarget}`);
    }
  }
}

for (const file of files) {
  if (!fs.existsSync(file) || !/\.mdx?$/i.test(file)) continue;
  const source = fs.realpathSync(file);
  if (seen.has(source)) continue;
  seen.add(source);
  const content = fs.readFileSync(source, "utf8");
  checked += 1;
  const lines = content.split(/\r?\n/);
  lines.forEach((lineText, index) => {
    const line = index + 1;
    const markdown = /!?\[[^\]]*\]\((<[^>]+>|(?:\\.|[^()\s]|\([^)]*\))*)(?:\s+["'][^"']*["'])?\)/g;
    for (const match of lineText.matchAll(markdown)) inspectTarget(source, match[1], line);
    const html = /(?:href|src)=["']([^"']+)["']/gi;
    for (const match of lineText.matchAll(html)) inspectTarget(source, match[1], line);
  });
}

console.log(`Checked ${checked} Markdown files; found ${errors.length} local-link issues.`);
for (const error of errors) console.error(`- ${error}`);
if (errors.length) process.exitCode = 1;
