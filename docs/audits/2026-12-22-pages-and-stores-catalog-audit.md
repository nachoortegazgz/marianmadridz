# Auditoría read-only: páginas Velo y catálogo Wix Stores V1/V3

**Fecha:** 22-12-2026  
**Base examinada:** `main` en `1a1d5529a7892f74db63815b33ff9a5ed266eb0a`.  
**Alcance:** inspección estática de los 34 archivos de `src/pages/`, `package.json`, `package-lock.json`, `wix.lock` y búsqueda de usos de las APIs Stores. No se modificó código ni se ejecutaron operaciones contra Wix.

## 1. Resultado: Stores V1 frente a V3

**El código de aplicación apunta a Wix Stores Catalog V3.** La evidencia está en los namespaces y métodos importados, no en el número de versión del paquete:

- [`src/backend/tpv/tpvCatalogo.web.js`](../../src/backend/tpv/tpvCatalogo.web.js#L1-L25): importa `catalogVersioning` y `productsV3`; eleva `catalogVersioning.getCatalogVersion`, `productsV3.queryProducts` y `productsV3.getProduct`.
- [`src/backend/tpv/tpvSalePreparation.js`](../../src/backend/tpv/tpvSalePreparation.js#L1-L20): importa `productsV3` y eleva `productsV3.getProduct`.
- [`scripts/verify-wix-tpv-native-sdk.mjs`](../../scripts/verify-wix-tpv-native-sdk.mjs): comprueba que existan `catalogVersioning.getCatalogVersion`, `productsV3.queryProducts` y `productsV3.getProduct`.
- [`src/backend/tests/tpv.web-modules.contract.test.mjs`](../../src/backend/tests/tpv.web-modules.contract.test.mjs#L282-L407): fija la versión esperada del paquete y comprueba los contratos V3.

La referencia de página en el árbol Git de `main` es `src/pages/ZONA MARIAN.gn7mx.js`: lectura directa en SHA `1a1d5529` devuelve el archivo. `src/pages/ZONA MARIAN.t7n5u.js` devuelve 404 en el mismo SHA. Esto contradice la identificación `.t7n5u.js` indicada para el Test Site; no renombro el archivo ni afirmo que el Editor tenga el mismo estado que Git. Resolver la discrepancia con read-back del Editor antes de integrar cambios de página. No se encontró uso de las APIs de catálogo V1 (`products`, `inventory` o `inventory.getInventoryVariants`) en los módulos de aplicación examinados. El loader de pruebas conserva stubs para V1 y V3, pero esos stubs son infraestructura de test, no evidencia de que producción utilice ambas versiones. Catalog V1 y V3 no son intercambiables: si el runtime del sitio informa V1, las llamadas V3 identificadas no pueden darse por compatibles y la migración debe tratarse como cambio de contrato.

### Versiones de dependencias: discrepancia

| Archivo | Evidencia |
|---|---|
| [`package.json`](../../package.json#L1-L25) | `@wix/stores: 1.0.997` |
| [`package-lock.json`](../../package-lock.json#L15-L25) | `@wix/stores: 1.0.997`; paquete resuelto `stores-1.0.997.tgz` |
| [`wix.lock`](../../wix.lock#L1070-L1080) | contiene resolución `@wix/stores` 1.0.960 |
| [`wix.lock`](../../wix.lock#L5080-L5195) | conserva entradas virtuales 1.0.960 y 1.0.970 |

La discrepancia de `wix.lock` frente a `package.json`/ `package-lock.json` es un problema de sincronización de dependencias, no una prueba de Catalog V1. No se modificó ningún lockfile. No actualizar manualmente `wix.lock` como parte de esta auditoría.

### Qué afectaría una migración

Si el catálogo efectivo del sitio no coincide con V3, la migración requerirá revisar, como mínimo:

1. `src/backend/tpv/tpvCatalogo.web.js` — consulta de versión, productos y variantes.
2. `src/backend/tpv/tpvSalePreparation.js` — resolución de producto para preparar la venta.
3. `scripts/verify-wix-tpv-native-sdk.mjs` — aserciones de namespaces/métodos SDK.
4. `src/backend/tests/tpv.web-modules.contract.test.mjs` — contratos y versión fijada.
5. `src/backend/tests/loader.mjs` — stubs de namespaces V3 y, si procede, V1.
6. `package.json` y `package-lock.json` — versión y resolución del paquete SDK.
7. `wix.lock` — regeneración/sincronización mediante el flujo oficial Wix, nunca edición manual.

No existe `src/velo.dependencies.json` en el árbol de esta base. No se debe crear manualmente como parte de una migración.

**Límite de evidencia:** esta inspección demuestra que el código está escrito contra APIs V3. No demuestra qué versión de catálogo está actualmente activa en el sitio Wix ni que los permisos/scopes de runtime permitan ejecutar esos métodos. Para cerrar esa cuestión hay que consultar Wix Dashboard o ejecutar `catalogVersioning.getCatalogVersion` en el entorno de prueba autenticado.

## 2. Páginas Velo y widgets HTML

Se inspeccionaron los 34 archivos de `src/pages/`. Resultado:

- **`wix-window-frontend`:** 0 imports encontrados.
- **`wix-data` / `@wix/data`:** 0 imports o llamadas directas encontrados en `src/pages/`.
- **Acoplamiento a HtmlComponent mediante `$w(...)`:** cinco archivos de página y seis IDs de componente.

| Archivo | Línea(s) | ID(s) de componente | Archivo HTML relacionado |
|---|---:|---|---|
| `src/pages/Calendario de reservas 2.q39h6.js` | 1818, 1833 | `#html1` | `#html1.txt` |
| `src/pages/ConfirmacionReserva.q5vps.js` | 25, 153, 283 | `#html2` | `#html2.txt` |
| `src/pages/Pagina de servicio 2.xnfr4.js` | 661 | `#htmlWidgetCustomService` | `#htmlWidgetCustomService.txt` |
| `src/pages/TPV.yl5th.js` | 2, 11, 13 | `#htmlTPV` | `#htmlTPV.txt` |
| `src/pages/ZONA MARIAN.gn7mx.js` | 111 (`#htmlAdministracion`), 125 (fallback `#htmlAdmin`) | `#htmlAdministracion`, `#htmlAdmin` | `#htmlAdmin.txt` (fallback); no existe `#htmlAdministracion.txt` en el árbol del repositorio |

### Notas de acoplamiento para Hilo 1

- El calendario reserva el componente `#html1` como transporte del widget.
- La confirmación busca `#html2`.
- La página de servicio acopla el componente `#htmlWidgetCustomService`.
- TPV enlaza `#htmlTPV`.
- ZONA MARIAN intenta primero `#htmlAdministracion` y después `#htmlAdmin`; ambos IDs deben comprobarse en el Editor. El fallback es un acoplamiento explícito, no una confirmación de que ambos componentes existan en el sitio.
- No se ha inferido que los IDs existan o que el contenido de los archivos TXT esté instalado en Wix Editor; eso exige read-back del Editor/Preview.

### Verificación de página de cookies (solo lectura)

En `main` SHA `1a1d5529`, `src/pages/Politica de cookies.a4j7m.js` devuelve 404. El archivo presente `src/pages/Privacidad y Cookies.vd6cx.js` es un stub de página y no importa `wixWindowFrontend`. Por tanto, la afirmación de que `Politica de cookies.a4j7m.js` usa `wixWindowFrontend` no puede atribuirse al árbol Git actual: requiere sincronizar/leer el archivo exacto desde Wix Editor/Test Site. No se inventa el hallazgo ni se da por verificado hasta disponer de ese contenido.

## 3. Conclusión operativa

- **Código:** V3.
- **Catálogo efectivo del sitio:** no confirmado en esta auditoría read-only.
- **Dependencias:** discrepancia pendiente en `wix.lock`; no tocarla sin regeneración oficial y verificación.
- **Páginas:** sin acceso directo detectado a Wix Data ni imports de `wix-window-frontend`; cinco páginas conservan acoplamiento a seis IDs HtmlComponent.
- **Acción humana:** comprobar la versión del catálogo en Wix Dashboard/entorno autenticado y confirmar en Editor la presencia de los seis IDs antes de cambiar cualquiera de esos contratos.



## Discrepancia reportada entre Test Site y árbol Git

El operador confirma que en Wix Test Site la página real es `src/pages/ZONA MARIAN.t7n5u.js` (no `.gn7mx.js`) y que `src/pages/Politica de cookies.a4j7m.js` utiliza `wixWindowFrontend`. Esas dos rutas no existen en el export Git inspeccionado en `main` SHA `1a1d5529`; el archivo de página rastreado en Git es `ZONA MARIAN.gn7mx.js` y el archivo de privacidad rastreado es `Privacidad y Cookies.vd6cx.js` (stub). Se registra el dato del operador como observación externa, no como contenido inspeccionado del repositorio. La discrepancia requiere export/sync del código Wix antes de declarar el inventario reconciliado. No se renombra ni se crea un archivo ficticio.


> Addendum 2026-12-22: este inventario distingue evidencia Git de observaciones del Test Site. No acredita configuración Runtime ni Published. La discrepancia de archivos Wix requiere exportación/lectura autenticada del Editor para cerrar; consultar `docs/STATE-NOW.md` para el SHA actual.


## Confirmación de operador — Test Site (2026-12-22)

Para el inventario del sitio, el nombre operativo de la página ZONA MARIAN es `src/pages/ZONA MARIAN.t7n5u.js`; `.gn7mx.js` identifica únicamente el archivo que figura en el export Git consultado. La página de cookies del Test Site es `src/pages/Politica de cookies.a4j7m.js` y el operador confirma que importa `wixWindowFrontend`. Estos datos se registran como observación del Editor/Test Site; el repositorio Git no contiene todavía esos dos archivos, por lo que la sincronización del export sigue pendiente.
