import { RECORD_NATURE, stampRecordNature } from "backend/recordNature";

export function createTpvRecordMetadata({
    createdAt = new Date(),
    recordNature = RECORD_NATURE.OPERATIONAL,
} = {}) {
    const recordTimestamp = new Date(createdAt);
    if (!Number.isFinite(recordTimestamp.getTime())) {
        throw new Error("TPV_RECORD_TIMESTAMP_INVALID");
    }
    const metadata = { recordTimestamp };
    stampRecordNature(metadata, recordNature);
    return Object.freeze(metadata);
}
