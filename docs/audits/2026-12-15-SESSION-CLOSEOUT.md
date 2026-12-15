# Cierre de sesión y estado consolidado — 2026-12-15

**Corte:** 2026-12-15, Europe/Madrid.  
**HEAD de referencia al iniciar este cierre:** `6db1e5376d0d2b2d5cac05d6feba6f2cb7b745ee`.  
**Estado de release:** **NO-GO**. Este documento actualiza y prevalece sobre previsiones anteriores de `STATE-NOW.md` y de la reconciliación de despliegue cuando describan PRs aún abiertas o el estado previo del sitio.

## Integración GitHub confirmada

| PR | Resultado | Evidencia |
|---|---|---|
| #1391 | Integrada previamente | Merge `d17cad4308987ab8d951000cf2c90c4201f964c8` |
| #1393 | Integrada | Merge `24d7dc8e9d203b3dd1f5513f6ec9491359de10cc`, 03:45Z |
| #1394 | Integrada | Merge `55c90e5c2852393c3995c8fae5b30addb6a1ddc3`, 03:46Z |
| #1392 | Integrada durante este cierre | Merge `6db1e5376d0d2b2d5cac05d6feba6f2cb7b745ee` |

### PR #1392 — M365 Graph VerifyOnly preflight

El error de escaneo de secretos causado por historial con merge commits se resolvió reconstruyendo la rama como un único commit lineal sobre la base. Se conservó exactamente el tree revisado `35ca9c8fa2f181b599b6d36591c75ddda5e4bea6`; nuevo HEAD `3f25f92e754c60bf68c7dc52cfba4a418bdcc643`.

Checks del HEAD final, todos **completed / success**:
- Gitleaks full-history scan.
- Backend quality gates.
- Markdown local links.
- Parse.

La PR se fusionó con comprobación de HEAD esperado. La integración **no** equivale a ejecutar Microsoft Graph: el workflow requiere configurar manualmente el Environment `m365-readonly-preflight`, sus secretos/certificado y la aprobación requerida. No se lanzó el preflight ni se generó JSON real en este cierre. No se crearon carpetas ni se cambiaron ACL.

## Wix Preview battery

La PR #1394 quedó integrada. Añade un workflow manual secuencial de pruebas read-only para TPV y Bookings. Los checks observados en su HEAD fueron Backend quality gates y Gitleaks, ambos SUCCESS. No se lanzó la batería y no hay evidencia de runtime derivada de ella. Antes de ejecutar, revisar que las URLs suministradas sean las URLs de Preview Sandbox previstas y que la validación del parámetro `rc=test-site` sea estricta; no introducir credenciales en inputs.

## Estado Wix y publicación

La operación de despublicación solicitada por el propietario respondió HTTP 200 desde Wix. El estado operativo que debe respetarse es **sitio despublicado/offline**. No volver a publicar sin instrucción expresa. La respuesta 200 confirma la aceptación de la operación, pero no es una auditoría independiente del runtime, de la sincronización del código ni del SHA desplegado.

Los widgets HTML fueron actualizados manualmente por el propietario. No sobrescribirlos desde GitHub ni cambiar dimensiones/iframes sin petición expresa.

## M365 / SharePoint y RAW

- La aplicación Wix tiene grant `Sites.Selected` de escritura en el sitio QA indicado en la documentación previa; esto no acredita permisos en el sitio canónico de producción.
- No se concedió ni se debe inferir un grant adicional en el sitio canónico de producción.
- La identidad administrativa de preflight debe permanecer separada de la identidad de integración Wix.
- La raíz `05_Paquetes_Gestoria_Trimestral` continúa excluida del allowlist RAW y reservada para paquetes C3.
- Mantener RAW/captura deshabilitados hasta completar VerifyOnly, lectura física, validación de rutas y aprobación explícita. No usar credenciales ni secretos en logs, commits o chat.

## AEAT y límites de escritura

Se mantienen los writers fiscales deshabilitados y el aislamiento AEAT **parcialmente verificado**, no certificado al 100 %. Falta revisar en runtime permisos efectivos, automatismos activos y límites del gateway. No habilitar producción, cron ni escrituras fiscales como parte de esta limpieza.

## Deuda técnica y decisiones de conservación

La limpieza integrada de Staff/Bookings/TPV corrigió documentación y contratos, pero conserva deliberadamente el mapa funcional local mientras existan consumidores legacy. No borrar `MapaStaff`, colecciones CMS, registros históricos ni contratos fiscales por inferencia. No se ha acreditado un reemplazo nativo completo de todos los roles funcionales.

No se realizaron cambios sobre widgets HTML, datos CMS, ACL de SharePoint, secretos, permisos Wix ni runtime en este cierre. La limpieza de esta sesión consistió en resolver el historial de PR #1392, integrar el trabajo con CI verde y actualizar este dossier; no se atribuyen refactors de código no ejecutados.

## Checklist de cierre pendiente

- [ ] Configurar Environment `m365-readonly-preflight`, reviewers y secretos/certificado protegidos; ejecutar VerifyOnly manualmente y conservar el JSON sanitizado.
- [ ] Confirmar por lectura Graph las rutas físicas y los permisos efectivos del sitio canónico; no modificar ACL protegidas sin autorización.
- [ ] Endurecer/confirmar la validación de URL de Wix Preview (`rc=test-site`) y ejecutar la batería manual con credenciales protegidas.
- [ ] Obtener evidencia de Wix Runtime/Preview, correspondencia de código y SHA; la despublicación no la sustituye.
- [ ] Certificar los límites del gateway AEAT, permisos efectivos y ausencia de automatismos de escritura.
- [ ] Completar pruebas de round-trip sintético, idempotencia, checksum y read-back sólo después de autorización y gates anteriores.
- [ ] Mantener aceptación formal del propietario como gate final.

**Conclusión:** la documentación y los workflows de preparación están integrados y los controles CI citados han pasado. No hay certificación de SharePoint app-only, Wix Runtime, AEAT ni producción. **RELEASE NO-GO se mantiene.**
