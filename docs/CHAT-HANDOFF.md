# CHAT-HANDOFF — continuidad Marian Madrid

**Corte verificado:** 2026-12-29. [STATE-NOW](STATE-NOW.md) es la única fuente del estado global; este archivo conserva solo el punto de reentrada.

## Objetivo activo
Resolver bloqueos P0/P1 y preparar aceptación Runtime sin activar efectos reales no autorizados. RELEASE permanece NO-GO.

## Último SHA
- Baseline funcional verificado en `main`: `7073ab7fbf8a7b6c3a3cffd7b4cd55ee5ef7460c` (PR #2223).
- PR #2211 integrada: ejecución development-first; efectos reales/compartidos mantienen sus gates.
- PR #2213 integrada: retirada del bypass local standalone, helper query-param huérfano y logs debug de widgets; handshake nonce/bridge obligatorio.
- PR #2217 integrada: actualización documental post-#2213.
- PR #2221 integrada por squash en `main@6b437d`; PR #2224 seguimiento documental integrado en `d14db`; PR #2223 cambio funcional SharePoint integrado en `main@7073ab7`. PR #2225 cerrada sin merge al quedar supersedida por el cambio #2223.
- PR #2223 retiró el gate global SharePoint: cron `9 * * * *`, runner `dryRun=false`, dominios por defecto; no Runtime/Graph/ACL/upload/read-back verificado. No describir como no-op ni default-off.
- CI main HEAD: Backend quality gates SUCCESS (run `52490134134`); Markdown local links SUCCESS (run `52490134072`); platform-guards SUCCESS (run `52490134091`).
- Branch protection: `main.protected=false`; issue #210 abierta.

## Trabajo realizado
- PR #2204: generación de marcadores QA aislada en tooling.
- PR #2205: retirados objetos `__test__` del runtime.
- PR #2206: retirado `LOCAL_FIXTURE` del builder AEAT runtime; solo `TEST_EXTERNAL`.
- PR #2211: AGENTE development-first; mutaciones de código/documentos/datos sintéticos solo en entornos realmente aislados.
- PR #2213: retirado bypass standalone y logs debug; handshake nonce/bridge permanece obligatorio.
- Cinco embeds Avenir Light/mayúsculas presentes en main; sincronización en Wix Editor y validación visual Runtime pendientes.

## Evidencias
- Main HEAD y checks del corte registrados en STATE-NOW.
- PR #2213 superó Backend, Wix platform guards y Documentation quality sobre su SHA final.
- PR #2176: head `acbc70593b5b685b86483206b084a1a966d35689`; Backend quality gates FAILURE (`52483452690`), platform-guards SUCCESS (`52483452860`). El import `reconcilePendingTpvSaleInternal` no existe; #2168 retiró expresamente ese helper y el bypass `systemActorId` del core STAFF. No restaurar el bypass en el core interactivo; recuperación requiere capacidad backend separada y limitada a intenciones persistidas confirmadas.
- PR #2221 fue documental; no modificó código funcional ni configuración Wix.
- No se ejecutó Wix Runtime/E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación en esta intervención.

## Tareas pendientes
- Diagnosticar Backend quality gates FAILURE de PR #2176; actualizar su rama con main y repetir CI sobre el SHA final.
- Continuar con el siguiente criterio P0/P1 independiente y pruebas offline focalizadas.
- Preparar Runtime autenticado cuando el entorno y los efectos externos estén contenidos.

## Bloqueos
- RELEASE NO-GO: Runtime/E2E de reservas, roles, checkout, persistencia/read-back y conciliación TPV no aceptados.
- Configuración de depósitos Bookings no revalidada.
- Sincronización Git→Wix Editor no demostrada.
- Hardware TPV no validado.
- Branch protection desactivada.

## Restricciones
- Test Site `?rc=test-site` comparte CMS LIVE: no es sandbox de datos.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación sin gates y autorización.
- AEAT/Veri*Factu fuera del MVP; mantener TEST_EXTERNAL y producción fiscal bloqueada.
- Caja 300 EUR es referencia; no inicializar sin recuento físico.

## Siguiente acción
1. Diagnosticar el fallo Backend de PR #2176 y repetir checks sobre el SHA final actualizado.
2. Esperar el check Backend de main actual y no declarar validación completa antes de su resultado terminal.
3. Continuar desde main actual y los issues abiertos; no repetir auditorías de código ya demostradas.

**No reutilizar SHA, estados de PR, cifras ni bloqueos de handoffs anteriores. Revalidar en GitHub y STATE-NOW antes de actuar.**