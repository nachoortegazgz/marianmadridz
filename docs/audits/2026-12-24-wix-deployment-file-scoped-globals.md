# Wix deployment lint — file-scoped ES2021 globals

Fecha: 2026-12-24

## Incidencia

El deployment Wix `9f2c2122-195a-4dc1-ab0d-facd6720b346` volvió a reportar cinco `no-undef: BigInt is not defined` en `public/mmUtils.js`. El fragmento recibido también inicia un diagnóstico para `public/widgetBridge.js`, pero el log está truncado en el mensaje del usuario.

La PR #1715, que añadía `env.es2021` y globals en `.eslintrc.json`, está cerrada sin merge. El estado actual de `main` conserva la aritmética BigInt y el uso de globalThis. Por tanto, aquella configuración no llegó a la rama desplegable y, además, el lint ejecutado por Wix no debe suponerse que herede la configuración local del repositorio.

## Corrección mínima propuesta

Se añaden directivas ESLint file-scoped:
- `/* global BigInt */` en `src/public/mmUtils.js`, `src/backend/fiscal/ublEn16931Builder.js` y `src/backend/qaRecordMarker.js`.
- `/* global globalThis */` en `src/public/widgetBridge.js`.

No se reemplaza BigInt por Number ni se altera la aritmética monetaria, el hash del marcador QA, la política criptográfica o el protocolo del bridge. La declaración es solo para el analizador estático; no polyfillea ni modifica el Runtime.

Se añade test contractual que comprueba las directivas en cada fichero.

## Hallazgos relacionados ya presentes en main

La revisión de `main` confirma que `FIELD_TRACE_ID` está declarado en `citasManager.web.js` y que `fiscalRecipient` está declarado antes del `try` en `tpvVentas.web.js`; esos dos diagnósticos del deployment anterior ya están corregidos en el código actual.

## Verificación y límites

- Confirmado mediante lectura GitHub: `main` = `32e247623b6b329c421432bc932efef7f2954dc3`.
- Confirmado: PR #1715 cerrada sin merge.
- Implementación aislada en rama `fix/wix-deployment-file-scoped-eslint-globals`.
- Prueba contractual añadida, aún no ejecutada localmente ni en CI en esta auditoría.
- No se ha ejecutado un deployment Wix ni validado Runtime.
- No se ha modificado main, publicado código ni alterado configuración/tenant.

**Pendiente:** ejecutar checks sobre el SHA final de la PR; recuperar el log completo del deployment porque el texto recibido termina tras `public/widgetBridge.js`; luego repetir validación Wix solo mediante el proceso autorizado.
