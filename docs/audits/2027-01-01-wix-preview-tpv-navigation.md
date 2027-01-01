# Wix Editor Preview TPV navigation — 2027-01-01

## Root cause

The Preview diagnostic previously derived `candidateLabels` from all body text. Hidden/collapsed navigation text could therefore report `TPV` even when no visible actionable control existed. The fallback guard interpreted that text as a directly visible TPV item and refused to open `Más...`.

## Fix

- Candidate labels now come only from visible semantic navigation controls: button, link, menuitem or tab.
- The existing click routine continues to use Playwright semantic roles first and visible exact text as a fallback.
- The `Más...` fallback is allowed only after a direct TPV lookup fails and no visible actionable TPV control was found.
- Authentication redirect detection and exact Preview container URL checks are unchanged.

## Validation boundary

Unit tests distinguish a visible menuitem from body text that is not actionable. CI validates the helper contract. Actual Wix Editor Preview navigation still requires an authenticated Wix storage state and a Runtime run; no sign-in check is bypassed and no direct `/tpv` navigation is fabricated.
