#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const archivePrefix = "docs/archive/";
const args = process.argv.slice(2);
const markdownFiles = args.length
  ? args.map((item) => path.resolve(root, item))
  : walk(root).filter((file) => /\.md$/i.test(file));

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules") return [];
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

function removeCode(line, state) {
  const fence = line.match(/^\s*(`{3,}|~{3,})/);
  if (fence) {
    if (!state.fence) state.fence = fence[1][0];
    else if (fence[1][0] === state.fence) state.fence = null;
    return "";
  }
  if (state.fence) return "";
  return line.replace(/`[^`]*`/g, "");
}

function extractTargets(markdown) {
  const targets = [];
  const state = { fence: null };
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = removeCode(rawLine, state);
    const pattern = /!?\[[^\]]*\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+["'][^"']*["'])?\s*\)/g;
    for (const match of line.matchAll(pattern)) targets.push(match[1] ?? match[2]);
    const reference = /^\s*\[[^\]]+\]:\s*<?([^\s>]+)>?/;
    const match = line.match(reference);
    if (match) targets.push(match[1]);
  }
  return targets;
}

function isExternal(target) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target) || target.startsWith("#");
}

const errors = [];
for (const file of markdownFiles) {
  const relative = path.relative(root, file).replaceAll(path.sep, "/");
  if (!relative.endsWith(".md") || relative.startsWith(archivePrefix)) continue;
  if (!existsSync(file) || !statSync(file).isFile()) {
    errors.push(relative + ": Markdown file not found");
    continue;
  }
  const markdown = readFileSync(file, "utf8");
  for (const rawTarget of extractTargets(markdown)) {
    if (isExternal(rawTarget)) continue;
    const decoded = decodeURIComponent(rawTarget.split("#")[0].split("?")[0]);
    if (!decoded) continue;
    let target = path.resolve(path.dirname(file), decoded);
    if (!existsSync(target)) {
      const rootTarget = path.resolve(root, decoded);
      const rootRelative = path.relative(root, rootTarget);
      if (rootRelative !== ".." && !rootRelative.startsWith("../") && existsSync(rootTarget)) target = rootTarget;
    }
    const relativeTarget = path.relative(root, target).replaceAll(path.sep, "/");
    if (relativeTarget === ".." || relativeTarget.startsWith("../")) {
      errors.push(relative + ": link escapes repository: " + rawTarget);
    } else if (!existsSync(target)) {
      errors.push(relative + ": broken link " + rawTarget);
    }
  }
}

if (errors.length) {
  console.error("Broken internal Markdown links:");
  for (const error of errors) console.error("- " + error);
  process.exitCode = 1;
} else {
  console.log("Markdown links OK (" + markdownFiles.length + " files checked).");
}
