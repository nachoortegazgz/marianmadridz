#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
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
];
const errors = [];
for (const file of required) if (!fs.existsSync(path.join(root, file))) errors.push(`missing required file: ${file}`);
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
const docs = Object.fromEntries(required.map((file) => [file, read(file)]));
const algorithm = docs["docs/AGENT-EXECUTION-ALGORITHM.md"];
for (let phase = 0; phase <= 12; phase += 1) if (!new RegExp(`### F${phase} —`).test(algorithm)) errors.push(`algorithm missing F${phase}`);
const mergeGate = /SHA final.{0,100}(probado|validado)[\s\S]{0,300}checks requeridos.{0,100}SUCCESS[\s\S]{0,300}main[\s\S]{0,300}mergeable_state=clean/i;
for (const file of ["AGENTE.md", "docs/AI-OPERATING-CONTRACT.md", "docs/AGENT-EXECUTION-ALGORITHM.md"]) if (!mergeGate.test(docs[file])) errors.push(`merge gate incomplete or missing in ${file}`);
const forbiddenMerge = /No (?:modificar `main`, )?fusionar PR.{0,180}sin autorizaci[oó]n expresa/i;
for (const file of ["docs/AGENT-SELF-CORRECTION-PROTOCOL.md", "docs/AI-PROJECT-CONTEXT.md"]) if (forbiddenMerge.test(docs[file])) errors.push(`contradictory merge prohibition in ${file}`);
if (!/m[aá]ximo.{0,30}dos intentos/i.test(docs["docs/AGENT-SELF-CORRECTION-PROTOCOL.md"])) errors.push("self-correction protocol must cap repeated attempts at two");
for (const state of ["EJECUTADO", "VERIFICADO", "CORRECTO", "PARCIAL", "PENDIENTE", "BLOQUEADO"]) if (!docs["docs/AI-OPERATING-CONTRACT.md"].includes(state)) errors.push(`missing outcome state: ${state}`);
for (const heading of ["## Objetivo activo", "## Último SHA", "## Trabajo realizado", "## Evidencias", "## Tareas pendientes", "## Bloqueos", "## Restricciones", "## Siguiente acción"]) if (!docs["docs/CHAT-HANDOFF.md"].includes(heading)) errors.push(`handoff missing section: ${heading}`);
if (!docs["docs/STATE-NOW.md"].includes("7f06391b44ccbaee51bdba2559a0bac7b7cca41f")) errors.push("STATE-NOW does not record verified F0 baseline SHA");
if (errors.length) { console.error("AI governance validation FAILED:\n" + errors.map((e) => "- " + e).join("\n")); process.exit(1); }
console.log(`AI governance validation PASS: ${required.length} canonical files, F0–F12, merge gate, antibucle, outcome states and handoff.`);
