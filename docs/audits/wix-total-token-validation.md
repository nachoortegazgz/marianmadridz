# Wix TOTAL_TOKEN — validación local de solo lectura

## Objetivo

Comprobar que la API key guardada en Wix Secrets Manager como `TOTAL_TOKEN` puede autenticarse en dos ámbitos concretos:

| Ámbito | Endpoint | Permiso que acredita |
|---|---|---|
| Cuenta | `POST https://www.wixapis.com/site-list/v2/sites/query` | `SITE_LIST.READ` |
| Sitio Marian Madrid | `GET https://www.wixapis.com/site-properties/v4/properties` | `SITE_SETTINGS.VIEW` |

La consulta de sitios usa `cursorPaging.limit=100`. La prueba de propiedades no imprime ni persiste el contenido de la respuesta.

## Ejecución

Requiere Node.js 18 o posterior (usa `fetch` nativo).

PowerShell:

```powershell
$env:TOTAL_TOKEN = "<valor de TOTAL_TOKEN>"
$env:WIX_ACCOUNT_ID = "<UUID de la cuenta Wix>"
$env:WIX_SITE_ID = "188bed94-177c-4bc9-a9f0-35080d874f3e"
node scripts/validate-wix-total-token.mjs
Remove-Item Env:TOTAL_TOKEN
```

Bash:

```bash
read -s TOTAL_TOKEN
export TOTAL_TOKEN
export WIX_ACCOUNT_ID="<UUID de la cuenta Wix>"
export WIX_SITE_ID="188bed94-177c-4bc9-a9f0-35080d874f3e"
node scripts/validate-wix-total-token.mjs
unset TOTAL_TOKEN
```

No pegar el token en argumentos de línea de comandos, código, issues, logs, artefactos ni ficheros del repositorio. La salida solo informa de estado HTTP, resultado y permisos concretos. No devuelve cuerpos de respuesta, IDs de sitios, cabeceras ni el token.

## Interpretación

- HTTP 2xx en ambas pruebas: clave válida para esos dos permisos y contextos.
- HTTP 401: token ausente, inválido, revocado o no aceptado.
- HTTP 403: autenticación reconocida pero permiso/contexto insuficiente (revisar también el account ID).
- Otros estados: revisar endpoint, asociación de cuenta/sitio, límites o disponibilidad.
- Error de red/TLS o timeout: resultado inconcluso; no equivale a falta de permisos.

Un PASS **no** demuestra permisos totales. Solo confirma `SITE_LIST.READ` y `SITE_SETTINGS.VIEW`. Para auditar otros scopes hay que seleccionar endpoints GET representativos y verificar cada permiso requerido.

## Seguridad y alcance

- Solo ejecuta dos peticiones GET/POST de lectura; no modifica Wix.
- La API key se envía en `Authorization` tal como establece la documentación de autenticación de Wix (sin prefijo `Bearer`).
- El contexto de cuenta se transmite mediante `wix-account-id`; el contexto del sitio mediante `wix-site-id`.
- El script no accede a Wix Secrets Manager ni intenta recuperar el valor de `TOTAL_TOKEN`. El operador lo proporciona como variable de entorno local.
- No integrar esta clave en GitHub Actions ni en el backend del sitio para esta validación puntual.

## Documentación oficial

- [REST API authentication](https://dev.wix.com/docs/api-reference/articles/rest-authentication/rest-api-authentication)
- [Query Sites](https://dev.wix.com/docs/api-reference/account-level/sites/sites/query-sites) — permiso `SITE_LIST.READ`.
- [Get Site Properties](https://dev.wix.com/docs/api-reference/business-management/site-properties/properties/get-site-properties) — permiso `SITE_SETTINGS.VIEW`.
