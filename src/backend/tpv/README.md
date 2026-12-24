# TPV v3 — Wix Classic + Velo

Scope: sales, cash register and Z close; native Wix Stores/Bookings/Orders remain authoritative for their domains.
WebMethods currently use `Permissions.Anyone` as transport and enforce staff/manager authorization in backend guards; this is not native `SiteMember` permission gating.
`tpvVentas.web.js` owns sale orchestration; `tpvRepository.js` owns sale/event persistence, locks and audit; `tpvNativeCommerce.js` adapts Wix Orders/Payments.
`qaRecordMarker.js` validates/generates `QA-AAAAMMDD-XXXXXXX`; the sale core resolves the marker during registration.
Sale replay uses the idempotency key as `TransaccionesTPV._id` with strong read-back and replay fingerprint checks.
`widgetBridge.js` validates protocol, source, nonce, bridge ID and message correlation; Wix `HtmlComponent.onMessage` exposes `event.data`, not an authenticatable `event.origin`.
Manual payment registration is not PSP capture. AEAT writes/communications and staff clocking writes remain disabled.

**Release:** NO-GO. Test Site CMS is LIVE/shared; the available authenticated TPV workflow is read-only.
**Runtime:** authenticated Test Site/Preview E2E and SHA read-back are NOT RUN; CI/offline tests do not certify Wix Runtime.

Key references: [TPV flow](../../../docs/TPV-UNIFIED-FLOW.md) · [QA policy](../../../docs/QA-TESTING-POLICY.md) · [Test Site runbook](../../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).