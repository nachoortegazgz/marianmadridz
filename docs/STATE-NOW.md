# Estado actual — Marian Madrid

**Corte:** 2026-12-11 · **Main:** `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f` · **Sitio:** `188bed94-177c-4bc9-a9f0-35080d874f3e`
**Release comercial/fiscal:** **NO-GO**.

Este archivo es el único estado vivo. El historial anterior se conserva en [STATE-NOW-HISTORY-THROUGH-2026-12-11](archive/2026-12/STATE-NOW-HISTORY-THROUGH-2026-12-11.md). No atribuir a Wix el SHA de GitHub sin comprobar sincronización/publicación.

## Wix Runtime

- Wix devuelve el sitio en **Draft**, Editor Clásico, Velo activo. No hay SHA desplegado acreditado.
- Prueba Bookings read-only del 12-12-2026: F1 visible/online, 30 min y 42 EUR; F2 oculta, online deshabilitado, NO_FEE y 40 min.
- CMS `ServiciosCatalogo`: F1 `exposureDuration=30`, `phase1Duration=30`, `phase2Duration=40`, `totalDuration=100`, vínculo a F2. F2 tiene `exposureDuration=0` y no es la fuente del gap.
- Time Slots V2: 67 franjas F1 y 65 F2; 53 pares candidatos con mismo profesional y gap exacto de 30 min. F1 reservable; F2 no reservable online por diseño.
- La prueba valida configuración y disponibilidad nativas, no ejecuta la saga ni crea reservas. Sin escrituras CMS, reservas, carritos, pagos, notificaciones ni crons.
- B-05 sigue abierto: revalidación read-only 17/17 IDs encontrados, 6 divergencias (2 SIMPLE pagadas, 2 SIMPLE no pagadas y una pareja DUAL), 19 eventos webhook en ControlOperativo y 0 marcadores BOOKING_CANCELED/alertas de reconciliación. Ver [auditoría de cancelaciones](audits/2026-12-11-citasf2-native-cancellation-drift.md). Los 2 casos SIMPLE PAID requieren conciliación financiera.

## GitHub y CI

- #1095, #1096 y #1097 integradas en main. CI post-merge: Layer 1 52 suites/642 PASS; Layer 2 26/293; suite completa 140/1.227; SDK, ESLint y Gitleaks SUCCESS.
- PR #1098 está abierta, no fusionada; checks Backend quality gates y Gitleaks SUCCESS en HEAD `9901d0149639ad9ca75d00fd7a9edc69ad5c2559`.
- PR #1099 está abierta Draft. CI offline SUCCESS sobre el último commit de código de la rama: Layer 1 52 suites/645 PASS; Layer 2 26/293; suite completa 140/1.230; verificadores SDK, ESLint y Gitleaks SUCCESS. Las actualizaciones posteriores de `STATE-NOW.md` son solo documentales. `npm audit` SKIPPED. No equivale a Wix Runtime.
- Rama `fix/dual-exposure-gap-fail-closed-20261211`: valida `exposureDuration` de F1, bloquea errores de carga de `ServiciosCatalogo` sin degradar una reserva dual a simple y añade prueba de saga sin llamada al Writer. Se retiraron mocks ineficaces sobre funciones internas de `reservas.web.js`.
- PRs abiertas adicionales: #1093 (Draft QA preflight), #1052 (Draft AEAT), #1053 (Draft Runtime), #1072 (Draft QR). No reutilizar su CI si cambia su HEAD.

## Bloqueos y límites

1. **Runtime de código:** no sincronizado/publicado; no se ha probado el SHA de main en Velo Runtime.
2. **Eventos y cron:** no se acredita registro/entrega de `wixBookingsV2_onBookingCanceled` ni ejecución de reconciliación. Backend events no funcionan en Preview.
3. **Cancelaciones:** no ejecutar reconciliación con escrituras hasta identificar SHA Runtime y autorizar la operación; no inferir reembolsos ni asientos.
4. **Checkout abandonado:** no cancelar F1/F2 inmediatamente; falta política de gracia por recuperación Wix.
5. **SharePoint Capa 3:** solo sintético QA; sin entrega productiva ni crons automáticos.
6. **AEAT/Veri*Factu:** aislado; no habilitar producción ni remisiones.

## Invariantes

- F2 dual es interna, oculta y gratuita; solo se crea tras F1. El gap se toma del `exposureDuration` de F1.
- TPV: acceso de página por Wix Members con roles `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; no duplicar filtros de rol en backend.
- Cierres Z manuales; ledgers append-only; idempotencia y locks liberables.
- CI offline, lectura Wix, Runtime publicado y E2E son evidencias distintas.
- No ejecutar cargos reales, notificaciones a terceros, remisiones AEAT, crons ni escrituras operativas sin gate y autorización explícitos.
