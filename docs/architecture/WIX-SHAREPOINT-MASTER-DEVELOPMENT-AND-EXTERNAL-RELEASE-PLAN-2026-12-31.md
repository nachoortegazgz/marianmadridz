# Plan maestro de desarrollo, matriz y liberación de capa externa

**Versión:** 1.1.0 · **Corte:** 2026-12-31  
**Base técnica:** `main` en `28d4117fa068fbb8a2c7dc15ff86ee93ba4ce48a`  
**SSOT de negocio:** Wix · **Custodia derivada:** SharePoint / `MarianMadridCumplimiento` / `MarianMadrid_RegistroFiscal`.

> Este documento consolida la matriz de campos y el plan de sincronización. Especificación y configuración documental no equivalen a activación del writer. No se declaran configurados secretos, permisos app-only, publicación Wix ni sincronización productiva sin evidencia técnica.

## 1. Fuentes canónicas y artefactos SSOT

| Artefacto | Función | Autoridad |
|---|---|---|
| `docs/architecture/WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.csv` | Inventario granular de campos y destinos | Matriz maestra |
| `docs/architecture/WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.md` | Reglas de clasificación, sensibilidad y destino | Gobierno de datos |
| `docs/architecture/WIX-SHAREPOINT-SYNC-OPERATING-PLAN-2026-12-31.md` | Diseño operativo, rutas, formato, frecuencia y retry | Contrato de sincronización |
| `docs/audits/2026-12-31-tpv-access-roles-buttons-cms.md` | Auditoría TPV, ACL, interfaz y CMS | Evidencia de inspección |
| `docs/audits/2026-12-31-tpv-e2e-simulation-accessibility.md` | Contratos y límites de E2E TPV | Evidencia de pruebas |

La matriz maestra contiene 1.230 campos, 45 colecciones y 11 columnas, clasificados en 8 carpetas SharePoint. 679 campos están marcados `SIN DESTINO — no exportar por defecto`. La sensibilidad se asignó heurísticamente; los estados de aprobación y evidencias de export/read-back no se deben interpretar como aprobaciones legales. La matriz no es una allowlist universal: el writer solo puede usar proyecciones explícitas aprobadas por dominio.

## 2. Arquitectura de extremo a extremo

```text
Wix Bookings / Stores / eCommerce / Wix CMS / Invoices
        │
        ▼
Wix backend — writer único
syncSharePointRegistryJob → runSharePointSync
        │
        ├── proyecciones allowlisted y minimización
        ├── cursor / ventana / idempotencia / lock
        ├── JSON UTF-8 + SHA-256
        ▼
Microsoft Graph v1.0 (app-only)
        │ create-only → read-back → hash
        ▼
SharePoint MarianMadrid_RegistroFiscal
        │
        └── Power Automate: alertas y conciliación auxiliar únicamente
```

- Wix sigue siendo autoridad transaccional y fiscal de cada hecho.
- SharePoint es una copia de custodia y trazabilidad; no es un sistema de escritura de vuelta, un ledger legal ni una fuente de saldo.
- Un único writer: backend Wix con Microsoft Graph app-only.
- Power Automate no extrae colecciones, no escribe archivos fuente, no actualiza Wix y no reintenta el writer.
- No reactivar PA-01..PA-05 retirados ni reconstruir `RawSourceOutbox`.

## 3. Matriz maestra de dominios y decisiones

| Dominio | Fuente autoritativa | Proyección / destino | Frecuencia objetivo | Gate / aceptación |
|---|---|---|---|---|
| Reservas | Wix Bookings Reader V2 | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas` | hourly | Bookings API V2; CitasF2 no es autoridad |
| Pedidos | Wix eCommerce Orders | `.../02_Pedidos` | hourly | orderId nativo + read-back |
| Pagos | Wix Order Transactions | `.../03_Pagos_Transacciones` | hourly | transacción independiente del pedido |
| TPV | CMS TransaccionesTPV + pedidos/transactions nativos | `.../04_TPV` | hourly | solo proyección allowlisted y conciliada |
| Caja | CMS MovimientosCaja | `.../05_Caja_Movimientos` | hourly | append-only; CajaActual es proyección |
| Devoluciones | Wix Order Transactions + CMS de soporte | `.../06_Devoluciones_Reembolsos` | hourly | vincular pedido, transacción y estado |
| Facturas | Wix Invoices V1 (app instalada; esquema/API sin validar) | `.../07_Facturas` | opt-in, fuera del default | no exportar `LibroAsientosContablesDetalle`; completar schema V1, mapping, privacidad y aprobación fiscal |
| Documentos | origen documental aprobado | `.../08_Documentos` | bajo demanda / evento | origen, retención y ACL aprobados |
| Cierres Z | MovimientosCaja + cierre TPV | `03_Cierres_Z_Diarios` | tras cierre / hourly catch-up | cierre confirmado, secuencia y hash |
| Inventario | Wix Stores Inventory Items V3 | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` | hourly | snapshots no son eventos de movimientos |
| Laboral | RegistrosHorariosStaff | `07_Laboral_RD8_2019/Registros_Horarios_Mensuales` | mensual / bajo aprobación | privacidad, ACL y revisión laboral previa |
| Trazas | TrazabilidadEjecuciones | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones` | gate desactivado | `EXECUTION_TRACES_SYNC_ENABLED=false` |
| Contabilidad | LibroAsientosContablesDetalle | sin exportación por defecto | n/a | derivado interno, no posting PGC activo |
| AEAT | AeatFiscalLedger / AeatFiscalOutbox | sin prueba de presentación | n/a | ledger/outbox no prueban envío o aceptación AEAT |

`CitasF2` es proyección: Bookings API V2 verifica existencia, total y saldo. `CajaActual` es proyección; `MovimientosCaja` contiene hechos. `HistoricoCierresZ` es legacy y requiere reconciliación antes de considerarse canónico. Inventario snapshots no deben etiquetarse como movimientos. Campos personales, marketing, identidad, secretos, datos de dispositivo/IP/firma, payloads fiscales restringidos y campos sin destino se excluyen por defecto.

## 4. Estructura física SharePoint

- Host: `marianmadrid.sharepoint.com`.
- Sitio: `/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca destino: `MarianMadrid_RegistroFiscal`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Biblioteca `Documentos` no es destino del writer.
- Partición: `AAAA/MM`, derivada de la fecha del hecho en `Europe/Madrid`; laboral conserva su estructura anual/mensual específica.
- El resolver del writer debe fallar cerrado si falta una carpeta. No crear carpetas por Power Automate ni asumir que la biblioteca raíz equivale a todas las rutas.

**Inventario físico revalidado:** el browse de SharePoint con `list_folder_items` ha respondido correctamente en el drive exacto. La raíz contiene `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad` y `2026`. Dentro de `08_Auditoria_y_Trazabilidad` existen `01_Fuentes_Atomicas_Raw`, `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`; bajo `01_Fuentes_Atomicas_Raw` existen las ocho rutas de dominio numeradas más un archivo QA histórico. Dentro de `08_Documentos` se verificaron `2026`, `2027`, `Ejecuciones` y `QA_Annotations`; bajo `QA_Annotations/2026/12` se localizó el archivo `PRUEBA-20261231-WIX-SP-ANNOT-001.json`. Un intento anterior con otro método de browse devolvió `ObjectHandle is Invalid` (400); queda superado para el inventario de carpetas por esta lectura delegada. Esta inspección acredita existencia y navegación, no ACL efectiva del writer app-only ni permisos por carpeta.

## 5. Contrato de archivo, identidad e integridad

- Un archivo JSON UTF-8 por registro/revisión.
- Nombre lógico: `<sourceIdentity>__<recordRef>__v<revision>.json`.
- Metadatos mínimos: sourceSystem, sourceCollection, sourceRecordId, sourceIdentity, schemaVersion, occurredAt con offset, capturedAt, revision, recordNature, privacyReview, traceId y payload minimizado.
- Timestamp en ISO-8601 con offset; zona de negocio `Europe/Madrid`.
- SHA-256 calculado sobre bytes exactos serializados y persistido en la evidencia de ejecución.
- Upload create-only; conflicto de nombre = error/idempotencia, nunca reemplazo silencioso.
- Read-back inmediato de Graph y comparación SHA-256. Correcciones generan nueva revisión; nunca se reescribe evidencia histórica.
- CSV es formato de gobierno/matriz; Excel es derivado de consulta, no SSOT.

## 6. Scheduler y límites operativos actuales en código

| Parámetro | Valor documentado | Efecto |
|---|---:|---|
| Cron | `9 * * * *` | minuto 09 de cada hora |
| Zona | `Europe/Madrid` | calendario local |
| Page/batch limit | 25 | limita lote por ciclo |
| Execution budget | 120.000 ms | presupuesto de ejecución |
| Safety lag | 60.000 ms | excluye cambios demasiado recientes |
| Overlap | 900.000 ms | ventana anti-solape |
| Lock TTL | 240.000 ms | caducidad de lock |
| Cron concurrency | Forbid | evita ejecuciones simultáneas |
| Job timeout | 300 s | límite de job |
| Job retries | 3 | reintentos del job |
| Retry inicial / factor | 60 s / 2 | backoff exponencial |
| Graph retries | máximo 4 | reintentos de Graph |
| Graph backoff | 500–8.000 ms | límites de espera |

Desfase normal estimado ≈ 1 h 15 min, no SLA garantizado. Los valores son los documentados en código; cualquier cambio exige actualización del plan, prueba de contrato y revisión de carga/cuotas.

## 7. Configuración de capa externa: estado verificable

| Elemento | Estado observado | Acción para liberar |
|---|---|---|
| Sitio SharePoint | Identificado | validar browse y permisos de biblioteca |
| Biblioteca y drive | IDs identificados | comprobar carpetas reales y ACL por ruta |
| Graph app-only | no acreditado en esta ejecución | registrar app, tenant, client ID y certificado/secret en Wix Secrets Manager; nunca en Git |
| Permisos Graph | no acreditados | mínimo privilegio sobre sitio/biblioteca; consentimiento admin y prueba app-only |
| Secretos Wix | no acreditados | configurar referencias de secretos en entorno backend Wix; no exponer a frontend |
| Writer Wix | código y contrato documentados | desplegar solo tras app-only preflight, rutas y proyecciones aprobadas |
| Cron job | código documentado | verificar configuración publicada y scheduler real |
| Power Automate | no configurado ni requerido para writer | opcional alertas/conciliación después del writer; no duplicar extracción |
| Read-back SHA | archivo QA existente leído de vuelta con Graph delegado | contenido JSON legible; hash calculado sobre bytes de respuesta: `5c1e8c122d980f9bb6e9f61f2d34cc68e65901ea1a436fa0c6c8f77fea9b7a47`; no equivale a writer app-only |
| ACL/retención | QA_Annotations inspeccionada: 5 permisos explícitos (owner, read, write, write, read), no heredados; identidades no resueltas | revisar permisos de toda la biblioteca, principal app-only, herencia, etiquetas y retención |
| Aprobación privacidad/gestoría | pendiente por dominio | aprobar explícitamente matriz y minimización antes de datos personales/fiscales |

La consulta de permisos de `QA_Annotations` devolvió cinco asignaciones explícitas (un owner, dos read y dos write; `inheritedFrom` ausente en las cinco). El conector no resolvió sus principales en la salida resumida, por lo que no se atribuyen al writer app-only. **No se ha cambiado ningún secreto ni permiso externo en esta intervención.** No se debe fingir configuración app-only ni inferirla de la existencia del site/drive. El sitio Wix figura Draft en el contexto consultado; no se ha publicado la versión del repositorio.

### Contrato mínimo de secretos (nombres lógicos)

Los nombres deben mapearse a Wix Secrets Manager en backend; los valores no se guardan en repositorio:
- `MS_GRAPH_TENANT_ID`
- `MS_GRAPH_CLIENT_ID`
- `MS_GRAPH_CLIENT_CREDENTIAL` (preferible certificado/credencial rotatoria)
- `MS_GRAPH_SITE_ID`
- `MS_GRAPH_DRIVE_ID`

El runtime debe comprobar existencia, alcance y expiración sin imprimir valores. No crear variables vacías ni credenciales de prueba en producción.

## 7.1 Cierre de configuración por flujo — estado verificado 2026-12-31

| Flujo | Origen Wix confirmado por diseño/código | Transformación | Destino | Estado real y siguiente evidencia |
|---|---|---|---|---|
| Reservas | Bookings Reader V2; no `CitasF2` como autoridad | proyección nativa minimizada, IDs/revisión/fecha | Raw/01_Reservas | Código presente; falta Runtime dry-run + conteos/read-back app-only |
| Pedidos | eCommerce Orders | proyección allowlisted | Raw/02_Pedidos | Código presente; falta Runtime y reconciliación por orderId |
| Pagos | Order Transactions | separado del pedido; referencia opaca a pedido | Raw/03_Pagos_Transacciones | Código presente; falta Runtime y conciliación transactionId |
| Devoluciones | Order Transactions refunds | estados terminales y enlace orderId | Raw/06_Devoluciones_Reembolsos | Código presente; falta Runtime y casos refund |
| TPV | CMS TransaccionesTPV | proyección CMS; campos restringidos bloquean registro/cursor | Raw/04_TPV | Código presente; falta validar CMS live, minimización y dry-run |
| Caja | CMS MovimientosCaja | append-only; no CajaActual | Raw/05_Caja_Movimientos | Código presente; falta Runtime y conciliación de movimientos |
| Inventario | Stores Inventory Items V3 | snapshot, nunca fingir movimiento | 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente | Código presente; falta verificar ruta mensual y semántica snapshot |
| Cierres Z | MovimientosCaja + fuente de cierre canónica | reconciliación específica | 03_Cierres_Z_Diarios | Soportado, no predeterminado; fuente Z y ruta requieren aceptación |
| Facturas | Wix Invoices V1 instalada | aún sin mapping nativo aprobado | 01_Facturacion_Emitida | **Bloqueado opt-in**; `LibroAsientosContablesDetalle` no es fuente de facturas |
| Laboral | RegistrosHorariosStaff | proyección restringida | 07_LABORAL | no predeterminado; revisión laboral/ACL |
| Trazas | TrazabilidadEjecuciones | anotación minimizada | Raw/08_Documentos/Ejecuciones | gate independiente false; no activar en esta fase |
| Documentos proveedor | archivo original de proveedor | conservar bytes/MIME/hash, sin inferir desde pagos | 02_Facturacion_Recibida_Proveedores | falta canal original e inventario documental; no hay fuente CMS sustitutiva |

**Estado de conectividad:** el contexto Wix consultado identifica el sitio Marian Madrid (`188bed94-177c-4bc9-a9f0-35080d874f3e`), Wix Editor/Velo, estado **Draft**, Bookings, Stores Catalog V3 e Invoices V1 instalados. No se ha acreditado que el código de `main` esté desplegado en ese Runtime. SharePoint delegado permite leer/anotar evidencia sintética en la ruta QA, pero no acredita identidad app-only ni writer Wix. No se han leído/escrito datos comerciales en esta intervención.

### Evidencia de ejecución de la secuencia — lectura real 2026-12-31

- **Wix Runtime:** consulta de contexto del sitio exacto devuelve `Draft`, Editor clásico con Velo habilitado; apps instaladas Bookings, Stores Catalog V3 e Invoices V1. No existe prueba de publicación/sincronización del código de `main` al Runtime. No se publica automáticamente desde esta sesión.
- **SharePoint destino:** Graph delegado resuelve `/sites/MarianMadridCumplimiento` y confirma la biblioteca `MarianMadrid_RegistroFiscal` con el Drive ID canónico configurado en `sharePointGraph.js`. La biblioteca `Documentos` es distinta y no se selecciona.
- **Estructura física:** lectura real de la raíz confirma las carpetas `01_Facturacion_Emitida` a `08_Auditoria_y_Trazabilidad`; se confirma también la ruta QA `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12` y la presencia de anotaciones sintéticas. Esto prueba navegación delegada y existencia de ruta, no escritura del writer Wix app-only.
- **ACL observada por Graph delegado:** en `01_Facturacion_Emitida` y `08_Auditoria_y_Trazabilidad` aparecen permisos explícitos de grupos propietarios/miembros/visitantes, dos usuarios internos con escritura y un contable externo con lectura; en la carpeta fiscal también se ve un permiso `existingAccess`. No se modifica ninguna ACL. Requiere aprobación expresa de privacidad/gestoría y confirmar si el nivel de lectura externo y la escritura de miembros son compatibles con la política de datos antes del GO.
- **App-only:** el código usa `getSharePointConfigurationStatus()` para comprobar cinco secretos y el destino canónico, pero esa función solo puede ejecutarse dentro del backend Wix publicado. La lectura delegada de SharePoint no ejecuta ni acredita ese preflight, token de aplicación, ACL de la aplicación o escritura app-only.
- **Dry-run:** `runSharePointSync({ dryRun: true })` está implementado en el backend, pero no se ha invocado en el Runtime; no hay endpoint externo documentado en esta revisión que permita ejecutarlo desde las herramientas de gestión de sitio. No se simula como éxito.

**Orden de cierre obligatorio:** (1) publicar/sincronizar la revisión aprobada a Wix en ventana controlada; (2) ejecutar `runSharePointAppOnlyPreflight` desde Runtime y guardar diagnóstico redactado; (3) ejecutar `runSharePointSyncDryRun` por cada dominio no fiscal y revisar registros, rutas, campos omitidos, cursores y recuentos; (4) canario exclusivamente sintético con Graph app-only create-only/read-back/SHA-256; (5) probar idempotencia, timeout ambiguo, 429/5xx, CAS, carpeta ausente y no avance de cursor; (6) habilitar el cron solo tras aprobación de propietario y aceptación de privacidad/ACL. Nunca usar ventas/reservas reales como canarios.
## 8. Plan de ejecución por fases y criterios de salida

| Fase | Trabajo | Dependencia | Criterio de salida |
|---|---|---|---|
| P0 — SSOT | matriz, canon, plan y propietarios | ninguna | matriz versionada, campos sin destino excluidos |
| P1 — esquema | completar Wix Invoices V1 y documentos proveedor | export de esquema y muestras anonimizadas | campos, tipos, IDs, sensibilidad y retención aprobados |
| P2 — destino | resolver drive browse, carpetas, ACL y retención | acceso M365 | cada ruta existe y escritor tiene mínimo privilegio |
| P3 — identidad | app registration + app-only + secrets Wix | admin Entra/M365 y Wix | token app-only y Graph GET autorizados |
| P4 — dry-run | proyectar registros sintéticos, rutas y hashes sin upload | P1–P3 | 0 campos fuera de allowlist; conteos y hash reproducibles |
| P5 — canario | upload create-only de registro sintético + read-back | P4 y QA folder | SHA idéntico, metadatos exactos, no overwrite |
| P6 — scheduler | habilitar job con concurrencia/locks/retries documentados | P5 y aprobación | un ciclo real, cursor estable, sin duplicados |
| P7 — reconciliación | Wix ↔ SharePoint por sourceIdentity/revision/hash | P6 | 100% de canarios conciliados, divergencias en cuarentena |
| P8 — dominios | activar reservas/pedidos/pagos/TPV/caja por separado | privacidad/gestoría por dominio | aprobación y pruebas de read-back por dominio |
| P9 — operación | alertas, runbook, rotación y recuperación | P8 | alertas y rollback probados, responsables definidos |

Ninguna fase habilita automáticamente la siguiente. Laboral, fiscal, contabilidad y datos de identidad requieren aprobación separada. No activar la sincronización de trazas mientras `EXECUTION_TRACES_SYNC_ENABLED=false`.

## 9. Pruebas y evidencia obligatoria

| Prueba | Tipo | Resultado exigido | Estado actual |
|---|---|---|---|
| Unit/contract de proyección | CI offline | campos permitidos, minimización y hash | existente; CI debe revalidarse en nuevo PR |
| Scheduler parity | CI offline | cron, límites, locks, timeout | contrato existente |
| Graph auth preflight | app-only live | token y GET site/drive | NOT RUN |
| Folder resolver | Graph live read-only | cada ruta/ID real | parcial; browse anterior 400 |
| Dry-run | Wix Preview | manifiesto sin mutación | NOT RUN |
| Canary upload/read-back | SharePoint QA | create-only y SHA idéntico | NOT RUN app-only |
| Duplicate replay | Graph QA | conflicto controlado, sin overwrite | NOT RUN |
| Retry/429/5xx | mock + QA | backoff acotado y cursor no avanza en fallo | mocks existentes; live NOT RUN |
| Reconciliation | Wix + Graph | sourceRecordId/revision/hash exactos | NOT RUN |
| Power Automate alerts | M365 | alerta sin escribir CMS/archivos fuente | NOT RUN |
| Privacy review | gobernanza | aprobación por carpeta/campo | pendiente |

La anotación sintética creada previamente en `TrazabilidadEjecuciones` fue leída de vuelta en Wix CMS (HTTP 200, totalCount 1). Esa colección tiene `EXECUTION_TRACES_SYNC_ENABLED=false`; por tanto, no es prueba de exportación automática. Un JSON local preparado con SHA-256 no es prueba de upload/read-back en SharePoint. El archivo `PRUEBA-20261231-WIX-SP-ANNOT-001.json` ya existe en `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12` y se recuperó correctamente mediante Graph delegado; el contenido marca `SYNTHETIC_TEST`, `testOnly=true`, `businessData=false` y `CREATED_PENDING_SHAREPOINT_READBACK`. El artefacto tiene versión Graph 3.0. Este read-back delegado acredita el archivo y la ruta, pero no demuestra que lo haya creado el writer Wix app-only, ni que se haya comparado el hash de bytes en el mismo proceso de escritura. El canario app-only sigue pendiente.

## 10. Datos ausentes, deuda y bloqueos

1. **Facturación emitida/recibida:** la matriz CMS no contiene inventario de campos para `01_Facturacion_Emitida` ni `02_Facturacion_Recibida_Proveedores`. El sitio instala Wix Invoices V1; falta inventariar su esquema/API real y documentos de proveedor anonimizados.
2. **679 campos sin destino:** se mantienen excluidos; no asignar destinos por similitud de nombre.
3. **Campos de sensibilidad heurística:** requieren revisión humana, privacidad y asesoría fiscal/laboral.
4. **CitasF2:** 23 registros observados sin `recordNature`; conciliar read-only con Bookings antes de clasificar o limpiar.
5. **TPV:** colecciones observadas contienen evidencia QA/simulada, no ventas reales; CajaActual y cierres históricos no acreditan actividad.
6. **Trazas:** gate de exportación independiente permanece false.
7. **SharePoint:** no se acreditó inventario de carpetas ni ACL efectiva.
8. **App-only:** falta credencial y permisos Entra demostrados desde runtime Wix.
9. **Wix:** contexto Draft; ACL nativa de página y Runtime autenticado no verificados.
10. **Power Automate:** no se requiere para sincronización y no debe crearse un segundo writer.

## 11. Criterio global de GO / NO-GO

**NO-GO** para exportación de datos reales hasta que estén completos P1–P5, app-only preflight, ACL/retención, revisión de privacidad y canario con read-back SHA idéntico. **GO limitado** únicamente para pruebas offline y canarios sintéticos aislados. Un workflow GitHub verde no prueba el despliegue Wix, la autenticación Graph ni la integridad de una biblioteca live.

## 12. Operación, incidentes y rollback

- Graph 401/403: parar, revisar expiración/consentimiento/scope; no reintentar indefinidamente.
- 404 / folder missing: fail-closed; corregir inventario/ID, no crear ruta por inferencia.
- 409 name conflict: comparar identidad/revisión/hash; si coincide, tratar como replay; si difiere, cuarentena y nueva revisión, nunca replace.
- 429/5xx/timeouts: retry acotado; no avanzar cursor hasta read-back confirmado.
- Hash mismatch: cuarentena, conservar origen y evidencia, detener dominio afectado.
- Cursor/lock inconsistente: expirar o recuperar lock con CAS; no lanzar writers concurrentes.
- Revocación: deshabilitar cron desde Wix, revocar credencial app-only y conservar evidencia; no borrar archivos ya custodiados sin política aprobada.
- Incidente de privacidad: parar dominio, limitar ACL, registrar alcance y seguir procedimiento de brecha aplicable.

## 13. Historial de decisiones

- Wix es SSOT; SharePoint custodia derivados.
- Un solo writer backend Wix + Graph app-only.
- JSON por registro/revisión; SHA-256 y read-back.
- Power Automate solo alertas/conciliación.
- Los campos sin destino no se exportan.
- `EXECUTION_TRACES_SYNC_ENABLED=false` sigue vigente.
- `SHAREPOINT_SYNC_CONFIG.ENABLED` no se reintroduce.
- Ninguna escritura de negocio real para fabricar evidencia E2E.
