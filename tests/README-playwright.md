# Playwright — Wix admin y editor

## Instalación (una vez, desde la raíz del repositorio)

```powershell
npm install -D @playwright/test
npx playwright install chromium
```

La instalación actualiza `package.json` y `package-lock.json`; conserva ambos cambios en el mismo commit.

## Crear o renovar la sesión Wix

```powershell
npx playwright test --config=playwright.config.js --test-match="**/auth.setup.js" --headed
```

Completa usuario, contraseña, CAPTCHA y segundo factor manualmente en Chromium. Cuando el dashboard de Marian Madrid esté visible, pulsa Resume en el inspector de Playwright. El estado se escribe en `playwright/.auth/user.json`.

## Comprobar el acceso al editor

```powershell
npx playwright test --config=playwright.config.js tests/wix-editor.spec.js --headed
```

## Seguridad y alcance

- `playwright/.auth/` contiene cookies/tokens de sesión: nunca se versiona ni se comparte.
- CAPTCHA y 2FA no se automatizan ni se eluden.
- La prueba del editor solo comprueba navegación, URL y renderizado básico del documento. No certifica que las herramientas internas del editor ni el runtime Wix funcionen.
- Si Wix invalida la sesión o exige reautenticación, repite el setup manual.
- No se incluyen credenciales, códigos OTP ni datos de sesión en el repositorio.
