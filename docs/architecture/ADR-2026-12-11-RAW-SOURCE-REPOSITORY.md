# ADR-2026-12-11 — Repositorio de datos fuente atómicos

- **Estado:** decisión aprobada por el propietario; implementación pendiente.
- **Ámbito:** Wix Apps/CMS, Capa 3, Microsoft Graph y SharePoint.
- **Destino corregido por instrucción del propietario (2026-12-13):** biblioteca `Documentos` (nombre visible: `Documentos compartidos`) del sitio `MarianMadridCumplimiento`. La biblioteca separada `MarianMadrid_RegistroFiscal` no es el destino operativo de este canal.

## 1. Decisión

La biblioteca de cumplimiento conservará los datos fuente atómicos y los documentos originales generados por los procesos gestionados en el sitio, con la minimización exigida por finalidad y protección de datos. No será un registro contable ya elaborado ni una colección de informes fiscales calculados por la aplicación.

Wix Apps y Wix CMS continúan siendo autoridad de sus dominios. SharePoint conserva copias externas íntegras y trazables; no reemplaza los sistemas fuente, no corrige sus registros y no escribe de vuelta en Wix.

El gestor/contable tendrá acceso directo a las fuentes y será responsable de analizarlas, clasificarlas y generar libros, asientos, declaraciones, conciliaciones e informes. Los derivados se almacenarán en una zona diferenciada y nunca sustituirán ni alterarán los originales.

## 2. Responsabilidades

| Actor | Responsabilidad | Límite |
|---|---|---|
| Wix Apps/CMS | Registrar hechos de dominio y conservar registros autoritativos | SharePoint no gobierna transacciones |
| Outbox/Capa 3 | Captura, versionado, integridad, transporte y estado técnico | No decide cuentas PGC ni tratamiento fiscal |
| SharePoint / fuentes | Custodiar eventos y documentos originales | No editar, completar, agrupar ni reinterpretar |
| Gestor/contable | Interpretar y elaborar documentación profesional | No modificar ni borrar las fuentes |
| SharePoint / derivados | Guardar productos profesionales y sus versiones | No presentarlos como originales |

Power Automate podrá validar recepción técnica, notificar, abrir tareas y gestionar estados auxiliares separados. No podrá modificar, corregir, completar ni reclasificar datos fuente, ni escribir de vuelta en Wix.

## 3. Granularidad: un hecho, un evento

Cada hecho debe permanecer independiente. Ejemplos: reserva creada/cambiada/cancelada; pedido; intento de pago; pago confirmado; liquidación; devolución; movimiento de caja; cierre Z; factura emitida; rectificativa; factura recibida; albarán; justificante; ajuste de inventario; fichaje; corrección laboral. Cada uno mantiene su ID y se relaciona con otros mediante referencias.

No convertir una reserva en factura, un pedido en cobro, un cobro en ingreso contable, una devolución en factura rectificativa ni una agenda prevista en fichaje. No inferir equivalencias ni consolidar eventos distintos en una fila interpretada.

## 4. Sobre técnico de evento

Contrato versionado por dominio. Campos comunes, cuando existan:

- `eventId`, `eventType`, `sourceSystem`, `sourceCollection`, `sourceRecordId`, `sourceRevision`.
- `occurredAt`, `recordedAt`, `exportedAt`, `timeZone`.
- `schemaVersion`, `payloadContentType`, `rawPayload`.
- `sourceDocumentId`, `documentFileName`, `documentMimeType`, `documentSizeBytes`.
- `payloadSha256`, `documentSha256`.
- `correlationId`, `relatedEventIds`, `environment`, `integrationId`, `deliveryEventId`.

No inventar valores ausentes ni inferir fechas, estados, importes o relaciones. Diferenciar fecha del hecho, fecha de registro y fecha de exportación. La serialización técnica determinista es admisible si preserva el significado y se documenta; no se permite normalización semántica, redondeo, recálculo ni clasificación profesional.

`rawPayload` no autoriza exportar indiscriminadamente toda la colección: aplicar minimización por finalidad, permisos y protección de datos. Excluir datos no necesarios mediante política versionada sin modificar la fuente.

## 5. Documentos e integridad

Conservar los bytes exactos del documento original. Calcular SHA-256 antes de enviar y verificarlo tras read-back. Un hash prueba igualdad del contenido comparado, no autoría, validez fiscal ni inmutabilidad jurídica.

Las correcciones son nuevos eventos/documentos relacionados (`correctsEventId`, `reversesEventId` o equivalente); nunca actualizar el original. No sobrescribir ni borrar una entrega verificada. Separar ledger transaccional Wix, evento exportado y ledger técnico de entrega.

## 6. Fuentes frente a derivados

**Fuentes:** eventos y documentos originales, sobres técnicos, referencias de origen y evidencias de entrega.

**Derivados:** libros, asientos PGC, conciliaciones, informes, modelos tributarios de trabajo, resúmenes, clasificaciones, deducibilidad, cuentas contables, criterio de devengo, bases/cuotas calculadas, amortizaciones y documentos preparados por gestoría.

Los derivados deben indicar autor, fecha, periodo, versión de reglas, fuentes y sus versiones, estado (borrador/revisión/aprobado) y limitaciones. No se almacenan en la zona fuente.

Se preserva el árbol histórico de la biblioteca. No mover, renombrar ni reclasificar documentos existentes sin inventario y plan aprobado. La carpeta `05_Paquetes_Gestoria_Trimestral` se reserva para paquetes/entregables derivados, no para sustituir las fuentes.

## 7. Metadatos y permisos

Metadatos técnicos permitidos: IDs de evento/origen, tipo, sistema, fechas de procedencia, versión de esquema, hashes, correlación, entorno e integración. Los campos interpretativos contables/fiscales pertenecen a derivados.

El gestor tendrá lectura sobre fuentes y escritura solo en la zona de derivados. La aplicación tendrá permisos mínimos para crear nuevas fuentes y leerlas de vuelta; evitar facultades de edición/borrado de fuentes ya entregadas si la plataforma permite separar permisos. Separar acceso laboral del resto. No almacenar PAN/CVV, secretos, tokens, contraseñas ni certificados privados.

**SharePoint no es WORM por defecto.** Append-only en la aplicación no equivale a inmutabilidad de almacenamiento. Verificar versionado, auditoría, permisos, etiquetas de retención/records management, bloqueo de eliminación y licencias Purview antes de declarar protección efectiva.

## 8. Criterios de aceptación

1. Matriz completa de writers, webhooks, jobs, eventos Wix Apps, colecciones y documentos por proceso.
2. Contratos raw versionados por dominio y tests de round-trip sin transformación.
3. Cobertura explícita de hechos esperados: exportados, rechazados con causa o pendientes recuperables; nunca omisiones silenciosas.
4. Archivos originales byte a byte, SHA-256 pre/post y read-back real.
5. IDs estables, relaciones explícitas, idempotencia, duplicados, timeout incierto, conflictos y recuperación probados.
6. ACL probadas por rol: gestor lectura en fuentes/escritura en derivados; app sin privilegios innecesarios.
7. Versionado, auditoría, retención y protección contra eliminación comprobados en el tenant.
8. Minimización y accesos de datos de clientes, pagos y personal revisados.
9. Aceptación del gestor del acceso, formatos, nomenclatura y procedimiento.
10. E2E sintético en Wix Runtime y SharePoint app-only antes de habilitar entregas; sin efectos AEAT ni cobros reales.

## 9. Plan de acción

| Prioridad | Acción | Evidencia de cierre |
|---|---|---|
| P0 | Inventariar cada writer/evento/documento de Bookings, Stores, Payments, TPV, caja, facturas, devoluciones, inventario y laboral | Matriz proceso → fuente → evento → documento |
| P0 | Definir esquemas raw versionados por dominio | JSON Schemas y tests contractuales |
| P0 | Auditar exportadores actuales y retirar transformaciones del canal fuente | Pruebas igualdad/round-trip y revisión |
| P1 | Definir mapa físico de zonas fuente/derivados sin mover histórico | Inventario de carpetas, tipos y metadatos |
| P1 | Configurar ACL de gestor y aplicación con mínimo privilegio | Pruebas por rol y matriz ACL |
| P1 | Verificar versionado, auditoría, retención y recuperación | Evidencia tenant/licencia y pruebas |
| P1 | Alinear outbox/Graph a entrega append-only, idempotencia y read-back | E2E sintético + checksum |
| P1 | Limitar Power Automate a validación/avisos/estado auxiliar | Pruebas negativas de no modificación |
| P2 | Acordar con gestoría formatos de derivados y acuses | Especificación y aceptación escrita |
| P2 | Validar conservación/plazos por categoría | Matriz de conservación aprobada por asesoría |

## 10. Límites legales

Este diseño mejora integridad, trazabilidad y separación de funciones; no garantiza por sí solo el cumplimiento del 100 % de la normativa. La aplicabilidad de facturación, SIF/VERI*FACTU, SII, libros, conservación, obligaciones laborales y RGPD depende de forma jurídica, actividad y régimen. Debe confirmarlo la asesoría. SharePoint no sustituye sistemas oficiales ni registros legales.

## 11. Precedencia

Este ADR prevalece sobre dossiers anteriores cuando describan la biblioteca fuente como destino de datos agregados o transformados. El ADR `ADR-2026-10-04-001-Metadatos-Condicionales.md` permanece como antecedente de metadatos opcionales por tipo, no como definición de la naturaleza del dato.

Documentos rectores relacionados: `PROJECT-CANON.md`, `SHAREPOINT-REAL-ARCHITECTURE.md`, `CAPA-EXTERNA-MASTER-DOSSIER.md`, `CAPA3-REGISTRO-EXTERNO-DOSSIER.md` y `STATE-NOW.md`.


## 7. Corrección de ubicación física — 2026-12-13

El propietario ha confirmado como ubicación correcta la biblioteca **Documentos / Documentos compartidos**, dentro de `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`. Microsoft Graph la resolvió como drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S` (list ID `61bcaeac-71b4-41fb-9ece-6dcacce05d12`). La biblioteca `MarianMadrid_RegistroFiscal` es otro drive distinto y no debe usarse como destino raw.

La ubicación mensual seleccionada por el propietario es `Documentos/2026/2026-11`; esa carpeta es estructura histórica/operativa y no sustituye las rutas raw por dominio. El resolvedor mantiene sus rutas relativas a la raíz de `Documentos`, con calendario `AAAA/MM` debajo de cada dominio.

La corrección física se registra en `../audits/2026-12-13-SHAREPOINT-DOCUMENTOS-LIBRARY-CORRECTION.md`. No se movió ni reclasificó el contenido histórico. La creación de carpetas no activa writers ni acredita ACL efectiva.
