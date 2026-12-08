# Contrato de Snapshot Fiscal Canónico — V1

## Alcance

Módulo puro `src/backend/canonicalFiscalSnapshot.js`. Sin dependencias Wix, CMS, persistencia, writers, outbox, firma o transporte. Entorno fijo `TEST_EXTERNAL`; `submissionAllowed=false`.

## Mapping de documentos

| Hecho de origen | Condición explícita | Mapping | Rechazo seguro |
|---|---|---|---|
| Ticket mostrador | `COUNTER_SALE`, sin NIF, `simplifiedInvoiceEligible=true` y `simplifiedInvoiceEligibilityVerified=true` | F2 / RegistroAlta | Sin elegibilidad confirmada |
| Venta con cliente identificado | NIF y razón social presentes y `taxIdVerified=true` aportado por validación de servidor | F1 / RegistroAlta | Identidad incompleta |
| Reserva con cliente identificado | NIF y razón social presentes | F1 / RegistroAlta | Identidad incompleta |
| Reserva sin NIF | No hay regla automática F2 | Ninguno | F2 no permitido para este origen |
| Justificante no fiscal | `NON_FISCAL_JUSTIFICATION` | Ningún registro AEAT | Rechaza líneas/pagos fiscales |

F1/F2 no se deciden por defecto. La elegibilidad simplificada es una condición de negocio/jurídica que debe ser aportada expresamente y verificada por el proceso fiscal.

## Líneas e impuestos

Cada factura requiere emisor verificado por backend, NIF de productor SIF verificado (`producerTaxIdVerified=true`), identidad SIF completa y elegibilidad F2 verificada por backend (`simplifiedInvoiceEligibilityVerified=true`). Cada línea requiere base bruta en céntimos, descuento en céntimos y tratamiento fiscal explícito: impuesto y régimen con formato explícito, calificación o código de exención y tipo impositivo en puntos básicos. Las claves definitivas se validan contra el XSD/tabla AEAT versionada; el contrato no mantiene una lista local parcial. El módulo calcula la base neta en céntimos y exige la cuota de cada línea como dato explícito del cálculo fiscal autorizado; no inventa fórmula de redondeo ni asigna 21 %, régimen 01 o S1. Rechaza claves ausentes o incompatibles.

## Anticipos

`advanceApplication` contiene ID del documento original, tipo explícito (`ADVANCE_INVOICE` o `SECURITY_DEPOSIT`), saldo disponible acreditado (`availableMinor`) e importe aplicado (`appliedMinor`), que no puede superar el saldo disponible ni el total de la factura final. Se resta del saldo pendiente, nunca de la base de las líneas de la operación final. Cuando exista factura de anticipo, la conciliación de base/cuota ya facturada es una precondición independiente antes de generar XML; el contrato no presume ni calcula ese ajuste. Ejemplo de test: depósito de 2.000 céntimos aplicado a un cobro final, sin modificar la base imponible.

## Devoluciones

- `REGISTRO_ANULACION`: solo documento ya emitido, motivo explícito de error/duplicidad o cancelación legal, importe de reembolso y total original; mapping a `RegistroAnulacion`.
- `RECTIFICATIVA`: documento emitido, referencia original con total original, importe del reembolso y tipo R1–R5 explícitos; mapping a alta rectificativa.
- `NO_FISCAL`: solo si el documento original no se emitió; no produce registro AEAT.
- Un reembolso monetario no se convierte automáticamente en anulación.

## Inmutabilidad y seguridad

El resultado contiene versión de esquema, fuente y revisión, fecha de operación explícita, documento, líneas, totales, pagos, anticipos y mapping. El DTO se congela recursivamente y expone JSON canónico ordenado. Los importes son enteros en céntimos. Los campos desconocidos se rechazan.

## Límites

El contrato no valida censalmente NIF, no decide elegibilidad legal de factura simplificada, no determina régimen/causa de exención, no selecciona R1–R5, no persiste el head de cadena AEAT, no genera XML ni transmite. Cualquier dato fiscal no confirmado bloquea la conversión posterior.
