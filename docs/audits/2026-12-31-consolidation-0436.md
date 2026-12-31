# Consolidación técnica y deuda abierta — 2026-12-31 04:36 Europe/Madrid

## 1. Baseline GitHub verificado

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama base: `main`.
- HEAD: `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2`.
- PR abiertas: **0** (consulta GitHub `is:open`).
- Issues abiertas: **32** (consulta GitHub `is:open`).
- Protección de `main`: **no verificada**. La última evidencia disponible es HTTP 403 al consultar branch protection; no afirmar que los checks sean obligatorios.

### Integraciones recientes
| PR | Resultado | Merge SHA |
|---|---|---|
| #2288 — capacidades de interfaz TPV derivadas en backend | MERGED | `12495ad222f637987e48ce63c731685bba47663e` |
| #2290 — actualización de estado post-capacidades TPV | MERGED | `b33ebd4a21972febbd1c0db2bc076db3f7f91013` |
| #2291 — accesibilidad modal y revalidación Wix Apps | MERGED | `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2` |

### CI del HEAD exacto
Los workflows asociados al evento `push` de `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2` terminaron:
- Backend offline quality gates — run [52893779226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779226): **SUCCESS**.
- Documentation quality — run [52893779190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779190): **SUCCESS**.
- Wix platform guards — run [52893779283](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779283): **SUCCESS**.

Esto acredita CI del SHA indicado; no acredita Wix Runtime, publicación ni E2E.

## 2. Cambios de código integrados y auditados

- PR #2285 retiró la creación/eliminación de trazas sintéticas y los marcadores QA automáticos de las nuevas operaciones; se conserva lectura histórica de registros antiguos. La clasificación de operaciones nuevas corresponde al operador humano.
- PR #2288 incorporó capacidades explícitas server-derived para la interfaz TPV. Son presentación, no autorización: cada WebMethod conserva su comprobación backend.
- PR #2291 añadió nombres accesibles a seis controles dinámicos del TPV y reforzó contratos de accesibilidad/teclado.
- PR #2291 añadió un contrato que comprueba el uso de APIs nativas Wix Bookings, Stores Catalog V3 y eCommerce como autoridades de catálogo/pedido.
- La auditoría read-only de Wix del PR #2291 observó 24 productos visibles de Stores V3, 94 servicios Bookings V2, esquemas/ACL CMS y configuración Orders Settings `ON_ORDER_PLACED`. No se modificaron datos ni ajustes.
- El modal TPV ya dispone de semántica dialog, gestión de foco, Tab/Escape y retorno de foco; los seis controles dinámicos detectados quedaron etiquetados. La aceptación con lector de pantalla y navegador real sigue pendiente.

## 3. Estado Wix y límites operativos

La última evidencia tenant documentada en la auditoría #2291 registró Wix Editor clásico, Velo activo, EUR y Europe/Madrid; GetSiteContext devolvió **Draft** en esa consulta. Esto es una observación fechada, no prueba de sincronización Git→Editor ni de publicación actual. Contrastar el panel antes de cualquier operación.

No se ejecutaron Preview/Runtime ni E2E autenticados. No se hicieron escrituras CMS, reservas, pagos/devoluciones, movimientos o cierres de caja, cambios de stock, automatizaciones, sincronizaciones SharePoint, remisiones AEAT, cambios de secretos/permisos ni publicación.

Gates que deben permanecer cerrados:
- AEAT/Veri*Factu: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, producción no aprobada, solo `TEST_EXTERNAL`.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Fichajes: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Hardware TPV no homologado; no inferir captura/settlement real de tarjeta o Bizum.
- No usar Wix Test Site como sandbox aislado sin demostrar aislamiento: las colecciones pueden ser compartidas.

**RELEASE = NO-GO.** CI verde y cero PR abiertas no equivalen a aceptación operativa.

## 4. Deuda abierta — priorización de ejecución

### P0 — bloqueos de integridad/operación
- #520 — automatizaciones Wix ACTIVE: inventario documentado de 12 activas en el último corte (10 PREINSTALLED y 2 APPLICATION de formularios); siete preinstaladas no modificables. No disparar triggers durante QA. Falta run history/contención verificable.
- #1212 — entorno no productivo válido para checkout Bookings.
- #1210 — lifecycle nativo F2 tras pago Cart V2.
- #1204 — expiración Cart V2 y carrera de pago tardío.
- #525 — serialización/CAS de todos los escritores de CajaActual.
- #290 — claims atómicos de webhooks antes de side effects.
- #416 — conciliación de compensaciones históricas y singleton de caja; no crear movimientos para forzar saldos.
- #441 — guard de webhook fiscal POS y recuperación histórica; AEAT permanece bloqueado.

### P1 — seguridad, conciliación y aceptación Runtime
- #1918 — la clasificación de tender ya fue corregida estáticamente por PR #1959: solo permite WIX_PAYMENTS con pagos online aprobados, referencia de gateway y total conciliado; offline/mixto/no conciliado pasa a MANUAL_REVIEW_REQUIRED sin writer automático. PR #1962 añadió intent durable/retry. Pendiente Runtime/read-after-write, retry incierto, idempotencia y conciliación end-to-end; no reabrir el cambio de código sin nueva evidencia.
- #1616 — autorización TPV por roles reales en Runtime.
- #210 — protección de main y required checks; permisos actuales de integración insuficientes para verificar/configurar branch protection.
- #2255 — comprobar GitHub Integration y reconciliar cinco HTML Components/cuatro Custom Embeds en Wix Editor.
- #2254 — privacidad de campos Members en Dashboard y prueba anónima.
- #2236 — My Bookings debe mostrar F1 y ocultar F2.
- #522 — conciliar flags de pago de ServiciosCatalogo con Bookings Services V2.
- #291 — verificar controlType persistido antes de removeById.
- #261 — restringir inserciones manuales en ledgers financieros/laborales.
- #173 — M365/Graph: el issue conserva un diseño histórico con QAE2ESimulaciones/qaMarker que ya no representa el flujo actual tras la retirada de marcadores automáticos. Mantener writer SharePoint cerrado; reconciliar el issue con el contrato vigente antes de reactivar cualquier sync.
- #188, #211 — E2E de área cliente, F1/F2, Bookings y Payments solo tras resolver aislamiento y automatizaciones.
- #164, #159, #162 — seguridad del bridge calendario, idempotencia de display tokens y recuperación de reprogramación dual.
- #237, #224, #972 — inventario nativo, Zona Staff y clasificación histórica de pedidos POS.

### P2 / fuera del MVP
- #1931 — auditar versiones fijadas Wix SDK V2; no hacer upgrade masivo sin compatibilidad y CI.
- #1902 — bloque público Members Area y promesas de confirmación.
- #415 — consolidación MapaStaff/DatosFiscales.
- #209 — SIF/Veri*Factu fuera del MVP.
- #1792 — rectificaciones AEAT y Runtime del calendario simple.
- #1640 — backlog general de release; desglosar en issues atómicas y evitar duplicar las incidencias específicas.

El recuento de 32 issues se obtiene de la consulta GitHub del corte. Los títulos y prioridades anteriores agrupan los bloqueos relevantes; no se cierran issues por tener PR fusionadas si el criterio exige Runtime o read-back.

## 5. Próxima secuencia recomendada

1. Completar la aceptación Runtime pendiente de #1918: read-after-write, retry incierto, idempotencia y conciliación end-to-end; la corrección estática ya está integrada. Sin modificar código fiscal ni hacer pagos reales.
2. Cerrar primero #525/#290/#416 con pruebas controladas y read-back en entorno autorizado; no alterar registros históricos para cuadrar caja.
3. Obtener entorno Bookings no productivo realmente aislado y resolver #1212/#1204/#1210 antes de E2E dual.
4. Ejecutar validación autenticada de roles TPV, My Bookings y accesibilidad en Wix Runtime.
5. Reconciliar Wix Editor/GitHub y privacidad Members mediante inspección de panel; no desconectar/reconectar la integración.
6. Reconciliar issues/documentación SharePoint heredadas con el contrato actual, manteniendo writers deshabilitados.
7. Obtener permisos de administración GitHub para proteger `main` y verificar required checks.

## 6. Criterio de cierre de esta consolidación

- Baseline, PR y CI reconsultados en GitHub; 0 PR abiertas.
- Cambios funcionales recientes descritos con su SHA y alcance.
- Backlog de 32 issues agrupado por riesgo; RELEASE NO-GO preservado.
- No se ejecutaron efectos en tenant ni sistemas externos.
- No se afirma que la deuda técnica esté cerrada: queda priorizada para lotes pequeños, cada uno con causa raíz, tests, PR y CI sobre SHA final.
