# AEAT SIF / Veri*Factu — bundle normativo fijado

- **Versión de esquema:** `AEAT-TikeV1.0`
- **Versión de especificación del servicio:** `1.0.3`
- **Fecha de captura:** 2026-12-08
- **Manifest:** [official/manifest.json](official/manifest.json)
- **Digest SHA-256 del bundle XSD:** `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`

## Autoridad y regla SSOT

Este directorio es la copia fijada de los artefactos oficiales consultados para esta implementación. Los XSD/WSDL oficiales y sus documentos de especificación son la autoridad normativa para los elementos cubiertos. El `manifest.json` es la evidencia de procedencia, versión, URL, tamaño y SHA-256.

**Regla de proyecto:** ningún código, fixture, ejemplo o documento interno puede redefinir un elemento oficial ni relajar su XSD. Si AEAT publica una versión nueva:
1. recuperar los artefactos desde la URL oficial;
2. comparar versiones y diffs;
3. generar un bundle y digest nuevos, sin sobrescribir esta captura;
4. actualizar `aeatSchemaRegistry.js` y los contratos afectados;
5. regenerar fixtures sintéticos;
6. ejecutar validación XSD, pruebas de hash, firma y SOAP;
7. documentar la aprobación técnica y fiscal antes de habilitar producción.

## Artefactos incluidos

| Artefacto | Uso |
|---|---|
| `SuministroLR.xsd` | Estructura de remisión y contenedor de registros |
| `SuministroInformacion.xsd` | Tipos y elementos de registros de facturación |
| `RespuestaSuministro.xsd` | Respuesta de suministro |
| `ConsultaLR.xsd` | Petición de consulta |
| `RespuestaConsultaLR.xsd` | Respuesta de consulta |
| `EventosSIF.xsd` | Eventos del sistema informático |
| `SistemaFacturacion.wsdl` | Contrato SOAP del servicio |
| `xmldsig-core-schema.xsd` | Importación XMLDSig fijada localmente |

Los SHA-256 individuales y las URLs fuente están en `official/manifest.json`. La resolución de imports XSD en runtime debe ser local/offline; no permitir fetch de esquemas arbitrarios desde XML de entrada.

## Mapeo al código del proyecto

- `src/backend/aeatSchemaRegistry.js`: versión y digest fijados.
- `src/backend/aeatHash.js`: algoritmo de huella AEAT de Alta/Anulación y vectores oficiales.
- `src/backend/aeatQr.js`: construcción/validación del QR y reglas de entorno.
- `src/backend/aeatXml.js`: serialización XML del subconjunto implementado.
- `src/backend/aeatSnapshotAdapter.js`: adaptación del snapshot Wix con gates de decisión, clasificación y cadena.
- `src/backend/aeatSif.js`: perfil y validación de firma XAdES.
- `src/backend/aeatXadesClient.js`: llamada HTTPS al firmador externo, sin custodia de clave en Wix.
- `src/backend/aeatSoap.js`: construcción del envelope SOAP; no es un transporte mTLS.
- `services/aeat_validator/`: validación XSD local/offline.

La guía de integración y el estado de cobertura del proyecto se mantienen en [AEAT-INTEGRATION-SSOT-2026-12-08.md](../../AEAT-INTEGRATION-SSOT-2026-12-08.md). Esa guía gobierna la adaptación interna, pero no sustituye ni modifica la autoridad normativa de AEAT.

## Alcance no certificado

La presencia de los artefactos y la validación XSD de fixtures no acreditan por sí solas conformidad integral, aceptación AEAT, firma válida en producción, alta censal del SIF, declaración responsable, ni aprobación de la asesoría. El estado operativo se mantiene **NO-GO productivo** hasta completar cada perfil aplicable y sus pruebas externas.
