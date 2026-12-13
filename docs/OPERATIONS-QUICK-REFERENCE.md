# Guía operativa rápida — Marian Madrid

**Revisión documental:** 2026-12-13. Estado y evidencias operativas: [STATE-NOW](STATE-NOW.md). Los datos Wix/M365 de esta guía son el último corte registrado el 2026-12-12 y no se han revalidado en esta pasada.

## Autoridad y arquitectura

- Wix es SSOT de operaciones y datos nativos: Bookings, Stores, Payments, Invoices, catálogo y CMS.
- Wix CMS contiene entidades propias, ledger y proyecciones. Los esquemas no prueban que todos los datos legales se capturen.
- SharePoint es la capa externa de archivo/consulta y evidencia; no origina ni corrige operaciones Wix.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.

## Última evidencia técnica disponible (corte 2026-12-12; no revalidada contra Wix/M365)

- HEAD actual observado en GitHub `main` durante la revisión documental del 2026-12-13: `bbc453958ca2014c12cfc08190ada83f85876177`. Esto identifica el código versionado, no la revisión desplegada en Wix.
- Último corte de inventario Wix/M365 descrito en STATE-NOW: 2026-12-12. Los datos siguientes son históricos hasta una nueva lectura live.
- Wix Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`; estado devuelto: `Draft`; EUR; `Europe/Madrid`.
- Inventario online: 9 apps nativas y 42 colecciones CMS.
- Colecciones operativas críticas incluyen `MovimientosCaja`, `LibroAsientosContablesDetalle`, `TransaccionesTPV`, `CajaActual`, `CitasF2`, `ControlOperativo` y `RegistroIntegracion`.
- Capa 3: `EXTERNAL_INTEGRATION_READ_ONLY=true`. No preparar outbox ni entregar paquetes a Graph/SharePoint.
- Fiscal TPV v3: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`. No se crea ledger/outbox AEAT desde ventas TPV v3 hasta aprobar los gates fiscales.
- Writer legacy de reservas: `cajas.web.registerBookingPayment` sigue activo para recuperaciones; puede escribir `MovimientosCaja` y generar firma/QR TEST_EXTERNAL. No confundir con TPV v3 ni desactivarlo sin migracion y pruebas.
- SharePoint: sitio `MarianMadridCumplimiento`; bibliotecas `MarianMadrid_RegistroFiscal` y `Documentos`. La identidad efectiva Graph y los permisos efectivos siguen pendientes de verificación.
- `jobs.config` declara 15 tareas. Varios cron jobs escriben operaciones/proyecciones; no certificar solo lectura global.

## Reglas de seguridad

- No ejecutar cron jobs manualmente como test.
- No desactivar automatizaciones/notificaciones de negocio sin ventana aprobada y plan de continuidad.
- No tratar Wix Preview como sandbox sin verificar datos y efectos.
- No escribir CMS/SharePoint, crear reservas/pedidos/pagos/facturas, ni enviar datos AEAT durante pruebas read-only.
- No exponer secretos, storage state ni datos personales en logs/evidencias.
- Mantener `TEST_EXTERNAL` aislado; `PRODUCTION` no aprobado.
- La retención de `ControlOperativo` es observacional: `cleanAuditLogs` y `cleanExpiredBookingControl` cuentan candidatos, no purgan filas.

## Próximas prioridades

1. Reconciliar permisos CMS y SharePoint/Graph por identidad y operación.
2. Auditar cron jobs, webhooks, Wix Automations, apps nativas y notificaciones.
3. Completar matriz de campos Wix→SharePoint y evidencias legales.
4. Acreditar publicación/Preview y SHA Velo; resolver el HTTP 404 público sin inferir su causa.
5. Validar AEAT/Veri*Factu contra contratos oficiales en TEST_EXTERNAL, sin activar producción.
6. Diseñar por separado la migración de pagos de reservas al contrato TPV v3.

Consultar [INDEX](INDEX.md) para contratos y auditorías especializadas. No usar snapshots históricos como estado actual.
