# FASE A — automatización de verificación y certificación Runtime

**Baseline:** `main@90604f091d0aa189fa4282a7cdd3e1fa8894ecfb` (base de esta micro-PR).  
**Objetivo:** convertir las comprobaciones automatizables en contratos CI y dejar pasos Runtime inequívocos.  
**Release:** NO-GO hasta obtener evidencia Wix Runtime y SharePoint real.

## 1. SharePoint Graph: qué demuestra CI

El repositorio ya contenía:
- `sharePointPreflight.test.mjs`: OAuth app-only sintético, validación de claims `Sites.Selected`, destino canónico y GET de Graph mockeado.
- `sharePointGraph.offline.integration.test.mjs`: transporte canónico, PUT create-only, conflicto 409/412, GET de contenido y comparación SHA-256 con Graph mockeado.
- `sharePointCanary.test.mjs`: contrato del canario, pero el adaptador de subida estaba sustituido por un stub.

Esta micro-PR amplía la integración offline para ejecutar `runSharePointLibraryCanary` contra el writer canónico real con transporte Graph mockeado. Verifica carpeta mensual `08_Documentos/2027/01`, nombre `PRUEBA-*.json`, PUT create-only, read-back y SHA-256. No usa credenciales de tenant, no contacta Microsoft Graph real y no modifica SharePoint.

Por tanto, CI acredita el contrato de transporte y sus fallos; **no** acredita credenciales app-only vigentes, grant `Sites.Selected`, ACL efectiva, despliegue Wix, cron tenant ni archivo real.

### Ejecución Runtime obligatoria

En Wix Editor Classic → Velo, sincronizar primero el código aprobado en Draft/Preview. No publicar producción.

Como administrador Marian Manager, ejecutar:

```js
import { runSharePointAppOnlyPreflight } from "backend/exports/sharePointPreflight.web";

const preflight = await runSharePointAppOnlyPreflight();
console.log({
  ok: preflight.ok,
  status: preflight.status,
  errorCode: preflight.errorCode,
  configured: preflight.configured,
  identityValid: preflight.identityValid,
  reachable: preflight.reachable
});
```

PASS esperado: `ok=true`, `status="OK"`, `configured=true`, `identityValid=true`, `reachable=true`. No registrar tokens, secretos ni claims completos.

Después, en la misma sesión de administrador:

```js
import { runSharePointLibraryCanaryE2E } from "backend/exports/sharePointPreflight.web";

const canary = await runSharePointLibraryCanaryE2E({
  canaryId: "PRUEBA-E2E-202701-001"
});
console.log(canary);
```

PASS esperado: `status="SUCCESS"`, ruta terminada en `/08_Documentos/2027/01`, checksum hexadecimal de 64 caracteres, `generalSyncDispatched=false` y `cronDispatchPerformed=false`. Verificar en la biblioteca `MarianMadrid_RegistroFiscal` el archivo exacto `PRUEBA-E2E-202701-001.json`, marcador `PRUEBA` y SHA-256 de los bytes descargados igual a `contentChecksum`. No repetir con el mismo ID salvo que se quiera probar deliberadamente la ruta idempotente 409/read-back. No borrar mediante comodines.

El canario es una escritura sintética única y explícita, separada del runner general. El preflight es read-only salvo el POST de OAuth a Entra.

## 2. Privacidad de Wix Members

El contrato backend comprueba que `getBookingMemberProfile`:
- exige `Permissions.SiteMember`;
- obtiene la identidad exclusivamente de la sesión Wix actual;
- no acepta identidad desde el navegador;
- devuelve únicamente `firstName`, `lastName`, `email` y `phone` del propio miembro;
- no devuelve `custom.alergias-med`, `custom.correo-electronico`, `custom.checkinid`, domicilio, nacimiento ni otros campos sensibles.

También se inspeccionan los WebMethods públicos de `citasManager.web.js` para impedir que se conviertan en una vía de exposición de perfiles.

**Limitación nativa:** Wix reportó `Members/FullData` y `Members/PublicData` con `read=ANYONE`. Ese permiso de colección no demuestra por sí solo que cada campo privado sea devuelto ni que Wix aplique redacción por campo en todas las rutas. Tampoco se debe asumir que la etiqueta PRIVATE impide toda lectura anónima si el consumidor consulta la colección nativa directamente. El test de contrato de backend no certifica el comportamiento interno de Wix Data.

### Runtime pendiente de #2254

En Draft/Preview, usar dos contextos de navegador limpios:
1. Visitante anónimo sin cookies ni storage state.
2. Miembro QA autenticado con cuenta de prueba y consentimiento operativo.

Para cada contexto, ejecutar una prueba controlada de lectura de perfil a través de la superficie pública que realmente utilice el sitio y verificar que:
- anónimo: el WebMethod `getBookingMemberProfile` no devuelve perfil y Wix rechaza la invocación por falta de sesión;
- autenticado: solo devuelve los cuatro campos permitidos del propio miembro;
- nunca aparecen en respuesta, DOM, red o logs los campos `custom.alergias-med`, `custom.correo-electronico`, `custom.checkinid`, address, birthdate u otros datos privados.

No consultar ni registrar valores personales. Si se prueba directamente la colección nativa, usar exclusivamente un registro sintético `PRUEBA`, limitar la salida a nombres de claves y descartar el objeto en memoria. Si el navegador anónimo puede recuperar campos privados desde `Members/FullData`, registrar FAIL P0 y detener la certificación; no intentar ocultarlo solo en la UI. La solución requiere retirar esos campos de la superficie de perfil público o almacenar datos sensibles en colección propia con ACL restringida, no ampliar permisos.

## 3. GitHub main ruleset

`scripts/github-main-ruleset.sh` verifica el ruleset `Marian Madrid main required quality checks` y, con `--apply`, lo crea/actualiza. Los nombres de contexto son los nombres reales de los check runs observados en GitHub: `Backend quality gates`, `platform-guards` y `Markdown local links`. Exigir checks estrictos y regla `non_fast_forward` bloquea merge sin checks y force-push.

Ejecutar desde terminal con GitHub CLI autenticado como owner/admin:

```bash
gh auth login
gh auth status
gh repo view nachoortegazgz/marianmadridz
bash scripts/github-main-ruleset.sh --check
bash scripts/github-main-ruleset.sh --apply
bash scripts/github-main-ruleset.sh --check
```

El token necesita permiso de administración de rulesets (API repository rulesets write). Si la llamada devuelve HTTP 403, ejecutar exactamente los mismos comandos desde terminal autenticada como owner/admin con permiso de administración del repositorio. No usar un PAT de CI ni exponer el token. Si el owner también recibe 403, revisar políticas de organización/enterprise y conceder el permiso mínimo de administración.

## 4. Automatizaciones y aislamiento de eventos

Los eventos Wix Velo en `src/backend/events.js` son handlers nativos de Bookings/eCommerce, no definiciones de Wix Automations. No se debe ejecutar una batería E2E que cree pedidos, pagos, reservas o reembolsos contra un tenant con automatizaciones de cliente activas. La suite offline solo invoca handlers con adaptadores controlados y no dispara eventos Wix.

La comprobación contractual añadida bloquea la introducción de llamadas directas de email o dispatch de automatizaciones en `events.js`; las alertas operativas internas existentes siguen siendo distintas de notificaciones a clientes. Las siete automatizaciones preinstaladas con `disableStatusChange=true` no se pueden apagar desde la API actual y deben permanecer fuera de los escenarios E2E que puedan dispararlas.

## 5. Gates e invariantes

- AEAT permanece en `TEST_EXTERNAL`; `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`.
- SharePoint general sigue habilitado; no reintroducir latch global.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- No ejecutar cobros/capturas, devoluciones, notificaciones, cron productivo ni remisiones AEAT en CI.
- Un PASS offline no equivale a Runtime PASS.
