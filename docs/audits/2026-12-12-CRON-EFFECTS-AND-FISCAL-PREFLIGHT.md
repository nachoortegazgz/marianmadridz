# Auditoria de efectos de cron y preflight fiscal

**Fecha:** 2026-12-12  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama de trabajo:** `audit/cron-readonly-effects-20261212`  
**Alcance:** lectura estática de `src/backend/crons.js`, `src/backend/jobs.config` y `src/backend/eventLog.js`. No se ejecutó ningún cron ni se realizaron escrituras online.

## Dictamen

Los 15 jobs declarados no constituyen una superficie read-only. Los nombres de limpieza/reconciliación no bastan para inferir sus efectos. Se debe mantener el NO-GO de certificación online read-only mientras estos jobs sigan programados en un sitio que pueda compartir datos o backend con producción.

## Clasificación estática de los 15 jobs

| Job | Efecto observado en código | Clasificación |
|---|---|---|
| `cleanExpiredLocks` | Retira lógicamente filas SLOT_LOCK caducadas en ControlOperativo mediante DAL. | Escritura de mantenimiento |
| `cleanExpiredRateLimits` | Retira lógicamente RATE_LIMIT caducados. | Escritura de mantenimiento |
| `cleanExpiredDisplayTokens` | Retira lógicamente tokens de visualización activos ya caducados. | Escritura de mantenimiento |
| `cleanupExpiredDualCache` | Además de retirar caché, contiene recuperación de compensaciones: cancelación nativa de reservas, actualización de CitasF2 y rutas de registro económico legacy/EventLog. | **Escritura comercial/fiscal y efecto externo** |
| `runPendingCompensationsJob` | Reintenta compensaciones, actualiza estados y recupera proyecciones/pagos. | **Escritura comercial/fiscal** |
| `cleanExpiredDaysCache` | Retira lógicamente filas de caché de disponibilidad y actualiza controles. | Escritura de mantenimiento |
| `verifyNightlyZClosing` | Lee el cierre Z; si falta, crea alerta operativa deduplicada. | Lectura + escritura operativa |
| `systemHealthCheck` | Lee colecciones/cadena fiscal y puede resolver alertas fiscales verificadas. | Lectura + escritura operativa |
| `cleanAuditLogs` | Cuenta candidatos de retención terminal; no borra ni modifica. | Observacional |
| `reconcileUnknownTransactions` | Reconciliación de transacciones de resultado desconocido; delega en el reconciliador de bookingSaga. | **Reconciliación con posibles escrituras** |
| `reconcileInconsistentDualPairs` | Actualiza flags de reconciliación tras comprobaciones. | Escritura operativa |
| `retryCompletionRequired` | Reintenta la finalización de transacciones/sagas y actualiza controles. | **Escritura de reserva/operación** |
| `cleanExpiredBookingControl` | Lee controles terminales antiguos y cuenta evidencia retenida; no modifica ni borra. | Observacional |
| `reconcileUnmarkedOrderCreatedEvents` | Puede insertar marcadores ORDER_CREATED y alertas. | Escritura operativa |
| `reconcileMissingConfirmedBookingProjections` | Puede crear/actualizar proyecciones de reservas y alertas. | Escritura de proyección/operativa |

Las retiradas de caché/bloqueos son escrituras lógicas y no equivalen a borrado físico; siguen alterando registros. La clasificación refleja rutas alcanzables estáticamente, no que un job se haya ejecutado ni que sus condiciones se cumplan en Runtime.

## Hallazgo adicional en EventLog

`registrarEventoEconomico` validaba importes y después ejecutaba `_upsertMapaStaff` antes de leer/validar `CONFIG_SISTEMA_FISCAL`. Si el SIF faltaba o era inválido, podía quedar creado un tercero auxiliar sin que el movimiento fiscal se registrase.

Corrección integrada en `main` mediante PR #1165: mover la lectura/validación canónica de SIF antes del upsert de tercero. Se preservan validación de dominio, lock, secuencia, idempotencia y append-only; no se añade un kill switch global ni se deshabilita el writer comercial. Test de contrato `eventLog.preflight-order.contract.test.mjs`; CI de PR y post-merge SUCCESS.

## Decisiones de seguridad

1. No desactivar ni reprogramar los cron jobs desde esta auditoría: algunos recuperan reservas/pagos y una suspensión improvisada puede dejar operaciones incompletas.
2. No ejecutar jobs para probarlos en el sitio conectado.
3. No considerar Wix Preview un sandbox hasta demostrar aislamiento de CMS, apps nativas, pagos, notificaciones, webhooks y jobs.
4. Para pruebas online read-only, usar únicamente endpoints de lectura y una ventana donde el propietario haya verificado aislamiento de automatizaciones y ausencia de escrituras de fondo. Si no puede demostrarse, limitar la validación a CI/offline y sondeos GET-only de esquema/permisos.
5. Cualquier futuro modo de pausa de jobs debe ser específico del entorno de pruebas, verificable en Runtime, fail-closed y con procedimiento de reanudación; no debe convertirse en un interruptor global que detenga producción.

## Verificación pendiente

- Ejecutar CI completo para esta rama y revisar el SHA exacto.
- Confirmar mediante documentación oficial Wix el mecanismo soportado para suspender jobs por entorno, si existe, antes de tocar `jobs.config`.
- Verificar Runtime aislado y permisos efectivos antes de cualquier prueba que escriba datos sintéticos.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` y `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.

**Resultado:** la auditoría estática detecta escritores programados y una escritura auxiliar prematura en EventLog. La corrección del preflight reduce un efecto parcial; no certifica el ecosistema completo como read-only.

## Wix Preview, test site y trabajos programados

La documentación oficial de Wix añade una distinción importante para la ventana de QA:

- Los jobs configurados en `jobs.config` requieren publicar el sitio para que los cambios de programación surtan efecto; no se ejecutan en Preview. Referencia: [Schedule recurring jobs](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/recurring-jobs/schedule-recurring-jobs) y [Developer Tools](https://dev.wix.com/docs/overview/platform-overview/developer-tools).
- En Preview, el sandbox de colecciones es opcional y está desactivado por defecto. Incluso con sandbox habilitado, las colecciones de apps Wix solo tienen versión Live y las modificaciones hechas en ellas se reflejan en el sitio publicado. Referencia: [About Testing Your Code in Preview Mode](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode).
- Un Test Site/branch de Wix Editor/Studio comparte las mismas colecciones de base de datos con la versión publicada: insertar, actualizar o borrar desde cualquiera afecta a ambas. Referencia: [About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites) y [Test Site Considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations).
- Un Release Candidate publicado usa los mismos datos Live que la versión principal; ponerlo al 0% de tráfico no lo convierte en un entorno de datos aislado. Referencia: [Testing and Debugging — Release Manager](https://dev.wix.com/docs/velo/articles/getting-started/testing-and-debugging).

Por tanto, el enlace Preview/RC compartido no se usará para pruebas que escriban, cobren, creen/cancelen reservas o generen facturación hasta demostrar por separado la base de datos utilizada por cada app nativa y la separación de notificaciones/efectos externos. Que el sitio se haya reportado como Draft no demuestra que la URL RC esté aislada ni acredita que el código de GitHub esté sincronizado.
