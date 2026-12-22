# Diseño de aislamiento CMS Test Site / Published

**Base de código:** `main` `1a1d5529a7892f74db63815b33ff9a5ed266eb0a`  
**Tipo:** diseño y criterios de seguridad; no modifica Wix, CMS ni Runtime.

## Hechos oficiales Wix

- Un Test Site es otra revisión del sitio, no una base de datos independiente. Test Site y Published comparten las mismas colecciones; una inserción, actualización o eliminación desde cualquiera afecta a ambas versiones. [Wix: About Test Sites](https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites)
- En Preview, las colecciones nativas pueden usar la base Sandbox separada si se habilita expresamente. La opción Sandbox está deshabilitada por defecto. [Wix: Preview mode](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode)
- Las colecciones Wix App (por ejemplo, Bookings, Stores y Orders) solo tienen versión Live; las escrituras desde Preview se reflejan en Live incluso con Sandbox habilitado. La vista Preview asigna rol Admin, por lo que tampoco acredita permisos de Member/no-Member.
- Los scheduled jobs de la revisión publicada son los que se ejecutan; los jobs de la revisión Test Site no se ejecutan. Los eventos backend tienen condiciones de publicación y no deben usarse como prueba de aislamiento de datos. [Wix: Test Site considerations](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations)

## Consecuencia

**Test Site no es aislamiento de datos.** Un marcador `QA-`, `recordMarker` o una ruta `?rc=test-site` no evita que una escritura alcance colecciones compartidas ni Wix App collections. El marcador permite identificar registros, pero no crea una frontera de seguridad.

## Política de pruebas

1. Test Site y Published: read-only por defecto en colecciones compartidas.
2. Preview con Sandbox habilitado: solo escrituras sobre colecciones nativas propias cuya separación Sandbox se haya confirmado antes de la ejecución y cuyo read-back permanezca en Sandbox.
3. Wix App collections: no ejecutar writes de QA desde Preview/Test Site; tratar la base como Live.
4. Reservas, catálogo, pedidos, pagos y notificaciones: usar APIs Wix solo en modo read-only para esta batería. No crear/cancelar reservas ni órdenes sintéticas desde el Test Site.
5. Writes de prueba integrados: usar un sitio Wix QA independiente con sus propias colecciones y apps instaladas. Si no existe ese sitio, mantener el E2E write bloqueado.
6. Los registros `QA-` son una defensa adicional, no el control de aislamiento. Los lectores de negocio deben excluirlos explícitamente antes de habilitar un writer.
7. Antes de cada prueba write: verificar en Dashboard el estado Sandbox por colección, distinguir CMS nativo de Wix App collections, registrar SHA de código, y demostrar con un read-back que la fila de prueba no aparece en Live. Si falta una de esas pruebas, no ejecutar.

## Alcance no acreditado

Este diseño no afirma que el Sandbox esté habilitado en el sitio actual, ni que todas las colecciones propias estén segregadas, ni que las colecciones Wix App tengan una réplica Sandbox. Esas comprobaciones requieren acceso al Dashboard y evidencia de read-back. El estado actual de este repositorio no acredita aislamiento write Test Site/Published.
