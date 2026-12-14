import { EXTERNAL_INTEGRATION_READ_ONLY, RAW_SOURCE_CAPTURE_MODE } from "backend/internalConfig";
import { writeRawSourceEventCore } from "backend/exports/rawSourceWriterCore";

/**
 * Public domain boundary for RAW writes.
 * External delivery is blocked by the global read-only latch. An independent,
 * disabled-by-default synthetic QA gate may permit CMS-only reservation; adapters
 * cannot override either policy or turn capture permission into Graph permission.
 */
export async function writeRawSourceEvent(input, adapters = {}) {
    if (EXTERNAL_INTEGRATION_READ_ONLY) {
        if (RAW_SOURCE_CAPTURE_MODE !== "synthetic-qa" || input?.environment !== "synthetic-qa") {
            return { status: "NOT_QUEUED", eventId: input?.eventId || null,
                contentChecksum: null, errorCode: "RAW_WRITER_EXTERNAL_READ_ONLY" };
        }
        // CMS-only reservation; Graph and delivery receipts remain unreachable.
        return writeRawSourceEventCore(input, adapters, { captureOnly: true });
    }
    return writeRawSourceEventCore(input, adapters);
}
