import { response } from "wix-http-functions";
import { handleRawSourceReconcile } from "backend/exports/rawSourceReconcile";

export async function get_rawSourceReconcile(request) {
    const result = await handleRawSourceReconcile(request);
    return response({
        status: result.status,
        headers: result.headers,
        body: result.body,
    });
}
