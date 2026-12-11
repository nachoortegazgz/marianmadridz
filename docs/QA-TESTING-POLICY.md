# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-07 · **Autoridad:** instrucción más reciente del propietario.  
**Sitio QA:** `https://www.marianmadrid.es` · la clasificación QA solo cambia por orden expresa del propietario.  
**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md) · **Estado vivo:** [STATE-NOW](STATE-NOW.md).

## 1. Clasificación y lógica única

- Todo dato operativo del proyecto es QA/sintético conforme a la designación del propietario.
- El clasificador único es `recordNature=SYNTHETIC_TEST`, estampado por backend durante `FASE_DESARROLLO`. No clasificar por prefijos de texto, fecha, URL, estado Published, entorno ni por flags del cliente.
- Pruebas y operativa ejecutan la misma lógica de dominio. Prohibidas ramas paralelas que cambien reglas, validaciones, estados, persistencia, permisos, idempotencia o auditoría.
- Fixtures/adaptadores sustituyen únicamente dependencias externas no disponibles o efectos externos irreversibles; no simulan el resultado de la lógica que se está probando.
- No usar datos de clientas reales ni identidades alternativas para suplir la identidad QA autorizada.

## 2. Interruptor de ciclo de vida y mutaciones

- `DATA_LIFECYCLE_MODE` es el único interruptor y actualmente se cambia mediante revisión de código en backend (no desde UI ni frontend): `FASE_DESARROLLO` → `SYNTHETIC_TEST`; `ACTIVIDAD_REAL` → `OPERATIONAL`.
- El backend estampa la marca; el cliente no puede imponerla ni cambiarla en update.
- La marca sintética no desactiva append-only en caja, contabilidad, cierres, jornada ni outbox. Las pruebas completas se ejecutan creando filas sintéticas nuevas por los mismos writers y contratos.
- No se permite borrado directo de reservas, transacciones TPV ni ledgers. El borrado/reset de fixtures persistidos necesita un servicio separado con verificación de referencias y cadena; aún no está habilitado.
- Cambiar el modo no migra ni elimina históricos ni resetea caja o contadores.
- Wix Bookings/Stores/Payments/Invoices siguen usando APIs nativas; no se escriben directamente sus colecciones internas.
- La matriz de conflictos y precedencia oficial está en [AEAT-WIX-ADAPTER-BOUNDARY-2026-12-11](integraciones/AEAT-WIX-ADAPTER-BOUNDARY-2026-12-11.md).

## 3. Pruebas permitidas en esta fase

### CI/offline
- Ejecutar unitarias, contratos, integración simulada, lint y análisis estático.
- Probar writers y persistencia con fixtures/adaptadores sin alterar el contrato de dominio.
- Cubrir errores, reintentos, concurrencia, idempotencia, recuperación y ausencia de escrituras indebidas.
- No bloquear pruebas por ausencia de PSP, hardware, SharePoint write, configuración fiscal productiva o credenciales AEAT; sustituir únicamente la dependencia externa.

### Smoke web pública
- El dominio publicado se usa exclusivamente para navegación pública HTTPS read-only.
- Permitir únicamente apex y `www` mediante allowlist.
- Sin login, credenciales, storage state, cookies de sesión, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas.
- Excluir rutas y parámetros sensibles; limitar profundidad, páginas, tiempo y redirecciones.
- El smoke público verifica disponibilidad y navegación; no acredita identidad, backend autenticado, persistencia ni conciliación.

### TPV E2E autenticado en sitio publicado

- El runner `scripts/wix-published-site-tpv-e2e.mjs` permite validar el TPV autenticado en el sitio publicado. Su modo predeterminado es `read-only`; requiere storage state QA privado y no invoca métodos de negocio mutadores en ese modo.
- Los modos `session-open` y `e2e` escriben datos sintéticos. Solo pueden ejecutarse con autorización expresa, secretos privados y comprobación real de las guardas de cargos, notificaciones, automatizaciones y AEAT. Los flags no sustituyen la comprobación: quien los establece debe haberla realizado.
- La identidad de la clienta QA (nombre, email y teléfono) se almacena exclusivamente en secretos privados; nunca en código, informes o documentación pública.
- El runner no se ejecuta en eventos `pull_request`; PRs permanecen offline-only.

### Wix Runtime autenticado
- Es una categoría de evidencia separada; no confundirla con CI/offline o smoke público.
- No usar Wix CLI Preview como requisito ni como fallback en esta fase. Los workflows, runbooks y tests históricos que exijan Preview/PTY están supersedidos por esta directriz.
- Cualquier ejecución Runtime debe ser explícita, autorizada y documentada con SHA desplegado, entorno, identidad técnica, caso, request/response, `traceId` y read-back.
- No ejecutar efectos externos irreversibles no autorizados.

## 3. Efectos externos y datos

- No ejecutar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas.
- Wix `Add Payments` registra un pago offline ya recibido/confirmado; no realiza autorización ni cobro bancario.
- Las notificaciones solo pueden dirigirse a la identidad QA autorizada y después de verificar la automatización y el destinatario. Si no se acredita, interceptar/neutralizar el efecto externo sin cambiar la lógica de negocio.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, documentación, capturas o artefactos.
- Usar IDs sintéticos, `testRunId`, `traceId` y correlaciones; redactar datos personales.

## 4. Persistencia, recuperación y auditoría

- Toda escritura pasa por el DAL, hooks y writers canónicos. No usar REST/CMS directo para saltarse contratos.
- No asumir transacciones multi-documento de Wix Data. Diseñar idempotencia, locks con liberación en error, outbox/compensación y read-back.
- Todo error o salida anticipada debe ser estructurado, accionable y trazable; no convertir errores de lectura en ausencia ni fallos de escritura en éxito.
- Los ledgers, movimientos contabilizados y cierres finalizados son append-only. Corregir mediante nuevos eventos rectificativos; nunca borrar ni reescribir históricos.
- No reutilizar sesiones, singleton o fixtures de otro `testRunId` sin reconciliación explícita.

## 5. Cierre y etiquetado de evidencia

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, tests y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. Ninguno acredita conformidad fiscal ni GO comercial.
