# Auditoría — desbloqueo de anotaciones CMS QA

**Fecha:** 2026-12-24  
**PR:** [#1702](https://github.com/nachoortegazgz/marianmadridz/pull/1702)  
**Baseline:** `main@c9e16acabab76ac9db8603ff702a4d64a879bfbe`  
**Rama:** `fix/unblock-cms-qa-annotations`

## Hallazgo

El writer de creación de anotaciones combinaba tres capas de autorización: `Permissions.Anyone` como transporte, `requireTpvStaffCollaboratorAccess` como autorización de negocio duplicada y `adminDraftInsertItem` con scope temporal condicionado al modo de mantenimiento CMS Draft. El resultado era que una anotación sintética ordinaria podía quedar bloqueada por una política de mantenimiento que no corresponde a su ciclo de vida.

## Cambio propuesto

- Los WebMethods de crear, leer y limpiar anotaciones usan `Permissions.Admin`; la autorización de invocación se delega a Wix.
- La creación utiliza `insertItem` del DAL canónico, read-back fuerte e idempotencia existente.
- La única ampliación del DAL es añadir `QAE2ESimulaciones` a la lista de colecciones permitidas para INSERT.
- Se elimina la comprobación duplicada de roles TPV/Bookings y la dependencia del scope Draft en el flujo de inserción.
- Se conservan validaciones de UUID, marcador QA, escenario, estado, SHA, evidencia escalar y proyección allowlisted sin PII.
- Cleanup no se convierte en borrado general: permanece administrativo, explícito, limitado a filas sintéticas conformes, protegido contra la tanda heredada y con verificación posterior.

## Aislamiento fiscal

No se modifican `AeatFiscalLedger`, `AeatFiscalOutbox`, `AEAT_TPV_FISCAL_WRITES_ENABLED`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED`, el entorno `TEST_EXTERNAL`, módulos SIF/Veri*Factu, QR, firma, writers ni remisiones. La política fiscal conserva sus validaciones y bloqueos propios.

## Archivos

- `src/backend/qaE2eAnnotations.web.js`
- `src/backend/internalConfig.js`
- `src/backend/tests/qa-e2e-annotations.contract.test.mjs`
- `docs/architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md`
- `docs/STATE-NOW.md`
- `docs/INDEX.md`

## Verificación

- [Código versionado] Cambios presentes en la rama indicada; PR #1702 abierta.
- [CI] El primer run de documentación y el job de platform guards fallaron por el enlace a este documento de auditoría todavía no creado. El fallo no fue de las pruebas de plataforma; el checker detectó el destino local ausente. Corregido al añadir este archivo.
- [CI] Backend offline quality gates seguía ejecutándose al registrar esta auditoría; resultado final pendiente.
- [Runtime Wix / tenant] No ejecutado. No se afirma que la escritura CMS ya funcione en Runtime ni que los permisos efectivos del sitio se hayan modificado.

## Límites

No se modificaron permisos de colección en Wix, datos CMS, roles, automatizaciones, notificaciones, SharePoint, pagos ni publicación. Los WebMethods quedan limitados a Wix Admin; la disponibilidad efectiva para el actor depende de los permisos Wix y deberá comprobarse en Runtime. No se fusionó la PR ni se publicó Wix.
