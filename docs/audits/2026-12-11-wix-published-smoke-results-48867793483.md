# Resultado del smoke Wix Published Site — 2026-12-11

**Workflow:** [Wix Published Site Runtime — Read Only](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483)  
**Commit probado:** `d393df8b68f9faff8893121050e1141c8cc09e2e`  
**Destino:** `https://www.marianmadrid.es`  
**Modo:** anónimo, `published`, `read-only`, sin storage state.

## Resultado

**Resultado: `FAIL_SITE_SMOKE`**

La infraestructura de test se instaló y arrancó correctamente:
- Node/npm y dependencias bloqueadas: SUCCESS.
- Contrato offline del workflow: 11 tests PASS / 0 FAIL.
- Barrera `PUBLISHED_RUNTIME_GATE=ANONYMOUS_READ_ONLY`: SUCCESS.
- Playwright y Microsoft Edge instalados; prueba de lanzamiento: SUCCESS.
- El smoke navegó al destino real, pero la página raíz respondió **HTTP 404**.

## Reporte anonimizado

Artifact GitHub: [wix-published-site-runtime-48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483/artifacts/16567060256).

| Métrica | Resultado |
|---|---:|
| Páginas inspeccionadas | 1 |
| HTTP raíz | 404 |
| Wix SITE_CONTAINER / PAGES_CONTAINER | 0 / 0 |
| Errores JS de página | 0 |
| Fallos de navegación | 1 |
| Fallos de recursos same-origin | 0 |
| Errores de consola | 1 |
| Widgets Bookings detectados | 0 |
| Escrituras de negocio invocadas por el runner | 0 |

El único fallo de navegación registrado es `HTTP_404`; el error de consola corresponde a la respuesta HTTP 404. El cuerpo no presentó los contenedores Wix esperados. No se pudo evaluar el widget de reservas porque no se detectó una página Wix válida.

## Interpretación y límites

- [Verificado en Runtime publicado] El host `www.marianmadrid.es` respondió HTTP 404 en esta ejecución.
- [Verificado en Wix GetSiteContext] El sitio consta como Draft, Editor Clásico, Velo habilitado.
- [No comprobado] Si el 404 se debe a falta de publicación, configuración de dominio/DNS, routing u otra causa. No se modifica DNS ni se publica Wix para ocultar el fallo.
- Este smoke no prueba el código Draft ni el Preview Sandbox. Tampoco es un fallo de lógica de reservas/TPV: no llegó a cargar una página Wix.
- No se ejecutaron reservas, ventas, pagos, refunds, apertura/cierre de caja, WebMethods de negocio, CMS writes ni automatizaciones.

## Diagnóstico de dominio disponible desde la integración

La API oficial [List Connected Domains](https://dev.wix.com/docs/api-reference/account-level/domains/connected-domains/connected-domain-v1/list-connected-domains) exige una API key de nivel cuenta y documenta que no admite la autorización estándar. La integración Wix disponible en esta sesión no expone esa API key de cuenta. Por tanto, no he intentado la consulta ni afirmo que DNS/conexión de dominio esté correcta o incorrecta. La verificación de conexión debe hacerse en Wix Dashboard por el propietario o mediante una sesión autorizada de administración de dominios.

## Próxima acción segura

1. Revisar en Wix Dashboard/Editor el estado de publicación y la conexión de `www.marianmadrid.es` al sitio correcto; comprobar también el dominio apex por separado.
2. No publicar desde esta automatización. La publicación y el cambio de dominio requieren decisión explícita del propietario.
3. Ejecutar manualmente el workflow Preview Sandbox autenticado `workflow_dispatch` con URL copiada de Editor Preview y el secreto privado ya validado. La integración GitHub disponible en esta sesión no expone dispatch.
4. Mantener el smoke LIVE fallando hasta que la URL publicada entregue una página Wix válida; no convertir 404 en PASS ni en advertencia.

## CI del commit

- Backend offline quality gates: SUCCESS, [run 48867793575](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793575).
- Secret scanning: SUCCESS, [run 48867793445](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793445).
- Published Site Runtime smoke: FAILURE por HTTP 404, [run 48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483).

**Estado comercial/fiscal:** NO-GO. **Fiscal:** `TEST_EXTERNAL` exclusivamente; `PRODUCTION` bloqueado.
