# Auditoría de acceso a Preview y estado CMS — 2026-11-29

**Proyecto:** Marian Madrid · `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Modo:** lecturas autenticadas Wix API + comprobación anónima del Preview + GitHub CI/Secrets.  
**Mutaciones:** ninguna. No se ejecutaron WebMethods TPV, crons, Orders, Payments, reservas, cierres ni publicación.

## 1. Dictamen

El Runtime TPV sigue **NO VALIDADO**. Se agotó una vía alternativa a Playwright: la integración autenticada de Wix permite consultar el CMS directamente, pero no ejecutar los WebMethods Velo ni reproducir el bridge HTML Component. El Preview suministrado devuelve HTTP-visible `404 PAGE NOT FOUND` en un navegador sin sesión Wix; no se cargó el TPV. El resultado no distingue entre enlace expirado y Preview que exige autenticación.

## 2. GitHub y CI

- `main`: `4cc43ff38023c86ec899de61509a4d688fcf51e2`.
- Backend offline quality gates: SUCCESS, run [46200989413](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46200989413). **96 suites / 879 tests / 0 fallos**. Todos los pasos del job terminaron SUCCESS, incluidos Layer 1, Layer 2, suite completa, checks SDK Wix, ESLint y auditoría de dependencias.
- Secret scanning: SUCCESS, run [46200989415](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46200989415).
- Esto acredita Capa 0 offline en el SHA indicado; no acredita Runtime, código instalado en Wix ni producción.

## 3. Preview y credenciales

- URL solicitada: Preview Editor Wix, página `/tpv`, `metaSiteId` correcto.
- Comprobación anónima: respuesta visible `404 PAGE NOT FOUND`; no se cargó el contenido TPV.
- GitHub Actions repository secrets: existe `CLI_API_KEY`; no existe `WIX_STORAGE_STATE_B64`.
- Environment secrets: ninguno.
- No se lanzó `wix-tpv-preview.yml`: su paso Playwright requiere `WIX_STORAGE_STATE_B64`, también en modo `read-only`. No se ha fabricado ni extraído una sesión Wix.

## 4. CMS — lectura actual de las 12 colecciones NATIVE

Consulta autenticada Wix Data Items API con `consistentRead=true`, proyección de `_id` y total count. El esquema oficial de Query Data Items no expone un selector `dataEnvironment`; por ello, esta tabla se etiqueta como el dataset que devuelve la API del sitio, sin atribuirle por inferencia un entorno LIVE/SANDBOX.

| Colección | Registros |
|---|---:|
| `CajaActual` | 0 |
| `CitasF2` | 14 |
| `ComplementosCatalogo` | 36 |
| `ControlOperativo` | 90 |
| `HistoricoCierresZ` | 1 |
| `LibroAsientosContablesDetalle` | 3 |
| `MapaStaff` | 5 |
| `MovimientosCaja` | 0 |
| `RegistroIntegracion` | 3 |
| `RegistrosHorariosStaff` | 0 |
| `ServiciosCatalogo` | 95 |
| `TransaccionesTPV` | 0 |

El snapshot difiere de la auditoría del 28-11: entonces se documentaron `CajaActual=1`, `MovimientosCaja=5`, `CitasF2=12` y `ControlOperativo=81`. La causa de la diferencia no está determinada; no se atribuye a borrado, migración ni cambio de entorno. No se modificó ningún registro.

Hallazgos adicionales:
- `HistoricoCierresZ`: 1 registro `SIMULATED / Z_SIMULATED`, `NOT_SIGNED`, `NOT_SENT`, fechado 23-11-2026.
- `RegistroIntegracion`: 3 eventos TPV simulados, todos `NOT_SENT`, 0 intentos.
- `MapaStaff`: 5 registros; no aparece `CONFIG_SISTEMA_FISCAL` ni ningún `productionActivationAt`.
- `ControlOperativo`: 1 hallazgo QA abierto `QA_C3_EXTERNAL_FIELD_GAP`: `bookingId` anidado, no indexado en el nivel superior.

## 5. Recuperaciones pendientes — no reintentadas

Hay 3 registros `COMPENSATION / FISCAL_LEDGER / PENDING_RECOVERY`, todos con `attempts=0`:

| Tipo | Importe | Contrato de recuperación | Estado |
|---|---:|---|---|
| Reembolso de pedido de servicio | -18,15 € | `WAIT_FOR_ORIGINAL_ORDER_LEDGER`; sin `fiscalPayload` | No replay automático seguro |
| Venta de reserva online | +18,15 € | `EVENT_LOG_ORDER / BOOKINGS_ONLY`; payload fiscal presente, 1 booking | Replay técnicamente definido; falta configuración fiscal canónica |
| Pedido mixto cita + tienda | +92,45 € | `MANUAL / UNSUPPORTED_ORDER_COMPOSITION`; payload de 3 líneas | Conciliación manual |

El código de `runPendingCompensationsJob` consulta `PENDING_RECOVERY`; `jobs.config` declara ejecución horaria `30 * * * *`. La activación real del cron en Wix Runtime no está comprobada. El camino `EVENT_LOG_ORDER` llama a `registrarEventoEconomico`, que requiere el singleton `CONFIG_SISTEMA_FISCAL`; la lectura actual no lo encuentra. No se invocó el cron ni se alteraron los estados. El reembolso sin payload rectificativo y el pedido mixto no deben convertirse en movimientos fabricados.

## 6. Próxima secuencia técnica

1. Recuperar acceso autenticado al Preview Wix y generar el storage state desde una sesión legítima; no copiar cookies ni credenciales al chat.
2. Lanzar el workflow primero en `read-only` y revisar el artefacto/logs.
3. Corregir el hallazgo C3 en el contrato de consulta/proyección y añadir una prueba de persistencia.
4. Diseñar la conciliación de las tres recuperaciones desde Orders/Transactions/Bookings y el payload original; no reintentar en bloque.
5. Con Preview autenticado y aislamiento comprobado, ejecutar E2E de caja/venta/movimiento/cierre. Mantener pagos reales y publicación fuera de la prueba.

**Estado:** GitHub CI offline PASS; Wix CMS read-only ejecutado; Preview anónimo 404; Runtime E2E NO EJECUTADO; producción NO VERIFICADA.
