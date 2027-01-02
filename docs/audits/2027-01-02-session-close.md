# Cierre de sesión y handoff — 2027-01-02

## Alcance ejecutado
Reentrada desde chats del proyecto y sincronización F0 con GitHub y Wix. Se revisó la rama main, SHA, PR abiertas, checks, estado del sitio Wix y evidencia de auditoría disponible. Se mantuvieron intactos los límites de seguridad: sin publicación Wix, sin cobros, notificaciones, automatizaciones, jobs, writers SharePoint ni remisiones AEAT.

## Resultados confirmados
- Main al cierre de esta auditoría: `54052160a78ddb64f024eb9a4a11af15e9fcf110`.
- PR #2436 integrada con plan oficial AEAT/VeriFactu. Post-merge Backend offline y Documentation quality SUCCESS en SHA `ddbd835294bc29427eff9221aac675be4fe1e33e`.
- PR #2438 integrada con evidencia de anotaciones QA y gate de reschedule dual. Documentation quality SUCCESS en SHA `2f5e7b14923b5214f7e1799382093beaccdb6af0`; Backend offline run `53243622300` terminó SUCCESS sobre el SHA exacto `2f5e7b14923b5214f7e1799382093beaccdb6af0`.
- PR #2440 integrada por squash en `54052160a78ddb64f024eb9a4a11af15e9fcf110`. Checks de su head: Backend 53243942635, Wix platform guards 53243942630 y Documentation 53243942629 SUCCESS. Post-merge main: Backend run 53244087760 SUCCESS; Wix platform guards run 53244087818 SUCCESS.
- Wix GetSiteContext: Draft, Editor clásico, Velo activo; Bookings, Payments, Stores Catalog V3, Members Area e Invoices V1.
- Evidencia documental de CitasF2: 22/25 filas coincidentes por identidad nativa exacta marcadas PRUEBA, read-back 22/22, total 25; 3 filas no modificadas.
- Dos parejas futuras de Alisado continúan con F2 de 55 min, frente a 85 min del catálogo. No se modificaron reservas.
- Se mantienen 19 excepciones CANCELED/PAID sin proyección, 19 alertas OPEN; 7 automatizaciones ACTIVE; 2 alertas de privacidad SharePoint y 2 alertas Z abiertas.

## Hallazgos / deuda
1. Correlación de reschedule: corregida e integrada en PR #2440; CI de su head y CI post-merge de main SUCCESS. Runtime Wix sigue sin ejecutarse.
2. Operaciones financieras históricas: faltan clasificación y conciliación para órdenes y reservas no correlacionadas; no inventar ledger ni canal.
3. Caja: siguen abiertos P0 de CAS/singleton y compensaciones (#525, #416).
4. Webhooks/automatizaciones: claims atómicos y contención/run history (#290, #520).
5. Dual bookings y Cart V2: lifecycle F2 y carrera expiración/pago tardío (#1210, #1204, #1212).
6. Runtime: sitio Draft, aislamiento CMS no demostrado, Preview autenticado y E2E no ejecutados.
7. Privacidad/ACL y páginas cliente: #2254, #1616, #2236, #2255 pendientes.
8. AEAT: plan documental integrado, pero sin asesoría fiscal de mapping, certificado mTLS, infraestructura ni remisiones de prueba autorizadas.

## Criterios de cierre
- [x] Estado GitHub y Wix reconsultado.
- [x] PR #2436 y #2438 integradas.
- [x] PR #2440 corregida, validada en CI y fusionada.
- [x] Evidencia y siguiente acción documentadas.
- [x] Backend offline post-merge de #2438 confirmado SUCCESS en run `53243622300` sobre SHA exacto.
- [x] Defecto de correlación de journal activo corregido en PR #2440; tres checks SUCCESS sobre head final.
- [x] PR #2440 fusionada en `main@5405216`.
- [x] CI post-merge de `main@5405216` confirmada: Backend 53244087760 y Wix platform guards 53244087818 SUCCESS.
- [ ] Runtime/E2E, conciliación financiera y aceptación operativa completadas.

## Decisión
**MVP / RELEASE NO-GO.** Este cierre no declara el sitio operativo ni el TPV/Bookings funcional en Runtime. CI y anotaciones CMS documentadas no equivalen a aceptación E2E. No hay despliegue Wix en este cierre.

## Reentrada próxima sesión
1. Continuar con P0 #525/#416/#523/#290/#520 en modo read-only; resolver aislamiento Wix y Runtime Preview autenticado antes de cualquier E2E de escritura.
2. Completar y fusionar el handoff documental desde la base actualizada.
3. Atacar P0 #525/#416/#290/#520 en modo read-only antes de cualquier mutación.
4. Resolver aislamiento CMS y Runtime Preview autenticado antes de reservas o TPV write.



## Anotación de identidad en alertas financieras — 2027-01-02

Se cruzaron las 19 alertas `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` con Bookings Reader V2 por bookingId y coincidencia exacta del email de contacto con la cuenta de prueba aprobada. Resultado: 15/19 coinciden; sus alertas se anotaron con `payload.data.recordNature=PRUEBA`. Read-back: 15/15 marcadas, 4/4 alertas de identidades distintas sin marcar y 19/19 alertas permanecen OPEN.

La anotación modifica únicamente metadatos de clasificación del payload de ControlOperativo. No prueba ausencia de movimiento real de dinero, no resuelve conciliación y no autoriza cerrar alertas. No se modificaron reservas, pedidos, pagos, CajaActual, MovimientosCaja, ledger ni estado fiscal.


## CajaActual — read-back actual 2027-01-02

La lectura Wix Data V2 confirma un singleton `CajaActual` (`SINGLE_ITEM_ID`, `singletonKey=CAJA_PRINCIPAL`) en `cashRegisterStatus=CERRADA`. Importes de apertura, cash/card/Bizum/POS/otros, ventas, último movimiento, contado, esperado y diferencia: 0. `lastOperationType=INITIAL_STATE`, `lastOperationStatus=NONE`, `lastOperationPaymentMethod=NONE`, `cashMovementId=null`, `paymentStatus=NOT_APPLICABLE`, `posPaymentStatus=NOT_APPLICABLE`. Colecciones `MovimientosCaja`, `TransaccionesTPV` e `HistoricoCierresZ`: 0 filas.

Esta lectura supersede como estado actual los snapshots históricos de 2026-12-24 (0 filas) y la referencia previa a 300 EUR pendiente. No se realizó ningún write. El issue #525 permanece abierto porque no hay prueba Runtime de concurrencia, fencing, recuperación y read-back de dos escritores reales.


## Comparación de familias de servicio Alisado — 2027-01-02

La lectura conjunta de `ServiciosCatalogo` y Bookings Services V2 confirma dos familias distintas, ambas alineadas internamente:

| Familia | Bookings F1 | Bookings F2 | Catálogo F1 | Catálogo F2 |
|---|---:|---:|---:|---:|
| Alisado Espejo Premium (nueva) | 45 min, visible | 85 min, oculta | 45 + 20 exposición + 85 = 150 min | 85 min |
| Terapia de Alisado Espejo Premium (legacy) | 45 min, visible | 55 min, oculta | 45 + 20 exposición + 55 = 120 min | 55 min |

IDs nativos verificados: nueva F1 `fc05f4c9-f118-4a07-bde3-a972c7b08a49`, F2 `4b68d8c8-ca2f-42b8-a6a9-a40b514b950f`; legacy F1 `bf38879e-c4bc-4620-9979-e03c5df9f0cd`, F2 `eed43902-8818-4e89-b050-a2c585df23d0`.

Las dos parejas futuras PRUEBA (7 y 8 de enero) usan la familia nueva. Las reservas existentes conservan sus duraciones originales (F1 observado 50/55 min y F2 55 min), pero el hueco F1.end→F2.start es 20 min exactos en ambas. Los cambios de duración del servicio no reescriben reservas ya creadas. No se cambió ningún slot.

**Desviación pendiente:** coexisten dos ofertas con nombres próximos y totales diferentes (150 vs 120 min). Los dos PATCH condicionales previos actualizaron la familia nueva para que coincida con Bookings; Draft no aísla CMS, así que esos valores pueden afectar LIVE. No ocultar, revertir ni migrar la familia legacy ni reprogramar reservas existentes sin decisión explícita del propietario.
