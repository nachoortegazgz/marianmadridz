#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function validateGovernance(root = process.cwd()) {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const required = [
    "AGENTE.md",
    "docs/AI-OPERATING-CONTRACT.md",
    "docs/AGENT-EXECUTION-ALGORITHM.md",
    "docs/AGENT-SELF-CORRECTION-PROTOCOL.md",
    "docs/AI-PROJECT-CONTEXT.md",
    "docs/STATE-NOW.md",
    "docs/CHAT-HANDOFF.md",
    "docs/AI-CONTEXT.md",
    "docs/AI-PROMPTING-GUIDE.md",
    "docs/DOCUMENTATION-POLICY.md",
  ];
  const errors = [];
  for (const file of required) {
    if (!fs.existsSync(path.join(root, file))) errors.push(`missing required file: ${file}`);
  }
  if (errors.length) return errors;
  const docs = Object.fromEntries(required.map((file) => [file, read(file)]));
  for (const file of required.filter((name) => name.endsWith(".md"))) {
    let openFence = null;
    const lines = docs[file].split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
      if (!openFence && fence) {
        openFence = { marker: fence[1][0], length: fence[1].length, line: index + 1 };
      } else if (openFence) {
        const close = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
        if (close && close[1][0] === openFence.marker && close[1].length >= openFence.length) openFence = null;
      }
    }
    if (openFence) errors.push(`unclosed Markdown fence in ${file} opened at line ${openFence.line}`);
  }
  const algorithm = docs["docs/AGENT-EXECUTION-ALGORITHM.md"];
  for (let phase = 0; phase <= 12; phase += 1) {
    if (!new RegExp(`### F${phase} —`).test(algorithm)) errors.push(`algorithm missing F${phase}`);
  }
  const mergeGate = /SHA final.{0,100}(probado|validado)[\s\S]{0,300}checks requeridos.{0,100}SUCCESS[\s\S]{0,300}main[\s\S]{0,300}mergeable_state=clean/i;
  for (const file of ["AGENTE.md", "docs/AI-OPERATING-CONTRACT.md", "docs/AGENT-EXECUTION-ALGORITHM.md"]) {
    if (!mergeGate.test(docs[file])) errors.push(`merge gate incomplete or missing in ${file}`);
  }
  const forbiddenMerge = /No (?:modificar `main`, )?fusionar PR.{0,180}sin autorizaci[oó]n expresa/i;
  for (const file of ["docs/AGENT-SELF-CORRECTION-PROTOCOL.md", "docs/AI-PROJECT-CONTEXT.md"]) {
    if (forbiddenMerge.test(docs[file])) errors.push(`contradictory merge prohibition in ${file}`);
  }
  if (/fusionar el merge automáticamente|ejecuta el merge automáticamente|Merge:\*\* autorizado permanentemente/i.test(docs["docs/AI-PROMPTING-GUIDE.md"])) {
    errors.push("AI-PROMPTING-GUIDE duplicates the canonical merge authorization");
  }
  if (!docs["docs/AI-PROMPTING-GUIDE.md"].includes("CHAT-HANDOFF") || !docs["docs/AI-PROMPTING-GUIDE.md"].includes("AI-OPERATING-CONTRACT")) {
    errors.push("AI-PROMPTING-GUIDE must link to handoff and canonical operating contract");
  }
  if (!docs["docs/DOCUMENTATION-POLICY.md"].includes("CHAT-HANDOFF")) errors.push("documentation policy missing handoff classification");
  if (!/m[aá]ximo.{0,30}dos intentos/i.test(docs["docs/AGENT-SELF-CORRECTION-PROTOCOL.md"])) {
    errors.push("self-correction protocol must cap repeated attempts at two");
  }
  for (const state of ["EJECUTADO", "VERIFICADO", "CORRECTO", "PARCIAL", "PENDIENTE", "BLOQUEADO"]) {
    if (!docs["docs/AI-OPERATING-CONTRACT.md"].includes(state)) errors.push(`missing outcome state: ${state}`);
  }
  for (const heading of ["## Objetivo activo", "## Último SHA", "## Trabajo realizado", "## Evidencias", "## Tareas pendientes", "## Bloqueos", "## Restricciones", "## Siguiente acción"]) {
    if (!docs["docs/CHAT-HANDOFF.md"].includes(heading)) errors.push(`handoff missing section: ${heading}`);
  }
  const currentStateHeader = docs["docs/STATE-NOW.md"].split("\n").slice(0, 48).join("\n");
  if (!/^.*\bmain\b.*\b[0-9a-f]{40}\b/im.test(currentStateHeader)) {
    errors.push("STATE-NOW current header must record a 40-character main HEAD SHA");
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = validateGovernance();
  if (errors.length) {
    console.error("AI governance validation FAILED:\n" + errors.map((e) => "- " + e).join("\n"));
    process.exitCode = 1;
  } else {
    console.log("AI governance validation PASS: canonical files, F0–F12, merge gate, antibucle, outcome states and handoff.");
  }
}
