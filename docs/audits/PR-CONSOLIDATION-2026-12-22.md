# Consolidación de PR y estado de integración — 2026-12-22

## Corte verificado

- Repositorio: `nachoortegazgz/marianmadridz`
- `main` observado: `577f8a3a4b8364145808c95d8c1aea8814159ebe`
- Estado de PRs abiertas en el corte: 3.
- Esta consolidación registra estados GitHub/Actions observados; no equivale a certificación de Runtime Wix, SharePoint, Microsoft Graph ni AEAT.

## PRs integradas en main

| PR | Resultado | Commit de merge | Alcance |
|---|---|---|---|
| #1552 | MERGED | `beefbfc0d472ce84b1195ec7ae11d32d56939351` | Inventario Pages/Stores y distinción Git frente a Test Site externo. |
| #1551 | MERGED | `053b6e1c61a1bd8ee320ec67b3c43d39b2b7ad57` | Hoja de ruta de cierre seguro del ecosistema MVP. |
| #1548 | MERGED | `d1753ca17565be1333ac575d1aec056728616aeb` | STATE-NOW, autoridad Wix-first y gates de release. |
| #1546 | MERGED | `b6eb116b58ec0da95a4918628ad6be3abcb5b7aa` | Retirada del sidecar RAW no durable de ventas TPV; conserva ledger nativo. |
| #1540 | MERGED | `edbd18bdf9502f76634d264e39640fe1260b55bb` | UBL 2.1: notas de crédito R1–R5 y validación XSD offline. |
| #1550 | MERGED | `cbf18f1829906f2e72d61e270d5b1c2643e2f616` | Linaje estático de siete dominios CMS. |
| #1554 | MERGED | `577f8a3a4b8364145808c95d8c1aea8814159ebe` | GitHub registra PR integrada; diff final de 0 archivos y 0 adiciones/eliminaciones, por lo que no se contabiliza como cambio funcional adicional. |

### Evidencia CI observada antes de integración

- #1552: Backend quality gates y Markdown local links — SUCCESS.
- #1551: Backend quality gates y Markdown local links — SUCCESS.
- #1548: Backend quality gates y Markdown local links — SUCCESS.
- #1546: Backend quality gates y platform-guards — SUCCESS.
- #1540: Backend quality gates, platform-guards, Markdown local links y validator-and-gateway-tests — SUCCESS.
- #1550: Backend quality gates y Markdown local links — SUCCESS.
- #1554: mismos checks de backend, platform guards, links y validator/gateway — SUCCESS; PR sin diff final.

## PRs cerradas sin merge por sustitución

Se cerraron conservando la trazabilidad y añadiendo el motivo en el cuerpo de cada PR:

- #1539 → sustituida por #1552.
- #1514 → sustituida por #1551.
- #1513 → sustituida por #1550.
- #1524 → sustituida por #1548.
- #1522 → sustituida por #1546.
- #1523 → sustituida por #1547.
- #1525 → sustituida por #1549.
- #1526 → sustituida por #1553.
- #1531 → sustituida por #1540.
- #1515, #1516, #1517, #1518 y #1519 → consolidación documental en #1548.
- #1541 → sustituida por #1552.

## PRs que permanecen abiertas

| PR | Estado observado | Decisión |
|---|---|---|
| #1547 — retirar sidecar RAW del cierre Z | Último HEAD `e4cfe6e5223bc2295850df3501117ff573c6a06b`; no se encontraron checks asociados al HEAD actual y GitHub no la marcaba mergeable. | No integrar. Requiere reconciliar/rebasar contra main y CI verde sobre el HEAD final. |
| #1549 — consistencia fuerte y payment intents | HEAD `7e458da626dac5a20ba86f4390aa29f46975d8f8`; Backend quality gates y platform-guards SUCCESS, pero GitHub no la marcaba mergeable. | No integrar hasta reconciliar base/HEAD y volver a verificar mergeabilidad y checks. |
| #1553 — widgets dirección/ocultación de panel/identidad neutral | HEAD `423a86cb299bafa6aff057c2ef11981c10f8e677`; Backend quality gates IN_PROGRESS y platform-guards FAILURE en el corte. | No integrar. Investigar fallo platform-guards y esperar CI completa. |

## Resultado técnico consolidado

1. Se retiró de la ruta de ventas TPV el despacho RAW best-effort que no era durable. Se conserva la persistencia nativa TPV.
2. Se integró soporte UBL 2.1 para rectificativas R1–R5 con validación XSD local/offline. Esto no acredita conformidad Schematron EN 16931 completa, aceptación AEAT, firma XAdES ni envío fiscal real.
3. Se integró documentación de inventario, linaje estático y roadmap. Los informes estáticos no prueban ejecución Runtime ni sincronización del Test Site con Git.
4. El sidecar RAW de cierre Z aún no está retirado: PR #1547 permanece abierta.
5. Los cambios P0 de consistencia/pagos/rate-limit siguen pendientes de integración: PR #1549 abierta.
6. Las correcciones de widgets siguen pendientes de integración: PR #1553 abierta.

## Límites externos y release

- Wix sigue siendo SSOT para operaciones y datos transaccionales.
- Microsoft 365/SharePoint es la capa externa prevista; esta consolidación no ejecuta escrituras ni cambios de ACL.
- No se ejecutó ni se certificó OAuth app-only Wix → Graph, carga/read-back SHA-256, ni evento `C3_PACKAGE_VERIFIED`.
- No se publicó Wix, no se activaron cron/jobs, no se modificaron secretos ni permisos de Entra/SharePoint.
- No hubo envío real a AEAT ni manipulación de certificados.
- RELEASE permanece **NO-GO** hasta completar gates Runtime, seguridad, fiscalidad y aceptación operativa aplicables.

## Próximos pasos

1. Rebasar #1547 y #1549 sobre el `main` actual, sin reescritura destructiva ni debilitamiento de contratos; ejecutar CI sobre los SHAs finales.
2. Diagnosticar el check `platform-guards` de #1553 y volver a ejecutar CI.
3. Revisar diffs finales y mergear solo PRs con base reconciliada, mergeable=true y todos los checks requeridos SUCCESS.
4. Mantener separado el cierre documental del despliegue y de las verificaciones Wix/M365/AEAT en Runtime.
