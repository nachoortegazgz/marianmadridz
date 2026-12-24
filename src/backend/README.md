# Backend — Marian Madrid

Velo `.web.js` exports declare `webMethod(Permissions...)`; business authorization is enforced server-side.
`data.js` owns CMS hooks; `validation.js` owns pure DTO/schema validation; `dataAccess.js` centralizes Wix Data.
`security.js` resolves identity, roles and rate limits; never trust browser-supplied identity or roles.
`events.js` handles Wix-managed Bookings/eCommerce events using durable claims and append-only event audit.
`jobs.config` declares scheduled jobs; implementations live in backend modules.

| Module | Responsibility |
|---|---|
| `internalConfig.js` | Canonical configuration and contracts |
| `validation.js` / `dataAccess.js` | Validation and CMS access |
| `data.js` / `security.js` | CMS integrity and authorization |
| `events.js` / `crons.js` | Wix events and scheduled work |
| `booking/` / `tpv/` | Booking and point-of-sale domains |
| `tests/` | Offline and contract regression tests |

No `.jsw` modules are used; `permissions.json` is not the authorization model.
Wix docs: [Web Modules](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules) · [Data hooks](https://dev.wix.com/docs/velo/apis/wix-data/hooks/before-update) · [Backend events](https://dev.wix.com/docs/overview/backend-services/events).