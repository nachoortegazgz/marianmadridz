# TPV laptop-responsive interface — 2027-01-01

## Scope

`#htmlTPV.txt` receives a CSS-only presentation update based on the supplied retail POS reference. Existing HTML IDs, message contract, data attributes, event handlers, payment flow, booking flow and cash operations remain unchanged.

## Layout contract

- Laptop viewport (minimum 1100 × 640 CSS pixels, with an ultra-compact layout from 640–699 px high): fixed-height shell with compact header, optional session/sync rows, two-column work area and X/Z footer.
- Catalog, pending booking balances, cash operations, ticket and payment controls remain visible in the main viewport. Long catalog/ticket/payment lists may scroll internally.
- Tablet and mobile (up to 1099 CSS pixels): natural vertical flow and page scrolling; at viewport widths of 640 CSS pixels and below, payment and operation controls reflow to narrower columns. From 640 to 699 px high, the desktop layout compresses controls and keeps scrolling confined to long lists.
- Reduced-motion preference is respected.

## Validation boundary

The platform-guard test checks the responsive breakpoints and preservation of critical interface IDs. CI is static/offline evidence. It does not prove pixel-perfect rendering in Wix Editor Preview, iframe viewport sizing, or actual laptop/browser runtime. Verify those in Preview before publishing.

No Wix CMS, payment provider, customer notification, booking writer, AEAT or external integration is invoked by this styling change.
