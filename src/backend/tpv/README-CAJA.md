# TPV caja

- Entry points: `tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`.
- `tpvContext.js` resolves the authorized operator context.
- `tpvRepository.js` persists the session projection and append-only movements.
- `tpvCierresCore.js` calculates session totals and Z reconciliation.
- `tpvCajaReconciliationCore.js` validates legacy/bootstrap projections.
- `tpvSessionLockCore.js` validates lock ownership and expiry.
- `tpvCajaProjectionLockCore.js` normalizes lock-release failures.
- `tpvMovementContracts.js` shapes movement success/failure responses.
- `CajaActual` is a projection, not the movement ledger.
- `MovimientosCaja` stores physical cash movements and closing tickets.
- Ticket Z requires the declared count and configured reconciliation rules.
- Read-only/offline tests do not prove Wix CMS persistence or concurrency.
