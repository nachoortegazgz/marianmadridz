> **RECTIFICACIÓN 2026-12-17 — LEER ANTES DEL RESTO DEL DOCUMENTO:** este anexo histórico queda subordinado al nuevo [dossier corregido de implementación sobre la biblioteca original](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md) y al [diseño rector actualizado](POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md). No ejecutar instrucciones antiguas de este archivo que mencionen _QA_SINTETICO como destino, ambiente synthetic-qa, biblioteca Documents, writer de archivos por Power Automate o creación/sobrescritura de RAW por PA. El destino único es MarianMadridCumplimiento/MarianMadrid_RegistroFiscal; Wix backend/Graph es el único writer de archivos; PA solo observa, valida, concilia, registra incidencias técnicas y alerta. La carpeta QA histórica no se declara borrada. Flujos no desplegados/no certificados. Mantener fail-closed y RELEASE NO-GO.

---

# Capa externa M365 — análisis detallado de Power Automate PA-01..PA-05

**Fecha:** 2026-12-13  
**Estado:** análisis y diseño documental; no implementado, no desplegado y no probado en tenant.  
**Ámbito:** Power Automate, SharePoint, licencias, contratos Wix RAW, CSV derivado y ALM.  
**Autoridad:** este anexo complementa [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md), [SHAREPOINT-REAL-ARCHITECTURE](SHAREPOINT-REAL-ARCHITECTURE.md), [RAW-SOURCE-EIGHT-ROOT-MAP](RAW-SOURCE-EIGHT-ROOT-MAP.md), [DEPLOYMENT-PENDING-CHECKLIST](../DEPLOYMENT-PENDING-CHECKLIST.md) y [MARIAN_MADRID_TENANT](../MARIAN_MADRID_TENANT.md).

## 1. Dictamen ejecutivo

La propuesta recibida aporta ideas útiles para automatización de documentos de proveedor, avisos de Cierre Z, aprobación de paquetes, preprovisión de carpetas y control laboral. Sin embargo, no puede incorporarse literalmente porque mezcla el canal RAW de integración con automatizaciones administrativas, da por verificadas algunas rutas/acciones que requieren read-back, y contiene decisiones que contradicen la arquitectura canónica vigente.

### Decisiones cerradas

1. **Writer único RAW:** Wix backend/Graph es el único escritor de archivos RAW. Power Automate no crea, reemplaza, modifica ni elimina archivos fuente. No se habilita un segundo writer por triggers de SharePoint.
2. **RAW sin transformación:** el evento/documento fuente se conserva con estructura, tipos, valores, ausencias y bytes originales. Las proyecciones CSV/PDF/HTML son artefactos derivados identificados como tales y nunca sustituyen el original.
3. **Destino:** utilizar únicamente el sitio SharePoint canónico `MarianMadridCumplimiento` y la biblioteca `MarianMadrid_RegistroFiscal`, con las rutas canónicas del código/provisionador. La antigua propuesta de sitio QA externo + biblioteca `Documents` está revocada para este proyecto.
4. **QA:** las pruebas se confinan al árbol `_QA_SINTETICO` del destino canónico y a las rutas permitidas verificadas por `rawSharePointRouting.js`/provisionador. No apuntar pruebas a carpetas productivas ni reconstruir rutas por aproximación.
5. **No activación:** mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`, barreras fiscales actuales y estado release NO-GO. La documentación no acredita que un flujo exista o se haya ejecutado.
6. **Históricos:** antes del despliegue real se permite editar, borrar y añadir registros para pruebas autorizadas; en producción real quedan protegidos frente a modificación/eliminación. No mover históricos por este trabajo.

### Dos nomenclaturas que no deben confundirse

El documento rector ya utiliza PA-01..PA-05 para el canal técnico RAW: ingesta autenticada, conciliación, documentos, dead-letter y health. La propuesta nueva describe cinco automatizaciones administrativas distintas. Para evitar que el mismo ID represente dos flujos incompatibles, se denominan **PA-OPS-01..PA-OPS-05** en este anexo. No se renumeran ni sustituyen los flujos RAW sin una revisión explícita del diseño rector.

## 2. Licencias, identidades y conectores

### Inventario de tenant documentado

Según `docs/MARIAN_MADRID_TENANT.md`:

- `marian@marianmadrid.onmicrosoft.com`: Microsoft 365 Empresa Estándar y Power Automate Free; dispone de servicios Microsoft 365 asociados, incluidos Exchange Online y SharePoint Online según el inventario.
- `admin@marianmadrid.es`: Power Automate Free; el inventario no acredita licencia Exchange Online ni buzón.
- Usuario B2B externo: sin licencia asignada en el inventario.

El inventario es evidencia documental del tenant y debe revalidarse antes de configurar propietarios o conexiones. El alias SMTP `marian@marianmadrid.es` no demuestra por sí solo que un buzón concreto, carpeta o regla de correo esté configurado como lo requiere un trigger.

### Derechos de uso

Microsoft documenta derechos limitados de Power Automate incluidos en determinadas licencias Microsoft 365 para crear y ejecutar flujos con conectores estándar. Los derechos para conectores premium/custom dependen de la licencia y del contexto de uso; no debe concluirse que todo uso premium queda cubierto por una licencia Microsoft 365.

Por tanto:

- SharePoint, Office 365 Outlook, Approvals y Recurrence deben confirmarse en la clasificación vigente del conector y en el plan efectivo del propietario.
- HTTP, HTTP with Microsoft Entra ID, Dataverse y cualquier conector custom no se deben incluir en el diseño ejecutable hasta confirmar SKU, contexto, capacidad y licenciamiento aplicable.
- No afirmar que Power Automate Free, por sí solo, habilita un flujo premium ni que una conexión administrativa autentificada acredita licencia de ejecución.
- No asumir que una cuenta es propietaria adecuada solo porque tiene conexión. Revisar identidad de conexión, propietario, co-owner, run-only users y política de DLP.

**Propiedad operativa propuesta:** la cuenta miembro con Microsoft 365 Empresa Estándar es la candidata natural para flujos que necesiten Exchange/SharePoint, pero su idoneidad final debe verificarse en el entorno. No transferir propiedad ni crear conexiones adicionales sin inventario y autorización.

Fuentes oficiales:
- [Power Automate seeded licenses — Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/deep-dive-on-specific-license)
- [Power Automate licensing overview — Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing)

## 3. Evaluación de automatizaciones candidatas PA-OPS

Estas cinco ideas se documentan como **candidatas de negocio**, no como implementación aprobada.

| ID candidato | Objetivo | Evaluación / condición de entrada |
|---|---|---|
| PA-OPS-01 | Custodiar adjuntos de facturas de proveedores recibidos por correo | Viable como automatización separada si se confirma buzón/carpeta, ACL, tipos MIME, política de duplicados, fecha documental y conservación del adjunto original. No presupone que el buzón `marian@marianmadrid.es` esté ya verificado. |
| PA-OPS-02 | Notificar incidencias de Cierre Z | Bloqueado hasta que exista productor/emitter de Cierre Z y contrato de evento aprobado. No crear un trigger esperando archivos que el productor todavía no genera. |
| PA-OPS-03 | Revisar/aprobar paquete trimestral C3 | Posible solo para un artefacto derivado ya generado y reconciliado. La aprobación no debe modificar el RAW ni convertir un paquete sintético en documentación fiscal real. Destinatario de gestoría y alcance de aprobación pendientes de confirmar. |
| PA-OPS-04 | Preprovisionar carpetas mensuales | Útil solo tras reconciliar las rutas terminales exactas con el provisionador canónico, ACL y estado de cada destino. La acción Create folder no se debe describir como idempotente sin comprobar el comportamiento de conflicto/ya existente. No ejecutar en producción desde una recurrencia no autorizada. |
| PA-OPS-05 | Verificar presencia mensual de registros horarios | Bloqueado hasta que el productor laboral, contrato, ACL aislada y permisos efectivos estén demostrados. Notificación únicamente a destinatario autorizado y sin datos personales ni detalle de trabajadores. |

### Condiciones comunes

- Todo trigger debe limitarse por biblioteca/ruta/archivo y ambiente usando valores leídos del evento real del conector, no expresiones copiadas sin validación.
- Los triggers SharePoint deben probarse en rutas anidadas. No usar los triggers de carpeta marcados como deprecated.
- La ausencia de evento no equivale a prueba de que el productor esté sano.
- Los errores de flujo deben alertar con identificadores técnicos y datos minimizados; no volcar payloads personales a correo/Teams.
- No activar recurrencias o notificaciones durante QA hasta probar destinatarios, ACL y aislamiento.

Microsoft indica que el trigger `When a file is created (properties only)` devuelve propiedades y requiere una acción adicional para leer contenido. Los triggers `When a file is created in a folder` y su variante modified están deprecated; además, los triggers de carpeta no cubren de forma fiable subcarpetas. Validar el comportamiento de biblioteca y subcarpetas en el tenant antes de depender de él.

Fuentes:
- [SharePoint connector — Microsoft Learn](https://learn.microsoft.com/en-us/connectors/sharepoint/)
- [SharePoint connector actions and triggers — Microsoft Learn](https://learn.microsoft.com/en-us/sharepoint/dev/business-apps/power-automate/sharepoint-connector-actions-triggers)

## 4. Contratos y esquemas JSON

### 4.1 Envelope RAW

El contrato vigente está definido por `src/backend/rawSource/rawEnvelope.js` y el documento [RAW-SOURCE-EVENT-CONTRACTS](RAW-SOURCE-EVENT-CONTRACTS.md). La versión documentada es `schemaVersion: "1.0.0"`.

El núcleo obligatorio incluye:

- `schemaVersion`
- `eventId`
- `sourceDomain`
- `occurredAt`
- `sourceSystem`
- `rawPayload`

Los metadatos restantes son opcionales según disponibilidad real de la fuente. No endurecer el Parse JSON exigiendo `eventType`, `sourceRecordId`, `exportedAt`, `deliveryEventId` u otros campos opcionales. Un validador de Power Automate debe aceptar ausencias y null conforme al contrato, sin fabricar valores.

El hash de entrega pertenece al registro/contrato de transporte outbox y se calcula sobre los bytes serializados definidos por ese contrato; no se debe afirmar que `contentChecksum` sea propiedad del envelope si el código lo almacena en otro artefacto.

### 4.2 Cierre Z

No hay evidencia suficiente para tratar el esquema propuesto PA-02B como contrato de evento publicado. La documentación actual registra que falta un emitter conectado desde el proceso de Cierre Z al canal RAW. La existencia de campos en `HistoricoCierresZ` o de funciones de cálculo en `tpvCierresCore.js` no demuestra que exista un archivo/paquete emitido.

Antes de implementar el flujo:
1. identificar el productor real y evento de cierre confirmado;
2. definir el contrato original sin cálculos ni clasificación añadida por la integración;
3. mapear campos opcionales/null y tipos con tests;
4. añadir emitter/outbox y pruebas de serialización;
5. verificar entrega/read-back/hash en QA.

No introducir campos como `totalSalesMinor`, `differenceMinor` o `closingStatus` como requeridos sin confirmar que el productor real los emite con esos nombres y tipos.

### 4.3 Paquete C3

El contrato de `exportContract.js` es un artefacto fiscal/contable derivado, distinto del envelope RAW. Los campos que admiten null deben mantenerse así en cualquier JSON Schema. La propuesta de Parse JSON C3 es una plantilla candidata, no un esquema aceptado por el repositorio hasta compararla con el builder y sus pruebas vigentes.

No usar el paquete C3 como fuente RAW ni para inferir eventos originales. No iniciar aprobación de gestoría si `dataClassification` indica datos sintéticos, si el checksum no está validado o si falta reconciliación.

## 5. Rutas SharePoint y triggers

La fuente de verdad para rutas es el código de enrutamiento y el provisionador vigente, no una lista transcrita en el prompt. La jerarquía laboral es distinta de las rutas mensuales 06/08; no construirla mediante concatenación genérica `{root}/{year}/{month}`.

- Usar las ocho raíces canónicas y sus subrutas definidas en el mapa vigente.
- Para QA, insertar `_QA_SINTETICO` en la posición que determine la función canónica de ruta; no usar la antigua biblioteca `Documents`.
- No inventar diez rutas ni asumir que todas las carpetas existen físicamente.
- La provisión requiere primero validar Site ID, Drive ID, biblioteca, padre, ACL y modo plan-only/WhatIf del script.
- Crear carpeta y manejar colisión explícitamente; la repetición del paso debe probarse y no asumir idempotencia automática del conector.
- Un trigger de biblioteca debe probarse con archivos en subcarpetas terminales reales; una condición basada en `{Path}` solo se aprueba después de capturar el payload real del trigger.

## 6. Formatos: RAW, documentos y proyecciones

| Tipo | Formato | Regla |
|---|---|---|
| Evento RAW | JSON UTF-8 según envelope y contrato de serialización | Preservar datos fuente, estructura, tipos y valores; no aplanar ni recalcular. |
| Documento recibido/emitido original | Bytes originales (por ejemplo PDF/XML) | Custodia byte-a-byte y checksum; no regenerar ni alterar el original. |
| Paquete C3 | JSON contractual con manifest y checksum | Fuente estructurada y auditable del paquete derivado. |
| CSV para gestoría | Proyección derivada, solo tras contrato aprobado | No es RAW, no sustituye JSON ni documento original. |
| Informe de Cierre Z | Derivado de fuente confirmada | Debe conservar referencia al evento fuente y checksum; no generar mientras no exista emitter y contrato. |

### Requisitos candidatos para CSV español

Si se aprueba un exportador CSV, su contrato debe definir expresamente:

- UTF-8 con BOM, delimitador `;` y CRLF si la aplicación de destino lo requiere.
- Reglas de comillas/escape compatibles con el parser objetivo.
- Neutralización de CSV/formula injection para celdas textuales; distinguirlas de números tipados y probar valores con prefijos peligrosos, tabuladores, CR/LF, comillas y espacios iniciales.
- Conversión monetaria desde unidades menores enteras con exactitud; no introducir binary floating-point en importes.
- Fechas, separador decimal, moneda, unidades, columnas, orden, null/vacío y versión del esquema definidos en manifiesto.
- Pruebas de ida/vuelta y apertura en las versiones de Excel/software de gestoría que se vayan a utilizar.

El módulo `src/backend/exports/exportCsv.js` propuesto en el material recibido **no se incorpora como código ni se declara validado** en este cambio documental. Antes de implementarlo hay que contrastar cada campo con los productores reales, añadir validación de entrada, pruebas de seguridad/encoding y decidir si Cierre Z dispone ya de un contrato productor.

## 7. ALM y Power Platform CLI

Microsoft documenta `pac solution clone`, `export`, `unpack`, `pack`, `create-settings`, `import` y `publish`. El uso de CLI no elimina los requisitos de entorno, permisos, referencias de conexión, variables y credenciales.

### Correcciones al script propuesto

- `pac solution clone` crea un proyecto desde una solución que ya existe en Dataverse; no crea por sí mismo la solución ni sustituye la semilla inicial.
- Para modificar componentes existentes de un ZIP puede usarse export/unpack; para añadir componentes y disponer de proyecto `.cdsproj`, valorar clone según documentación oficial.
- El ejemplo `pac solution unpack ... --allowDelete Yes` no debe copiarse tal cual: `--allowDelete` es un switch, no un parámetro booleano seguido de `Yes`. Eliminar/permitir borrar archivos durante unpack requiere especial cautela.
- No inventar `ConnectionId`, `ConnectorId`, `LogicalName` ni `SchemaName`. Capturarlos desde una solución semilla real y generar el settings file mediante `pac solution create-settings`.
- El script no debe importar ni publicar automáticamente en producción. Separar captura, validación, empaquetado y despliegue; exigir confirmación y un gate explícito de entorno.
- No almacenar secretos ni credenciales en `qa.settings.json`/ `prod.settings.json`.
- Mantener entornos y conexiones QA/Prod separados. No asumir que reutilizar un ConnectionId personal es ALM seguro.
- Verificar los argumentos reales de la versión `pac` instalada antes de ejecutar scripts.

Fuente oficial:
- [pac solution command reference — Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/developer/cli/reference/solution)

### Estado del tenant

La existencia de un entorno Dataverse o de conexiones administrativas confirmadas no acredita que la solución `MM_RawSource_Integration`, sus flujos, connection references o variables existan. La inspección del tenant sigue siendo un gate read-only previo. No asignar roles ni crear recursos en esta tarea documental.

## 8. Matriz de estado y gates

| Elemento | Estado al corte | Evidencia necesaria para cerrar |
|---|---|---|
| Licencia y conectores | Inventario documental; entitlement de cada flujo no revalidado | SKU/plan efectivo, clasificación de cada conector, propietario y contexto de ejecución |
| Solución `MM_RawSource_Integration` | No acreditada como creada | Inventario read-only en entorno |
| Flujos RAW PA-01..05 | Diseño; no se afirma creación ni ejecución | List flows/get flow, definición, conexiones y run history |
| Candidatas PA-OPS-01..05 | Propuestas no aprobadas | Contrato, propietario, trigger, destinatario, ACL, licencia y aceptación |
| RAW writer Wix/Graph | Único writer arquitectónico decidido; entrega runtime no habilitada | Gates de código/outbox, app-only, grant, rutas, ACL y E2E QA |
| Cierre Z emitter | No implementado/acreditado | Productor, contrato, tests y read-back |
| CSV C3/Z | Diseño candidato | Mapeo de campos, implementación pura, tests de encoding/inyección y aceptación gestoría |
| Carpetas mensuales | Rutas canónicas documentadas; ejecución de recurrencia no autorizada | Provisionador, plan-only diff, ACL y prueba de colisión |
| Laboral | Writer y control mensual bloqueados | Contrato, productor, hash/orden, ACL aislada y autorización |
| Deploy CLI | No implementado ni probado | Semilla, referencias reales, settings generados y dry-run/validación |
| Producción | **NO-GO** | QA completo, permisos/retención y aprobación expresa |

## 9. Orden de ejecución recomendado

1. Inventariar en modo read-only todos los flujos existentes y conexiones antes de crear nuevos.
2. Confirmar identidad, licencias y derechos de cada conector.
3. Mantener el writer RAW único Wix/Graph y cerrar sus gates de outbox, secuenciador, app-only, ACL, ruta y read-back.
4. Cerrar el productor/emitter de Cierre Z y su contrato antes de PA-OPS-02.
5. Definir con gestoría el paquete C3 y el CSV derivado; implementar código solo tras aprobación del contrato.
6. Validar el provisionador mensual contra rutas canónicas, ACL y comportamiento de conflictos antes de programar PA-OPS-04.
7. No habilitar PA-OPS-05 hasta que el canal laboral esté aprobado y aislado.
8. Exportar y versionar solución solo después de capturar componentes reales y comprobar ALM.
9. Ejecutar pruebas sintéticas en QA, con read-back/hash y sin datos personales.
10. Mantener producción bloqueada hasta autorización expresa.

## 10. Registro de fuentes oficiales

- [Power Automate seeded licenses](https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/deep-dive-on-specific-license)
- [SharePoint connector](https://learn.microsoft.com/en-us/connectors/sharepoint/)
- [SharePoint connector actions and triggers](https://learn.microsoft.com/en-us/sharepoint/dev/business-apps/power-automate/sharepoint-connector-actions-triggers)
- [Power Platform CLI — solution commands](https://learn.microsoft.com/en-us/power-platform/developer/cli/reference/solution)

**Conclusión:** el material recibido queda incorporado como análisis controlado y backlog candidato, no como configuración ejecutada. La arquitectura vigente se alinea con writer único Wix/Graph, RAW inmutable y Power Automate como capa secundaria de control. Sin pruebas de tenant, QA y aceptación, la capa externa continúa **NO-GO para producción**.
