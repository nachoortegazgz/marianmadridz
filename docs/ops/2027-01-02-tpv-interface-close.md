# Cierre de implementación estética TPV — 2027-01-02

## Resultado

La ampliación del diseño responsive de la TPV se integró en `main` mediante PR #2405.

- PR: https://github.com/nachoortegazgz/marianmadridz/pull/2405
- Merge squash: `5ab6ed845fbf29184128348c39fad1b1da943534`
- HEAD de `main` verificado tras el merge: el mismo SHA.
- Rama de implementación: `style/tpv-laptop-compact-viewport`
- SHA probado por CI: `279288d30dc0839a772b437b61e3b85e6e05a522`

## Cambio integrado

- Escritorio: layout de una sola vista desde 1100 × 640 CSS px.
- Entre 640 y 699 px de alto: variante compacta para cabecera, catálogo, reservas, operaciones, ticket, pago, teclado numérico y barra inferior X/Z.
- Menos de 640 px de alto: se conserva el fallback con scroll de página.
- Tablet/móvil: flujo vertical responsive; las listas largas mantienen scroll interno.
- El cambio de `#htmlTPV.txt` es CSS-only. No se modifican markup, IDs, atributos de datos, handlers, protocolo de mensajes ni lógica de pagos, reservas o caja.

## Evidencia CI sobre el SHA exacto

Los tres checks requeridos terminaron `completed/success` sobre `279288d30dc0839a772b437b61e3b85e6e05a522`:

| Check | Run | Resultado |
|---|---:|---|
| Wix platform guards | 53215733240 | SUCCESS |
| Documentation quality / Markdown local links | 53215733252 | SUCCESS |
| Backend offline quality gates | 53215733262 | SUCCESS |

En Backend quality gates también terminaron correctamente Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, verificaciones SDK y ESLint.

## Límites de validación

- La evidencia anterior es CI estática/offline; no equivale a renderizado visual real.
- No se dispuso de sesión gráfica autenticada para Wix Editor/Preview ni de herramienta de navegador en esta ejecución.
- No se verificaron píxeles, altura efectiva del iframe, scrollbars reales, recortes en los paneles ni interacción visual con datos cargados.
- El contexto Wix consultado anteriormente situaba el sitio en Draft. No se publicó ni se desplegó el sitio como sustituto de Preview.
- No se ejecutaron cobros, notificaciones, automatizaciones, writers externos, mutaciones CMS ni remisiones AEAT.

## Checklist para cerrar Runtime

En Wix Editor Preview, con viewport de portátil (al menos 1366 × 768 y también un viewport útil de 1100 × 640):

1. Confirmar que cabecera, barra de sesión, catálogo, saldos de reservas, operaciones, ticket, pago, teclado y acciones X/Z caben sin scroll de página.
2. Confirmar que solo las listas largas muestran scroll interno y que no se cortan controles ni mensajes.
3. Repetir con banner de sincronización visible y con sesión de caja abierta.
4. Confirmar que las acciones siguen respondiendo y que los estados deshabilitados/errores conservan legibilidad.
5. Comprobar tablet/móvil en flujo vertical.
6. Registrar capturas y resultado de cada viewport antes de autorizar publicación.

**Estado:** implementación integrada y CI offline SUCCESS. Validación visual Runtime en Wix Preview: PENDIENTE. Publicación: NO autorizada por este cambio.
