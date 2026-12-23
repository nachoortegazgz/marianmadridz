> **Rectificación — 2026-12-23:** el dominio M365/SharePoint no usa adaptador Outbox ni captura RAW. El motor directo Wix/Graph está implementado para ocho dominios y el dominio QA allowlisted; `rawPayload` fue eliminado. El sync general y el sync QA permanecen deshabilitados por configuración. Faltan aceptación Runtime de ruta/ACL, upload/read-back/checksum y conciliación. Power Automate se limita a alertas y conciliación auxiliar.

# Contratos de aceptación por dominio — Marian Madrid

**Tipo:** índice de contratos de aceptación. **Revisión:** 2026-12-21.
**Propósito:** convertir los objetivos del proyecto en resultados verificables para agentes IA sin duplicar la arquitectura ni los procedimientos de los módulos.

**Autoridad:** [AGENTE](../AGENTE.md) → [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) → contrato específico enlazado → [trazabilidad verificada](REQUIREMENT-TRACEABILITY.md) → código/tests del SHA → evidencia Runtime/tenant. [STATE-NOW](STATE-NOW.md) es la única fuente de estado.

## 1. Cómo usar este documento

Antes de implementar una tarea:
1. Seleccionar el dominio y abrir su contrato canónico y README del módulo.
2. Inspeccionar código real, consumidores, productores, datos, tests y configuración del proveedor en el SHA actual.
3. Completar la ficha de aceptación del [contrato operativo IA](AI-OPERATING-CONTRACT.md).
4. Convertir cada criterio aplicable de esta matriz en pruebas concretas. Si el contrato específico establece un requisito más estricto, prevalece.
5. Marcar cada criterio como PASS, FAIL, NOT RUN, SKIPPED o BLOCKED, con evidencia y capa.
6. No declarar el dominio completado por tener código, mocks, documentación o CI únicamente.

Este documento es un mapa de aceptación, no autoriza escrituras externas, pagos, publicaciones, cambios de permisos ni operaciones fiscales.

## 2. Matriz de aceptación

| Dominio | Contrato canónico / punto de entrada | Criterios mínimos para aceptar implementación | Evidencia que cierra el criterio |
|---|---|---|---|
| Fundación y seguridad | [PROJECT-CANON](PROJECT-CANON.md), [AGENTE](../AGENTE.md), README backend | Validación de entrada; autorización server-side; errores estables y traceId; idempotencia; locks recuperables; secretos/PII protegidos; no hay bloqueos silenciosos; no se asumen transacciones Wix Data | Tests positivos/negativos; análisis de llamadas; CI sobre SHA; Runtime de identidades/permisos y concurrencia donde aplique |
| Wix CMS / Draft | [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [contrato CMS](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md), [trazabilidad](REQUIREMENT-TRACEABILITY.md#2-cms-draft-contrato-real-y-discrepancias) | Inventario físico live; distinguir NATIVE/WIX_APP; allowlist explícita; CRUD real por colección/hook; identidad y autorización backend; gate Published fail-closed; restricciones append-only y singleton; borrado solo de registros QA elegibles | Lectura live; pruebas por identidad/operación; guard de publicación; scope de hooks bajo concurrencia Runtime; read-back; evidencia de aislamiento Sandbox/Live y exclusión Wix Apps |
| Reservas simples | [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [E2E reservas](E2E-RESERVAS-MATRIZ.md), README backend | Disponibilidad consultada en Bookings V2; servicio, duración, recurso y política validados; creación/confirmación/pago/notificación diferenciados; idempotencia; estado nativo reconciliado con proyección propia | Tests contractuales; llamadas Bookings V2 reales; Runtime con identidad autorizada; lectura posterior de booking y correlaciones |
| Reservas duales con GAP | Contratos de reservas y [E2E reservas](E2E-RESERVAS-MATRIZ.md) | Dos operaciones Bookings V2 relacionadas; GAP calculado y validado; profesional/recurso conforme al contrato; máquina de estados; saga/compensación; reprogramación concurrente; ninguna fase huérfana; notificaciones bajo control | Casos éxito/fallo parcial/retry/concurrencia; read-back de ambas reservas; reconciliación de GAP, recurso, estados y correlación |
| TPV / ventas / cobros | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [README TPV](../src/backend/tpv/README.md) | Frontend no autoriza; importes recalculados en backend; céntimos enteros; venta ≠ pago ≠ movimiento; idempotencia por operación; pagos parciales/mixtos; estado proveedor verificado; errores y auditoría correlacionados | Tests de dominio/contrato; CI; Runtime de cobro en entorno y medio permitidos; read-back pedido/pago/ledger/auditoría y conciliación exacta |
| Caja / arqueos / cierres X-Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) | Una sesión de caja coherente; movimientos ordenados y append-only; conteo por medio; diferencia explicada; Cierre Z manual; cierre idempotente; rectificación trazable; no reabrir ni sobrescribir cierres finalizados | Pruebas de secuencia, concurrencia, replay y fallo; read-back de movimientos, proyección, cierre y asiento; Runtime controlado |
| Clientes, staff y permisos | [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), canon y contratos de módulo | Identidad Wix verificada en servidor; separar USER/MEMBER/ADMIN según contrato real; no confiar en IDs/roles enviados por UI; permisos de colección y permisos efectivos distinguidos; mínimo privilegio | Tests negativos de acceso; lecturas autenticadas con identidades distintas; Runtime y read-back de la operación protegida |
| Inventario / catálogo / pedidos | [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) | Wix Stores/eCommerce gobierna entidades nativas; no duplicar stock/pedidos; trigger y política de inventario leídos live; venta/cancelación/reposición nativas correlacionadas; fallos recuperables | Lectura de configuración live; operación permitida en entorno controlado; read-back de pedido, inventario y eventos |
| Facturación / fiscalidad / Veri*Factu | [PROJECT-CANON](PROJECT-CANON.md), [release gates](RELEASE-READINESS.md), dossier fiscal | Separar venta, cobro, factura, ledger, outbox y remisión; normativa vigente contrastada en BOE/AEAT; series/fechas/rectificaciones según contrato; no afirmar emisión o remisión sin respuesta oficial; flags y transporte comprobados | Revisión fiscal competente; tests contractuales; evidencia de sistema/versión y configuración; Runtime controlado; acuse/estado oficial cuando corresponda |
| M365 / SharePoint / Power Automate | [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), [trazabilidad](REQUIREMENT-TRACEABILITY.md) | Colecciones Wix originales como SSOT; motor Wix/Graph implementado pero deshabilitado; sin RawSourceOutbox ni payloads de negocio; QA mediante proyección allowlisted; aceptación Runtime de ruta/ACL/upload/read-back pendiente; PA solo alertas/conciliación | Mapping explícito por colección/campo, copia fiel, idempotencia por versión, read-back/hash y conciliación de población |
| Release / despliegue | [RELEASE-READINESS](RELEASE-READINESS.md), [QA policy](QA-TESTING-POLICY.md) | Todos los gates aplicables tienen evidencia del SHA/revisión destino; secretos y efectos externos controlados; Runtime y E2E requeridos; rollback y aceptación definidos; no extrapolar PASS entre entornos | Checks finales, Runtime/tenant, read-back, aprobación correspondiente y versión activa confirmada |

## 3. Reglas de cierre transversales

- **Contrato:** cada endpoint, writer, evento o comando tiene entrada, salida, permisos, errores, idempotencia y efectos documentados.
- **Datos:** cada entidad tiene propietario, fuente de verdad, clave/correlación, nulabilidad, retención y política de modificación.
- **Consistencia:** especificar qué ocurre tras timeout incierto, retry, duplicado, concurrencia y fallo entre sistemas.
- **Seguridad:** probar tanto el camino autorizado como el no autorizado; no aceptar solo pruebas positivas.
- **Observabilidad:** toda operación debe poder seguirse por IDs existentes y traceId; no registrar secretos ni PII innecesaria.
- **Pruebas:** usar la misma lógica de dominio. Fixtures y adaptadores reemplazan dependencias/efectos externos, no validaciones ni persistencia contractual.
- **Read-back:** una respuesta de escritura no basta para afirmar persistencia; leer el recurso correlacionado desde el sistema propietario.
- **Efectos externos:** documentar explícitamente qué se desactiva, simula o permite en cada caso. No asumir que Test Mode neutraliza automatizaciones independientes.
- **No regresión:** incluir prueba focalizada del defecto y revisar consumidores, contratos y documentos enlazados.

## 4. Ficha breve para convertir un objetivo en trabajo ejecutable

Copiar en la issue/PR correspondiente y completar antes de implementar:

```text
Objetivo:
Dominio y contrato canónico:
Alcance incluido / excluido:
SHA base y entorno:
Productores / consumidores:
Datos y sistema propietario:
Identidad / permiso / guard backend:
Precondiciones e invariantes:
Idempotencia / concurrencia / recuperación:
Efectos externos y su control:
Errores y traceId:
Pruebas por capa:
Read-back requerido:
Rollback / compensación:
Criterios PASS / FAIL:
Evidencia y responsable de aceptación:
```

## 5. Regla para mantener esta matriz

- Añadir filas solo cuando exista un dominio contractual distinto; no crear una segunda especificación de API.
- Los nombres de archivos se enlazan; no copiar sus detalles ni estados.
- Si una ruta enlazada cambia, corregir el enlace en el mismo PR.
- Si el contrato del módulo aún no existe, registrar ese vacío como tarea; no inventar campos, métodos ni estados para rellenarlo.
- El estado de cada objetivo se mantiene únicamente en [STATE-NOW](STATE-NOW.md) y en su issue/PR viva.