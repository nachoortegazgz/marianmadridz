# Live Wix MVP readback — 2027-01-02

## Baseline and boundary

- Repository: `nachoortegazgz/marianmadridz`, branch `main`, baseline SHA `7d0cb71f70db01739e4ddfcb0d1b9a34ecf78281`.
- Wix Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Tenant readback: Wix Editor Classic, Velo enabled, site context `Draft`, timezone `Europe/Madrid`, currency EUR.
- The Draft does not isolate CMS or Wix Apps. No create/cancel/reschedule bookings, no payments/refunds, no notifications, no jobs/automations, no SharePoint writes, no external writers and no AEAT remissions were executed.
- Two conditional partial writes were made to the Wix CMS service catalogue, described below. No native Bookings service, customer booking, ledger, cash session or fiscal record was changed.

## Verified catalogue and F1/F2 contracts

Read-only comparison of Wix Bookings Services V2 and CMS:

- Native Bookings services: 94.
- CMS `ServiciosCatalogo` service rows: 94; 1 additional `PRICING_PLAN` row.
- Native service IDs: 94/94 found in CMS; no missing IDs, orphan IDs or duplicate service IDs.
- Dual F1 rows: 24; linked F2 native services and F2 CMS rows: 24/24 found.
- After the two CMS corrections, **24/24 dual pairs pass**:
  - F1 native duration equals `phase1Duration`.
  - F1 `phase2Duration` equals linked F2 CMS `totalDuration`.
  - Linked F2 CMS `phase1Duration` and `totalDuration` equal native F2 duration.
  - F1 `totalDuration = phase1Duration + exposureDuration + phase2Duration`.
  - F2 is a simple service, CMS `clientHidden=true`, native `hidden=true`, `NO_FEE`, online payment disabled.
  - F1 and F2 resource sets are identical and non-empty.
- Wix returns `onlineBooking.enabled=true` for the hidden F2 services. Official Services V2 schema defines `hidden` as hiding the service from Wix Bookings pages and widgets. The public catalogue and resolver also reject CMS `clientHidden=true`; the onlineBooking flag alone is not a public exposure test.

## Tenant corrections applied

**Control de impacto:** estas dos escrituras CMS se realizaron bajo la afirmación previa de que el sitio era un entorno QA aislado. La revalidación posterior demuestra que el estado Draft no constituye aislamiento de CMS/Wix Apps. Por tanto, hasta que el propietario confirme el alcance, deben tratarse como cambios potencialmente visibles para el catálogo usado por actividad LIVE. No se ha ejecutado rollback ni otro PATCH; la decisión requiere revisión del propietario.


Both writes used Wix Data PATCH with conditions on the exact previously observed values and immediate readback.

1. F1 `Alisado Espejo Premium`, CMS item `0bdadf61-15ad-4ea0-96cd-45f85943e249`:
   - `phase2Duration`: 55 → 85.
   - `totalDuration`: 120 → 150.
   - Preserved F1 duration 45, exposure 20, linked F2 ID, price, tax, staff and all other fields.
   - Result HTTP 200; readback confirmed 45 + 20 + 85 = 150.

2. F2 `F2-Alisado Espejo Premium`, CMS item `fa18a626-ca8e-4f05-a2ae-80bed960353a`:
   - `phase1Duration`: 45 → 85.
   - `exposureDuration`: 20 → 0.
   - `phase2Duration`: 85 → 0.
   - `totalDuration`: 150 → 85.
   - Preserved simple-service nature, `allowCombine=false`, `clientHidden=true`, price 0, online payment false, in-person payment true and linked fields.
   - Result HTTP 200; readback confirmed simple F2 duration 85.

These corrections align the linked F2 DTO consumed by `reservas.web.js` with the native Bookings duration. The resolver compares F1 `phase2Duration` with the linked F2 DTO `totalDuration`; before the correction, the linked F2 DTO resolved to 45 minutes and the F1 expected 55, while native F2 had already been changed to 85. That was a reproducible service-resolution failure, not merely a display discrepancy.

## Availability probe after correction

Read-only Bookings V2 availability query for Alisado F1/F2 on 2027-01-04, Europe/Madrid:

- F1: 118 slots, 45 minutes.
- F2: 110 slots, 85 minutes.
- 97 exact F1-end + 20-minute F2-start candidates shared the same resource.
- No resource mismatches among those 97 candidates.

No booking was created. This validates native availability pairing for that service/date, not the complete booking transaction.

## Existing future reservations requiring owner decision

Four existing dual pairs for Alisado were created before the native F2 service was changed to 85 minutes. Two are past; two are future and remain confirmed with 55-minute F2 booking intervals:

- 2027-01-07: F2 13:10–14:05 local; its current native service is 85 minutes.
- 2027-01-08: F2 11:45–12:40 local; its current native service is 85 minutes.

Read-only availability queries return a same-resource F2 slot starting immediately at each old 55-minute end (14:05 and 12:40 local respectively). This means the native availability engine currently permits another F2 booking while the business may still need the remaining 30 minutes of the 85-minute service.

The records are `CONFIRMED`, payment status `NOT_PAID`, and their CMS `recordNature` is missing. They must not be assumed to be test records. No booking was altered and no customer was notified. **MVP acceptance for this service remains blocked** until the owner decides whether these two existing bookings are valid 55-minute exceptions or should be extended/rescheduled to 85 minutes. Any change may affect customer schedules and notifications and requires explicit approval.

## Current reservation projections and native population

Read-only reconciliation of `CitasF2` against Bookings Reader V2:

- 25 CMS rows, 25 unique booking IDs, 25/25 native bookings found.
- Full native Bookings Reader query for `startDate` 2026-12-01 through 2027-01-31 returned 40 bookings: 20 CONFIRMED, 18 CANCELED, 2 CREATED.
- 15 native bookings in that window have no `CitasF2` projection: 13 CANCELED and 2 CREATED. All 15 have no eCommerce order/transactions. The canceled records show no paid state (NOT_PAID, UNDEFINED or EXEMPT).
- The two unprojected CREATED records are a Balayage F1/F2-shaped candidate: same resource, F1 75 minutes, F2 50 minutes, exact 40-minute gap, created seconds apart on 2026-12-29 for 2026-12-30. They have no CMS pairToken/projection, no eCommerce order, are OFFLINE/UNDEFINED, and do not match the approved test-client identity. They are past and CREATED bookings do not block availability, but their origin/pair relationship is unproven. Do not classify them as tests or cancel them without review.
- The 13 unprojected CANCELED bookings likewise remain historical native records; no projection backfill or cleanup was attempted.
- In the 25 projected rows, native statuses are 20 CONFIRMED and 5 CANCELED; CMS booking statuses match.
- All 25 projected bookings selected OFFLINE. Native payment statuses: 18 NOT_PAID and 7 UNDEFINED; backend normalization maps UNDEFINED + OFFLINE to NOT_PAID, matching the CMS projection.
- `recordNature`: 23 missing, 1 `qa-evidence`, 1 `SYNTHETIC_TEST`. No record was reclassified based on dates, names or status.

Six dual pair groups are present in the projection. All six have exactly one F1 and one F2, same resource, and the configured gap (20 minutes for Alisado, 40 minutes for Balayage). The two future Alisado pairs above retain their earlier 55-minute F2 intervals.

## ComplementosCatalogo alignment

- CMS `ComplementosCatalogo`: 71 rows, 71 unique addon IDs, no duplicate IDs.
- Native Bookings services reference 34 unique add-on IDs; all 34 exist in CMS.
- 37 CMS add-on IDs are not referenced by native Bookings add-on groups; the collection has no `active` field.
- TPV documentation explicitly says this CMS collection is not a sale-price authority; product/variant prices come from Wix Stores Catalog V3 and booking add-ons from native Bookings.
- No add-on was deleted, activated or exposed. The 37 unreferenced rows remain a catalog-governance decision, not a proven sellable defect.

## Historical canceled/paid bookings — P0 financial integrity

Revalidation of the 19 booking IDs tracked by issue #523:

- 19/19 still exist in Bookings Reader V2 as `CANCELED / PAID`.
- 0/19 have a matching `CitasF2` projection.
- 19 corresponding `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` alert records remain `OPEN`.
- 6 have an eCommerce order line matching the booking ID: #10034 (18.15 EUR PAID), #10033 (18.15 EUR FULLY_REFUNDED), #10032 (92.45 EUR PAID), #10030 (18.15 EUR PAID), #10018 (204.50 EUR PAID), #10017 (14.00 EUR PAID). Therefore 5 orders are currently PAID, 1 is fully refunded, and 13 bookings have no matching eCommerce order.
- #10032 and #10033 are already classified by the owner as synthetic QA in issue #972. #10034, #10030, #10018 and #10017 remain unclassified and require owner/provider evidence. The 13 bookings without an order also require source-of-funds evidence; all 13 have selectedPaymentOption UNDEFINED.
- `MovimientosCaja` and `TransaccionesTPV` have no matching source entries. No movements, refunds, invoices, journal entries or CitasF2 projections were created.
- Current `ControlOperativo` contains 0 records with status PENDING/PENDING_RECOVERY/RETRYING and 0 `FISCAL_LEDGER` controls; 5 `COMPENSATION` controls are COMPLETED. The historical recovery queue described by #416 is no longer present in that form, but the 19 financial review alerts remain open.

**Release blocker:** do not mark the bookings unpaid, recreate projections, close alerts or manufacture ledger entries. Resolve the four unclassified Wix orders and the 13 bookings without eCommerce orders against provider settlement/bank/cash evidence. Keep #523 and financial release blocked.

## Wix automation safety gate

- Automations V2 query returned 166 automations across 2 pages.
- 7 active candidates were individually verified with Get Automation; all 7 are PREINSTALLED. Each has `settings.disableStatusChange=true`; two are also readonly. Their actions include email and Wix notifications.
- No application-origin automation was active in the verified active set.
- No automation was changed, triggered, validated for activation or deactivated. The preinstalled protections were not bypassed.
- These active automations prevent safe E2E flows that would emit member/email/notification triggers. Keep QA away from those trigger paths until Wix-supported containment or a truly isolated site is available.

## eCommerce order baseline

Read-only Search Orders query for APPROVED orders created 2026-12-01 through 2027-01-02 returned 0 orders and 0 associated transactions. This supports the empty TPV financial ledger for that period but does not prove that all non-approved/pending order states are absent or that a live sale has been reconciled.

## TPV and cash baseline

Read-only Wix CMS readback:

- `CajaActual`: exactly one singleton, `cashRegisterStatus=CERRADA`, opening/cash/expected/counted balances all 0 EUR, no open/close timestamp, no last operation, POS integration `NO_ENVIADO`, ticket sync `NO_ENVIADO`.
- `MovimientosCaja`: 0 rows.
- `TransaccionesTPV`: 0 rows.
- `HistoricoCierresZ`: 0 rows.

This is a clean zero-state baseline, not evidence that a sale, sequential partial payment, refund, X count, Z close or reconciliation has passed at Runtime.

## ControlOperativo observation

The first 100 returned rows include 6 records with root `status=ACTIVE`: 3 RATE_LIMIT entries with expired `expiresAt` and 3 SYSTEM_FLAG entries without `expiresAt`. No records were retired or modified. Their payloads and intended state must be reviewed before cleanup; no cleanup job was run.

## Acceptance and next gates

**PASS**
- 94/94 service IDs reconcile between CMS and Bookings.
- 24/24 F1/F2 configuration contracts pass after the two CMS patches.
- 97 same-resource availability pairs pass exact 20-minute gap for the representative Alisado date.
- 25/25 CitasF2 booking IDs resolve to native Bookings records with matching booking status and normalized payment state.
- CajaActual is closed and zero; financial ledgers and Z history are empty.

**BLOCKED / NOT PROVEN**
- Resolve the two future Alisado bookings with old 55-minute F2 intervals.
- Create F1 and backend F2 in Wix Runtime, verify atomicity/compensation, cancellation and rescheduling of the pair.
- TPV end-to-end sales, sequential partial tenders, refunds, X/Z close and readback reconciliation.
- RBAC/ACL checks with real anonymous/member/staff identities.
- Wix Editor code synchronization to repository SHA.
- SharePoint Graph read/write/readback and permissions.
- Public UI and legal-content acceptance.
- Isolated test environment is not established; Editor Draft shares CMS/Wix Apps with the site.

**Release decision: NO-GO.** CI/offline PASS does not equal Runtime acceptance. AEAT/SIF/VeriFactu/QR source code and fiscal ledgers were not modified; AEAT remains isolated. No cobros/capturas, notifications, automations, jobs, SharePoint writers or remissions were activated.


## Subsequent repository integrations and tender safety — 2027-01-02

Repository state after the tenant readback:

- Current `main`: `9d3c394af7b8d04a70015ed0f160d7b312713cba`; no open PRs at the time of this addendum.
- PR #2428 (live Wix readback, canonical F2 visibility and acceptance gates) merged as `a26d1e01fce35b339f8ad0b262a49a1104b9c5be`. PR-head documentation, Wix guards and backend checks passed; merge tree matched the tested PR tree.
- PR #2429 (manual tender label guard) merged as `dd50c148da9fa372d1c9b62036f78ecc8a7e0ed8`. Backend offline quality gates SUCCESS (PR run 53241719365), Wix platform guards SUCCESS (53241719375), documentation quality SUCCESS (53241719421); main push backend SUCCESS (53241897266) and Wix platform guards SUCCESS (53241897296).
- PR #2430 (Wix Preview menu ellipsis matching) merged as `9d3c394af7b8d04a70015ed0f160d7b312713cba`. Backend offline quality gates, Wix platform guards and documentation quality passed on PR head `2fc4fcc9079394acd698a6d127c64f0075549984`; merge tree matches the tested PR tree. Main push backend check for `9d3c394` was still in progress at the time of this addendum.

### Tender guard scope

PR #2429 normalizes Wix tender labels from `paymentMethod`, `siteLanguageName`, `buyerLanguageName` and user-defined names. When Wix says `offlinePayment=false` but the label is manual/external (`Cash`, `Other Payment Method`, external card or Bizum), the WEB payment resolver fails closed with `ORDER_ONLINE_MANUAL_TENDER_LABEL_CONFLICT` and routes to manual review rather than assuming `WIX_PAYMENTS`. Tests cover Cash and Other Payment Method with a gateway reference present.

Important scope qualification: the six historical orders linked to the 19 canceled/paid bookings are all channel `POS`. The current handler routes non-WEB orders to manual review before this tender parser. Therefore those six historical POS orders do **not** prove an actual WEB-channel misclassification occurred. The new guard is defensive for the WEB path if Wix emits the same manual-label/online-flag combination. No historical POS order, payment, refund or ledger was changed. The Wix Editor code synchronization to this GitHub main SHA remains unverified; this repository change is not claimed as deployed Runtime behavior.

### Remaining operational alerts

Current read-only `ControlOperativo` alert inventory: 24 records, 23 OPEN and 1 RESOLVED:

- 19 OPEN `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED` (financial P0 detailed above).
- 2 OPEN `SHAREPOINT_SYNC_FAILED / SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED` for orders and bookings. The sync fails closed before upload/cursor advancement; no SharePoint Graph writer was enabled.
- 2 OPEN `NIGHTLY_Z_CLOSING_MANUAL_REQUIRED` for 2026-12-27 and 2026-12-28. The nightly process is observational and does not create Z closures; no closure was fabricated.
- 1 `ORDER_CREATED_RECONCILIATION_REQUIRED` alert is RESOLVED.

Current recovery controls: 0 records in `PENDING`, `PENDING_RECOVERY` or `RETRYING`; 0 `FISCAL_LEDGER` controls; 5 `CANCEL_BOOKING` compensation controls are COMPLETED and refer to other booking IDs, not the historical #10032/#10033 records. This does not resolve the 19 financial alerts or establish their source-of-funds reconciliation.

## Current release boundary

The CMS catalogue corrections are verified, and repository CI has passed for the merged tender guard. However, Wix remains Draft, the 7 preinstalled automations remain ACTIVE and protected from status changes, two future Alisado bookings retain shorter F2 intervals, the 19 canceled/paid financial exceptions remain unresolved, SharePoint privacy review and nightly Z alerts remain open, and no Wix Runtime E2E has been executed. **Release remains NO-GO.**


## QA annotation and controlled reschedule gate — 2027-01-02

A read-only join of all 25 `CitasF2` rows to Bookings Reader V2 identified 22 records whose native booking contact email exactly equals the project-approved test account. All 22 were missing `recordNature`. They are now marked `recordNature=PRUEBA` through Wix Data V2 partial patches (1 initial patch + 21 remaining patches).

Post-write read-back: 22/22 exact test-client rows have `recordNature=PRUEBA`; 0 remain unmarked; collection row count remains 25. Only `recordNature` changed. No native booking, slot, payment, cash, fiscal, notification or customer fields changed. The other 3 CitasF2 rows were not patched.

The two future Alisado F1/F2 pairs are among these exact test-client records and are now explicitly PRUEBA, but their native slots remain unchanged: F2 is still 55 minutes against the current 85-minute service definition. Wix Reschedule Booking V2 supports `participantNotification.notifyParticipants=false`, but the Booking Rescheduled event is still emitted. The current `events.js` handler marks a paired reschedule as `pairRepairRequired=true` and creates `DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH`; therefore a direct one-phase REST reschedule was not executed. The controlled `rescheduleDualBookings` Velo webMethod uses the journal/lock protocol, but its interaction with the event handler must be validated in Wix Runtime before changing either phase. The available Wix connector does not invoke that Velo webMethod directly.

No booking slot, participant notification, payment, cash, ledger or AEAT effect was performed in this annotation step.


## Post-merge update — controlled dual-reschedule event correlation (PR #2440)

PR #2440 is merged in `main@54052160a78ddb64f024eb9a4a11af15e9fcf110`. The Booking Rescheduled handler now correlates an event to `DUAL_RESCHEDULE_JOURNAL` by pairToken and phase bookingId. Active journal events are suppressed only when local phase start/end, selected resource and phase service match the journal target. Completed events additionally require the persisted result slot to match. A stale or mismatched journal does not suppress a later native reschedule; lookup failure retains the critical alert path. Contract tests cover matching active target, mismatched active target, completed exact slot and resource mismatch. Backend quality gates, Wix platform guards and Markdown local links passed on PR head `fefe62d90b6e843fc7ff35e8dc0c9e6b5fae283a`.

This is code/CI evidence only, not Wix Runtime acceptance. No booking was rescheduled in the PR or during this verification. The two future Alisado F2 bookings remain at 55 minutes; the controlled Velo method, availability validation, native persistence and sibling consistency still require authenticated Runtime E2E in an isolated tenant.


## Post-merge read-only CajaActual state — 2027-01-02

Current Wix Data V2 read-back confirms one `CajaActual` singleton (`SINGLE_ITEM_ID`, `singletonKey=CAJA_PRINCIPAL`) with `cashRegisterStatus=CERRADA`; all opening, cash/card/Bizum/POS/other, sales-count, last-operation, counted, expected and difference amounts are zero. `lastOperationType=INITIAL_STATE`, `lastOperationStatus=NONE`, `lastOperationPaymentMethod=NONE`, `cashMovementId=null`, payment statuses `NOT_APPLICABLE`. `MovimientosCaja=0`, `TransaccionesTPV=0`, `HistoricoCierresZ=0`.

This read-only observation supersedes older snapshots as the current tenant state. It confirms the singleton is at ESTADO CERO; it does not validate Runtime concurrency, sale writes, reconciliation or close-Z behavior. No writer was invoked.


## Comparación de familias de servicio Alisado — 2027-01-02

La lectura conjunta de `ServiciosCatalogo` y Bookings Services V2 confirma dos familias distintas, ambas alineadas internamente:

| Familia | Bookings F1 | Bookings F2 | Catálogo F1 | Catálogo F2 |
|---|---:|---:|---:|---:|
| Alisado Espejo Premium (nueva) | 45 min, visible | 85 min, oculta | 45 + 20 exposición + 85 = 150 min | 85 min |
| Terapia de Alisado Espejo Premium (legacy) | 45 min, visible | 55 min, oculta | 45 + 20 exposición + 55 = 120 min | 55 min |

IDs nativos verificados: nueva F1 `fc05f4c9-f118-4a07-bde3-a972c7b08a49`, F2 `4b68d8c8-ca2f-42b8-a6a9-a40b514b950f`; legacy F1 `bf38879e-c4bc-4620-9979-e03c5df9f0cd`, F2 `eed43902-8818-4e89-b050-a2c585df23d0`.

Las dos parejas futuras PRUEBA (7 y 8 de enero) usan la familia nueva. Las reservas existentes conservan sus duraciones originales (F1 observado 50/55 min y F2 55 min), pero el hueco F1.end→F2.start es 20 min exactos en ambas. Los cambios de duración del servicio no reescriben reservas ya creadas. No se cambió ningún slot.

**Desviación pendiente:** coexisten dos ofertas con nombres próximos y totales diferentes (150 vs 120 min). Los dos PATCH condicionales previos actualizaron la familia nueva para que coincida con Bookings; Draft no aísla CMS, así que esos valores pueden afectar LIVE. No ocultar, revertir ni migrar la familia legacy ni reprogramar reservas existentes sin decisión explícita del propietario.
