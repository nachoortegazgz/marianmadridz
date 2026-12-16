# Ejecución del Plan Maestro MVP — Fases 1 a 4

**Fecha:** 2026-12-15  
**Repositorio:** nachoortegazgz/marianmadridz  
**HEAD base inspeccionado:** f658538934cea0bcb014241a02e49a08a6c5eb28  
**Sitio Wix:** 188bed94-177c-4bc9-a9f0-35080d874f3e  
**Destino SharePoint:** MarianMadridCumplimiento / MarianMadrid_RegistroFiscal  
**Decisión:** RELEASE NO-GO; fases 5 y 6 fuera de alcance.

## Resumen ejecutivo

Esta ejecución corrige el procedimiento documental de sincronización Wix Classic y el contrato de provisión del árbol RAW sintético. No declara certificadas pruebas que no se han ejecutado en Wix Runtime ni en Graph app-only.

| Fase | Clasificación | Evidencia |
|---|---|---|
| 1. Limpieza de código | SUCCESS | PR #1388/#1389 fusionadas; HEAD main f658538934cea0bcb014241a02e49a08a6c5eb28; backend, documentación y secret scanning SUCCESS. |
| 2. Wix Editor | PARTIAL | La propietaria confirma sincronización automática GitHub → Wix Classic para código Velo, excepto cinco HtmlComponents. Inventario Wix consultado; actualización manual de widgets y comprobación de permisos de página no verificadas. |
| 3. Runtime E2E | NOT SUCCESS | Se pudo leer la web pública y su catálogo, pero no se obtuvo evidencia HTTP/console de Playwright ni ejecución autenticada en Preview. Los workflows Preview requieren dispatch manual y credenciales QA privadas. |
| 4. M365 / SharePoint | PARTIAL | Sitio, biblioteca y ocho raíces identificados con ADMIN; estructura RAW inspeccionada. Faltan rutas QA en la biblioteca canónica, verificación Runtime de secretos/destino y evidencia actual de grant app-only y round-trip. |

## Fase 1 — Código

- HEAD main verificado: f658538934cea0bcb014241a02e49a08a6c5eb28.
- PR #1388 y #1389 están fusionadas.
- CI del SHA: Backend offline quality gates SUCCESS; Documentation quality SUCCESS; Secret scanning SUCCESS.
- No se ha eliminado el mapa funcional local de roles que conserva consumidores legacy ni se ha borrado la colección CMS MapaStaff. Esta decisión preserva contratos no sustituidos.

## Fase 2 — Wix Classic

- La propietaria confirma que los módulos Velo se sincronizan automáticamente desde GitHub a Wix Editor Classic. Los widgets HTML son la excepción y se copian manualmente.
- Wix GetSiteContext devuelve el sitio en Draft, con Velo habilitado; la consulta de contexto identificó TPV (yl5th), ZONA MARIAN (gn7mx), Calendario (q39h6) y Servicio (xnfr4).
- Se documentan cinco widgets que requieren actualización manual: #html1.txt, #html2.txt, #htmlAdmin.txt, #htmlTPV.txt y #htmlWidgetCustomService.txt.
- La API de inventario de páginas no devuelve la configuración de acceso nativo. No se afirma que TPV y ZONA MARIAN tengan restricciones Propietaria/Staff certificadas.
- Wix Secrets Manager devolvió metadatos de 20 nombres. Están presentes los cinco nombres base MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID y MM_GRAPH_DRIVE_ID. No se consultaron valores. MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY no aparece en el inventario.
- La presencia de secretos no demuestra que sus valores coincidan con el sitio/biblioteca canónicos ni que Wix Runtime obtenga un token Graph.

## Fase 3 — Runtime

- La navegación web permitió leer la página principal y /reserva-online; el servicio de consulta no aportó códigos HTTP ni consola de navegador. No equivale al smoke Playwright contractual.
- El sitio devuelto por GetSiteContext está en Draft. La existencia de contenido público anterior no acredita que el Draft actual esté publicado.
- No se ejecutó el workflow autenticado de TPV ni los escenarios de reservas simple/dual. No se usó storage state, no se creó reserva, pedido, pago ni movimiento de caja.
- Los workflows manuales no se consideran ejecutados por existir en el repositorio.

## Fase 4 — SharePoint y Graph

### Identidad y destino

- Identidad Primary: marian@marianmadrid.onmicrosoft.com.
- Identidad ADMIN: admin@marianmadrid.es.
- Sitio: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento.
- Biblioteca canónica: MarianMadrid_RegistroFiscal.
- Drive ID canónico: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- ADMIN pudo enumerar las ocho raíces funcionales. La identidad Primary no mostró 05 y 07 en la comprobación anterior; la visibilidad de usuario no debe confundirse con el grant app-only.

### Contrato RAW y árbol QA

- sharePointGraph.js permite RAW bajo 06, 07 y 08, e inserta _QA_SINTETICO inmediatamente después de la raíz.
- rawSharePointRouting.js define los subárboles por dominio y los segmentos AAAA/MM.
- 05_Paquetes_Gestoria_Trimestral es una ruta de paquetes trimestrales, no una raíz RAW permitida.
- El script anterior no representaba el árbol completo de rutas RAW y verificaba carpetas mensuales en 05. Se ha corregido en esta PR.
- El conector de carpetas utilizado durante la inspección crea en la biblioteca predeterminada Documentos compartidos y no permite seleccionar el Drive ID canónico. Tres carpetas vacías creadas por error en esa biblioteca se eliminaron inmediatamente. No se crearon ni modificaron documentos de negocio y no se tocó la biblioteca MarianMadrid_RegistroFiscal.
- La provisión canónica queda delegada al script PowerShell corregido, que exige una aplicación administrativa app-only separada, valida el sitio/Drive, comprueba el grant Sites.Selected: write de la app Wix y crea solo subcarpetas QA bajo raíces existentes. No modifica ACL ni crea raíces funcionales.
- El grant app-only no se volvió a consultar mediante GET /sites/{site-id}/permissions en esta sesión. La propietaria indica que está verificado en conversaciones previas; se registra como antecedente comunicado, no como nueva evidencia de esta ejecución.
- El símbolo real de apertura es openRawSyntheticCaptureWindow (no openRawSyntheticQaWindow). Exige RAW_SOURCE_CAPTURE_MODE=qa_synthetic_local y el secreto RAW_SYNTHETIC_CAPTURE_WINDOW, que no aparece en el inventario actual. El valor de código sigue siendo disabled. La entrega Graph además permanece bloqueada por EXTERNAL_INTEGRATION_READ_ONLY=true y por la ausencia de MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY. No se sortearon estos gates ni se abrió la ventana.
- No se ejecutó upload Graph, read-back SHA-256, recibo DELIVERED ni replay de cuarentena.

## Cambios de esta PR

1. Alinear Provision-MarianaMadridRawQaTree.ps1 con las rutas exactas de rawSharePointRouting.js y syntheticQaPath().
2. Excluir la raíz 05 del árbol RAW.
3. Separar la aplicación administrativa app-only con certificado de la aplicación Wix Sites.Selected: write.
4. Corregir el runbook para reflejar sincronización automática de Velo en Wix Classic y actualización manual de widgets.
5. Corregir la checklist de provisión para las raíces 06/07/08.

## Invariantes preservados

- RAW_SOURCE_CAPTURE_MODE = disabled.
- EXTERNAL_INTEGRATION_READ_ONLY = true.
- MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY permanece ausente/no activada.
- AEAT_TPV_FISCAL_WRITES_ENABLED = false.
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false.
- STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false.
- BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false.
- La implementación fiscal legacy de `cajas.web.js` está retirada; sus wrappers permanecen fail-closed. La migración de `citasManager.confirmPayment` al writer canónico sigue pendiente.
- Sitio sin publicación nueva; no se ejecutaron pagos, ventas, reembolsos, reservas ni cierres.

## Criterio de cierre

Las fases 1–4 no pueden clasificarse todas como SUCCESS hasta obtener evidencia de actualización manual de los cinco widgets y permisos nativos de página (fase 2), Playwright read-only y Preview autenticado (fase 3), y grant app-only + rutas QA en la biblioteca canónica + token Runtime + round-trip sintético SHA-256 (fase 4).
