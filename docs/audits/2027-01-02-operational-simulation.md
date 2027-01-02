# Simulacro operativo — 2027-01-02

**Estado global: NO CONCLUYENTE / RUNTIME E2E BLOQUEADO.** Preflight de seguridad y observación pública parcial; no es un E2E de negocio superado.

## Baseline verificada
- Wix site 188bed94-177c-4bc9-a9f0-35080d874f3e: Draft, Editor clásico, Velo activo.
- CMS propio compartido entre Test Site y Published; `?rc=test-site` no aísla CMS ni Wix Apps.
- TPV Test Site workflow read-only; Bookings write workflow deshabilitado fail-closed.
- No había sesión autenticada disponible; roles/ACL efectivos TPV y backend runtime no comprobados.
- AEAT aislada; sin escrituras fiscales ni remisiones.

## Matriz de simulacros
| Área | Escenario | Resultado |
|---|---|---|
| Web pública | Inicio y catálogo | Observación parcial mediante crawl indexado; no navegación actual en tiempo real |
| TPV | Navegación autenticada y roles STAFF/no-STAFF | Bloqueado; no sesión runtime |
| Bookings simple | Disponibilidad, reserva, reprogramación y cancelación | Bloqueado; no escribir en agenda compartida |
| Bookings dual | F1, gap de exposición y F2 vinculadas | Bloqueado; no crear citas ni fases |
| E-commerce | Carrito, pedido, inventario/stock | Bloqueado; no crear pedidos ni decrementar stock |
| TPV efectivo | Apertura, venta, cambio y recibo | Bloqueado; no tocar CajaActual/MovimientosCaja |
| TPV tarjeta/Bizum | Aprobado, rechazado, pendiente, timeout | Diseño offline documentado; no PSP, checkout ni pasarela |
| Pago mixto | Secuencial y conciliación | Bloqueado; no registrar pagos/transacciones |
| Devoluciones | Efectivo y tarjeta | Bloqueado; no crear reembolsos |
| Caja | Entradas/salidas, arqueo X, cierre Z | Bloqueado; no escribir singleton ni histórico |
| Notificaciones | Email, SMS y recordatorios | Bloqueado; no activar efectos externos |
| AEAT | Ledger, outbox, SIF, QR, Veri*Factu | Aislado; sin escrituras ni remisiones |
| SharePoint | Anotación de campaña | Archivo cargado por cuenta delegada Marian y confirmado por listado posterior |

## Desviaciones y bloqueos
1. Sitio Draft; la precondición de publicación previa para backend events del Test Site no está verificada.
2. CMS y Wix Apps compartidos; una escritura de prueba afectaría datos LIVE.
3. Workflows TPV/Bookings impiden escrituras; no retirar ni eludir guardas.
4. No se verificó modo TEST efectivo de pagos ni contención de automatizaciones/notificaciones.
5. No existen operationId/traceId de negocio porque no se ejecutaron escrituras.
6. La inspección web devuelve crawl de la semana anterior, no navegación interactiva actual.
7. No se reprodujo ningún defecto funcional Runtime; no se aplicó parche funcional.

## GitHub
- PR #2421 fusionada por squash: `5edabbc49194a778a6998bfe6b6dba2e13616ce2`.
- En el SHA de la PR: Backend quality gates, Wix platform guards y Markdown local links SUCCESS.
- Post-merge Documentation quality run 53230932420 SUCCESS.
- Post-merge Backend offline quality gates run 53230932464 seguía IN_PROGRESS al corte. No declarar CI completa hasta su conclusión.
- CI offline no acredita Runtime.

## Siguiente campaña
1. Operador autenticado ejecuta workflow read-only con `expected_site_state=draft` y revisa artefacto.
2. Verificar identidad STAFF y no-STAFF sin exponer storage state ni tokens.
3. Confirmar precondición backend events, modo Payments TEST efectivo y automatizaciones.
4. Habilitar escrituras únicamente en entorno aislado o con contención aprobada del CMS LIVE compartido; mantener idempotencia, read-back y conciliación.
5. Mantener AEAT, remisiones y comunicaciones externas cerradas.

**Conclusión:** campaña limitada a preflight de seguridad y observación parcial. RELEASE permanece NO-GO. No se contaminaron CMS, agenda, pedidos, pagos, stock ni caja.