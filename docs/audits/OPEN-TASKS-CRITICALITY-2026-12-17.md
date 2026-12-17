# Checklist de cierre por criticidad — 17/12/2026

**Baseline:** `main@7fa368783d4c1ae6890fea4e52b19f53d9eefefc`.
**Dictamen:** RELEASE NO-GO. La CI offline no sustituye Wix Runtime, M365 app-only ni aceptación fiscal.
**Regla de cierre:** cada punto requiere evidencia identificable (SHA, workflow/test, lectura runtime o aprobación); no cerrar por documentación ni por CI aislada.

## P0 — Bloquea seguridad, integridad o aceptación mínima

### Wix Editor Preview / TPV
- [ ] Sincronizar en Wix Editor el SHA de la rama que se vaya a probar y hacer read-back del código; no publicar.
- [ ] Confirmar en Wix Editor > CMS > Tus colecciones > Administrar > Más acciones > Ajustes avanzados si Sandbox está habilitado. Preview asigna rol Admin; Sandbox es opcional y viene desactivado por defecto. Las colecciones Wix Apps siguen usando Live.
- [ ] Mantener `WIX_TPV_E2E_MODE=read-only`; ejecutar el workflow autenticado sobre `https://www.marianmadrid.es/tpv?rc=test-site` y conservar informe anonimizado, SHA, traceId y resultado.
- [ ] Verificar que la sesión QA es la esperada. Preview fuerza rol Admin; no usarla para demostrar rechazo de un Member no-Staff. QA-001 requiere una sesión no-Staff real y separada en un entorno adecuado.
- [ ] Confirmar en el reporte que solo se invocan lecturas `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_LIST`; cero WebMethods comerciales, pagos, refunds, Ticket X/Z o cambios de caja.
- [ ] No habilitar escrituras TPV hasta probar aislamiento de CMS Sandbox, automatizaciones, notificaciones, gateway/PSP y AEAT. Las colecciones Wix Apps no quedan aisladas por CMS Sandbox.
- [ ] Reproducir baseline E2E read-only antes de borrar/refactorizar código funcional. Revisar candidato `tpvAdminMigrations.web.js` contra todos los consumidores versionados y no versionados antes de retirarlo.
- [ ] Reducir backend TPV desde el baseline real (32 módulos; estimación estática anterior 10.942 LOC JS) únicamente por fallos/deuda demostrados y con test de regresión por eliminación. No declarar cumplido el límite de 500 líneas sin recuento actualizado del backend completo.

### Bookings / Cart V2 / dual F1-F2
- [ ] #1212: habilitar y documentar un entorno Wix no productivo que soporte el checkout Bookings requerido; no simular aceptación con mocks.
- [ ] #1210: probar ciclo nativo F2 tras venta dual pagada mediante Cart V2: creación, confirmación, cancelación, expiración y proyección.
- [ ] #1204: reproducir carrera de expiración de Cart V2 frente a pago tardío y demostrar compensación/idempotencia sin duplicar F1/F2 ni cobrar dos veces.
- [ ] #520: inventariar automatizaciones Wix ACTIVE, triggers, destinatarios y efectos; aislar/deshabilitar solo con autorización y read-back. No ejecutar escrituras mientras exista incertidumbre.
- [ ] #1403 / PR #1462: verificar acceso de colaborador Wix USER autenticado a mantenimiento CMS Draft, guard backend y denegación de identidad no autorizada; esperar CI y prueba Runtime antes de cerrar.
- [ ] Verificar que F2 no se pueda reservar/cancelar/reprogramar individualmente por rutas nativas no controladas; cualquier cambio de booking policy requiere autorización explícita.

### Caja, webhooks y fiscal
- [ ] #525: serialización y CAS de todos los escritores de `CajaActual`; probar concurrencia real y read-back antes de modificar singleton.
- [ ] #290: reclamar eventos nativos de forma atómica antes de efectos secundarios; probar replay concurrente y fallo intermedio en Runtime.
- [ ] #416: conciliar compensaciones fiscales pendientes y singleton de caja abierta; identificar cada registro por ID y no corregir históricos mediante overwrite.
- [ ] #415: conciliar `MapaStaff` y registros fiscales ausentes; confirmar identidad/campos con lectura antes de cualquier migración.
- [ ] #441: probar en Runtime el guard del webhook POS y recuperar históricos solo después de reconciliación financiera/fiscal aprobada.
- [ ] #209: completar SIF/VERI*FACTU con artefactos AEAT vigentes, pruebas externas, trazabilidad y aprobación profesional. Producción y writers fiscales permanecen cerrados.
- [ ] #972: clasificar pedidos POS históricos y conciliar el pedido Wix Payments #10001 con evidencia del proveedor/ledger; no inferir pagos ni emitir refunds.
- [ ] Mantener AEAT production blocked, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, legacy fiscal writes disabled y RELEASE NO-GO.

## P1 — Bloquea integridad de flujos y aceptación operativa

### Reservas, catálogo y cliente
- [ ] #523: reconciliar cancelaciones Bookings V2 nativas con `CitasF2`; probar replays, revisiones antiguas y parejas duales.
- [ ] #522: conciliar flags de pago de `ServiciosCatalogo` frente a Bookings Services V2 y fijar fuente autoritativa.
- [ ] #471 / #435: probar aislamiento TPV de `CajaActual`, `MovimientosCaja` y `ControlOperativo`; Preview Admin no acredita aislamiento CMS.
- [ ] #188: E2E autenticado Mis reservas/Mis pedidos, ownership por memberId/contactId y visibilidad de F1/F2; no inferir asociación por email.
- [ ] #162: demostrar recuperación idempotente de journals `DUAL_RESCHEDULE` huérfanos y concurrencia/CAS en Runtime; los estados ambiguos quedan `REPAIR_REQUIRED`.
- [ ] #159: probar consumo concurrente de display token en Wix Runtime y revisar consumidores del Editor/HTML no versionados.
- [ ] #237: completar retirada de inventario personalizado solo tras verificar consumidores y paridad con Wix Stores nativo.
- [ ] #224: conectar ZONA STAFF a WebMethods canónicos de fichajes/caja; mantener writers laborales deshabilitados hasta autorización y E2E.
- [ ] #211: ejecutar campaña E2E QA Bookings + Wix Payments + agentes externos solo en entorno no productivo y con efectos externos bloqueados.

### Seguridad / contabilidad
- [ ] #261: restringir inserciones manuales en ledgers financieros y laborales mediante permisos/hooks nativos; probar rutas autorizadas y denegadas.
- [ ] #260: verificar hashes del ledger y anclaje anti-replay con datos de prueba; no recalcular ni alterar históricos productivos.
- [ ] #164: validar `MessageEvent.source`, origen permitido y handshake real del widget en navegador/Wix Preview.
- [ ] #210: proteger `main` y exigir checks CI obligatorios antes de merge; verificar branch protection real en GitHub.
- [ ] #291: comprobar `controlType` y el estado esperado antes de `removeById`; probar que un registro de otro tipo nunca se elimina.
- [ ] #223: persistir y verificar el snapshot exacto antes de enviar paquetes mensuales/trimestrales; probar hash y read-back del mismo artefacto.
- [ ] #434: reconciliar el informe predespliegue del 19/11 con el estado real actual y conservar solo hallazgos no supersedidos.

### SharePoint / Power Automate / Capa 3
- [ ] Completar ACL efectiva por raíz, carpeta, lista, grupos anidados y principal app-only; prioridad de restricción para 05_Gestoria y 07_Laboral. No ejecutar scripts `-Apply` sin matriz aprobada y read-back.
- [ ] Verificar grant Graph `Sites.Selected` del principal Wix y round-trip app-only; no ampliar a `Sites.FullControl.All`.
- [ ] PA-01..PA-05: sustituir harness manual por triggers automáticos solo después de allowlist/rutas, contrato de idempotencia y autorización. Estado actual conocido: Started con trigger manual Request/Button.
- [ ] PA-01: validar allowlist y path/periodo contra datos fuente, no aceptar `routeStatus` arbitrario del payload.
- [ ] PA-02: consumir endpoint Wix GET-only autenticado y conciliar con `RawSourceOutbox`; no confundir observación SharePoint con evidencia Wix.
- [ ] PA-03: leer bytes del artefacto y calcular SHA-256; no declarar hash verificado desde metadatos o payload.
- [ ] PA-04: implementar reintentos controlados, backoff y estado final; la prueba actual simuló 503 sin retry real.
- [ ] PA-05: calcular métricas desde fuentes autoritativas; no confiar en contadores arbitrarios del payload.
- [ ] Verificar columnas requeridas, Choices, índices únicos y ACL efectiva de las cuatro listas `MM_Integration*`; read-before-write no protege concurrencia.
- [ ] Probar Wix→Graph→SharePoint create-only, read-back y SHA-256 con un artefacto QA sintético; mantener captura RAW disabled y entrega externa read-only hasta autorización.
- [ ] Implementar productores RAW faltantes (facturas, inventario, documentos y ciclo completo Bookings) solo con contrato y test por dominio; confirmar que best-effort no altera el flujo comercial.

## P2 — Mejora y cierre documental tras P0/P1
- [ ] #173: verificar el pipeline real de exportación Wix→SharePoint, jobs, secretos y evidencias; actualizar documentación para distinguir código, configuración, ejecución y read-back.
- [ ] Backfill histórico: convertir el diseño documentado en implementación solo tras aprobación de alcance, límites, deduplicación y prueba sintética; no ejecutarlo contra históricos sin autorización.
- [ ] Completar documentación mínima por módulo (README ≤20 líneas) y retirar documentos obsoletos solo después de comprobar enlaces, consumidores y referencia SSOT.
- [ ] Consolidar PRs/ramas abiertas sin mezclar dominios: #1460 (SSOT dual bookings), #1462 (CMS Draft USER), #1463 (RAW lifecycle/ACL), #1464 (contrato Wix Editor Preview). Ninguna se considera integrada hasta comprobar merge SHA y CI post-merge.
- [ ] Revisar ramas de trabajo antiguas y diffs pendientes; borrar solo ramas sin PR, consumidores ni evidencia exclusiva después de comparar contra main.

## Registro de issues abiertos en GitHub (30)
- [ ] #1403 — CMS Draft: lectura y mantenimiento ADMIN de registros sintéticos.
- [ ] #1212 — Entorno Wix no productivo para checkout Bookings.
- [ ] #1210 — Lifecycle F2 de venta dual pagada por Cart V2.
- [ ] #1204 — Expiración Cart V2 y pago tardío.
- [ ] #972 — Pedidos Wix POS históricos y pedido Payments #10001.
- [ ] #525 — Serialización/CAS de CajaActual.
- [ ] #523 — Reconciliación CitasF2 y cancelaciones Bookings V2.
- [ ] #522 — Flags de pago de ServiciosCatalogo.
- [ ] #520 — Automatizaciones Wix ACTIVE.
- [ ] #471 — Aislamiento TPV Sandbox de colecciones operativas.
- [ ] #441 — Webhook POS fiscal y recuperación histórica.
- [ ] #435 — Aislamiento Sandbox y TPV Runtime E2E.
- [ ] #434 — Informe predespliegue Wix y cierre NO-GO.
- [ ] #416 — Compensaciones fiscales y singleton de caja abierta.
- [ ] #415 — MapaStaff y DatosFiscales.
- [ ] #291 — Verificar controlType antes de removeById.
- [ ] #290 — Claims atómicos de eventos nativos antes de side effects.
- [ ] #261 — Inserciones manuales en ledgers.
- [ ] #260 — Hashes y replay de ledger.
- [ ] #237 — Retirar inventario custom y usar Wix Stores nativo.
- [ ] #224 — ZONA STAFF y WebMethods de fichajes/caja.
- [ ] #223 — Snapshot exacto antes de paquetes mensuales/trimestrales.
- [ ] #211 — Campaña E2E Bookings/Payments/agentes externos.
- [ ] #210 — Protección de main y checks obligatorios.
- [ ] #209 — SIF VERI*FACTU.
- [ ] #188 — Área cliente Mis reservas/Mis pedidos.
- [ ] #173 — Pipeline de exportación Wix.
- [ ] #164 — MessageEvent.source en bridge de calendario.
- [ ] #162 — Recuperación de reprogramación dual.
- [ ] #159 — Idempotencia/concurrencia de display token.

## Estado de ramas y evidencias al crear esta checklist
- `main` permanece en `7fa368783d4c1ae6890fea4e52b19f53d9eefefc`; no se modifica.
- PR #1464 propone la corrección del contrato Editor Preview; CI y Wix Runtime todavía no acreditados.
- PR #1460, #1462 y #1463 siguen abiertas; revisar sus checks/overlap antes de integrar.
- PA-01..PA-05 se probaron con cinco inserciones y cinco replays sintéticos secuenciales; no se ha probado concurrencia, trigger automático ni app-only Wix Graph.
- `RawSourceOutbox` permanece vacío en el último read-back consignado; `RAW_SOURCE_CAPTURE_MODE=disabled`.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`, escritores fiscales/laborales cerrados y RELEASE NO-GO.

## Criterio de avance
Cerrar primero cada P0 con evidencia y después P1. Para cualquier cambio funcional: baseline reproducible → cambio mínimo → test offline → Runtime read-only → Runtime write solo con autorización expresa y aislamiento demostrado. Si el requisito depende de Wix Dashboard/Editor, M365 tenant, secretos o sesiones, dejarlo BLOQUEADO y pedir la lectura concreta al operador; no simular la verificación.
