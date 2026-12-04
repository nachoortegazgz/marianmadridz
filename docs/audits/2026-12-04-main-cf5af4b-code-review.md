[object Object]

---

## Addendum de supersedencia — verificación posterior 2026-12-04

Este informe conserva el corte histórico `cf5af4b`. La situación posterior quedó verificada:

- PR #927 se integró mediante squash en main: `fa4d457c384e8f617865badce6260cf911c4cd7d`.
- El fallo `bookingLineAmounts is not defined` se corrigió en el HEAD final de PR #927; la función declara `bookingLineAmounts = {}`.
- CI post-merge: 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292; Wix SDK, ESLint y secret scanning SUCCESS.
- El workflow TPV de PR #927 omitió la ejecución Runtime autenticada. No existe Runtime PASS acreditado.
- Wix CMS read-only: 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER; CajaActual PRUEBA/OPEN/ONLINE sin sessionId ni runtime metadata; TransaccionesTPV y MovimientosCaja vacías; CONFIG_SISTEMA y CONFIG_SISTEMA_FISCAL inexistentes.
- Wix Automations: 8 activas de 160 consultadas; 7 bloqueadas para cambio de estado y 1 modificable.
- El código del calendario contiene validación de `MessageEvent.source` y origen confiable; issue #164 queda pendiente de Runtime.
- Permanecen abiertas #416, #209, #211 y #164. Release NO-GO comercial.

El estado y la checklist vigentes están en `docs/MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md`. El cuerpo histórico no debe interpretarse como estado actual.
