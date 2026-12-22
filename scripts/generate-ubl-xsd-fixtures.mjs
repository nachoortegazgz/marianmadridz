import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildUblEn16931Invoice } from "../src/backend/fiscal/ublEn16931Builder.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../services/aeat_validator/tests/fixtures/ubl");
mkdirSync(root, { recursive: true });

const parties = {
  issuer: {
    taxId: "B12345674",
    legalName: "MARIAN MADRID SL",
    address: { street: "Calle de prueba 1", city: "Zaragoza", postalCode: "50012", countryCode: "ES" },
    endpointId: { schemeID: "0088", value: "5790000000001" },
  },
  recipient: {
    taxId: "12345678Z",
    legalName: "CLIENTE EMPRESA SL",
    address: { street: "Avenida de prueba 2", city: "Madrid", postalCode: "28001", countryCode: "ES" },
    endpointId: { schemeID: "0192", value: "123456789" },
  },
};

const base = {
  ...parties,
  invoiceNumber: "F1-2026-0001",
  issueDate: "2026-12-22",
  totalMinor: 12100,
  lines: [{
    id: "1",
    description: "Servicio de peluquería",
    quantity: 1,
    unitPriceMinor: 10000,
    vatCategory: "S",
    vatRateBps: 2100,
  }],
};

const invoice = buildUblEn16931Invoice({ ...base, invoiceType: "F1" });
writeFileSync(resolve(root, "invoice-f1.xml"), invoice + "\n", "utf8");

for (const invoiceType of ["R1", "R2", "R3", "R4", "R5"]) {
  const xml = buildUblEn16931Invoice({
    ...base,
    invoiceType,
    invoiceNumber: invoiceType + "-2026-0001",
    originalInvoice: { invoiceNumber: "F1-2026-0001", issueDate: "2026-12-20" },
  });
  writeFileSync(resolve(root, "credit-note-" + invoiceType.toLowerCase() + ".xml"), xml + "\n", "utf8");
}
