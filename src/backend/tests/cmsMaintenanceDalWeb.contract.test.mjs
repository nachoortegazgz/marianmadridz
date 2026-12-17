import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd(), "src/backend");

test("CMS-DRAFT-DAL-01 exposes only explicit individual Draft operations", () => {
    const source = readFileSync(resolve(root, "dataAccess.js"), "utf8");
    for (const name of [
        "adminDraftReadItems", "adminDraftInsertItem",
        "adminDraftUpdateItem", "adminDraftRemoveItem",
    ]) assert.match(source, new RegExp("export async function " + name));
    assert.match(source, /resolveCmsDraftMaintenanceMode\(\) !== "DRAFT_MAINTENANCE"/);
    assert.match(source, /assertAdminDraftMaintenanceAllowed\(collection, operation\)/);
    assert.match(source, /CONSISTENCY\.STRONG/);
    assert.match(source, /withDraftServerMaintenanceScope\(/);
    assert.match(source, /CMS_DRAFT_CONCURRENCY_CONFLICT/);
    assert.match(source, /CMS_DRAFT_REMOVE_READBACK_FAILED/);
    assert.match(source, /export function bulkRemove\([\s\S]*?CMS_BULK_DELETE_PROHIBITED/);
});

test("CMS-DRAFT-DAL-02 generic mutation methods remain independently guarded", () => {
    const source = readFileSync(resolve(root, "dataAccess.js"), "utf8");
    const genericUpdate = source.slice(source.indexOf("export async function updateItem"), source.indexOf("export function saveItem"));
    const genericRemove = source.slice(source.indexOf("export async function removeById"), source.indexOf("export async function adminDraftReadItems"));
    assert.match(genericUpdate, /assertUpdateAllowed\(/);
    assert.match(genericRemove, /assertRemoveAllowed\(/);
    assert.match(genericRemove, /CMS_DELETE_PROHIBITED/);
});

test("CMS-DRAFT-WEB-01 public maintenance methods accept USER/MEMBER transport and enforce staff-manager authorization server-side", () => {
    const source = readFileSync(resolve(root, "cmsMaintenance.web.js"), "utf8");
    assert.equal((source.match(/webMethod\(\s*Permissions\.Anyone/g) || []).length, 4);
    assert.doesNotMatch(source, /Permissions\.SiteMember/);
    assert.equal((source.match(/await requireTpvStaffCollaboratorAccess\(traceId\)/g) || []).length, 1);
    assert.equal((source.match(/await requireTpvMarianManager\(traceId\)/g) || []).length, 1);
    assert.match(source, /getTpvIdentityContext\(traceId\)/);
    assert.match(source, /await enforceTpvRateLimit\(/);
    assert.doesNotMatch(source, /deps\s*:/);
    assert.doesNotMatch(source, /bulkRemove/);
});
