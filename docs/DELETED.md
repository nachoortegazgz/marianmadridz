# Deleted code

- TPV E2E runner: removed the redundant runtime self-check of a marker assembled locally from the fixed `QA-YYYYMMDD-XXXXXXX` template. Backend `isQaMarker` validation remains the write boundary; marker construction no longer needs a second predicate.
