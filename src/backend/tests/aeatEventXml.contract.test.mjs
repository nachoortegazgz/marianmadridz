import test from "node:test";
import assert from "node:assert/strict";

import { buildAeatRegistroEvento } from "../aeatEventXml.js";

const sourceEvent = {
    _id: "control-event-qa-001",
    hash: "a".repeat(64),
    payload: {
        action: "NO_VERIFACTU_START",
        recordedAt: "2026-12-08T03:00:00+01:00",
    },
};
const systemInfo = {
    legalName: "MARIANMADRID QA",
    taxId: "89890001K",
    softwareName: "MARIANMADRID",
    softwareId: "MM",
    version: "1.0.0",
    installationNumber: "INST-QA-001",
    soloVerifactu: "N",
    multiOT: "N",
    multipleOT: "N",
};
const issuer = { legalName: "MARIANMADRID QA", taxId: "89890001K" };
const eventDecision = (eventType, eventData, otherEventData) => ({
    decisionId: "event-decision-qa-001",
    decisionType: "EVENT",
    status: "APPROVED",
    sourceEventId: sourceEvent._id,
    sourceEventHash: sourceEvent.hash,
    eventType,
    eventData,
    otherEventData,
    generatedAt: "2026-12-08T03:00:00+01:00",
    approvedBy: "QA-APPROVER",
    approvedAt: "2026-12-08T03:01:00+01:00",
    environment: "QA",
    mode: "NO_VERIFACTU",
});
const chain = {
    environment: "QA",
    sourceEventId: sourceEvent._id,
    sourceEventHash: sourceEvent.hash,
    chainVersion: "AEAT-EVENT-1.0",
    sequenceNumber: 1,
    isFirstEvent: true,
    previousEvent: null,
};

test("AEAT-EVENT-01 builds first NO-VERIFACTU start event with official event hash", async () => {
    const result = await buildAeatRegistroEvento({
        mode: "NO_VERIFACTU",
        environment: "QA",
        issuer,
        systemInfo,
        eventType: "01",
        eventDecision: eventDecision("01"),
        sourceEvent,
        aeatChain: chain,
    });
    assert.equal(result.recordType, "RegistroEvento");
    assert.equal(result.schemaKey, "REGISTRO_EVENTO");
    assert.equal(result.signatureRequired, true);
    assert.equal(result.eventHash, result.recordHash);
    assert.match(result.xml, /<sf:RegistroEvento/);
    assert.match(result.xml, /<sf:IDVersion>1\.0<\/sf:IDVersion>/);
    assert.match(result.xml, /<sf:TipoEvento>01<\/sf:TipoEvento>/);
    assert.match(result.xml, /<sf:PrimerEvento>S<\/sf:PrimerEvento>/);
    assert.doesNotMatch(result.xml, /<ds:Signature/);
});

test("AEAT-EVENT-02 serializes official anomaly-audit event type 03", async () => {
    const data = {
        realizadoProcesoSobreIntegridadHuellasRegFacturacion: "S",
        numeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas: 120,
        realizadoProcesoSobreIntegridadFirmasRegFacturacion: "S",
        numeroDeRegistrosFacturacionProcesadosSobreIntegridadFirmas: 120,
        realizadoProcesoSobreTrazabilidadCadenaRegFacturacion: "S",
        numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadCadena: 120,
        realizadoProcesoSobreTrazabilidadFechasRegFacturacion: "S",
        numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadFechas: 120,
    };
    const result = await buildAeatRegistroEvento({
        mode: "NO_VERIFACTU",
        environment: "QA",
        issuer,
        systemInfo,
        eventType: "03",
        eventDecision: eventDecision("03", data),
        sourceEvent,
        aeatChain: chain,
    });
    assert.match(result.xml, /<sf:LanzamientoProcesoDeteccionAnomaliasRegFacturacion>/);
    assert.match(result.xml, /<sf:NumeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas>120<\/sf:NumeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas>/);
});

test("AEAT-EVENT-02B serializes event type 05 audit counters with official XSD element names", async () => {
    const data = {
        realizadoProcesoSobreIntegridadHuellasRegEvento: "S",
        numeroDeRegistrosEventoProcesadosSobreIntegridadHuellas: 42,
        realizadoProcesoSobreIntegridadFirmasRegEvento: "S",
        numeroDeRegistrosEventoProcesadosSobreIntegridadFirmas: 42,
        realizadoProcesoSobreTrazabilidadCadenaRegEvento: "S",
        numeroDeRegistrosEventoProcesadosSobreTrazabilidadCadena: 42,
        realizadoProcesoSobreTrazabilidadFechasRegEvento: "S",
        numeroDeRegistrosEventoProcesadosSobreTrazabilidadFechas: 42,
    };
    const result = await buildAeatRegistroEvento({
        mode: "NO_VERIFACTU",
        environment: "QA",
        issuer,
        systemInfo,
        eventType: "05",
        eventDecision: eventDecision("05", data),
        sourceEvent,
        aeatChain: chain,
    });
    assert.match(result.xml, /<sf:NumeroDeRegistrosEventoProcesadosSobreIntegridadHuellas>42<\\/sf:NumeroDeRegistrosEventoProcesadosSobreIntegridadHuellas>/);
    assert.doesNotMatch(result.xml, /<sf:numeroDeRegistrosEvento/);
});

test("AEAT-EVENT-03 supports event type 90 only with approved other-event data", async () => {
    const result = await buildAeatRegistroEvento({
        mode: "NO_VERIFACTU",
        environment: "QA",
        issuer,
        systemInfo,
        eventType: "90",
        eventDecision: eventDecision("90", undefined, "Evento voluntario de QA"),
        sourceEvent,
        aeatChain: chain,
    });
    assert.match(result.xml, /<sf:OtrosDatosEvento>Evento voluntario de QA<\/sf:OtrosDatosEvento>/);
});

test("AEAT-EVENT-04 rejects event payload mutation, invalid mode and source mismatch", async () => {
    await assert.rejects(
        () => buildAeatRegistroEvento({
            mode: "VERIFACTU",
            environment: "QA",
            issuer,
            systemInfo,
            eventType: "01",
            eventDecision: eventDecision("01"),
            sourceEvent,
            aeatChain: chain,
        }),
        /AEAT_EVENT_MODE_NO_VERIFACTU_REQUIRED/,
    );
    await assert.rejects(
        () => buildAeatRegistroEvento({
            mode: "NO_VERIFACTU",
            environment: "QA",
            issuer,
            systemInfo,
            eventType: "03",
            eventData: { realizadoProcesoSobreIntegridadHuellasRegFacturacion: "N" },
            eventDecision: eventDecision("03", {
                realizadoProcesoSobreIntegridadHuellasRegFacturacion: "S",
                realizadoProcesoSobreIntegridadFirmasRegFacturacion: "S",
                realizadoProcesoSobreTrazabilidadCadenaRegFacturacion: "S",
                realizadoProcesoSobreTrazabilidadFechasRegFacturacion: "S",
            }),
            sourceEvent,
            aeatChain: chain,
        }),
        /AEAT_EVENT_DATA_NOT_APPROVED/,
    );
    await assert.rejects(
        () => buildAeatRegistroEvento({
            mode: "NO_VERIFACTU",
            environment: "QA",
            issuer,
            systemInfo,
            eventType: "01",
            eventDecision: { ...eventDecision("01"), sourceEventHash: "b".repeat(64) },
            sourceEvent,
            aeatChain: chain,
        }),
        /AEAT_EVENT_DECISION_INVALID/,
    );
});

test("AEAT-EVENT-05 requires explicit previous-event linkage after first event", async () => {
    const previousEvent = {
        eventType: "01",
        generatedAt: "2026-12-08T03:00:00+01:00",
        eventHash: "f".repeat(64),
    };
    const result = await buildAeatRegistroEvento({
        mode: "NO_VERIFACTU",
        environment: "QA",
        issuer,
        systemInfo,
        eventType: "02",
        eventDecision: eventDecision("02"),
        sourceEvent,
        aeatChain: {
            ...chain,
            sequenceNumber: 2,
            isFirstEvent: false,
            previousEvent,
        },
    });
    assert.match(result.xml, /<sf:EventoAnterior>/);
    assert.match(result.xml, /<sf:HuellaEvento>ffffffff/);
});
