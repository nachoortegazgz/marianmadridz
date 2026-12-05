const { test, expect } = require('@playwright/test');

const BASE_URL = 'https://www.marianmadrid.es';

test.describe('Wix Website Comprehensive Tests - Playwright', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  });

  test('ONR-001: Homepage loads successfully', async ({ page }) => {
    await expect(page).toHaveTitle();
    await expect(page.locator('h1')).toBeVisible();
    console.log('✓ ONR-001: Homepage loaded');
  });

  test('ONR-002: Calendar section visible', async ({ page }) => {
    await page.locator('[data-wix-bookings-calendar], .calendar').first().waitFor({ timeout: 10000 });
    console.log('✓ ONR-002: Calendar section visible');
  });

  test('ONR-003: Reservation form accessible', async ({ page }) => {
    await page.locator('[data-action=reservar], .btn-reservar').first().waitFor({ timeout: 5000 });
    console.log('✓ ONR-003: Reservation form accessible');
  });

  test('TPV-001: TPV container visible', async ({ page }) => {
    await page.locator('[data-wix-tpv], .tpv-container').first().waitFor({ timeout: 5000 });
    console.log('✓ TPV-001: TPV container visible');
  });

  test('TPV-002: Payment methods available', async ({ page }) => {
    await page.locator('[data-payment-method], .payment-method').first().waitFor({ timeout: 5000 });
    console.log('✓ TPV-002: Payment methods available');
  });

  test('MA-001: Member area navigation', async ({ page }) => {
    await page.locator('[href*="mi-cuenta"], [data-member]').first().click();
    await page.waitForLoadState('networkidle');
    console.log('✓ MA-001: Member area navigation');
  });

  test('MA-002: User welcome message', async ({ page }) => {
    await page.locator('[class*=user-welcome], .bienvenida').first().waitFor({ timeout: 5000 });
    console.log('✓ MA-002: User welcome message');
  });

  test('PC-001: Product catalog loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/productos`, { waitUntil: 'networkidle' });
    await page.locator('.product, .item').first().waitFor({ timeout: 5000 });
    console.log('✓ PC-001: Product catalog loads');
  });

  test('CT-001: Contact form accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/contacto`, { waitUntil: 'networkidle' });
    await page.locator('form').first().waitFor({ timeout: 5000 });
    console.log('✓ CT-001: Contact form accessible');
  });

  test('GP-001: Page title exists', async ({ page }) => {
    await expect(page).toHaveTitle();
    console.log('✓ GP-001: Page title exists');
  });

  test('GP-002: Main content exists', async ({ page }) => {
    await page.locator('main, .site-main').first().waitFor({ timeout: 5000 });
    console.log('✓ GP-002: Main content exists');
  });
});
