# Published-site read-only smoke — Marian Madrid

**Estado:** procedimiento vigente desde 2026-12-07.  
**Sitio QA:** `https://www.marianmadrid.es` · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`.  
**Workflow:** `.github/workflows/wix-published-site-runtime.yml`.  
**Runner:** `scripts/wix-runtime-site-smoke.mjs`.

## 1. Política de ejecución

- El comando CLI `wix preview` y el antiguo controlador PTY no son gates vigentes. No ejecutar `wix preview` ni `wix publish` como prueba. Esto no significa que se hayan retirado todos los workflows manuales de Preview: TPV y reservas tienen workflows `workflow_dispatch` separados, con sus propios destinos, secretos y guardas. Su existencia no equivale a ejecución ni a GO.
- Los pull requests ejecutan exclusivamente gates offline: instalación bloqueada, Layer 1, Layer 2, suite completa, verificadores SDK y ESLint. `npm audit` online se omite en eventos `pull_request`.
- El smoke del sitio publicado no tiene triggers automáticos; se ejecuta solo por `workflow_dispatch`, con estado esperado explícito (`draft` por defecto).
- El smoke es público y exclusivamente read-only. No utiliza sesión autenticada ni storage state.
- Ningún resultado de este smoke acredita reservas, cobros, devoluciones, permisos de WebMethods, escritura CMS, conciliación o cierre Z.

## 2. Contrato del runner

Variables:
- `WIX_RUNTIME_URL=https://www.marianmadrid.es`
- `WIX_TPV_E2E_MODE=read-only`
- `PLAYWRIGHT_MODULE_ROOT`: ruta de módulos Playwright instalada por el workflow.

Validaciones obligatorias:
- HTTPS y host exacto `marianmadrid.es` o `www.marianmadrid.es`.
- Puerto estándar, ruta raíz, sin credenciales, query ni fragment.
- Sin `WIX_PREVIEW_URL`, sin `WIX_STORAGE_STATE_PATH`, sin login y sin cookies.
- Enlaces internos limitados a los dos hosts permitidos; el alias apex/www se normaliza al origen activo.
- Se eliminan parámetros sensibles y se excluyen rutas operativas como TPV, checkout, pago, devolución, cancelación y borrado.
- No se bloquean service workers ni se intercepta globalmente la red; el crawler debe observar el sitio publicado normal.
- El runner espera `load` y contenido DOM visible. Un fallo de navegación, redirección externa o ausencia de renderizado queda registrado como fallo.

## 3. Ejecución offline en PR

En el checkout del SHA candidato:
```bash
npm ci --ignore-scripts --include=dev --no-audit --no-fund
npm run test:layer1
npm run test:layer2
npm test
npm run verify:wix-ecom-cart-v2
npm run verify:wix-ecom-order-transactions
npm run verify:wix-tpv-native-sdk
npm run lint
```

La salida debe registrarse con el SHA exacto. No atribuir PASS al Runtime publicado a partir de estas pruebas.

## 4. Ejecución del smoke publicado

El workflow `wix-published-site-runtime.yml` define URL y modo de solo lectura. No añadir triggers `pull_request`, secretos de autenticación, CLI API key, storage state ni pasos de publicación.

Artefacto: `wix-runtime-site-smoke-report.json`. El informe identifica `runtimeTarget=PUBLISHED_SITE_READ_ONLY`, páginas visitadas, fallos de navegación, recursos y resultados de widgets. Revisar errores y rutas; no inferir aceptación de flujos protegidos por autenticación.

## 5. Alcance y límites

Este smoke valida disponibilidad y renderizado de rutas públicas, navegación interna segura y carga del contenido. No valida:
- montaje autenticado del HTML Component TPV;
- invocación de WebMethods Velo;
- permisos de miembros/colaboradores;
- Bookings V2, reservas duales o gap;
- órdenes, pagos, reembolsos o PSP;
- persistencia CMS ni read-back de writers;
- SharePoint, AEAT/Veri*Factu, hardware o arqueo X/Z.

Para TPV autenticado existe el runner `scripts/wix-published-site-tpv-e2e.mjs`, con modo `read-only` por defecto y modos de escritura protegidos por flags explícitos. Su procedimiento está en [PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md). No existe workflow automático ni trigger PR para ese runner; no se ha ejecutado en Runtime. Los restantes ámbitos requieren tests offline específicos y pruebas operativas separadas con controles y read-back. El smoke público no sustituye esos gates.


## 6. Estado de publicación: DRAFT (actualización 2026-12-25)

El sitio fue retirado de publicación mediante Wix Site Publish State API. La respuesta de mutación fue `published=false`; la lectura posterior de contexto devolvió una etiqueta contradictoria `Published`, por lo que la confirmación externa sigue pendiente.

- El workflow `wix-published-site-runtime.yml` usa `expected_site_state=draft` por defecto.
- En `draft`, el workflow no instala navegador ni solicita el dominio público; termina como `SKIPPED_SITE_DRAFT`. No es un PASS funcional ni una prueba de indisponibilidad HTTP.
- Para un smoke público futuro, el operador debe seleccionar explícitamente `expected_site_state=published` después de confirmar que Wix vuelve a publicar el sitio.
- La validación funcional mientras está en borrador debe ejecutarse desde el Wix Editor Preview autenticado, usando sus URLs canónicas y credenciales de QA autorizadas. No se debe sustituir la URL de Preview por el dominio público ni añadir `rc=test-site` como supuesto aislamiento.
- El flujo actual de reservas `wix-booking-preview-readonly-runtime.yml` usa `www.marianmadrid.es/?rc=test-site`; por tanto, no es un test de Editor Draft Preview y queda bloqueado mientras el dominio público esté sin publicar.
- El workflow TPV de Preview con `WIX_TPV_TARGET=preview` y URL `external_preview/document/...` sigue siendo el destino correcto para comprobaciones TPV autenticadas de solo lectura, sujeto a secret de sesión y acceso real.

**Criterio:** nunca marcar PASS de Runtime porque un test se haya omitido. Separar `SKIPPED_SITE_DRAFT`, pruebas offline, Wix Editor Preview y smoke de sitio publicado.
