# REALITY — revalidación observada 2026-12-24

- **GitHub:** `main@7dcc8f4eca81d903a45d1791ada15caee1860bd3`; PR #1758 y #1759 abiertas. La PR #1759 solo modifica documentación de aceptación TPV.
- **CI:** main SHA 7dcc8f4: Backend offline quality gates SUCCESS (51551500831); Documentation quality SUCCESS (51551500891). No acredita Runtime ni Wix deployment.
- **Wix — lectura directa 2026-12-24:** Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` devuelve **Draft**, Premium, Classic Editor, Velo enabled, EUR y Europe/Madrid. Esta lectura prevalece sobre la observación anterior de Published.
- **Dominio:** Custom Domain aparece asociado al contexto, pero no se ha consultado DNS/asignación ni verificado resolución pública en esta intervención.
- **CMS:** colecciones propias LIVE compartidas; `?rc=test-site` no aísla datos ni efectos de Wix Apps. Último inventario read-only documentado: CajaActual 0; MovimientosCaja 1 sintético not-projected; TransaccionesTPV 8 simuladas; QAE2ESimulaciones 11; ControlOperativo 63. No se ha repetido esta lectura en esta intervención.
- **ControlOperativo:** el corte documentado incluye 19 alertas de reserva cancelada pagada, 1 alerta de reconciliación de pedido y 2 claims fallidas. No se reintentaron ni modificaron.
- **TPV/UI:** código TPV v3 integrado; `#htmlTPV.txt` requiere sincronización manual en Wix Editor; no verificada.
- **Runtime:** E2E autenticado, perfiles RBAC, apertura de caja, ventas, devoluciones, concurrencia, Ticket X, Cierre Z y read-back NOT RUN. No se ejecutaron escrituras de negocio, pagos ni notificaciones.
- **Jobs:** 17 jobs declarados en `jobs.config`; la activación/ejecución Runtime no está comprobada. `runPendingCompensationsJob` está programado cada hora; issue #416 y sus disposiciones deben reconciliarse antes de una campaña escritora.
- **AEAT:** `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción, escrituras fiscales y comunicaciones externas desactivadas.
- **Decisión:** RELEASE **NO-GO**. El sitio está Draft y no existe evidencia de versión sincronizada ni aceptación Runtime. El MVP comercial puede mantenerse separado de AEAT, pero no está listo para despliegue operativo.

