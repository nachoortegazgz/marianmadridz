# Estado actual — Marian Madrid

**Corte de evidencia:** 2026-12-08.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Rama principal:** `main` · **HEAD observado:** `924c5d6ff2b01275e5f6bd2fb1e9b58a655448d0`.  
**Sitio Wix:** `www.marianmadrid.es` · **MetaSite:** `188bed94-177c-4bc9-a9f0-35080d874f3e`.  
**Release:** **NO-GO comercial**.

Este archivo registra el último estado comprobado de GitHub y Wix. No deducir despliegue, Runtime, persistencia ni aceptación operativa a partir de CI offline. Los snapshots anteriores se conservan como evidencia histórica, no como estado actual.

## 1. GitHub y CI

- PR #1036: MERGED en `main`; merge commit `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`.
- PR #1037: MERGED en `main`; commit `924c5d6ff2b01275e5f6bd2fb1e9b58a655448d0`.
- Backend offline quality gates, run [47955595087](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47955595087): SUCCESS. Salida observada: 123 suites, 1.101 PASS, 0 FAIL; Layer 1: 40 suites / 548 PASS / 0 FAIL; Layer 2: 21 suites / 271 PASS / 0 FAIL; verificadores SDK, ESLint y npm audit SUCCESS.
- Secret scanning / Gitleaks full-history, run [47955595297](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47955595297): SUCCESS.
- PR #1038 `feat/verifactu-oss`: abierta en Draft, base `main`, HEAD `6435e8016b1998ea8963db9035ea9f86bf8c3eac`. Tres archivos, 166 adiciones, 0 eliminaciones. CI offline run [47957517612](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517612) SUCCESS; Gitleaks [47957517571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517571) SUCCESS. Compatibilidad CJS Node comprobada para `@verifactu-js/core`, `validation`, `qr` y `xml`; no acredita compatibilidad con Wix Velo Runtime. `npm audit` y carga del informe constan como SKIPPED en esa ejecución.
- PR #1039 [`chore: doble pasada de limpieza de TPV y documentación`](https://github.com/nachoortegazgz/marianmadridz/pull/1039): abierta en Draft contra `main`, sin fusionar. Propone retirar el filtro backend duplicado de staff/rol para MEMBER, eliminar el wrapper `requireTpvOperator` sin consumidores, retirar sus errores públicos y consolidar documentación. No modifica Wix/CMS. Verificar los checks en el HEAD vivo de la PR antes de integrar; no asumir que esta rama está desplegada.

## 2. Wix y CMS — lectura real

- [Verificado en Wix] Sitio en estado **Draft**, Editor Clásico y Velo habilitado. Wix Bookings, Wix Payments, Wix Stores Catalog V3 y Wix Invoices V1 instalados.
- [Verificado en Wix] Inventario: 42 colecciones, 13 NATIVE y 29 WIX_APP. La API de uso de datos informó 290 items LIVE en colecciones NATIVE y 7 items SANDBOX.
- [Verificado en Wix] `MapaStaff`: colección NATIVE, revisión 144, 52 campos; 7 items LIVE y 5 SANDBOX. Los cinco campos SIF añadidos existen con los tipos correctos: `sistemaInformaticoNombre:TEXT`, `idSistemaInformatico:TEXT`, `numeroInstalacion:TEXT`, `tipoUsoPosibleSoloVerifactu:BOOLEAN` e `indicadorMultiplesOT:BOOLEAN`.
- [Verificado en Wix] Las 13 colecciones NATIVE tienen permisos ADMIN para read/insert/update/remove. Incluyen `ConfigRegistroJornada`, ausente del snapshot antiguo del esquema.
- [Verificado en Wix] Consulta de `MapaStaff` para `CONFIG_SISTEMA_FISCAL`: cero items. El singleton fiscal no está creado.
- [Verificado en Wix] Sitio y CMS no se modificaron durante la auditoría de solo lectura ni durante la preparación de la rama Veri*Factu.

## 3. Secretos e integraciones

La consulta de Secrets Manager fue de metadatos; no se leyeron ni mostraron valores.

- Presentes: `SECRET_FISCALKEY`, `FISCAL_NIF_EMISOR`, `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID`.
- Ausentes: `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER`.
- Graph: los cinco nombres de secretos esperados están presentes; permiso site-specific efectivo y upload/read-back SharePoint no comprobados.

## 4. Hallazgos de código pendientes en main

1. **TPV y autorización:** los WebMethods TPV v3 usan `Permissions.Anyone` y delegan la visibilidad de la página en Wix. Sin embargo, `security.js::getMyCajeroContext()` exige token USER/MEMBER activo y, en el caso MEMBER, consulta `getMyStaffContext()` y exige rol de staff. Ese filtro adicional contradice la decisión vigente del propietario: Wix nativo es el único control de página/rol; no se debe exigir ficha MapaStaff ni rol adicional para operar. La atribución de identidad y el rate limit deben permanecer separados de la autorización.
2. **Ruta legacy de caja/fiscal:** `cajas.web.js::registerManualTransaction()` conserva `requireCajero()` y una consulta de staff para operaciones presenciales. No confundirla con los WebMethods TPV v3; debe revisarse su uso y su contrato antes de retirarla.
3. **Writers fiscales:** `eventLog.js::registrarEventoEconomico()` requiere `CONFIG_SISTEMA_FISCAL` y falla de forma cerrada si falta. `cajas.web.js::registerManualTransaction()` mantiene otra ruta fiscal que valida clave/NIF y depende de un firmador externo. Al faltar los dos secretos de firmador, la ruta no completa la firma y deriva a recuperación.
4. **Hash/QR:** la cadena SHA-256 interna se utiliza en writers; `aeatHash.js` (especificación AEAT 0.1.2) no está conectada a esos writers. `aeatQr.js` construye URL QR y lo llama la ruta legacy; la impresión física/lectura del QR no está verificada. XML AEAT, outbox completo y mTLS no están acreditados.
5. **Lint:** `.eslintrc.json` desactiva `@wix/cli/no-invalid-backend-import`; por tanto, ESLint SUCCESS no cubre esa regla.
6. **Documentación CMS:** el snapshot detallado de `ESQUEMA_CMS.md` conserva revisiones y recuentos históricos del 27-11; solo MapaStaff se refrescó el 08-12. No tratar sus agregados como inventario live completo.

## 5. Runtime y aceptación

- [No comprobado] Sincronización de `main` con Wix Draft/Preview y publicación.
- [No comprobado] Smoke público del sitio.
- [No comprobado] E2E autenticado de reservas simples/duales, TPV, devoluciones, caja, Ticket X y Cierre Z en Wix Runtime.
- [No comprobado] Persistencia/read-back de operaciones TPV en Runtime.
- [No comprobado] SharePoint real, hardware (impresora, cajón, datáfono) y aceptación operativa.
- [No comprobado] Alta de `CONFIG_SISTEMA_FISCAL`, firma real, conformidad fiscal y activación Veri*Factu.

## 6. Decisiones e invariantes

- GitHub `main` gobierna el código versionado; no acredita despliegue Wix.
- Wix Apps gobierna Bookings, Orders, Payments y catálogo nativo; CMS propio conserva ledgers y proyecciones propias.
- Wix controla la visibilidad/rol de la página TPV. No duplicar esa decisión con roles, staff o MapaStaff en el backend TPV.
- Mantener autenticación/atribución técnica separada de autorización de negocio; no aceptar visitantes anónimos como identidad de operador.
- Importes en céntimos enteros; idempotencia, locks liberables, trazabilidad y ledgers append-only.
- Cierre Z manual, arqueo desglosado por medio y segundo conteo cuando corresponda.
- No borrar ni sobrescribir movimientos, asientos o cierres finalizados.
- No activar firmador, cargos externos ni remisiones AEAT sin configuración y autorización reales.

**Decisión vigente: NO-GO comercial.**

## 7. Documentación rectora

- [AI-CONTEXT](AI-CONTEXT.md): contexto compacto y autoridad.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato TPV y Cierre Z.
- [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md): backlog detallado de hallazgos TPV.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md): QA y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md): gates GO/NO-GO.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): ejecución de gates pendientes.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): esquema histórico con alcance explícito.
