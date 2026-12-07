# Wix Preview + authenticated Runtime E2E

**Estado:** workflow implementado; Runtime SUCCESS requiere que la creación de Preview y Playwright terminen correctamente.

## Alcance

`.github/workflows/wix-tpv-preview.yml` ejecuta Wix CLI Preview contra el checkout exacto de GitHub y abre el Preview con Playwright.

- `push` y `pull_request` de cambios Velo/TPV: modo autenticado `read-only`.
- `workflow_dispatch`: `bridge-smoke`, `read-only`, `session-open` o `e2e`.
- Los modos con escrituras TPV solo se habilitan con confirmaciones manuales independientes.
- La publicación inicial se limita a dos vías: `workflow_dispatch` desde `main` con `publish_site_confirmed=YES`, o el commit de fusión único cuyo título empieza por `[WIX-PUBLISH-BOOTSTRAP]`. El segundo mecanismo permite bootstrap controlado sin acceso a la API de dispatch; solo se ejecuta en el primer intento del push a `main`.
- Los PR externos no reciben secretos.
- El resultado Runtime solo es SUCCESS si se crea el Preview, Playwright autentica, el bridge conecta y las aserciones online terminan correctamente.

## Runtime y CLI

Wix CLI for Sites requiere Node.js **24.22.1 o superior**. El workflow fija Node `24.22.1` y CLI `@wix/cli@1.2.22`.

El comando `wix preview` crea un Preview remoto y Wix documenta que solo está disponible después de haber publicado el sitio al menos una vez. Por eso se incorpora un bootstrap controlado con `wix publish`, ejecutado por `scripts/wix-preview-pty.py --publish` dentro de un PTY real.

El bootstrap solo se ejecuta si se cumple una de estas autorizaciones explícitas: (A) evento `workflow_dispatch` desde `main` con `publish_site_confirmed=YES`, o (B) primer intento del evento `push` a `main` cuyo mensaje de commit comienza exactamente por `[WIX-PUBLISH-BOOTSTRAP]`. En ambos casos se exige `GITHUB_REF=refs/heads/main`.
- El commit despachado pertenece al historial remoto integrado `origin/main`.
- El CLI presenta `Remote - default branch` y `Local code`. El runner verifica que la ejecución está en `main`, que el SHA pertenece a `origin/main` y selecciona la opción remota; nunca publica el checkout local de un PR.
- El controlador elimina códigos ANSI antes de interpretar el PTY y reconoce las dos etiquetas de fuente remota observadas/documentadas (`Remote - default branch` y `Latest commit from ...`), además de `Local code`. Comprueba qué opción aparece resaltada (`❯`); si debe cambiar de opción, espera a que el PTY muestre el nuevo cursor antes de enviar Enter. Después espera el ACK de Wix antes de continuar. El self-test contiene las salidas ANSI reales de los selectores `wix publish` y `wix preview` de `@wix/cli@1.2.22` y cubre el movimiento del cursor.
- Si `wix preview` devuelve `PUBLISH_PIPELINE_TASK_NOT_FOUND`, el controlador termina ese proceso y marca el error como reintentable. El workflow identifica cada intento en el log, permite como máximo 5 intentos, con esperas progresivas de 60, 120, 180 y 240 segundos, y solo reintenta cuando encuentra el marcador exacto `WIX_PREVIEW_RETRYABLE_PIPELINE_ERROR`; los errores de selección, autenticación, timeout u otros fallos no se reintentan. Cada intento conserva su log y se agrega a `wix-preview.log`. No se sustituye Preview por el dominio publicado.
- El CLI solicita `Continue with publish? (Y/n)` después de generar su preview previo; el controlador confirma solo ese prompt después de que el workflow haya autorizado expresamente el publish. Si Wix devuelve `PUBLISH_PIPELINE_TASK_NOT_FOUND`, el controlador declina la solicitud de feedback y detiene el proceso. No repite la publicación ni otros errores.
- El log `wix-publish.log` se conserva también cuando el controlador termina por timeout o error, mediante el volcado final del buffer PTY en `finally`.
- El CLI presenta la confirmación de publicación y el controlador envía `y` solo en ese paso.
- El proceso termina correctamente y emite una URL bajo `marianmadrid.es`.

La publicación pone el sitio en producción. No se ejecuta en PR ni en pushes ordinarios. El único push autorizado es el commit de fusión marcado expresamente `[WIX-PUBLISH-BOOTSTRAP]`; los reintentos de Preview no vuelven a publicar. Después de esa publicación inicial, PR/push generan Preview. En PR el runner selecciona `Local code` del checkout exacto; en push a `main` selecciona `Remote - default branch` tras comprobar igualdad entre `HEAD`, `GITHUB_SHA` y `origin/main`. El flujo sigue el contrato de Wix CLI for Sites: `wix preview` solo está disponible después de una publicación previa, y admite tanto código local como la rama predeterminada.

El contexto Wix consultado el 2026-12-07 devuelve estado `Published`, requisito previo de `wix preview` según la documentación oficial. La API key se autentica con el permiso **Wix CLI - Git Integration**. El contrato de Preview y los pasos de GitHub Actions están documentados por Wix en [Wix CLI Commands](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/wix-cli-commands), [Set Up GitHub Actions](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/set-up-git-hub-actions) y [About Automated Workflows](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/about-automated-workflows-and-the-wix-cli).

## Secretos de GitHub Actions

Configurar en **Settings → Secrets and variables → Actions**:

- `CLI_API_KEY`: autenticación Wix CLI. Debe generarse con el permiso de sitio **Wix CLI for Sites - Git Integration**; `wix whoami` por sí solo no prueba ese permiso. Ese permiso es necesario tanto para `wix publish` como para `wix preview`.
- `STORAGE_STATE_B64`: estado Playwright autenticado del miembro QA.
- `WIX_QA_CUSTOMER_EMAIL`: email privado del contacto QA.
- `WIX_QA_CUSTOMER_PHONE`: teléfono privado del contacto QA.

Los dos últimos secretos solo se inyectan en el job manual `mode=e2e`. El navegador recibe únicamente la búsqueda por nombre `Nacho Ortega` y las pistas enmascaradas `emailHint` / `phoneHint`; los valores completos permanecen en el proceso Node del runner. Los informes redactan email, teléfono, nombre visible, identityId y Contact ID. Solo se conserva el SHA-256 del Contact ID para correlación.

La búsqueda debe resolver exactamente un contacto con nombre normalizado `Nacho Ortega` y ambas pistas coincidentes. Si no hay coincidencia única, el test falla antes de abrir caja o crear ventas.

## Site-wide Runtime smoke

Antes de TPV, `scripts/wix-runtime-site-smoke.mjs` usa el storage state autenticado para recorrer enlaces internos del Preview (máximo 40 páginas, profundidad 3). Solo navega por GET: no pulsa botones ni envía formularios. Comprueba carga de documento, cuerpo visible, excepciones JavaScript y respuestas 4xx/5xx de recursos del mismo origen. Cuando encuentra el HTML Component `#html1`, valida contexto de servicio, calendario, estado de error y botón de confirmación deshabilitado sin crear una reserva. Registra errores de consola como diagnóstico no bloqueante. El informe no guarda títulos personalizados, query strings ni identificadores completos de ruta. Enlaces externos y rutas de logout/cancelación/pago, carrito y TPV se omiten; TPV lo cubre el runner funcional dedicado.

Este smoke amplía la cobertura de páginas y widgets; no sustituye la batería offline de contratos ni las pruebas funcionales de reservas, TPV y backend.

## Modos

| Modo | Autenticación | Escrituras |
|---|---|---|
| `bridge-smoke` | No | Ninguna |
| `read-only` | Sí | Ninguna |
| `session-open` | Sí | Apertura de sesión; deja la sesión abierta intencionadamente |
| `e2e` | Sí | Batería sintética completa y cierre Z |

El modo por defecto en PR/push es `read-only`.

Si una ejecución `e2e` falla después de abrir su propia sesión, el runner intenta un cierre seguro solo cuando puede demostrar que el `sessionId` pertenece a esa ejecución, la caja sigue ABIERTA y no hay cierre pendiente. Calcula el efectivo esperado desde el ledger y solicita Ticket Z. Si la sesión está en `CIERRE_PENDIENTE`, solo completa el segundo conteo cuando la auditoría confirma que el primer conteo pertenece al mismo operador que abrió la sesión; usa los importes exactos derivados del ledger. Si no puede demostrarlo o el backend rechaza el cierre por ventas/devoluciones pendientes, no fuerza la operación: registra `cleanup.closed=false`. El modo `session-open` nunca ejecuta esta compensación porque deja la sesión abierta intencionadamente.

## Autorización de escrituras

Para `session-open` o `e2e` deben marcarse explícitamente:

- `confirm_writes=YES`
- `qa_site_confirmed=YES`
- `external_effects_guarded=YES`
- `automations_guarded=YES`
- `fictitious_transactions_confirmed=YES`
- `test_customer_confirmed=YES`

Para `e2e`, además deben existir los dos secretos de email y teléfono. `opening_cash` es un importe sintético de prueba, no efectivo real.

El workflow no invoca pasarelas externas, no almacena datos de tarjeta, no emite facturas fiscales ni envía declaraciones AEAT. Tarjeta y Bizum se registran como pagos manuales/offline con referencias sintéticas. La devolución cubierta por E2E es una devolución ficticia en efectivo, no un reembolso de PSP.

## Automatizaciones Wix

Auditoría API de solo lectura del 2026-12-06: 160 automatizaciones inventariadas; 8 activas; 160 lecturas individuales correctas. Ninguna activa tenía trigger de reservas Bookings, creación de pedidos eCommerce o creación de contactos CRM. Las automatizaciones de confirmación de reservas, SMS/WhatsApp y registro contable de pagos consultadas estaban inactivas.

Entre las activas había avisos de tarjeta guardada, suscripciones, autenticación de miembros, notificaciones de agentes y aviso de límite CMS. Este último puede enviar correo al propietario si se alcanza su condición; confirmar que no está próximo a dispararse antes de una batería escritora. Repetir la auditoría si cambia la configuración. Las notificaciones que se produzcan por una prueba solo pueden dirigirse al cliente QA autorizado; nunca a terceros no autorizados.

## Datos sintéticos y trazabilidad

Todos los registros de la batería usan marcador `PRUEBA-AAAAMMDD-XXXXXXX` generado por el runner. El marcador se incorpora a la apertura, movimientos, ventas, referencias de pago y motivo de devolución. Las operaciones quedan vinculadas a la sesión QA.

La batería `e2e` cubre:

1. Resolución del cliente QA por nombre + email/phone hints enmascarados.
2. Apertura de caja y lectura posterior.
3. Movimiento de efectivo y Ticket X.
4. Venta pendiente y lectura del pedido.
5. Cobros parciales manuales/offline y replay idempotente.
6. Venta en efectivo, tarjeta offline y Bizum offline.
7. Devolución ficticia en efectivo, replay idempotente y lectura de sus tres evidencias append-only: devolución, movimiento de caja y pago negativo.
8. Conciliación por los seis medios de pago admitidos (EFECTIVO, TARJETA, BIZUM, BONO, TARJETA_REGALO y OTROS; los no usados se cuentan a cero).
9. Primer arqueo con diferencia sintética de 0,01 €, confirmación de `CIERRE_PENDIENTE`, segundo conteo completo exacto, cierre Z e idempotent replay.
10. Lectura posterior de estado, ledger y auditoría. El efectivo no retirado queda como fondo de caja (`cashWithdrawn=0`).

## Evidencias y criterio de éxito

El artefacto `wix-runtime-e2e-report.json` contiene fases, métodos invocados, resultados de read-back, IDs de sesión/operación y errores normalizados. PII se redacta antes de persistir el informe. `wix-preview.log` conserva la salida de Wix CLI.

- **Capa 0:** tests offline, ESLint, auditoría de dependencias, self-test PTY y `node --check` del runner.
- **Bootstrap de publicación:** solo SUCCESS cuando `wix publish` termina con confirmación, selecciona `origin/main` y devuelve la URL pública esperada.
- **Runtime:** Preview disponible, autenticación real, bridge conectado, WebMethods ejecutados en Wix y persistencia comprobada por read-back.
- **Escrituras:** solo se declaran SUCCESS si la batería completa termina, los replays son idempotentes, el cierre Z persiste y no hay conciliaciones pendientes.

Un resultado Capa 0 SUCCESS no se presenta como Runtime SUCCESS.


Para Preview desde `main`, `scripts/wix-preview-pty.py --remote-preview` selecciona `Remote - default branch` solo después de comprobar que `HEAD`, `GITHUB_SHA` y `origin/main` son idénticos. En PR mantiene `Local code` del checkout exacto.

## Revalidación de ejecución — 2026-12-06 20:44 Europe/Madrid

Run [47689709687](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687), SHA `e5b2f5939648cd830437582944948fe08d1b7d46`: instalación Wix CLI y autenticación `wix login --api-key` + `wix whoami` SUCCESS; selección de `Latest commit from the default branch` SUCCESS; creación de Preview FAILURE con `PUBLISH_PIPELINE_TASK_NOT_FOUND` y timeout en el segundo intento. No se obtuvo URL Preview; Playwright, Chromium, smoke, bridge y TPV E2E quedaron SKIPPED. No hubo escrituras TPV ni mutaciones CMS. Véase [WIX-RUNTIME-E2E-RUNBOOK](WIX-RUNTIME-E2E-RUNBOOK.md) para el procedimiento y diagnóstico.