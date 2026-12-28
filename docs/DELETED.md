# Deleted code

- TPV E2E runner: removed the redundant runtime self-check of a marker assembled locally from the fixed `QA-YYYYMMDD-XXXXXXX` template. Backend `isQaMarker` validation remains the write boundary; marker construction no longer needs a second predicate.
- `src/backend/qaRecordMarker.js`: deleted `isPruebaMarker` and its regex. It had no production consumer; historical classification remains in `getPruebaMarker`/`hasPruebaMarker`, while new writes use `isQaMarker`.
- TPV runner/workflow: removed `WIX_TPV_ENVIRONMENT` and `WIX_TPV_DATA_ENVIRONMENT` overrides. The report now derives both labels from the URL target validated by the runner, so environment labels cannot be manually spoofed.
- TPV E2E runner: removed the standalone `session-open` mode because it intentionally left the shared cashier session open after read-back. The full `e2e` mode retains the open-to-Ticket-Z lifecycle; a reserved QA window is now mandatory and failures are inspected read-only for manual closure.

- SharePoint QA tombstones retirados: dos workflows no-op y `Provision-MarianaMadridRawQaTree.ps1` (SCRIPT_RETIRED), junto con sus pruebas exclusivas. No tenían efecto operativo ni consumidor; la biblioteca canónica existente y `sharePointGraph.js` permanecen intactos.
