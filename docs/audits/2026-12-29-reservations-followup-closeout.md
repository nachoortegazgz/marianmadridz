# Cierre de seguimiento de reservas y limpieza segura — 2026-12-29

> **Addendum histórico supersedido para la política de pagos.** Este documento conserva el estado de código y tenant observado en el momento de sus commits/PRs. Sus referencias al depósito fijo del 30 %, al bloqueo de servicios >100 EUR y al canal presencial deshabilitado ya no son vigentes. El read-back posterior del 29-12-2026 confirma 94/94 servicios nativos sin depósito y 0 EUR en `ServiciosCatalogo`; la política actual permite fianza fija opcional por servicio, ahora 0 EUR, con pago presencial por defecto. Véase [auditoría vigente](2026-12-29-bookings-zero-deposit-and-addon-limit.md). No usar este documento para configurar pagos actuales.


## Baseline y alcance

- Repositorio: `nachoortegazgz/marianmadridz`.
- HEAD de `main` al preparar este addendum: `1d6847e1dd57ade72177d2a1938e1b48a76bd7ab`.
- Este lote continúa la auditoría de disponibilidad/fianzas y consolida PRs TPV ya abiertas que afectan al cobro presencial de reservas.
- No se han modificado servicios, depósitos, permisos, automatizaciones, secretos, notificaciones, reservas, pagos ni configuración de Wix. No se ha sincronizado ni publicado `#html1`.

## 1. Disponibilidad: resultado de la revisión

### Código

- La ventana canónica sigue siendo `SLOT_SEARCH.DIAS_LIMITE = 15` en `src/backend/internalConfig.js`.
- `src/backend/reservas.web.js::_isPublicBookingDateAllowed` limita las consultas públicas desde mañana hasta hoy +15, ambos inclusive, usando `SDK_CONFIG.TZ = Europe/Madrid`.
- `_getAvailableDaysInternal` intersecta esa ventana con el mes solicitado. La UI es un calendario mensual; al cruzar de mes el usuario debe navegar al siguiente mes. No es una lista continua de 15 días.
- El método real del proyecto es `@wix/bookings` `availabilityTimeSlots.listAvailabilityTimeSlots` (Time Slots V2), no `availabilityCalendar.queryAvailability` ni `wixBookings.services.getServiceAvailability`. La búsqueda del repositorio no encontró usos de esas dos APIs citadas en el prompt.
- `_queryAvailableDaysFromSlots` limita a `timeSlotsPerDay: 1` para crear marcadores de días; esa consulta de 15 días no puede alcanzar el límite por defecto de 1.000 resultados.
- `_listTimeSlotsV2` no recorre cursores. El límite oficial por defecto de Time Slots V2 es 1.000; queda un riesgo teórico de truncamiento si una consulta diaria supera ese número, pero no hay evidencia de que ocurra en este tenant. No se introduce paginación especulativa ni más llamadas sin reproducción.
- `DAYS_CACHE` tiene TTL de 300.000 ms (5 minutos). Una variación de disponibilidad puede tardar ese tiempo en reflejarse.
- Los días marcados indican que hay disponibilidad F1. En un servicio dual, la selección posterior valida F1 + exposición + F2; un día puede mostrar marcador F1 y devolver cero parejas duales. No permite crear una pareja inválida; corregir el marcador exigiría más consultas y evaluación de rate limit/coste.

### Lectura de disponibilidad Wix

- La consulta read-only previa de Bookings V2 para `Corte de Autor + Styling` comprobó la ventana 2026-12-30 a 2027-01-13, Europe/Madrid: 10 días distintos con slots y 10 slots devueltos. Los otros días de la ventana no tenían slots para ese servicio; la ventana de 15 días no garantiza 15 días disponibles.
- La evidencia dual nativa de 2026-12-28 está recogida en `docs/E2E-RESERVAS-MATRIZ.md`: F1 y F2 devueltos para el mismo recurso, con gap exacto de 40 minutos. Es una lectura de disponibilidad, no una prueba de creación ni de conciliación.

## 2. Fianzas: causa real y regla nativa (estado histórico supersedido)

### Código verificado

- `reservas.web.js::_mapServiceToDTO` habilita online para precio estrictamente superior a 100 EUR solo con depósito Wix habilitado, online e in-person permitidos, sin pricing plan, depósito fijo exacto al 30 % en céntimos, moneda EUR y `fullUpfrontPaymentAllowed !== true`.
- La condición `payment.options.inPerson === true` **no es un defecto**. La documentación oficial vigente de Wix Bookings V2 establece que si el depósito es inferior al precio total también debe permitirse el pago presencial, porque el saldo se liquida durante el evento: [About Service Payments](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/about-service-payments).
- `_toPublicService` expone `onlineDepositAmountMinor` solo cuando el backend valida el depósito. `#html1.txt` muestra el depósito online y el saldo en salón cuando ese dato está presente (PR #2104). El widget no calcula ni autoriza el porcentaje.
- Para precio `<= 100 EUR`, el canal presencial depende de `payment.options.inPerson`, de no tener depósito ni pricing plan. El umbral es estricto: `price > 100`, no `>= 100`.
- `bookingSaga` valida el depósito del servicio y el total reconciliado del servicio + complementos. Cart V2 debe contener una única línea de la reserva F1; F2 permanece interna y no se añade como segunda línea ni genera un segundo cargo.

### Lectura actual de Wix Bookings V2 — solo lectura

Consulta de `services.queryServices`, paginación completa, 94 servicios:

- 7 servicios tienen precio superior a 100 EUR.
- Los siete tienen `online=true`, `inPerson=true`, `deposit=false` y depósito nulo.
- Seis no tienen pricing plan; uno (Pack Novia Completo, 290 EUR) tiene pricing plan habilitado.
- Esta configuración nativa explica el bloqueo actual de los siete servicios: el backend no habilita online ni presencial para >100 EUR mientras no exista un depósito válido; el servicio con pricing plan permanece excluido por la política actual.

| Servicio | Precio | Depósito fijo requerido (30 %) | Pricing plan |
|---|---:|---:|---|
| Pack Corte + Mechas (Balayage o Babylights) | 115,00 € | 34,50 € | No |
| Rescate Express para Cabello Dañado | 125,00 € | 37,50 € | No |
| Recogido Exclusivo Novias (Incluye Prueba) | 150,00 € | 45,00 € | No |
| Pack Transformación Total (Corte + Color + Tratamiento) | 185,00 € | 55,50 € | No |
| Terapia de Alisado Espejo Premium | 195,00 € | 58,50 € | No |
| Alisado Espejo Premium | 195,00 € | 58,50 € | No |
| Pack Novia Completo (Peinado + Maquillaje + Prueba) | 290,00 € | 87,00 € | Sí |

### Acción Wix Dashboard pendiente

Wix no calcula automáticamente el 30 % a partir de un porcentaje para esta configuración; el código valida el importe fijo devuelto por Bookings V2. Para los seis servicios sin pricing plan, el propietario debe configurar el importe fijo indicado, mantener online e in-person habilitados y `fullUpfrontPaymentAllowed=false`. Para Pack Novia Completo debe decidir si mantiene pricing plan (y lo excluye de este canal) o cambia esa política. **No se ha cambiado nada en Dashboard**: es configuración comercial de cobro y requiere autorización explícita.

## 3. Hipótesis de defecto descartada

- Se abrió PR #2122 para probar si podía eliminarse la exigencia de `inPerson=true` en una fianza online.
- La documentación oficial de Wix confirma que esa exigencia es necesaria para depósitos parciales. El test RED falló en el caso 8 porque el mapper rechazó correctamente `online=true, inPerson=false`, incluso con un depósito exacto del 30 %. La PR #2122 se cerró sin cambios de producción.
- Se añadió un contrato positivo que fija esa regla nativa: PR #2129, fusionada. CI de PR: Backend offline quality gates run `52411130733` SUCCESS; Wix platform guards run `52411130761` SUCCESS.

## 4. Cambios integrados y CI

| PR | Resultado | Merge SHA | Evidencia CI de PR |
|---|---|---|---|
| #2113 — ruta simple elegible para QA read-only | Fusionada | `356724d2f5be56b3ef39b875f53f9c4f84528a5e` | Backend `52409133182` SUCCESS; Wix guards `52409133244` SUCCESS |
| #2117 — documentación de ruta simple QA | Fusionada | `379d1f986a3cf909aa890eba5b527a405bc1f473` | Backend `52409772372` SUCCESS; documentación `52409772366` SUCCESS |
| #2120 — exportaciones CSV Z | Fusionada | `d8c128a8f192913117fe477202c9e6bf5dee7894` | Backend `52410184716` SUCCESS; Wix guards `52410184714` SUCCESS |
| #2118 — visibilidad de controles TPV por rol | Fusionada | `84c4239f973ca46f4260bd607fff2abd836cb033` | Backend `52410345715` SUCCESS; Wix guards `52410345752` SUCCESS |
| #2123 — saldos de reservas sin pago y parcialmente pagadas | Fusionada | `4acb6a34004fea0fa757ca5a74f84636fa1a38de` | Backend `52410744460` SUCCESS; Wix guards `52410744400` SUCCESS |
| #2129 — contrato de depósito parcial nativo | Fusionada | `1d6847e1dd57ade72177d2a1938e1b48a76bd7ab` | Backend `52411130733` SUCCESS; Wix guards `52411130761` SUCCESS |

- #2121 y #2111 se cerraron como ramas duplicadas/superadas por #2123.
- #2124 se cerró como superada por #2129.
- #2122 se cerró porque la hipótesis contradice el contrato nativo Wix.
- Tras el merge de #2123, los checks push de main en SHA `4acb6a34004fea0fa757ca5a74f84636fa1a38de` terminaron Backend `52411001650` SUCCESS y Wix guards `52411001567` SUCCESS.
- El HEAD de main tras #2129 es `1d6847e1dd57ade72177d2a1938e1b48a76bd7ab`. Los checks push de ese SHA se habían encolado como runs `52411338317` y `52411338365`; no se declara su resultado en este addendum.

## 5. Limpieza y decisiones de no eliminación

- No se encontraron llamadas ejecutables a `availabilityCalendar.queryAvailability`, `wixBookings.services.getServiceAvailability` ni `getServiceAvailability` en el repositorio.
- No se encontraron usos nuevos de `wix-data` directo en la ruta de reservas; el acceso CMS sigue centralizado en el DAL.
- No se elimina `bookingPolicyConfig.js`: su constante de 1.440 minutos tiene consumidor en la política de reprogramación y prueba contractual.
- No se elimina el cleanup de `DUAL_CACHE`: aunque la ruta actual no escribe snapshots duales, el cron conserva una limpieza defensiva para registros históricos potenciales. Sin lectura live que demuestre cero filas y sin reconciliar consumidores, borrarlo sería inseguro.
- No se elimina la página legacy `Calendario de reservas.zfv13.js`: no se ha verificado su correspondencia efectiva con las páginas/IDs del tenant. No confundir un archivo duplicado aparente con código muerto.
- No se ha realizado limpieza destructiva ni se han debilitado validaciones.

## 6. Bloqueos de aceptación Runtime y accesibilidad

- El workflow de disponibilidad Bookings es manual (`workflow_dispatch`), read-only y no crea reservas ni pagos. La integración GitHub disponible en esta sesión no expone una acción de dispatch; no se ejecutó.
- La apertura pública del URL de prueba no fue accesible mediante la herramienta de navegación disponible. No se inspeccionó el iframe real de `#html1`.
- `#html1.txt` en GitHub no se sincroniza automáticamente con el componente HTML `#html1` del Wix Editor clásico. No se pegó ni publicó el widget.
- No se ejecutó E2E autenticado, creación simple/dual, checkout, confirmación, persistencia, lectura posterior ni conciliación.
- No se ejecutaron cobros reales, notificaciones, cancelaciones, escritores externos ni procesos AEAT.

**Estado:** CI offline de los SHA listados es SUCCESS, pero la funcionalidad Runtime y accesibilidad real del widget siguen **NO COMPROBADAS**. RELEASE de reservas permanece **NO-GO** hasta autorizar la configuración de depósitos en Dashboard, sincronizar `#html1` en Wix Editor y ejecutar una verificación Runtime/E2E aislada y autorizada.

## 2026-12-29 — Corrección del contrato nativo de depósitos Wix

- La configuración de los seis servicios con depósito fijo del 30 % quedó guardada en Wix Bookings V2 y se verificó mediante GET individual: `online=true`, `inPerson=false`, `deposit=true`, `pricingPlan=false`, `fullUpfrontPaymentAllowed=false`. Se conservaron los precios y depósitos exactos.
- Se intentó restaurar `inPerson=true` con Update Service para permitir el saldo presencial. Wix rechazó la mutación con HTTP 400 `INVALID_PAYMENT_OPTIONS`: cuando `deposit=true`, la API exige `online=true` e `inPerson=false` (request ID `1798505593.33019558154211515`). No se aplicó ningún cambio con esa petición.
- La validación en vivo contradice el texto narrativo del artículo oficial About Service Payments, que recomienda permitir pago presencial para depósitos parciales. Para el tenant actual prevalece el contrato efectivamente validado por el endpoint; el código no debe rechazar la combinación que Wix acepta.
- RED demostrado en PR #2147, SHA `f15bf1560a18364e07b5a3bc7d62e06a9ad53ab9`: Backend offline quality gates falló en Layer 1 con `case 4 online` (99/100 en `reservas.web.test.mjs`), exactamente porque el mapper exigía `inPerson=true`.
- El parche cambia el mapper para validar depósitos solo con `online=true` + `inPerson=false`, depósito fijo exacto del 30 % en céntimos, EUR, sin pricing plan y sin pago total anticipado. `inPersonPayment` continúa deshabilitado para estos servicios; el canal online publica la señal y el saldo queda sujeto a la conciliación `payNow`/`payLater` de Cart V2 y al cobro presencial por TPV.
- La corrección no demuestra checkout real, cobro ni conciliación Runtime. No se creó ninguna reserva ni se ejecutó ningún pago. `#html1` no se considera sincronizado en Wix Editor clásico hasta verificación manual.
- RELEASE reservas sigue **NO-GO** hasta verificar el flujo en Runtime/E2E autorizado, persistencia/read-back y conciliación F1/F2. AEAT/Veri*Factu permanece intacto y bloqueado en producción.

## Cierre histórico de integración — depósito parcial Bookings V2 (2026-12-29)

- PR #2147 fusionada por squash en `d768e93d3c58f22b45526ab6522a5a173e9a03a9`; `main` quedó en ese SHA.
- CI del SHA final de `main`: Backend offline quality gates run `52421439198` SUCCESS (Layer 1, Layer 2, suite completa, tests P0, verificadores SDK y ESLint); Wix platform guards run `52421439274` SUCCESS; Documentation quality run `52421439191` SUCCESS.
- La PR pasó el mismo conjunto de checks en su SHA final `641e530d97c122ad07e9e69608efe70cff5303e9` antes de fusionarse.
- La lectura final de Wix Bookings V2 confirmó los seis servicios, precios, depósitos fijos del 30 %, `online=true`, `inPerson=false`, `deposit=true`, `pricingPlan=false` y `fullUpfrontPaymentAllowed=false` (6/6 PASS).
- El resultado acredita integración Git, CI offline y read-back de configuración Wix. No acredita creación de reserva, checkout, cobro, Runtime/E2E, montaje de `#html1`, persistencia ni conciliación F1/F2. RELEASE reservas continúa **NO-GO** hasta esas pruebas.
