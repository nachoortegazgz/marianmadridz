# Release readiness — Marian Madrid

**Corte:** 2026-12-04 · **Estado global: NO-GO comercial.**  
La evidencia vigente de GitHub/CI se registra en [STATE-NOW](STATE-NOW.md). La política QA es [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No duplicar aquí históricos de ejecuciones.

## Estado de aceptación por capa

| Capa / dominio | Estado actual | Evidencia necesaria para cerrar |
|---|---|---|
| Capa 0 — seguridad, validación, DAL, errores, persistencia | CI offline PASS en HEAD actual; aceptación integral Runtime no acreditada | Tests del contrato afectado y validación de los WebMethods reales |
| Capa 1 — Bookings V2 simples/duales | Implementación en repo; aceptación Runtime actual no acreditada | Crear/confirmar/cancelar/reprogramar ambas fases con gap, locks, compensación y read-back |
| Capa 2 — TPV/caja | Código y CI offline; Runtime E2E actual no acreditado | Apertura, venta, pago, movimientos, devoluciones, X/Z, read-back y conciliación |
| Capa 3 — auditoría/exportación | Parcial; transporte externo no acreditado | Exportación completa, custodia SharePoint, permisos y evidencia |
| Fiscal/SIF/Veri*Factu | No habilitado como flujo fiscal productivo | Revisión normativa vigente, configuración y proveedor/SIF seleccionado, pruebas oficiales |
| Wix deployment/sync | No comprobado en este corte | Acreditar SHA/fingerprint desplegado y correspondencia con Editor/Published |

## Gates obligatorios

1. **Seguridad TPV:** WebMethods con `Permissions.SiteMember`; visibilidad de la página TPV configurada en Wix para cualquier rol asignado. No duplicar RBAC por rol en HTML/backend. Wix no propaga los roles de visibilidad de página a WebMethods: cualquier miembro autenticado puede invocar directamente esos métodos. Verificar y aceptar expresamente este límite. Mantener origen permitido + nonce y controles de dominio.
2. **Integridad:** importes exactos, secuencias, locks, idempotencia, recuperación y errores accionables con `traceId`.
3. **Datos:** escritores canónicos; sin inserciones directas que salten DAL/hooks; ledgers y cierres append-only.
4. **QA:** marcador `PRUEBA-AAAAMMDD-0000XXX` como único clasificador; misma lógica de dominio para QA y producción; `testRunId` y `traceId` para trazabilidad.
5. **Efectos externos:** sin cargos reales, remisiones AEAT ni comunicaciones a terceros en QA; automatizaciones y destinatarios auditados.
6. **Bookings:** consistencia entre Wix Bookings V2 y proyecciones propias; reservas duales y compensación idempotente.
7. **TPV:** pedido no equivale a pago; pago confirmado, ledger, caja, devolución y cierre deben conciliar.
8. **Despliegue:** identificar commit/fingerprint realmente instalado en Wix.
9. **Evidencia:** cada PASS incluye SHA, entorno, caso, identidad/rol, resultado, read-back y logs seguros.
10. **Autorización:** GO productivo requiere aprobación expresa del propietario.

## Interpretación de resultados

- CI, lint, mocks y tests offline prueban contratos en su capa; no prueban Wix Runtime.
- Preview/Runtime autenticado prueba el comportamiento del flujo ejecutado; no acredita por sí solo cumplimiento fiscal ni operación comercial completa.
- HTTP público o lectura de Site Context no prueba sincronización del código.
- Un pedido Wix creado no prueba pago recibido; un pago registrado no prueba conciliación física de caja.
- Cualquier discrepancia de caja, venta pendiente o estado incierto debe preservarse y resolverse por el flujo de recuperación, nunca editando ledgers.

## Orden de ejecución recomendado

1. Analizar y clasificar cada punto del [Gemini audit tracker](GEMINI-AUDIT-TRACKER.md).
2. Corregir únicamente hallazgos reproducidos o brechas confirmadas, actualizando tests y documentación.
3. Validar ciclo TPV completo en Wix Runtime con datos marcados.
4. Validar reservas simples y duales con gap.
5. Validar conciliación, devoluciones, exportaciones, automatizaciones y Capa 3.
6. Revisar SIF/Veri*Factu con fuentes BOE/AEAT y preparar habilitación productiva separada.
7. Obtener aprobación del propietario y verificar despliegue final.

**GO solo cuando** todos los gates aplicables estén demostrados en el entorno correcto, sin extrapolar PASS entre capas.
