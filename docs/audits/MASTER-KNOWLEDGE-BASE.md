# MASTER KNOWLEDGE BASE — MarianMadridZ

**Corte verificado:** 17/12/2026 03:40 CET  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**HEAD base al inicio de la reconciliación:** `a211a5e939664298af9534729c16fc14ddf5478b` (antes de fusionar la PR #1433).  
**Última consolidación documental:** PR #1433, merge `7cd28203de5a738b190ca61e0b6d86d8e72edccf`.  
**Propósito:** consolidar decisiones y estado; no sustituye código, tests ni evidencia de ejecución en Wix/Microsoft 365.

> **Precedencia:** código y tests de `main` → configuración y permisos efectivos leídos → pruebas runtime/tenant → documentación. Una ruta calculada, un script o CI verde no prueban una operación física.

## 1. Invariantes de seguridad

Valores contrastados en `src/backend/internalConfig.js`:

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`
- `EXTERNAL_INTEGRATION_READ_ONLY = true`
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`; entorno permitido: `TEST_EXTERNAL`
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`
- `CMS_DRAFT_MAINTENANCE_ENABLED = true`, con allowlist de colecciones propias; esta bandera no demuestra por sí sola que el sitio siga en Draft. Debe deshabilitarse y verificarse antes de publicar.
- `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false` (contrato/configuración de seguridad vigente).
- **Release: NO-GO.** No activar writers, publicación ni automatizaciones externas por haber superado CI.

## 2. Arquitectura y decisiones vigentes

- **Wix es SSOT** de los datos y procesos de negocio. SharePoint es custodia/registro externo complementario; no escribe de vuelta en Wix.
- **Power Automate** es auxiliar. No es el writer RAW ni se considera inspeccionado/validado sin exportar configuración, revisar acciones/conexiones y comprobar ejecución en el tenant.
- La entrega RAW prevista corresponde al backend Wix mediante Graph app-only; está bloqueada por `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- `RawSourceOutbox` es append-only en la capa de aplicación. Eso no equivale a WORM ni prueba no sobrescritura/borrado en SharePoint.
- Los registros fuente conservan su identidad y naturaleza; las correcciones se relacionan como nuevos eventos. No convertir reservas en facturas, pedidos en cobros ni agenda en fichajes.
- AEAT/VeriFactu: solo `TEST_EXTERNAL`; producción no aprobada. No declarar conformidad sin validación oficial y runtime.
- TPV: autorización basada en `Permissions.SiteMember` y `requireStaffCollaboratorAccess`; no usar `MapaStaff` ni `Permissions.Anyone` como autorización.
- Mantener históricos y carpetas no canónicas. No mover, renombrar ni borrar por inferencia.

## 3. Mapa lógico RAW — autoridad del código

El resolver puro `src/backend/exports/rawSharePointRouting.js` define diez dominios lógicos sobre ocho raíces funcionales. Calcula rutas; no crea carpetas, escribe ni concede permisos.

| Dominio | Destino lógico |
|---|---|
| bookings | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas` |
| orders | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos` |
| payments | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones` |
| tpv | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV` |
| cash | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos` |
| refunds | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos` |
| invoices | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas` |
| documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos` |
| inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` |
| labor | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

Las rutas mensuales derivan de `occurredAt` y la zona horaria de la fuente, nunca del reloj del worker ni de `exportedAt`. Laboral conserva la jerarquía especial de año / `Registros_Horarios_Mensuales` / mes. No crear una novena raíz RAW ni aprovisionar las nomenclaturas antiguas `03_TPV_Ventas`, `04_Pagos`, `06_Cierres_Z`, etc.

## 4. SharePoint — evidencia física y límites

Destino canónico: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.

- **Raíces:** las ocho raíces funcionales están confirmadas por lectura delegada del 17/12/2026.
- **Árbol QA:** el usuario confirmó su eliminación y la lectura GET-only de la raíz no devolvió `_QA_SINTETICO`. No recrear carpetas QA.
- **Rutas RAW:** las carpetas terminales canónicas bajo 08 y las rutas base de inventario 06 y laboral 07 fueron observadas. No se presume la existencia de todas las particiones año/mes.
- **Históricos:** permanecen carpetas adicionales `06_Cierres_Z`, `09_Auditoria_Sistema` y `10_Documentos_Adjuntos`; no son destinos del router y no deben borrarse ni renombrarse sin inventario y aprobación.
- **ACL:** lectura parcial solamente: `Integrantes` con `write` en 06 y `read` en 08; 07 solo mostró `Propietarios`. No se acredita un rol personalizado append-only efectivo.
- **Graph app:** el consentimiento Entra `Sites.Selected` no acredita el grant de recurso `write` en el sitio. El grant app-only de Wix sigue sin verificación autoritativa.
- **Power Automate:** los flujos `Wix Fiscal España` y `Gestor Wix Microsoft` fueron mencionados en exportación del usuario, pero su configuración/acciones/conexiones no han sido inspeccionadas aquí.
- **Workflow de aprovisionamiento QA:** retirado como no-op; no volver a ejecutarlo.
- No usar acciones path-based contra la biblioteca predeterminada `Documentos` para provisionar `MarianMadrid_RegistroFiscal`.

**Conclusión M365:** rutas físicas canónicas observadas; árbol QA eliminado; ACL/grant app-only incompletos o no acreditados; round-trip físico Wix → Graph → SharePoint no ejecutado. PA-01..PA-05 están diseñados pero no certificados en tenant. No habilitar escrituras.

## 5. Wix, CMS, runtime y fiscal

- La configuración de mantenimiento CMS Draft está habilitada en código para allowlist de colecciones propias. No autoriza colecciones Wix Apps, acceso anónimo ni publicación. La condición Draft y los tests Wix Runtime positivos/negativos siguen necesitando prueba actual.
- Fase Wix Preview/Runtime: sincronización real Velo, recorridos autenticados read-only y Playwright no se consideran completados por tests offline.
- Reservas duales/Cart V2: el ciclo nativo de F2, carreras de pago tardío y disponibilidad de entorno de checkout Bookings no están aceptados por runtime.
- CajaActual, TPV, inventario, permisos CMS y conciliaciones históricas mantienen issues abiertos cuando falta prueba de runtime/read-back.
- AEAT/VeriFactu sigue sin aceptación oficial completa, validación integral de XSD/firmas/QR ni aprobación productiva.

## 6. Estado GitHub verificado

- `main`: `a211a5e939664298af9534729c16fc14ddf5478b`.
- Último commit: merge de PR #1432, incorporación de esta base maestra.
- Runs de `push` sobre ese SHA: Backend offline quality gates #8689 **success**; Documentation quality #1484 **success**; Secret scanning #7942 **success**.
- PR abiertas: **0**.
- Issues abiertos: **30**. No se cierran por cambios documentales o CI offline; cada cierre exige satisfacer sus criterios, incluidos runtime/tenant cuando corresponda.
- La PR #1432 se fusionó con 3/3 checks previos exitosos. CI offline no certifica Wix Runtime, M365 ni AEAT.

## 7. Secretos y despliegue

Los nombres de secretos se deben confirmar contra los lectores activos del código. Nunca documentar valores. Wix Secrets/almacenes protegidos son la ubicación de credenciales; no imprimir tokens, secretos ni estados autenticados.

Secuencia de GO:
1. Core: CI, contratos, flags y protección de ramas.
2. Wix: confirmar Draft, sincronización Velo y pruebas autenticadas read-only.
3. M365 QA: completar árbol exact-drive, ACL, grant app-only; después round-trip sintético, read-back, hash, idempotencia y rollback.
4. Fiscal: pruebas externas oficiales y revisión profesional; sin escrituras reales.
5. Cutover: limpieza sintética aprobada, permisos, evidencias y autorización GO explícita.

**Dictamen:** repositorio consolidado y CI de main verde; no listo para escrituras externas, aceptación runtime completa, publicación ni producción. Mantener todos los bloqueos y `RELEASE: NO-GO`.

---
**Mantenimiento:** toda actualización debe indicar fecha, SHA y evidencia. Diferenciar implementación, configuración, permisos, ejecución y prueba física.


## Actualización 2026-12-17 — Power Automate

El catálogo normativo único PA-01..PA-05 se define en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12](../architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Las propuestas anteriores PA-01 de correo de proveedores, PA-04 de carpetas QA, PA-02B/Cierre Z, C3 y evidencia laboral quedan fuera del catálogo. No se afirma que los cinco flujos nuevos existan en el tenant. Los flujos históricos mencionados por el usuario siguen sin definición inspeccionada y no se eliminan/desactivan sin inventario y análisis de dependencias.


## Addendum — consolidación reservas duales y Preview read-only (17/12/2026, 15:26 CET)

### Estado de código y merges

- Base documental actualizada sobre `main` después de integrar PR #1459 (merge commit `c504064fa05ac4438553a2f06f46f790765720e8`). PR #1456, #1457, #1458 y #1459 constan integradas; no se ha modificado configuración Wix ni datos del negocio en esta consolidación.
- PR #1456: `bookingSaga.js` permite que el cliente envíe F1 sin límites F2; la saga deriva ambos límites de F2 en servidor. Si el cliente aporta solo uno de los dos límites F2, se rechaza el payload antes de los writers nativos.
- PR #1458: la página clasifica el flujo dual a partir de `ServiciosCatalogo.allowCombine`, no de la presencia opcional de `slotF2`; la confirmación consume `f2Start` y `f2End` devueltos por la saga.
- PR #1459: el resumen del workflow autenticado lee el mismo archivo de informe que el runner y el paso de publicación del artefacto.
- PR #1457 documentó la verificación Graph GET-only de SharePoint y los límites de evidencia; no cambió ACL ni contenido M365.

### Contrato funcional dual — autoridad del proyecto

- F1 es la única fase seleccionable por el cliente en `ServiciosCatalogo` y la única fase comercial que participa en el checkout.
- F2 es una fase técnica interna, gratuita y creada automáticamente por la saga tras recibir la reserva F1. No debe ofrecerse como reserva directa ni iniciar checkout/cobro independiente.
- `F2.start = F1.end + exposureDuration`; `F2.end = F2.start + linked F2 duration`. La duración de exposición es un intervalo libre entre servicios, no una prestación reservable.
- F1 y F2 deben conservar el mismo profesional/recurso disponible, validarse contra Bookings Time Slots V2 y quedar correlacionadas como pareja. Los controles de idempotencia, locks, compensación y recuperación permanecen activos.
- La regla de precio cero y la ausencia de checkout F2 son reglas de negocio implementadas por el proyecto; no son una garantía automática de Wix por seleccionar `OFFLINE`.

### Contraste con documentación oficial Wix

- [Services V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/introduction): define los servicios, duración, precio, personal y políticas de reserva.
- [Create Service](https://dev.wix.com/docs/api-reference/business-solutions/bookings/services/services-v2/create-service): `onlineBooking.enabled=true` incluye el servicio en el flujo de reserva de servicio único. Por ello, F2 no debe exponerse como servicio seleccionable por el cliente.
- [Time Slots V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/introduction): disponibilidad, recursos y restricciones de reserva son conceptos distintos; un slot disponible puede no ser reservable online por políticas.
- [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking): especificar un recurso activa comprobación de disponibilidad; `selectedPaymentOption` expresa la intención de pago y Wix no acepta un `paymentStatus` impuesto en Create Booking. El proyecto debe garantizar por su propio flujo que solo F1 inicia checkout.
- [Sample Flows](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/sample-flows): recomienda revalidar el slot seleccionado antes de Create Booking.
- Wix no define `exposureDuration` ni el vínculo F1/F2 como semántica nativa; son reglas del catálogo y la saga Marian Madrid.
- No se ha cambiado `onlineBooking.enabled` de los 24 servicios F2 en esta consolidación. La configuración nativa sigue pendiente de ajuste explícito y verificación posterior; no se presume que el mero ocultamiento visual del servicio impida su inclusión en el flujo de servicio único.

### Evidencia CI y límites de Preview

- PR #1456, head `ae046addd8c628e3771657e6e8941c7d52a6447b`: backend offline, documentación y Gitleaks = SUCCESS.
- PR #1458, head `fa27feb3f5bea54b68018ef02f794dded86dd09b`: backend offline, documentación y Gitleaks = SUCCESS.
- PR #1459, head `622fabd0650ba5a8757dc4328bbe6c3652224ad1`: backend offline, documentación y Gitleaks = SUCCESS.
- Los resultados detallados de suites y contadores se conservan en el log de iteraciones `docs/ITERATIVE-ENGINEERING-WIX-PREVIEW-READINESS.md`; no se extrapolan a Runtime.
- Los workflows anónimos y autenticados de Bookings están configurados como `workflow_dispatch`, con `WIX_BOOKING_RUNTIME_MODE=read-only`, destino allowlisted `www.marianmadrid.es` y marcador `rc=test-site`. Los runners bloquean mensajes de envío y peticiones de creación de reservas.
- **Wix Preview online: NOT RUN en esta sesión.** La integración GitHub disponible no expone `workflow_dispatch`; no hay evidencia de navegación Playwright contra Preview en esta ejecución.
- **M365:** las lecturas Graph previas son parciales; no se ejecutó Power Automate ni un round-trip de escritura. Se mantienen ACL y biblioteca fiscal sin cambios.

### Pendientes fuera del alcance consolidado

- Issue #1403 permanece OPEN: falta acreditar un mecanismo oficial server-side que vincule la política de mantenimiento CMS Draft al Site ID y estado de publicación. No se cierra ni se declara resuelto por los merges de reservas.
- La configuración `onlineBooking.enabled=false` de F2 y su read-back de los 24 servicios requiere una intervención Wix separada. No se realizó aquí.
- Mantener `RELEASE: NO-GO`, RAW deshabilitado, integración externa read-only, notificaciones deshabilitadas y escritores fiscales cerrados.
