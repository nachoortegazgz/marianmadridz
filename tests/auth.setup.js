import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const AUTH_FILE = 'playwright/.auth/user.json';
const DASHBOARD_URL =
  'https://manage.wix.com/dashboard/188bed94-177c-4bc9-a9f0-35080d874f3e/home';

test('autenticación manual Wix y persistencia de sesión', async ({ page }) => {
  // El acceso, CAPTCHA y 2FA se completan manualmente en el navegador.
  test.setTimeout(0);

  await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });

  console.log(
    [
      'Completa manualmente el inicio de sesión de Wix en Chromium.',
      'Resuelve CAPTCHA y 2FA únicamente desde la interfaz oficial.',
      'Cuando veas el dashboard de Marian Madrid, vuelve al inspector y pulsa Resume.',
    ].join('\n'),
  );

  await page.pause();

  await expect(page).toHaveURL(
    /^https:\/\/manage\.wix\.com\/dashboard\//,
    { timeout: 30_000 },
  );

  await mkdir(dirname(AUTH_FILE), { recursive: true });
  await page.context().storageState({ path: AUTH_FILE });

  console.log(`Estado de sesión guardado en ${AUTH_FILE}`);
});
