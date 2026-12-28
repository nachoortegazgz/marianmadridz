# Revalidación física — 2026-12-28

Las diez rutas PA-01 (ocho dominios RAW, Inventario y Laboral) tienen las particiones físicas `2026/12` y `2027/01` presentes en la biblioteca canónica. La subrama RAW `08_Documentos/Ejecuciones` también fue inspeccionada y tiene ambos periodos, pero no pertenece a la allowlist PA-01. La ruta `03_Cierres_Z_Diarios` sigue fuera de estas diez rutas PA-01 y tiene particiones incompletas.

No se ejecutaron scripts locales ni se activó/creó ningún flow. El read-back de carpetas no demuestra que PA-01 esté importado, guardado o activado en Power Automate.

---

# PA-01 — MM-Raw-Ingest-Monitor

**Tipo:** Automated cloud flow.  
**Trigger:** SharePoint — When a file is created (properties only).  
**Sitio:** `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.  
**Biblioteca:** `MarianMadrid_RegistroFiscal`.  
**Estado inicial:** OFF.

## Objetivo

Observar únicamente metadatos de archivos nuevos, clasificarlos por ruta canónica y registrar una observación mínima en `MM_IntegrationEvents`. No descarga ni altera archivos.

## Acciones

1. Trigger SharePoint **When a file is created (properties only)**:
   - Site Address: sitio canónico.
   - Library Name: `MarianMadrid_RegistroFiscal`.
   - Folder: vacío (la clasificación se realiza después).
2. **Condition — IsFolder**:
   - Si `IsFolder` es true: Terminate = Succeeded, mensaje `IGNORED_FOLDER`.
3. **Compose — RelativePath**:
   - Usar la ruta relativa de carpeta del trigger, quitando solo el prefijo del sitio/biblioteca mediante un valor de ruta comprobado en el primer test. No concatenar rutas de entrada del usuario.
   - Si el conector no entrega ruta relativa estable, usar la propiedad Path/Folder path y normalizar únicamente el prefijo fijo del sitio.
4. **Compose — RouteClass**: aplicar allowlist exacta:
   - Operaciones: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/`, `02_Pedidos/`, `03_Pagos_Transacciones/`, `04_TPV/`, `05_Caja_Movimientos/`, `06_Devoluciones_Reembolsos/`, `07_Facturas/`, `08_Documentos/`, cada una seguida por `AAAA/MM`.
   - Inventario: `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM`.
   - Laboral: `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`.
   - Rechazar cualquier ruta que contenga `_QA_SINTETICO`, cualquier otra biblioteca, ruta no allowlisted, segmentos sobrantes o año/mes mal formados.
5. **Condition — RouteStatus**:
   - Si no coincide: crear registro minimizado en `MM_IntegrationEvents` con Domain=`rejected`, RouteStatus=`REJECTED`, ObservationStatus=`OBSERVED`, ErrorCode=`ROUTE_NOT_ALLOWED`. No escribir en biblioteca.
   - Si coincide: asignar dominio y continuar.
6. **Compose — ObservationKey**:
   - Concatenar `DriveId`, literal `:`, `ItemId`. Usar IDs del trigger, nunca nombre/ruta como clave.
7. **Get items — MM_IntegrationEvents**:
   - Filter Query: `ObservationKey eq '<ObservationKey>'`.
   - Top Count: 1.
8. **Condition — AlreadyObserved**:
   - Si existe: terminar como `DUPLICATE`; no crear otro elemento.
   - Si no existe: **Create item** en `MM_IntegrationEvents` con DriveId, ItemId, FileName, RelativePath, FileSize, ETag, SharePointCreatedAt, Domain, RouteStatus, ObservationStatus=`OBSERVED`, FlowRunId y ObservedAt.
9. Si la ruta coincide pero no existe evidencia fiable de `occurredAt`, RouteStatus debe ser `PATH_PERIOD_UNVERIFIED`, no VALIDATED. El timestamp SharePoint no sustituye al timestamp del evento Wix.

## Errores

Añadir Scope `TRY` para pasos 2–9 y Scope `CATCH` configurado con Run after = failed, timed out. En CATCH invocar PA-04 con FlowName, FlowRunId, FailureStage y un ErrorCode controlado. No pasar el texto completo de error.

## Prohibiciones

No usar Get file content, Create file, Update file, Move file, Delete file, HTTP entrante, ni conectores premium. PA-01 solo crea elementos en la lista técnica tras aprobarse el esquema.

## Pruebas

- Ruta de cada uno de los diez dominios: clasifica dominio correcto.
- `_QA_SINTETICO`, otra biblioteca, raíz 08 y carpeta sin año/mes: REJECTED.
- Archivo duplicado con mismo DriveId+ItemId: no crea segunda observación.
- Carpeta: ignorada.
- Fallo de escritura a lista: genera dead-letter minimizada.
- Verificar que el archivo origen permanece intacto y que el run history no contiene payload.


## Contrato de aplicación cerrado — corte 2026-12-22

Recursos fijados: sitio MarianMadridCumplimiento; biblioteca MarianMadrid_RegistroFiscal; list GUID e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B; única lista de escritura MM_IntegrationEvents GUID 60c686d6-bd3e-4701-b5f7-ffd4c543e060. Solo conector estándar SharePoint. Cero HTTP, custom connector o Premium. Estado inicial y durante certificación: OFF/Stopped.

RelativePath: obtener desde la propiedad de carpeta del trigger; quitar solo el prefijo fijo de sitio/biblioteca previamente observado. El resultado debe ser relativo a la raíz de la biblioteca. Rechazar ruta vacía/absoluta, slash inicial, backslash, doble slash, segmento vacío, . o .., control chars, _QA_SINTETICO, Drive/biblioteca distintos y cualquier sufijo adicional. Comparar segmentos completos, nunca substring.

Allowlist de diez patrones: ocho rutas 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/{01_Reservas,02_Pedidos,03_Pagos_Transacciones,04_TPV,05_Caja_Movimientos,06_Devoluciones_Reembolsos,07_Facturas,08_Documentos}/{2026/12|2027/01}; inventario 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{2026/12|2027/01}; laboral 07_Laboral_RD8_2019/{2026/12/Registros_Horarios_Mensuales/12|2027/01/Registros_Horarios_Mensuales/01}. RelativePath representa carpeta padre del archivo.

Read-back físico 2026-12-28: `2026/12` existe 10/10 y `2027/01` existe 10/10 en las diez rutas de la allowlist (ocho RAW, Inventario y Laboral). La comprobación de carpetas no acredita que PA-01 esté desplegado ni activo. Una ruta sintácticamente válida no demuestra carpeta física; mantener read-back y estado OFF. Sin occurredAt fiable del writer, asignar PATH_PERIOD_UNVERIFIED; SharePointCreatedAt no sustituye el timestamp fuente.

Idempotencia: ObservationKey = DriveId + ':' + ItemId. Get items por igualdad exacta, Top 1; si existe, DUPLICATE y no crear. Verificar DriveId y elemento archivo. Crear exclusivamente en MM_IntegrationEvents. Ruta rechazada: metadatos mínimos, Domain=rejected, RouteStatus=REJECTED, ErrorCode=ROUTE_NOT_ALLOWED; rechazo esperado no genera dead-letter salvo que falle su registro.

Pruebas contractuales: diez rutas positivas sintácticas; ambas rutas laborales; 2027/01 físico presente; el monitor no debe inferir ausencia a partir de snapshots históricos; periodo 2025/13; segmentos sobrantes; _QA_SINTETICO; otro Drive; biblioteca incorrecta; carpeta; path traversal; duplicado. Ninguna acción modifica archivo.