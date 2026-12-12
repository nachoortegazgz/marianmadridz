# Hito: preparación segura para pruebas online read-only

Fecha de auditoría: 2026-12-12  
Main tras merge: `b302d6f5c13172d0dfe4bab2e0be065e5fa7ec25`  
Repositorio: `nachoortegazgz/marianmadridz`  
PR fusionada: [#1158](https://github.com/nachoortegazgz/marianmadridz/pull/1158)  
Estado: **PR #1158 fusionada; barrera Capa 3 activa; CI de PR y sondeos online GET-only completados; certificación de solo lectura global bloqueada por cron jobs y permisos pendientes.**

## Alcance y regla de seguridad

Wix es el SSOT. SharePoint es la capa externa de archivo/consulta. Esta fase no prepara datos, no entrega paquetes, no ejecuta operaciones comerciales y no envía datos a AEAT.

No se ejecutaron escrituras en Wix, Microsoft Graph, SharePoint ni AEAT. No se crearon ni modificaron colecciones, listas, carpetas, archivos, permisos, secretos, reservas, pedidos, pagos, facturas, cierres o fichajes.

La barrera `EXTERNAL_INTEGRATION_READ_ONLY = true` sigue activa. Bloquea, antes de leer datos fuente, las dos operaciones Capa 3 que escriben el outbox Wix o entregan paquetes a Graph/SharePoint. No convierte por sí sola el resto de los procesos de negocio Wix en read-only.

## Código y CI

Cambios fusionados en main mediante PR #1158:
1. `src/backend/internalConfig.js`: latch Capa 3 activado.
2. `src/backend/exports/exportCore.js`: `prepareExternalRegistryPackageInternal` y `deliverExternalRegistryPackageInternal` fallan con `C3_READ_ONLY_MODE` antes de efectos laterales.
3. `src/backend/tests/readonly-ecosystem-gate.test.mjs`: cuatro pruebas de contrato.
4. Informe de auditoría y actualización del estado operativo.

Verificación de ejecución:
- Backend offline quality gates: **success** (run [48900587989](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48900587989), HEAD de PR fusionado).
- Secret scanning / Gitleaks full-history: **success** (run [48900588112](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48900588112), HEAD de PR fusionado).
- Runner canónico: `run-all.mjs` descubre `*.test.mjs`; la suite offline completa pasó.
- Layer 1, Layer 2, validación de compatibilidad VeriFactu, dependencias críticas, validadores Wix eCommerce/TPV y ESLint: **success**.
- Auditoría npm: **skipped** por configuración del workflow en evento pull request; no se interpreta como auditoría de vulnerabilidades superada.
- El workflow certifica pruebas offline/SDK/lint, no Wix Preview/Runtime ni un E2E comercial real.

## Wix: sondeo online GET-only

Sitio consultado: Marian Madrid Peluquería y Estética, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. Wix devuelve estado **Draft**, Velo habilitado, EUR, idioma es-ES y zona horaria Europe/Madrid.

Aplicaciones nativas: 9 (Stores Catálogo V3, Invoices V1, Bookings, Payments, Forms & Payments, Members Area, Gift Cards, Blog y Promote SEO).

Inventario CMS: **42 colecciones**, respuesta completa en una página, total confirmado por Wix. No se leyeron registros de clientes o reservas; solo definiciones de colecciones/campos y permisos.

Definiciones revisadas de 11 colecciones críticas:
- `MovimientosCaja`: 118 campos.
- `LibroAsientosContablesDetalle`: 104 campos.
- `CajaActual`: 87 campos.
- `HistoricoCierresZ`: 67 campos.
- `RegistrosHorariosStaff`: 48 campos.
- `ServiciosCatalogo`: 43 campos.
- `ControlOperativo`: 34 campos.
- `CitasF2`: 30 campos.
- `TransaccionesTPV`: 27 campos.
- `RegistroIntegracion`: 21 campos.
- `MapaStaff`: incluido en la revisión de definiciones.

La revisión confirma que existen campos de importes, bases/cuotas, identificadores fiscales, facturación, hash/firma, transacciones, personal y trazabilidad. **No acredita aún que todos los datos legalmente exigidos estén completos, correctamente calculados o mapeados a SharePoint.** Las definiciones marcan varios campos con `encrypted=false`; revisar clasificación, minimización y controles de acceso para datos personales/fiscales antes de ampliar exposición.

Permisos:
- Las definiciones de colecciones devuelven una configuración de alto nivel predominantemente ADMIN para lectura/escritura, con excepciones de lectura ANYONE en colecciones de apps Wix.
- La API separada de permisos de datos devolvió `PRIVILEGED` para la mayoría de las colecciones críticas y `CMS_EDITOR` para `ControlOperativo` y `ServiciosCatalogo`.
- Los dos endpoints usan vocabularios distintos y no se debe inferir equivalencia directa. Reconciliar la matriz de permisos efectiva, en especial las colecciones con datos de control o negocio. No se han cambiado permisos.

No aparecen en el inventario `AeatFiscalLedger`, `AeatFiscalOutbox` ni `CONFIG_SISTEMA_FISCAL`. No crearlos hasta que los contratos AEAT oficiales y el diseño de datos estén aprobados.

## SharePoint: sondeo online GET-only

Sitio: `MarianMadridCumplimiento` en `marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.

Bibliotecas identificadas:
- `MarianMadrid_RegistroFiscal`
- `Documentos` (nombre interno de biblioteca: Documentos compartidos)

La biblioteca fiscal contiene ocho carpetas de primer nivel:
`01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`.

Dentro de `04_Libros_Registro_AEAT` existen tres carpetas: `Libros_Bienes_Inversion`, `Libros_Facturas_Expedidas` y `Libros_Facturas_Recibidas`. Las tres devolvieron `childCount=0` en el sondeo. Esto acredita estructura, no contenido fiscal ni integridad documental.

Permisos observados en la biblioteca fiscal y carpeta inspeccionada: grupo Propietarios = owner, Visitantes = read, Integrantes = write. Son asignaciones de grupo; la consulta no demuestra la pertenencia efectiva de cada usuario o identidad de aplicación ni los permisos efectivos del principal de Graph que utilizaría una futura automatización. No se modificaron permisos.

Se confirma la existencia de bibliotecas distintas, no una carpeta duplicada equivalente. No mover, fusionar ni borrar estructuras hasta terminar el mapeo de rutas y la revisión de retención.

## Automatizaciones Wix: bloqueo de certificación global

`jobs.config` declara 15 tareas programadas. La inspección estática de `crons.js` confirma escritores de negocio y mantenimiento, entre ellos:
- `runPendingCompensationsJob`: puede cancelar reservas, modificar proyecciones y reintentar escrituras del ledger fiscal.
- `retryCompletionRequired`: reintenta la finalización de transacciones y actualiza ControlOperativo.
- `reconcileUnmarkedOrderCreatedEvents`: inserta marcadores y puede generar alertas.
- `reconcileMissingConfirmedBookingProjections`: crea/actualiza proyecciones y alertas.
- `reconcileInconsistentDualPairs`: actualiza marcadores de reconciliación.
- `verifyNightlyZClosing`: puede persistir una alerta operativa.
- `cleanExpiredLocks`, `cleanExpiredRateLimits`, `cleanExpiredDisplayTokens`, `cleanupExpiredDualCache` y `cleanExpiredDaysCache`: retiran registros operativos caducados.

No se ejecutó ningún cron manualmente. No se desactivaron los cron jobs: hacerlo podría interrumpir reservas, pagos, conciliación o controles operativos de producción. En consecuencia, el sondeo realizado fue GET-only, pero **no se certifica que el sitio completo permanezca globalmente sin escrituras en segundo plano mientras los cron jobs estén activos**. Las pruebas online read-only deben limitarse a endpoints de lectura y programarse sin invocar jobs; cualquier prueba que requiera congelación global de escrituras exige una ventana controlada y un plan de continuidad aprobado.

Hallazgo de consistencia documental corregido en main: `cleanAuditLogs` y `cleanExpiredBookingControl` consultan y contabilizan registros retenidos, sin borrarlos. Se alinearon sus comentarios en `src/backend/crons.js`; no se cambió el comportamiento ni la política de retención. La eliminación física sigue deliberadamente fuera del alcance hasta validar retención, hooks y obligaciones de conservación.

## Resultado de la fase

| Control | Resultado |
|---|---|
| CI offline + lint | **PASS** |
| Gitleaks full history | **PASS** |
| 4 pruebas C3 read-only | Incluidas en suite offline aprobada |
| Wix GET-only: inventario y esquemas | **PASS** |
| Wix GET-only: permisos de colecciones | **PASS con discrepancia semántica pendiente** |
| SharePoint GET-only: sitio, listas, bibliotecas y estructura | **PASS** |
| SharePoint permisos por grupo | **Leídos; membresía/identidad efectiva pendiente** |
| Escrituras Wix/SharePoint/AEAT durante la auditoría | **0** |
| Registros personales de Wix leídos durante la auditoría | **0** |
| Cron jobs de negocio globalmente suspendidos | **No; deliberadamente no modificados** |
| Certificación de read-only global de todo el ecosistema | **BLOQUEADA** |

## Gates pendientes para cerrar el hito global

1. Reconciliar los permisos CMS (definición de colección frente a Data Permissions API) y verificar la identidad efectiva de la aplicación Graph sin ampliar privilegios.
2. Auditar el grafo completo de automatizaciones y webhooks, incluyendo Wix Automations, apps nativas, eventos, pagos, notificaciones y tareas programadas; confirmar cuáles escriben y cuáles son puramente observacionales.
3. Establecer una ventana de pruebas controlada que impida escrituras en segundo plano sin comprometer continuidad comercial. No desactivar cron ni automatizaciones desde esta fase.
4. Completar la matriz campo-origen Wix -> destino SharePoint, incluyendo campos obligatorios, tipos, transformación, reglas fiscales, retención, base jurídica, clasificación y evidencia de origen.
5. Validar los contratos AEAT oficiales y la cobertura VeriFactu con datos sintéticos aislados; no enviar a AEAT ni activar producción.
6. Confirmar URL de publicación/preview y un entorno Wix de pruebas aislado. El sitio aparece como Draft; Preview no se considera sandbox automáticamente.

## Regla de salida

Mantener `EXTERNAL_INTEGRATION_READ_ONLY = true`. No habilitar preparación/entrega Capa 3 ni desplegar Wix; no cambiar permisos/configuraciones hasta cerrar los gates correspondientes. PR #1158 ya está fusionada en GitHub. El estado actual permite pruebas de lectura acotadas, no certifica un E2E de solo lectura global ni una puesta en producción.


## Revalidación de conexión Wix — 2026-12-12 03:34 CET

Se repitieron sondeos GET-only tras recuperar el vínculo correcto de Wix (cuenta `nach`). El contexto devuelve Marian Madrid Peluquería y Estética, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Draft, Velo habilitado, Europe/Madrid y EUR.

- CMS: HTTP 200; 42 colecciones, 13 NATIVE y 29 WIX_APP. No se leyeron items personales, reservas, fichajes ni movimientos económicos.
- Permisos de 11 colecciones críticas: la definición de colección declara ADMIN para CRUD. Data Permissions API devuelve PRIVILEGED para MovimientosCaja, LibroAsientosContablesDetalle, CajaActual, RegistrosHorariosStaff, CitasF2, TransaccionesTPV, RegistroIntegracion y MapaStaff; CMS_EDITOR para lectura de HistoricoCierresZ y CRUD de ServiciosCatalogo y ControlOperativo. La identidad conectada tiene itemRead/itemInsert/itemUpdate/itemRemove=true en las 11. Esto solo describe la identidad conectada y no sustituye pruebas de visitantes, miembros, CMS editors o principals de aplicación. La discrepancia semántica entre ambos endpoints sigue abierta; no se modificaron permisos.
- Catálogo y Bookings: ServiciosCatalogo devuelve 95 items, 94 con serviceId y una fila de pricing plan sin serviceId. Query Services V2 devuelve 94 servicios APPOINTMENT; 94/94 IDs enlazados, 94/94 duraciones nativas válidas y coincidentes con phase1Duration del catálogo; 0 discrepancias.
- El inventario CMS no contiene AeatFiscalLedger, AeatFiscalOutbox ni CONFIG_SISTEMA_FISCAL. No se crean sin contrato AEAT aprobado.
- Sin escrituras, cron, automatizaciones, reservas, pagos, notificaciones, publicación o cambios de permisos. No se leyó información personal.

La revalidación no cierra los gates de identidad/permisos efectivos completos, sincronización Velo, Preview autenticado, aislamiento de cron/notificaciones, SharePoint/Graph ni conformidad AEAT. El dictamen continúa **NO-GO**.
