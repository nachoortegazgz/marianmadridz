# AEAT — Fase 3: gateway, worker e integración Wix TEST_EXTERNAL

**Corte:** 2026-12-11  
**Integración en main:** PR [#1074](https://github.com/nachoortegazgz/marianmadridz/pull/1074), squash commit `c93d65c5983554918e48a14094cae5e187d6aec2` (rama de origen `feat/aeat-phase3-gateway-worker`)  
**Base observada:** `main` en `23311cf523fadd953ff7d604aeeae3e81ba5cde2`  
**Entorno permitido:** `TEST_EXTERNAL`  
**Estado:** código de transporte e integración Wix integrado en main; Render/Runtime/AEAT externo pendientes; NO-GO fiscal.

## Separación de responsabilidades tras ADR #1076

Este gateway es exclusivamente el canal SIF/VERI*FACTU Wix → AEAT `TEST_EXTERNAL`. No implementa ni sustituye la Capa 3 de captura fuente Wix → SharePoint. No exporta eventos raw, documentos originales de procesos ni derivados de gestoría. Render conserva una cola técnica cifrada; Wix conserva el ledger y la outbox fiscal autoritativos. El ADR raw-source y su plan de acción gobiernan la integración SharePoint de forma independiente.

## Implementado en código

- API FastAPI con HMAC-SHA256, timestamp, nonce anti-replay persistido y comparación constante de firma.
- Validación del fragmento XML fiscal exacto que persiste el ledger Wix (`RegistroAlta` o `RegistroAnulacion`) con el bundle XSD fijado.
- El worker envuelve el fragmento en `RegFactuSistemaFacturacion`, construye `ObligadoEmision` desde el snapshot Wix (nombre/NIF del obligado), valida coincidencia de NIF y, en altas, nombre del emisor contra el XML. Para anulaciones no confunde el nombre del productor del SIF con el del obligado. Valida el sobre completo contra `SuministroLR.xsd` antes del envío.
- Persistencia de trabajos técnicos en Postgres y cifrado Fernet del XML y del XML original utilizado para ConsultaLR.
- Cola durable con `FOR UPDATE SKIP LOCKED`, lease, pacing global de 60 segundos y recuperación conservadora a `OUTCOME_UNKNOWN`.
- Worker SOAP 1.1 con TLS 1.2+, certificado cliente PEM desde secret files y endpoint TEST fijo. Si el certificado falta o no puede cargarse, el worker permanece en espera sin reclamar trabajos ni enviar nada.
- Parser de respuesta de remisión XSD; mapeo de Correcto/ParcialmenteCorrecto/Incorrecto.
- ConsultaLR: petición XSD, respuesta XSD, correlación con XML original por NIF, número y fecha. El período de imputación usa `FechaOperacion` del snapshot si existe y, en su defecto, `FechaExpedicionFactura`, conforme al diseño AEAT. Hash obligatorio cuando el XML original contiene huella. El XSD de ConsultaLR solo permite `Correcto`, `AceptadoConErrores` y `Anulado`; `Incorrecto` pertenece a la respuesta de remisión, no al estado de una consulta. `SinDatos` queda en revisión manual, sin reenvío automático. El hash del registro de anulación no se compara con el hash del alta consultada.
- Nunca se reenvía automáticamente un resultado incierto. `SinDatos` no habilita reenvío automático.
- Wix bridge en `src/backend/aeatGatewayBridge.js` y WebMethods en `src/backend/aeatGatewayBridge.web.js`; usa Secrets Manager centralizado, firma HMAC y transiciones append-only de la outbox.
- Función interna `syncAeatFiscalGatewayInternal` con lotes separados para envío, polling y ConsultaLR. El cron queda deliberadamente desactivado hasta provisionar y verificar las colecciones CMS requeridas.
- Política CMS actualizada: un `TERMINAL_ERROR` solo puede pasar a `DELIVERED` si la outbox queda simultáneamente `CONSULTED`; sin reconciliación, la transición se rechaza.

## Bloqueo Wix CMS verificado

La consulta de solo lectura a Wix Data Collections API devolvió 42 colecciones y no incluyó `AeatFiscalLedger` ni `AeatFiscalOutbox`. Por ello, el writer fiscal y el puente no pueden operar en el sitio actual. El contrato de campos, índices y permisos está documentado en `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`. No se ha creado ni modificado ninguna colección CMS.

## Infraestructura Render definida

- `render.yaml`: Postgres privado en Frankfurt, API web y worker independientes en Frankfurt.
- API y worker comparten `DATABASE_URL` y secreto de cifrado; HMAC solo en API. Certificado y clave PEM solo en Secret Files del worker.
- Auto-deploy desactivado. No se reutiliza el servicio `nacho-prueba-repository`.
- Se creó el objeto Blueprint `exs-dcdqnqmk1f9s739jn5h0` con `autoSync=false`. La planificación inicial falló con `need_payment_info` en los tres recursos (Postgres, API y worker). No se han creado recursos ni aceptado costes.

## Verificación y límites

- CI Python HEAD `c777a389a11f2ec4ebda7a815c2724e26e152d5c`: run [48744055279](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055279) SUCCESS; 12 tests del validador + 20 tests del gateway, 6 XSD compilados, 2 operaciones WSDL y compilación Python SUCCESS.
- CI backend HEAD: run [48744055189](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055189) SUCCESS; Layer 1 52 suites/640 PASS/0 FAIL; Layer 2 26 suites/289 PASS/0 FAIL; total 139 suites/1.219 PASS/0 FAIL.
- Gitleaks PR HEAD: run [48744061017](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061017) SUCCESS; salida `No leaks detected`. Los runs PR de Python y Backend [48744061020](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061020) y [48744061254](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061254) también SUCCESS.
- La suite local anterior no sustituye la CI del HEAD ni acredita Runtime.
- Post-merge: Gitleaks run [48745277250](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277250) SUCCESS; Backend offline quality gates run [48745277344](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277344) SUCCESS: Layer 1 52 suites/640 PASS/0 FAIL; Layer 2 26 suites/289 PASS/0 FAIL; total 139 suites/1.219 PASS/0 FAIL.
- No se ha conectado un certificado de pruebas real ni se ha probado mTLS.
- No se ha ejecutado Wix Runtime/Preview ni se ha sincronizado el nuevo código con Wix. El job de cron no está incluido en `jobs.config` hasta que se provisionen las colecciones.
- No se ha escrito CMS Live, publicado Wix ni llamado a AEAT TEST_EXTERNAL.
- Las credenciales Wix requeridas son `MM_AEAT_GATEWAY_URL` y `MM_AEAT_GATEWAY_HMAC_SECRET`; deben configurarse después de que Render entregue la URL y el secreto generado.
- PRODUCTION no está implementado como opción y permanece bloqueado.

## Estado

Fase 3 está integrada en `main`, pero no operativa hasta provisionar las colecciones Wix, completar facturación y aprobar el Blueprint Render, cargar el certificado de pruebas, configurar los dos secretos Wix y superar Runtime/AEAT TEST_EXTERNAL. No declarar GO fiscal antes de esas pruebas.


---

## Cierre de integración — 2026-12-11 09:37 CET

PR [#1074](https://github.com/nachoortegazgz/marianmadridz/pull/1074) está MERGED en `main` mediante squash commit `c93d65c5983554918e48a14094cae5e187d6aec2`. La actualización documental #1079 también está integrada. El HEAD de `main` antes del cierre documental era `18d3af057cd856010179bc6c4045033e5976dff0` (incluye #1081, que endurece Capa 3 SharePoint; no altera el gateway AEAT). Tras la PR documental #1082, el HEAD actual es `5f4706a03d679c53fca071c2cabb59544971204e`.

El software de Fase 3 está integrado y tiene CI pre-merge y post-merge SUCCESS documentada. **No equivale a operación externa**: siguen pendientes las dos colecciones CMS, infraestructura Render (el Blueprint falló por `need_payment_info`), certificado/Secret Files, secretos Wix, sincronización/Runtime, mTLS real y prueba AEAT TEST_EXTERNAL.

No provisionar CMS ni Render, no aceptar costes ni configurar certificados/secrets desde esta rama. Mantener `PRODUCTION` bloqueado. Resultado: **código Fase 3 integrado; operación NO-GO**.
