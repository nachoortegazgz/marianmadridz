import { Permissions, webMethod } from "wix-web-module";
import { requireTpvMarianManager } from "backend/security";
import { CONSISTENCY, queryItems } from "backend/dataAccess";
import {
    EXECUTION_TRACE_COLLECTION,
    projectExecutionTrace,
    validateExecutionId,
} from "backend/executionTraceCore";

const COLLECTION = EXECUTION_TRACE_COLLECTION;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

export const readExecutionTraces = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        await requireTpvMarianManager();
        const executionId = validateExecutionId(input.executionId);
        const pageLimit = 100;
        const maxPages = 100;
        const items = [];
        let page = await queryItems({
            dataCollectionId: COLLECTION,
            filter: { executionId: { $eq: executionId } },
            sort: [{ fieldName: "scenarioId", order: "ASC" }],
            limit: pageLimit,
            offset: 0,
            consistency: CONSISTENCY.STRONG,
        });
        let pageCount = 1;
        if (!Array.isArray(page?.items)) fail("EXECUTION_TRACE_READ_RESPONSE_INVALID");
        items.push(...page.items);
        while (page.hasNext) {
            if (pageCount >= maxPages || typeof page.next !== "function") {
                fail("EXECUTION_TRACE_READ_PAGE_LIMIT_EXCEEDED");
            }
            page = await page.next();
            pageCount++;
            if (!Array.isArray(page?.items)) fail("EXECUTION_TRACE_READ_RESPONSE_INVALID");
            items.push(...page.items);
        }
        const traces = items.map(projectExecutionTrace).filter(Boolean);
        const unverifiedCount = items.filter((item) => item?.recordNature === "LEGACY_UNVERIFIED").length;
        return { status: "OK", executionId, count: traces.length, unverifiedCount, traces };
    }
);
