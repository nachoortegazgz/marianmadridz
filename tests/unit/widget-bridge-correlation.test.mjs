import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";

globalThis.crypto ||= webcrypto;

const source = await readFile(new URL("../../src/public/widgetBridge.js", import.meta.url), "utf8");
const bridgeModule = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
const { createWidgetBridge, MESSAGE_TYPES } = bridgeModule;

for (const correlationField of ["messageId", "requestId"]) {
    test(`widget bridge accepts a non-READY message with ${correlationField} alone`, async () => {
        let receive;
        const outbound = [];
        const errors = [];
        const received = [];
        const widget = {
            onMessage(handler) { receive = handler; return () => {}; },
            postMessage(message) { outbound.push(message); },
        };
        const bridge = createWidgetBridge(widget, {
            component: "correlationTest",
            transport: "wix-html-component",
            requireBridgeId: true,
            requireNonce: true,
            allowSingleCorrelationId: true,
            onContextReady: async () => ({ status: "READY" }),
            onWidgetMessage: async (message) => { if (message.type === MESSAGE_TYPES.BOOK) received.push(message); },
            onError: (error) => errors.push(error.code),
        });
        const nonce = "a".repeat(64);
        receive({
            data: {
                type: MESSAGE_TYPES.READY,
                version: 1,
                payload: { nonce },
            },
        });
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(outbound.length, 1);
        assert.equal(outbound[0].type, MESSAGE_TYPES.CONTEXT);

        const correlationId = "service-test-1";
        receive({
            data: {
                type: MESSAGE_TYPES.BOOK,
                version: 1,
                payload: { nonce },
                bridgeId: bridge.bridgeId,
                [correlationField]: correlationId,
            },
        });
        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(errors, []);
        assert.equal(received.length, 1);
        assert.equal(received[0].type, MESSAGE_TYPES.BOOK);
        assert.equal(received[0].messageId, correlationId);
        assert.equal(received[0].requestId, correlationId);
        bridge.destroy();
    });
}
