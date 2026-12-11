# Auditoría profunda del estado y gates Runtime — 2026-12-11

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main auditado:** `3ea2341ac57657e17bd404ed6438be2ff0df0635`  
**Base inicial histórica:** `c30fd8503f7c00d5344b58ca0f8c449653859b74` (2026-12-01)  
**Resultado global:** **NO-GO Runtime/comercial**. CI offline verde; Runtime Wix no acreditado.

## 1. Estado de repositorio y evolución

- GitHub confirma `main` en `3ea2341ac57657e17bd404ed6438be2ff0df0635`.
- Pull requests abiertas: 0.
- Comparación GitHub `c30fd85...3ea2341`: 741 commits ahead, 0 behind. La API de comparación devuelve como máximo 300 archivos; no se interpreta el límite como inventario completo del cambio histórico.
- PR #1132 y #1134 están integradas en main. PR #1052 fue cerrada sin merge; su código duplicado/conflictivo no se incorporó.
- Main incluye el checkpoint funcional de código `575edc8f9846cdebe60f7d19723961b94465fd2a` y cambios posteriores de auditoría, workflows y documentación. Merge GitHub no sincroniza código Velo en Wix.

## 2. Gates críticos (ordenados por impacto)

### P0 — Wix no acredita un Runtime publicado operativo

**[Verificado en Wix GetSiteContext]** El sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` figura como **Draft**, Editor Clásico, Velo habilitado. Última actualización indicada por Wix: 2026-12-09 16:28.

**[Ejecutado en web pública]** Run [48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483), SHA `d393df8b68f9faff8893121050e1141c8cc09e2e`:
- Playwright y Microsoft Edge arrancaron correctamente.
- Guardas anónimo/read-only superadas.
- `https://www.marianmadrid.es/` devolvió HTTP 404.
- Resultado `FAIL_SITE_SMOKE`; una navegación fallida; una página; cero errores JS; cero errores de recursos; cero widgets Bookings detectados.
- Cero escrituras de negocio.

**Causa:** el 404 es compatible con que el sitio no esté publicado, dado el estado Draft. Esta relación es una hipótesis fuerte, no una causa demostrada. No se ha comprobado si el problema concreto es publicación, asociación del dominio, DNS, redirección o configuración del sitio. No afirmar que DNS esté mal ni modificarlo.

### P0 — Wix Preview/Sandbox E2E no ejecutado

- `.github/workflows/wix-preview-sandbox-tpv.yml` está diseñado para `workflow_dispatch`, requiere URL Preview y secreto privado `WIX_TPV_STORAGE_STATE_JSON`, y fija modo `read-only`.
- En el SHA actual existe un run [48868602498](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868602498) con evento reportado como `push`, conclusión `failure` y **cero jobs**. No abrió navegador ni llegó a la validación del secreto. No es una prueba funcional fallida ni un Preview Runtime.
- La integración GitHub disponible no expone una operación de dispatch. No se ha podido iniciar el workflow manual desde esta sesión.
- Por tanto no existe evidencia Runtime de TPV autenticado, bridge HTML, WebMethods, Caja ni catálogo en Sandbox.

### P1 — SHA de código Velo no acreditado en Wix

El SHA de GitHub no acredita qué versión está cargada en el Editor/Preview. No se ejecutó despliegue ni sincronización CLI. Antes de aceptar E2E debe identificarse el commit/versión cargada en Wix.

### P1 — Dominio y publicación requieren verificación en Dashboard

La integración actual no expone una API key de cuenta para List Connected Domains. La causa del 404 no puede determinarse por la lectura disponible. Se requiere inspección del propietario en Wix Dashboard, sin cambiar DNS ni publicar desde esta automatización.

### P1 — Flujos funcionales no acreditados en Runtime

No hay evidencia Runtime de:
- simple y dual Bookings F1 + gap + F2, reprogramación y compensación;
- sesión TPV, proyección CajaActual, cobros, pagos mixtos, devoluciones o Ticket Z;
- persistencia CMS y consistencia de ledger;
- notificaciones/automatizaciones aisladas durante E2E.

Los tests offline no sustituyen estas comprobaciones.

### P1 — Deuda funcional ya documentada, aún separada

- Puerto del pago de reservas hacia TPV v3.
- Coexistencia de caja legacy y TPV v3; debe mantenerse una sola autoridad operativa al cerrar esa migración.
- SharePoint Capa 3: integración de exportación y ACL real no se valida con tests offline.
- Fiscalidad/Veri*Factu permanece separada: `TEST_EXTERNAL` exclusivamente; `PRODUCTION` bloqueado.

## 3. Auditoría de código realizada en esta intervención

**[Verificado en código, SHA main]** Inspección dirigida de:
- `src/backend/booking/bookingSaga.js`, `bookingCore.js`;
- `src/backend/tpv/tpvContext.js`, `tpvOperatorContext.js`, `tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvVentas.web.js`;
- `src/backend/security.js`;
- `src/public/tpvPageController.js`, `widgetBridge.js`, `#htmlTPV.txt`;
- `src/pages/TPV.yl5th.js`;
- contratos de bootstrap TPV, handshake y runners Runtime.

No se encontró, en este muestreo, un archivo operativo que pueda borrarse con seguridad: los helpers de roles legacy de `security.js` coexisten con las funciones de identidad y deben rastrearse por consumidores antes de retirarlos; los archivos de páginas Wix con contenido repetido pueden ser stubs/aliases del Editor y no deben eliminarse solo por SHA compartido. No se ha borrado código de negocio por conjetura.

Se confirma el diseño de seguridad de TPV revisado: los WebMethods usan `Permissions.Anyone` y guardia de identidad activa USER/MEMBER en servidor; el acceso de página/roles se delega a la visibilidad nativa de Wix Members. El mapeo de MapaStaff en `tpvOperatorContext.js` es metadata opcional, no autorización. Esta revisión estática no acredita permisos efectivos en el sitio Wix.

## 4. CI real en el HEAD actual

Commit `3ea2341ac57657e17bd404ed6438be2ff0df0635`:

- Backend offline quality gates: SUCCESS, [run 48868605290](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868605290).
  - Layer 1: 52 suites, 655 pass, 0 fail.
  - Layer 2: 27 suites, 308 pass, 0 fail.
  - Suite completa: 143 suites, 1.261 pass, 0 fail.
  - Verificadores SDK y ESLint: SUCCESS.
- Secret scanning/Gitleaks: SUCCESS, [run 48868605269](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868605269).
- Published Site Runtime: FAILURE por HTTP 404, run [48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483).
- Preview Sandbox E2E: NOT RUN; run [48868602498](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868602498) sin jobs.

## 5. Limpieza y decisión de no borrar

- PR #1052 permanece cerrada sin merge; no introducir duplicados de snapshot, XML, outbox ni cliente XAdES no validado.
- No hay PR abiertas en main.
- No se ha encontrado código muerto demostrable en el muestreo operativo. La retirada de helpers legacy exige búsqueda completa de referencias y pruebas de regresión; la eliminación por similitud o duplicidad aparente sería arriesgada.
- No se ha cambiado lógica fiscal, permisos, datos CMS, secretos, dominio, pasarela ni publicación.
- No se han ejecutado reservas, ventas, cobros, reembolsos, sesión de caja ni Cierre Z.

## 6. Siguiente secuencia segura

1. Propietario verifica en Wix Dashboard que el sitio está publicado y que `www.marianmadrid.es` está conectado al sitio correcto; comprobar apex y www por separado. No se publica ni modifica DNS automáticamente.
2. Obtener URL exacta del botón Preview de Wix Editor y verificar que el secreto privado de sesión QA existe en GitHub Actions, sin mostrarlo ni registrarlo.
3. Ejecutar manualmente `Wix Preview Sandbox — authenticated TPV read-only`. Exigir jobs reales, Playwright, reporte y cero WebMethods de escritura.
4. Acreditar el SHA Velo cargado en Preview.
5. Solo después, planificar pruebas sintéticas con automatizaciones/notificaciones aisladas y limpieza verificable.

## 7. Etiquetas de certeza

- **[Verificado en código]**: fuente inspeccionada en SHA indicado.
- **[Ejecutado en CI/offline]**: ejecución de GitHub Actions con run y salida.
- **[Ejecutado en web pública]**: Playwright contra URL pública, modo anónimo/read-only.
- **[Ejecutado en Wix Runtime]**: requiere ejecución real en Editor Preview/Wix con evidencia de sesión, respuesta y read-back.
- **[No comprobado]**: no hay evidencia suficiente.

**Conclusión:** CI offline está verde. El sitio publicado no supera el smoke (404) y el TPV autenticado Preview no se ha ejecutado. No es posible declarar superados los tests online sin publicación/Preview real y SHA sincronizado. Release comercial y fiscal: **NO-GO**.
