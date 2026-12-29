# Revalidación read-only de reservas Wix — 2026-12-29

> **Snapshot histórico supersedido.** Este documento conserva la lectura anterior de disponibilidad y de la política de fianzas porcentuales. La sección 3 y su conclusión de depósitos del 30 % ya no rigen. El read-back posterior de 29-12-2026 confirmó 94/94 servicios sin depósito y 0 EUR en todos los registros CMS. La política vigente está en [auditoría de fianza fija opcional](2026-12-29-bookings-zero-deposit-and-addon-limit.md). La sección 2 conserva evidencia histórica de disponibilidad, no un estado de agenda actual.


## Alcance y baseline

- Repositorio: `nachoortegazgz/marianmadridz`.
- HEAD de `main` al inicio de esta revalidación: `05b2fde1f8e537d3dd27b459033ac5a918618971`.
- Tenant Wix: Marian Madrid, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- GetSiteContext: sitio **Published**, Wix Editor clásico, Velo habilitado, zona `Europe/Madrid`, moneda EUR; última actualización informada 2026-12-28 22:57.
- No se ejecutaron mutaciones Wix/CMS, reservas, pagos, cancelaciones, notificaciones ni publicación.

## 1. Matriz de los 24 pares duales — PASS estructural

Lectura consistente read-only de Bookings V2 y `ServiciosCatalogo`:

- 94 servicios nativos Bookings V2.
- 95 elementos de `ServiciosCatalogo`.
- 24 servicios F1 con `allowCombine=true`, todos reconciliados con su F2 vinculada.
- **24/24 pares pasan** los controles siguientes:
  - F1 existe en Bookings V2, no está oculta y `onlineBooking.enabled=true`; su registro CMS no está `clientHidden`.
  - F2 existe en Bookings V2, `hidden=true`, `payment.options.online=false`, `payment.rateType=NO_FEE`; su registro CMS tiene `clientHidden=true`.
  - La duración nativa de F1 coincide con `phase1Duration`; la de F2 coincide con la duración de su registro CMS.
  - `F1.phase2Duration = F2.phase1Duration`.
  - `F1.totalDuration = phase1Duration + exposureDuration + phase2Duration`.
  - Los conjuntos de recursos staff de F1 y F2 son idénticos y no vacíos.

**Matiz importante:** Wix devuelve `onlineBooking.enabled=true` también en la ficha nativa F2, pero el campo `hidden=true` está definido por Wix como “hidden from Wix Bookings pages and widgets”; además, `payment.options.online=false` y el catálogo propio marca `clientHidden=true`. La ruta pública del backend rechaza servicios `clientHidden`. No interpretar el flag `onlineBooking.enabled` aislado como autorización para exponer F2.

Esto certifica la configuración estructural actual de los 24 pares. No demuestra que una reserva real cree F2 correctamente; ese writer sigue pendiente de E2E autenticado y conciliación.

## 2. Disponibilidad nativa real — ventana de 15 días

Se consultó directamente Bookings V2 `List Availability Time Slots`, en `Europe/Madrid`, para Balayage Signature F1/F2, desde `2026-12-30T00:00:00` hasta `2027-01-13T23:59:59`:

- La consulta mensual de marcadores con `timeSlotsPerDay=1` devuelve disponibilidad en 10 de los 15 días.
- Días con disponibilidad: 30 y 31 de diciembre; 2, 4, 5, 7, 8, 9, 11 y 12 de enero.
- No devuelve disponibilidad para los otros cinco días, incluido el 13 de enero.
- Se consultaron las dos fases por día para los 10 días con F1. En **10/10 días** se encontró al menos una pareja con el mismo recurso y F2 comenzando exactamente en `F1.end + 40 minutos`.
- Los conteos de parejas válidas por día fueron: 64, 107, 47, 107, 107, 107, 107, 47, 107 y 107.
- No hubo paginación en las consultas de día (máximo observado: 125 slots F1 y 123 F2 en un día).
- El 30 de diciembre: 83 slots F1, 78 F2, 64 parejas válidas y 11 inicios visibles al aplicar separación mínima de 30 minutos.
- La consulta devolvió `timeZone=Europe/Madrid`.

**Conclusión:** el proveedor Bookings V2 sí ofrece disponibilidad en enero dentro de la ventana siguiente a 15 días. El corte observado históricamente el 31-12 no se reproduce en la lectura actual del proveedor para este servicio. No se debe atribuir aquel corte al límite de 15 días sin una reproducción nueva.

### Paginación

Wix documenta un máximo/default de 1.000 resultados por petición y cursor para páginas posteriores. El backend actual evita ese techo en los dos usos de esta ruta:
- `_queryAvailableDaysFromSlots` pide `timeSlotsPerDay=1`; para 15 días devuelve como máximo 15 slots.
- `_getCertifiedDualSlotsInternal` consulta un solo día por llamada; la matriz observada queda muy por debajo de 1.000 por fase.

No se ha demostrado un defecto de paginación en el flujo actual de calendario/slots. No se justifica añadir llamadas de paginación innecesarias.

## 3. Fianzas superiores a 100 EUR — estado histórico supersedido

Lectura read-only renovada de 94 servicios: siguen existiendo 7 servicios con precio superior a 100 EUR y los siete tienen:
- `rateType=FIXED`, moneda EUR.
- `payment.options.online=true` y `inPerson=true`.
- `payment.options.deposit=false`, importe de depósito nulo.
- `fullUpfrontPaymentAllowed=false`.

Seis no tienen pricing plan. `Pack Novia Completo` mantiene `pricingPlan=true`. El backend aplica correctamente la política fail-closed: no habilita los canales para un servicio >100 EUR sin depósito fijo validado del 30 %. Wix no configura porcentajes automáticos: debe introducirse manualmente el importe fijo correspondiente. No se cambió Dashboard.

## 4. Widget y accesibilidad

- En `main`, `#html1.txt` contiene el desglose de fianza online y saldo restante incorporado por PR #2104.
- El sitio está publicado según GetSiteContext y la página pública principal responde a la lectura web.
- La ruta de reserva es accesible como página, pero la lectura web no ejecuta el iframe/widget; no permite verificar que `#html1` esté montado ni que el usuario pueda completar la reserva.
- El código del repositorio no se sincroniza automáticamente con el Wix Editor clásico. No se ha podido pegar ni verificar el widget dentro del Editor en esta intervención.
- No se ha ejecutado Playwright, Preview/Runtime autenticado ni E2E de reservas.

## 5. CI y estado de release

En el SHA de `main` al inicio de esta revalidación (`05b2fde1f8e537d3dd27b459033ac5a918618971`):
- Backend offline quality gates: run `52407220832` — **SUCCESS**.
- Documentation quality: run `52407220572` — **SUCCESS**.

La corrección de desglose de fianza está integrada por PR #2104; las auditorías previas #2106 y #2107 también están integradas. Las PR abiertas consultadas son tareas TPV y no forman parte del alcance de reservas.

## 6. Acciones pendientes y decisión

1. **Wix Editor:** sincronizar `#html1.txt` con el componente HTML `#html1` y comprobar que el iframe/widget aparece. No se publicó ni modificó el Editor.
2. **Wix Dashboard:** configurar importes fijos equivalentes al 30 % para los seis servicios compatibles; resolver por decisión de negocio si `Pack Novia Completo` deja de usar pricing plan. Después, read-back de Bookings V2.
3. **Runtime/E2E:** con entorno autenticado y contención aprobada, probar simple <=100 EUR, simple >100 EUR con fianza, dual F1/F2, checkout simulado, rechazo de F2 directa y conciliación posterior de F1/F2. No realizar cobros reales.
4. **No se debe abrir RELEASE** hasta completar los puntos 1–3 y demostrar persistencia/lectura posterior.

**Estado:** disponibilidad nativa de 15 días y configuración estructural de 24 pares duales verificadas; CI offline SUCCESS; Runtime del widget, creación real F1/F2 y fianzas siguen **NO-GO / NO COMPROBADOS**.