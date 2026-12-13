# Auditoría global y dossier de continuidad — 2026-12-01

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama inspeccionada:** `main`  
**HEAD inspeccionado:** `c30fd8503f7c00d5344b58ca0f8c449653859b74`  
**Fecha de inspección:** 2026-12-01 (Europe/Madrid)  
**Propósito:** fotografía técnica y handoff verificable para la siguiente sesión.

> Este documento registra inspección de GitHub y documentación/código. No se modificó Wix, no se ejecutaron tests locales ni Runtime en esta auditoría. Los datos históricos de otros runs se conservan con su SHA, entorno y limitaciones. No convertir evidencia offline en aceptación Runtime.

## 1. Resumen ejecutivo

El proyecto cuenta con una base amplia de arquitectura y código en Wix Editor clásico/Velo, con GitHub como SSOT del código. El siguiente objetivo no es reconstruir módulos: es cerrar contratos, corregir la divergencia del bootstrap del TPV, recuperar la aceptación Wix Preview autenticada y demostrar los circuitos completos mediante persistencia, read-back y conciliación.

**Estado de release: NO-GO comercial.** No existe en esta inspección evidencia Runtime actual suficiente para aceptar el conjunto del sistema ni para autorizar operación comercial.

## 2. Baseline GitHub verificado

- `main` HEAD: `c30fd8503f7c00d5344b58ca0f8c449653859b74`.
- Mensaje: `ci(tpv): trigger runtime checks for page and backend changes (#833)`.
- PR #834 y #835 se observaron abiertas en el momento de la inspección. No se fusionaron ni modificaron en esta intervención.
- La secuencia de commits recientes incorpora #817 y #826–#833: conexión del cobro en efectivo con UI, contrato explícito de devolución no integrada, recuperación ante configuración degradada, recuperación de proyección para cierre Z idempotente, identidad de operador/exportación, filtros por sesión, paginación de movimientos y disparadores CI para cambios TPV.
- Las descripciones y commits acreditan cambios de código, no aceptación funcional Runtime.

## 3. PR abiertas

### PR #834 — CI del TPV independiente de credenciales Wix

Propuesta: eliminar la autenticación Wix CLI y el storage state del job de PR. Reservar la autenticación del navegador para ejecuciones manuales `workflow_dispatch`. Mantiene las comprobaciones estáticas y el runtime autenticado como caminos separados.

### PR #835 — contratos de workflow y etiquetas de entorno

Propuesta: alinear `wix.preview.workflow.contract.test.mjs` con el workflow actualizado; diferenciar comprobaciones estáticas de PR y ejecución Runtime manual; corregir etiquetas de Preview/QA publicado.

**Decisión:** revisar el diff combinado, los checks y las dependencias entre ambas PR antes de fusionar. No declarar resueltas por el mero hecho de estar abiertas o de contener correcciones.

## 4. Evidencia CI conocida

Run `46673291137` asociado al trabajo de PR #835:

- Layer 1: 442/442 PASS.
- Layer 2: 273/273 PASS.
- Suite completa: 919 PASS y 4 FAIL; 100 suites.
- La suite fallida identificada en logs es `wix.preview.workflow.contract.test.mjs`.
- Los cuatro fallos corresponden a aserciones de contratos antiguos del workflow (Preview/CLI, autenticación de PR, variables/labels), no demuestran cuatro defectos funcionales del TPV.

**Estado:** suite completa FAIL en esa ejecución. No reutilizar el PASS de Layer 1/2 como PASS global. Volver a ejecutar en el SHA actualizado tras integrar/corregir #834/#835.

Evidencia: [GitHub Actions run 46673291137](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46673291137).

## 5. Evidencia Wix Runtime disponible

La última evidencia Runtime H1 detallada referida en los documentos consultados es el run `46600048745`:

- Wix CLI/storage state preparation: pasos previos satisfactorios según el informe histórico.
- Browser auth: `authenticatedBrowser=false`.
- `iframeCount=0`.
- `TPV_WIDGET_FRAME_NOT_FOUND`.
- No se llegó a MM_READY/MM_CONTEXT ni se invocaron WebMethods operativos.
- Cero escrituras operativas en esa ejecución.

Esto es un fallo de acceso/autenticación/descubrimiento del componente en ese run; no es evidencia de que ventas/caja fallen, porque esos métodos no llegaron a ejecutarse. Tampoco existe en esta auditoría un run Runtime posterior que demuestre que el problema está resuelto.

## 6. Arquitectura y componentes TPV inspeccionados

Arquitectura prevista:

`#htmlTPV.txt → widgetBridge.js → tpvPageController.js → WebMethods .web.js → autorización/validación → repositorio/DAL → Wix CMS y/o Wix Apps → read-back → UI`.

Responsabilidades observadas en el código:
- `#htmlTPV.txt`: interfaz, handshake/contexto, estado de conexión, capacidades, catálogo, operaciones de caja/ventas/cierres y exportación.
- `src/public/widgetBridge.js`: protocolo, correlación request/response, nonce/timeout, validación de mensajes y lifecycle.
- `src/public/tpvPageController.js`: adaptación de acciones UI a WebMethods y respuesta al widget.
- `src/backend/tpv/`: métodos de dominio, permisos, repositorio, ventas, caja, movimientos, cierres y simulación.

El código de controlador y bridge fue inspeccionado; los módulos de backend y widget se revisaron de forma selectiva. Esta auditoría no constituye una revisión exhaustiva línea por línea de todos los archivos.

### Capacidades/limitaciones observadas

- Efectivo: flujo conectado en código según cambios recientes; falta aceptación Runtime con persistencia/read-back.
- Tarjeta: proveedor real no acreditado.
- Refund: el contrato declara integración no disponible; falta integración nativa y ledger inverso.
- `PAYMENT_SIMULATE`: simulación determinista sin PSP, persistencia ni efectos externos; no equivale a cobro.
- Impresión integrada de ticket de venta y hardware: no acreditados.
- Controlador observado: un medio de pago por operación y método EFECTIVO en el flujo actual.

No presentar funcionalidades pendientes como prohibiciones legales: son pendientes de integración/aceptación.

## 7. Hallazgo prioritario: bootstrap de caja

Se observó en `#htmlTPV.txt` que `initializeWidgetAfterHandshake()` puede invocar `CASHIER_BOOTSTRAP` automáticamente cuando el operador está autenticado, la proyección figura `NOT_INITIALIZED`, existe capability `issueTicketZ` y el año operativo local es anterior a 2027.

El plan Runtime documenta que el bootstrap debe originarse mediante una acción explícita de apertura (`SESSION_OPEN`), no como efecto secundario de `CASHIER_STATE`.

**Acción:** inspeccionar consumidor, backend y tests; fijar contrato único. `CASHIER_STATE` debe ser lectura. Bootstrap inicial debe ser explícito, idempotente y trazable; apertura de sesión separada; sin movimientos ficticios; read-back tras persistencia. No aplicar el parche sin revisar el flujo completo y sus tests.

## 8. Arquitectura global por capas

- **Capa 0:** configuración, seguridad, validación, normalización, errores, DAL, logging, persistencia, locks e idempotencia.
- **Capa 1:** Wix Bookings V2 autoridad de reservas nativas; CMS propio como correlación/proyección/reconciliación.
- **Capa 2:** TPV, pedidos, pagos, caja, movimientos, cierres, contabilidad, fiscalidad y jornada laboral.
- **Capa 3:** auditoría, reconciliación visible, preparación y transporte controlado de evidencias.

Autoridad: GitHub = código; Wix Apps = dominios nativos; Wix CMS = entidades propias; SharePoint = custodia documental, no autoridad transaccional.

## 9. Reservas, contabilidad y Capa 3

Los siguientes datos proceden de documentación histórica consultada, no de un nuevo read-back Wix en esta auditoría:

- CitasF2/Bookings: documentación anterior registra 14 registros y divergencias de estado (seis cancelaciones nativas y una reserva creada divergente en una fotografía); reconciliación implementada en código, pero ejecución live del cron no acreditada.
- Reservas canceladas pagadas: documentación registra dos casos con importes 18,15 € y 92,45 € con conciliación/compensación pendientes. No crear refunds ni ledger sin reconstruir primero orders/payments/refunds nativos.
- Capa 3/SharePoint: preparación documental parcialmente desarrollada; transporte, autenticación, confirmación de recepción y recuperación no acreditados.
- VERI*FACTU: subsistema de cumplimiento productivo independiente; no debe bloquear pruebas de caja/IVA/tickets sintéticos que no produzcan efectos fiscales reales. La activación productiva exige contraste normativo oficial y validación profesional.

Revalidar todos estos datos antes de cualquier mutación.

## 10. Documentación desalineada

Se observaron documentos rectores con baselines anteriores (28-11 y 01-12 08:48) frente a `main` en `c30fd850`. También existen referencias históricas contradictorias sobre Draft/Published. Esta auditoría no ejecutó GetSiteContext; por tanto, el estado Wix actual debe considerarse **no comprobado en esta intervención**. El último estado documental consultado indica Published en una actualización de las 08:48, pero no se presenta como lectura live de las 16:00.

Actualizar STATE-NOW con un nuevo bloque fechado y mantener las observaciones históricas, no borrarlas.

## 11. Hoja de ruta priorizada

### P0 — siguiente sesión
1. Revisar diffs combinados y checks de #834/#835; cerrar los contratos y conseguir CI completo PASS.
2. Actualizar estado/documentación al SHA integrado.
3. Resolver bootstrap automático frente a apertura explícita.
4. Recuperar sesión Playwright autenticada y acceso real al HTML Component.
5. Acreditar MM_READY → MM_CONTEXT → CASHIER_STATE en Preview read-only.
6. Confirmar destino de escritura y aislamiento Sandbox/Live antes de E2E.

### P1 — aceptación funcional
1. Ejecutar venta sintética/efectivo con persistencia, read-back y conciliación.
2. Probar idempotencia, concurrencia y recuperación ante persistencia incierta.
3. Validar Ticket X, cierre Z, sesión cerrada y exportaciones.
4. Probar permisos con roles reales.
5. Reconciliar Bookings/CitasF2 y resolver pagos históricos solo con trazabilidad nativa.
6. Validar webhooks, claims y markers.
7. Revisar pendientes de Capa 0.

### P2 — release
1. Integración de devoluciones y proveedor de tarjeta si se aprueba alcance.
2. SharePoint/transporte Capa 3.
3. Fiscalidad/VERI*FACTU y facturación productiva.
4. Hardware/impresión.
5. Auditoría final y aprobación expresa de producción.

## 12. Protocolo de trabajo para la siguiente sesión

1. Leer `NEXT-SESSION-2026-12-01.md` (retirado; evidencia conservada en el historial Git), este informe y [STATE-NOW](../STATE-NOW.md).
2. Consultar GitHub para obtener HEAD, PR, checks y ramas actuales; no asumir que siguen iguales.
3. Inspeccionar código actual antes de modificarlo.
4. Trabajar en rama/PR; evitar cambios directos en main.
5. Ejecutar Layer 1, Layer 2 y suite completa; etiquetar resultados por SHA.
6. Runtime primero bridge-smoke/read-only; E2E de escrituras solo con ámbito de datos aislado y efectos Wix Apps revisados.
7. Actualizar STATE-NOW y este handoff con resultados, URLs de runs y SHA exacto.

## 13. Evidencia y límites de esta auditoría

- **VERIFICADO — GitHub:** HEAD `c30fd850...`, archivos seleccionados, commits recientes, PR abiertas #834/#835 y run CI `46673291137`.
- **VERIFICADO — estático:** estructura del bridge/controlador/widget y responsabilidades descritas en archivos consultados.
- **DOCUMENTADO — histórico:** run Runtime `46600048745`, datos CitasF2/Bookings y compensaciones financieras descritas arriba.
- **NO COMPROBADO:** ejecución local, Runtime/Preview actual, GetSiteContext actual, estado actual de CMS, publicación/sincronización Git-Wix y pruebas E2E en esta auditoría.

**Conclusión:** el proyecto tiene una base técnica avanzada, pero la aceptación debe basarse en circuitos demostrados (operación → persistencia → read-back → conciliación → evidencia), no en presencia de código o tests offline. Release permanece NO-GO comercial.
