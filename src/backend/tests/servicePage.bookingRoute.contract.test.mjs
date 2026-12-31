import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeLocationQuery } from '../../public/mmUtils.js';

const pageSource = readFileSync(
  new URL('../../pages/Pagina de servicio 2.xnfr4.js', import.meta.url),
  'utf8',
);
const bridgeSource = readFileSync(
  new URL('../../public/widgetBridge.js', import.meta.url),
  'utf8',
);
const repositoryRoot = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const serviceWidgetSource = readFileSync(
  resolve(repositoryRoot, '#htmlWidgetCustomService.txt'),
  'utf8',
);

test('SERVICE-ROUTE-01 service page uses the published calendar page path', () => {
  assert.match(
    bridgeSource,
    /CALENDARIO_2:\s*"\/booking-calendar"/,
    'widgetBridge matches the live published page path verified through Wix Site Context',
  );
  assert.match(
    pageSource,
    /const base = text\(URLS\?\.CALENDARIO_2\)/,
    'service page must consume URLS.CALENDARIO_2',
  );
  assert.doesNotMatch(
    pageSource,
    /const base = ["']/,
    'service page must not hardcode a stale calendar route',
  );
});

test('SERVICE-ROUTE-02 canonical route remains a safe absolute site path', () => {
  const match = bridgeSource.match(
    /CALENDARIO_2:\s*"([^"]+)"/,
  );
  assert.ok(match, 'calendar route constant exists');
  assert.ok(match[1].startsWith('/'), 'route starts at the site root');
  assert.ok(!match[1].startsWith('//'), 'route is not protocol-relative');
});

test("SERVICE-ROUTE-03 pricing plan purchase requires an authenticated member session", () => {
  assert.match(pageSource, /import wixMembersFrontend from "wix-members-frontend"/);
  assert.match(pageSource, /async function ensureMemberSession\(\)/);
  assert.match(pageSource, /const memberReady = await ensureMemberSession\(\)/);
  assert.match(pageSource, /checkout\.startOnlinePurchase/);
  assert.ok(pageSource.indexOf("const memberReady = await ensureMemberSession()") < pageSource.indexOf("checkout.startOnlinePurchase"));
});


test("SERVICE-ROUTE-04 acknowledges MM_BOOK before calendar navigation and requires the bridge id", () => {
  assert.match(pageSource, /component: "htmlWidgetCustomService"/);
  assert.match(pageSource, /requireBridgeId: true/);
  assert.match(pageSource, /message\.bridgeId !== bridge\.bridgeId/);
  const bookingStart = pageSource.indexOf("const bookingUrl =");
  const successIndex = pageSource.indexOf('status: "SUCCESS"', bookingStart);
  const navigationIndex = pageSource.indexOf("await location.to(", bookingStart);
  assert.ok(bookingStart >= 0 && successIndex > bookingStart);
  assert.ok(navigationIndex > successIndex,
    "the widget must receive MM_BOOK SUCCESS before navigation starts");
});


test('SERVICE-ROUTE-05 canonical URL serviceId wins over a Preview route slug', () => {
  const serviceId = '11111111-1111-4111-8111-111111111111';
  const query = mergeLocationQuery(
    { slug: 'booking-calendar', referral: 'preview' },
    'https://preview.wixsite.com/booking-calendar?serviceId=' + serviceId + '&slug=alisado-espejo-premium&referral=service_list_widget',
  );

  assert.equal(query.serviceId, serviceId);
  assert.equal(query.slug, 'alisado-espejo-premium');
  assert.equal(query.referral, 'service_list_widget');
  assert.match(pageSource, /query = mergeLocationQuery\(query, location\.url\)/);
});

test('SERVICE-ROUTE-06 service iframe uses nonce-bound Wix HtmlComponent transport', () => {
  assert.match(pageSource, /transport: "wix-html-component"/);
  assert.match(pageSource, /requireNonce: true/);
  assert.match(pageSource, /onContextReady: async \(readyMessage\)/);
  assert.match(pageSource, /nonce: readyMessage\?\.payload\?\.nonce/);
  assert.doesNotMatch(pageSource, /allowOpaqueOrigin:\s*true/);
});

test('SERVICE-ROUTE-07 add-on selection belongs exclusively to Calendario de reservas 2', () => {
  assert.doesNotMatch(pageSource, /getValidatedAddOnIds|addOnIds/);
  assert.match(pageSource, /function buildBookingUrl\(service\)/);
  assert.match(pageSource, /serviceId,\s*referral:\s*"service_list_widget"/);
  assert.doesNotMatch(serviceWidgetSource, /addonsSection|addonsContainer|selectedAddonIds|addOnIds:/);
  assert.match(serviceWidgetSource, /state\.serviceId/);
});

test('SERVICE-ROUTE-08 repeated booking messages cannot navigate to the calendar twice', () => {
  assert.match(pageSource, /let bookingNavigationInProgress = false/);
  assert.match(pageSource, /activeBookingNavigationMessageId/);
  assert.match(pageSource, /messageId === activeBookingNavigationMessageId/);
  assert.match(pageSource, /BOOKING_NAVIGATION_IN_PROGRESS/);
});

test('SERVICE-ROUTE-09 current dynamic-page slug takes precedence over stale Wix query values', () => {
  const explicitUrlIndex = pageSource.indexOf('const urlParams = new URL(location.url).searchParams');
  const pathIndex = pageSource.indexOf('const path = await location.path()', explicitUrlIndex);
  const queryFallbackIndex = pageSource.indexOf('const queryServiceId = text(query?.serviceId)', pathIndex);
  assert.ok(explicitUrlIndex >= 0);
  assert.ok(pathIndex > explicitUrlIndex);
  assert.ok(queryFallbackIndex > pathIndex);
  assert.match(pageSource, /"pagina-de-servicio-2"/);
});
