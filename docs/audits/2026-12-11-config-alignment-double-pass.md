# Auditoría de alineación y limpieza — doble pasada
**Fecha:** 2026-12-11  
**Base inspeccionada:** `main` `656462ee480c489f68b5bf51251ca400792027c1`  
**Rama de documentación:** `chore/config-alignment-double-pass-20261211`

## Resultado ejecutivo
La configuración compartida de código ya refleja las decisiones de negocio vigentes en los puntos inspeccionados: no hay flags globales fiscales de habilitación, no hay lista de roles TPV en `internalConfig.js`, y la identidad TPV v3 autentica/atribuye `USER/MEMBER` sin replicar roles. La limpieza segura elimina contradicciones documentales y una sección duplicada de acceso TPV. No se ha borrado código funcional porque los candidatos aparentes conservan consumidores identificados.

## Pasada 1 — configuración y símbolos
- `internalConfig.js`: existen `PRODUCTION_CUTOVER_DATE = "2027-01-01"` e `isProductionDate()`; la comparación se realiza con la zona horaria `SDK_CONFIG.TZ`. No existe `CUSTOMER_NOTIFICATIONS_ENABLED`.
- `internalConfig.js`: no se encontraron `FISCAL_RUNTIME_POLICY`, `LEDGER_WRITES_ENABLED`, `ACCOUNTING_LEDGER_WRITES_ENABLED` ni `ALLOW_SIMULATION_RECORDS`.
- `STAFF_CLOCKING_CONFIG` conserva `WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; el módulo `horario.web.js` consume estos flags. No se retiran.
- `security.js::getTpvIdentityContext()` exige token activo `USER/MEMBER`; no consulta rol, staff ni `MapaStaff`.
- `tpvOperatorContext.js` consulta `MapaStaff` solo para nombre visible opcional. No es autorización.
- No se localizó un filtro funcional de roles TPV en `internalConfig.js` ni en el contexto TPV compartido.

## Pasada 2 — consumidores, duplicidades y deuda
- `cajas.web.js::registerManualTransaction()` mantiene consumidores mediante `registerBookingPayment()` y su wrapper legacy. También usa `requireCajero()`, configuración fiscal, firma/QR y un contrato de ledger propio.
- `eventLog.js::registrarEventoEconomico()` mantiene consumidores desde `events.js` para eventos de pedidos, reembolsos/rectificaciones. Tiene contrato fiscal y de persistencia distinto.
- Por tanto, los dos escritores no se borran ni se fusionan por semejanza: la unificación exige inventario de todos los callers, equivalencia del payload, secuencia/hash, firma/QR, idempotencia, recuperación y read-back. La llamada directa entre módulos no demuestra equivalencia semántica.
- `isCajero/requireCajero` permanecen en seguridad porque los consume la ruta legacy de caja/fiscalidad; no son guards del TPV v3.
- Se detectaron dos secciones documentales repetidas sobre acceso TPV en `docs/TPV-UNIFIED-FLOW.md`, con nombres de roles incorrectos y referencias antiguas a `getMyCajeroContext()`. Se consolidan en una única sección con los roles exactos y el símbolo actual `getTpvIdentityContext()`.
- `docs/STATE-NOW.md` contenía SHA y estado anterior a #1089; se actualiza con el SHA actual y el corte de evidencia disponible.

## Cambios de esta rama
- Actualización del estado vivo y del SHA de main.
- Alineación de nombres exactos de roles TPV en canon/directrices/flujo.
- Eliminación de la sección documental duplicada de acceso TPV.
- Registro explícito de los límites de #1089, los writers legacy y las PR abiertas.
- Sin cambios de lógica de negocio, WebMethods, hooks, CMS, datos, Wix Apps, secretos, automatizaciones, SharePoint ni publicación.

## Verificación y límites
- [Verificado en código] Inspección estática de los archivos y consumidores indicados en el SHA base.
- [No comprobado] Ejecución local de lint/tests; esta intervención usa el conector GitHub y no ejecuta Node/npm en el repositorio.
- [No comprobado] Wix Runtime, configuración efectiva de roles en Editor, sincronización del SHA con Wix, CMS read-back y efectos externos.
- No se eliminaron funciones del código porque los candidatos investigados conservan consumidores. La limpieza de código ejecutable adicional requiere un mapa exhaustivo de importaciones dinámicas, eventos Wix, llamadas externas al repositorio y contratos CMS; no se declara código muerto por ausencia en una búsqueda parcial.
