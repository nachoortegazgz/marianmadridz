# Checklist de revisión del informe de bugs — 2026-12-13

**Fuente principal:** `docs/audits/2026-12-13-PERPLEXITY-BUG-RECONCILIATION.md`  
**Contraste operativo:** `docs/STATE-NOW.md` y `docs/operations/SHAREPOINT-RAW-QA-PROVISIONING.md`  
**Propósito:** convertir la reconciliación en una cola ejecutable, evitando reabrir diagnósticos obsoletos y separando evidencia de código, CI y Wix Runtime.

## Reglas de cierre

- [ ] **CÓDIGO**: cambio implementado y revisado en la rama/PR.
- [ ] **CI**: gates requeridos en SUCCESS para el SHA exacto.
- [ ] **RUNTIME**: comportamiento observado en Wix Preview/Runtime con evidencia reproducible.
- [ ] **DATOS/CMS**: lectura/contrato validado antes de migrar o retirar compatibilidad.
- No marcar una incidencia como cerrada por tener solo tests offline.
- No cambiar datos reales, activar escritores, publicar, ejecutar cobros ni habilitar fiscalidad como parte de esta checklist sin autorización y entorno de prueba aprobados.

## A. Incidencias del informe (BUG-001 a BUG-016)

| Hecho | Estado de partida del informe | Revisión y criterio |
|---|---|---|
| [ ] BUG-001 — Add-ons Bookings V2 en F1/F2 | PARCIAL | Consolidar con BUG-010. Verificar payload, aceptación nativa y persistencia real. No cerrar con test de forma del objeto. **P0 Runtime**. |
| [ ] BUG-002 — Compensación/cancelación elevada | CORREGIDO EN CÓDIGO | Mantener cerrado en código; incluir cancelación compensatoria en la prueba de fallo post-creación. No confundir wrapper elevado con éxito de Runtime. |
| [ ] BUG-003 — Creación elevada de reservas | CORREGIDO EN CÓDIGO | Mantener cerrado en código; verificar el recorrido F1/F2 en Runtime. No reintroducir doble llamada/fallback. |
| [ ] BUG-004 — Envío de paquetes fiscales/email | OBSOLETO / RUTA NO EXISTE | No corregir la ruta antigua. Solo reabrir si el envío vuelve al alcance: localizar módulo vigente y probar codificación/Runtime antes de activarlo. Fuera del MVP. |
| [ ] BUG-005 — Escritor/cierre de inventario | CERRADO COMO DEUDA OBSOLETA | No crear colección ni escritor por una constante huérfana. Inventario fuera del MVP hasta decisión expresa de alcance. |
| [ ] BUG-006 — Acceso directo a wix-data | CERRADO EN CÓDIGO CON GUARDIA GLOBAL | Conservar guardia SSOT-09 y comprobarla en CI. Reabrir solo ante regresión en módulo backend activo; no contar tests/mocks. |
| [ ] BUG-007 — suppressAuth/suppressHooks | CERRADO EN CÓDIGO CON GUARDIA GLOBAL | Conservar guardia SSOT-09 y comprobación CI. No aceptar usos ejecutables en runtime. |
| [ ] BUG-008 — Concurrencia de locks de reserva | PARCIAL | Test CAS offline no prueba dos sagas simultáneas. Ejecutar dos solicitudes Runtime sobre el mismo slot y demostrar un solo ganador. **P0**. |
| [ ] BUG-009 — Checkout, pago y reconciliación | PARCIAL | Ejecutar pago aprobado, rechazado, retorno incompleto, abandono y reintento; verificar estados de reserva y CitasF2. **P0**. |
| [ ] BUG-010 — Contrato de add-ons | CORREGIDO EN CÓDIGO; RUNTIME PENDIENTE | Fusionar seguimiento con BUG-001. Una única incidencia, tres pruebas: payload raíz, aceptación Bookings V2 y persistencia. **P0 Runtime**. |
| [ ] BUG-011 — Fallbacks fiscales/contables legacy | PENDIENTE | Inventariar colecciones y campos reales antes de retirar compatibilidad. Documentar mapeo campo a campo, consumidores y estrategia de migración. **P1**. |
| [ ] BUG-012 — Proyección contable en ruta antigua | OBSOLETO / RUTA Y SÍMBOLO NO LOCALIZADOS | No implementar sobre `contabilidad.js` ni símbolo inexistente. Localizar módulo/contrato actual antes de reabrir; mantener fuera del MVP si no hay alcance aprobado. |
| [ ] BUG-013 — Firma externa Veri*Factu | DIFERIDO; NO BLOQUEA MVP NO FISCAL | Mantener aislado y desactivado. No habilitar firma ni remisión AEAT hasta validar proveedor, secretos, contrato y pruebas fiscales específicas. |
| [ ] BUG-014 — Catálogo CMS vs Bookings | SUPERADO POR RECONCILIACIÓN LIVE (corte 2026-12-13) | Mantener como snapshot validado: 94/94 IDs enlazados y duraciones coincidentes en el corte documentado. No inferir sincronización futura; definir revalidación ante cambios de catálogo. |
| [ ] BUG-015 — Alias COLLECTIONS | CORREGIDO EN CÓDIGO | Mantener grupos canónicos BUSINESS_COLLECTIONS / OPERATIONAL_COLLECTIONS. Guardar aserción contra reintroducción del alias. |
| [ ] BUG-016 — Páginas Wix supuestamente vacías | PARCIAL / DIAGNÓSTICO ORIGINAL INEXACTO | No borrar páginas por tamaño de controlador. Inspeccionar Inicio y Mis reservas en Wix Editor; preservar páginas nativas Bookings y verificar páginas dinámicas identificadas. |

## B. Cierre P0 — bloquea liberación de reservas

- [ ] Ejecutar reserva simple en Wix Runtime con datos de sandbox.
- [ ] Ejecutar reserva dual F1/F2 en Wix Runtime.
- [ ] Verificar mismo `pairToken`, recurso/profesional previsto y gap exacto entre F1 y F2.
- [ ] Verificar que la reserva F2 y sus add-ons son aceptados y persistidos por Bookings V2.
- [ ] Repetir la petición con el mismo `pairToken`; demostrar ausencia de duplicados en reservas y proyección CitasF2.
- [ ] Lanzar dos solicitudes concurrentes al mismo slot; demostrar que solo una saga crea la reserva.
- [ ] Forzar fallo tras crear F1; comprobar compensación, estado reconciliable y liberación de todos los locks.
- [ ] Probar checkout con pago aprobado.
- [ ] Probar checkout con pago rechazado.
- [ ] Probar retorno incompleto, abandono y reintento.
- [ ] Comprobar transición coherente de reserva y CitasF2 en cada escenario.
- [ ] Verificar roles efectivos y que respuestas públicas no filtran secretos ni stack traces.
- [ ] Guardar artefactos, trazas anonimizadas, SHA de código y fecha del Runtime probado.

## C. Cierre P1 — deuda y calidad

- [ ] Inventariar imports/llamadas directas `wix-data`, `suppressAuth` y `suppressHooks` en módulos runtime activos; separar tests/mocks.
- [ ] Confirmar que SSOT-09 se ejecuta en CI y falla ante regresiones.
- [ ] Resolver el alcance de inventario; no crear escritor/colección mientras permanezca fuera del MVP.
- [ ] Inventariar CMS y revisar fallbacks fiscales/contables campo a campo antes de retirar compatibilidad.
- [ ] Revalidar catálogo CMS vs Bookings por IDs y duraciones después de cambios relevantes.
- [ ] Inspeccionar en Wix Editor Inicio y Mis reservas; registrar capturas/resultado y preservar superficies nativas de Bookings.
- [ ] Localizar sustitutos vigentes de rutas/símbolos obsoletos solo si vuelven a entrar en alcance.

## D. Fuera del MVP / no activar

- [ ] Mantener Veri*Factu, firma externa y remisión AEAT desactivados hasta aprobación y validación fiscal separada.
- [ ] Mantener proyección/automatización contable fuera de alcance hasta contrato aprobado por gestoría.
- [ ] Mantener cierres/escritor de inventario fuera de alcance salvo decisión expresa.
- [ ] No reconstruir envío de paquetes fiscales/email sobre rutas antiguas sin localizar la implementación vigente.

## E. Dependencias de integración M365/SharePoint (contexto operativo más reciente)

Estos puntos proceden de `docs/STATE-NOW.md` y de la provisión QA; no son bugs BUG-001..016, pero condicionan el despliegue de la integración:

- [ ] Provisionar y aprobar el contrato CMS `RawSourceOutbox` en el sitio Wix de QA decidido. La colección no existe en el sitio Marian Madrid inspeccionado; no redirigir a `RegistroIntegracion` ni `AeatFiscalOutbox`.
- [ ] Probar adquisición de token app-only desde Wix y acceso efectivo al sitio QA con `Sites.Selected: write`; el grant confirmado no demuestra que Wix pueda adquirir/usar el token.
- [ ] Ejecutar Wix Runtime RAW: reserva idempotente, entrega create-only, read-back y SHA-256.
- [ ] Probar recibo de entrega, reintentos, concurrencia y recuperación.
- [ ] Auditar acciones de Power Automate PA-01..PA-05; mantener los flujos desactivados hasta demostrar que solo alertan/conciliación y no duplican escrituras.
- [ ] Verificar ACL efectivas por identidad, retención, auditoría y protección contra borrado antes de producción.
- [ ] Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta superar las pruebas sintéticas aprobadas.
- [ ] No escribir ni redirigir datos a `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`.

## Dictamen de revisión

**Prioridad real:** P0 Runtime de reservas primero; P1 de integridad CMS y guardias después; trabajo fiscal, contable e inventario se mantiene separado del MVP. Las rutas inexistentes se retiran del backlog activo y se registran como deuda obsoleta, no como bugs de código pendientes.

**Estado de liberación:** **NO-GO** hasta completar los P0 Runtime y las pruebas de integración que correspondan. Los estados de código/CI no equivalen a certificación de Wix Runtime.

**Nota de vigencia:** el informe base declara el HEAD auditado `5e553bd1f1a7f50b98d5a05d96682137d1399a4c`; antes de cerrar cualquier punto debe contrastarse con el HEAD vigente de `main` y con el artefacto/runtime que se está probando.
