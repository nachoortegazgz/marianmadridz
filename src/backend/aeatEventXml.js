/*
=============================================================================
MODULE: backend/aeatEventXml.js
RESPONSIBILITY: Build the AEAT NO VERI*FACTU RegistroEvento record using the
pinned EventosSIF.xsd and the AEAT event hash algorithm. The returned XML is
unsigned; it must pass through the isolated XAdES adapter before it is treated
as a complete RegistroEvento.
=============================================================================
*/
import { computeAeatEventoHash } from "./aeatHash.js";
import {
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
} from "./aeatSchemaRegistry.js";
import { hashSHA256 } from "./securityEngine.js";

const NS = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/EventosSIF.xsd";
const EVENT_TYPES = new Set(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "90"]);
const ANOMALY_TYPES = new Set([
    "01", "02", "03", "04", "05", "06", "07", "08", "09",
    "10", "11", "12", "13", "14", "15", "90",
]);

function _stableJson(value) {
    if (value === undefined) return "null";
    if (value instanceof Date) return JSON.stringify(value.toISOString());
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(_stableJson).join(",") + "]";
    return "{" + Object.keys(value).sort().map((key) =>
        JSON.stringify(key) + ":" + _stableJson(value[key])
    ).join(",") + "}";
}

function _assertKeys(value, allowed, field) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).some((key) => !allowed.includes(key))) {
        throw new TypeError("AEAT_EVENT_DATA_KEYS_INVALID:" + field);
    }
}

function _text(value, field, max = 120) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
        throw new TypeError("AEAT_EVENT_FIELD_INVALID:" + field);
    }
    return value.trim();
}

function _escape(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function _tag(name, value) {
    return "<sf:" + name + ">" + _escape(value) + "</sf:" + name + ">";
}

function _optionalTag(name, value) {
    return value === undefined || value === null || value === ""
        ? ""
        : _tag(name, value);
}

function _siNo(value, field) {
    if (value !== "S" && value !== "N") {
        throw new TypeError("AEAT_EVENT_FLAG_INVALID:" + field);
    }
    return value;
}

function _digits(value, field, maxDigits) {
    const text = String(value);
    if (!/^\d+$/.test(text) || text.length > maxDigits) {
        throw new TypeError("AEAT_EVENT_DIGITS_INVALID:" + field);
    }
    return text;
}

function _amount(value, field) {
    if (typeof value === "string" &&
        !/^[+-]?(?:0|[1-9]\d{0,11})(?:\.\d{0,2})?$/.test(value.trim())) {
        throw new TypeError("AEAT_EVENT_AMOUNT_INVALID:" + field);
    }
    const number = Number(value);
    if (!Number.isFinite(number) || Math.abs(number) >= 1e12) {
        throw new TypeError("AEAT_EVENT_AMOUNT_INVALID:" + field);
    }
    return number.toFixed(2);
}

function _date(value, field) {
    if (typeof value !== "string") {
        throw new TypeError("AEAT_EVENT_DATE_INVALID:" + field);
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const normalized = match ? match[3] + "-" + match[2] + "-" + match[1] : value;
    if (!/^\d{2}-\d{2}-\d{4}$/.test(normalized)) {
        throw new TypeError("AEAT_EVENT_DATE_INVALID:" + field);
    }
    const [day, month, year] = normalized.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
        throw new TypeError("AEAT_EVENT_DATE_INVALID:" + field);
    }
    return normalized;
}

function _dateTime(value, field) {
    if (value === null || value === undefined || value === "") {
        throw new TypeError("AEAT_EVENT_DATETIME_INVALID:" + field);
    }
    if (!(value instanceof Date) &&
        (typeof value !== "string" ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))) {
        throw new TypeError("AEAT_EVENT_DATETIME_INVALID:" + field);
    }
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) {
        throw new TypeError("AEAT_EVENT_DATETIME_INVALID:" + field);
    }
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Madrid",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    const get = (type) => parts.find((part) => part.type === type)?.value;
    const localAsUtc = Date.UTC(
        Number(get("year")),
        Number(get("month")) - 1,
        Number(get("day")),
        Number(get("hour")),
        Number(get("minute")),
        Number(get("second")),
    );
    const offsetMinutes = Math.round((localAsUtc - date.getTime()) / 60000);
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absolute = Math.abs(offsetMinutes);
    const offset = sign + String(Math.floor(absolute / 60)).padStart(2, "0") +
        ":" + String(absolute % 60).padStart(2, "0");
    return get("year") + "-" + get("month") + "-" + get("day") + "T" +
        get("hour") + ":" + get("minute") + ":" + get("second") + offset;
}

function _systemInfoXml(systemInfo) {
    if (!systemInfo || typeof systemInfo !== "object") {
        throw new TypeError("AEAT_EVENT_SYSTEM_INFO_REQUIRED");
    }
    const taxId = _text(systemInfo.taxId, "systemInfo.taxId", 20);
    const legalName = _text(systemInfo.legalName, "systemInfo.legalName", 120);
    const softwareName = systemInfo.softwareName
        ? _text(systemInfo.softwareName, "systemInfo.softwareName", 30)
        : null;
    for (const [key, value] of [
        ["soloVerifactu", systemInfo.soloVerifactu],
        ["multiOT", systemInfo.multiOT],
        ["multipleOT", systemInfo.multipleOT],
    ]) {
        if (value !== undefined && value !== null) _siNo(value, key);
    }
    const softwareId = _text(systemInfo.softwareId, "systemInfo.softwareId", 2);
    const version = _text(systemInfo.version, "systemInfo.version", 50);
    const installationNumber = _text(systemInfo.installationNumber, "systemInfo.installationNumber", 100);
    return [
        "<sf:SistemaInformatico>",
        _tag("NombreRazon", legalName),
        _tag("NIF", taxId),
        _optionalTag("NombreSistemaInformatico", softwareName),
        _tag("IdSistemaInformatico", softwareId),
        _tag("Version", version),
        _tag("NumeroInstalacion", installationNumber),
        _optionalTag("TipoUsoPosibleSoloVerifactu", systemInfo.soloVerifactu),
        _optionalTag("TipoUsoPosibleMultiOT", systemInfo.multiOT),
        _optionalTag("IndicadorMultiplesOT", systemInfo.multipleOT),
        "</sf:SistemaInformatico>",
    ].join("");
}

function _issuerXml(issuer) {
    return [
        "<sf:ObligadoEmision>",
        _tag("NombreRazon", _text(issuer?.legalName, "issuer.legalName", 120)),
        _tag("NIF", _text(issuer?.taxId, "issuer.taxId", 20)),
        "</sf:ObligadoEmision>",
    ].join("");
}

function _invoiceIdXml(value, withHash = false) {
    if (!value || typeof value !== "object") {
        throw new TypeError("AEAT_EVENT_INVOICE_REFERENCE_REQUIRED");
    }
    _assertKeys(value, ["issuerTaxId", "invoiceNumber", "issueDate", "hash"], "invoiceReference");
    return [
        "<sf:" + (withHash ? "RegistroFacturacionInicialPeriodo" : "RegistroFacturacionAnomalo") + ">",
        _tag("IDEmisorFactura", _text(value.issuerTaxId, "invoice.issuerTaxId", 20)),
        _tag("NumSerieFactura", _text(value.invoiceNumber, "invoice.invoiceNumber", 60)),
        _tag("FechaExpedicionFactura", _date(value.issueDate, "invoice.issueDate")),
        withHash ? _tag("Huella", _text(value.hash, "invoice.hash", 64)) : "",
        "</sf:" + (withHash ? "RegistroFacturacionInicialPeriodo" : "RegistroFacturacionAnomalo") + ">",
    ].join("");
}

function _invoicePeriodXml(name, value) {
    if (!value || typeof value !== "object") {
        throw new TypeError("AEAT_EVENT_INVOICE_REFERENCE_REQUIRED:" + name);
    }
    _assertKeys(value, ["issuerTaxId", "invoiceNumber", "issueDate", "hash"], name);
    return [
        "<sf:" + name + ">",
        _tag("IDEmisorFactura", _text(value.issuerTaxId, name + ".issuerTaxId", 20)),
        _tag("NumSerieFactura", _text(value.invoiceNumber, name + ".invoiceNumber", 60)),
        _tag("FechaExpedicionFactura", _date(value.issueDate, name + ".issueDate")),
        _tag("Huella", _text(value.hash, name + ".hash", 64)),
        "</sf:" + name + ">",
    ].join("");
}

function _eventReferenceXml(name, value) {
    if (!value || typeof value !== "object") {
        throw new TypeError("AEAT_EVENT_REFERENCE_REQUIRED:" + name);
    }
    _assertKeys(value, ["eventType", "generatedAt", "eventHash"], name);
    return [
        "<sf:" + name + ">",
        _tag("TipoEvento", _eventType(value.eventType)),
        _tag("FechaHoraHusoEvento", _dateTime(value.generatedAt, name + ".generatedAt")),
        _tag("HuellaEvento", _text(value.eventHash, name + ".eventHash", 64)),
        "</sf:" + name + ">",
    ].join("");
}

function _eventType(value) {
    const type = _text(value, "eventType", 2);
    if (!EVENT_TYPES.has(type)) {
        throw new TypeError("AEAT_EVENT_TYPE_INVALID");
    }
    return type;
}

function _anomalyType(value) {
    const type = _text(value, "tipoAnomalia", 2);
    if (!ANOMALY_TYPES.has(type)) {
        throw new TypeError("AEAT_EVENT_ANOMALY_TYPE_INVALID");
    }
    return type;
}

function _eventDataXml(eventType, data) {
    const required = (object, keys, field) => {
        if (!object || typeof object !== "object" || Array.isArray(object) ||
            keys.some((key) => object[key] === undefined || object[key] === null)) {
            throw new TypeError("AEAT_EVENT_DATA_INVALID:" + field);
        }
    };
    const flag = (key) => _tag(key, _siNo(data[key], key));
    const count = (key, digits, xmlName = key) => data[key] === undefined || data[key] === null
        ? ""
        : _tag(xmlName, _digits(data[key], key, digits));
    const pairs = (prefix, maxDigits) => [
        flag("RealizadoProcesoSobreIntegridadHuellas" + prefix),
        count("NumeroDeRegistros" + prefix + "ProcesadosSobreIntegridadHuellas", maxDigits),
        flag("RealizadoProcesoSobreIntegridadFirmas" + prefix),
        count("NumeroDeRegistros" + prefix + "ProcesadosSobreIntegridadFirmas", maxDigits),
        flag("RealizadoProcesoSobreTrazabilidadCadena" + prefix),
        count("NumeroDeRegistros" + prefix + "ProcesadosSobreTrazabilidadCadena", maxDigits),
        flag("RealizadoProcesoSobreTrazabilidadFechas" + prefix),
        count("NumeroDeRegistros" + prefix + "ProcesadosSobreTrazabilidadFechas", maxDigits),
    ].join("");

    if (["01", "02", "07", "90"].includes(eventType)) {
        if (data !== undefined && data !== null) {
            throw new TypeError("AEAT_EVENT_DATA_NOT_ALLOWED");
        }
        return "";
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new TypeError("AEAT_EVENT_DATA_REQUIRED");
    }

    let name;
    let body;
    if (eventType === "03") {
        _assertKeys(data, [
            "realizadoProcesoSobreIntegridadHuellasRegFacturacion",
            "numeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas",
            "realizadoProcesoSobreIntegridadFirmasRegFacturacion",
            "numeroDeRegistrosFacturacionProcesadosSobreIntegridadFirmas",
            "realizadoProcesoSobreTrazabilidadCadenaRegFacturacion",
            "numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadCadena",
            "realizadoProcesoSobreTrazabilidadFechasRegFacturacion",
            "numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadFechas",
        ], eventType);
        name = "LanzamientoProcesoDeteccionAnomaliasRegFacturacion";
        required(data, [
            "realizadoProcesoSobreIntegridadHuellasRegFacturacion",
            "realizadoProcesoSobreIntegridadFirmasRegFacturacion",
            "realizadoProcesoSobreTrazabilidadCadenaRegFacturacion",
            "realizadoProcesoSobreTrazabilidadFechasRegFacturacion",
        ], eventType);
        body = [
            _tag("RealizadoProcesoSobreIntegridadHuellasRegFacturacion", _siNo(data.realizadoProcesoSobreIntegridadHuellasRegFacturacion, "integridadHuellas")),
            count("numeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas", 7, "NumeroDeRegistrosFacturacionProcesadosSobreIntegridadHuellas"),
            _tag("RealizadoProcesoSobreIntegridadFirmasRegFacturacion", _siNo(data.realizadoProcesoSobreIntegridadFirmasRegFacturacion, "integridadFirmas")),
            count("numeroDeRegistrosFacturacionProcesadosSobreIntegridadFirmas", 7, "NumeroDeRegistrosFacturacionProcesadosSobreIntegridadFirmas"),
            _tag("RealizadoProcesoSobreTrazabilidadCadenaRegFacturacion", _siNo(data.realizadoProcesoSobreTrazabilidadCadenaRegFacturacion, "trazabilidadCadena")),
            count("numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadCadena", 7, "NumeroDeRegistrosFacturacionProcesadosSobreTrazabilidadCadena"),
            _tag("RealizadoProcesoSobreTrazabilidadFechasRegFacturacion", _siNo(data.realizadoProcesoSobreTrazabilidadFechasRegFacturacion, "trazabilidadFechas")),
            count("numeroDeRegistrosFacturacionProcesadosSobreTrazabilidadFechas", 7, "NumeroDeRegistrosFacturacionProcesadosSobreTrazabilidadFechas"),
        ].join("");
    } else if (eventType === "04") {
        _assertKeys(data, ["tipoAnomalia", "otrosDatosAnomalia", "registroFacturacionAnomalo"], eventType);
        if (data.registroFacturacionAnomalo) {
            _assertKeys(data.registroFacturacionAnomalo, ["issuerTaxId", "invoiceNumber", "issueDate"], "registroFacturacionAnomalo");
        }
        name = "DeteccionAnomaliasRegFacturacion";
        required(data, ["tipoAnomalia"], eventType);
        body = _tag("TipoAnomalia", _anomalyType(data.tipoAnomalia)) +
            _optionalTag("OtrosDatosAnomalia", data.otrosDatosAnomalia
                ? _text(data.otrosDatosAnomalia, "otrosDatosAnomalia", 100)
                : null) +
            (data.registroFacturacionAnomalo
                ? [
                    "<sf:RegistroFacturacionAnomalo>",
                    _tag("IDEmisorFactura", _text(data.registroFacturacionAnomalo.issuerTaxId, "invoice.issuerTaxId", 20)),
                    _tag("NumSerieFactura", _text(data.registroFacturacionAnomalo.invoiceNumber, "invoice.invoiceNumber", 60)),
                    _tag("FechaExpedicionFactura", _date(data.registroFacturacionAnomalo.issueDate, "invoice.issueDate")),
                    "</sf:RegistroFacturacionAnomalo>",
                ].join("")
                : "");
    } else if (eventType === "05") {
        _assertKeys(data, [
            "realizadoProcesoSobreIntegridadHuellasRegEvento",
            "numeroDeRegistrosEventoProcesadosSobreIntegridadHuellas",
            "realizadoProcesoSobreIntegridadFirmasRegEvento",
            "numeroDeRegistrosEventoProcesadosSobreIntegridadFirmas",
            "realizadoProcesoSobreTrazabilidadCadenaRegEvento",
            "numeroDeRegistrosEventoProcesadosSobreTrazabilidadCadena",
            "realizadoProcesoSobreTrazabilidadFechasRegEvento",
            "numeroDeRegistrosEventoProcesadosSobreTrazabilidadFechas",
        ], eventType);
        name = "LanzamientoProcesoDeteccionAnomaliasRegEvento";
        required(data, [
            "realizadoProcesoSobreIntegridadHuellasRegEvento",
            "realizadoProcesoSobreIntegridadFirmasRegEvento",
            "realizadoProcesoSobreTrazabilidadCadenaRegEvento",
            "realizadoProcesoSobreTrazabilidadFechasRegEvento",
        ], eventType);
        body = [
            _tag("RealizadoProcesoSobreIntegridadHuellasRegEvento", _siNo(data.realizadoProcesoSobreIntegridadHuellasRegEvento, "integridadHuellas")),
            count("numeroDeRegistrosEventoProcesadosSobreIntegridadHuellas", 5, "NumeroDeRegistrosEventoProcesadosSobreIntegridadHuellas"),
            _tag("RealizadoProcesoSobreIntegridadFirmasRegEvento", _siNo(data.realizadoProcesoSobreIntegridadFirmasRegEvento, "integridadFirmas")),
            count("numeroDeRegistrosEventoProcesadosSobreIntegridadFirmas", 5, "NumeroDeRegistrosEventoProcesadosSobreIntegridadFirmas"),
            _tag("RealizadoProcesoSobreTrazabilidadCadenaRegEvento", _siNo(data.realizadoProcesoSobreTrazabilidadCadenaRegEvento, "trazabilidadCadena")),
            count("numeroDeRegistrosEventoProcesadosSobreTrazabilidadCadena", 5, "NumeroDeRegistrosEventoProcesadosSobreTrazabilidadCadena"),
            _tag("RealizadoProcesoSobreTrazabilidadFechasRegEvento", _siNo(data.realizadoProcesoSobreTrazabilidadFechasRegEvento, "trazabilidadFechas")),
            count("numeroDeRegistrosEventoProcesadosSobreTrazabilidadFechas", 5, "NumeroDeRegistrosEventoProcesadosSobreTrazabilidadFechas"),
        ].join("");
    } else if (eventType === "06") {
        _assertKeys(data, ["tipoAnomalia", "otrosDatosAnomalia", "regEventoAnomalo"], eventType);
        if (data.regEventoAnomalo) {
            _assertKeys(data.regEventoAnomalo, ["eventType", "generatedAt", "eventHash"], "regEventoAnomalo");
        }
        name = "DeteccionAnomaliasRegEvento";
        required(data, ["tipoAnomalia"], eventType);
        body = _tag("TipoAnomalia", _anomalyType(data.tipoAnomalia)) +
            _optionalTag("OtrosDatosAnomalia", data.otrosDatosAnomalia
                ? _text(data.otrosDatosAnomalia, "otrosDatosAnomalia", 100)
                : null) +
            (data.regEventoAnomalo
                ? [
                    "<sf:RegEventoAnomalo>",
                    _tag("TipoEvento", _eventType(data.regEventoAnomalo.eventType)),
                    _tag("FechaHoraHusoEvento", _dateTime(data.regEventoAnomalo.generatedAt, "regEvento.generatedAt")),
                    _tag("HuellaEvento", _text(data.regEventoAnomalo.eventHash, "regEvento.eventHash", 64)),
                    "</sf:RegEventoAnomalo>",
                ].join("")
                : "");
    } else if (eventType === "08") {
        _assertKeys(data, [
            "startAt", "endAt", "initialInvoice", "finalInvoice",
            "numberOfAltaRecords", "sumTaxQuota", "sumTotalAmount",
            "numberOfAnulacionRecords", "recordsNoLongerRetained",
        ], eventType);
        name = "ExportacionRegFacturacionPeriodo";
        required(data, [
            "startAt", "endAt", "initialInvoice", "finalInvoice",
            "numberOfAltaRecords", "sumTaxQuota", "sumTotalAmount",
            "numberOfAnulacionRecords", "recordsNoLongerRetained",
        ], eventType);
        body = [
            _tag("FechaHoraHusoInicioPeriodoExport", _dateTime(data.startAt, "startAt")),
            _tag("FechaHoraHusoFinPeriodoExport", _dateTime(data.endAt, "endAt")),
            _invoicePeriodXml("RegistroFacturacionInicialPeriodo", data.initialInvoice),
            _invoicePeriodXml("RegistroFacturacionFinalPeriodo", data.finalInvoice),
            _tag("NumeroDeRegistrosFacturacionAltaExportados", _digits(data.numberOfAltaRecords, "numberOfAltaRecords", 9)),
            _tag("SumaCuotaTotalAlta", _amount(data.sumTaxQuota, "sumTaxQuota")),
            _tag("SumaImporteTotalAlta", _amount(data.sumTotalAmount, "sumTotalAmount")),
            _tag("NumeroDeRegistrosFacturacionAnulacionExportados", _digits(data.numberOfAnulacionRecords, "numberOfAnulacionRecords", 9)),
            _tag("RegistrosFacturacionExportadosDejanDeConservarse", _siNo(data.recordsNoLongerRetained, "recordsNoLongerRetained")),
        ].join("");
    } else if (eventType === "09") {
        _assertKeys(data, [
            "startAt", "endAt", "initialEvent", "finalEvent",
            "numberOfEvents", "eventsNoLongerRetained",
        ], eventType);
        name = "ExportacionRegEventoPeriodo";
        required(data, [
            "startAt", "endAt", "initialEvent", "finalEvent",
            "numberOfEvents", "eventsNoLongerRetained",
        ], eventType);
        body = [
            _tag("FechaHoraHusoInicioPeriodoExport", _dateTime(data.startAt, "startAt")),
            _tag("FechaHoraHusoFinPeriodoExport", _dateTime(data.endAt, "endAt")),
            _eventReferenceXml("RegistroEventoInicialPeriodo", data.initialEvent),
            _eventReferenceXml("RegistroEventoFinalPeriodo", data.finalEvent),
            _tag("NumeroDeRegEventoExportados", _digits(data.numberOfEvents, "numberOfEvents", 7)),
            _tag("RegEventoExportadosDejanDeConservarse", _siNo(data.eventsNoLongerRetained, "eventsNoLongerRetained")),
        ].join("");
    } else if (eventType === "10") {
        _assertKeys(data, [
            "eventTypeSummary", "initialInvoice", "finalInvoice",
            "numberOfAltaRecords", "sumTaxQuota", "sumTotalAmount",
            "numberOfAnulacionRecords",
        ], eventType);
        name = "ResumenEventos";
        required(data, [
            "eventTypeSummary", "numberOfAltaRecords",
            "sumTaxQuota", "sumTotalAmount", "numberOfAnulacionRecords",
        ], eventType);
        if (!Array.isArray(data.eventTypeSummary) || data.eventTypeSummary.length < 1 ||
            data.eventTypeSummary.length > 20) {
            throw new TypeError("AEAT_EVENT_SUMMARY_TYPES_INVALID");
        }
        body = data.eventTypeSummary.map((item) => [
            "<sf:TipoEvento>",
            _tag("TipoEvento", _eventType(item.eventType)),
            _tag("NumeroDeEventos", _digits(item.numberOfEvents, "numberOfEvents", 4)),
            "</sf:TipoEvento>",
        ].join("")).join("") +
            (data.initialInvoice ? _invoicePeriodXml("RegistroFacturacionInicialPeriodo", data.initialInvoice) : "") +
            (data.finalInvoice ? _invoicePeriodXml("RegistroFacturacionFinalPeriodo", data.finalInvoice) : "") +
            _tag("NumeroDeRegistrosFacturacionAltaGenerados", _digits(data.numberOfAltaRecords, "numberOfAltaRecords", 6)) +
            _tag("SumaCuotaTotalAlta", _amount(data.sumTaxQuota, "sumTaxQuota")) +
            _tag("SumaImporteTotalAlta", _amount(data.sumTotalAmount, "sumTotalAmount")) +
            _tag("NumeroDeRegistrosFacturacionAnulacionGenerados", _digits(data.numberOfAnulacionRecords, "numberOfAnulacionRecords", 6));
    } else {
        throw new TypeError("AEAT_EVENT_TYPE_NOT_IMPLEMENTED");
    }
    return "<sf:DatosPropiosEvento><sf:" + name + ">" + body +
        "</sf:" + name + "></sf:DatosPropiosEvento>";
}

function _chainXml(chain, eventType) {
    if (chain.isFirstEvent === true) {
        if (chain.previousEvent) {
            throw new TypeError("AEAT_EVENT_FIRST_CHAIN_HAS_PREVIOUS");
        }
        return "<sf:Encadenamiento><sf:PrimerEvento>S</sf:PrimerEvento></sf:Encadenamiento>";
    }
    const previous = chain.previousEvent;
    if (!previous || !EVENT_TYPES.has(previous.eventType) ||
        !previous.generatedAt || !previous.eventHash ||
        String(previous.eventHash).toUpperCase() === String(chain.currentEventHash || "").toUpperCase()) {
        throw new TypeError("AEAT_EVENT_PREVIOUS_REQUIRED");
    }
    return [
        "<sf:Encadenamiento><sf:EventoAnterior>",
        _tag("TipoEvento", previous.eventType),
        _tag("FechaHoraHusoGenEvento", _dateTime(previous.generatedAt, "previousEvent.generatedAt")),
        _tag("HuellaEvento", _text(previous.eventHash, "previousEvent.eventHash", 64)),
        "</sf:EventoAnterior></sf:Encadenamiento>",
    ].join("");
}

export async function buildAeatRegistroEvento({
    mode,
    environment,
    issuer,
    systemInfo,
    generatedAt,
    eventType,
    eventData,
    otherEventData,
    aeatChain,
    sourceEvent,
    eventDecision,
} = {}) {
    if (mode !== "NO_VERIFACTU") {
        throw new TypeError("AEAT_EVENT_MODE_NO_VERIFACTU_REQUIRED");
    }
    if (!["QA", "PRODUCTION"].includes(environment)) {
        throw new TypeError("AEAT_EVENT_ENVIRONMENT_INVALID");
    }
    if (!sourceEvent?._id || !sourceEvent?.hash ||
        !/^[A-F0-9]{64}$/i.test(String(sourceEvent.hash)) ||
        !sourceEvent?.payload || typeof sourceEvent.payload !== "object") {
        throw new TypeError("AEAT_EVENT_SOURCE_REQUIRED");
    }
    if (!eventDecision || eventDecision.status !== "APPROVED" ||
        eventDecision.sourceEventId !== sourceEvent._id ||
        String(eventDecision.sourceEventHash || "").toUpperCase() !== String(sourceEvent.hash).toUpperCase() ||
        eventDecision.environment !== environment ||
        eventDecision.mode !== mode ||
        eventDecision.decisionType !== "EVENT") {
        throw new TypeError("AEAT_EVENT_DECISION_INVALID");
    }
    _text(eventDecision.decisionId, "eventDecision.decisionId", 128);
    _text(eventDecision.approvedBy, "eventDecision.approvedBy", 128);
    _dateTime(eventDecision.approvedAt, "eventDecision.approvedAt");
    const normalizedType = _eventType(eventType || eventDecision.eventType);
    if (eventDecision.eventType !== normalizedType) {
        throw new TypeError("AEAT_EVENT_DECISION_TYPE_MISMATCH");
    }
    if (environment === "PRODUCTION" &&
        (sourceEvent.isPruebaRecord === true ||
            String(sourceEvent._id).startsWith("PRUEBA-") ||
            sourceEvent.recordSource === "SYNTHETIC_TEST")) {
        throw new TypeError("AEAT_EVENT_SYNTHETIC_RECORD_BLOCKED");
    }
    if (!aeatChain || aeatChain.environment !== environment ||
        aeatChain.sourceEventId !== sourceEvent._id ||
        String(aeatChain.sourceEventHash || "").toUpperCase() !== String(sourceEvent.hash).toUpperCase() ||
        !Number.isSafeInteger(aeatChain.sequenceNumber) || aeatChain.sequenceNumber < 1) {
        throw new TypeError("AEAT_EVENT_CHAIN_INVALID");
    }

    const normalizedGeneratedAt = _dateTime(eventDecision.generatedAt, "eventDecision.generatedAt");
    if (generatedAt !== undefined &&
        _dateTime(generatedAt, "generatedAt") !== normalizedGeneratedAt) {
        throw new TypeError("AEAT_EVENT_GENERATION_TIMESTAMP_NOT_APPROVED");
    }
    const normalizedSystemInfo = {
        legalName: _text(systemInfo?.legalName, "systemInfo.legalName", 120),
        taxId: _text(systemInfo?.taxId, "systemInfo.taxId", 20),
        softwareName: systemInfo.softwareName,
        softwareId: _text(systemInfo.softwareId, "systemInfo.softwareId", 2),
        version: _text(systemInfo.version, "systemInfo.version", 50),
        installationNumber: _text(systemInfo.installationNumber, "systemInfo.installationNumber", 100),
        soloVerifactu: systemInfo.soloVerifactu,
        multiOT: systemInfo.multiOT,
        multipleOT: systemInfo.multipleOT,
    };
    if (normalizedSystemInfo.soloVerifactu !== undefined &&
        normalizedSystemInfo.soloVerifactu !== null &&
        normalizedSystemInfo.soloVerifactu !== "N") {
        throw new TypeError("AEAT_EVENT_NO_VERIFACTU_SYSTEM_FLAG_INVALID");
    }
    const normalizedIssuer = {
        legalName: _text(issuer?.legalName, "issuer.legalName", 120),
        taxId: _text(issuer?.taxId, "issuer.taxId", 20),
    };
    const previousEventHash = aeatChain.isFirstEvent ? null : aeatChain.previousEvent?.eventHash;
    const eventHash = computeAeatEventoHash({
        systemInfoNif: normalizedSystemInfo.taxId,
        softwareId: normalizedSystemInfo.softwareId,
        softwareVersion: normalizedSystemInfo.version,
        installationNumber: normalizedSystemInfo.installationNumber,
        issuerTaxId: normalizedIssuer.taxId,
        eventType: normalizedType,
        previousEventHash,
        isFirstEvent: aeatChain.isFirstEvent === true,
        generatedAt: normalizedGeneratedAt,
    });
    const approvedEventData = eventDecision.eventData;
    const approvedOtherEventData = eventDecision.otherEventData;
    if (eventData !== undefined && _stableJson(eventData) !== _stableJson(approvedEventData)) {
        throw new TypeError("AEAT_EVENT_DATA_NOT_APPROVED");
    }
    if (otherEventData !== undefined && otherEventData !== approvedOtherEventData) {
        throw new TypeError("AEAT_EVENT_OTHER_DATA_NOT_APPROVED");
    }
    const dataXml = _eventDataXml(normalizedType, approvedEventData);
    const normalizedOtherEventData = approvedOtherEventData
        ? _text(approvedOtherEventData, "otherEventData", 100)
        : null;
    const otherXml = _optionalTag("OtrosDatosEvento", normalizedOtherEventData);
    if (["07", "90"].includes(normalizedType) && !otherXml) {
        throw new TypeError("AEAT_EVENT_OTHER_DATA_REQUIRED");
    }
    const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sf:RegistroEvento xmlns:sf="' + NS + '" xmlns:ds="http://www.w3.org/2000/09/xmldsig#">',
        _tag("IDVersion", "1.0"),
        "<sf:Evento>",
        _systemInfoXml(normalizedSystemInfo),
        _issuerXml(normalizedIssuer),
        _tag("FechaHoraHusoGenEvento", normalizedGeneratedAt),
        _tag("TipoEvento", normalizedType),
        dataXml,
        otherXml,
        _chainXml({ ...aeatChain, currentEventHash: eventHash }, normalizedType),
        _tag("TipoHuella", "01"),
        _tag("HuellaEvento", eventHash),
        "</sf:Evento>",
        "</sf:RegistroEvento>",
    ].join("");
    const [xmlSha256, sourcePayloadSha256] = await Promise.all([
        hashSHA256(xml),
        hashSHA256(_stableJson(sourceEvent.payload)),
    ]);
    return Object.freeze({
        mode,
        environment,
        recordType: "RegistroEvento",
        schemaKey: "REGISTRO_EVENTO",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        xml,
        xmlSha256,
        recordHash: eventHash,
        eventHash,
        eventType: normalizedType,
        sourceItemId: sourceEvent._id,
        sourceItemHash: sourceEvent.hash,
        sourcePayloadSha256,
        decisionId: eventDecision.decisionId,
        decisionType: "EVENT",
        aeatSequenceNumber: aeatChain.sequenceNumber,
        aeatChainVersion: aeatChain.chainVersion,
        signatureRequired: true,
    });
}
