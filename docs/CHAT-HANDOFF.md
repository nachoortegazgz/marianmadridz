# CHAT-HANDOFF — continuidad Marian Madrid

**Corte verificado:** 2026-12-29 08:40 UTC. [STATE-NOW](STATE-NOW.md) es la única fuente del estado global; este archivo conserva solo el punto de reentrada.

## Objetivo activo
Resolver los defectos P0/P1 pendientes y preparar aceptación Runtime sin activar efectos reales no autorizados. RELEASE permanece NO-GO.

## Baseline
- Rama: `main`; HEAD: `1cbbe60ce752a3d83c0f7c1974c05514a9986e44`.
- PR #2211 integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`.
- CI main HEAD: Backend quality gates SUCCESS (run `52483524166`); Markdown local links SUCCESS (run `52483524179`).
- PR #2176 abierta: head `acbc70593b5b685b86483206b084a1a966d35689`, base `d2245b9b9e305c946e9818a233304cff414f4db1`; Backend quality gates FAILURE (run `52483452690`), platform-guards SUCCESS (run `52483452860`). No integrar ni activar el cron hasta corregir, actualizar con main, repetir CI y contar con autorización específica para el efecto financiero programado.
- Branch protection: desactivada; issue #210 abierta.

## Decisiones que no deben reabrirse sin evidencia nueva
- Wix Editor clásico + Velo + JavaScript SDK V2.
- F1 visible/comercializable/pagada; F2 auxiliar no reservable por clientes, mismo recurso e inicio `F1.end + exposiciónDuracion`.
- Política depósito: 30% online para importes superiores a 100 EUR; configuración efectiva de Bookings no revalidada.
- TPV MVP: efectivo, tarjeta externa, Bizum, mixtos secuenciales, devoluciones en efectivo, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` único responsable del cierre Z; `HistoricoCierresZ` read-only.
- Caja de apertura 300 EUR es referencia; `CajaActual` última lectura 0; exige recuento físico antes de inicializar.
- Test Site `?rc=test-site` comparte CMS LIVE: no es sandbox de datos.
- SharePoint writer default-off; AEAT/Veri*Factu fuera del MVP y producción fiscal bloqueada.

## Trabajo consolidado
- PR #2204: generación de marcadores QA aislada en tooling.
- PR #2205: retirados objetos `__test__` del runtime.
- PR #2206: retirado `LOCAL_FIXTURE` del builder AEAT runtime; solo `TEST_EXTERNAL`.
- PR #2211: AGENTE development-first; mutaciones de código/documentos/datos sintéticos solo en entornos realmente aislados.
- Cinco embeds HTML contienen Avenir Light y mayúsculas; sincronización en Wix Editor y validación visual Runtime pendientes.

## Bloqueos de aceptación
- Runtime/E2E de reservas, roles, checkout, persistencia/read-back y conciliación TPV no aceptados.
- Configuración de depósitos Bookings no revalidada.
- Sincronización Git→Wix Editor no demostrada.
- Hardware TPV no validado.
- Branch protection desactivada.
- No se ejecutaron cobros reales, notificaciones, escrituras CMS/SharePoint, uploads Graph, jobs ni publicación en este corte.

## Siguiente acción
1. Diagnosticar y corregir el fallo Backend de PR #2176; actualizar la rama con main y repetir CI sobre el SHA final.
2. Continuar con el siguiente criterio P0/P1 independiente y pruebas offline focalizadas.
3. Preparar Runtime autenticado únicamente después de verificar entorno, identidad y contención de efectos externos.

**No reutilizar SHA, estados de PR, cifras ni bloqueos de handoffs anteriores. Revalidar en GitHub y STATE-NOW antes de actuar.**