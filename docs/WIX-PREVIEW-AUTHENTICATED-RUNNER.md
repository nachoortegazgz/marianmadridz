# Wix Preview + authenticated Runtime E2E

**Estado:** workflow implementado; Runtime SUCCESS requiere que la creación de Preview y Playwright terminen correctamente.

## Alcance

`.github/workflows/wix-tpv-preview.yml` ejecuta Wix CLI Preview contra el checkout exacto de GitHub y abre el Preview con Playwright.

- `push` y `pull_request` de cambios Velo/TPV: modo autenticado `read-only`.
- `workflow_dispatch`: `bridge-smoke`, `read-only`, `session-open` o `e2e`.
- Los modos con escrituras solo se habilitan con confirmaciones manuales independientes.
- El workflow nunca ejecuta `wix publish`.
- Los PR externos no reciben secretos.
- El resultado Runtime solo es SUCCESS si se crea el Preview, Playwright autentica, el bridge conecta y las aserciones online terminan correctamente.

## Runtime y CLI

Wix CLI for Sites requiere Node.js **24.22.1 o superior**. El workflow fija Node `24.22.1` y CLI `@wix/cli@1.2.22`.

El comando `wix preview` crea un Preview remoto; no equivale a `wix publish`. El runner PTY selecciona `Local code`, espera la URL emitida por Wix y finaliza el proceso CLI cuando la URL está disponible. Conserva `wix-preview.log` como artefacto.

No se publica el sitio desde CI. La política QA del propietario identifica Marian Madrid como sitio QA publicado y sin actividad comercial real. El contexto Wix consultado el 2026-12-06 devolvió estado `Draft`, en conflicto con esa confirmación del propietario; no se usa ese metadato como bloqueo de negocio. Si Wix CLI devuelve `PUBLISH_PIPELINE_TASK_NOT_FOUND`, el workflow reintenta hasta 3 veces con espera creciente. Si persiste, revisar el permiso **Wix CLI for Sites - Git Integration** de `CLI_API_KEY` y la disponibilidad del pipeline Preview. No se intenta publicar automáticamente.

## Secretos de GitHub Actions

Configurar en **Settings → Secrets and variables → Actions**:

- `CLI_API_KEY`: autenticación Wix CLI. Debe generarse con el permiso de sitio **Wix CLI for Sites - Git Integration**; `wix whoami` por sí solo no prueba ese permiso.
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
- **Runtime:** Preview disponible, autenticación real, bridge conectado, WebMethods ejecutados en Wix y persistencia comprobada por read-back.
- **Escrituras:** solo se declaran SUCCESS si la batería completa termina, los replays son idempotentes, el cierre Z persiste y no hay conciliaciones pendientes.

Un resultado Capa 0 SUCCESS no se presenta como Runtime SUCCESS.
