# TPV E2E autenticado — sitio publicado

**Revisión:** 2026-12-09.  
**Runner:** `scripts/wix-published-site-tpv-e2e.mjs`.  
**Destino:** `https://www.marianmadrid.es/tpv`.  
**Estado:** read-only preparado; E2E con escrituras bloqueado hasta verificar silencio de notificaciones y guardas externas.

## 1. Alcance y límites

El runner valida el HTML Component TPV, bridge `postMessage`, WebMethods, estado de caja y read-back CMS en el sitio publicado.

- Solo admite `WIX_RUNTIME_URL` HTTPS con host exacto `marianmadrid.es` o `www.marianmadrid.es`.
- No admite Wix Editor Preview, `wix.to`, query strings, credenciales ni rutas en la URL base.
- No bloquea service workers ni intercepta globalmente peticiones.
- `WIX_STORAGE_STATE_PATH` contiene la sesión Playwright privada del operador. No versionar ni adjuntar ese JSON.
- El modo predeterminado es `read-only`. No abre caja, registra ventas, pagos, devoluciones ni cierres.
- El cliente QA y el operador son identidades distintas: el operador autentica la sesión TPV; el cliente QA se resuelve como Contact ID en la operación de venta.
- No se ejecutan pruebas de reservas con este runner.

## 2. Configuración de lectura

Requisitos: Node/npm, dependencias instaladas y storageState de un operador autorizado por los permisos nativos de Wix.

PowerShell:

```powershell
npm ci --ignore-scripts --include=dev --no-audit --no-fund
$env:WIX_RUNTIME_URL = "https://www.marianmadrid.es"
$env:WIX_TPV_PAGE_PATH = "/tpv"
$env:WIX_TPV_E2E_MODE = "read-only"
$env:WIX_STORAGE_STATE_PATH = "C:\secure\marianmadrid-qa-storage-state.json"
$env:WIX_TPV_E2E_REPORT = ".\artifacts\wix-published-site-tpv-e2e-report.json"
$env:PLAYWRIGHT_MODULE_ROOT = (npm root)
New-Item -ItemType Directory -Force .\artifacts | Out-Null
node .\scripts\wix-published-site-tpv-e2e.mjs
```

Resultado esperado: `PASS_READ_ONLY`. El informe debe acreditar bridge/contexto, permisos/capacidades, llamadas limitadas a `CASHIER_STATE`, `CASH_MOVEMENTS_EXPORT` y `AUDIT_LIST`, `noBusinessWritesInvoked=true` y sesión preexistente intacta.

## 3. Identidad de cliente QA

El propietario confirmó un único registro de miembro en Wix Members y autorizó su uso como cliente QA. El repositorio público no contiene su nombre, email, teléfono ni IDs.

Para `e2e`, configurar en el entorno privado del runner:

- `WIX_QA_CUSTOMER_NAME`: nombre exacto de búsqueda del registro autorizado.
- `WIX_QA_CUSTOMER_CONTACT_ID`: Contact ID exacto del registro seleccionado en Wix Members/CRM.
- `WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES`: confirmación explícita de que se ha comprobado el contacto.

El runner busca por nombre y exige que un único resultado coincida con el Contact ID privado exacto. No necesita email ni teléfono. El informe conserva solo `contactIdSha256`; nunca el Contact ID ni datos de contacto. Si la búsqueda devuelve cero o más de una coincidencia por ID, aborta.

No usar el nombre por sí solo como identificador, no seleccionar automáticamente uno de dos homónimos y no sustituir el registro autorizado por otro contacto.

## 4. Requisitos acumulativos para escrituras

Los modos `session-open` y `e2e` persisten datos sintéticos. No ejecutar hasta comprobar todos los puntos:

- `WIX_TPV_E2E_ALLOW_WRITES=YES`
- `WIX_TPV_QA_SITE_CONFIRMED=YES`
- `WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES`
- `WIX_TPV_AUTOMATIONS_GUARDED=YES`
- `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`
- `WIX_TPV_FICTITIOUS_TRANSACTIONS=YES`
- `WIX_TPV_OPENING_CASH` explícito, en euros con dos decimales como máximo.
- Para `e2e`: los tres valores de identidad anteriores.

**Importante:** los flags no cambian la configuración de Wix. Antes de establecerlos, auditar cada automatización activa y su destinatario; revisar además notificaciones nativas de Wix Bookings, Orders y otras Apps. No ejecutar si puede llegar cualquier comunicación a un cliente o tercero. No hay notificaciones autorizadas para esta batería.

El importe de apertura debe ser explícito y corresponder al fondo sintético aprobado para esa ejecución. No asumir ni reutilizar automáticamente 300 € ni ningún saldo de una sesión anterior.

## 5. Alcance de la batería TPV

Cuando se hayan levantado los gates anteriores, ejecutar una sola batería secuencial:

1. Preflight read-only de estado de caja y sesión; no adoptar sesiones abiertas.
2. Apertura de una sesión sintética con importe explícito.
3. Movimiento de caja y read-back.
4. Venta en efectivo.
5. Registro manual de tarjeta externa y Bizum únicamente como pagos ya confirmados fuera del TPV; nunca invocar PSP ni simular una captura real.
6. Pago mixto secuencial y replays idempotentes.
7. Devolución en efectivo soportada por el MVP.
8. Ticket X y conciliación de ledger por medio.
9. Cierre Z manual, primer conteo y segundo conteo completo cuando exista discrepancia.
10. Read-back de sesión, movimientos, auditoría y exportación.

El runner debe mantener `externalPaymentsInvoked=false`. Si cualquier pago externo aparece invocado, detener y preservar evidencia.

## 6. Ejecución y resultado

- `PASS_READ_ONLY`: solo lectura, bridge, permisos/capacidades y ausencia de writers.
- `PASS_SESSION_OPEN`: apertura sintética y read-back de la sesión.
- `PASS`: solo los casos y persistencias que figuren en el informe.
- `FAIL` o `BLOCKED`: revisar `failedPhase`, `operations`, `postChecks` y `cleanup`; no repetir hasta conciliar el estado.

Cada informe debe registrar SHA completo del código sincronizado, `testRunId`, `traceId`, host, modo, resultado y read-back sanitizado. Los informes no deben contener PII ni secretos.

## 7. Reservas: bloqueo separado

No ejecutar reservas simples/duales, cancelaciones ni reprogramaciones como parte de esta batería mientras no esté acreditado el silencio completo de Wix Bookings y sus automatizaciones. La documentación oficial del SDK permite desactivar mensajes de participante y recordatorios SMS en los métodos aplicables; la configuración nativa de notificaciones y automatizaciones requiere comprobación independiente.

## 8. Seguridad y limpieza

- No realizar cargos, capturas ni refunds bancarios reales.
- No emitir emails, SMS, WhatsApp ni notificaciones a clientes.
- No cerrar sesiones preexistentes.
- No borrar movimientos, ledgers ni cierres para limpiar pruebas.
- Ante timeout de writer, estado incierto, discrepancia o lock no liberado, detener y reconciliar antes de reintentar.
