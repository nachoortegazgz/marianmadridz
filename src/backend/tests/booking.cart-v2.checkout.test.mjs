import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { mocks } = await import('./loader.mjs');

const BOOKING_ID = '11111111-1111-4111-8111-111111111111';
const CART_ID = '22222222-2222-4222-8222-222222222222';
const BOOKINGS_CATALOG_APP_ID = '13d21c63-b5ec-5912-8397-c3a5ddb27a97';
const MEMBER_ID = '33333333-3333-4333-8333-333333333333';
const CONTACT_ID = '44444444-4444-4444-8444-444444444444';
const MEMBER_IDENTITY = { memberId: MEMBER_ID, contactId: CONTACT_ID };
const OWNED_CART = { memberId: MEMBER_ID, contactId: CONTACT_ID, openAccess: false };

function defaultNativeBooking(overrides = {}) {
  const start = Date.now() + 24 * 60 * 60 * 1000;
  return {
    id: BOOKING_ID,
    status: 'CREATED',
    paymentStatus: 'NOT_PAID',
    selectedPaymentOption: 'ONLINE',
    revision: '1',
    startDate: new Date(start).toISOString(),
    endDate: new Date(start + 60 * 60 * 1000).toISOString(),
    bookedEntity: { slot: { serviceId: '55555555-5555-4555-8555-555555555555' } },
    contactDetails: { contactId: CONTACT_ID },
    bookedForSomeoneElse: false,
    ...overrides,
  };
}

let nativeBookingFactory = () => defaultNativeBooking();

mocks.webMethods.register('@wix/bookings', 'extendedBookings::queryExtendedBookings',
  async () => ({ extendedBookings: [{ booking: await nativeBookingFactory() }] })
);

function setNativeBookingMock(bookingOrFactory) {
  nativeBookingFactory = typeof bookingOrFactory === 'function'
    ? bookingOrFactory
    : () => bookingOrFactory;
}

function setCartV2Mock(namespace) {
  setNativeBookingMock(defaultNativeBooking());
  mocks.sdk['@wix/ecom::cartV2'] = {
    deleteCart: async () => ({}),
    ...namespace,
  };
}

const core = await import('../booking/bookingCore.js');

function createCheckout(bookingId, traceId, memberIdentity, expectedBookingAmountMinor, expectedPayNowOrLifecycle = expectedBookingAmountMinor, lifecycleCallbacks = {}) {
  const expectedPayNowAmountMinor = typeof expectedPayNowOrLifecycle === 'number'
    ? expectedPayNowOrLifecycle
    : expectedBookingAmountMinor;
  const lifecycle = expectedPayNowOrLifecycle && typeof expectedPayNowOrLifecycle === 'object'
    ? expectedPayNowOrLifecycle
    : lifecycleCallbacks;
  return core.createBookingCartCheckout(
    bookingId,
    traceId,
    memberIdentity,
    expectedBookingAmountMinor,
    expectedPayNowAmountMinor,
    lifecycle
  );
}

function validBookingLineItems(bookingId = BOOKING_ID, status = 'IN_STOCK') {
  return [{
    source: {
      catalogReference: {
        appId: BOOKINGS_CATALOG_APP_ID,
        catalogItemId: bookingId,
      },
    },
    status,
  }];
}

test('CARTV2-01 creates a member-owned WEB cart from the Bookings booking ID and returns a calculated checkout URL', async () => {
  const calls = [];
  setCartV2Mock({
    createCart: async (options) => {
      calls.push({ method: 'createCart', options });
      return { _id: CART_ID, customerInfo: OWNED_CART };
    },
    calculateCart: async (cartId, options) => {
      calls.push({ method: 'calculateCart', cartId, options });
      return {
        cart: {
          _id: CART_ID,
          businessInfo: { currencyCode: 'EUR' },
          lineItems: validBookingLineItems(),
        },
        summary: {
          violations: [],
          priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
        },
      };
    },
    getCheckoutUrl: async (cartId) => {
      calls.push({ method: 'getCheckoutUrl', cartId });
      return { checkoutUrl: 'https://checkout.wix.com/cart/abc123' };
    },
  });

  const result = await createCheckout(BOOKING_ID, 'trace-cart-1', MEMBER_IDENTITY, 4850);

  assert.deepEqual(result, {
    cartId: CART_ID,
    checkoutUrl: 'https://checkout.wix.com/cart/abc123',
    totalAmount: '48.50',
    currencyCode: 'EUR',
  });
  assert.deepEqual(calls[0], {
    method: 'createCart',
    options: {
      cart: { source: { channelType: 'WEB' } },
      catalogItems: [{
        catalogReference: {
          appId: BOOKINGS_CATALOG_APP_ID,
          catalogItemId: BOOKING_ID,
        },
        quantity: 1,
      }],
    },
  });
  assert.deepEqual(calls[1], {
    method: 'calculateCart',
    cartId: CART_ID,
    options: { refreshCart: true },
  });
  assert.deepEqual(calls[2], {
    method: 'getCheckoutUrl',
    cartId: CART_ID,
  });
});

test('CARTV2-02 refuses to return a checkout URL when cart calculation has violations', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [{ code: 'BOOKING_ITEM_UNAVAILABLE' }],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/should-not-be-called' };
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-2', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(checkoutUrlCalls, 0);
});

test('CARTV2-02B accepts full-price payNow with zero payLater balance', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
          subtotal: { amount: '115.00' },
          discount: { amount: '0.00' },
          delivery: { amount: '0.00' },
          additionalFees: { amount: '0.00' },
          tax: { amount: '0.00' },
          total: { amount: '115.00' },
        },
        paymentSummary: { payNow: { amount: '115.00' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/full-payment' };
    },
  });

  const result = await createCheckout(BOOKING_ID, 'trace-cart-full-payment', MEMBER_IDENTITY, 11500);
  assert.equal(result.totalAmount, '115.00');
  assert.equal(result.checkoutUrl, 'https://checkout.wix.com/cart/full-payment');
  assert.equal(checkoutUrlCalls, 1);
});

test('CARTV2-02C rejects a partial deposit payment when the service policy requires full payment', async () => {
  let checkoutUrlCalls = 0;
  let deleteCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
          subtotal: { amount: '115.00' },
          discount: { amount: '0.00' },
          delivery: { amount: '0.00' },
          additionalFees: { amount: '0.00' },
          tax: { amount: '0.00' },
          total: { amount: '115.00' },
        },
        paymentSummary: { payNow: { amount: '34.50' }, payLater: { amount: '80.50' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/should-not-be-called' };
    },
    deleteCart: async () => { deleteCalls += 1; return {}; },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-partial-payment', MEMBER_IDENTITY, 11500),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(checkoutUrlCalls, 0);
  assert.equal(deleteCalls, 1);
});

test('CARTV2-02C accepts an optional fixed deposit with the remaining balance payable later', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
          subtotal: { amount: '115.00' },
          discount: { amount: '0.00' },
          delivery: { amount: '0.00' },
          additionalFees: { amount: '0.00' },
          tax: { amount: '0.00' },
          total: { amount: '115.00' },
        },
        paymentSummary: { payNow: { amount: '34.50' }, payLater: { amount: '80.50' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/fixed-deposit' };
    },
  });

  const result = await createCheckout(BOOKING_ID, 'trace-cart-fixed-deposit', MEMBER_IDENTITY, 11500, 3450);
  assert.equal(result.totalAmount, '115.00');
  assert.equal(result.checkoutUrl, 'https://checkout.wix.com/cart/fixed-deposit');
  assert.equal(checkoutUrlCalls, 1);
});

test('CARTV2-02D rejects inconsistent or missing paymentSummary amounts', async (t) => {
  const cases = [
    { label: 'missing payNow', paymentSummary: { payLater: { amount: '80.50' } } },
    { label: 'partial payment', paymentSummary: { payNow: { amount: '34.50' }, payLater: { amount: '80.50' } } },
    { label: 'unreconciled remainder', paymentSummary: { payNow: { amount: '34.50' }, payLater: { amount: '79.50' } } },
  ];

  for (const item of cases) {
    await t.test(item.label, async () => {
      let checkoutUrlCalls = 0;
      setCartV2Mock({
        createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
        calculateCart: async () => ({
          cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
          summary: {
            violations: [],
            priceSummary: {
            subtotal: { amount: '115.00' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '115.00' },
          },
            paymentSummary: item.paymentSummary,
          },
        }),
        getCheckoutUrl: async () => {
          checkoutUrlCalls += 1;
          return { checkoutUrl: 'https://checkout.wix.com/cart/should-not-be-called' };
        },
      });
      await assert.rejects(
        createCheckout(BOOKING_ID, 'trace-cart-deposit-invalid-' + item.label, MEMBER_IDENTITY, 11500),
        (error) => error && error.code === 'CHECKOUT_FAILED'
      );
      assert.equal(checkoutUrlCalls, 0);
    });
  }
});

test('CARTV2-02E rejects a Cart V2 subtotal that differs from the native service plus add-ons amount', async () => {
  let checkoutUrlCalls = 0;
  let deleteCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
          subtotal: { amount: '45.50' },
          discount: { amount: '0.00' },
          delivery: { amount: '0.00' },
          additionalFees: { amount: '0.00' },
          tax: { amount: '3.00' },
          total: { amount: '48.50' },
        },
        paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/should-not-be-called' };
    },
    deleteCart: async () => { deleteCalls += 1; return {}; },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-amount-mismatch', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_AMOUNT_MISMATCH'
  );
  assert.equal(checkoutUrlCalls, 0);
  assert.equal(deleteCalls, 1);
});

test('CARTV2-02F allows tax when the native service/add-on subtotal matches exactly', async () => {
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
          subtotal: { amount: '48.50' },
          discount: { amount: '0.00' },
          delivery: { amount: '0.00' },
          additionalFees: { amount: '0.00' },
          tax: { amount: '10.19' },
          total: { amount: '58.69' },
        },
        paymentSummary: { payNow: { amount: '58.69' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'https://checkout.wix.com/cart/abc123' }),
  });

  const result = await createCheckout(BOOKING_ID, 'trace-cart-tax-valid', MEMBER_IDENTITY, 4850);
  assert.equal(result.totalAmount, '58.69');
});

test('CARTV2-02G rejects cart-level discounts, coupons and extra fees', async (t) => {
  const cases = [
    {
      label: 'discount',
      priceSummary: {
        subtotal: { amount: '48.50' }, discount: { amount: '5.00' },
        delivery: { amount: '0.00' }, additionalFees: { amount: '0.00' },
        tax: { amount: '0.00' }, total: { amount: '43.50' },
      },
      cart: {},
    },
    {
      label: 'coupon',
      priceSummary: {
        subtotal: { amount: '48.50' }, discount: { amount: '0.00' },
        delivery: { amount: '0.00' }, additionalFees: { amount: '0.00' },
        tax: { amount: '0.00' }, total: { amount: '48.50' },
      },
      cart: { coupons: [{ code: 'PRUEBA' }] },
    },
    {
      label: 'additional fee',
      priceSummary: {
        subtotal: { amount: '48.50' }, discount: { amount: '0.00' },
        delivery: { amount: '0.00' }, additionalFees: { amount: '1.00' },
        tax: { amount: '0.00' }, total: { amount: '49.50' },
      },
      cart: {},
    },
  ];

  for (const item of cases) {
    await t.test(item.label, async () => {
      let checkoutUrlCalls = 0;
      setCartV2Mock({
        createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
        calculateCart: async () => ({
          cart: {
            _id: CART_ID,
            businessInfo: { currencyCode: 'EUR' },
            lineItems: validBookingLineItems(),
            ...item.cart,
          },
          summary: {
            violations: [],
            priceSummary: item.priceSummary,
            paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
          },
        }),
        getCheckoutUrl: async () => {
          checkoutUrlCalls += 1;
          return { checkoutUrl: 'https://checkout.wix.com/cart/should-not-be-called' };
        },
      });
      await assert.rejects(
        createCheckout(BOOKING_ID, 'trace-cart-price-policy-' + item.label, MEMBER_IDENTITY, 4850),
        (error) => error && error.code === 'CHECKOUT_AMOUNT_MISMATCH'
      );
      assert.equal(checkoutUrlCalls, 0);
    });
  }
});

test('CARTV2-03 rejects an invalid booking ID before creating a cart', async () => {
  let createCartCalls = 0;
  setCartV2Mock({
    createCart: async () => {
      createCartCalls += 1;
      return { _id: CART_ID, customerInfo: OWNED_CART };
    },
  });

  await assert.rejects(
    createCheckout('not-a-guid', 'trace-cart-3', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(createCartCalls, 0);
});

test('CARTV2-04 rejects incomplete or mismatched calculation responses', async () => {
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: '33333333-3333-4333-8333-333333333333', businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'https://checkout.wix.com/cart/abc123' }),
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-4', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
});

test('CARTV2-05 accepts a valid calculation when optional violations are omitted', async () => {
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: {
        _id: CART_ID,
        businessInfo: { currencyCode: 'EUR' },
        lineItems: validBookingLineItems(),
      },
      summary: {
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({
      checkoutUrl: 'https://checkout.wix.com/cart/abc123',
    }),
  });

  const result = await createCheckout(BOOKING_ID, 'trace-cart-5', MEMBER_IDENTITY, 4850);
  assert.equal(result.cartId, CART_ID);
  assert.equal(result.checkoutUrl, 'https://checkout.wix.com/cart/abc123');
});

test('CARTV2-06 rejects malformed violations instead of treating them as absent', async () => {
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: { code: 'INVALID_SHAPE' },
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'https://checkout.wix.com/cart/abc123' }),
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-6', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
});

test('CARTV2-07 rejects invalid totals and currency before checkout URL retrieval', async (t) => {
  const invalidCases = [
    { total: '-1.00', currency: 'EUR' },
    { total: 'not-a-number', currency: 'EUR' },
    { total: '48.50', currency: 'EURO' },
  ];

  for (const [index, item] of invalidCases.entries()) {
    await t.test('invalid case ' + (index + 1), async () => {
      let checkoutUrlCalls = 0;
      setCartV2Mock({
        createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
        calculateCart: async () => ({
          cart: { _id: CART_ID, businessInfo: { currencyCode: item.currency }, lineItems: validBookingLineItems() },
          summary: {
            violations: [],
            priceSummary: {
              subtotal: { amount: item.total },
              discount: { amount: '0.00' },
              delivery: { amount: '0.00' },
              additionalFees: { amount: '0.00' },
              tax: { amount: '0.00' },
              total: { amount: item.total },
            },
          },
        }),
        getCheckoutUrl: async () => {
          checkoutUrlCalls += 1;
          return { checkoutUrl: 'https://checkout.wix.com/cart/abc123' };
        },
      });

      await assert.rejects(
        createCheckout(BOOKING_ID, 'trace-cart-7-' + index, MEMBER_IDENTITY, 4850),
        (error) => error && error.code === 'CHECKOUT_FAILED'
      );
      assert.equal(checkoutUrlCalls, 0);
    });
  }
});

test('CARTV2-08 rejects a non-HTTPS checkout URL', async () => {
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'http://checkout.wix.com/cart/abc123' }),
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-8', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
});

test('CARTV2-09 rejects an empty calculated cart before returning checkout URL', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: {
        _id: CART_ID,
        businessInfo: { currencyCode: 'EUR' },
        lineItems: [],
      },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '0.00' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '0.00' },
          },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/empty' };
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-9', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(checkoutUrlCalls, 0);
});

test('CARTV2-10 rejects a calculated cart containing a different booking ID', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: {
        _id: CART_ID,
        businessInfo: { currencyCode: 'EUR' },
        lineItems: validBookingLineItems('33333333-3333-4333-8333-333333333333'),
      },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/mismatch' };
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-10', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(checkoutUrlCalls, 0);
});

test('CARTV2-11 rejects an unavailable Bookings line item', async () => {
  let checkoutUrlCalls = 0;
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: {
        _id: CART_ID,
        businessInfo: { currencyCode: 'EUR' },
        lineItems: validBookingLineItems(BOOKING_ID, 'OUT_OF_STOCK'),
      },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
          paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/unavailable' };
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-11', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(checkoutUrlCalls, 0);
});
test('CARTV2-12 refuses an open-access cart and deletes it before any checkout calculation', async () => {
  let calculateCalls = 0;
  let deleteCalls = 0;
  setCartV2Mock({
    createCart: async () => ({
      _id: CART_ID,
      customerInfo: { memberId: '', contactId: '', openAccess: true },
    }),
    calculateCart: async () => {
      calculateCalls += 1;
      return {};
    },
    deleteCart: async (cartId) => {
      assert.equal(cartId, CART_ID);
      deleteCalls += 1;
      return {};
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-12', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(calculateCalls, 0);
  assert.equal(deleteCalls, 1);
});

test('CARTV2-13 rejects a cart owned by a different member and deletes the orphan cart', async () => {
  let deleteCalls = 0;
  setCartV2Mock({
    createCart: async () => ({
      _id: CART_ID,
      customerInfo: {
        memberId: '55555555-5555-4555-8555-555555555555',
        contactId: CONTACT_ID,
        openAccess: false,
      },
    }),
    calculateCart: async () => {
      throw new Error('must not calculate a cart owned by another member');
    },
    deleteCart: async () => {
      deleteCalls += 1;
      return {};
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-13', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(deleteCalls, 1);
});
test('CARTV2-14 requires member and contact identity before creating any cart', async () => {
  let createCalls = 0;
  setCartV2Mock({
    createCart: async () => {
      createCalls += 1;
      return { _id: CART_ID, customerInfo: OWNED_CART };
    },
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-cart-14', {}, 4850),
    (error) => error && error.code === 'AUTH_REQUIRED'
  );
  assert.equal(createCalls, 0);
});

test('CARTV2-15 saga passes the authenticated member and contact IDs and full amount to the isolated booking cart', async () => {
  const sagaSource = await readFile(
    new URL('../booking/bookingSaga.js', import.meta.url),
    'utf8'
  );
  const callStart = sagaSource.indexOf('const checkout = await createBookingCartCheckout(');
  const callEnd = sagaSource.indexOf(');', callStart);
  assert.ok(callStart >= 0 && callEnd > callStart, 'Cart V2 call must exist');
  const checkoutCall = sagaSource.slice(callStart, callEnd);
  assert.match(checkoutCall, /memberId:\s*sessionMemberId/);
  assert.match(checkoutCall, /contactId:\s*sessionContactId/);
  assert.match(checkoutCall, /expectedOnlineBookingAmountMinor/);
  assert.doesNotMatch(checkoutCall, /expectedOnlineDepositAmountMinor/);
  assert.match(checkoutCall, /onCartCreated/);
  assert.match(checkoutCall, /onCheckoutReady/);
  assert.match(checkoutCall, /onCleanupRequired/);
});

test('CARTV2-15B refuses missing or invalid expected full booking amounts before creating a cart', async (t) => {
  for (const [label, amount] of [['missing', undefined], ['zero', 0], ['decimal', 4850.5], ['negative', -1]]) {
    await t.test(label, async () => {
      let createCalls = 0;
      setCartV2Mock({
        createCart: async () => { createCalls += 1; return { _id: CART_ID, customerInfo: OWNED_CART }; },
      });
      await assert.rejects(
        createCheckout(BOOKING_ID, 'trace-cart-invalid-full-amount-' + label, MEMBER_IDENTITY, amount),
        (error) => error && error.code === 'CHECKOUT_FAILED'
      );
      assert.equal(createCalls, 0);
    });
  }
});

test('CARTV2-15A requires the saga price snapshot and passes the full expected amount', async () => {
  const sagaSource = await readFile(
    new URL('../booking/bookingSaga.js', import.meta.url),
    'utf8'
  );
  assert.match(sagaSource, /amountSnapshot\.amountReconciliationRequired === true/);
  assert.match(sagaSource, /Math\.round\(amountSnapshot\.totalAmount \* 100\)/);
  assert.match(sagaSource, /expectedOnlineBookingAmountMinor,/);
});

test('CARTV2-16 persists the exact Cart V2 ID only in the F1 CitasF2 projection', async () => {
  const sagaSource = await readFile(
    new URL('../booking/bookingSaga.js', import.meta.url),
    'utf8'
  );
  const f1Start = sagaSource.indexOf('const persistedF1 = await _persistBooking(');
  const f2Start = sagaSource.indexOf('if (isDual && bookingF2Id)', f1Start);
  assert.ok(f1Start >= 0, 'F1 CitasF2 persistence must exist');
  assert.ok(f2Start > f1Start, 'F2 persistence must follow F1 persistence');
  const f1Projection = sagaSource.slice(f1Start, f2Start);
  assert.match(f1Projection, /\.\.\.\(resolvedCartId \? \{ cartId: resolvedCartId \} : \{\}\)/);
  assert.match(f1Projection, /\.\.\.\(resolvedCheckoutStartedAt \? \{ checkoutStartedAt: resolvedCheckoutStartedAt \} : \{\}\)/);
  assert.match(sagaSource, /const resolvedCartId =\s*\(checkoutStepResult && checkoutStepResult\.cartId\) \|\| null;/);
  assert.match(sagaSource, /const resolvedCheckoutStartedAt =\s*\(checkoutStepResult && checkoutStepResult\.checkoutStartedAt\) \|\| null;/);
  assert.match(sagaSource, /const checkoutStartedAt = new Date\(\)\.toISOString\(\);/);
});


test('CARTV2-17 persists cart lifecycle callbacks before and after checkout URL creation', async () => {
  const events = [];
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
        paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => ({ checkoutUrl: 'https://checkout.wix.com/cart/abc123' }),
  });

  await createCheckout(
    BOOKING_ID,
    'trace-cart-lifecycle-ready',
    MEMBER_IDENTITY,
    4850,
    {
      onCartCreated: async (payload) => events.push({ type: 'CART_CREATED', ...payload }),
      onCheckoutReady: async (payload) => events.push({ type: 'CHECKOUT_READY', ...payload }),
      onCleanupRequired: async (payload) => events.push({ type: 'CLEANUP_REQUIRED', ...payload }),
    }
  );

  assert.deepEqual(events.map((event) => event.type), ['CART_CREATED', 'CHECKOUT_READY']);
  assert.equal(events[0].cartId, CART_ID);
  assert.ok(events[0].createdAt);
  assert.equal(events[1].cartId, CART_ID);
  assert.ok(events[1].checkoutUrlCreatedAt);
});

test('CARTV2-18 records CLEANUP_REQUIRED when Wix cart deletion fails', async () => {
  const events = [];
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [{ code: 'BOOKING_ITEM_UNAVAILABLE' }],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
        paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    deleteCart: async () => {
      const error = new Error('simulated delete failure');
      error.code = 'WIX_TIMEOUT';
      throw error;
    },
  });

  await assert.rejects(
    createCheckout(
      BOOKING_ID,
      'trace-cart-cleanup-required',
      MEMBER_IDENTITY,
      4850,
      {
        onCartCreated: async (payload) => events.push({ type: 'CART_CREATED', ...payload }),
        onCleanupRequired: async (payload) => events.push({ type: 'CLEANUP_REQUIRED', ...payload }),
      }
    ),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );

  assert.deepEqual(events.map((event) => event.type), ['CART_CREATED', 'CLEANUP_REQUIRED']);
  assert.equal(events[1].cartId, CART_ID);
  assert.equal(events[1].cleanupErrorCode, 'WIX_TIMEOUT');
  assert.ok(events[1].cleanupAttemptedAt);
});


test('CARTV2-19 refuses a canceled or paid native booking before creating a cart', async () => {
  let createCartCalls = 0;
  setCartV2Mock({
    createCart: async () => {
      createCartCalls += 1;
      return { _id: CART_ID, customerInfo: OWNED_CART };
    },
  });
  setNativeBookingMock(defaultNativeBooking({ status: 'CANCELED' }));

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-native-preflight', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(createCartCalls, 0, 'native booking must be eligible before a cart is created');
});

test('CARTV2-20 revalidates native booking after checkout URL and deletes cart if booking changed', async () => {
  let reads = 0;
  let deleteCartCalls = 0;
  let checkoutUrlCalls = 0;
  const initial = defaultNativeBooking();
  setCartV2Mock({
    createCart: async () => ({ _id: CART_ID, customerInfo: OWNED_CART }),
    calculateCart: async () => ({
      cart: { _id: CART_ID, businessInfo: { currencyCode: 'EUR' }, lineItems: validBookingLineItems() },
      summary: {
        violations: [],
        priceSummary: {
            subtotal: { amount: '48.50' },
            discount: { amount: '0.00' },
            delivery: { amount: '0.00' },
            additionalFees: { amount: '0.00' },
            tax: { amount: '0.00' },
            total: { amount: '48.50' },
          },
        paymentSummary: { payNow: { amount: '48.50' }, payLater: { amount: '0.00' } },
      },
    }),
    getCheckoutUrl: async () => {
      checkoutUrlCalls += 1;
      return { checkoutUrl: 'https://checkout.wix.com/cart/abc123' };
    },
    deleteCart: async () => {
      deleteCartCalls += 1;
      return {};
    },
  });
  setNativeBookingMock(() => {
    reads += 1;
    return reads === 1 ? initial : { ...initial, status: 'CANCELED', revision: '2' };
  });

  await assert.rejects(
    createCheckout(BOOKING_ID, 'trace-native-changed', MEMBER_IDENTITY, 4850),
    (error) => error && error.code === 'CHECKOUT_FAILED'
  );
  assert.equal(reads, 2, 'booking is read before cart creation and before returning checkout');
  assert.equal(checkoutUrlCalls, 1);
  assert.equal(deleteCartCalls, 1, 'cart is deleted after native booking changes');
});
