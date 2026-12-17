# Deleted code

- TPV E2E runner: removed the redundant runtime self-check of a marker assembled locally from the fixed `QA-YYYYMMDD-XXXXXXX` template. Backend `isQaMarker` validation remains the write boundary; marker construction no longer needs a second predicate.
- `src/backend/qaRecordMarker.js`: deleted `isPruebaMarker` and its regex. It had no production consumer; historical classification remains in `getPruebaMarker`/`hasPruebaMarker`, while new writes use `isQaMarker`.
