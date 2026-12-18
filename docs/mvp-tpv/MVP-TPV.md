# MVP TPV

Decisión del propietario confirmada: **opción D — ventas + caja + cierre Z**. Funciones restantes fuera del MVP; no borrar ni desactivar handlers/contratos hasta demostrar sustitución, consumidores y regresión.
Estado de entrega: **NO-GO**. El propietario autoriza tratar el CMS actual como aislado para QA y declara el sitio sin actividad comercial real. La ejecución Wix Runtime, publicación de la revisión candidata y storage state siguen fuera del acceso de esta sesión; no se afirma que esos pasos estén completados.
Base original de la rama: `main@7b159227306e3be6832da2b897505e8ca6a60b19`. HEAD de esta actualización: ver PR #1475.
TPV inspeccionado: 31 módulos runtime, 10.973 LOC físicas (10.159 code-bearing). ≤500 LOC exige −10.473 LOC (95,4%); no es limpieza de dead code.

## Alcance D

- **Dentro:** validar y registrar ventas; operaciones esenciales de caja; cierre Z y su reconciliación.
- **Fuera:** catálogo/stock propio cuando Wix Stores cubra el contrato; reembolsos avanzados; exportaciones no esenciales; auditoría/administración/migraciones específicas no requeridas por el flujo mínimo.
- **No se ha retirado código:** primero se debe mapear cada endpoint/efecto CMS del alcance excluido a consumidor, sustituto Wix y datos históricos. Mantener `events.js` y eventos Wix gestionados; RAW permanece deshabilitado por su gate independiente.
- **Presupuesto 500 LOC:** objetivo sujeto a inventario funcional y prueba de paridad; no prometerlo antes de medir el adaptador mínimo real.

## Gates de entrega

| Criterio | Estado comprobado |
|---|---|
| Wix Test Site read-only E2E + SHA read-back | BLOCKED — requiere Wix Editor, publicación de Test Site y storage state |
| Write E2E QA- aislado | READY TO RUN — propietario declara CMS aislado y autoriza pruebas sintéticas; falta ejecutar el workflow autenticado y verificar read-back |
| Backend QA- obligatorio | NO VERIFICADO; write gate no acreditado |
| Permissions nativos Member / no-Member | NO PASS; WebMethods inspeccionados declaran `Permissions.Anyone` y aplican control adicional en función |
| Idempotencia `_id` bajo concurrencia Runtime | OFFLINE/PERSISTENCE PARTIAL; Runtime no probado |
| Bridge `event.origin` validado en ambos extremos | PARTIAL; wrapper Wix no aporta origin autenticable acreditado |
| Backend ≤500 LOC | FAIL — 10.973 LOC de base |
| Un selector `WIX_TPV_E2E_MODE` | PARTIAL — selector + acknowledgements de seguridad |
| Onboarding ≤30 min | NOT VERIFIED |
| README ≤20 líneas/módulo | NOT VERIFIED |

## Envolvente operativa de pruebas autorizada por el propietario

- CMS actual considerado aislado para QA; sitio sin actividad comercial real.
- Identidad/cliente seguro para fixtures: **Nacho Ortega**; no usar clientes reales.
- Wix en modo Test/Sandbox; pasarela de pago desconectada y pagos solo mediante simulador. La configuración efectiva de Wix/PSP queda pendiente de read-back desde Dashboard/Runtime.
- Comunicaciones AEAT desconectadas en código: `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`. El puente Wix rechaza submit/poll/ConsultaLR antes de CMS/HTTP; API gateway rechaza enqueue; worker Render no arranca; `render.yaml` fija la variable a `false`.
- El despliegue efectivo de `render.yaml` y la detención de cualquier worker ya existente requieren aplicar el Blueprint/ajustes en Render; no se tiene acceso al Dashboard y no se afirma read-back remoto.
- AEAT/SIF queda fuera del MVP TPV; no se modifica `aeatSif.js` ni `aeatSoap.js`, ni se permite tráfico externo.

## Ejecución realizada en esta rama

- Consolidación reversible de locks: imports y exports preservados; ahorro neto 1 LOC; sin cambio de contrato.
- Documentación reducida a este archivo y backlog M365 separado.
- Desconexión AEAT en código: `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`; Wix bridge corta submit/poll/ConsultaLR antes de CMS/HTTP, la API rechaza enqueue y el worker Python falla antes de inicializar la cola. `render.yaml` fija la variable a `false`; el despliegue de Render no se ha podido verificar ni detener desde esta sesión.
- Workflow TPV actualizado a `WIX_TPV_ISOLATED_CMS_CONFIRMED`: registra la declaración del propietario de CMS aislado; no sustituye el read-back Runtime.
- El propietario declara Test/Sandbox, pasarela desconectada y simulador de pagos; la configuración efectiva de Wix/PSP queda pendiente de read-back.
- No se ejecutó ningún write, migración, cambio de permisos, publicación ni prueba fiscal.
- CI del HEAD `a2f9876`: AEAT XML validator/gateway tests PASS; Documentation quality PASS; Gitleaks PASS; Backend offline quality gates PASS. npm audit SKIPPED.

## Bloqueos externos reales para completar el MVP

1. Wix Owner/Admin debe publicar/sincronizar la revisión candidata en Test Site y confirmar el SHA/revisión guardada.
2. El operador debe habilitar el workflow E2E autenticado con `WIX_TPV_STORAGE_STATE_JSON` (sin compartir el secreto en chat) y ejecutar las pruebas con prefijo `QA-`.
3. Ejecutar read-only y write, registrar REALITY/FAILURES con evidencia y verificar read-back CMS; los datos de prueba se limitan a Nacho Ortega y fixtures sintéticos.
4. Confirmar roles Member/no-Member y el contrato de autorización nativa antes de ajustar Permissions.
5. Conservar AEAT/SIF y M365 RAW fuera del alcance TPV; `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true` y RELEASE NO-GO permanecen.

No se puede declarar sesión técnica cerrada como MVP entregado mientras falten los gates Runtime anteriores. La decisión D sí está cerrada; la entrega no.
