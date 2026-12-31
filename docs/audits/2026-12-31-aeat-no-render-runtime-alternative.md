# Alternativa de Runtime AEAT QA sin Render

**Fecha:** 2026-12-31  
**Estado:** Runtime interno efímero verificado PASS en GitHub Actions, run `53027612682` (push) y run `53027623461` (pull_request). No acredita Wix Runtime ni tráfico externo AEAT.

## Decisión
Usar GitHub Actions + service containers para la batería QA y el Runtime interno efímero. Es la única vía inspeccionada que aprovecha la infraestructura ya conectada al repositorio y no requiere crear cuenta de proveedor, añadir tarjeta ni contratar recursos persistentes.

El workflow genera primero los fixtures UBL con `scripts/generate-ubl-xsd-fixtures.mjs` usando Node 24, y enmascara los secretos criptográficos efímeros mediante `::add-mask::` antes de escribirlos en `GITHUB_ENV`. El workflow `.github/workflows/aeat-disposable-runtime-e2e.yml` levanta PostgreSQL 16 como service container, construye la imagen Docker real del gateway, arranca API y worker en contenedores, comprueba `/healthz`, verifica el esquema creado en PostgreSQL y comprueba que el endpoint de jobs rechaza solicitudes cuando el transporte externo está deshabilitado. Ejecuta también la suite existente de XML/XSD y seguridad.

GitHub documenta los service containers como recursos Docker efímeros por job, accesibles desde el runner y destruidos al finalizar. Esto encaja con pruebas de integración reproducibles, no con hosting permanente.

## Límites
- El Runtime es efímero y no proporciona URL pública estable para Wix.
- No acredita Wix→gateway desde una instancia Wix desplegada.
- No carga certificado mTLS, no habilita `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED`, no contacta AEAT y no demuestra aceptación externa.
- No conserva una base de datos tras el workflow; los datos son QA descartables.
- El Runtime interno queda PASS tras la ejecución de GitHub Actions; no declarar E2E externo ni aceptación AEAT.

## Alternativa si se necesita un endpoint público persistente

Railway es la alternativa con menor fricción de alta para un siguiente paso: su plan Free declara $5 de crédito de uso mensual, sin tarjeta, hasta tres servicios, PostgreSQL, dominio `*.up.railway.app` y servicios que duermen al quedar inactivos. La documentación indica que los servicios y DB se duermen por inactividad de tráfico saliente; un worker que consulta continuamente la cola puede impedir el reposo y consumir crédito. No es adecuado prometer disponibilidad permanente en Free ni un coste cero garantizado.

Fly.io ofrece Machines y Postgres administrado por el usuario, pero su oferta gratuita requiere tarjeta para el crédito de $5 y el consumo de máquinas/almacenamiento se factura. No resuelve el bloqueo de billing sin un método de pago.

## Secuencia recomendada
1. Validado: PR #2355 ejecuta Runtime API+Postgres+worker idle en GitHub Actions, sin Render.
2. Ejecutar el flujo Wix con mocks/contratos y dejar explícita la frontera de Runtime externo.
3. Si se exige URL pública para Wix QA, crear un proyecto separado en Railway Free solo después de confirmar elegibilidad de cuenta y límites; desplegar API y Postgres en QA, mantener worker dormido/aislado o con control estricto de consumo. No desplegar ni configurar Wix hasta revisar URL, red, secretos, retención y coste.
4. Obtener certificado mTLS oficial de pruebas y autorización específica antes de cualquier comunicación con AEAT TEST_EXTERNAL.
5. Mantener producción y writers fiscales deshabilitados.

## Evidencia
- Workflow y código: `.github/workflows/aeat-disposable-runtime-e2e.yml`.
- PR: https://github.com/nachoortegazgz/marianmadridz/pull/2355.
- GitHub service containers: https://docs.github.com/en/actions/tutorials/use-containerized-services/use-docker-service-containers.
- Railway Free: https://docs.railway.com/pricing/free-plan.
- Fly.io pricing: https://fly.io/pricing/.

## Runtime QA ampliado — 2026-12-31

El workflow `aeat-disposable-runtime-e2e.yml` se amplió para ejecutar el flujo real del gateway dentro de un runner efímero, sin acceso a AEAT:

- Con `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, la API devuelve `503 AEAT_EXTERNAL_COMMUNICATIONS_DISABLED`.
- En una segunda instancia API efímera, el gate de aceptación TEST se abre únicamente dentro del runner. Se envía un `RegistroAlta` sintético `PRUEBA_ONLY` firmado con HMAC real y se verifica aceptación.
- Reutilizar el mismo nonce se rechaza con HTTP 409.
- Reintentar la misma clave idempotente con nonce nuevo devuelve el mismo `jobId` y `created=false`.
- GET firmado devuelve el trabajo `PENDING` y PostgreSQL conserva un solo trabajo.
- El worker se inicia con el gate TEST abierto pero con rutas mTLS deliberadamente inexistentes. Permanece vivo, no reclama el trabajo (`attempt_count=0`) y no puede realizar la llamada SOAP.
- El runner se limpia al finalizar; no hay base de datos persistente.

**Evidencia:** GitHub Actions run `53028538093` (PR #2358). Pasos del job `disposable-runtime` 1–17 completados correctamente; resultado Runtime interno PASS.

**Límite:** esto acredita API→HMAC→nonce/replay→idempotencia→PostgreSQL→worker fail-closed sin certificado. No acredita Wix Runtime, persistencia Wix, mTLS real, llamada AEAT TEST ni reconciliación externa. No se debe etiquetar como E2E fiscal externo.
