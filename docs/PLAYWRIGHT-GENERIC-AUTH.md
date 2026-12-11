# Playwright — autenticación reutilizable por perfiles

## Objetivo

Utilidad opcional para iniciar sesión manualmente en sitios web mediante Playwright y reutilizar el estado del navegador en herramientas locales. No forma parte de los gates del repositorio ni depende de Wix o Marian Madrid.

## Requisitos

- Node.js.
- Playwright instalado y accesible desde `PLAYWRIGHT_MODULE_ROOT`.
- Microsoft Edge instalado (predeterminado) o Chromium/Chrome compatible.

## Configuración en PowerShell

El script está versionado en Marian Madrid, pero puede invocarse desde cualquier carpeta o repositorio usando su ruta absoluta. En este equipo:

```powershell
$AUTH_SCRIPT = "$HOME\\marianmadridz\\scripts\\playwright-auth.mjs"
$env:PLAYWRIGHT_MODULE_ROOT = (npm root -g).Trim()
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:PLAYWRIGHT_AUTH_DIR = "$HOME\\.playwright-auth"
```

En otro equipo, cambia únicamente `$AUTH_SCRIPT` por la ruta donde hayas guardado el script.

Si Playwright está instalado en otra ubicación, configura `PLAYWRIGHT_MODULE_ROOT` con el directorio que contiene el paquete `playwright`.

## 1. Crear una sesión para ChatGPT

```powershell
$nodeCommand = "node"
& $nodeCommand $AUTH_SCRIPT login --profile chatgpt --url https://chatgpt.com
```

Edge se abre de forma visible. Inicia sesión tú mismo, completa MFA/CAPTCHA si el proveedor lo solicita y vuelve a PowerShell para pulsar Enter.

## 2. Reutilizar la sesión

```powershell
& node $AUTH_SCRIPT open --profile chatgpt --url https://chatgpt.com
```

## 3. Crear perfiles para otros servicios

Cada cuenta o servicio necesita su propio perfil:

```powershell
& node $AUTH_SCRIPT login --profile github --url https://github.com
& node $AUTH_SCRIPT login --profile wix --url https://manage.wix.com
& node $AUTH_SCRIPT login --profile otro-servicio --url https://ejemplo.com
```

Después se reutilizan con `open --profile github`, `open --profile wix`, etc. No mezcles perfiles entre cuentas.

## Almacenamiento compartido entre repositorios

Por defecto, las sesiones se guardan fuera del repositorio en:

`%USERPROFILE%\.playwright-auth\<perfil>.json`

Así, el mismo perfil puede reutilizarse desde distintos repositorios del mismo usuario Windows. Para cambiar la carpeta:

```powershell
$env:PLAYWRIGHT_AUTH_DIR = "$HOME\.playwright-auth"
```

También se puede usar `--auth-dir "RUTA"`.

## Uso externo de storageState (opcional)

```js
import { test } from "@playwright/test";

test.use({
  storageState: process.env.PLAYWRIGHT_AUTH_STATE,
});
```

Ejemplo PowerShell:

```powershell
$env:PLAYWRIGHT_AUTH_STATE = "$HOME\.playwright-auth\github.json"
npx playwright test
```

El ejemplo anterior pertenece a un proyecto Playwright externo; este repositorio no incluye `@playwright/test`, `playwright.config.js` ni una suite de navegación del Editor Wix. Para el runner autenticado del sitio publicado, configura `WIX_STORAGE_STATE_PATH` con la ruta privada del JSON y `PLAYWRIGHT_MODULE_ROOT` con una instalación local/global de Playwright. El smoke público no debe recibir storageState. El estado puede incluir cookies y almacenamiento de varios dominios que participaron en el inicio de sesión.

## Límites y seguridad

- La sesión de ChatGPT no autentica GitHub, Wix ni otros proveedores. Autenticación separada por servicio/cuenta.
- No se automatizan contraseñas, códigos MFA, CAPTCHA, recuperación de cuenta ni mecanismos anti-bot.
- El estado de Playwright contiene cookies/tokens de sesión: equivale a credenciales. No compartir, adjuntar, subir a GitHub ni incluir en logs.
- Los archivos se guardan fuera del repositorio. No activar sincronización cloud de esa carpeta si no se desea copiar credenciales.
- Las sesiones caducan y pueden ser revocadas por el proveedor; en ese caso repite el comando `login`.
- El script solo guarda el estado local del navegador. No concede permisos de API, acceso a repositorios privados ni capacidades adicionales al modelo ChatGPT.
- Usa el canal `msedge` por defecto. Se puede cambiar con `--channel chromium` o `--channel chrome` si el navegador está instalado.
