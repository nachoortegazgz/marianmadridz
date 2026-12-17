# MASTER KNOWLEDGE BASE: MarianMadridZ

**Fecha de corte:** 17/12/2026  
**Propósito:** SSOT (Fuente Única de Verdad) de decisiones, arquitectura y operativa. Este documento sobrevive a las sesiones de chat.

> **Jerarquía de verdad:** el código vigente en `main`, sus tests y la configuración efectiva prevalecen sobre chats, borradores y documentación histórica. Este documento consolida decisiones; no sustituye contratos ejecutables ni evidencia de ejecución en Wix/Microsoft 365.

## 1. Filosofía de Desarrollo

- **Código = Verdad:** la documentación interna (chats, planes antiguos) es secundaria. Si hay conflicto, el código en `main` y sus tests son los que mandan.
- **Fail-Closed:** toda funcionalidad nueva debe ser inofensiva por defecto. Los bloqueos (`RELEASE: NO-GO`, `EXTERNAL_INTEGRATION_READ_ONLY = true`) son la capa de seguridad principal.
- **Trazabilidad:** los eventos deben conservar los identificadores de trazabilidad y correlación definidos por su contrato, timestamp ISO-8601 y evidencia de integridad SHA-256 cuando aplique. No añadir campos obligatorios al envelope sin actualizar esquema, writer y tests conjuntamente.
- **Evidencia:** distinguir siempre entre código implementado, configuración, permisos leídos, ejecución y prueba física. Una ruta resuelta no demuestra que la carpeta exista ni que tenga ACL adecuadas.

## 2. Configuración Operativa (flags de `internalConfig.js`)

*Valores de seguridad que deben mantenerse hasta una aprobación formal de GO y pruebas verificadas:*

- `RAW_SOURCE_CAPTURE_MODE`: `"disabled"`
- `EXTERNAL_INTEGRATION_READ_ONLY`: `true`
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED`: `false`
- `AEAT_TPV_FISCAL_WRITES_ENABLED`: `false`
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED`: `false`
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED`: `false`
- `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED`: `false`
- `CMS_DRAFT_MAINTENANCE_ENABLED`: `true` (solo mientras el sitio permanezca en Draft; debe revisarse antes de publicar en Live).

**Nota de verificación:** los valores anteriores se contrastaron con `src/backend/internalConfig.js` en la rama `main` al redactar esta revisión. Cualquier cambio futuro exige revisar código, tests y controles de release; no se habilitan escrituras comerciales o fiscales por inferencia documental.

## 3. Mapa Canónico de Rutas (SharePoint)

El enrutador ejecutable `src/backend/exports/rawSharePointRouting.js` es la autoridad para los diez dominios lógicos. El aprovisionador PowerShell y sus tests contractuales deben mantener paridad con él. El layout aprobado utiliza ocho raíces funcionales; no existe una novena raíz RAW.

### 3.1 Dominios y destinos canónicos

1. `bookings` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas`
2. `orders` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos`
3. `payments` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones`
4. `tpv` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV`
5. `cash` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos`
6. `refunds` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos`
7. `invoices` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas`
8. `documents` → `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`
9. `inventory` → `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`
10. `labor` → `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/Registros_Horarios_Mensuales`

Los eventos sintéticos se confinan al subárbol `_QA_SINTETICO` de la raíz funcional correspondiente. La partición mensual se calcula a partir de `occurredAt` y de la zona horaria declarada por la fuente, nunca a partir del reloj del worker ni de `exportedAt`. Laboral conserva su jerarquía especial de año / `Registros_Horarios_Mensuales` / mes.

### 3.2 Reconciliación de nomenclaturas anteriores

El borrador recibido para este documento proponía destinos como `03_TPV_Ventas`, `04_Pagos`, `06_Cierres_Z`, `07_Facturas_AEAT`, `08_Devoluciones`, `09_Auditoria_Sistema` y `10_Documentos_Adjuntos`. **No son el mapa ejecutable vigente** y no deben aprovisionarse ni utilizarse como destinos nuevos. En particular, `cash` incluye el dominio de caja/cierre Z; `invoices` y `refunds` tienen destinos separados según el router. Conservar los elementos históricos existentes: no renombrarlos, moverlos ni borrarlos por inferencia.

### 3.3 Límites de la evidencia

`rawSharePointRouting.js` es un resolvedor puro: calcula rutas, no crea carpetas, no escribe archivos y no concede permisos. El árbol físico, las ACL y el grant de la aplicación deben verificarse por separado. El árbol QA completo no se considera provisionado hasta completar aprovisionamiento protegido y lectura posterior de cada ruta.

## 4. Decisiones Técnicas (Memoria del Proyecto)

- **SSOT de negocio:** Wix es el sistema de registro principal. SharePoint es la capa externa de registro, cumplimiento y trazabilidad; no sustituye las colecciones/procesos Wix.
- **Power Automate:** no es el escritor de datos RAW. Su uso debe limitarse a automatización auxiliar (por ejemplo, alertas/webhooks y tareas operativas expresamente aprobadas). Ningún flujo se considera activo, inspeccionado o validado sin evidencia de su configuración y ejecución real en el tenant.
- **Escritura externa:** el diseño previsto reserva la entrega RAW al backend Wix mediante Microsoft Graph app-only. La entrega permanece bloqueada mientras `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se presume que el permiso `Sites.Selected` esté concedido por existir un App ID o secretos.
- **Inmutabilidad:** `RawSourceOutbox` es una colección de eventos con política append-only en el modelo de aplicación. La inmutabilidad física en SharePoint requiere writer create-only, permisos adecuados y pruebas de no sobrescritura/no borrado; no se da por acreditada por el nombre de la colección. Correcciones/reintentos deben vincularse al evento padre (`parentEventId`) cuando lo exija el contrato.
- **TPV:** la autorización se basa en `Permissions.SiteMember` y `requireStaffCollaboratorAccess` mediante la API Wix Staff. No autorizar mediante `MapaStaff` ni `Permissions.Anyone`.
- **Cierre Z:** `finalizeTpvZClose` debe excluir ramas `replayed` para evitar duplicados, según el contrato y sus tests.
- **AEAT/VeriFactu:** el entorno permitido por configuración es `TEST_EXTERNAL`; producción no está aprobada. No activar escritores fiscales ni afirmar conformidad oficial total sin ejecutar validaciones oficiales y pruebas requeridas.
- **Release:** `NO-GO` hasta que estén cerradas las verificaciones técnicas, de Wix Runtime, M365, seguridad y operación.

## 5. Secretos y Credenciales (Gestión)

### 5.1 Wix Secrets

Los nombres de secretos de integración previstos incluyen:

- `MM_GRAPH_TENANT_ID`
- `MM_GRAPH_CLIENT_ID`
- `MM_GRAPH_CLIENT_SECRET`
- `MM_GRAPH_SITE_ID`
- `MM_GRAPH_DRIVE_ID`
- `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`

Confirmar los nombres exactos contra los lectores de secretos del código antes de configurar. Mantener valores únicamente en Wix Secrets / almacenes protegidos; nunca incluir valores en logs, commits, issues o documentación.

### 5.2 GitHub Secrets (solo E2E)

- `WIX_PREVIEW_URL`
- `WIX_TPV_STORAGE_STATE_JSON`
- `WIX_BOOKING_STORAGE_STATE_JSON`

No imprimir, copiar a artefactos públicos ni registrar los valores de secretos o estados autenticados. Rotar cualquier credencial expuesta.

## 6. Runbook de Despliegue (GO checklist)

1. **Fase 1 — Core y seguridad:** CI verde, tests offline validados, contratos y flags fail-closed verificados. El estado de CI debe leerse del último run asociado a `main`; no es una garantía permanente.
2. **Fase 2 — Preview Wix:** verificar sitio Draft/Preview, sincronización real del código Velo, widgets, permisos nativos y recorridos autenticados de solo lectura.
3. **Fase 3 — Integración M365 QA:** verificar biblioteca/Drive canónicos, árbol QA, ACL y grant app-only. Solo con aprobación explícita y ventana acotada se podrá habilitar una prueba sintética; ejecutar round-trip, read-back, hash/paridad e idempotencia. Restaurar los bloqueos al terminar.
4. **Fase 4 — Fiscal:** ejecutar las pruebas AEAT en `TEST_EXTERNAL`, validar esquemas/algoritmos oficiales y hardware de salón en entorno de prueba. No realizar escrituras fiscales productivas.
5. **Fase 5 — Cutover:** retirar datos sintéticos conforme al procedimiento aprobado, revisar permisos y evidencias, aprobar GO formal y habilitar flags de forma escalonada. No publicar ni activar por el mero hecho de completar este checklist.

## 7. Estado de referencia al 17/12/2026

- Repositorio `main` consolidado en el commit de referencia `5bbb267da0579f67bd9931582ece2590c654b4f8` al redactar este documento.
- Las barreras de captura RAW, entrega externa, AEAT producción, escritores fiscales TPV/legacy y fichaje permanecen cerradas.
- La existencia de ocho raíces SharePoint fue observada, pero el árbol QA tenía carencias: faltaba `08_Documentos` bajo el RAW QA; no estaban completos los subárboles QA de inventario y laboral.
- Las ACL efectivas, el rol append-only personalizado y el grant app-only `Sites.Selected` no estaban verificados de extremo a extremo.
- La inspección/validación de flujos Power Automate y la prueba física Wix → Graph → SharePoint seguían pendientes.
- Por tanto, este estado documental **no certifica** que la integración esté lista para pruebas controladas con escritura. Mantener `RELEASE: NO-GO` y todas las barreras fail-closed.

---

**Mantenimiento:** actualizar este archivo mediante PR cuando cambien contratos, rutas, flags o decisiones arquitectónicas. Toda afirmación de estado debe indicar fecha y evidencia; no convertir objetivos o configuraciones previstas en hechos verificados.
