> **Estado actualizado:** auditoría de precondiciones histórica (2026-12-08). La implementación del serializador determinista y del parser de respuestas se incorpora en `aeatRecordBuilder.js` y `services/aeat_validator/validator.py`; los apartados de pendientes deben interpretarse contra el código vigente de esta rama.

# V1.1 — Puerta de contrato para generación XML AEAT

**Fecha de auditoría:** 2026-12-08  
**Rama base:** `main`  
**Estado:** V1.1 NO IMPLEMENTABLE DE FORMA SEGURA TODAVÍA. Se completa esta auditoría de precondiciones; no se crea un XML builder especulativo ni se conecta ningún writer.

## 1. Diagnóstico exacto

### 1.1 Artefactos y validación XSD

- `docs/integraciones/aeat-artifacts/2026-12-08/official/` contiene los XSD/WSDL oficiales fijados por manifiesto y SHA-256.
- `src/backend/aeatSchemaRegistry.js` fija `AEAT-TikeV1.0` y el digest del bundle.
- `services/aeat_validator/validator.py` valida XML contra esquemas locales con parser seguro, bloqueo de DTD/entidades/red y errores sanitizados.
- `src/backend/aeatSoap.js` exige atestación XSD correlacionada con el SHA-256 del payload y el digest del bundle antes de construir el sobre SOAP.
- No existe evidencia de un generador de `RegistroAlta`, `RegistroAnulacion` o `RegFactuSistemaFacturacion` que transforme el snapshot de negocio a XML. El SSOT reconoce que la generación de XML sigue sin implementar.

### 1.2 Snapshot fiscal actual

Archivo: `src/backend/eventLog.js`.

Símbolo: `_buildFiscalPayloadSnapshot()`.

El writer construye un snapshot inmutable `payloadFiscal` con datos de emisor, destinatario, serie, fecha, tipo de factura, importes, desglose, régimen, calificación, sistema informático y referencias de rectificación. Por tanto, existe una fuente interna candidata para el mapping; no equivale todavía a un DTO AEAT aprobado.

La función aplica defaults que no pueden convertirse silenciosamente en reglas XML:
- `tipoFactura`: fallback `F1`.
- `claveRegimen`: fallback `01`.
- `calificacionOperacion`: fallback `S1`.
- `emitidaPorTerceroODestinatario`: fallback `E`.
- El writer también completa serie/fecha con valores de secuencia/fecha local cuando la entrada no los aporta.

Estos valores pueden ser correctos en ciertos supuestos, pero la auditoría no acredita que sean correctos para cada factura F1/F2, rectificativa, operación exenta/no sujeta o expedición por tercero. El generador XML no debe tratar estos fallbacks como datos fiscalmente confirmados.

### 1.3 Colisión de huellas

Archivos: `src/backend/eventLog.js`, `src/backend/fiscalHashPayload.js`, `src/backend/securityEngine.js`, `src/backend/aeatHash.js`.

El writer:
1. lee el hash anterior del ledger interno mediante `readMovementHash(previous)`;
2. genera el payload interno mediante `buildEventLogFiscalChainPayload()`;
3. calcula `movementHash` mediante `hashChain()`;
4. persiste `hash: movementHash` y asigna ese mismo valor a `payloadFiscal.huella`; `payloadFiscal.huellaAnterior` recibe `previousRecordHash`.

El propio código de `fiscalHashPayload.js` documenta que su cadena pertenece al ledger interno. Incluye campos adicionales al subconjunto AEAT. El contrato oficial `aeatHash.js` está separado y no participa en este writer.

**Conclusión:** `payloadFiscal.huella` y `huellaAnterior` no se pueden reutilizar como huella AEAT. El builder XML no debe consumirlos como `Huella` / `HuellaRegistroAnterior`. No recalcular ni renombrar hashes históricos.

### 1.4 Alta frente a anulación / rectificación

Documento de referencia: `docs/qa/2026-11-27-p0-fiscal-transaction-contract.md`.

Sigue sin existir un contrato único probado que resuelva:
- qué eventos del writer producen `RegistroAlta` y cuáles producen `RegistroAnulacion`;
- la relación entre `R1`–`R5`, factura rectificativa y registro de anulación;
- cuándo el reembolso es un movimiento económico, una factura rectificativa o una anulación del registro;
- el origen inmutable de la factura original y los datos exactos que deben repetirse en la rectificación.

No se puede deducir `RegistroAnulacion` de un `movementType=REEMBOLSO` ni de un importe negativo.

## 2. Contrato de entrada que debe cerrarse antes del XML builder

La generación debe aceptar un DTO fiscal inmutable, validado en backend, derivado del documento emitido y del snapshot original; no debe aceptar campos fiscales enviados por el navegador como autoridad.

| Dominio | Fuente candidata observada | Condición de entrada |
|---|---|---|
| Emisor | `payloadFiscal.idEmisorFactura`, `nombreRazonEmisor` | Identidad legal verificada y coherente con el singleton fiscal |
| Destinatario | `nifDestinatario`, `nombreRazonDestinatario`, `domicilioDestinatario` | Regla de identificación según tipo de factura y supuestos legales |
| Factura | `numSerieFactura`, `fechaExpedicionFactura`, `fechaOperacion`, `tipoFactura` | Serie/fecha/tipo confirmados; F1/F2 no se infieren |
| Rectificación | `tipoRectificativa`, `idFacturaAnterior`, `numSerieFacturaAnterior`, `fechaExpedicionFacturaAnterior` | Clasificación jurídica y referencia a original comprobadas |
| Importes | `importeTotal`, `baseImponibleOImporteNoSujeto`, `cuotaTotal`, `desgloseDetallado` | Desglose completo, céntimos exactos y conciliación aritmética |
| Impuestos | `claveRegimen`, `calificacionOperacion`, `operacionExenta`, `inversionSujetoPasivo`, `causaNoSujeta` | Claves AEAT explícitas, sin fallback implícito |
| Encadenamiento AEAT | No existe campo/cadena AEAT independiente acreditada en el writer | Persistir y leer head AEAT independiente del hash interno |
| Sistema informático | `payloadFiscal.sistemaInformatico` | Configuración legal verificada, no fixture PRUEBA |
| Fecha de generación | `fechaHoraHusoGenRegistro` | Timestamp de generación inmutable con offset Europe/Madrid |

La tabla identifica candidatos de origen, no certifica que el esquema actual CMS contenga todos los datos ni que el mapping sea completo.

## 3. Trabajo que sí puede ejecutarse ahora

1. Mantener el registry y los XSD fijados; no volver a descargarlos ni alterar el bundle sin cambio oficial comprobado.
2. Mantener el validador aislado y fail-closed.
3. Preparar fixtures XML positivos solo cuando procedan de ejemplos oficiales AEAT o de snapshots sintéticos completos marcados PRUEBA, con todos los campos explícitos y sin NIF real.
4. Implementar primero el contrato de snapshot/DTO y el encadenamiento AEAT independiente.
5. Después construir XML por tipo, validar localmente contra XSD y guardar la atestación con el digest exacto del payload.
6. Solo después integrar el resultado en el outbox fiscal append-only; no reutilizar el outbox C3/SharePoint como transporte fiscal sin contrato específico.

## 4. Criterios de aceptación V1.1

- [ ] DTO de entrada tipado y cerrado; rechaza campos desconocidos, ausentes o contradictorios.
- [ ] Sin defaults fiscales implícitos para F1/F2, régimen, calificación, exención, destinatario ni rectificación.
- [ ] Serie y fecha provienen del documento fiscal emitido; no de reloj/contador sustituto durante la serialización.
- [ ] Cadena AEAT propia, persistida de forma append-only y separada de `hash`/`previousRecordHash` internos.
- [ ] Vectores oficiales de huella Alta/Anulación y pruebas de primer registro/encadenamiento.
- [ ] XML UTF-8 determinista, orden XSD exacto, escaping XML correcto y sin DTD/entidades.
- [ ] Validación positiva y negativa con XSD local fijado; la atestación cubre los bytes exactos.
- [ ] Pruebas separadas para F1, F2, rectificativas y anulación; ningún tipo se deduce solo de reembolso.
- [ ] No se altera ni recalcula ningún registro histórico.
- [ ] No se conecta a Wix Live ni a AEAT en esta fase.

## 5. Impacto y límites

- No se modifica `MapaStaff.CONFIG_SISTEMA_FISCAL`, ninguna colección CMS ni los writers actuales.
- No se emiten facturas, no se crean registros AEAT y no se remite información.
- No se genera QR tributario desde registros que no sean facturas emitidas.
- La validación XSD offline no acredita que AEAT acepte un registro.
- La compatibilidad con Wix Preview/CLI y el servicio externo siguen sin comprobarse en esta auditoría.

## 6. Fuentes primarias

- [Orden HAC/1177/2024 — BOE, artículos 10, 11 y 13 y anexo](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138).
- [AEAT — contenido del Registro de facturación de alta](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/contenido-registro-facturacion-alta_.html).
- [AEAT — FAQ de registros de facturación de alta](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/registros-facturacion-alta.html).
- [AEAT — especificación de remisión, versión 1.0.3](https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Veri-Factu_Descripcion_SWeb.pdf).
