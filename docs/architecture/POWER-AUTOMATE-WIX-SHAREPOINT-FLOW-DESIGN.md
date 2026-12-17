# Diseño de flujos Power Automate — biblioteca original MarianMadrid_RegistroFiscal

**Fecha:** 2026-12-17. **Estado:** diseño corregido; no desplegado ni certificado.  
**Documento rector detallado:** [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).

## Decisiones vinculantes

- Wix es SSOT y Wix backend/Graph es el único writer de archivos RAW.
- Destino documental único: sitio MarianMadridCumplimiento, biblioteca MarianMadrid_RegistroFiscal.
- No se utiliza ni se crea _QA_SINTETICO, sitio QA externo, biblioteca Documents ni otro destino de pruebas.
- La carpeta _QA_SINTETICO histórica no se declara eliminada: queda fuera del diseño y su eliminación física exige inventario y autorización.
- Power Automate observa, valida, concilia, registra incidencias técnicas y alerta. No crea, modifica, mueve, renombra ni elimina archivos fuente; tampoco escribe de vuelta en Wix.
- Los flujos permanecen deshabilitados hasta inventario, permisos, pruebas y aprobación.

## Rutas de fuentes

El único router es src/backend/exports/rawSharePointRouting.js. Los diez dominios son bookings, orders, payments, tpv, cash, refunds, invoices, documents, inventory y labor. Ocho subcarpetas RAW están bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw; inventory utiliza 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente; labor utiliza 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales. La partición mensual procede de occurredAt fuente, no exportedAt. No anteponer _QA_SINTETICO.

## Catálogo PA-01..PA-05

| ID | Nombre | Trigger | Acciones |
|---|---|---|---|
| PA-01 | MM-Raw-Ingest-Monitor | SharePoint When a file is created (properties only), biblioteca canónica | Leer propiedades, validar ruta/dominio/MIME/tamaño/IDs, registrar recibo en lista técnica aprobada. No crear ni cambiar archivo. |
| PA-02 | MM-Raw-Reconcile | Recurrence manual/deshabilitada al inicio | Conciliar recibos y estados. Consulta Wix solo mediante endpoint GET-only aprobado; sin endpoint, limitarse a evidencia SharePoint. No reintentar transporte. |
| PA-03 | MM-Raw-Document-Verify | Child flow desde PA-01 o evento documental | Verificar metadatos, referencia, tamaño, MIME y hash declarado frente al recibo del writer. No cambiar bytes ni metadatos. |
| PA-04 | MM-Raw-DeadLetter | Scope de error PA-01/02/03 | Registrar error técnico minimizado y deduplicado en lista técnica. No almacenar payload ni modificar fuente. |
| PA-05 | MM-Raw-Health | Recurrence deshabilitada al inicio | Medir pendientes, dead-letter, fallos y read-back faltante; alertar con IDs técnicos sin PII. |

## Listas técnicas propuestas

MM_IntegrationEvents, MM_IntegrationDeadLetter, MM_IntegrationHealth y MM_IntegrationReconciliation son nombres propuestos, no listas cuya existencia se haya verificado. Solo se crearán tras inspeccionar biblioteca, permisos, retención, columnas e índices. PA podrá escribir únicamente en estas listas con identidad dedicada; no tendrá permisos de escritura en la biblioteca de fuentes.

## Conectores y seguridad

- SharePoint estándar para trigger/lectura de propiedades y acceso a listas técnicas.
- Power Automate Management y Power Platform Admin V2 para inventario/ALM cuando las acciones estén disponibles en el entorno.
- Wix GET-only/custom connector solo si endpoint, autenticación, DLP y licencia se verifican. No asumir licencia premium.
- Nunca trigger HTTP Anyone, secretos en variables de texto ni credenciales en el repositorio.
- Secure Inputs/Outputs, mínimos privilegios, ACL laboral separada, connection references y propietarios documentados.
- No usar conexiones personales como identidad de servicio de producción.

## Aceptación

1. Inventario real de soluciones, flows, owners, triggers, acciones, conexiones, DLP y run history.
2. Permisos efectivos: PA read-only en biblioteca y escritura únicamente en listas técnicas autorizadas.
3. Pruebas de rutas allowlisted, duplicados, fechas ausentes, hash divergente, timeout incierto, 403 de escritura en fuentes y logs sin PII.
4. Wix Graph con destino canónico, create-only y read-back SHA-256 verificados separadamente.
5. Exportación real de solución sin secretos y aprobación formal.

## Estado

No se ha acreditado la existencia ni ejecución de PA-01..PA-05 en el tenant. La arquitectura y los nombres anteriores son diseño. Mantener RAW_SOURCE_CAPTURE_MODE=disabled, EXTERNAL_INTEGRATION_READ_ONLY=true, escritores fiscales/TPV/caja/laborales deshabilitados y RELEASE NO-GO. No publicar Wix ni activar flujos por CI verde o por esta actualización documental.

La implementación detallada, archivos de repositorio, fases y pruebas están en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).
