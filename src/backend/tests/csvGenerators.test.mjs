import test from "node:test";
import assert from "node:assert/strict";
import { generateInvoiceRegisterCsv, generateZClosuresCsv } from "../exports/csvGenerators.js";
test("invoice CSV is deterministic, escaped and includes NIF and IRPF", () => {
  const rows = [{ fechaExpedicion:"2026-12-01", invoiceNumber:'F-1;"A"', tipoFactura:"BORRADOR_INTERNO", issuerTaxId:"B12345678", issuerLegalName:'Marian; "Madrid"', recipientTaxId:"12345678Z", recipientLegalName:"Cliente, Uno", taxableAmount:100.5, taxRate:"21%", taxAmount:21.105, irpfWithholdingRate:0.15, irpfWithholdingAmount:15.075, totalAmount:106.53, paymentMethod:"TARJETA" }];
  const csv = generateInvoiceRegisterCsv(rows);
  assert.equal(csv, generateInvoiceRegisterCsv(rows));
  assert.ok(csv.startsWith("Fecha;NumeroFactura;TipoFactura;NIFEmisor;NombreEmisor;NIFDestinatario;NombreDestinatario;BaseImponible;TipoIVA;CuotaIVA;TipoIRPF;CuotaIRPF;TotalFactura;MedioCobro\r\n"));
  assert.ok(csv.includes('"F-1;""A"""'));
  assert.ok(csv.includes('"Marian; ""Madrid"""'));
  assert.ok(csv.includes("B12345678") && csv.includes("12345678Z"));
  assert.ok(csv.includes("15,00%") && csv.includes("15,07"));
});
test("Z CSV converts stored minor units into euros", () => {
  const csv = generateZClosuresCsv([{ fecha:"2026-12-01", cierreNumero:"Z-12", cajaId:"Caja-1", totals:{ grossSalesMinor:12345,discountsMinor:0,taxMinor:2145,totalRefundsMinor:0,netSalesMinor:12345,totalCollectedMinor:12345,countedByPaymentMethodMinor:{EFECTIVO:5000,TARJETA:6000,BIZUM:1345},differenceMinor:-100 }, estado:"CERRADO" }]);
  assert.ok(csv.includes("123,45;0,00;21,45;0,00;123,45;123,45;50,00;60,00;13,45;-1,00;CERRADO"));
});
