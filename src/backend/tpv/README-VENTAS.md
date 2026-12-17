# TPV ventas

- WebMethod entry point: `tpvVentas.web.js`.
- `tpvValidation.js` validates the sale draft and payment methods.
- `tpvSalePreparation.js` reads Wix catalog data and prepares sale lines.
- `tpvSalePreparationCore.js` normalizes lines and tax-calculation inputs.
- `tpvNativeOrderPayload.js` builds the Wix eCommerce order payload.
- `tpvNativeCommerce.js` creates and reads native Wix orders/payments.
- `tpvSaleResolutionCore.js` resolves idempotent pending-sale payment state.
- `tpvRepository.js` persists the TPV sale and movement ledger.
- `tpvRecordNature.js` supplies persisted record timestamp metadata.
- `rawTpvTimestamp.js` preserves the source sale timestamp for raw capture.
- Partial payments are sequential; each request records one payment method.
- Wix offline payment records do not capture external card/Bizum funds.
- Runtime read-back of order, payments and ledger is required for acceptance.
