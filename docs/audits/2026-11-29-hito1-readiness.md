# Auditoría de ejecución — Hito 1 Wix Preview

**Fecha:** 2026-11-29, 20:48 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de código evaluado:** `07e0f0c82a1990adc86afd18008804f2e4f7c162`  
**main actual tras integrar este informe:** `6ee361bcdf08e3514b53e7bf686fbd980fb74ae9`

## 1. GitHub y CI

- PR #732 está fusionado. Merge commit: `b2f037fdb4668d0fac3cfe000ea8ba44e47e1c79`.
- La comparación del merge commit con el HEAD actual de main muestra 5 commits posteriores y 0 commits por detrás. Los únicos archivos cambiados después del merge son documentación; las correcciones de #732 siguen en main.
- Workflow run: [Backend offline quality gates #46302732021](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46302732021).
- SHA probado: `07e0f0c82a1990adc86afd18008804f2e4f7c162`.
- Resultado: **SUCCESS**, 97 suites, 884 tests aprobados, 0 fallos. Las verificaciones SDK Wix y ESLint también finalizaron correctamente.
- Alcance: CI offline. No acredita compilación/deploy de Wix ni ejecución de WebMethods/CMS Runtime.
- Después del merge documental #733, el SHA de main `6ee361bcdf08e3514b53e7bf686fbd980fb74ae9` volvió a ejecutar CI: run [#46303305471](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303305471), **SUCCESS**, 97 suites / 884 tests / 0 fallos. Secret scanning run [#46303305494](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303305494): **SUCCESS**.

## 2. Wix site context

Lectura del contexto Wix: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Marian Madrid, Wix Editor clásico, Velo habilitado, Draft, EUR, Europe/Madrid.

## 3. BAD_USER_CODE

Revisado `src/backend/events.js` en main:
- 3.262 líneas y 139.997 caracteres.
- Ocho exports de handlers Bookings/eCommerce que coinciden con el contrato offline `events.backend-events.contract.test.mjs`.
- Cinco exports auxiliares internos y una reexportación de dos funciones de `backend/fiscalOrderData`.
- Tests `events.backend-events.contract.test.mjs`, `events.order-id-validation.contract.test.mjs` y `events.native-booking-sync.test.mjs` pasan en el CI actual.

No hay evidencia suficiente para identificar la causa de `BAD_USER_CODE`. La búsqueda de referencias confirma que helpers exportados se consumen desde `crons.js` y `bookingSaga.js`; no deben retirarse sin rediseñar esos contratos. La posible incompatibilidad de exports auxiliares en el módulo reservado `backend/events.js` sigue siendo solo una hipótesis, no una causa demostrada. Hace falta el detalle expandido de Wix Editor o una compilación del mismo código en su entorno.

## 4. Preview y autenticación

- El workflow `.github/workflows/wix-tpv-preview.yml` está configurado con modo predeterminado `read-only`.
- El workflow requiere `CLI_API_KEY` y `WIX_STORAGE_STATE_B64`. No es posible leer el contenido de GitHub Secrets desde esta integración; la existencia actual de `WIX_STORAGE_STATE_B64` no está confirmada.
- El perfil de navegador de Marian Madrid no declara sesión Wix autenticada. No se ha iniciado sesión, copiado cookies ni expuesto credenciales.
- La URL Preview facilitada anteriormente devolvió 404 sin sesión autenticada.
- No se ejecutó el workflow Preview; por tanto, no hay resultado `PASS_READ_ONLY`, ni handshake, ni estado de caja observado en esta ejecución.

## 5. Seguridad y no-mutación

No se ejecutaron writers TPV, no se crearon pedidos, no se abrieron/cerraron sesiones de caja, no se modificó CMS y no se publicó el sitio. El modo E2E con escrituras sigue condicionado a verificar Sandbox/Live y efectos de las colecciones nativas Wix Orders/Bookings.

## 6. Acciones necesarias para cerrar el Hito 1

1. Aportar el detalle expandido de `BAD_USER_CODE` desde Wix Editor.
2. Autorizar/conectar una sesión Wix en el navegador de configuración y generar el storage state local con el script existente `scripts/generate-wix-preview-storage-state.mjs`.
3. Guardar el contenido base64 como GitHub Actions Secret `WIX_STORAGE_STATE_B64`; no compartirlo por chat.
4. Confirmar una URL Preview HTTPS actual del sitio y lanzar `wix-tpv-preview.yml` con `mode=read-only`.
5. Revisar el informe anonimizado y correlacionar el código ejecutado por Wix con el SHA de GitHub.

**Conclusión:** avance parcial. GitHub/CI verificado; Wix Runtime no ejecutado por falta de una sesión autenticada disponible y detalle diagnóstico de `BAD_USER_CODE`.
