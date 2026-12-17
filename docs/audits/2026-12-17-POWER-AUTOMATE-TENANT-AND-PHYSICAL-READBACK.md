# Read-back real de Power Automate y rutas SharePoint — 2026-12-17

## Dictamen

**La implementación de los flujos Power Automate no puede completarse ni certificarse desde las herramientas conectadas en esta sesión.** No se ha encontrado ninguna acción de Power Automate Management / Power Platform Admin para listar, exportar, crear, editar o activar flows. La búsqueda de plugins para Power Automate tampoco devuelve un conector de Power Automate instalable. Esto no invalida las conexiones del tenant que el propietario confirmó; significa que no hay una superficie de ejecución PA expuesta a esta sesión.

Se ejecutaron lecturas reales de Wix y SharePoint para cerrar los prerequisitos técnicos y detectar bloqueos concretos. No se modificaron flujos, listas, carpetas, permisos, conexiones ni datos.

## 1. Recursos disponibles y límites

| Recurso | Resultado |
|---|---|
| Wix MCP | Disponible; lectura autenticada del sitio y APIs Wix |
| SharePoint connector | Disponible; lectura Graph de sitio, listas y carpetas |
| GitHub connector | Disponible; lectura y cambios controlados en repositorio |
| Power Automate Management actions | No expuestas en esta sesión |
| Power Platform Admin V2 actions | No expuestas en esta sesión |
| Plugin Power Automate | Búsqueda sin resultado de conector Power Automate |
| SharePoint create-list action | No expuesta; solo inventario/lectura de listas |
| HTTP/Graph arbitrario desde SharePoint connector | No soportado por la acción fetch, que solo obtiene archivos SharePoint/OneDrive |

No debe confundirse la conexión existente del propietario en Microsoft con las herramientas efectivamente invocables por este agente.

## 2. Read-back de la biblioteca canónica

Identidad usada: conexión SharePoint ADMIN (admin@marianmadrid.es).

- Sitio resuelto por Graph: MarianMadridCumplimiento.
- Biblioteca: MarianMadrid_RegistroFiscal.
- Drive ID: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- List ID: e5041520-5d71-46fa-9553-cb2c74faaf01.
- El inventario del sitio devuelve dos bibliotecas visibles: Documentos y MarianMadrid_RegistroFiscal. El destino aprobado sigue siendo únicamente la segunda.
- No existen actualmente las listas técnicas propuestas MM_IntegrationEvents, MM_IntegrationReconciliation, MM_IntegrationDeadLetter ni MM_IntegrationHealth. No se crearon.

### Estructura física observada

Las ocho carpetas raíz canónicas existen:

1. 01_Facturacion_Emitida
2. 02_Facturacion_Recibida_Proveedores
3. 03_Cierres_Z_Diarios
4. 04_Libros_Registro_AEAT
5. 05_Paquetes_Gestoria_Trimestral
6. 06_Inventario_y_Stock
7. 07_Laboral_RD8_2019
8. 08_Auditoria_y_Trazabilidad

Bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw existen las ocho carpetas terminales:
- 01_Reservas
- 02_Pedidos
- 03_Pagos_Transacciones
- 04_TPV
- 05_Caja_Movimientos
- 06_Devoluciones_Reembolsos
- 07_Facturas
- 08_Documentos

Ninguna de las ocho carpetas terminales contiene particiones año/mes en la lectura actual.

Inventario:
- 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente existe, pero está vacía; no hay AAAA/MM.
- 07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales existe, pero está vacía; no hay carpeta MM.
- También existe una carpeta legacy vacía 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw; no forma parte de la ruta canónica del router y no debe usarse.
- No se observó _QA_SINTETICO en la raíz ni en los subárboles consultados.

**Consecuencia:** la jerarquía base coincide con el router, pero no hay destinos mensuales terminales disponibles. Como el writer y PA no crean carpetas, un evento RAW con ruta mensual ausente debe fallar cerrado como MISSING_CANONICAL_FOLDER. No se han creado carpetas para forzar una prueba.

## 3. Read-back Wix

- Sitio: 188bed94-177c-4bc9-a9f0-35080d874f3e.
- Colección: RawSourceOutbox.
- Conteo ejecutado con Wix Data API y consistentRead=true: **0 elementos**.
- El código actual de src/backend/exports/rawSourceOutbox.js todavía limita la consulta de pendientes a environment = synthetic-qa.
- src/backend/exports/exportService.web.js expone métricas de Outbox limitadas a synthetic-qa y una operación de verificación de paridad con permisos de usuario miembro/staff; no expone un contrato dedicado de lectura de recibos para identidad de servicio Power Automate.
- El endpoint GET-only autenticado, minimizado y de servicio a servicio que necesita PA-02 no está implementado ni desplegado.

**Consecuencia:** PA-02 no puede conciliar eventos Wix con archivos SharePoint. No hay filas Outbox que conciliar y no existe el endpoint de servicio requerido. No debe inferir conciliación completa a partir de un disparador SharePoint.

## 4. Estado de cada flujo

| Flujo | Estado real y bloqueo |
|---|---|
| PA-01 MM-Raw-Ingest-Monitor | Diseño definido; no creado en tenant. El trigger properties-only puede observar archivos, pero no existen listas de observación ni acción de creación de flow desde esta sesión. |
| PA-02 MM-Raw-Reconcile | Bloqueado por endpoint Wix GET-only ausente, Outbox vacía y falta de acción de administración PA. |
| PA-03 MM-Raw-Document-Verify | Diseño definido; no creado. Requiere PA child flow y evidencia de checksum/read-back del writer. |
| PA-04 MM-Raw-DeadLetter | Diseño definido; no creado. Requiere child flow y lista técnica aprobada. |
| PA-05 MM-Raw-Health | Diseño definido; no creado. Requiere listas/telemetría de los flujos y acción de administración PA. |

Los flujos históricos citados por el propietario (Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO, FLUJO REGISTRO CONTA) siguen sin inventario ni definición verificados. No se han tocado.

## 5. Camino técnicamente correcto para cerrar la implementación

1. **Habilitar una superficie administrativa PA invocable**: Power Automate Management / Power Platform Admin V2 con las acciones List flows as Admin, Get flow as Admin (incluida definición), List owners, List connections y run history, o proporcionar un export de solución del entorno Default. No se necesita volver a autenticar las conexiones ya existentes; se necesita que la sesión tenga las acciones disponibles.
2. **Inventariar antes de editar** los cuatro flujos históricos y cualquier otro flow, incluidos desactivados/soft-deleted dentro del alcance. Exportar Flow ID, owner/co-owner, trigger, acciones, connection references, permisos, estado y run history; sanitizar tokens y secretos.
3. **Crear/actualizar dentro de una solución Power Platform** PA-01..PA-05 con connection references y variables no secretas declaradas. Mantener todos los flujos inactivos hasta validación. PA-01/03/04 solo se despliegan cuando las listas técnicas estén creadas con esquema, unicidad, retención y ACL aprobados.
4. **Resolver PA-02 sin endpoint público**: implementar un canal Wix autenticado de servicio a servicio, de solo lectura y con proyección minimizada, usando una credencial/flujo de autenticación admitido por las licencias y DLP del tenant. No usar HTTP Anyone. Si el tenant no dispone de conector estándar adecuado, PA-02 permanece en SHAREPOINT_OBSERVATION_ONLY hasta aprobar licencia/conector.
5. **No crear particiones automáticamente**. El dueño de la biblioteca debe provisionar y verificar por separado las particiones requeridas antes de cualquier captura; esta auditoría no autoriza hacerlo.
6. Ejecutar pruebas de solución en modo inactivo con datos sintéticos aislados y run history; probar rutas ausentes, idempotencia, dead-letter y ausencia de escrituras de archivo. No usar la biblioteca productiva para datos de prueba.

## 6. Gates mantenidos

- RAW_SOURCE_CAPTURE_MODE=disabled
- EXTERNAL_INTEGRATION_READ_ONLY=true
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false
- AEAT_TPV_FISCAL_WRITES_ENABLED=false
- LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false
- BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false
- RELEASE: NO-GO

**Resultado final:** read-back Wix/SharePoint ejecutado y bloqueos concretos documentados. Diseño PA sigue alineado, pero implementación tenant y conciliación end-to-end no completadas. No se ha simulado éxito ni se han realizado cambios de producción.
