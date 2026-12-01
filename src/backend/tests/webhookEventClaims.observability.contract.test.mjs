import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourceUrl = new URL("../webhookEventClaims.js", import.meta.url);

test("WEBHOOK-CLAIM-OBS-01 release transition failures are logged without replacing the handler error", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /import \{ logger \} from "backend\/logger";/);
    assert.match(source, /catch \(releaseError\) \{[\s\S]*?logger\.errorWithStack\(releaseError/);
    assert.match(source, /operation: "release_after_handler_failure"/);
    assert.match(source, /claimId: acquisition\.claim\?\._id/);
    assert.match(source, /claimVersion: acquisition\.claim\?\.version/);
    assert.match(source, /originalErrorCode: error\?\.code \|\| "HANDLER_FAILED"/);
    assert.match(source, /throw error;\s*\}\s*\}/);
    assert.doesNotMatch(source, /catch \(_\) \{\s*\/\/ The bounded lease remains/);
});
