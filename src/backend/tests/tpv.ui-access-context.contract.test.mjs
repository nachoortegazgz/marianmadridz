import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const source = (path) => readFile(resolve(root, path), "utf8");

test("TPV UI capability context reuses the canonical backend role resolver", async () => {
    const [security, securityWeb, controller] = await Promise.all([
        source("src/backend/security.js"),
        source("src/backend/security.web.js"),
        source("src/public/tpvPageController.js"),
    ]);

    const capabilityStart = security.indexOf("export async function getTpvAccessCapabilities(");
    assert.ok(capabilityStart >= 0);
    const capabilityBlock = security.slice(capabilityStart);
    assert.match(capabilityBlock, /getTpvStaffCollaboratorAccessContext\(traceId\)/);
    assert.match(capabilityBlock, /context\.isDeveloper === true/);
    assert.match(capabilityBlock, /context\.roleWebsite === ROL_WEBSITE\.ADMIN/);
    assert.match(capabilityBlock, /isTpvMemberManagerRole\(context\.memberRole\)/);
    assert.match(capabilityBlock, /authorized && !isManager/);
    for (const capability of [
        "canOperateTpv", "canOpenCash", "canRegisterSales",
        "canRegisterCashMovements", "canRefund", "canViewAudit",
        "canExport", "canCloseCash",
    ]) assert.match(capabilityBlock, new RegExp(capability));
    assert.match(controller, /capabilities\?\.canOperateTpv === true/);

    const methodStart = securityWeb.indexOf("export const getTpvAccessContext = webMethod(");
    assert.ok(methodStart >= 0);
    const methodBlock = securityWeb.slice(methodStart);
    assert.match(methodBlock, /Permissions\.Anyone/);
    assert.match(methodBlock, /getTpvAccessCapabilities\(traceId\)/);

    assert.match(controller, /import \{ getTpvAccessContext \} from "backend\/security\.web"/);
    assert.match(controller, /readContextSource\(getTpvAccessContext, "TPV_ACCESS_CONTEXT_UNAVAILABLE"\)/);
    assert.match(controller, /access: accessResult/);
});
