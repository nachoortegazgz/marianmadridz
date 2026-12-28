> **Addendum de estado — 2026-12-28:** PR #1990 está integrada en main (`b7771c938ae9011e0d55acc1641df06fd1037e86`). Esto no sincroniza el código con Wix Editor ni habilita la campaña. Se confirma por Graph la biblioteca real `MarianMadrid_RegistroFiscal` y la carpeta `08_Auditoria_y_Trazabilidad`; la ACL delegada observada muestra Propietarios=owner, Integrantes=read y cuentas humanas conectadas=write, sin principal de aplicación en esa ACL. El grant app-only `Sites.Selected`, el token del writer Wix y su ejecución no están verificados. No se crearon ni eliminaron anotaciones, ni se hizo upload/read-back desde Wix. **Runtime TPV y SharePoint E2E siguen NOT RUN/BLOCKED; RELEASE NO-GO.** No ejecutar la secuencia hasta autorización específica, sincronización autorizada del SHA, gates de aislamiento/efectos externos, writer app-only y reset demostrado.

---

# Runbook — simulacro manual TPV con código de producción

**Estado:** PREPARACIÓN TÉCNICA · ALCANCE DE ESCRITURAS TPV PENDIENTE · NO EJECUTADO EN WIX RUNTIME.  
**Campaña:** `MM-TPV-MANUAL-SIM-20261228-01`  
**Marcador propuesto:** `PRUEBA-20261228-CCNFMRC` (el artefacto histórico existente conserva `QA-20261228-CCNFMRC`).  
**Sitio:** `https://www.marianmadrid.es` · Wix Classic Editor + Velo · EUR · Europe/Madrid.

## 1. Objetivo y autoridad

Ejercitar manualmente el circuito TPV real —apertura, ventas, pagos offline simulados, movimientos, lectura, arqueo X y cierre Z— usando los mismos WebMethods, validaciones, locks, idempotencia, persistencia y conciliación del despliegue real. El marcador es metadato explícito; no se introduce una lógica comercial alternativa ni un writer QA separado.

El propietario ha ordenado preparar anotaciones en colecciones LIVE y biblioteca real, eliminar lógica paralela QA y usar código operativo para simulacros realistas, manteniendo AEAT bloqueado y pagos simulados. No ha especificado si autoriza apertura/cierre de caja, ventas, pagos, movimientos, Ticket X/Z o devoluciones. No ejecutar ninguna de esas escrituras hasta que el alcance operativo quede definido. Esta petición tampoco autoriza sincronizar/publicar Wix ni cambiar ACL.

## 2. Evidencia y baseline LIVE — 2026-12-28

Lectura Wix Data API con `consistentRead=true`; no se modificaron datos:

| Colección | Resultado | Observación |
|---|---:|---|
| `TransaccionesTPV` | 8 | Los cinco registros más recientes consultados tenían `status=simulated`, sesión heredada `TPV-1797976047595` y no exponían `recordMarker`. No modificar. |
| `MovimientosCaja` | 1 | Registro descriptivo `Simulacro TPV · venta en efectivo`; sin marcador en los campos consultados. No modificar. |
| `CajaActual` | 0 | No existe singleton inicializado; el estado leído por TPV debe confirmar `NOT_INITIALIZED` antes de abrir. |
| `ControlOperativo` | 150 | Los cinco elementos más recientes consultados eran registros de control/locks. Consulta específica `TPV_AUDIT_EVENT`: 0. |
| `HistoricoCierresZ` | 0 | Histórico de solo lectura; no es el escritor de cierre Z. |
| `QAE2ESimulaciones` | WDE0025 | La colección no existe. No recrearla. |

**Estado Wix:** GetSiteContext confirma Published, Editor clásico y Velo habilitado. Esto no demuestra que la rama GitHub esté sincronizada en el Editor ni que el Runtime contenga el código de esta PR.

**Evidencia SharePoint histórica:** [TPV-SIMULACRO-20261228-QA-20261228-CCNFMRC.json](https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones/2026/12/TPV-SIMULACRO-20261228-QA-20261228-CCNFMRC.json). El artefacto histórico fue leído y su contenido corresponde a PREPARACIÓN, no ejecución. Su read-back mediante acceso delegado no acredita writer app-only Wix ni corrige la ACL P0.

## 3. Corrección de etiquetado integrada

La auditoría del código encontró que `tpvRepository.js` generaba marcadores automáticamente para eventos físicos y auditorías TPV aunque `QA_RECORD_MARKERS_ENABLED=false`, con riesgo de etiquetar operativa real. PR #1911 ya integró la corrección: los writers conservan únicamente marcadores explícitos y no generan etiquetas por defecto. Esta PR alinea el formato de nuevas escrituras con `PRUEBA-AAAAMMDD-XXXXXXX`, mantiene `QA-` para lectura histórica y rechaza `QA-` como marcador de nuevas operaciones. El widget utiliza los mismos WebMethods y writers operativos; no crea colecciones ni writers paralelos.

**No ejecutar la campaña hasta que el propietario defina expresamente las operaciones LIVE autorizadas, la ACL P0 se corrija mediante autorización, y se verifique el writer y Runtime aplicables.** Esta intervención no ha sincronizado ni publicado Wix.

## 4. Secuencia manual propuesta

Antes de cada escritura, leer `CASHIER_STATE`; si aparece sesión inesperada, discrepancia, cierre pendiente o resultado incierto, detenerse y conciliar. Si se autoriza el lote, seleccionar el marcador `PRUEBA-20261228-CCNFMRC` en el campo de referencia de auditoría.

1. **Apertura:** abrir sesión del día con fondo sintético de referencia 300,00 EUR. Verificar lectura posterior de sesión, movimiento de apertura, singleton `CajaActual` y auditoría. El motivo queda prefijado con el marcador.
2. **Movimientos:** registrar una entrada y una salida pequeñas, ambas descritas como simulacro. Verificar ledger físico, `MovimientosCaja`, `ControlOperativo`, proyección de caja y read-back.
3. **Venta pendiente:** seleccionar un servicio de precio fijo EUR, sin asociar contacto/cliente, registrar sin pago y verificar la orden Wix sintética y `TransaccionesTPV` con marcador.
4. **Pagos simulados:** completar una venta de prueba en efectivo y otra con referencias ficticias `SIMULADO-QA-...` para tarjeta/Bizum. La interfaz debe mostrar explícitamente que, con marcador PRUEBA, se crea un registro offline sintético en Wix; no se llama a datáfono, Bizum ni PSP y no se mueve dinero. No seleccionar cliente ni usar una reserva real.
5. **Pago mixto secuencial:** iniciar una venta sintética y completar parciales secuenciales; comprobar que cada intención conserva la idempotencia, el marcador de la venta, el ledger y el estado del pedido original de esa venta sintética.
6. **Ticket X:** consulta de solo lectura; verificar que no cierra sesión ni modifica los totales.
7. **Cierre Z:** primer conteo con discrepancia controlada de 0,01 EUR para forzar segundo recuento; verificar `CIERRE_PENDIENTE`. Realizar segundo conteo con importes reales del ledger, verificar que prevalece el segundo recuento, cierre único, histórico y read-back final. No retirar efectivo.

## 5. Operaciones excluidas

- **Liquidación de saldo de reservas:** excluida; modifica el pedido original de Bookings y no se debe usar una reserva real como fixture.
- **Devolución en efectivo:** excluida de este simulacro. El WebMethod exige confirmar entrega física del efectivo y registra un reembolso nativo Wix. No marcar esa confirmación si no se entrega dinero; no se debe falsear el hecho para completar una prueba.
- **Pagos/capturas reales:** prohibidos. Las referencias externas de simulacro son ficticias y solo se usan con el marcador PRUEBA.
- **AEAT/SIF/Veri*Factu:** bloqueados. No tocar flags, ledger fiscal, outbox, certificados, jobs ni gateways.
- **Notificaciones y automatizaciones:** no activar ni disparar. Usar venta sin contacto; no crear reservas ni pedidos vinculados a clientes.

## 6. Aceptación y conciliación

Una operación solo pasa si:

- la respuesta backend es SUCCESS y contiene traceId;
- el registro aparece en la colección LIVE correcta con el marcador exacto;
- la lectura posterior coincide con el resultado devuelto;
- el ledger físico mantiene secuencia/hash y el movimiento corresponde a la sesión;
- la proyección `CajaActual` coincide con el resumen reconstruido;
- el reintento idempotente no duplica el registro;
- el cierre Z conserva primer y segundo conteo y queda cerrado con diferencia conciliada;
- la evidencia de campaña se actualiza en el archivo SharePoint real y se verifica su read-back.

No borrar ni modificar registros históricos. El reset de los datos sintéticos se realizará solo después de inventario exacto, conciliación y autorización del propietario; nunca mediante borrado masivo ni limpieza automática.

**Estado final actual:** NO-GO para ejecución Runtime hasta merge, sincronización/publicación autorizada y verificación del código efectivo en Wix. No se ha ejecutado ninguna operación TPV desde esta sesión.


## Actualización de estado posterior a PR #1911 — 2026-12-28

La PR [#1911](https://github.com/nachoortegazgz/marianmadridz/pull/1911) ya está integrada en GitHub. El merge commit es `7fe4e86147f38d41759eda227f56762bd2fa1f7f`; la rama main verificada posteriormente está en `4d8de67b7483e2fc858d7e3203963a29bb04ec22`. Los workflows post-merge Backend offline quality gates (run [52264327498](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52264327498)) y Documentation quality (run [52264327641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52264327641)) terminaron SUCCESS sobre ese SHA de main.

**Esto no autoriza ni acredita sincronización/publicación Wix.** La campaña sigue PREPARED, no ejecutada: aún no hay Runtime, WebMethods, escritura de prueba ni read-back. Antes de ejecutar la secuencia de este runbook, el código efectivo debe estar sincronizado/publicado en Wix mediante autorización separada y debe comprobarse la sesión autenticada, permisos, baseline de caja y ausencia de side effects. Mantener todos los límites y exclusiones de este runbook. La devolución en efectivo y liquidación de reservas siguen excluidas.

**Estado actual:** Git integrado + CI post-merge PASS; Runtime TPV NOT RUN; release NO-GO.
