# Reconciliación del dossier Power Automate con contratos Wix — 2026-12-13

## Dictamen

El dossier aportado se incorpora como material de diseño, pero no se trata como prueba de flujos desplegados ni como autorización para escribir en SharePoint. Se contrastaron en la rama de trabajo los contratos y rutas de código indicados. Se mantienen `EXTERNAL_INTEGRATION_READ_ONLY=true`, QA aislado y release **NO-GO**.

## Correcciones verificadas en código

1. **Envelope RAW:** `src/backend/rawSource/rawEnvelope.js` fija literalmente `schemaVersion: "1.0.0"`. La envoltura no declara `contentChecksum`; el checksum se calcula y persiste en la fila de `RawSourceOutbox`/recibo, no dentro de `rawEnvelope`. No usar `"raw-source-envelope-v1"` ni exigir el checksum como propiedad del envelope.
2. **Contrato C3 — nulabilidad:** `src/backend/exports/exportContract.js` no permite que `issuerTaxId` sea null: `normalizeSummary()` llama a `requiredString(summary?.nifEmisor,...)`. Tampoco permite `recordHash=null`: `normalizeRecord()` exige hash hexadecimal SHA-256 de 64 caracteres. `correctionReference` sí se emite como null cuando `referenciaRectificativa` es null/undefined. Por tanto, el esquema PA-03 no debe declarar `issuerTaxId` ni `recordHash` como nullable para representar el contrato producido actualmente; mantener `correctionReference` como `["string","null"]`. No propagar una nulabilidad del CMS sin contrastarla con el contrato normalizado.
3. **Envelope opcionales:** `recordedAt` y `exportedAt` aceptan null; `occurredAt` es obligatorio y debe ser timestamp ISO válido. Las propiedades opcionales deben seguir reflejando el validador real, no asumir que todos los campos del ejemplo son obligatorios.
4. **Rutas:** `rawSharePointRouting.js` declara diez dominios lógicos en diez destinos terminales, bajo ocho raíces funcionales aprobadas. Laboral usa la jerarquía especial `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}`; el resto añade `{AAAA}/{MM}` al final de su raíz. El módulo solo resuelve rutas: no crea carpetas ni acredita su existencia física/ACL.
5. **Outbox:** `rawSourceOutbox.js` está limitada a `synthetic-qa` en la consulta de pendientes y conserva evento/recibo append-only con checksum. Su existencia en código no significa que la colección CMS esté provisionada ni que haya un productor Runtime conectado.
6. **Cierre Z:** `tpvCierresCore.js` contiene funciones puras de cálculo/resumen y `tpvCierres.web.js` expone `generarCierreZ`; no se ha encontrado evidencia de un emitter que conecte ese cierre al escritor RAW/outbox o a SharePoint. La brecha de productor sigue abierta.
7. **PA-02B:** el esquema propuesto es un contrato de lectura/resumen orientado a Cierre Z, no una serialización literal de los 66 campos físicos de `HistoricoCierresZ`. No debe etiquetarse como payload RAW íntegro ni usarse para sustituirlo. Antes de activarlo hay que definir el evento Cierre Z de origen y separar el envelope atómico de cualquier resumen calculado.

## Diseño de flujos — estado propuesto, no desplegado

- **PA-01 (correo de proveedores):** candidato prioritario e independiente de RawSourceOutbox. Antes de crear el flujo, validar la carpeta de buzón, cuenta propietaria, biblioteca y ruta real del destino; crear la jerarquía anual/mensual de forma idempotente antes de cargar adjuntos. Evitar sobrescrituras y duplicados; preservar el nombre original en metadatos o nombre seguro.
- **PA-04 (precreación de carpetas QA):** candidato independiente de RawSourceOutbox. Debe usar exclusivamente el sitio QA dedicado, biblioteca `Documents` y prefijo `_QA_SINTETICO/`. La lista de diez destinos debe proceder de `rawSharePointRouting.js`; respetar el orden especial de Laboral. Crear carpetas es una mutación y requiere autorización explícita/ventana de ejecución, además de comprobar ACL/herencia antes.
- **PA-02 (eventos RAW/Cierre Z):** no activar hasta provisionar outbox en Wix QA, conectar el emitter/productores, validar el contrato real y probar lectura de vuelta/checksum. `PA-02B` no convierte el cálculo del cierre en fuente RAW.
- **PA-03 (C3 trimestral):** mantener separado del RAW operativo. El contrato C3 normaliza datos y genera checksum de contenido; no debe mezclarse con el envelope ni con el checksum de outbox. Los flujos de aprobación permanecen apagados hasta auditoría de duplicidad/escrituras.
- **PA-05 (evidencia laboral):** mantener pendiente hasta tener productor laboral y evidencia mensual real de QA. Los avisos deben limitarse a conteos/estado, sin datos personales de trabajadores.

## Restricciones de seguridad y datos

- Ningún flujo Power Automate debe convertirse en segundo escritor de datos/artefactos RAW. Wix → Graph sigue siendo el único escritor directo previsto; Power Automate queda para alertas, validación/conciliación y aprobaciones posteriores cuando estén autorizadas.
- Durante QA, nunca apuntar a `MarianMadrid_RegistroFiscal` ni al sitio histórico. Usar solo `marianmadrid-QA-Sintetico-Integraciones/Documents/_QA_SINTETICO/`.
- No ejecutar provisión en producción ni usar el script `Provision-MarianaMadridFiscalFolders.ps1` contra el sitio histórico sin gate y autorización de despliegue. La ausencia física de raíces 05/07 en producción se registra como gap, no se corrige durante QA.
- Los históricos permanecen inmutables en producción real. Antes del despliegue real se permiten altas, modificaciones y borrados únicamente en entorno de pruebas controlado y aislado.
- No se ha creado ni activado ningún flujo, carpeta, colección, emitter o permiso como consecuencia de este dossier.

## Checklist consolidada

| ID | Tarea | Estado |
|---|---|---|
| DOC-PA-01 | Contrastar versión envelope y ubicación del checksum | **VERIFICADO / CORREGIDO** |
| DOC-PA-02 | Corregir nulabilidad del contrato C3 según normalizadores | **VERIFICADO / CORREGIDO** |
| DOC-PA-03 | Distinguir esquema resumen Cierre Z de payload RAW íntegro | **GAP DOCUMENTAL IDENTIFICADO** |
| EXT-TPV-EMITTER | Conectar `generarCierreZ` con único writer/outbox | **NO IMPLEMENTADO** |
| EXT-OUTBOX | Provisionar colección RawSourceOutbox en Wix QA aislado | **PENDIENTE** |
| PA-01 | Inventariar buzón/carpeta y crear flujo proveedores | **PROPUESTO; NO CREADO** |
| PA-04 | Precrear diez rutas mensuales en SharePoint QA | **PROPUESTO; NO EJECUTADO** |
| PA-02/03/05 | Crear/activar flujos dependientes de productores | **BLOQUEADO** |
| M365-PA | Inventariar entornos, soluciones, conexiones, owners, DLP y run history | **PENDIENTE DE SUPERFICIE ADMINISTRATIVA** |

**Resultado:** dossier integrado como especificación de apoyo con correcciones de contrato. No se realizaron mutaciones externas, no se alteraron históricos y no se habilitó E2E.


## Reintento de configuración M365 — 2026-12-13 (continuación)

### Resultado de acceso y capacidad de ejecución
- Se revalidó el sitio QA `/sites/marianmadrid-QA-Sintetico-Integraciones` con la conexión SharePoint administrativa `admin@marianmadrid.es`; biblioteca `Documents` confirmada y drive ID QA ya registrado.
- La conexión SharePoint primaria `marian@marianmadrid.onmicrosoft.com` devolvió **403 Access denied** en esta sesión al intentar resolver el sitio. No se debe interpretar el acceso administrativo como permiso de ejecución de los flujos bajo la cuenta operativa.
- La lectura de `Documents/_QA_SINTETICO` confirma las raíces `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`. La lectura no cambia contenido ni permisos.
- Se volvió a descubrir la superficie de herramientas y el catálogo de plugins: no hay acción invocable de Power Automate / Power Platform / Flow Management ni de Outlook/Exchange. La búsqueda de plugins no devuelve conector Power Automate; no se ha instalado ni sugerido un sustituto que no gestione cloud flows.

### Consecuencia operativa
- No es posible crear, editar, activar, desactivar ni exportar PA-01…PA-05 desde esta sesión. No afirmar que los flujos estén configurados.
- PA-01 sigue pendiente de acceso a la carpeta de buzón Outlook `Facturas Proveedores` y al diseñador/administración de Power Automate con la cuenta propietaria.
- PA-04 sigue siendo un diseño de recurrencia, no un flujo desplegado. No se precrean carpetas fuera de la cadencia prevista ni se modifica SharePoint sin un paso de ejecución explícito. Cuando se habilite la superficie PA, configurar el trigger día 25 09:00 Europe/Madrid y las diez rutas del código, con QA `Documents/_QA_SINTETICO/`.
- PA-02/03/05 permanecen apagados/bloqueados por los gates de productor, outbox, contratos y acceso administrativo.

### Estado de la sesión
**Sin mutaciones externas.** No se crearon carpetas, flujos, conexiones, reglas de correo, permisos ni artefactos; no se modificaron históricos. Se mantiene `EXTERNAL_INTEGRATION_READ_ONLY=true` y release NO-GO.

### Bloqueo concreto para continuar
Habilitar una conexión invocable a Power Automate / Power Platform Management y Outlook para la cuenta `marian@marianmadrid.onmicrosoft.com`, o proporcionar un export de Solution (.zip) de los flujos y connection references para auditar y preparar importación. La cuenta primaria SharePoint debe recuperar acceso al sitio QA o los flujos deben configurarse con el principal autorizado correcto.
