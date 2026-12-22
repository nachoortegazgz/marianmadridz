# Auditoría de aislamiento CMS Sandbox / Live en Wix Editor Preview

> **Actualización que supersede el estado operativo (2026-12-22):** el propietario confirma que CMS Sandbox se ha eliminado y que las colecciones CMS propias se usan en LIVE. Las cifras LIVE/SANDBOX y la incertidumbre sobre el toggle que siguen en este documento son evidencia histórica de la consulta anterior, no el estado operativo vigente. Wix App collections permanecen LIVE. No clasificar Editor Preview ni `?rc=test-site` como aislamiento de datos. Para el estado actual y el límite de anotaciones QA, consultar [auditoría de fricción E2E](2026-12-22-e2e-friction-audit.md) y [Plan Runtime](../../tests/runtime/RUNTIME-TEST-PLAN.md).


**Corte:** 2026-12-22  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Editor:** Wix Editor clásico · Velo habilitado · estado del sitio: Draft  
**Modo:** lectura autenticada, sin mutaciones ni sincronización Sandbox → Live.

## Dictamen

**El tenant mantiene un plano de uso SANDBOX separado de LIVE, pero el estado actual del interruptor Sandbox no está expuesto por esta API.** Site Data Usage devolvió HTTP 200 con `consistentRead=true`: 16 colecciones nativas (`NATIVE`), 148 elementos / 222.294 bytes contabilizados en SANDBOX y 140 elementos / 215.687 bytes en LIVE. Esto acredita contadores/datos separados; no prueba por sí solo que el interruptor siga activado ahora.

Esto no significa que todas las colecciones tengan registros de prueba ni que cada escritura del flujo TPV se haya validado en Preview. Wix documenta que, al desactivar Sandbox, los elementos se conservan durante 7 días antes de eliminarse; por tanto, la presencia de datos no demuestra el estado actual del interruptor. El endpoint de uso no devuelve un campo `sandboxEnabled`. Hay que comprobar visualmente CMS > Your Collections > Manage > More Actions > Advanced Settings > Sandbox antes de cualquier escritura. No se modificó ningún registro.

## Evidencia tenant

Endpoint oficial de solo lectura: `GET https://www.wixapis.com/wix-data/v1/site-data-usage/v1/site-data-usage?consistentRead=true`  
Documentación: [Get Site Data Usage](https://dev.wix.com/docs/api-reference/business-solutions/cms/operations/site-data-usage/get-site-data-usage).  
Resultado: HTTP 200. La respuesta identifica cada una de las 16 colecciones como `NATIVE`.

| Colección nativa | LIVE items | SANDBOX items |
|---|---:|---:|
| `RegistroIntegracion` | 0 | 0 |
| `ConfigRegistroJornada` | 1 | 0 |
| `RegistrosHorariosStaff` | 0 | 0 |
| `AeatFiscalLedger` | 0 | 0 |
| `LibroAsientosContablesDetalle` | 0 | 0 |
| `TransaccionesTPV` | 0 | 0 |
| `ComplementosCatalogo` | 36 | 36 |
| `MovimientosCaja` | 0 | 0 |
| `HistoricoCierresZ` | 0 | 0 |
| `RawSourceOutbox` | 0 | 0 |
| `CitasF2` | 0 | 0 |
| `ControlOperativo` | 1 | 9 |
| `ServiciosCatalogo` | 95 | 95 |
| `MapaStaff` | 7 | 7 |
| `CajaActual` | 0 | 1 |
| `AeatFiscalOutbox` | 0 | 0 |
| **Total** | **140** | **148** |

La separación es especialmente visible en `ControlOperativo` (1 LIVE / 9 SANDBOX) y `CajaActual` (0 LIVE / 1 SANDBOX). No se inspeccionó ni modificó el contenido de esos registros en esta comprobación.

## Qué aísla Sandbox y qué no

1. **Colecciones CMS nativas propias:** Wix documenta que Editor Preview utiliza la versión Sandbox de las colecciones cuando el interruptor Sandbox está habilitado. Las escrituras de Preview persisten en Sandbox y no alteran Live mientras no se sincronice el contenido. El estado actual del interruptor de este sitio sigue NOT VERIFIED; debe comprobarse en CMS Advanced Settings. [About Testing Your Code in Preview Mode](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode) y [CMS: About Sandbox and Live Collections](https://support.wix.com/en/article/cms-about-sandbox-and-live-collections-and-syncing).
2. **Colecciones administradas por Wix Apps:** no quedan aisladas por este mecanismo. La documentación oficial de Preview indica que Wix App collections solo tienen versión Live y que los cambios efectuados sobre ellas en Preview se reflejan en el sitio publicado. Por tanto, Orders, Bookings, Payments y otras entidades nativas de Apps no deben etiquetarse como Sandbox CMS ni tratarse como aisladas.
3. **Código del sitio:** `src/backend/dataAccess.js` usa `@wix/data` (`items`) con elevación explícita de permisos. La política de entorno depende del contexto Wix Preview; la lectura de uso confirma los dos planos, pero no sustituye una prueba Runtime de escritura/lectura en Preview y comprobación de que Live permanece inalterado.
4. **No sincronizar Sandbox → Live durante QA.** La sincronización es una operación separada y Wix advierte que no se puede deshacer.

## Corrección aplicada al runner TPV

El workflow usa una URL `external_preview` con el mismo `metaSiteId` del sitio; no es evidencia de un sitio Wix independiente. Se corrige la clasificación para denominarlo **Wix Editor Preview** y se informa explícitamente:
- `dataEnvironment = WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED` por defecto; tras atestación del operador cambia a `WIX_EDITOR_PREVIEW_SANDBOX_NATIVE_CMS_OWNER_ATTESTED` (sin convertirla en verificación Runtime).
- `wixAppDataEnvironment = LIVE_SHARED_WITH_PUBLISHED_SITE`;
- `wixAppCollectionsSandboxed = false`.

El modo E2E exige confirmación explícita del interruptor Sandbox en CMS Advanced Settings (`confirm_cms_sandbox_enabled`) y reconocimiento de que las escrituras sobre Wix App collections permanecen en LIVE y pueden afectar al sitio publicado. El modo predeterminado sigue siendo `read-only`. Las confirmaciones son atestaciones humanas, no verificación Runtime ni mecanismos que aíslen datos o desactiven notificaciones.

## Riesgos y límites pendientes

- No se ejecutó una escritura de prueba en Wix Runtime; por tanto, la ruta efectiva del backend `@wix/data` en la sesión autenticada de Preview y el read-back comparativo Sandbox/LIVE siguen **NOT RUN**.
- Las colecciones de Wix Apps permanecen en LIVE. Los flujos TPV E2E que creen pedidos o invoquen otras operaciones de Apps pueden producir registros visibles desde el sitio publicado.
- La auditoría Wix de 2026-12-22 encontró siete automatizaciones `ACTIVE` preinstaladas con `disableStatusChange=true`. No se modificaron; no está demostrada la contención completa de sus posibles efectos. E2E con escrituras de Apps sigue bloqueado hasta verificar y guardar la evidencia de que no se dispararán notificaciones/efectos externos.
- No se habilitó ni ejecutó sincronización Sandbox → Live, publicación, pagos reales, reservas, escrituras fiscales ni cambios de configuración.

## Criterios de aceptación

| Criterio | Resultado |
|---|---|
| Site Data Usage distingue contadores LIVE y SANDBOX | **PASS — tenant, lectura consistente** |
| Interruptor Sandbox actualmente habilitado | **NOT VERIFIED — requiere lectura visual de Advanced Settings** |
| Las 16 colecciones nativas aparecen en el desglose por entorno | **PASS — tenant** |
| Preview usa Sandbox para colecciones nativas | **Condicional al interruptor; Runtime de este sitio NOT RUN** |
| Wix App collections aisladas por Sandbox | **FAIL — Wix confirma que usan LIVE** |
| E2E TPV autenticado y read-back comparativo Sandbox/LIVE | **NOT RUN — requiere sesión autenticada y control de efectos** |
| Sincronización Sandbox → Live | **NOT RUN — no autorizada** |

**Conclusión:** no hay que crear colecciones duplicadas ni otra biblioteca QA. Existe uso/datos registrados en el plano Sandbox, pero falta comprobar el interruptor actual en CMS Advanced Settings. El límite adicional es que Wix App collections permanecen en LIVE y no hay prueba Runtime comparativa. Mantener `RELEASE: NO-GO`.
