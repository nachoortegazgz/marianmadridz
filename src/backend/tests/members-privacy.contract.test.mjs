import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const bookingBackend = await readFile(new URL("../citasManager.web.js", import.meta.url), "utf8");
const eventsBackend = await readFile(new URL("../events.js", import.meta.url), "utf8");

function exportedBlock(source, exportName, nextMarker) {
    const start = source.indexOf(exportName);
    assert.notEqual(start, -1, exportName + " must exist");
    const end = nextMarker ? source.indexOf(nextMarker, start) : source.length;
    assert.ok(end > start, exportName + " block must be bounded");
    return source.slice(start, end);
}

test("MEMBERS-PRIVACY-01 booking profile is authenticated and self-scoped", () => {
    const profile = exportedBlock(
        bookingBackend,
        "export const getBookingMemberProfile",
        "async function _getStaffAccess",
    );
    assert.match(profile, /webMethod\(\s*Permissions\.SiteMember/);
    assert.match(profile, /_getCurrentMemberInfo\(\)/);
    assert.match(profile, /const memberId = _getMemberId\(member\)/);
    assert.match(profile, /const contactId = _safeTrim\(member\?\.contactId/);
    assert.match(profile, /if \(!memberId \|\| !_looksLikeGuid\(contactId\)\)/);
    assert.match(profile, /data:\s*\{\s*firstName,\s*lastName,\s*email,\s*phone\s*\}/);
    assert.doesNotMatch(profile, /unsafePayload|memberId\s*[,}]|contactId\s*[,}]|custom_alergias-med|custom_correo-electronico|custom_checkinid|birthdate|address/);
});

test("MEMBERS-PRIVACY-02 no public webMethod is allowed to expose member profile fields", () => {
    const publicMethods = [...bookingBackend.matchAll(/webMethod\(\s*Permissions\.Anyone[\s\S]*?\n\s*\}\s*\)\s*;/g)]
        .map((match) => match[0]);
    for (const method of publicMethods) {
        assert.doesNotMatch(method, /getCurrentMember|loginEmail|contactDetails|custom_alergias-med|custom_correo-electronico|custom_checkinid/);
    }
});

test("MEMBERS-PRIVACY-03 native Wix system collection ANYONE ACL is not treated as field-level privacy", async () => {
    const docs = await readFile(
        new URL("../../../docs/audits/2027-01-01-phase-a-runtime-verification.md", import.meta.url),
        "utf8",
    );
    assert.match(docs, /Members\/FullData[\s\S]*read=ANYONE/);
    assert.match(docs, /ANYONE[\s\S]*does not prove[\s\S]*field-level redaction/i);
    assert.match(docs, /anonymous Runtime[\s\S]*authenticated Runtime/i);
});

test("E2E event handlers contain no direct customer email or automation dispatch API", () => {
    assert.doesNotMatch(eventsBackend, /wix-automations|triggerAutomation|sendEmail\s*\(|sendMessage\s*\(/i);
    assert.match(eventsBackend, /notifyOperationalAlert/);
});
