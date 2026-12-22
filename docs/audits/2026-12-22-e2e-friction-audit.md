# Auditoría de fricción E2E y gates — 2026-12-22

**Repositorio:** nachoortegazgz/marianmadridz  
**Baseline inspeccionada:** main @ dd8991cc3b773d261da623c5aec02bf79e27cf2d  
**Rama de corrección:** fix/runtime-e2e-friction-20261222  
**Alcance:** workflows Preview, runners Bookings/TPV, matriz Runtime, runbooks y contratos de seguridad.  
**Límite:** auditoría estática de GitHub. No se ejecutó Wix Runtime ni se alteraron datos/configuración del tenant.

## Resultado ejecutivo

Se encontró y corrigió un defecto real en la validación del secreto TPV de la batería read-only. También se corrigió una descripción operativa obsoleta que confundía Editor Preview con Test Site y atribuía un trigger push inexistente al workflow TPV.

No se han retirado controles de seguridad. Los bloqueos de escrituras Bookings/Wix Apps, notificaciones, CMS Sandbox, automatizaciones protegidas y efectos fiscales son dependencias reales del tenant, no fricción artificial.

## Hallazgos y acciones

### P1 — Guard de secreto mal expandido en la batería read-only

**Evidencia:** .github/workflows/wix-preview-readonly-battery.yml contenía la condición Bash con el signo $ escapado: \${WIX_TPV_STORAGE_STATE_JSON:-}.

**Causa:** el shell compara una cadena literal en lugar de evaluar la variable. La ausencia del secreto no produce el mensaje específico PREVIEW_RUNTIME_BLOCKED previsto; el fallo posterior aparece al parsear el estado de sesión. El flujo sigue fallando, pero con diagnóstico incorrecto y sin ejecutar el guard previsto.

**Corrección aplicada en esta rama:** eliminar el escape del signo $ y añadir una regresión unitaria que exige la expansión real y prohíbe la forma escapada.

**Criterio:** secreto ausente → guard explícito PREVIEW_RUNTIME_BLOCKED antes de materializar storage state; secreto presente → JSON validado y archivo temporal con permisos 0600.

**Verificación:** pendiente de CI sobre el SHA final de esta rama. No se afirma ejecución local ni Runtime.

### P1 — Runbook Runtime describe un workflow y un destino que ya no existen

**Evidencia:** tests/runtime/RUNTIME-TEST-PLAN.md describía wix-preview-sandbox-tpv.yml como push + workflow_dispatch, con destino ?rc=test-site y selector heredado de Test Site. El YAML actual solo declara workflow_dispatch y utiliza la URL exacta external_preview de Wix Editor.

**Impacto:** una persona puede esperar una ejecución automática que no ocurrirá o iniciar una prueba en el entorno equivocado.

**Corrección aplicada en esta rama:** sección 3 reescrita con los workflows vigentes, sus identidades, secretos, entornos, límites y secuencia eficiente. Se mantiene la historia de smoke público con sus SHA/run originales, identificándola como histórica.

**Criterio:** cada workflow documentado coincide con su trigger, runner, storage state, artefacto y alcance real.

### P2 — Solapamiento de Bookings read-only; no todos los flujos son redundantes

**Evidencia estática:**
- wix-preview-readonly-battery.yml ejecuta TPV autenticado y Bookings anónimo en jobs independientes.
- wix-booking-preview-readonly-runtime.yml ejecuta de forma aislada el mismo runner Bookings anónimo.
- wix-booking-preview-authenticated-readonly-runtime.yml usa el mismo runner con storage state Member QA.
- wix-booking-preview-runtime.yml es un workflow de escritura sintética separado con dos aprobaciones explícitas.

**Decisión:**
- Mantener la batería combinada como entrada normal de preflight.
- Mantener el workflow Bookings anónimo independiente como diagnóstico aislado: evita depender del secreto TPV y permite depurar rutas aunque el job TPV falle.
- Mantener el workflow autenticado porque cubre una identidad distinta; no equivale al acceso anónimo.
- Mantener el workflow de escritura separado; no incluirlo en la batería read-only ni automatizarlo.

**Fricción eliminada:** la guía ahora evita repetir el workflow anónimo si el artefacto equivalente de la batería ya es válido. No se borran workflows con consumidores o utilidad operativa demostrable.

### P2 — Gates del tenant que no deben relajarse

Los siguientes controles no son redundantes ni se pueden resolver solo editando GitHub:

1. Test Site comparte CMS con Published; no es destino de escritura QA aislado.
2. Editor Preview usa CMS Sandbox solo si el interruptor está activado; la lectura de Site Data Usage no demuestra el estado del toggle.
3. Wix App collections, incluidas Bookings, Orders y Payments, permanecen en LIVE desde Preview.
4. La auditoría conectada detectó automatizaciones Wix protegidas por Wix con disableStatusChange=true y no acreditó el enrutamiento de todas las notificaciones nativas de Bookings.
5. La conexión GitHub disponible no expone workflow_dispatch; la batería no puede lanzarse desde esta sesión.
6. CMS Draft maintenance (issue #1403) conserva pendiente la vinculación server-side inequívoca al Site ID y al estado de publicación.
7. No hay evidencia Runtime de roles Member/no-Staff, escrituras de reserva F1/F2, pagos, persistencia CMS ni conciliación E2E.

**Decisión:** no eliminar estas barreras. Para avanzar a escritura E2E se necesita un destino/identidad QA cuyo aislamiento de Wix Apps y notificaciones esté demostrado y autorización específica para la sesión. No convertir una atestación manual en una falsa prueba técnica.

### P3 — Validaciones que parecen repetidas pero tienen función distinta

- CI valida el código del SHA de PR; los workflows manuales validan también el SHA que el operador selecciona al despachar. Se conserva la validación de sintaxis/contratos en el workflow Runtime.
- Cada job GitHub Actions corre en un runner independiente; npm ci y la instalación del navegador no se comparten entre jobs. No se considera duplicación eliminable sin cambiar la topología.
- Los checks TPV, Bookings anónimo y Bookings autenticado cubren rutas/identidades diferentes. No consolidarlos en un único job secuencial porque aumentaría el acoplamiento y podría impedir evidencia parcial cuando un dominio falla.

## Secuencia recomendada

1. Ejecutar wix-preview-readonly-battery.yml: TPV autenticado y Bookings anónimo en paralelo.
2. Usar wix-booking-preview-readonly-runtime.yml solo si hace falta aislar el diagnóstico Bookings o si la batería no produjo su artefacto.
3. Ejecutar wix-booking-preview-authenticated-readonly-runtime.yml para evidencia Member QA.
4. Ejecutar el preflight TPV independiente solo si se necesita QA-001 Member/no-Staff y existe la sesión correspondiente.
5. No ejecutar wix-booking-preview-runtime.yml ni el modo e2e TPV mientras Wix Apps puedan escribir en LIVE o la contención de efectos externos no esté demostrada.

## Archivos cambiados en esta intervención

- .github/workflows/wix-preview-readonly-battery.yml — corrección de expansión Bash del secreto.
- tests/unit/wix-preview-readonly-battery-url.test.mjs — regresión del guard.
- tests/runtime/RUNTIME-TEST-PLAN.md — reconciliación de triggers, entornos y secuencia.

No se modificaron código de negocio, permisos, secretos, datos Wix/SharePoint, automatizaciones, jobs productivos, pagos, notificaciones, AEAT ni workflows de escritura.

## Estado de verificación

- Baseline y contratos inspeccionados: PASS estático.
- Corrección de YAML y test: implementados en rama; CI pendiente sobre SHA final.
- Runtime UI / Wix Preview: NOT RUN.
- Escrituras CMS/Bookings/TPV: NOT RUN.
- Release: NO-GO sin cambios.

