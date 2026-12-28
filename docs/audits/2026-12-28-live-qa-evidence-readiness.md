# Auditoría — evidencia SharePoint y preparación Runtime (2026-12-28)

**Baseline inspeccionado:** `main@b7771c938ae9011e0d55acc1641df06fd1037e86`; después se integró PR #1991, documental, en `main@9659ade53eae49beda2f55ded26277dbf753f47a`. El SHA de código funcional permanece `a9f969a4f0109f1894d9b54c4b0ecea28aacf028`. No hay PR abiertas en el baseline inspeccionado y hay 32 issues abiertas. Checks del SHA de código/documentación: Backend quality gates SUCCESS, Markdown local links SUCCESS y Documentation quality run `52288267418` SUCCESS. Esto acredita CI GitHub, no Runtime Wix.

## Revalidación física SharePoint (Graph delegado, GET-only)

- Sitio: `MarianMadridCumplimiento`; site ID `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca canónica: `MarianMadrid_RegistroFiscal`; Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Existen `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12` y `.../Ejecuciones/2026/12`. No se crearon carpetas.
- En `QA_Annotations/2026/12` existe el canario previo `MM-GRAPH-CANARY-20261228-01.json`, item `01KPIOMP5KMF4ZR5R4DFEZACFPQ7PMQ7IQ`. El fetch devuelve el marcador `PRUEBA`, finalidad sintética y `writer: ChatGPT connector via Microsoft Graph`; el contenido leído coincide con el contenido del artefacto. El archivo fue creado previamente el 2026-12-28 06:44 UTC. Esta revalidación fue GET-only: no creó, modificó ni borró el canario.
- ACL observada en la carpeta y el archivo: Propietarios=owner, Integrantes=read, Admin Marian Madrid=write, Marian Madrid=write. No se muestra un principal de aplicación en esas entradas. Esta observación delegada no demuestra ni descarta el grant app-only `Sites.Selected` a nivel de sitio.
- La conexión delegada y el canario anterior prueban solo acceso Graph delegado y lectura posterior del archivo; **no** prueban el writer app-only de Wix, el WebMethod Velo, el grant app-only ni el read-back binario/hash desde Wix.

## Campaña Wix Runtime y TPV

- GetSiteContext confirma sitio Published, Editor clásico, Velo enabled, EUR y Europe/Madrid.
- Las herramientas disponibles permiten leer contexto/API Wix, pero no invocar directamente WebMethods Velo del Editor clásico. No se verificó `WIX_TPV_STORAGE_STATE_JSON`, ni sincronización del SHA al Editor/Preview.
- `QAE2ESimulaciones` no existe en Wix LIVE; no recrear colección ni writer QA.
- No se ejecutó E2E autenticado, no se creó nueva anotación en esta intervención, y no hubo escrituras CMS, Bookings, TPV, Orders, Payments, caja, SharePoint desde Wix, automatizaciones, notificaciones ni AEAT.
- No usar `?rc=test-site` como aislamiento: CMS propio LIVE es compartido y los efectos Wix Apps no quedan aislados por ese query param.

## Estado de incidencias

- #525: serialización/CAS de CajaActual implementada en código por PR #528 y reconciliación legacy por #1958; aceptación Runtime de concurrencia/read-back/recuperación pendiente.
- #1918: clasificación de tender integrada por #1959 y recuperación durable de intent por #1962; Runtime read-after-write/retry y conciliación siguen pendientes.
- #291: retirada condicional de ControlOperativo integrada por #1972; Runtime CMS pendiente.
- #1616: RBAC Wix integrado por #1968/#1978; matriz de identidades Runtime pendiente.
- #173: estructura física y canario delegado observados; app-only Wix, ACL de aplicación y writer/read-back Wix pendientes.
- #520, #211, #1212, #1210 y #1204 siguen bloqueando una campaña transaccional segura por automatizaciones, ausencia de checkout Bookings no productivo y ciclo de vida/expiración F1/F2 aún no demostrados.

No se cierran estas issues por CI offline ni por una prueba delegada de SharePoint. No hay PR abiertas para fusionar en el baseline inspeccionado; las 32 issues abiertas no se cierran en bloque porque conservan criterios de aceptación no demostrados.

**Dictamen: RELEASE NO-GO.** Siguiente gate: resolver por vía autorizada la ACL/grant app-only; sincronizar el SHA al Wix Editor/Preview con autorización específica; ejecutar preflight Wix app-only y lectura autenticada; y solo entonces crear una única anotación `PRUEBA` mediante el writer canónico, con read-back/checksum y reset exacto probado. No usar bibliotecas o colecciones QA paralelas.

---

