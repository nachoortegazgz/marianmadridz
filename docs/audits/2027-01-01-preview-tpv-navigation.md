# Wix External Preview TPV navigation — 2027-01-01

## Diagnóstico

La evidencia del run `53180221478` confirma autenticación correcta en Wix Preview (`runtimeHttpStatus=200`, `pageTitle=Preview`). El fallo posterior se produjo en la localización/click de la entrada TPV; no fue un fallo de autenticación.

El runner anterior buscaba controles semánticos únicamente con roles `button` y `link`, y después texto exacto. Wix puede exponer navegación como `menuitem` o `tab`. Además, el bloque `try/catch` envolvía tanto la búsqueda como el click, de modo que un click interceptado podía acabar clasificado incorrectamente como elemento inexistente y activar el fallback `Más...`.

## Corrección

- Añadida búsqueda de roles `menuitem` y `tab` en todos los frames de Preview.
- Un click interceptado se reporta como `WIX_PREVIEW_MENU_ITEM_CLICK_FAILED`; no se transforma en `NOT_FOUND`.
- Si el texto TPV es visible en el snapshot, pero no se encuentra un control accionable, se devuelve `WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE` y no se abre `Más...`.
- La comprobación de autenticación `WIX_PREVIEW_AUTH_REQUIRED` permanece sin cambios y fail-closed.
- El éxito requiere que `waitForTpvFrame` encuentre el widget TPV; no se infiere que la página haya cargado a partir del texto del menú.

## Alcance

Pruebas offline/unitarias y contratos de runner. No ejecuta escrituras Wix, no cambia CMS, no realiza pagos y no acredita que el nuevo selector haya navegado correctamente en el tenant. La verificación Runtime posterior sigue siendo obligatoria.
