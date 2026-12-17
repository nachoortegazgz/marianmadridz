# Estado vigente — 17/12/2026 03:40 CET

## Baseline funcional histórica verificada

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de aceptación funcional; no sustituye al HEAD actual ni acredita pruebas online).

## Baseline GitHub verificada

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `main`.
- HEAD base al inicio de la reconciliación: `a211a5e939664298af9534729c16fc14ddf5478b` (antes de PR #1433).  
- Última consolidación documental: PR #1433, merge `7cd28203de5a738b190ca61e0b6d86d8e72edccf`.
- Último commit: merge de PR #1432, `docs: add master knowledge base SSOT`.
- Runs `push` asociados a este SHA:
  - Backend offline quality gates #8689: **SUCCESS**.
  - Documentation quality #1484: **SUCCESS**.
  - Secret scanning #7942: **SUCCESS**.
- PR abiertas: **0**.
- Issues abiertos: **30**. Se mantienen abiertos porque los criterios pendientes incluyen aceptación Wix Runtime, evidencia M365, fiscal, seguridad o conciliación. No cerrar por CI/documentación únicamente.

## Invariantes de seguridad

Verificados en `src/backend/internalConfig.js`:

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`; entorno permitido `TEST_EXTERNAL`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`.
- `CMS_DRAFT_MAINTENANCE_ENABLED = true`, limitado por allowlist de colecciones propias. La bandera no demuestra que el sitio siga en Draft; deshabilitar y verificar antes de publicar.
- `RELEASE: NO-GO`.

No activar captura RAW, entrega Graph, escritores fiscales, fichaje, notificaciones, automatizaciones externas ni publicación Wix por superar CI.

## Fase 1 — Core, CMS y TPV

El modelo de caja mantiene la misma colección física `MovimientosCaja`; No hay dos colecciones físicas ni una caja unificada. La implementación y los contratos offline integrados en main tienen CI verde. La política CMS Draft es allowlisted y no habilita colecciones Wix Apps ni acceso anónimo. La validación Wix Runtime, sincronización real Velo y comprobación de Draft siguen pendientes. No confundir éxito offline con aceptación runtime.

## Fase 2 — Wix Preview / Runtime

Pendiente:
- Confirmar estado Draft/Preview actual y SHA sincronizado en Velo.
- Ejecutar recorridos autenticados read-only para reservas simple/dual y TPV.
- Completar Playwright autenticado, sin crear reservas comerciales, pagos, reembolsos, borrados ni notificaciones externas.
- Validar lifecycle nativo F2, Cart V2, expiración y pago tardío en un entorno Bookings no productivo soportado.
- No afirmar runtime PASS con mocks/fixtures.

## Fase 3 — Microsoft 365 / SharePoint

- Sitio y biblioteca canónicos identificados; ocho raíces funcionales confirmadas por lectura delegada 17/12.
- Existe un árbol histórico `_QA_SINTETICO` bajo `08_Auditoria_y_Trazabilidad` según read-back anterior. Queda fuera del diseño de destino y del router objetivo; su eliminación física no se ha ejecutado y requiere inventario/retención y operación separada.
- Particiones 2026/2027, incluidas `2026/12` y `2027/01`, verificadas en esos siete dominios.
- Faltan los subárboles QA de inventario (06) y laboral (07).
- ACL observadas parcialmente: 06 Integrantes=write; 08 Integrantes=read; QA bajo 08 Integrantes=read; 07 solo Propietarios visible. No se acredita rol append-only personalizado.
- Grant de recurso Graph `Sites.Selected: write` para la app Wix no verificado.
- Workflow protegido exact-drive presente, pero ejecución y read-back físico no acreditados.
- Power Automate: inventario y revisión de triggers/actions/conexiones pendientes. No afirmar que los flujos existentes estén operativos o validados.
- Round-trip Wix → Graph → SharePoint, SHA-256 read-back e idempotencia física pendientes.

No usar el conector path-based que escribe en la biblioteca predeterminada `Documentos` para provisionar la biblioteca fiscal.

## AEAT / fiscalidad

El núcleo AEAT no se declara certificado. Producción no aprobada; writers fiscales deshabilitados. Siguen pendientes validaciones oficiales de esquemas/firmas/QR, pruebas externas, runtime y aprobación profesional. No alterar históricos ni realizar escrituras fiscales reales.

## Issues y cierre

Los 30 issues abiertos siguen representando criterios no acreditados. Los cierres requieren evidencia por issue: tests, runtime, read-back, aprobación de negocio o prueba de tenant según el caso. No borrar issues ni cerrar por antigüedad, documentación o CI.

## Dictamen

**Repositorio:** consolidado; 0 PR abiertas; CI de main 3/3 SUCCESS.  
**Integración Wix Runtime/M365/AEAT:** aceptación incompleta.  
**Release:** **NO-GO**. Release comercial permanece **NO-GO**. Mantener fail-closed y no habilitar escrituras comerciales, fiscales o externas.


## Power Automate — catálogo normativo vigente (17-12-2026)

- La única especificación implementable PA-01..PA-05 está en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).
- Los diseños anteriores de recepción HTTP, escritura de archivos por PA, precreación QA, correo de proveedores, Cierre Z/PA-02B y evidencia laboral quedan retirados de este catálogo.
- No se ha inspeccionado ni eliminado ningún flujo del tenant. Los nombres Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO y FLUJO REGISTRO CONTA siguen requiriendo inventario read-only y análisis de dependencias.
