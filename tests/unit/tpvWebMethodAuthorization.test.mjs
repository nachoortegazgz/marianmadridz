import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tpvFiles = [
    "src/backend/tpv/tpvVentas.web.js",
    "src/backend/tpv/tpvMovimientos.web.js",
    "src/backend/tpv/tpvCaja.web.js",
    "src/backend/tpv/tpvCierres.web.js",
    "src/backend/tpv/tpvRefunds.web.js",
    "src/backend/tpv/tpvReservas.web.js",
    "src/backend/tpv/tpvExport.web.js",
    "src/backend/tpv/tpvAuditoria.web.js",
    "src/backend/tpv/tpvAdminMigrations.web.js",
    "src/backend/tpv/tpvCatalogo.web.js",
    "src/backend/tpv/tpvUtils.web.js",
];

const AUTHORIZATION_GATE = /(?:await\s+)?(?:requireTpvStaffCollaboratorAccess|resolveTpvContext|requireTpvMarianManager|requireAdminPortalAccess)\s*\(/;

function readMethodBlocks(source, file) {
    const declarations = [...source.matchAll(/export const (\w+)\s*=\s*webMethod\s*\(/g)];
    return declarations.map((declaration, index) => {
        const start = declaration.index;
        const end = declarations[index + 1]?.index ?? source.length;
        return { name: declaration[1], block: source.slice(start, end), file };
    });
}

test("every exported TPV webMethod enforces the backend staff/manager authorization boundary", () => {
    const exposedMethods = [];
    for (const relativePath of tpvFiles) {
        const absolutePath = path.join(repositoryRoot, relativePath);
        assert.equal(fs.existsSync(absolutePath), true, `Missing TPV web module: ${relativePath}`);
        const source = fs.readFileSync(absolutePath, "utf8");
        exposedMethods.push(...readMethodBlocks(source, relativePath));
    }

    assert.ok(exposedMethods.length >= 30, "The authorization inventory must cover the current TPV web surface");
    const missingGates = exposedMethods
        .filter(({ name, block }) => name === "registrarVenta"
            ? !/registrarVentaCore\s*\(/.test(block)
            : !AUTHORIZATION_GATE.test(block))
        .map(({ file, name }) => `${file}#${name}`);

    assert.deepEqual(
        missingGates,
        [],
        "Every TPV webMethod must call a shared backend authorization guard or delegate to the guarded registrarVentaCore"
    );
});

test("sale registration core derives the operator from authenticated Wix identity", () => {
    const source = fs.readFileSync(
        path.join(repositoryRoot, "src/backend/tpv/tpvVentas.web.js"),
        "utf8"
    );
    const coreStart = source.indexOf("export async function registrarVentaCore");
    assert.notEqual(coreStart, -1, "registrarVentaCore must exist");
    const core = source.slice(coreStart, source.indexOf("\nexport const registrarVenta", coreStart));
    assert.match(core, /await\s+requireTpvStaffCollaboratorAccess\s*\(/);
    assert.match(core, /staffAccess\.identityType/);
    assert.match(core, /staffAccess\.subjectId/);
});

test("manager-only TPV migrations retain their manager guard", () => {
    const requiredMethods = new Map([
        ["src/backend/tpv/tpvAdminMigrations.web.js", [
            "migrateSyntheticLegacyCajaActualAdmin",
            "registerQaSyntheticCompensationDispositionAdmin",
        ]],
    ]);

    for (const [relativePath, names] of requiredMethods) {
        const source = fs.readFileSync(path.join(repositoryRoot, relativePath), "utf8");
        const blocks = readMethodBlocks(source, relativePath);
        for (const name of names) {
            const method = blocks.find((entry) => entry.name === name);
            assert.ok(method, `Missing manager-only method ${relativePath}#${name}`);
            assert.match(method.block, /await\s+requireTpvMarianManager\s*\(/,
                `${relativePath}#${name} must enforce the manager role in backend`);
        }
    }
});

test("Z closure CSV exporters use the same exact admin portal gate as the ZONA MARIAN entry", () => {
    const source = fs.readFileSync(path.join(repositoryRoot, "src/backend/tpv/tpvExport.web.js"), "utf8");
    const page = fs.readFileSync(path.join(repositoryRoot, "src/pages/ZONA MARIAN.gn7mx.js"), "utf8");
    for (const name of ["exportarCierresZCsv", "getMonthlyZClosuresCsv"]) {
        const method = readMethodBlocks(source, "src/backend/tpv/tpvExport.web.js").find((entry) => entry.name === name);
        assert.ok(method, "Missing Z CSV method " + name);
        assert.match(method.block, /await\s+requireAdminPortalAccess\s*\(/, name + " must enforce admin portal identity");
        assert.match(method.block, /await\s+requireTpvMarianManager\s*\(/, name + " must retain the manager guard");
        assert.ok(method.block.indexOf("await requireAdminPortalAccess(traceId)") > method.block.indexOf("await requireTpvMarianManager(traceId)"), name + " must additionally enforce the exact admin portal gate");
    }
    assert.match(page, /import \{ checkAdminPortalAccess \} from "backend\/security\.web\.js"/);
    assert.ok(page.includes("Z_EXPORT_SESSION: ({ payload }) => exportarCierresZCsv"));
    assert.ok(page.includes("Z_EXPORT_MONTH: ({ payload }) => getMonthlyZClosuresCsv"));
});
