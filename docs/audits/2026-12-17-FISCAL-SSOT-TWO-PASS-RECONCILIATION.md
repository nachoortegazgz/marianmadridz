# Auditoría de reconciliación y limpieza — dos pasadas (2026-12-17)

## Resultado ejecutivo

Se completaron dos pasadas estáticas sobre el HEAD de `main` (`12a9c36967c15650d8305477a86a33175e799e20`). El resultado es una reconciliación documental y un inventario verificable de deuda fiscal. No se ha certificado la migración fiscal global ni se han borrado compatibilidades activas.

## Pasada 1 — inventario de código y contratos

- Confirmado: `secretAccess.js` expone `getFiscalIssuerConfig`, valida el JSON con allowlist cerrada, valida NIF/razón social/domicilio/SIF/flags/fecha/series y aplica caché limitada a 30 segundos con fallo cerrado.
- Confirmado: `eventLog.js` todavía contiene `_buildFiscalSystemConfig` y `_getFiscalSystemConfig`, con consulta de `MapaStaff` por `recordType=CONFIG_SISTEMA`.
- Confirmado: `fiscalAggregator.web.js` conserva `_getBusinessTaxId` basado en `MapaStaff`.
- Confirmado: `events.js` conserva `_getEmisorFiscal` basado en `FISCAL_NIF_EMISOR` y `EMISOR_FALLBACK_NAME`.
- Confirmado por el inventario histórico del repositorio: `cajas.web.js` conserva consumidores legacy de secretos fiscales y firma; no se debe retirar el secreto hasta resolver todos sus callers.
- No demostrado: uso efectivo de las series F1/F2 por todas las rutas de numeración.
- Riesgo de pruebas: existen contratos y fixtures que esperan el comportamiento legacy; cambiar producción sin migrar esos contratos generaría una falsa cobertura.

## Pasada 2 — higiene, consistencia y seguridad

- Corregida la documentación de `AEAT-CANONICAL-FISCAL-SNAPSHOT.md`: diferencia el contrato canónico objetivo de la adopción parcial observada.
- Actualizada `DEPLOYMENT-PENDING-CHECKLIST.md` con las migraciones concretas, pruebas y evidencia requeridas.
- Actualizado `STATE-NOW.md` con el estado real y las barreras que permanecen vigentes.
- No se borró código que aún tiene consumidores; no se modificaron serializadores, hashes históricos, lógica criptográfica, escritores ni contratos públicos sin pruebas de equivalencia.
- No se modificaron Wix CMS, secretos almacenados, SharePoint, Power Automate, ACL, cron, publicación ni datos de negocio.

## Pendientes que permanecen abiertos

1. Migrar `eventLog.js`, `fiscalAggregator.web.js` y `events.js` al resolver compartido con pruebas de contrato.
2. Auditar todos los callers de `cajas.web.js` y cerrar el consumo legacy antes de retirar secretos.
3. Demostrar propagación F1/F2 a todos los numeradores.
4. Ejecutar Layer 1/Layer 2, suite completa, ESLint, validador AEAT y Gitleaks en el nuevo HEAD.
5. Verificar el secreto real en Wix sin revelar su valor y ejecutar validación Runtime aislada; esto no se resuelve desde el repositorio.

## Invariantes

`RAW_SOURCE_CAPTURE_MODE="disabled"`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; **RELEASE: NO-GO**.

**Conclusión:** dos pasadas completadas para auditoría y saneamiento documental. La deuda fiscal de código sigue abierta y no se declara cerrada artificialmente.
