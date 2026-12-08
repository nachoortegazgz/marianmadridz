"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

const nativePackages = new Set([
    "libxmljs2",
    "better-sqlite3",
    "sqlite3",
    "sharp",
    "canvas",
    "node-sass",
    "bcrypt",
    "argon2",
]);

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function packagePath(root, name) {
    return path.join(root, "node_modules", ...name.split("/"), "package.json");
}

function inspectCandidateA(root) {
    const names = [
        "@verifactu-js/core",
        "@verifactu-js/validation",
        "@verifactu-js/qr",
        "@verifactu-js/xml",
    ];
    const requireFromRoot = createRequire(path.join(root, "package.json"));
    const issues = [];
    const loaded = [];

    for (const name of names) {
        const manifestPath = packagePath(root, name);
        if (!fs.existsSync(manifestPath)) {
            issues.push(name + ": package manifest missing");
            continue;
        }
        const manifest = readJson(manifestPath);
        const requireTarget = manifest.exports?.["."]?.require?.default;
        if (!requireTarget || !requireTarget.endsWith(".cjs")) {
            issues.push(name + ": no explicit CommonJS .cjs export");
            continue;
        }
        try {
            requireFromRoot(name);
            loaded.push(name);
        } catch (error) {
            issues.push(name + ": require failed: " + error.message);
        }
        for (const dependency of Object.keys(manifest.dependencies || {})) {
            if (nativePackages.has(dependency)) {
                issues.push(name + ": native dependency " + dependency);
            }
        }
    }

    return { ok: issues.length === 0 && loaded.length === names.length, loaded, issues };
}

function inspectCandidateB(root) {
    const name = "@doscientos/verifactu";
    const manifestPath = packagePath(root, name);
    if (!fs.existsSync(manifestPath)) {
        return { cjsExport: false, nativeDependencies: [], requireSucceeded: false, error: "package manifest missing" };
    }
    const manifest = readJson(manifestPath);
    const cjsExport = Boolean(manifest.exports?.["."]?.require);
    const nativeDependencies = Object.keys(manifest.dependencies || {})
        .filter((dependency) => nativePackages.has(dependency));
    let requireSucceeded = false;
    let error = null;
    try {
        createRequire(path.join(root, "package.json"))(name);
        requireSucceeded = true;
    } catch (caught) {
        error = caught.message;
    }
    return { cjsExport, nativeDependencies, requireSucceeded, error };
}

const rootA = process.env.VERIFACTU_A_ROOT;
const rootB = process.env.VERIFACTU_B_ROOT;
if (!rootA || !rootB) {
    console.error("VERIFACTU_A_ROOT and VERIFACTU_B_ROOT are required.");
    process.exit(2);
}

const candidateA = inspectCandidateA(rootA);
const candidateB = inspectCandidateB(rootB);
console.log("Candidate A (@verifactu-js/*) Node CommonJS:", JSON.stringify(candidateA));
console.log("Candidate B (@doscientos/verifactu) Node CommonJS:", JSON.stringify(candidateB));
console.log("Wix Velo runtime compatibility: NOT PROVEN by this Node-only test.");

if (!candidateA.ok) {
    console.error("Candidate A failed its Node CommonJS/no-native gate.");
    process.exit(1);
}
if (!candidateB.cjsExport || candidateB.nativeDependencies.length === 0) {
    console.error("Candidate B manifest did not match the expected CJS/native dependency assessment; review manually.");
    process.exit(1);
}
console.log("Node compatibility gate passed: A is eligible for a Wix-specific runtime trial; B is rejected for native dependency.");
