# Auditoría multipasada de poda de código — 2026-12-25

## Identidad y alcance

- Repositorio: `nachoortegazgz/marianmadridz`.
- Base auditada: `main@146c2bd13e580a1ae132d09f69c5bbeb434a3a13`.
- Rama: `cleanup/remove-proven-unused-staff-helper-20261225`.
- Alcance: símbolos exportados sin consumidores, código legacy retirado, runners y scripts aparentemente obsoletos, dependencias, stubs Wix y duplicidad HTML.
- No se modifican `main`, Wix Editor/Runtime, CMS, pagos, reservas, datos fiscales, secretos, permisos ni automatizaciones.

## Resultado ejecutivo

Se elimina un helper exportado sin consumidores internos: `staff.js::isMarianResource` (167 bytes incluyendo comentario). No se elimina ningún módulo, WebMethod, evento, job, página Wix, test de regresión ni dependencia npm porque las comprobaciones no acreditaron que estuvieran muertos o sin consumidores externos.

## Pasadas realizadas

### Pasada 1 — inventario de rutas y duplicidad exacta

- Árbol Git consultado: 973 blobs/entradas totales; 370 archivos JavaScript/JSON de código y pruebas identificados.
- Se detectan grupos de blobs idénticos bajo `src/pages/`: 13, 5 y 7 stubs.
- No se eliminan: son page-code stubs ligados a IDs Wix. La igualdad del contenido no demuestra que la página o app esté retirada. La documentación de inventario Wix advierte que las APIs de páginas no enumeran todas las superficies gestionadas por apps.
- No se detectan nombres de módulos activos con sufijos `backup`, `old`, `unused` o `deprecated`; los resultados históricos se concentran en documentación archivada y contratos de retirada.

### Pasada 2 — poda de símbolos exportados de staff

- Se inspecciona el conjunto de exports de `src/backend/staff.js`.
- `isMarianResource(resourceId)` solo aparecía en su declaración; la búsqueda de referencias del repositorio no encontró imports, invocaciones, tests ni consumidores.
- Es un helper de módulo backend interno, no un WebMethod Wix ni un handler/evento.
- Eliminado de `src/backend/staff.js`.
- Se mantienen `invalidateStaffCache`, `findStaffByContactId`, `findStaffByWixUserId`, `findStaffByResourceId`, `getSiteMemberIdByContactId`, `findMarianStaff`, `getStaffEventsScheduleId`, `listStaff` y `getStaffDisplayName`: cada uno tiene referencias en módulos o tests.

### Pasada 3 — caja, TPV y fiscalidad legacy

- `cajas.web.js` declara expresamente su responsabilidad actual: proyección `CajaActual`, cola de recuperación y verificación read-only de cadena; no contiene writer fiscal.
- Confirmado en fuente actual que no exporta `registerManualTransaction`, `registerBookingPayment`, `getMovimientoByBooking`, ni los writers legacy de cierre Z.
- Los contratos `tpv-authorization-legacy-writer`, `fiscalLedgerWriters.locking` y `operational-writers.fail-closed` protegen la ausencia de esas rutas y la permanencia de proyección/recuperación activas.
- No se eliminan los tests negativos: son barreras de regresión contra la reintroducción del writer legacy.
- Se mantienen `eventLog`, recuperación/compensación, proyección de caja, lock compartido y verificador de integridad; tienen productores/consumidores activos.

### Pasada 4 — scripts y workflows

- Los runners Wix Preview/Bookings y TPV aparentan ser candidatos por su nombre, pero están referenciados por workflows manuales read-only actuales y por tests contractuales/unitarios. Se conservan.
- `verify-verifactu-package-compat.cjs` está referenciado desde `.github/workflows/backend-offline-quality.yml`.
- `playwright-auth.mjs` y `validate-wix-total-token.mjs` son utilidades operativas manuales; la ausencia de un caller automático no demuestra que sean código muerto.
- No se retira ningún script con efectos o precondiciones operativas sin revisar su workflow y finalidad.

### Pasada 5 — dependencias y tests

- `package.json` mantiene SDKs Wix consumidos por módulos o scripts.
- La auditoría npm vigente documenta 13 avisos Moderate y cero High/Critical en el corte auditado; no se aplica `npm audit fix`, overrides ni borrados de dependencias sin árbol instalado y validación de peer-dependencies Wix.
- `react` no quedó demostrado como dependencia eliminable: la búsqueda textual no sustituye a `npm ls`, inspección de peers y build del CLI.
- Los tests backend se ejecutan por descubrimiento en `run-all.mjs`; Layer 1/2 mantienen listas explícitas. No se elimina una suite solo por no estar en una capa sin comprobar su cobertura y pertenencia.

### Pasada 6 — HTML/CSS

- Se detectan selectores repetidos en `#html1.txt` y `#htmlTPV.txt`.
- No se deduplican bloques CSS por igualdad textual: el orden de cascada, media queries, estados y reglas de accesibilidad puede hacer que las declaraciones no sean equivalentes.
- No se declara que el HTML versionado sea idéntico al contenido instalado en Wix Editor; esa comparación requiere lectura/inspección del componente real.

## Cambio de esta rama

| Archivo | Cambio |
|---|---|
| `src/backend/staff.js` | Elimina `isMarianResource`, sin referencias ni consumidores. |
| `docs/audits/2026-12-25-code-pruning-multipass.md` | Registra método, evidencia, decisiones y límites de las seis pasadas. |

## Validación

- Lectura de árbol Git y archivos fuente en GitHub: realizada.
- Búsqueda de referencias de `isMarianResource`: cero consumidores en resultados del repositorio.
- Pruebas locales/offline adicionales en esta sesión: no ejecutadas.
- CI del SHA exacto `1060c82f3a9f7ea0eae6feb3c68e1078246d14e4`: Backend offline quality gates SUCCESS (run `51776108650`), Documentation quality SUCCESS (run `51776108649`) y Wix platform guards SUCCESS (run `51776108684`). La CI acredita el SHA revisado; no acredita Runtime Wix.
- Wix Preview/Runtime, tenant, Editor, HTML instalado y E2E: no ejecutados.

## Veredicto

La poda estática identificó y eliminó un helper inequívocamente huérfano. Tras seis pasadas, los demás candidatos revisados tienen consumidores, son contratos de regresión, utilidades operativas o requieren evidencia Wix externa que no está disponible en Git. No se eliminan por intuición stubs de páginas, dependencias, workflows ni reglas CSS.

La ausencia de más eliminaciones en esta pasada no equivale a certificar todo el repositorio: queda pendiente un grafo de imports/exports completo ejecutado localmente, análisis AST/ESLint de exports no usados, inventario completo de páginas del Editor Wix y verificación del contenido HTML desplegado.
