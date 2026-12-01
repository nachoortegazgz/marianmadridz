import { test, expect } from '@playwright/test';

test.use({ storageState: 'playwright/.auth/user.json' });

test('abre el editor de Marian Madrid con la sesión guardada', async ({ page }) => {
  await page.goto(
    'https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/edit/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e',
    { waitUntil: 'domcontentloaded' },
  );

  await expect(page).toHaveURL(/\.editor\.wix\.com\/html\/editor\//);
  await expect(page.locator('body')).toBeVisible();
});
