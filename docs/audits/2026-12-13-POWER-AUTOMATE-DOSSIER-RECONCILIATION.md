> **SUPERSEDIDO 2026-12-22 — SOLO EVIDENCIA HISTÓRICA.** Las propuestas PA-01…PA-05 descritas aquí no son el catálogo vigente. No importar ni ejecutar. El contrato Wix→SharePoint actual define PA-01…PA-04 solo para observación, alertas, conciliación y salud; Wix/Graph es writer objetivo único y el RAW/outbox heredado debe retirarse.

> **AVISO DE SUPERSESIÓN — 2026-12-17:** este documento conserva hallazgos históricos de conciliación de contratos, pero las propuestas PA-01 de correo de proveedores, PA-04 de precreación de carpetas QA, PA-02B/Cierre Z, PA-03/C3 y PA-05/evidencia laboral NO son flujos vigentes de la capa externa RAW. No ejecutarlas ni asignarles los IDs PA-01..PA-05. El único catálogo implementable está en [el plan rector, sección 12](../architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Esta nota no invalida los hallazgos técnicos históricos sobre contratos Wix/C3.

---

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
- **PA-04 (precreación de carpetas QA):** candidato independiente de RawSourceOutbox. Debe usar exclusivamente el sitio canónico `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal` y prefijo `_QA_SINTETICO/` dentro de esa biblioteca, una vez verificados físicamente el árbol y sus ACL. La lista de diez destinos debe proceder de `rawSharePointRouting.js`; respetar el orden especial de Laboral. Crear carpetas es una mutación y requiere autorización explícita/ventana de ejecución, además de comprobar ACL/herencia antes.
- **PA-02 (eventos RAW/Cierre Z):** no activar hasta provisionar outbox en Wix QA, conectar el emitter/productores, validar el contrato real y probar lectura de vuelta/checksum. `PA-02B` no convierte el cálculo del cierre en fuente RAW.
- **PA-03 (C3 trimestral):** mantener separado del RAW operativo. El contrato C3 normaliza datos y genera checksum de contenido; no debe mezclarse con el envelope ni con el checksum de outbox. Los flujos de aprobación permanecen apagados hasta auditoría de duplicidad/escrituras.
- **PA-05 (evidencia laboral):** mantener pendiente hasta tener productor laboral y evidencia mensual real de QA. Los avisos deben limitarse a conteos/estado, sin datos personales de trabajadores.

## Restricciones de seguridad y datos

- Ningún flujo Power Automate debe convertirse en segundo escritor de datos/artefactos RAW. Wix → Graph sigue siendo el único escritor directo previsto; Power Automate queda para alertas, validación/conciliación y aprobaciones posteriores cuando estén autorizadas.
- Durante QA, utilizar únicamente un subárbol sintético aprobado dentro de `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. El sitio `marianmadrid-QA-Sintetico-Integraciones` y la biblioteca `Documents` están revocados y no deben utilizarse.
- No ejecutar provisión en producción ni usar el script `Provision-MarianaMadridFiscalFolders.ps1` contra el sitio histórico sin gate y autorización de despliegue. La ausencia de raíces físicas 05/07 en la lectura Graph del 2026-12-13 se registra como gap de inventario; verificar el estado actual antes de cualquier provisión.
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



## Estado operativo actualizado — 2026-12-13

- El sitio SharePoint QA dedicado, biblioteca `Documents`, se revalidó con `admin@marianmadrid.es`; las diez rutas terminales QA constan leídas en el registro operativo más reciente.
- La conexión primaria `marian@marianmadrid.onmicrosoft.com` no acredita acceso al sitio QA; no usar la lectura admin como prueba de permisos de la identidad operativa ni del token app-only Wix.
- El propietario confirmó el grant de escritura Wix; falta prueba efectiva del token/app desde Wix Runtime.
- No hay acciones invocables de Power Automate/Power Platform Management/Outlook en esta sesión. PA-01…PA-05 no se han creado ni activado; no se presume que estén desplegados.
- `RawSourceOutbox` sigue sin provisionar en Wix CMS; ningún productor Runtime está conectado. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- No se hicieron mutaciones externas ni se tocaron históricos. En producción real los históricos permanecen inmutables; las altas, ediciones y borrados se limitan a QA/desarrollo aislado.

**Resultado actualizado:** el contraste de contratos del dossier queda incorporado; los flujos siguen como diseño. PA-01 y PA-04 son los candidatos independientes más próximos, pero requieren acceso administrativo de Power Platform/Outlook y autorización de ejecución. PA-02/03/05 permanecen bloqueados por outbox/productores/contratos. Release NO-GO.
