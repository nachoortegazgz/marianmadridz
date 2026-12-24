# Contrato histórico retirado — QAE2ESimulaciones

<badge>RETIRED — 2026-12-24</badge>

El subsistema específico de anotaciones E2E CMS `QAE2ESimulaciones` ha sido retirado del código activo mediante la rama `refactor/remove-qae2e-annotations-realistic-tpv-e2e-v4`.

Se eliminaron el WebMethod writer/read/cleanup, el core de validación/proyección, la configuración de sync, el bridge `QA_ANNOTATION_CREATE` del TPV, los scopes CMS dedicados y el dominio `qaAnnotations` de SharePoint. El runner TPV ya no depende de esta colección: genera un informe local JSON con resultados, identificadores sintéticos, SHA, trazas y read-back.

**Datos Wix:** esta retirada es exclusivamente de código. No se ha eliminado la colección física `QAE2ESimulaciones`, no se han modificado sus permisos y no se ha borrado ni alterado ninguna fila histórica. No usar la colección como almacén de evidencia activa ni intentar limpiarla automáticamente.

**Ejecución QA vigente:** el runner `scripts/wix-published-site-tpv-e2e.mjs` permite simulacros realistas sobre Published LIVE con el cliente de prueba configurado en secretos y acknowledgement explícito del propietario. Test Site sigue siendo read-only porque comparte CMS. El runner usa pagos offline/manuales; no invoca PSP externo. Notificaciones y automatizaciones deben estar contenidas. AEAT/SIF/Veri*Factu permanece aislada, con writers y comunicaciones externas deshabilitados.

Este documento se conserva solo para explicar la retirada y preservar la trazabilidad histórica. No constituye un contrato activo ni autoriza escrituras CMS, SharePoint o Wix Apps.
