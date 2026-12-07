> **HISTÓRICO — NO USAR COMO ESTADO ACTUAL.** Corte 2026-12-07 09:07. Contiene instrucciones Wix Preview supersedidas. La fuente vigente es [STATE-NOW](../../STATE-NOW.md) y [AI-CONTEXT](../../AI-CONTEXT.md).

# Reconciliación documental — 2026-12-07 09:07 Europe/Madrid

## Evidencia vigente

- HEAD observado en main: ad30fedc510982a464cebaecde02d4b588d4abdb (commit 07:41:22Z). Este SHA identifica código versionado, no despliegue Wix.
- Secret scanning SUCCESS: [run 47773870219](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47773870219).
- Backend offline quality gates FAILURE: [run 47773870056](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47773870056).
- Wix Runtime E2E FAILURE: [run 47773870143](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47773870143); dispatch posterior FAILURE: [run 47774158976](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47774158976).
- En la rama de PR #980, [run 47775685824](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47775685824) falla al validar YAML en .github/workflows/wix-tpv-preview.yml, línea 642. Es un fallo de parseo del workflow, no un resultado Runtime.
- PR abiertas: [#979](https://github.com/nachoortegazgz/marianmadridz/pull/979) (carpetas SharePoint), [#980](https://github.com/nachoortegazgz/marianmadridz/pull/980) (Wix Preview/PTy) y [#981](https://github.com/nachoortegazgz/marianmadridz/pull/981) (actualización documental anterior, basada en un corte obsoleto). PR #978 y #977 están fusionadas.

## Decisión y certeza

**NO-GO comercial.** No hay Wix Preview/Runtime PASS verificado. GitHub main no demuestra instalación en Wix ni sincronización Git↔Wix. CI offline, Secret scanning, CLI autenticado, Preview, Playwright y Runtime son estados separados. Una PR abierta no es código integrado.

Las decisiones del propietario sobre acceso TPV se mantienen: visibilidad de página gobernada por Wix nativo; no añadir RBAC paralelo en WebMethods. Mantener explícito el riesgo ya aceptado de invocación directa de WebMethods y no describirlo como protegido por la visibilidad de página.

## Checklist inmediata

1. Corregir YAML de workflow en PR #980 (línea 642) y validar el controlador PTY/self-test contra la salida real del CLI.
2. Obtener Backend offline quality gates y Secret scanning SUCCESS sobre el SHA final.
3. Obtener autenticación CLI y creación real de Wix Preview SUCCESS; no usar el dominio publicado como fallback.
4. Ejecutar bridge-smoke read-only y Playwright autenticado en Preview.
5. Solo después, ejecutar writers expresamente autorizados con testRunId, traceId y read-back.
6. Validar Bookings (#211), TPV, conciliación operativa (#416, #972), Capa 3 (#979), SIF/VERI*FACTU (#209) y seguridad del bridge calendario (#164).
7. Mantener NO-GO hasta completar gates técnicos, fiscales, hardware y aceptación del propietario.

## Alineación documental requerida

En el siguiente cambio documental coordinado:
- STATE-NOW y RELEASE-READINESS deben reflejar este corte, no métricas anteriores.
- DEPLOYMENT-PENDING-CHECKLIST debe ser una checklist activa, no una redirección; QA-TESTING-POLICY e INDEX deben coincidir.
- PROJECT-DIRECTIVES, PROJECT-CANON y TPV-UNIFIED-FLOW deben preservar la separación main/PR/Runtime y la decisión de acceso TPV del propietario.
- SEVEN-MILESTONE-CLOSEOUT-PLAN debe anteponer G0 de recuperación YAML/PTy y Preview.
- README, AI-ENTRYPOINT y AI-INDEX deben dirigir a las fuentes operativas actuales.
- Los snapshots supersedidos deben quedar como históricos o referencias, no como instrucciones vigentes.

## Alcance y límites

Este PR solo incorpora esta reconciliación de evidencia y una propuesta de alineación. No modifica código de aplicación, CMS, Wix Runtime, automatizaciones del negocio, reservas, pagos ni datos operativos. No fusiona PR ni cierra issues. No se afirma que la actualización completa de los documentos rectores esté aplicada: requiere un diff coordinado posterior y revisión humana.
