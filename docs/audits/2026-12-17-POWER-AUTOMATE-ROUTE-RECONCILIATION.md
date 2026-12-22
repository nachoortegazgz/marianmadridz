> **SUPERSEDIDO 2026-12-22 — SOLO EVIDENCIA HISTÓRICA.** Esta reconciliación PA-02 GET-only/RawSourceOutbox no se implementa. No crear endpoint ni secreto de conciliación RAW. El nuevo contrato define conciliación de manifests SharePoint sin PA como writer; no declarar Wix↔SharePoint reconciliado sin evidencia autenticada.

# Auditoría de conciliación de diseño Power Automate ↔ Wix ↔ SharePoint — 2026-12-17

## Resultado

**Diseño documental corregido y alineado estáticamente. Flujos reales del tenant: NO VERIFICADOS. Conciliación end-to-end: NO CERTIFICADA.**

La revisión se hizo contra `main` y la rama documental de esta corrección, usando el router, transporte Graph, Outbox Wix, mapa físico SharePoint, matriz CMS y documentos de flujo. No se modificaron flujos reales, conexiones, permisos, listas ni archivos SharePoint.

## Divergencias detectadas y corregidas

| Área | Divergencia | Corrección |
|---|---|---|
| Plan PA rector | Afirmaba que el árbol QA podía seguir pendiente de borrado | Declara eliminado `_QA_SINTETICO`; prohíbe recrearlo |
| Rutas laborales | Conservaba `07/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM` | Corrige a `07/AAAA/Registros_Horarios_Mensuales/MM` |
| Destino PA-01 | No especificaba suficientemente que la ruta se resuelve en la biblioteca canónica sin QA | Especifica los diez patrones exactos del router y rechazo de QA/otras bibliotecas |
| Carpetas mensuales | Podía interpretarse que PA/provisionador las creaba | PA no crea carpetas; las rutas lógicas no prueban existencia física |
| PA-02 | Podía dar a entender conciliación completa Wix↔SharePoint sin acceso al Outbox | Exige endpoint Wix autenticado GET-only; sin él, estado `SHAREPOINT_OBSERVATION_ONLY` |
| Metadatos | No separaba metadatos Graph de campos del Outbox Wix | Documenta qué aporta el trigger properties-only y qué requiere el endpoint |
| Runbook | Conservaba comandos de provisión QA y rutas obsoletas | Se retiran esos pasos; solo comprobaciones GET-only de rutas canónicas |
| Arquitectura SharePoint | Conservaba procedimiento de aprovisionamiento QA como vigente | Se sustituye por estado físico actual y rutas canónicas |

## Contrato de rutas vigente

La SSOT ejecutable es `src/backend/exports/rawSharePointRouting.js`. El transporte RAW valida las rutas con `isAllowedRawFolderPath` en `src/backend/exports/sharePointGraph.js`.

- Ocho dominios bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`.
- Inventario: `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM`.
- Laboral: `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`.
- Sin prefijo `_QA_SINTETICO` en la ruta RAW.
- Año/mes derivado de `occurredAt`; la existencia de cada partición requiere verificación física.

El símbolo `SYNTHETIC_QA_ROOT` permanece en el módulo Graph para el flujo C3 heredado, separado de RAW. No debe interpretarse como prefijo del transporte RAW. El transporte RAW conserva un gate de entorno sintético y el gate de entrega; no se ha habilitado ni probado entrega real. Captura RAW continúa deshabilitada y la integración externa read-only.

## Contrato de conciliación

- **PA-01:** puede observar driveId, itemId, nombre, ruta, tamaño, eTag y fechas del elemento SharePoint. No debe inferir `occurredAt`, `eventKey` ni `contentChecksum` de un trigger properties-only.
- **Wix RawSourceOutbox:** dispone de claves/eventos, dominio, timestamp, ruta, nombre, checksum y recibos de transporte. La consulta PA no está implementada/acreditada.
- **PA-02:** necesita un endpoint Wix autenticado GET-only, versionado, paginado y minimizado para conciliar Outbox y SharePoint. Ese endpoint no está desplegado ni verificado.
- **Listas PA:** `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` siguen siendo propuestas; no afirmar que existan.
- **PA no es writer:** solo listas técnicas aprobadas, nunca archivos/carpetas fuente ni CMS Wix.

## Archivos corregidos

- `docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md` — v1.2, contrato normativo PA-01..PA-05.
- `docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md` — diseño resumido y rutas.
- `docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md` — rectificación de estado físico y ruta laboral.
- `docs/architecture/RAW-SOURCE-MONTHLY-ROUTING.md` — eliminación del prefijo QA y ruta laboral.
- `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` — reemplaza el procedimiento QA obsoleto.
- `docs/OPERATOR-RUNBOOK-PHASE1-WIX-M365.md` — retira provisión QA y round-trip físico.
- `docs/DEPLOYMENT-PENDING-CHECKLIST.md` — añade gates de export real y endpoint GET-only.
- `docs/M365-POWERAUTOMATE-READONLY-INVENTORY.md` — incorpora checklist de conciliación.
- `docs/STATE-NOW.md` — estado actualizado.
- `src/backend/tests/powerAutomateRoutingDesign.contract.test.mjs` — test contractual que compara los diez dominios del router con los documentos PA y detecta la antigua ruta laboral.

## Evidencia y límites de la auditoría

**Leído desde el repositorio:** router, transporte Graph, RawSourceOutbox, envelope, matriz Wix–SharePoint, plan PA y documentación física. El test nuevo comprueba que las rutas de los diez dominios aparecen en el plan y diseño PA, que laboral usa la jerarquía correcta y que no se define un destino de carpeta QA.

**No disponible en esta sesión:** herramientas invocables de Power Automate Management/Power Platform Admin para listar flows, leer definiciones, owners, connection references, triggers, acciones, concurrencia, retries, historial o estado. Las conexiones autenticadas del tenant que el usuario ha confirmado no equivalen a acceso de lectura desde este conector.

Por tanto, no se puede afirmar que `Wix Fiscal España`, `Gestor Wix Microsoft`, `FLUJO CIERRE Z DIARIO` o `FLUJO REGISTRO CONTA` coincidan con el catálogo PA-01..PA-05. Tampoco se ha probado que haya un flow activo observando la biblioteca, ni que PA-02 lea Outbox Wix.

## Próximos pasos de certificación

1. Ejecutar el inventario administrativo read-only del entorno `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5` y obtener export/definición real de cada flow y solución.
2. Comparar por Flow ID trigger, filtro de ruta, acciones, conexiones, owners, retry policy, concurrencia, idempotencia y permisos.
3. Obtener una especificación y despliegue separado del endpoint Wix GET-only de recibos/Outbox.
4. Verificar listas técnicas y permisos antes de que PA escriba en ellas.
5. Probar PA-01/02 con observaciones existentes y mocks, sin escrituras de archivos, sin crear carpetas y con todos los flows deshabilitados hasta la aprobación.

**Estado de seguridad:** `RAW_SOURCE_CAPTURE_MODE=disabled`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; escritores fiscales/TPV/caja/laborales deshabilitados; `RELEASE: NO-GO`.


## Addendum de ejecución real — 2026-12-17

La inspección de diseño anterior se completó con lecturas autenticadas del sitio y la biblioteca, y con un conteo consistente de RawSourceOutbox. El resultado, rutas físicas observadas, ausencia de listas técnicas, particiones mensuales y endpoint Wix GET-only ausentes, y falta de acciones PA invocables está documentado en [POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md](2026-12-17-POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md).

La conciliación de diseño no debe interpretarse como conciliación de tenant: PA-01..PA-05 no están desplegados ni verificados, y los flujos históricos siguen sin inventario. No se cambiaron recursos reales.
