/* Pure, deterministic semicolon-delimited CSV serializers. */
const INVOICE_COLUMNS = Object.freeze(["Fecha","NumeroFactura","TipoFactura","NIFEmisor","NombreEmisor","NIFDestinatario","NombreDestinatario","BaseImponible","TipoIVA","CuotaIVA","TipoIRPF","CuotaIRPF","TotalFactura","MedioCobro"]);
const Z_COLUMNS = Object.freeze(["Fecha","CierreNumero","CajaId","VentasBrutas","Descuentos","TotalIVA","Devoluciones","VentasNetas","TotalCobrado","EfectivoContado","TarjetaContada","BizumContado","DiferenciaEfectivo","Estado"]);
function cell(value) {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  return /[;"\r\n]/.test(raw) ? '"' + raw.replace(/"/g, '""') + '"' : raw;
}
function money(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError("CSV_AMOUNT_INVALID");
  return number.toFixed(2).replace(".", ",");
}
function rate(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError("CSV_RATE_INVALID");
  return (number <= 1 ? number * 100 : number).toFixed(2).replace(".", ",") + "%";
}
function serialize(columns, rows, map) {
  if (!Array.isArray(rows)) throw new TypeError("CSV_ROWS_INVALID");
  return [columns.join(";"), ...rows.map((row) => map(row).map(cell).join(";"))].join("\r\n") + "\r\n";
}
export function generateInvoiceRegisterCsv(rows) {
  return serialize(INVOICE_COLUMNS, rows, (r) => [
    r.fechaExpedicion || r.fecha || r.invoiceIssueDate, r.invoiceNumber || r.numSerieFactura,
    r.tipoFactura || r.invoiceType, r.issuerTaxId || r.nifEmisor, r.issuerLegalName || r.nombreEmisor,
    r.recipientTaxId || r.nifDestinatario, r.recipientLegalName || r.nombreDestinatario,
    money(r.taxableAmount ?? r.taxBase), r.taxRate ?? r.tipoImpositivo, money(r.taxAmount),
    rate(r.irpfWithholdingRate), money(r.irpfWithholdingAmount), money(r.totalAmount),
    r.paymentMethod || r.medioPago,
  ]);
}
export function selectMonthlyZClosures(rows, year, month) {
  if (!Array.isArray(rows) || !Number.isSafeInteger(year) || !Number.isSafeInteger(month) ||
      month < 1 || month > 12) {
    throw new Error("TPV_Z_EXPORT_PERIOD_INVALID");
  }
  const monthKey = String(year) + "-" + String(month).padStart(2, "0");
  const selected = rows.filter((record) =>
    record?.closed === true && String(record.operationDate || "").slice(0, 7) === monthKey
  );
  const sessions = new Set();
  for (const record of selected) {
    const sessionId = String(record.sessionId || "").trim();
    if (!sessionId || sessions.has(sessionId)) throw new Error("TPV_Z_EXPORT_DUPLICATE_CLOSURE");
    sessions.add(sessionId);
  }
  return selected.sort((left, right) => {
    const leftTime = new Date(left.generatedAt || left.operationDate || 0).getTime();
    const rightTime = new Date(right.generatedAt || right.operationDate || 0).getTime();
    return leftTime - rightTime || String(left.sessionId).localeCompare(String(right.sessionId));
  });
}

export function generateZClosuresCsv(rows) {
  return serialize(Z_COLUMNS, rows, (r) => {
    const t = r.totals || r;
    const minor = (v) => v === null || v === undefined ? null : Number(v) / 100;
    return [
      r.fecha || r.generatedAt || r.closedAt || r.operationDate || r.recordTimestamp, r.cierreNumero || r.closureNumber || r.reportId || r.sequenceNumber,
      r.cajaId || r.sessionId, money(minor(t.grossSalesMinor)),
      money(minor(t.discountsMinor)), money(minor(t.taxMinor)),
      money(minor(t.totalRefundsMinor)), money(minor(t.netSalesMinor)),
      money(minor(t.totalCollectedMinor)),
      money(minor(t.countedByPaymentMethodMinor?.EFECTIVO)),
      money(minor(t.countedByPaymentMethodMinor?.TARJETA)),
      money(minor(t.countedByPaymentMethodMinor?.BIZUM)),
      money(minor(t.differenceMinor)), r.estado || r.status,
    ];
  });
}
