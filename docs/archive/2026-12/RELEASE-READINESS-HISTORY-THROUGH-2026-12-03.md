# Release readiness — 2026-12-03

**Estado global: NO-GO para MVP operativo/comercial.** Las correcciones TPV de bridge/UX están publicadas en GitHub `main` mediante `f226dabf`; Backend offline quality gates y Secret scanning SUCCESS en ese SHA. El lint global local fue interrumpido, pero el paso ESLint de CI sobre el commit publicado pasó. No hay aceptación Wix Preview autenticada, Runtime E2E ni producción acreditada. El historial de CI y de Wix a 2026-11-28 que sigue más abajo es evidencia histórica, no una verificación del estado actual del sitio.

## Revalidación — 2026-12-03, 21:15 UTC

- `main` avanzó a `4a72c2cc5293376d0bd761de656ff5bfea18c07d` con PR #898–#902; Backend offline quality gates y Secret scanning SUCCESS en ese SHA.
- `wix publish` terminó para el código en `4a72c2cc`. Wix avisó que Editor contiene cambios de diseño más recientes: el resultado acredita la publicación CLI de ese SHA, no la sincronización de los cambios visuales ni aceptación Runtime.
- El cambio de seguridad entrante de `#html1.txt` de este update es posterior a `4a72c2cc`; hasta una publicación posterior solo tiene evidencia de código y pruebas offline.
- El inventario de GitHub registra 22 issues abiertas y 0 PR abiertas; no se cerraron issues que aún tienen aceptación Runtime, conciliación o integración externa pendiente.

El estado detallado, los SHAs y la evidencia más reciente se mantienen en [STATE-NOW](STATE-NOW.md). Este documento define gates y criterios de aceptación; no duplica el historial de CI.

## Gates por contexto

| Control | Desarrollo / CI | Wix Preview aislado | Producción |
|---|---|---|---|
| Configuración fiscal/serie ausente | No bloquea pruebas de dominio; probar el rechazo específico | No bloquea si efectos externos están interceptados y el fixture es válido | Bloquea la operación fiscal afectada |
| Identidad/permisos inválidos | Bloquea la operación bajo prueba | Bloquea | Bloquea |
| Esquema, importe, secuencia o hash inválido | Bloquea el writer afectado | Bloquea | Bloquea |
| Idempotencia/concurrencia no garantizadas | Las pruebas deben detectar el defecto | Bloquea escritura | Bloquea |
| Pago, AEAT, terminal o notificación externa | Dobles simulados; cero efectos reales | Dobles o tenant de pruebas aislado | Solo con configuración y autorización |
| Persistencia CMS | Fixture/adaptador y writer canónico | Writer canónico en el sitio QA designado, marcador sintético y read-back | Writer autorizado y controles completos |
| Wix Runtime | No requerido para unitarias/contrato | Requerido para aceptación Runtime | Evidencia posterior al despliegue |
| Datos históricos/append-only | No alterar | No alterar; pruebas append-only aisladas | Rectificaciones trazables, nunca sobrescritura destructiva |

## Evidencia vigente y límites — 2026-12-03

Consultar [STATE-NOW](STATE-NOW.md) para el detalle fechado y [la actualización TPV del 03-12](audits/2026-12-03-tpv-runtime-and-widget-update.md) para la evidencia de esta intervención.

- Cambios locales de bridge/UX: suites focalizadas PASS (TPV 24/24, handshake 4/4, SDK_CONFIG 1/1); ESLint dirigido a los JS modificados y `git diff --check` PASS.
- Commit `f226dabf` en GitHub: [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770414) SUCCESS (Layer 1: 37 suites/476 PASS; Layer 2: 17/277; suite completa: 105/957; SDK checks y ESLint PASS); [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770475) SUCCESS.
- HTTP público read-only: el catálogo devuelve servicios; la extracción de calendario no mostró contenido utilizable y `/tpv` solo expuso una imagen. Estas observaciones no prueban comportamiento en navegador ni sustituyen Preview.
- No se ejecutó Wix Preview/Runtime autenticado. `WIX_PREVIEW_URL` y `WIX_STORAGE_STATE_B64` no están presentes en este entorno; no se invocaron WebMethods ni se escribieron datos Wix.
- Los cambios del worktree no están desplegados/sincronizados a Wix. No se puede atribuirles comportamiento Runtime.
- El estado de aislamiento de CMS Sandbox/Live, Wix Orders/Bookings y automatizaciones externas continúa sin acreditarse.

## Evidencia histórica conocida — corte 2026-11-28

- PR #719 integrada: runner Wix Preview read-only-first; modo E2E exige autorización explícita y no altera sesiones abiertas.
- PR #725 integrada: retirada de `tpvPagos.web.js` y `tpvDevoluciones.web.js` por falta de consumidores runtime; contratos actualizados; Wix CLI for Sites autenticado en el workflow manual.
- CI PR #725 HEAD `d4a018ad23afba81e306934ef62e67e9a83cc097`: Backend offline quality gates SUCCESS (96 suites / 879 tests, 0 fallos); Secret scanning SUCCESS.
- El merge SHA `f6f469822ff6824319afcb9a709fc1d7f16ffe53` no tiene run post-merge asociado; no trasladar automáticamente el PASS al merge commit.
- PR #716 cerrada como obsoleta/supersedida; sus eliminaciones ya estaban integradas y su código de exportación quedó superado por main.
- Wix Site Context read-only (28-11): Editor clásico + Velo, Draft/no publicado. Página TPV ID `yl5th`, ruta `/tpv`, `published=false`.
- CMS Site Data Usage: LIVE 247 items / 312235 bytes; SANDBOX 0 items / 208027 bytes. Esto no demuestra dónde escriben Orders/Bookings.
- Wix Runtime/Preview E2E no ejecutado. No se han acreditado venta, cobro, movimiento físico, devolución, arqueo ni cierre Z en Runtime.
- El workflow manual requiere `CLI_API_KEY`, `WIX_STORAGE_STATE_B64` y URL de Editor Preview. No se ha comprobado la presencia de secretos ni se han leído sus valores.

## Invariantes de QA

- Un solo código y contrato de dominio para todos los contextos.
- No usar bloqueos globales por entorno ni bloqueos fiscales genéricos para impedir pruebas de dominio.
- No borrar registros ni purgar físicamente. Los ledgers y registros append-only se conservan; las correcciones se realizan con eventos rectificativos.
- No modificar ni reutilizar la caja singleton ABIERTA ni históricos compartidos.
- Un solo código de dominio; marcador `PRUEBA-AAAAMMDD-0000XXX` y helper compartido como único clasificador sintético/real.\n- Fixtures/adaptadores sustituyen efectos externos. Sin cargos reales, remisiones AEAT, terminales ni notificaciones a terceros.
- Las escrituras Wix de prueba requieren ámbito aislado inequívoco y writer canónico. Los registros append-only de prueba se conservan y rectifican mediante nuevos eventos.
- Errores específicos, estables y accionables; no exponer mensajes brutos ni secretos.
- CI verde no autoriza publicación ni habilitación productiva.

## Criterios GO

1. Capa 0 cerrada en código y contratos con consumidores inventariados, pruebas pertinentes y sin fallbacks silenciosos que oculten fallos.
2. CI completo PASS en el SHA candidato a release, con revisión final del diff y estrategia de reversión.
3. Bridge TPV y WebMethods aceptados en Wix Preview/Runtime sobre el sitio QA designado, identidad autorizada, marcador y trazabilidad estructurada.
4. Confirmar destino de escritura y sincronización del SHA/fingerprint instalado en Wix.
5. Reservas Bookings V2 y proyección CitasF2 reconciliadas con proceso idempotente y evidencia.
6. Validar TPV: intención comercial, pago verificado simulado, movimiento físico de prueba, proyección, idempotencia, concurrencia, recuperación, devoluciones y cierres, sin efectos económicos reales.
7. Validar jornada laboral y sus permisos/persistencia en Runtime aislado.
8. Configuración fiscal y mapping normativo contrastados con fuentes oficiales y revisión profesional antes de habilitar operaciones fiscales productivas.
9. Validar transporte Capa 3 en tenant SharePoint aislado, con permisos y evidencia.
10. Aprobación expresa del propietario para publicación, pagos reales y cualquier activación productiva.

## Evidencia requerida por aceptación

La fecha no clasifica registros. Ante un obstáculo concreto, la Norma de oro exige una única pausa y, tras confirmación del propietario, continuar por una alternativa compatible; no se repite el mismo bloqueo.\n\nCada PASS identifica:
- SHA exacto y rama.
- Entorno: estático, unitario, integración simulada, Preview, Runtime o producción.
- Flujo/método ejecutado y precondiciones.
- Identidad/rol y ámbito de datos cuando aplique.
- Resultado, logs seguros, correlación y read-back.
- Efectos externos: deben ser cero durante QA.

Un smoke HTTP, test estático, mock o CI offline no acredita Runtime E2E. Un read-back de Site Context no acredita sincronización Git-Wix. No extrapolar evidencia entre niveles.
