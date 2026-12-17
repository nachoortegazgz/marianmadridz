# Estado vigente — 2026-12-17

## Baseline verificada

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de aceptación funcional; no sustituye al HEAD actual ni acredita pruebas online).

- Rama rectora: `main`.
- HEAD: `5765a78d446467761ad44e52b29e2bf42861bc79`.
- CI de `push` sobre ese SHA: Backend offline quality gates SUCCESS (run `49956396749`); Documentation quality SUCCESS (`49956396744`); Secret scanning SUCCESS (`49956396732`).
- PR abiertas en la consulta: 0.
- PR #1430 integró por squash la preparación M365 Fase 3. No quedan PR abiertas en el corte.
- La última modificación de código de este HEAD se limita a scripts M365, pruebas contractuales/offline y documentación operativa. No modifica `src/backend/aeat*.js` ni `services/aeat_validator/`.

## Invariantes de seguridad — confirmadas en el código de main

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`; el entorno permitido por configuración es `TEST_EXTERNAL`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`.
- `RELEASE: NO-GO`.
- Release comercial permanece **NO-GO**.

No activar captura RAW, entrega Graph, escritores fiscales, jornada, automatizaciones externas ni publicación Wix como consecuencia de superar CI.

## Fase 1 — seguridad CMS/TPV

- El modelo de caja mantiene la misma colección física `MovimientosCaja`; No hay dos colecciones físicas ni una caja unificada. Esta precisión conserva la semántica del modelo y no habilita escritores fiscales.

Integrada en main. La política CMS Draft es específica para colecciones allowlisted y no habilita producción. Los endpoints legacy fiscales de caja permanecen fail-closed. La protección de `CajaActual/CAJA_PRINCIPAL` contra borrado se mantiene. CI offline no equivale a aceptación Wix Runtime.

## Fase 2 — Wix Preview / Runtime

Código y contratos offline integrados; aceptación online pendiente. Requiere sincronizar Velo con el SHA indicado, confirmar Draft sin publicar, ejecutar pruebas autenticadas de CMS/identidad y Playwright en modo read-only para reservas simple/dual y TPV. No realizar reservas comerciales, cobros, reembolsos, borrados ni notificaciones externas.

El último estado Wix comunicado en auditorías previas era Draft; no se ha hecho una lectura Wix en esta auditoría de GitHub, por lo que debe confirmarse antes de probar.

## Fase 3 — Microsoft 365

- PR #1430 fusionada: provisión segura de árbol QA, rol SharePoint append-only y contratos de diez rutas lógicas.
- El provisioner usa VerifyOnly por defecto; solo `-Mode Apply` habilita creación/renombrado de los alias QA aprobados.
- El script ACL es preview por defecto; solo `-Apply` cambia asignaciones.
- Las diez rutas son dominios lógicos sobre ocho raíces físicas; no crear diez raíces adicionales.
- Los scripts de tenant, el read-back ACL, el grant app-only `Sites.Selected`, el round-trip físico y el inventario de Power Automate siguen pendientes de ejecución/evidencia en M365. CI no demuestra cambios físicos en SharePoint ni flujos activos.

## AEAT / fiscalidad

El núcleo AEAT no ha sido modificado por la consolidación M365. Los gates fiscales siguen deshabilitados y la aprobación productiva es false. La certificación SIF/Veri*Factu, la validación oficial de XSD/firmas/QR y la aceptación Runtime siguen pendientes. No declarar cumplimiento fiscal completo.

## Deuda y aceptación

No se elimina código legacy solo por antigüedad o por ausencia de referencias aparentes: requiere prueba de no uso y tests. Los workflows actuales pasan ESLint dentro de Backend offline quality gates. No se ha ejecutado una auditoría de cobertura adicional fuera de CI.

## Dictamen

**Listo para ejecución controlada del operador en Wix Preview y M365 QA, sujeto a las comprobaciones de esta documentación. No listo para publicación ni producción. RELEASE: NO-GO.**
