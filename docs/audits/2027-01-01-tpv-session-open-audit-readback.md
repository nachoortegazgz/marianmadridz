# TPV session-opening audit read-back — 2027-01-01

The session-opening WebMethod persists the audit event in `ControlOperativo` with its idempotency key in the top-level `dedupeKey` field. The event's `entityId` is nested in `payload` and is projected by the repository only after retrieval. Filtering the CMS query by top-level `entityId` therefore returned no audit row, making the final read-back fail even though session, opening movement and audit writes had persisted.

The fix queries the audit by its durable top-level `dedupeKey` (`SESSION_OPEN:<day>:AUDIT`) and retains the subsequent action/entity/movement correlation checks. The persistent TPV-09 integration now invokes the real `abrirSesionCaja` WebMethod before the three sequential tenders and Ticket Z assertions.

All validation is offline with local Wix CMS/eCommerce doubles. No Wix LIVE CMS write, payment collection, customer notification or AEAT remittance is executed.
