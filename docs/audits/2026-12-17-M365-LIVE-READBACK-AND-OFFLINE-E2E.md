# Auditoría M365 live read-back y E2E offline

**Fecha:** 2026-12-17 16:08 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base:** `c504064fa05ac4438553a2f06f46f790765720e8`

## Alcance y seguridad

Read-back autenticado de SharePoint y revisión de CI offline. Sin escrituras Wix CMS, Bookings, TPV, AEAT, SharePoint o Power Automate. Sin notificaciones externas, publicación ni activación de flujos.

## SharePoint

- Sitio resuelto: `MarianMadridCumplimiento`.
- Biblioteca `MarianMadrid_RegistroFiscal` presente.
- Listas presentes: `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter`, `MM_IntegrationHealth`.
- Lectura de filas: 0 elementos en cada lista.
- Esquema físico de columnas, unicidad, índices, retención y ACL efectivas: no comprobados.
- No se insertaron elementos de prueba en el tenant.

## Wix y CI offline

Sitio Marian Madrid: Editor clásico, Velo habilitado, Draft. Apps observadas: Bookings, Stores V3, Payments, Gift Cards, Invoices V1, Members Area, Forms & Payments, Blog y Promote SEO.

CI asociado al HEAD base:

- Layer 1: 56 suites, 724 PASS, 0 FAIL.
- Layer 2: 63 suites, 555 PASS, 0 FAIL.
- Suite completa: 192 suites, 1.609 PASS, 0 FAIL.
- Reservas simples: 3/3; reservas duales: 7/7.
- Mantenimiento CMS Draft: 3/3; hooks CMS: 41/41.
- SharePoint Graph offline: 11/11; round-trip RAW offline: 3/3.
- SDK Wix, ESLint, Gitleaks y documentación: SUCCESS.

Ejecuciones:
- Backend: https://github.com/nachoortegazgz/marianmadridz/actions/runs/50074504235
- Secret scanning: https://github.com/nachoortegazgz/marianmadridz/actions/runs/50074512740
- Documentation: https://github.com/nachoortegazgz/marianmadridz/actions/runs/50074504457

Las pruebas Graph y Wix usan mocks/adaptadores offline. No acreditan escrituras tenant, ejecución de Power Automate ni Wix Preview/Runtime.

## Bloqueos y decisión

El mantenimiento CMS Draft ya expone CRUD individual para colecciones propias con autorización servidor, scope de un solo uso, control de versión y read-back. Se mantienen protecciones específicas contra borrado de eventos webhook, locks activos y singleton de caja.

Se conservan los gates de efectos externos: notificaciones desactivadas, RAW Graph read-only, AEAT productivo no habilitado y flujos PA no activados. No se modificaron flags ni ACL.

## Pendientes comprobables

1. Inspeccionar columnas, tipos, opciones, unicidad e índices de las cuatro listas.
2. Verificar ACL efectivas por lista y principal de Power Automate.
3. Obtener inventario real de PA-01..PA-05, owners, conexiones, triggers y run history.
4. Implementar un test offline específico de escritura/read-back de elementos en las listas técnicas; las pruebas actuales verifican transporte Graph de archivos y contratos, no el alta de filas SharePoint.
5. Ejecutar Wix Preview/Runtime solo cuando esté disponible el workflow autorizado y la prueba esté aprobada.

**Dictamen:** CI offline satisfactorio; SharePoint lista-existence read-back confirmado; E2E tenant/Power Automate no certificado.