import { writeRawSourceEventCore } from "backend/exports/rawSourceWriterCore";

/** Native Wix source events are captured locally under the synthetic-QA label. */
export async function writeRawSourceEvent(input, adapters = {}) {
    return writeRawSourceEventCore(
        { ...input, environment: "synthetic-qa" },
        adapters
    );
}
