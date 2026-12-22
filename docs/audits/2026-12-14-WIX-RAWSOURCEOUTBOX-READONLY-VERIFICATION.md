> **SNAPSHOT HISTÓRICO — 2026-12-14.** Esta lectura de RawSourceOutbox no representa el esquema actual ni autoriza su uso. La decisión arquitectónica 2026-12-22 elimina el segundo ledger RAW/outbox del diseño objetivo; conservar esta evidencia para la retirada segura del legacy.

# Verificación Wix RawSourceOutbox de solo lectura

Fecha: 2026-12-14  
Sitio: Marian Madrid Peluquería y Estética  
Site ID: 188bed94-177c-4bc9-a9f0-35080d874f3e

## Alcance

Se ha usado la integración autenticada de Wix con identidad de la cuenta vinculada al sitio. Todas las llamadas de esta comprobación fueron de lectura. No se modificaron elementos, esquema, permisos ni secretos.

## Evidencia observada

| Comprobación | Resultado |
|---|---|
| Colección | `RawSourceOutbox` |
| Tipo | `NATIVE` |
| Revisión | `19` |
| Campos | 35 en la respuesta, incluidos campos de sistema |
| `serialized` | `TEXT`, `encrypted=true`, `immutable=true`, `required=true` |
| Inmutabilidad | Los campos de negocio devueltos están marcados `immutable=true` |
| Permiso efectivo de lectura | `PRIVILEGED` |
| Permiso efectivo de inserción | `PRIVILEGED` |
| Permiso efectivo de actualización | `PRIVILEGED` |
| Permiso efectivo de borrado | `PRIVILEGED` |
| Elementos | 0, consulta con `consistentRead=true` |

Las cuatro acciones de permisos también se confirmaron mediante Data Permissions API, con los mismos valores `PRIVILEGED`.

## Interpretación

1. El esquema vivo confirma el contrato físico que utiliza el adaptador para los campos obligatorios y confirma que `serialized` está cifrado e inmutable.
2. El CMS configura acceso privilegiado para todas las operaciones. Esto no es una prueba de que el adaptador de aplicación solo use inserts; la inmutabilidad debe seguir imponiéndose en código, políticas y revisión de cambios.
3. La colección estaba vacía en el instante de la lectura. No se puede afirmar que exista captura RAW real, historial de intentos, recibos o cuarentena persistidos.
4. No se ejecutó un insert de prueba porque el gate global de solo lectura sigue activo y no existe autorización para retirar el gate ni realizar round-trip.
5. La lectura no valida el comportamiento de CAS físico en Wix Runtime, permisos Graph/Sites.Selected, ACL del drive, ni conectividad real SharePoint.

## Decisión

- **Confirmado:** esquema CMS revision 19, cifrado/inmutabilidad de `serialized`, permisos efectivos PRIVILEGED y cero registros.
- **Pendiente:** eventos append-only de intento, fallo y resultado incierto; cuarentena auditable; pruebas físicas CMS/CAS; Graph ACL y round-trip sintético.
- **Sin cambios externos:** no se modificó ningún dato ni configuración de Wix o Microsoft 365.
- **Gates preservados:** `EXTERNAL_INTEGRATION_READ_ONLY=true`; `RAW_SOURCE_CAPTURE_MODE="disabled"`; cron inactivo; RELEASE NO-GO.

## Fuentes oficiales consultadas

- Wix Data Collections — Get Data Collection: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/get-data-collection
- Wix Data Permissions — Get Permissions: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/get-permissions
- Wix Data Items — Query Data Items: https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items
