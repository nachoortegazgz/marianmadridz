# Matriz E2E de reservas — Preview Sandbox

Estado: controles de código reforzados en rama; ejecución autenticada NO autorizada hasta verificar routing real de notificaciones, secretos y pago sin cargo.

## Secuencia obligatoria

1. Ejecutar `.github/workflows/wix-booking-preview-readonly-runtime.yml` mediante `workflow_dispatch`.
2. Descargar el artefacto `wix-booking-preview-readonly-<run_id>`.
3. Revisar `wix-booking-preview-readonly-report.json`. Solo aceptar rutas que aparezcan en `cases[].route` con `cases[].result=PASS` y tipo esperado.
4. Introducir las URLs completas obtenidas en las entradas `simple_booking_url` y `dual_booking_url` del workflow autenticado. Mantener `rc=test-site`; no reconstruir rutas a partir de slugs supuestos.
5. Antes de despachar el workflow autenticado, comprobar las dos confirmaciones requeridas, el secreto de sesión y el aislamiento real de notificaciones.

## Evidencia read-only que debe conservarse

| Campo | Criterio |
|---|---|
| `result` | `PASS_READ_ONLY` |
| `discovery.result` | `PASS` |
| `discovery.simpleRouteFound` | `true` |
| `discovery.dualRouteFound` | `true` |
| `cases[].route` | Ruta observada por Playwright, sin IDs ni datos personales |
| `cases[].detectedType` | `simple` / `dual` según el caso |
| `cases[].result` | `PASS` |
| `bookingSubmissionAttempted` | `false` |
| `bookingCreateRequestsObserved` | `0` |
| `businessWritesInvoked` | `false` |

No registrar URLs completas con parámetros sensibles ni datos personales en documentación versionada. Las rutas publicables son solo pathname; las URLs completas se transfieren directamente a los inputs protegidos del workflow, conservando el marcador Preview.

## Matriz sandbox-write autenticada (requiere aprobación independiente)

| Caso | Reserva simple | Reserva dual |
|---|---|---|
| Ruta | Input exacto read-only | Input exacto read-only |
| Host y entorno | HTTPS, `www.marianmadrid.es`, `rc=test-site` | HTTPS, `www.marianmadrid.es`, `rc=test-site` |
| Sesión | Storage state de miembro QA autorizado | Mismo miembro QA autorizado |
| Datos QA | Perfil completo; marcador `PRUEBA-RUNTIME` | Perfil completo; marcador `PRUEBA-RUNTIME` |
| Disponibilidad | Día y slot simple | Slot con segunda fase |
| Canal y consentimiento | `PRESENCIAL`, RGPD marcado | `PRESENCIAL`, RGPD marcado |
| Resultado bridge | `SUCCESS`, origen y correlación válidos | `SUCCESS`, origen y correlación válidos |
| Reservas devueltas | Un UUID | Dos UUID distintos |
| Pago | Sin solicitud de pago | Sin solicitud de pago |
| Confirmación UI | Mensaje de confirmación | Mensaje de confirmación |
| Persistencia | Pendiente de read-back independiente | Pendiente de read-back independiente |

## Criterios adicionales de aceptación E2E

El runner autenticado actual no demuestra por sí solo todos estos controles. Deben verificarse mediante lectura posterior en Wix Bookings/CMS antes de declarar E2E completo:

- Reserva simple persistida y asociada al servicio, profesional y cliente esperados.
- Reserva dual: F1 y F2 persistidas, IDs distintos, mismo cliente y profesional conforme a la regla de asignación.
- Duración de cada fase y gap entre F1/F2 iguales a la configuración del servicio.
- Ausencia de duplicados tras una única confirmación.
- No se han generado cargos ni notificaciones reales.
- No quedan locks o estados intermedios huérfanos.

## Ejecución autenticada read-only sin escrituras

El workflow `.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml` reutiliza el runner de disponibilidad en modo `read-only` y carga `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON` desde un secreto privado de Actions. Solo se usa para autenticar la navegación/lectura del calendario y slots; no rellena formularios, no pulsa confirmar y aborta cualquier POST a creación de reservas antes de enviarlo y falla la prueba si lo detecta. No crea ni cancela reservas. El estado privado se materializa con permisos `0600`, se elimina al terminar y nunca aparece en el artefacto.

## Condiciones de ejecución

El workflow de escritura `.github/workflows/wix-booking-preview-runtime.yml` exige `confirm_sandbox_writes=true` y `confirm_notifications_guarded=true`. El workflow autenticado read-only descrito arriba no usa esas confirmaciones porque no crea reservas. La segunda confirmación requiere evidencia operativa de que todas las automatizaciones email/SMS de Wix están limitadas al destinatario QA y no incluyen personal ni terceros; marcarla no las desactiva ni demuestra su configuración. Este conector no puede inspeccionar ese routing. Los secretos `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON`, `WIX_BOOKING_TEST_NAME`, `WIX_BOOKING_TEST_EMAIL` y `WIX_BOOKING_TEST_PHONE` deben configurarse en GitHub Actions y nunca pegarse en chat, documentación o commits. El runner sobrescribe los campos de formulario con la identidad protegida y compara los valores antes de confirmar; no confía en el perfil precargado de Wix.

Las reservas sintéticas quedan retenidas en Preview Sandbox para inspección manual. No ejecutar contra el sitio publicado ni usar credenciales de cliente real.

## Estado de esta matriz

- Workflow read-only anónimo: configuración inspeccionada; ejecución y artefacto pendientes.
- Workflow authenticated read-only: PR [#1188](https://github.com/nachoortegazgz/marianmadridz/pull/1188) fusionada; CI Backend (146 suites / 1.286 PASS / 0 FAIL) y Gitleaks SUCCESS. Pendiente `workflow_dispatch` con secreto privado y artefacto `PASS_READ_ONLY`.
- Rutas simples/duales: no fijadas hasta observar el artefacto read-only.
- Batería autenticada: especificada; no despachada.
- Runtime Wix: no verificado.


## Correcciones de seguridad del workflow sandbox-write (13-12-2026)

- El workflow sigue siendo exclusivamente manual (`workflow_dispatch`) y ambas confirmaciones permanecen `false` por defecto. Sin las dos confirmaciones, el job autorizado no se ejecuta y no accede al sitio.
- La identidad del cliente QA procede de secretos separados (`WIX_BOOKING_TEST_NAME`, `WIX_BOOKING_TEST_EMAIL`, `WIX_BOOKING_TEST_PHONE`). El runner sustituye los valores precargados y verifica igualdad exacta antes de enviar la reserva. El informe solo conserva el booleano de verificación, nunca nombre, email ni teléfono.
- El workflow comprueba presencia/formato de los secretos y el runner vuelve a validarlos.
- Pago: el runner solo acepta servicios que devuelvan `requiresPayment=false` y falla si observa solicitudes de checkout/pago durante el envío. **No existe un simulador de pago conectado al flujo nativo de Wix Bookings**. El simulador TPV existente no autoriza ni liquida reservas; por tanto, el informe declara `NO_CHARGE_ONLY; BOOKING_PAYMENT_SIMULATOR_NOT_IMPLEMENTED`. No afirmar que se probó un pago simulado.
- Notificaciones: el workflow exige confirmación manual de aislamiento, pero no puede inspeccionar ni modificar las automatizaciones de Wix. Antes de despachar hay que aportar evidencia de que email/SMS solo se dirigen al cliente QA. Si no puede demostrarse, no ejecutar.
- El workflow no cancela reservas. Las reservas que se creen quedan retenidas en Preview Sandbox para inspección manual.
- La corrección de código no constituye autorización de ejecución. No se ha despachado el workflow ni creado reservas.
