# Reconciliación de bugs Perplexity — 2026-12-13

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base auditada:** `main`  
**HEAD base:** `5e553bd1f1a7f50b98d5a05d96682137d1399a4c`  
**Objetivo:** contrastar la lista fechada 2026-12-04 con el código actual y separar correcciones en código de verificaciones que solo puede cerrar Wix Runtime.

## Criterio de estado

- **CORREGIDO EN CÓDIGO:** la implementación actual ya contiene la corrección descrita; no implica validación en Wix Runtime.
- **PARCIAL:** hay implementación o pruebas offline, pero falta demostrar el contrato completo o la ejecución real.
- **PENDIENTE:** existe una deuda o riesgo todavía no cerrado.
- **OBSOLETO / RUTA NO EXISTE:** el archivo o símbolo indicado no existe en la ruta actual; no se debe seguir asignando trabajo sobre ese diagnóstico sin localizar su sustituto.
- **NO CONCLUYENTE:** la evidencia actual no permite afirmar que esté resuelto ni que siga reproduciéndose.

## Resultado por incidencia

| ID | Estado actual | Evidencia y diagnóstico |
|---|---|---|
| BUG-001 | PARCIAL | `src/backend/booking/bookingSaga.js`: `_buildBookedAddOns(detectedAddonIds)` se ejecuta y, si devuelve elementos, se asigna a `bookingBodyF1.bookedAddOns` en el nivel raíz. El test `src/backend/tests/booking.availability.saga.test.mjs` valida la forma raíz. No hay evidencia Runtime de aceptación por Bookings V2 ni de persistencia del complemento en la reserva resultante. La saga auditada aplica addons a F1; no se ha demostrado su aplicación a F2. No cerrar como resuelto hasta la prueba nativa. |
| BUG-002 | CORREGIDO EN CÓDIGO | `src/backend/booking/bookingSaga.js`: compensación invoca `cancelBookingElevated(bookingId, { revision, participantNotification: { notifyParticipants: false } })`; no pasa `suppressAuth`. `cancelBookingElevated` está definido mediante `auth.elevate(bookings.cancelBooking)` en `bookingCore.js`. |
| BUG-003 | CORREGIDO EN CÓDIGO | `bookingSaga.js` declara `createBookingElevated = auth.elevate(bookings.createBooking)`; `_createBookingElevated` ejecuta esa función elevada. La saga F1/F2 usa ese wrapper; no se observa el fallback de doble llamada descrito en la auditoría antigua. |
| BUG-004 | OBSOLETO / RUTA NO EXISTE | `src/backend/fiscalDocuments.web.js` no existe en HEAD auditado y la búsqueda del símbolo `emailManagerPackageVersion` junto con `Buffer.from` no devuelve implementación actual. No mantener el bug abierto sobre esa ruta. Antes de reactivar el envío de paquetes, localizar el módulo sustituto y revisar su codificación/runtime. |
| BUG-005 | CERRADO COMO DEUDA OBSOLETA | No existe escritor activo de inventario ni ruta `src/backend/inventario.web.js`; la clave `HISTORICO_CIERRES_INVENTARIO` no tiene consumidor en el repositorio. Se elimina la constante huérfana de `internalConfig.js` y se añade una aserción negativa SSOT-13. No se elimina ni modifica ninguna colección ni dato CMS. El dominio inventario queda fuera del MVP. |
| BUG-006 | CERRADO EN CÓDIGO CON GUARDIA GLOBAL | `dataAccess.js` concentra las operaciones de `@wix/data` elevadas. Se amplía SSOT-09 para recorrer todos los módulos backend activos (excluye `tests/`) y rechazar imports de `wix-data` y llamadas directas `wixData.*`. La validación queda condicionada al CI del PR; no equivale a Wix Runtime. |
| BUG-007 | CERRADO EN CÓDIGO CON GUARDIA GLOBAL | La misma SSOT-09 recorre todos los módulos backend activos y bloquea opciones `suppressAuth:` / `suppressHooks:`; excluye los mocks y fixtures bajo `tests/`. CI debe confirmar que no quedan usos ejecutables. Los textos históricos/documentales no son código activo. |
| BUG-008 | PARCIAL | `src/backend/tests/booking.core.concurrency.test.mjs` incluye `BCORE-LOCK-03C`: dos renovaciones concurrentes desde la misma versión CAS producen un único éxito y un único rechazo. Esto prueba la primitiva de renovación con mocks offline, no dos solicitudes completas de reserva simultáneas contra Wix Bookings/CMS Runtime. Sigue pendiente E2E concurrente sobre el mismo slot. |
| BUG-009 | PARCIAL | `bookingSaga.js` crea checkout mediante `createBookingCartCheckout` y establece estados `PENDING_PAYMENT` / `NOT_PAID` para reserva online. Los mecanismos de reconciliación existen en el backend. No se ha ejecutado en esta auditoría una secuencia Runtime de pago completado, fallido, reintento y cancelación. |
| BUG-010 | CORREGIDO EN CÓDIGO; RUNTIME PENDIENTE | Es duplicado contractual de BUG-001. `bookingCore.js` implementa `_buildBookedAddOns` con objetos `{ addOnId }`; el test valida que el array se construye en el nivel raíz del payload. Falta aceptación nativa Runtime y comprobación de resultado persistido. |
| BUG-011 | PENDIENTE | No se ha hecho inventario completo de registros CMS ni un análisis campo a campo de los fallbacks legacy de los módulos fiscales/contables activos. No eliminar fallbacks hasta disponer de lectura y reconciliación de datos reales. |
| BUG-012 | OBSOLETO / RUTA Y SÍMBOLO NO LOCALIZADOS | `src/backend/contabilidad.js` no existe en HEAD y la búsqueda de `projectLedgerMovementToAccounting` no localiza el símbolo actual. No afirmar que la proyección sigue implementada y sin persistencia. Localizar el diseño/módulo contable vigente antes de reabrir el trabajo. |
| BUG-013 | DIFERIDO; NO BLOQUEA MVP NO FISCAL | `src/backend/cajas.web.js` sigue leyendo `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER` para la firma externa. No se ha acreditado la configuración ni una prueba de firma con proveedor real. Mantener Veri*Factu aislado y no activar el flujo fiscal hasta su validación específica. No usar esta dependencia para bloquear reservas o caja manual del MVP. |
| BUG-014 | SUPERADO POR RECONCILIACIÓN LIVE | La revalidación GET-only registrada en `docs/STATE-NOW.md` el 2026-12-12 encontró 95 filas de `ServiciosCatalogo` (94 con `serviceId`, una fila de plan) y 94 servicios APPOINTMENT en Bookings V2; los 94 IDs enlazan, las 94 duraciones coinciden y no hay discrepancias ni duraciones inválidas. La bandera antigua no es necesaria para demostrar el estado del catálogo en ese corte. No implica sincronización automática futura. |
| BUG-015 | CORREGIDO EN CÓDIGO | `internalConfig.js` mantiene `BUSINESS_COLLECTIONS` y `OPERATIONAL_COLLECTIONS` como grupos canónicos. El comentario del archivo declara retirado el alias paraguas `COLLECTIONS`; no se observa export del alias. |
| BUG-016 | PARCIAL; DIAGNÓSTICO ORIGINAL INEXACTO | No se debe inferir que una página está vacía porque su controlador Velo tenga poco código. La documentación QA del repositorio clasifica `Calendario de reservas.zfv13.js`, `Página de servicio.af54v.js` y `Formulario de reserva.yfzoa.js` como superficies nativas de Wix Bookings; las páginas dinámicas actuales son `Calendario de reservas 2.q39h6.js` y `Pagina de servicio 2.xnfr4.js`. `MUY PRONTO.ly4ej.js` figura en el inventario Wix. La inspección visual/editor de `Inicio` y `Mis reservas` sigue pendiente; no eliminar páginas por tamaño de controlador. |

## Incidencias adicionales de la lista antigua

1. **BUG-001 y BUG-010 son la misma deuda:** mantener un único ticket con subpruebas de construcción del payload, aceptación Bookings V2 y persistencia del addon.
2. **BUG-006 y BUG-007 están relacionados, pero no son idénticos:** uno trata la migración de la capa de persistencia; el otro la eliminación de opciones legacy. Cerrarlos con búsquedas exhaustivas y tests, no por existencia de `dataAccess.js`.
3. **BUG-004, BUG-005 y BUG-012 apuntan a rutas retiradas:** antes de programar cambios hay que localizar los módulos sustitutos mediante el árbol actual, imports, exports, WebMethods, eventos y jobs.
4. **BUG-016 no autoriza eliminar páginas Wix Bookings nativas:** la propiedad y contenido visual deben verificarse en Wix Editor.

## Cola de cierre recomendada

### P0 — Verificación que condiciona la liberación

1. Ejecutar reserva simple y dual en Wix Runtime con datos de sandbox.
2. Verificar que F1 y F2 quedan vinculadas al mismo `pairToken`, con el gap exacto y el mismo recurso/profesional previsto.
3. Repetir la petición con el mismo `pairToken` y comprobar que no se duplica ninguna reserva ni proyección `CitasF2`.
4. Lanzar dos peticiones concurrentes al mismo slot y comprobar que solo una saga crea la reserva.
5. Forzar fallo después de crear F1 y verificar cancelación compensatoria, estado reconciliable y liberación de todos los locks.
6. Ejecutar checkout de prueba: pago aprobado, rechazado, retorno incompleto y reintento; comprobar transición de la reserva y de `CitasF2`.
7. Verificar roles efectivos y ausencia de secretos/stack traces en respuestas públicas.

### P1 — Cierre de deuda con bajo riesgo

1. Inventariar imports directos de `wix-data`, `suppressAuth` y `suppressHooks` en todos los módulos activos y distinguir tests/mocks de runtime.
2. Localizar escritores reales de inventario y decidir si el dominio sigue en alcance; no crear una colección solo por existir una constante.
3. Auditar datos CMS antes de retirar compatibilidad de campos fiscales antiguos.
4. Verificar catálogo CMS frente a Wix Bookings con IDs y duraciones.
5. Inspeccionar en Wix Editor las páginas `Inicio` y `Mis reservas`; preservar las superficies nativas de Bookings.

### Fuera del MVP

- Veri*Factu y firma externa.
- Proyección y automatización contable.
- Cierres de inventario, salvo que se habilite expresamente inventario en la primera salida.
- Envío de paquetes fiscales por email, hasta localizar y validar su implementación vigente.

## Evidencia y límites de esta reconciliación

- **[Verificado en código]** HEAD `5e553bd1f1a7f50b98d5a05d96682137d1399a4c`; archivos actuales `bookingSaga.js`, `bookingCore.js`, `dataAccess.js`, `internalConfig.js` y tests citados.
- **[Verificado en código]** Ausencia HTTP 404 de las rutas `src/backend/fiscalDocuments.web.js`, `src/backend/inventario.web.js` y `src/backend/contabilidad.js` en la rama base.
- **[Verificado en código]** El test de concurrencia citado ejecuta `Promise.all` sobre dos renovaciones CAS y comprueba un único ganador.
- **[Cambio implementado en esta rama]** Se retira la clave CMS huérfana `HISTORICO_CIERRES_INVENTARIO` sin tocar datos CMS y se amplía SSOT-09 a todos los módulos backend runtime para prohibir imports/llamadas `wix-data` y opciones `suppressAuth` / `suppressHooks`.
- **[CI verificado en PR #1219, SHA `8bf95e32bc4e05bac1897d9707cd36e3c2d5ead4`]** Backend offline quality gates SUCCESS (run `49058359526`): Layer 1 51 suites / 655 PASS / 0 FAIL; Layer 2 27 suites / 320 PASS / 0 FAIL; suite completa 146 suites / 1.289 PASS / 0 FAIL; SDK Cart V2, eCommerce transactions, TPV y ESLint SUCCESS. Gitleaks SUCCESS (run `49058359518`) y Documentation quality SUCCESS (run `49058359560`).
- **[No ejecutado]** `npm audit` se omite en eventos `pull_request` por condición del workflow.
- **[No comprobado]** No se ejecutó Wix Preview/Runtime, checkout, pago, reserva simultánea ni acceso de roles.
- **[No comprobado]** No se inspeccionó el CMS de producción/sandbox ni el contenido visual del Editor.
- **[No comprobado]** No se ejecutó Wix Preview/Runtime, checkout, pago, reserva simultánea ni acceso de roles.
- **[No comprobado]** No se inspeccionó el CMS de producción/sandbox ni el contenido visual del Editor.
- **[No realizado]** No se modificó lógica de negocio, colecciones CMS, secretos, configuración fiscal ni despliegue.

**Conclusión:** la lista del 2026-12-04 no debe utilizarse como backlog ejecutable sin esta reconciliación. El estado de liberación sigue **NO-GO** hasta completar las pruebas Runtime P0 y registrar sus evidencias.
