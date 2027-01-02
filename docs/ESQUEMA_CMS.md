> **Addendum live 2026-12-22:** la lectura inicial confirmó RawSourceOutbox (NATIVE, revisión 19, 35 campos) con recuento 0; después se ejecutó DELETE (HTTP 200) y el GET posterior devolvió HTTP 404 WDE0025 (colección inexistente). La sección 8 conserva el inventario histórico que efectivamente devolvió Wix; no debe interpretarse como una afirmación de que la colección siga existiendo. No se alteró ninguna colección fuente ni se leyeron payloads de negocio.

# ESQUEMA CMS — histórico de campos y auditoría live

> **Ámbito único:** sitio Marian Madrid, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. No se inspeccionan otros sitios.
>
> **Secciones 1–7:** snapshots históricos de campos, revisiones e items (2026-11-27 y 2026-12-08). No son el esquema físico actual ni una base de migración.
>
> **Sección 8:** lectura Wix read-only del 2026-12-22: 45 colecciones, matriz de permisos, Members, slugs SEO y límites de plan/Preview. Acredita metadatos devueltos en esa consulta; no acredita registros, visibilidad de menú, publicación ni ejecución Runtime.
>
> No crear, migrar, editar ni borrar colecciones a partir de snapshots históricos. Consultar [STATE-NOW](STATE-NOW.md) para el estado operativo y repetir lectura Wix antes de cualquier cambio CMS.
>
> **Conservación:** el detalle histórico se mantiene por trazabilidad. Consultar [AI-HISTORY](AI-HISTORY.md) para hitos y fechas.

## 1. Reglas de interpretación

- Este documento refleja el esquema físico devuelto por Wix en la fecha de corte. Una revisión posterior de Wix lo sustituye.
- Wix CMS es la SSOT de las colecciones propias. Las colecciones WIX_APP pertenecen a Wix Apps; no redefinirlas desde el proyecto.
- NATIVE identifica colecciones propias; WIX_APP identifica colecciones administradas por aplicaciones.
- Los campos marcados con ! son required=true en el esquema físico de Wix. Esta marca no sustituye la validación backend: Wix Data no impone automáticamente el esquema al persistir items.
- Los campos _id, _createdDate, _updatedDate y _owner son campos de sistema cuando aparecen en el esquema.
- Los campos TEXT que contienen IDs no son referencias CMS tipadas salvo que Wix declare REFERENCE o MULTI_REFERENCE.
- Los nombres, tipos y referencias siguientes se copian de la lectura física. No se infieren enums ni reglas de negocio a partir del tipo.
- Los recuentos describen únicamente la lectura fechada; no clasifican registros como reales o sintéticos. La fecha nunca determina la naturaleza de un registro.

## 2. Inventario histórico detallado (27-11-2026)

El snapshot detallado de esta sección devolvió 41 colecciones: 12 NATIVE y 29 WIX_APP. Las 12 colecciones NATIVE sumaban 242 items; las WIX_APP, 489. Total histórico: 731 items. No utilizar estos agregados como recuento actual.

| Colección | Tipo | Revisión | Campos | Items |
|---|---:|---:|---:|---:|
| CajaActual | NATIVE | 20 | 83 | 1 |
| CitasF2 | NATIVE | 60 | 29 | 12 |
| ComplementosCatalogo | NATIVE | 144 | 17 | 36 |
| ControlOperativo | NATIVE | 97 | 34 | 128 (Count API 2026-12-13) |
| HistoricoCierresZ | NATIVE | 44 | 66 | 1 |
| LibroAsientosContablesDetalle | NATIVE | 9 | 103 | 3 |
| MapaStaff | NATIVE | 144 | 52 | 7 LIVE (08-12; 5 SANDBOX adicionales) |
| MovimientosCaja | NATIVE | 110 | 114 | 5 |
| RegistroIntegracion | NATIVE | 5 | 21 | 3 |
| RegistrosHorariosStaff | NATIVE | 2 | 47 | 0 |
| ServiciosCatalogo | NATIVE | 206 | 43 | 95 |
| TransaccionesTPV | NATIVE | 7 | 27 | 0 |
| **Total NATIVE (agregado histórico 27-11)** | | | **628** | **242** |

> El agregado conserva exclusivamente el snapshot del 27-11-2026. No es una suma actualizada ni debe interpretarse como recuento live de todas las colecciones.

### Inventario live posterior — 08-12-2026

La lectura live posterior confirmó 42 colecciones: 13 NATIVE y 29 WIX_APP. El Site Data Usage API informó 290 items LIVE y 7 SANDBOX en las colecciones NATIVE. La colección NATIVE adicional respecto del snapshot detallado es `ConfigRegistroJornada`; no se ha incorporado aquí un esquema físico de esa colección porque no se refrescó su definición campo a campo. MapaStaff se comprobó por separado: revisión 144, 52 campos, 7 items LIVE y 5 SANDBOX.

Los datos de uso agregados y las lecturas por colección pueden representar ámbitos distintos; no sumarlos ni conciliarlos sin una lectura consistente del mismo endpoint, entorno y momento.

### Colecciones Wix Apps

No son contratos de esquema del proyecto. Se conserva este inventario para identificar propietarios y evitar duplicar dominios nativos.

| ID de colección | Revisión | Campos |
|---|---:|---:|
| Blog/Categories | 4 | 11 |
| Blog/Posts | 0 | 27 |
| Blog/Tags | 0 | 7 |
| Bookings/Schedule | 0 | 5 |
| Bookings/Services | 5 | 20 |
| Bookings/Staff | 0 | 3 |
| CampaignManager/campaigns | 0 | 32 |
| CampaignManager/userConfig | 0 | 5 |
| eCommerce/Orders | 0 | 46 |
| Forms/subscribers03 | 0 | 6 |
| Locations/Locations | 6 | 17 |
| Marketing/Coupons | 0 | 23 |
| Members/Badges | 0 | 11 |
| Members/FullData | 0 | 28 |
| Members/PrivateMembersData | 4 | 15 |
| Members/PublicData | 0 | 12 |
| StoreCatalog/Brands | 0 | 6 |
| StoreCatalog/Categories | 0 | 17 |
| StoreCatalog/Info sections | 0 | 9 |
| StoreCatalog/Inventory | 0 | 17 |
| StoreCatalog/Product options & modifiers | 0 | 12 |
| StoreCatalog/Products | 0 | 42 |
| StoreCatalog/Ribbons | 0 | 6 |
| StoreCatalog/Variants | 0 | 16 |
| Stores/Collections | 0 | 5 |
| Stores/InventoryItems | 0 | 6 |
| Stores/Orders | 0 | 23 |
| Stores/Products | 7 | 35 |
| Stores/Variants | 0 | 12 |

Wix Stores está instalado como Catalog V3. El inventario comercial nativo se gobierna desde Stores Catalog V3; no reactivar colecciones legacy propias de inventario sin una decisión arquitectónica y una reconciliación específica.

## 3. Esquema físico de colecciones NATIVE

Formato: campo:TIPO; ! indica required=true. Las referencias tipadas se indican con ->colección. No se repiten campos de sistema en explicaciones funcionales.

### CajaActual — CAJA_ACTUAL
Revisión 24 · 87 campos · 1 item · permisos CMS ADMIN para read/insert/update/remove; Data Permissions PRIVILEGED en las cuatro acciones · plugins SINGLE_ITEM, EDITABLE_PAGE_LINK.

~~~text
recordNature:TEXT, fixtureId:TEXT, environment:TEXT, commitSha:TEXT, testRunId:TEXT, recordTimestamp:DATETIME, singletonKey:TEXT, closedAt:DATETIME, closedBy:TEXT, cierreZReference:TEXT, openedAt:DATETIME, openedBy:TEXT, operationDateHour:DATETIME, cashRegisterStatus:TEXT, openingCashAmount:NUMBER, openingCardAmount:NUMBER, openingBizumAmount:NUMBER, openingOtherAmount:NUMBER, cashAmount:NUMBER, cardAmount:NUMBER, bizumAmount:NUMBER, otherAmount:NUMBER, cashMovementId:TEXT, lastMovementAt:DATETIME, snapshotSource:TEXT, salesCount:NUMBER, expectedCash:NUMBER, countedCash:NUMBER, difference:NUMBER, differenceReason:TEXT, sequenceCounters:OBJECT, ticketSequence:NUMBER, lastOperationId:TEXT, lastOperationType:TEXT, lastOperationAmount:NUMBER, lastOperationPaymentMethod:TEXT, lastOperationAt:DATETIME, lastOperationStatus:TEXT, traceId:TEXT, posIntegrationStatus:TEXT, ticketSyncStatus:TEXT, orderId:TEXT, checkoutId:TEXT, paymentId:TEXT, transactionId:TEXT, paymentReference:TEXT, paymentStatus:TEXT, paymentMethod:TEXT, paymentBreakdown:OBJECT, amountReceived:NUMBER, changeReturned:NUMBER, posPaymentStatus:TEXT, posPaymentMethod:TEXT, posPaymentProvider:TEXT, posAmount:NUMBER, posCurrency:TEXT, posPaidAt:DATETIME, ticketNumber:TEXT, ticketIssuedAt:DATETIME, ticketType:TEXT, ticketSeries:TEXT, lineItems:OBJECT, conceptOperations:OBJECT, conceptQuantities:OBJECT, customerName:TEXT, customerTaxId:TEXT, customerAddress:TEXT, netPrice:NUMBER, discountAmount:NUMBER, roundingAmount:NUMBER, taxableBaseTotal:NUMBER, appliedTax:NUMBER, taxTotal:NUMBER, ticketTotal:NUMBER, fiscalText:TEXT, verifactuReference:TEXT, verificationQr:TEXT, ticketXControlReference:TEXT, contactId:TEXT, catalogItemId:TEXT, serviceId:TEXT, bookingId:TEXT, snapshotUpdatedAt:ARRAY, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

**Estado cero canónico TPV:** el constructor compartido `buildCanonicalTpvCajaBootstrap()` (exportado también por `tpvRepository.js` y usado por `initializeTpvCaja()`) escribe importes y contadores a `0`, `cashRegisterStatus=CERRADA` (enum operativo vigente; no `CLOSED`), `snapshotSource` y metadatos de runtime en `conceptOperations.tpvRuntime`. `recordTimestamp`, `_updatedDate`, `lastOperationAt` y `operationDateHour` reciben el mismo `Date` dinámico de bootstrap; la operación inicial se representa como `SIN_OPERACION` / `INITIAL_STATE` / `NONE`. El esquema físico actual sí declara `fixtureId`, `environment`, `commitSha` y `testRunId` como metadatos opcionales de QA. El constructor canónico no los rellena: un singleton creado por bootstrap no queda clasificado como PRUEBA por defecto. `recordNature` existe en el esquema, pero el bootstrap no lo asigna porque el contrato lo reserva para clasificaciones de naturaleza explícitas.

**Contrato verificable del estado cero (plantilla del builder, no escritura CMS):**

```json
{
  "_id": "SINGLE_ITEM_ID",
  "singletonKey": "CAJA_PRINCIPAL",
  "cashRegisterStatus": "CERRADA",
  "openedAt": null,
  "closedAt": null,
  "openingCashAmount": 0,
  "openingCardAmount": 0,
  "openingBizumAmount": 0,
  "openingOtherAmount": 0,
  "cashAmount": 0,
  "cardAmount": 0,
  "bizumAmount": 0,
  "otherAmount": 0,
  "expectedCash": 0,
  "countedCash": 0,
  "difference": 0,
  "salesCount": 0,
  "cashMovementId": null,
  "lastOperationId": "SIN_OPERACION",
  "lastOperationType": "INITIAL_STATE",
  "lastOperationAmount": 0,
  "lastOperationPaymentMethod": "NONE",
  "lastOperationStatus": "NONE",
  "amountReceived": 0,
  "changeReturned": 0,
  "paymentStatus": "NOT_APPLICABLE",
  "paymentBreakdown": {},
  "posIntegrationStatus": "NO_ENVIADO",
  "ticketSyncStatus": "NO_ENVIADO",
  "posPaymentStatus": "NOT_APPLICABLE",
  "posAmount": 0,
  "posCurrency": "EUR",
  "netPrice": 0,
  "discountAmount": 0,
  "roundingAmount": 0,
  "taxableBaseTotal": 0,
  "appliedTax": 0,
  "taxTotal": 0,
  "ticketTotal": 0,
  "lineItems": {},
  "conceptQuantities": {},
  "sequenceCounters": {},
  "ticketSequence": 0,
  "snapshotSource": "TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE",
  "conceptOperations": {
    "tpvRuntime": {
      "sourceType": "TPV_RUNTIME_POLICY.SOURCE_TYPE",
      "siteId": "TPV_RUNTIME_POLICY.SITE_ID",
      "ledgerVersion": "TPV_RUNTIME_POLICY.LEDGER_VERSION",
      "schemaVersion": "TPV_RUNTIME_POLICY.SCHEMA_VERSION",
      "sessionId": null
    }
  },
  "traceId": "PRUEBA-ESTADO-CERO-20270102-000001",
  "recordTimestamp": "now.toISOString()",
  "lastOperationAt": "now.toISOString()",
  "operationDateHour": "now.toISOString()",
  "_updatedDate": "now.toISOString()"
}
```

La cadena de estado operativo del contrato TPV es `CERRADA` (no `CLOSED`): `tpvCaja.web.js`, `tpvCierresCore.js`, `tpvUtils.js` y las pruebas de integridad usan el enum español. El estado cero no equivale a una apertura: fondo físico declarado 0 €, sin sesión, sin movimientos y sin venta.

**Aplicación segura:** no ejecutar `initializeTpvCaja()` sobre un singleton existente. El método solo inserta cuando el singleton está ausente; si existe, lo valida y lo conserva. Para una CajaActual existente, cualquier reset requiere migración administrativa explícita, backup íntegro, identificación positiva del fixture y conciliación de ledgers bajo lock/CAS. El singleton LIVE observado con 300 € queda excluido y no se modifica.

### CitasF2 — CITAS_F2
Revisión física Wix Data API 63 · 30 campos · 24 items observados el 2026-12-31 · permisos de colección ADMIN para read/insert/update/remove. El campo `dateYmd` es físicamente DATETIME, aunque su contrato lógico de entrada sea YYYY-MM-DD.

~~~text
slotStart:DATETIME!, recordNature:TEXT, timeZone:TEXT, cancellationReason:TEXT, privacyNoticePurpose:TEXT, privacyNoticeAcceptedAt:DATETIME, privacyNoticeVersion:TEXT, totalAmount:NUMBER!, slotEnd:DATETIME!, bookingId:TEXT!, traceId:TEXT!, bookingType:TEXT!, bookingStatus:TEXT!, paymentStatus:TEXT!, serviceId:TEXT!, resourceId:TEXT!, pairToken:TEXT, dateYmd:DATETIME!, scheduleId:TEXT, contactDetails:OBJECT, cashMovementId:TEXT, revision:NUMBER, _id:TEXT, meta:OBJECT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT, orderId:TEXT, thirdPartyId:TEXT, catalogId:TEXT
~~~

### ComplementosCatalogo — COMPLEMENTOS_CATALOGO
Revisión 144 · 17 campos · 36 items · permisos CMS ADMIN para read/insert/update/remove.

~~~text
sku:TEXT!, taxIncluded:BOOLEAN!, durationMinutes:NUMBER, tipoImpositivo:NUMBER, addonId:TEXT!, traceId:TEXT, name:TEXT, description:RICH_TEXT, _id:TEXT, _owner:TEXT, price:NUMBER, itemNature:TEXT, codigoImpuesto:TEXT, _updatedDate:DATETIME, _createdDate:DATETIME, claveRegimen:TEXT, cuentaContableIngreso:TEXT
~~~

### ControlOperativo — CONTROL_OPERATIVO
Revisión 97 · 34 campos (esquema físico comparado campo a campo con Wix el 2026-12-13). Permisos de colección `ADMIN` para read/insert/update/remove; Data Permissions API (2026-12-13): `PRIVILEGED` en itemRead/itemInsert/itemUpdate/itemRemove. Límite Wix verificado: 3 índices regulares, 1 único, 4 totales. Índices de usuario verificados: `idxcontrolexpires` (`controlType`, `expiresAt`) y `idxcontrolstatus` (`controlType`, `status`) ACTIVE; queda 1 índice regular disponible. El índice obsoleto `idxcontrolretry` (`nextRetryAt`, campo ausente del esquema y sin consumidores activos) se eliminó; read-back confirma que solo quedan esos dos índices de usuario activos, además de los dos índices de sistema.

~~~text
eventType:TEXT, recordNature:TEXT, recordTimestamp:DATETIME, controlType:TEXT!, dedupeKey:TEXT!, traceId:TEXT!, status:TEXT, eventId:TEXT, expiresAt:DATETIME, bookingId:TEXT, resourceId:TEXT, serviceId:TEXT, dateYmd:TEXT, attempts:NUMBER, surface:TEXT, requesterKey:TEXT, requestCount:NUMBER, windowStart:DATETIME, payload:OBJECT!, version:NUMBER, heartbeatAt:DATETIME, ownerToken:TEXT, _id:TEXT, _createdDate:DATETIME, transactionId:TEXT, orderId:TEXT, _updatedDate:DATETIME, _owner:TEXT, refundId:TEXT, kind:TEXT, processedAt:DATETIME, operationDescription:TEXT, lastError:TEXT, totalAmount:NUMBER
~~~

### HistoricoCierresZ — HISTORICO_CIERRES_Z
Revisión 44 · 66 campos · 1 item. Permisos de colección `ADMIN` para read/insert/update/remove; Data Permissions API (2026-12-13): `PRIVILEGED` en itemRead/itemInsert/itemUpdate/itemRemove.

~~~text
totalTips:NUMBER, workDate:DATE, memberId:TEXT, staffResourceId:TEXT, laborRecordId:TEXT, snapshotJSON:TEXT, closedAt:DATETIME, timeZone:TEXT, closingSchemaVersion:TEXT, closingSource:TEXT, auditedRecordsCount:NUMBER, taxTypeBreakdown:OBJECT, movementTypeBreakdown:OBJECT, endTicketNumber:TEXT, startTicketNumber:TEXT, totalOperations:NUMBER, totalAdjustments:NUMBER, closeDate:DATE!, totalRefunds:NUMBER, fiscalPeriod:TEXT!, totalTaxAmount:NUMBER!, totalTaxBase:NUMBER!, totalOnline:NUMBER!, totalBizum:NUMBER!, totalCard:NUMBER!, totalCash:NUMBER!, closedBy:TEXT!, recordDomain:TEXT!, closingStatus:TEXT, operationDate:DATE!, consolidatedTotalAmount:NUMBER, grossSalesTotal:NUMBER, netTaxableAmount:NUMBER, netTaxAmount:NUMBER, totalesMedioPago:OBJECT, startSequence:NUMBER, endSequence:NUMBER, startRecordHash:TEXT, endRecordHash:TEXT, isIntegrityVerified:BOOLEAN, closingHash:TEXT, closingSignature:TEXT, closingSignatureStatus:TEXT, verifiedAt:DATETIME, approverUser:TEXT, estadoEnvioAEAT:TEXT, traceId:TEXT!, inventoryClosingId:TEXT, fiscalYear:NUMBER, closingType:TEXT, sku:TEXT, wixProductId:TEXT, stockQuantity:NUMBER, unitCost:NUMBER, stockValue:NUMBER, cuentaContable:TEXT, summaryData:OBJECT, invoiceData:OBJECT, packageStatus:TEXT, packageVersion:NUMBER, sentTo:TEXT, sentAt:DATETIME, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

### LibroAsientosContablesDetalle — LIBRO_ASIENTOS_CONTABLES_DETALLE
Revisión 9 · 103 campos · 3 items · permisos de colección `ADMIN`; Data Permissions API (2026-12-13): `PRIVILEGED` en las cuatro acciones.

~~~text
resourceId:TEXT, workDate:DATE, memberId:TEXT, laborRecordId:TEXT, fechaEnvioAEAT:DATETIME, sequenceNumber:NUMBER, documentId:TEXT, auditEventId:TEXT, transactionId:TEXT, orderId:TEXT, bookingId:TEXT, linkedBookingIds:ARRAY_STRING, refundId:TEXT, linkedAdvanceId:TEXT, journalEntryId:TEXT, incidentId:TEXT, staffResourceId:TEXT, catalogId:TEXT, thirdPartyId:TEXT, pairToken:TEXT, giftCardId:TEXT, giftCardOperation:TEXT, serviceIdRedeemed:TEXT, recordSource:TEXT, recordTimestamp:DATETIME, generationTimestamp:DATETIME, fechaOperacion:DATE, fechaExpedicionFactura:DATE, confirmedAt:DATETIME, closedAt:DATETIME, fiscalPeriod:TEXT, schemaVersion:TEXT, traceId:TEXT, eventType:TEXT, movementType:TEXT, paymentMethod:TEXT, channelType:TEXT, operationDescription:TEXT, amount:NUMBER, totalAmount:NUMBER, accountingAmount:NUMBER, accountingSign:NUMBER, taxBase:NUMBER, taxAmount:NUMBER, tipoImpositivo:NUMBER, correctionAmount:NUMBER, correctionReason:TEXT, surchargeRate:NUMBER, surchargeAmount:NUMBER, withholdingBase:NUMBER, IRPFWithholdingRate:NUMBER, IRPFWithholdingAmount:NUMBER, lineItems:OBJECT, desgloseDetallado:OBJECT, bankReconciliationReference:TEXT, projectionStatus:TEXT, NIFEmisor:TEXT, issuerLegalName:TEXT, issuerThirdPartyTaxId:TEXT, thirdPartyLegalName:TEXT, issuedByThirdPartyOrRecipient:TEXT, NIFDestinatario:TEXT, recipientLegalName:TEXT, recipientAddress:OBJECT, isB2B:BOOLEAN, tipoFactura:TEXT, numSerieFactura:TEXT, claveRegimen:TEXT, calificacionOperacion:TEXT, fiscalRole:TEXT, operacionExenta:BOOLEAN, article20Exempt:BOOLEAN, cashBasisRegime:BOOLEAN, nonSubjectReason:TEXT, tipoRectificativa:TEXT, previousInvoiceId:TEXT, previousInvoiceNumber:TEXT, previousInvoiceIssueDate:DATE, inversionSujetoPasivo:BOOLEAN, payloadFiscal:OBJECT, payloadAEAT:OBJECT, sistemaInformatico:OBJECT, estadoEnvioAEAT:TEXT, csvAEAT:TEXT, verificationQR:TEXT, digitalSignature:TEXT, signatureAlgorithm:TEXT, hashAlgorithm:TEXT, hash:TEXT, previousRecordHash:TEXT, createdByUserId:TEXT, confirmedByUserId:TEXT, authorizedByUserId:TEXT, reviewedByUserId:TEXT, approvedByUserId:TEXT, correctionRequestedBy:TEXT, userRole:TEXT, payee:TEXT, documentType:TEXT, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

### MapaStaff — MAPA_STAFF
Revisión 144 · 52 campos · 7 items (lectura consistente 08-12) · permisos CMS ADMIN para read/insert/update/remove · plugin EDITABLE_PAGE_LINK.

**Fuente de lectura runtime propuesta en PR #2335:** los consumidores backend dejan de consultar esta colección y leen el snapshot JSON desde el secreto Wix `MAPA_STAFF`. La colección física, su esquema y hooks se conservan; no se migran ni eliminan filas CMS. La colección no es la fuente de lectura de EventLog ni del chequeo de salud tras integrar la PR.

~~~text
displayName:TEXT, productionActivationAt:DATETIME, phoneFiscal:TEXT, phonePersonal:TEXT, emailFiscal:EMAIL, emailPersonal:EMAIL, contactAddress:OBJECT, province:TEXT, postalCode:TEXT, streetNumber:TEXT, businessDescription:TEXT, currency:TEXT, legalName:TEXT, address:TEXT, traceId:TEXT, staffMemberId:TEXT, scheduleId:TEXT, memberId:TEXT, resourceId:TEXT, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT, verificationSource:TEXT, sourceSystem:TEXT, identityStatus:TEXT, identityType:TEXT, recordType:TEXT, schemaVersion:NUMBER, rolWebsite:TEXT, rolBookings:TEXT, ServiciosCatalogo_staffMembers:MULTI_REFERENCE->ServiciosCatalogo, fiscalIdType:TEXT, fiscalCountry:TEXT, fechaInicioVerifactu:DATE, taxId:TEXT, taxRegime:TEXT, verifactuEnabled:BOOLEAN, verifactuVersion:TEXT, operationalScope:ARRAY_STRING, legalEntityType:TEXT, isPrimaryIdentity:BOOLEAN, thirdPartyType:TEXT, tipoUsoPosibleMultiOT:BOOLEAN, email:EMAIL, resourceTypeId:TEXT, locationId:TEXT, sistemaInformaticoNombre:TEXT, idSistemaInformatico:TEXT, numeroInstalacion:TEXT, tipoUsoPosibleSoloVerifactu:BOOLEAN, indicadorMultiplesOT:BOOLEAN
~~~

**Campos añadidos y verificados el 08-12-2026:** `sistemaInformaticoNombre:TEXT`, `idSistemaInformatico:TEXT`, `numeroInstalacion:TEXT`, `tipoUsoPosibleSoloVerifactu:BOOLEAN` e `indicadorMultiplesOT:BOOLEAN`. Los cinco existen físicamente en Wix y son opcionales (`required=false`, `encrypted=false`, `readOnly=false`). `tipoUsoPosibleMultiOT` ya existía y no se sustituye por `indicadorMultiplesOT`. `verifactuVersion`, `taxId`, `legalName` y `fechaInicioVerifactu` también existían. La lectura actual confirmó revisión 144, 52 campos y permisos ADMIN. Una consulta consistente posterior devolvió 7 items y ningún registro con `recordType=CONFIG_SISTEMA`; la consulta solo proyectó `_id`, `recordType` y `schemaVersion`, sin leer datos fiscales personales.

### MovimientosCaja — MOVIMIENTOS_CAJA
Revisión 119 · 118 campos · 1 item (lectura consistente 2027-01-01) · permisos de colección `ADMIN`; Data Permissions `PRIVILEGED` en las cuatro acciones.

~~~text
resourceId:TEXT, fixtureId:TEXT, environment:TEXT, commitSha:TEXT, testRunId:TEXT, recordNature:TEXT, workDate:DATE, memberId:TEXT, laborRecordId:TEXT, cashDenominationBreakdown:OBJECT, nextCashBalance:NUMBER, previousCashBalance:NUMBER, cashOperationType:TEXT, cashMovementType:TEXT, documentType:TEXT, payee:TEXT, userRole:TEXT, approvedByUserId:TEXT, correctionRequestedBy:TEXT, reviewedByUserId:TEXT, authorizedByUserId:TEXT, confirmedByUserId:TEXT, createdByUserId:TEXT, closedAt:DATETIME, confirmedAt:DATETIME, journalEntryId:TEXT, incidentId:TEXT, cashCountId:TEXT, openingId:TEXT, auditEventId:TEXT, documentId:TEXT, payloadAEAT:OBJECT, NIFEmisor:TEXT, NIFDestinatario:TEXT, IRPFWithholdingRate:NUMBER, IRPFWithholdingAmount:NUMBER, baseImponibleOImporteNoSujeto:NUMBER, signatureAlgorithm:TEXT, hashAlgorithm:TEXT, verificationQR:TEXT, digitalSignature:TEXT, generationTimestamp:DATETIME, serviceIdRedeemed:TEXT, giftCardOperation:TEXT, giftCardId:TEXT, accountingSign:NUMBER, lineItems:OBJECT, recordSource:TEXT, desgloseDetallado:OBJECT, bankReconciliationReference:TEXT, vatAccrualStatus:TEXT, linkedAdvanceId:TEXT, article20Exempt:BOOLEAN, cashBasisRegime:BOOLEAN, nonSubjectReason:TEXT, issuerThirdPartyTaxId:TEXT, thirdPartyLegalName:TEXT, issuedByThirdPartyOrRecipient:TEXT, isB2B:BOOLEAN, issuerLegalName:TEXT, correctionAmount:NUMBER, issuerInvoiceNumber:TEXT, previousInvoiceIssueDate:DATE, previousInvoiceNumber:TEXT, correctionReason:TEXT, withholdingBase:NUMBER, surchargeRate:NUMBER, linkedBookingIds:ARRAY_STRING, bookingId:TEXT, hash:TEXT!, amount:NUMBER!, taxAmount:NUMBER, taxBase:NUMBER, numSerieFactura:TEXT, sequenceNumber:NUMBER!, transactionId:TEXT!, previousRecordHash:TEXT!, recordTimestamp:DATETIME!, schemaVersion:TEXT!, traceId:TEXT!, movementType:TEXT!, totalAmount:NUMBER!, paymentMethod:TEXT!, channelType:TEXT!, operationDescription:TEXT!, staffResourceId:TEXT, tipoFactura:TEXT, fechaExpedicionFactura:DATE, fechaOperacion:DATE, tipoImpositivo:NUMBER, recipientLegalName:TEXT, recipientAddress:OBJECT, payloadFiscal:OBJECT, sistemaInformatico:OBJECT, estadoEnvioAEAT:TEXT, csvAEAT:TEXT, fechaEnvioAEAT:DATETIME, tipoRectificativa:TEXT, previousInvoiceId:TEXT, claveRegimen:TEXT, calificacionOperacion:TEXT, operacionExenta:BOOLEAN, inversionSujetoPasivo:BOOLEAN, surchargeAmount:NUMBER, fiscalRole:TEXT, eventType:TEXT, thirdPartyId:TEXT, catalogId:TEXT, pairToken:TEXT, orderId:TEXT, refundId:TEXT, fiscalPeriod:TEXT!, accountingAmount:NUMBER, projectionStatus:TEXT, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

### RegistroIntegracion — REGISTRO_INTEGRACION
Revisión 5 · 21 campos · 3 items · permisos CMS ADMIN para read/insert/update/remove.

~~~text
eventId:TEXT, eventType:TEXT, sourceModule:TEXT, sourceCollection:TEXT, sourceItemId:TEXT, occurredAt:DATETIME, traceId:TEXT, correlationId:TEXT, idempotencyKey:TEXT, schemaVersion:TEXT, payload:OBJECT, payloadHash:TEXT, deliveryStatus:TEXT, deliveryAttempts:NUMBER, nextAttemptAt:DATETIME, deliveredAt:DATETIME, lastDeliveryError:TEXT, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

### RegistrosHorariosStaff — REGISTROS_HORARIOS_STAFF
Revisión 2 · 47 campos · 0 items · permisos CMS ADMIN para read/insert/update/remove.

~~~text
resourceId:TEXT!, memberId:TEXT!, employeeNumber:TEXT, staffName:TEXT, workplaceId:TEXT, workplaceName:TEXT, recordId:TEXT!, laborRecordId:TEXT, clockEventType:TEXT!, recordType:TEXT!, source:TEXT!, recordedAt:DATETIME!, recordedTime:DATETIME, workDate:DATE!, dayKey:TEXT!, monthKey:TEXT!, timeZone:TEXT!, clockInAt:DATETIME, clockOutAt:DATETIME, workedMinutes:NUMBER, scheduledStartAt:DATETIME, scheduledEndAt:DATETIME, breakStartAt:DATETIME, breakEndAt:DATETIME, breakMinutes:NUMBER, overtimeMinutes:NUMBER, absenceType:TEXT, isManualAdjustment:BOOLEAN, adjustmentReason:TEXT, adjustedAt:DATETIME, adjustedByUserId:TEXT, registeredBy:TEXT, registeredByMemberId:TEXT, approvedByUserId:TEXT, reviewedByUserId:TEXT, deviceId:TEXT, deviceIpAddress:TEXT, signature:TEXT, recordHash:TEXT!, previousRecordHash:TEXT, schemaVersion:TEXT!, traceId:TEXT!, meta:OBJECT, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

### ServiciosCatalogo — SERVICIOS_CATALOGO
Revisión 204 · 43 campos · 95 items · permisos CMS ADMIN para read/insert/update/remove.

~~~text
sessionCount:NUMBER, staffMembers:MULTI_REFERENCE->MapaStaff, pricingPlanId:TEXT, catalogEntryType:TEXT, locationId:TEXT, description:TEXT, _id:TEXT, serviceId:TEXT, title:TEXT, slug:TEXT, tagLine:TEXT, categoryId:TEXT, itemNature:TEXT, sku:TEXT, price:NUMBER, currency:TEXT, taxIncluded:BOOLEAN, tipoImpositivo:NUMBER, calificacionOperacion:TEXT, totalDuration:NUMBER, phase1Duration:NUMBER, phase2Duration:NUMBER, exposureDuration:NUMBER, allowCombine:BOOLEAN, linkedPhases:TEXT, location:TEXT, clientHidden:BOOLEAN, onlinePayment:BOOLEAN, inPersonPayment:BOOLEAN, pricingModel:TEXT, depositType:TEXT, depositAmount:NUMBER, margin:NUMBER, internalNotes:TEXT, category:TEXT, precioCosteBase:NUMBER, _createdDate:DATETIME, mainMedia:IMAGE, _updatedDate:DATETIME, _owner:TEXT, recomendaciones:TEXT, bookingsStaffNames:ARRAY_STRING, bookingsStaff:ARRAY_STRING
~~~

### TransaccionesTPV — TRANSACCIONES_TPV
Revisión 7 · 27 campos · 0 items · permisos CMS ADMIN para read/insert/update/remove.

~~~text
recordNature:TEXT, recordTimestamp:DATETIME, sessionId:TEXT!, orderId:TEXT, lineas:ARRAY!<OBJECT>, subtotalNeto:NUMBER!, subtotalNetoMinor:NUMBER!, impuestosTotal:NUMBER!, impuestosTotalMinor:NUMBER!, totalVenta:NUMBER!, totalVentaMinor:NUMBER!, medioPago:TEXT, paymentSelection:ARRAY!<OBJECT>, operatorResourceId:TEXT!, operatorId:TEXT!, createdAt:DATETIME!, status:TEXT!, sourceType:TEXT!, requiresReconciliation:BOOLEAN!, draftOrderReason:TEXT, requestFingerprint:TEXT!, currency:TEXT!, traceId:TEXT!, _id:TEXT, _createdDate:DATETIME, _updatedDate:DATETIME, _owner:TEXT
~~~

## 4. Relaciones tipadas confirmadas

- ServiciosCatalogo.staffMembers -> MapaStaff (MULTI_REFERENCE).
- MapaStaff.ServiciosCatalogo_staffMembers -> ServiciosCatalogo (MULTI_REFERENCE).
- Las demás relaciones de negocio representadas mediante campos TEXT/ID no son referencias CMS tipadas en este esquema.

## 5. Datos observados y calidad

Los recuentos y resúmenes se obtuvieron leyendo items de cada colección NATIVE con consistentRead=true. No se han exportado datos personales ni payloads completos. Para ControlOperativo, el total y la distribución controlType/status se actualizaron el 2026-12-13 mediante Count Data Items y Query Data Items; el resto de recuentos conserva la fecha de su snapshot original.

| Colección | Observación de contenido |
|---|---|
| CajaActual | 1 singleton ABIERTA. Apertura 300 EUR; cashAmount/expectedCash 320 EUR; countedCash 0; difference 0; salesCount 2. snapshotSource=MOVIMIENTOS_CAJA_RECONCILIADOS. |
| CitasF2 | 12 items: 11 CONFIRMED, 1 PENDING; 10 NOT_PAID, 2 PENDING_LEDGER; 6 SIMPLE, 3 DUAL_F1 y 3 DUAL_F2. Todos los 11 campos required y los tipos físicos pasan. |
| ComplementosCatalogo | 36 items. |
| ControlOperativo | 128 items (consulta Wix 2026-12-13, solo campos controlType/status): RATE_LIMIT ACTIVE=7; SLOT_LOCK sin status=21; IDEMPOTENCY sin status=12; DAYS_CACHE sin status=8 e INVALIDATED=3; TPV_TEST_RUN OPEN=9, READY=1 y COMPLETED=3; WEBHOOK_EVENT COMPLETED=19; WEBHOOK_CLAIM COMPLETED=37; TPV_FUNCTIONAL_TEST COMPLETED=5; COMPENSATION PENDING_RECOVERY=3. No se leyeron payloads ni IDs. |
| HistoricoCierresZ | 1 item SIMULATED / TPV_CUSTOM_QA; faltan fiscalPeriod, totalTaxAmount, totalTaxBase y operationDate, todos required. Se conserva sin modificar por append-only. |
| LibroAsientosContablesDetalle | 3 items; los 3 tienen projectionStatus=SIMULATED_ONLY. |
| MapaStaff | 5 items: STAFF=3, TERCERO=1, GESTORIA=1. No existe CONFIG_SISTEMA. Se retiró schemaVersion="N/A" de los 3 STAFF; el campo es opcional y no se infirió una versión. |
| MovimientosCaja | 5 items: movementType SALE=2 y REFUND=1; recordSource=TPV_QA_DEVELOPMENT en 3. Un item no tiene transactionId. |
| RegistroIntegracion | 3 items, todos deliveryStatus=NOT_SENT; 2 TPV_SALE_SIMULATED y 1 TPV_REFUND_SIMULATED. |
| RegistrosHorariosStaff | 0 items. |
| ServiciosCatalogo | 95 items: 94 SERVICE y 1 PRICING_PLAN. bookingsStaffNames/bookingsStaff son ARRAY_STRING; los 93 valores existentes son arrays de cadenas y 2 items los dejan vacíos. |
| TransaccionesTPV | 0 items. |

### Incidencias de conformidad de datos

1. MovimientosCaja: los cinco items carecen de varios campos required del esquema físico: hash, numSerieFactura, sequenceNumber, previousRecordHash, recordTimestamp, schemaVersion, operationDescription, staffResourceId, tipoFactura, fechaExpedicionFactura, tipoImpositivo y fiscalPeriod. Dos items carecen además de movementType, totalAmount y channelType; uno carece de transactionId.
2. MovimientosCaja: existen claves persistidas que no están declaradas en el esquema actual, entre ellas synthetic, cashDelta, source, gatewayResponse, operationType, reconciliationStatus, testCase, changeReturned, operationDateHour, status, customer, cardDelta, otherDelta, amountReceived y createdAt. Wix Data permite persistir propiedades ajenas al esquema; esto no las convierte en campos canónicos.
3. HistoricoCierresZ: el único item no satisface cuatro campos required. Su estado SIMULATED/Z_SIMULATED impide tratarlo como cierre operativo válido.
4. CajaActual: el registro incluye posOrderId, posTransactionId y posPaymentId, que no existen en el esquema físico. La sesión está ABIERTA; no cerrarla ni reutilizarla como fixture.
5. MapaStaff: un item contiene la clave no declarada email. No existe CONFIG_SISTEMA en los cinco items leídos, aunque el esquema sí contiene los campos para recordType, taxId, legalName, productionActivationAt y configuración fiscal.
6. TransaccionesTPV: la colección está vacía y su esquema no declara transactionId. No confundir sessionId/requestFingerprint de la intención TPV con transactionId del movimiento fiscal en MovimientosCaja.
7. RegistrosHorariosStaff: la colección existe y su esquema está definido, pero no hay items.

8. ControlOperativo: auditoría Wix consistente del 2026-11-27 (81/81 items; revisión 95). Se detectaron 6 WEBHOOK_EVENT históricos con eventType/processedAt solo en payload, 6 WEBHOOK_CLAIM históricos con ownerToken y aliases payload.attempt/payload.leaseExpiresAt sin attempts/expiresAt top-level, y 3 SLOT_LOCK históricos liberados sin payload.slotStart/slotEnd. Los registros afectados son terminales; WEBHOOK_EVENT es append-only. No se modificaron ni migraron. Los writers actuales ya emiten los campos canónicos y sus hooks los validan; se endureció además la creación/validación de locks de reserva para rechazar intervalos ausentes o inválidos. No se detectaron tipos superiores incorrectos ni campos raíz desconocidos. resourceId vacío en DAYS_CACHE es intencional porque la clave representa un conjunto de recursos.

### Auditoría integral de colecciones — 27-11-2026

Se releen las 41 colecciones con paginación completa y consistentRead=true: 12 NATIVE (242 items) y 29 WIX_APP (489 items). En las colecciones propias, tras las dos correcciones descritas en el informe enlazado, no quedan discrepancias de tipo en los campos declarados. Persisten anomalías históricas en ledgers append-only y propiedades raíz no declaradas en tres colecciones; no se han reescrito. La colección WIX_APP StoreCatalog/Products omite variantsInfo en 24 items, pero el API oficial Catalog V3 confirma 24 productos y 30 variantes con correspondencia de los 24 IDs; no se parchea una colección administrada por Wix. Informe completo: [auditoría integral CMS 27-11-2026](audits/2026-11-27-full-cms-collections-audit.md).

Los datos actuales pertenecen al sitio designado por el propietario como entorno QA. No se consideran sintéticos por ser anteriores a una fecha de despliegue. Los registros nuevos de prueba deben llevar `PRUEBA-` o `QA-` en conceptos y referencias; la ausencia de marcador no convierte por sí sola un registro histórico en real ni autoriza a reclasificarlo.

**Acción de seguridad:** no modificar, completar, borrar ni reconciliar estos items desde esta auditoría. Los defectos de conformidad deben resolverse mediante los writers y procedimientos de recuperación autorizados, preservando append-only donde corresponda.

## 6. Contratos y límites de responsabilidad

- Bookings V2 gobierna las reservas nativas. CitasF2 es una proyección propia reconciliable; bookingId conserva la identidad nativa.
- Stores Catalog V3 gobierna catálogo e inventario comercial. No usar Stores V1 ni reactivar InventarioStockVenta/MovimientosInventario legacy.
- ServiciosCatalogo y ComplementosCatalogo son catálogos propios; no sustituyen los IDs nativos de Bookings o Stores.
- MapaStaff es el maestro propio discriminado por recordType para personal, terceros, gestoría y configuración del sistema. El esquema existe; la configuración fiscal singleton no está presente en los datos leídos.
- TransaccionesTPV representa la intención comercial del TPV. No acredita pago, movimiento de caja ni registro fiscal.
- MovimientosCaja es el ledger de movimientos físicos/fiscales. Su writer debe cumplir los campos required, transactionId e idempotencia.
- CajaActual es una proyección de sesión, no un ledger.
- HistoricoCierresZ y LibroAsientosContablesDetalle conservan evidencia de cierre/contabilidad; sus registros no deben sobrescribirse para corregir datos.
- ControlOperativo conserva locks, idempotencia, webhooks y compensaciones. Sus estados operativos pueden cambiar mediante procedimientos idempotentes, sin borrar evidencia.
- RegistroIntegracion conserva entrega y resultado de eventos externos; no es fuente transaccional.
- RegistrosHorariosStaff es el repositorio de registros laborales append-only; su contenido está vacío en este corte.

## 7. Referencias oficiales y navegación

- [Wix Data Collections API — List Data Collections](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/list-data-collections)
- [Wix Data Items API — Query Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items)
- [Wix Data Items API — Count Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/count-data-items)
- [Wix CMS — Data Collections](https://manage.wix.com/dashboard/188bed94-177c-4bc9-a9f0-35080d874f3e/wix-cms)

El diccionario extenso anterior y sus snapshots quedan en docs/archive como evidencia histórica. Para el estado físico actual prevalece este documento y debe renovarse con una nueva lectura consistente antes de cualquier migración o cambio CMS.


## 4. Colecciones AEAT requeridas por el código (no provisionadas)

[Verificado mediante lectura Wix API 2026-12-11] El catálogo actual del sitio Marian Madrid devuelve 42 colecciones. No aparecen los IDs `AeatFiscalLedger` ni `AeatFiscalOutbox`.

El código backend contiene hooks, contratos y writers para esas colecciones, pero su ausencia en el catálogo actual impide considerar operativa la persistencia fiscal. No crear colecciones ni modificar el CMS Live sin autorización expresa.

El contrato completo de campos, tipos, índices, permisos y activación está en [AEAT-CMS-COLLECTIONS-PROVISIONING.md](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md). Es una especificación pendiente, no una migración aplicada.

---

## 8. Auditoría live read-only — 2026-12-22

Ámbito: únicamente el sitio Marian Madrid, Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e. No se inspeccionan ni consideran otros sitios de la cuenta. Se consultó el catálogo y metadatos de colecciones; **no se leyeron registros ni valores personales y no se modificaron permisos**.

### 8.1 Recuento y divergencia con el snapshot anterior

La revalidación autenticada del 2026-12-30 devuelve **45 colecciones: 16 NATIVE y 29 WIX_APP**. El inventario NATIVE vigente es:

AeatFiscalLedger, AeatFiscalOutbox, CajaActual, CitasF2, ComplementosCatalogo, ConfigRegistroJornada, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, MapaStaff, MovimientosCaja, RegistroIntegracion, RegistrosHorariosStaff, ServiciosCatalogo, TransaccionesTPV y TrazabilidadEjecuciones.

**RawSourceOutbox no aparece en el catálogo actual** y no debe mantenerse en el inventario vigente.

El objeto `permissions` del catálogo de colecciones informa ADMIN para read/insert/update/remove en las 16 NATIVE. Sin embargo, la lectura específica `GET /wix-data/v1/permissions` devuelve los permisos item-level siguientes:
- `PRIVILEGED` en 13 colecciones: AeatFiscalLedger, AeatFiscalOutbox, CajaActual, CitasF2, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, MapaStaff, MovimientosCaja, RegistroIntegracion, RegistrosHorariosStaff, TransaccionesTPV y TrazabilidadEjecuciones.
- `CMS_EDITOR` en ComplementosCatalogo, ConfigRegistroJornada y ServiciosCatalogo.

La Data Permissions API define PRIVILEGED como administradores y usuarios con permisos especiales, y CMS_EDITOR como colaboradores con roles CMS. Para acciones sobre items, la lectura específica de Data Permissions debe distinguirse del objeto `permissions` de la colección. No se cambiaron ACL ni se probó el comportamiento de otros colaboradores. Véase [revalidación 2026-12-30](audits/2026-12-30-github-wix-members-cms-automations.md).

### 8.2 Esquema de las tres colecciones NATIVE añadidas

- AeatFiscalLedger — ledger fiscal append-only. Campos principales: environment, recordType, sequenceNumber, transactionId, numSerie, ledgerRecordId, previousRecordHash, recordHash, snapshotHash, payloadHash, snapshot, aeatHashFields, payloadXml, generatedAt, createdAt, traceId.
- AeatFiscalOutbox — entrega y conciliación. Campos principales: environment, transactionId, numSerie, ledgerRecordId, payloadHash, deliveryStatus, deliveryAttempts, retryCount, consultationStatus, createdAt, nextAttemptAt, lastAttemptAt, lastErrorCode, traceId y metadatos/resúmenes de respuesta AEAT y ConsultaLR.
- RawSourceOutbox — eventos originales y transporte. Campos principales: recordType, transportItemId, attempt, contentChecksum, occurredAt, eventId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, sourceModule, sourceCollection, sourceItemId, traceId, correlationId, idempotencyKey, schemaVersion, payload, payloadHash, deliveryStatus, deliveryAttempts, nextAttemptAt, deliveredAt, lastDeliveryError, testRunId.

Las tres colecciones devolvieron los cuatro permisos en ADMIN.

### 8.3 Hallazgo de privacidad en colecciones Wix Members

Las colecciones Wix App son colecciones de sistema y sus permisos no se pueden cambiar desde CMS. La revalidación del 2026-12-30 leyó sus esquemas, sin recuperar registros:
- Members/FullData: read=ANYONE. El esquema actual contiene loginEmail, phone, address, correo electrónico, fechas de nacimiento, custom_alergias-med, custom_checkinid, preferencias y comentarios.
- Members/PublicData: read=ANYONE. El esquema actual contiene custom_correo-electronico y firstName.
- Members/PrivateMembersData: read=SITE_MEMBER_AUTHOR; Wix la marca como colección deprecated.
- Recuentos agregados: FullData=13, PublicData=9. No se leyeron valores personales.
- No se pudo filtrar el recuento por privacyStatus (WDE0080: campo no filtrable); no se infiere la distribución PUBLIC/PRIVATE.
- La búsqueda de código de main no encontró referencias de aplicación a Members/FullData, Members/PublicData ni custom_alergias-med; las coincidencias fueron documentales.

**Acción de privacidad requerida:** revisar Site Members → Manage Member Info. Retirar/ocultar del perfil los campos sensibles que no deban formar parte de un perfil público, especialmente domicilio, alergias/medicación, fechas de nacimiento, check-in ID y correo. No borrar los campos maestros de Contacts ni sus valores. Si un dato sensible es necesario para prestar el servicio, definir finalidad, minimización y retención y custodiarlo en colección NATIVE restringida. La privacidad por campo de perfil no sustituye una prueba de acceso anónimo; Wix indica que el miembro puede cambiar su preferencia de privacidad.

No intentar cambiar los permisos fijos de Members/FullData o Members/PublicData. La remediación y prueba anónima siguen pendientes en [issue #2254](https://github.com/nachoortegazgz/marianmadridz/issues/2254). No se modificaron perfiles, CMS, permisos ni datos.

### 8.4 Límites de esta evidencia

Esta lectura acredita metadatos y permisos configurados de colecciones en el momento de la consulta. No acredita valores de privacyStatus por miembro, ausencia de datos ya almacenados, acceso efectivo de visitantes, permisos de aplicación Graph ni comportamiento Runtime. El root ESQUEMA_CMS.md sigue siendo histórico/supersedido; este documento conserva el snapshot anterior y añade la lectura live posterior.

### 8.5 Matriz completa de permisos live (45 colecciones)

La lectura del catálogo completo (45/45, sin paginación pendiente) devuelve esta matriz de permisos. Los permisos mostrados son los de Wix Data, no los roles de usuario en el front-end ni los permisos de acceso a registros individuales.

| Grupo / colecciones | read | insert | update | remove |
|---|---|---|---|---|
| 16 NATIVE: AeatFiscalLedger, AeatFiscalOutbox, CajaActual, CitasF2, ComplementosCatalogo, ConfigRegistroJornada, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, MapaStaff, MovimientosCaja, RawSourceOutbox, RegistroIntegracion, RegistrosHorariosStaff, ServiciosCatalogo, TransaccionesTPV | ADMIN | ADMIN | ADMIN | ADMIN |
| Blog/Categories, Blog/Posts, Blog/Tags | ANYONE | ADMIN | ADMIN | ADMIN |
| Bookings/Schedule, Bookings/Services, Bookings/Staff | ANYONE | ADMIN | ADMIN | ADMIN |
| CampaignManager/campaigns, CampaignManager/userConfig | ANYONE | ADMIN | ADMIN | ADMIN |
| Locations/Locations | ANYONE | ADMIN | ADMIN | ADMIN |
| Members/Badges | ANYONE | ADMIN | ADMIN | ADMIN |
| Members/FullData, Members/PublicData | ANYONE | ADMIN | ADMIN | ADMIN |
| Members/PrivateMembersData | SITE_MEMBER_AUTHOR | ADMIN | ADMIN | ADMIN |
| StoreCatalog/Brands, Categories, Info sections, Inventory, Product options & modifiers, Products, Ribbons, Variants | ANYONE | ADMIN | ADMIN | ADMIN |
| Stores/Collections, Stores/Products, Stores/Variants | ANYONE | ADMIN | ADMIN | ADMIN |
| eCommerce/Orders, Marketing/Coupons, Stores/InventoryItems, Stores/Orders | ADMIN | ADMIN | ADMIN | ADMIN |
| Forms/subscribers03 | ADMIN | ANYONE | ADMIN | ADMIN |

Los nombres completos de las colecciones se conservan en el catálogo API; en las filas agrupadas de StoreCatalog, los sufijos corresponden a StoreCatalog/<sufijo>. No se deben endurecer indiscriminadamente colecciones de catálogo que alimentan páginas públicas. El hallazgo prioritario de PII sigue siendo Members/FullData y Members/PublicData.

### 8.6 Páginas estáticas, slugs y límite de visibilidad de menú

La consulta live a ListStaticPages del sitio principal devolvió nueve páginas y published=false:

- Privacidad y Cookies (vd6cx): /politica-privacidad-texto.
- TPV (yl5th): /tpv.
- ZONA MARIAN (gn7mx): /zona-marian.
- También: /blog, /reserva-online, /inicio, /muy-pronto, /promociones, /cart-page.

El slug de privacidad coincide con PRIVACY_POLICY en src/public/widgetBridge.js. La lista estática no filtra páginas ocultas, protegidas o restringidas a miembros; por ello no acredita pertenencia ni visibilidad en el menú de navegación. La API devuelve published=false, por lo que tampoco acredita que esta revisión esté publicada en el dominio. No se debe concluir que TPV o ZONA MARIAN están visibles públicamente solo por aparecer en la lista.

No hay páginas estáticas separadas llamadas Aviso Legal, Términos o Política de Cookies; la página existente agrupa privacidad y cookies. Los documentos jurídicos de docs/legal/ son borradores y no equivalen a páginas publicadas.

### 8.7 Plan Wix y compatibilidad de jobs

GetSiteContext informa el plan como Premium, sin devolver el tier comercial exacto. No acredita Business Elite/Elite. La documentación oficial Velo establece que los planes Free y la mayoría de Premium permiten hasta 20 jobs con intervalo mínimo de una hora; Elite y Business Elite permiten hasta 30 y frecuencia mínima de cinco minutos.

En src/backend/jobs.config se detectaron cinco cron subhorarios:
- cleanExpiredRateLimits: cada 5 minutos.
- cleanExpiredDisplayTokens: cada 15 minutos.
- cleanExpiredBookingControl: cada 15 minutos.
- reconcileUnmarkedOrderCreatedEvents: cada 30 minutos.
- reconcileMissingConfirmedBookingProjections: minutos 15 y 45.

Hasta conocer el tier exacto, estos cinco jobs no se pueden certificar compatibles. El archivo define 17 jobs en total, por debajo del máximo de 20 de la mayoría de planes Premium, pero eso no elimina el límite de frecuencia. Perfil horario compatible recomendado si el tier es distinto de Elite/Business Elite (propuesto, no aplicado): cleanExpiredRateLimits = 0 * * * *; cleanExpiredDisplayTokens = 10 * * * *; cleanExpiredBookingControl = 20 * * * *; reconcileUnmarkedOrderCreatedEvents = 30 * * * *; reconcileMissingConfirmedBookingProjections = 45 * * * *. Mantener eventos/consumidores como vía primaria para latencia operativa; los cron quedan como recuperación/limpieza. No se modificó jobs.config ni se activó ningún job. Fuente oficial: https://dev.wix.com/docs/develop-websites-sdk/maintain-your-site/scale-your-site/about-developer-tool-feature-limitations.

### 8.8 Invocación de WebMethods y Preview

El conector Wix permite leer contexto y ejecutar APIs REST documentadas, pero no ofrece un disparador del runtime Velo para invocar un webMethod de este sitio Classic ni ejecutar su Preview local. ListStaticPages tampoco es un entorno de ejecución. La prueba Runtime del método debe ejecutarse en el runtime Wix/Preview; no se sustituye por una llamada REST administrativa ni por una prueba offline.

### 8.9 Revalidación de inventario y sincronización — 2026-12-30

La auditoría [GitHub–Wix, Members/CMS y Automations](audits/2026-12-30-github-wix-members-cms-automations.md) recoge la revalidación del catálogo de 45 colecciones, la discrepancia entre el objeto permissions y Data Permissions API, el esquema Members actual y la frontera de sincronización GitHub–Editor. El inventario Wix Automations devuelve 166 elementos (14 ACTIVE); su detalle y la inspección manual pendiente se mantienen en [auditoría Automations P0](audits/2026-12-30-wix-automation-p0-revalidation.md).


## 8.10 Reconciliación TPV y catálogos — lectura Wix 2026-12-31

Esta lectura posterior se realizó directamente contra el tenant Wix con Data Items Query y APIs nativas, en solo lectura. Los recuentos de esta sección superseden los snapshots históricos anteriores para estas colecciones; no modifica ni reclasifica registros.

| Colección/API | Recuento leído | Resultado |
|---|---:|---|
| `CajaActual` | 0 | No se devolvió singleton/proyección en la consulta CMS actual. |
| `MovimientosCaja` | 1 | Registro marcado `recordNature=qa-evidence`; la proyección solicitada no devolvió referencias transaction/session/order ni tipo de movimiento. |
| `TransaccionesTPV` | 8 | Los 8 registros son `status=simulated`, `sourceType=qa`, `recordNature=qa-evidence`, `requiresReconciliation=false`. Sus `orderId` son claves QA `TPV-*`, no GUID de Wix Orders. |
| `ControlOperativo` | 194 | Recuento del repositorio de locks/idempotencia/auditoría; no se modificaron estados. |
| `HistoricoCierresZ` | 0 | Sin cierres históricos devueltos en la consulta actual. |
| `CitasF2` | 24 | Proyección de reservas; la lectura no ejecutó liquidaciones. |
| `ServiciosCatalogo` | 95 | 94 IDs `serviceId`; 1 fila sin `serviceId`; 94 entradas de tipo SERVICE y 1 PRICING_PLAN. |
| `ComplementosCatalogo` | 71 | 71 IDs `addonId`. |
| Wix Bookings Services V2 (`hidden=false`) | 70 | Los 70 IDs nativos están presentes en `ServiciosCatalogo`; 24 IDs CMS adicionales no aparecen en el catálogo visible actual y los 24 tienen `clientHidden=true`. |
| Wix Stores Catalog V3 | 24 | Catálogo nativo de productos que consume el TPV. |
| Bookings add-ons | 34 | Los 34 IDs nativos observados están presentes en `ComplementosCatalogo`; 37 IDs CMS adicionales no aparecen en los grupos/add-on details de servicios visibles. |

### Interpretación

- La UI y `tpvCatalogo.web.js` consumen Bookings Services V2 y Stores Catalog V3; los catálogos CMS propios no son la autoridad de precios/venta del TPV.
- No faltan IDs de servicios ni add-ons nativos en sus colecciones CMS de referencia. Los 24 servicios CMS adicionales están marcados `clientHidden=true`; los 37 add-ons CMS no están referenciados por los servicios visibles. No se infiere su estado comercial ni se modifican.
- Los 8 registros de `TransaccionesTPV` y el registro de `MovimientosCaja` observado son evidencia QA, no ventas o cobros reales. No prueban el ciclo de conciliación comercial/físico.
- `CajaActual=0` y `HistoricoCierresZ=0` reflejan el resultado de esta consulta; no se crean singleton ni cierre como parte de una auditoría de solo lectura.
- No se borraron, actualizaron ni migraron filas CMS; tampoco se cambiaron ACL, productos, servicios, inventario, reservas o pedidos.

La auditoría de botones, WebMethods, Apps nativas, límites de pago y pruebas pendientes está en [auditoría TPV UI / Wix 2026-12-31](audits/2026-12-31-tpv-ui-native-wix-reconciliation.md). La lectura live no sustituye aceptación Runtime autenticada ni conciliación E2E de una operación autorizada.


### Revalidación física y de contenido — 2027-01-01

Consulta Wix Data API V2 autenticada con `consistentRead=true`; no se modificaron colecciones ni registros.

| Colección | Revisión | Campos | Items |
|---|---:|---:|---:|
| CajaActual | 24 | 87 | 1 |
| MovimientosCaja | 119 | 118 | 1 |

Ambas colecciones informan permisos de colección ADMIN y Data Permissions `PRIVILEGED` para read/insert/update/remove.

- `CajaActual`: singleton `SINGLE_ITEM_ID`, OPEN, 300 EUR; `recordNature=CAJA_ACTUAL`, `environment=OPERATIVO`, `fixtureId=CAJA-PRINCIPAL`, `testRunId` vacío, `snapshotSource=INITIAL_OPENING`, `cashMovementId` vacío. No cumple el contrato de bootstrap/reconciliación de fixture PRUEBA. No resetear.
- `MovimientosCaja`: 1 fila de 25 EUR, `recordNature=qa-evidence`, `environment=synthetic`, fixture y testRun presentes; no incluye marcador estándar `PRUEBA-AAAAMMDD-XXXXXXX` ni correlación session/order/transaction. El clasificador legacy actual no reconoce esa combinación como marcador PRUEBA.
- La presencia de `fixtureId/environment/commitSha/testRunId` en el esquema no sustituye el marcador estándar ni convierte automáticamente filas históricas en datos de prueba.

Este addendum supersede los recuentos/contenidos live anteriores de las colecciones indicadas, que conservan valor histórico con sus fechas originales.
