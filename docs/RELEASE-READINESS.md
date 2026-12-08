# Release readiness — Marian Madrid

**Estado vivo y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Veredicto vigente:** **NO-GO comercial**.

Este documento define únicamente los gates de aceptación. No replica SHA, runs, inventarios CMS ni listas operativas; esos datos pertenecen a STATE-NOW y DEPLOYMENT-PENDING-CHECKLIST.

## Matriz de aceptación

| Dominio | Estado comprobado | Gate de aceptación |
|---|---|---|
| Código / CI offline | CI de main y PR #1038 documentadas en STATE-NOW. | Todos los checks requeridos verdes en el SHA exacto que se pretende integrar. Revisar también reglas de lint desactivadas y seguridad del diff. |
| TPV / autorización | Existe discrepancia entre la decisión de acceso nativo Wix y el filtro backend para MEMBER en main. | Cualquier usuario que acceda a la página por el control nativo Wix puede operar; sin segundo filtro por staff, rol o MapaStaff. Mantener atribución/rate limit separados. |
| Wix / despliegue | Sitio en Draft; sincronización de main con Wix no acreditada. | Verificar sincronización del código y publicación autorizada. No inferir despliegue desde GitHub. |
| Smoke público | Runbook disponible; ejecución no acreditada. | Navegación HTTPS read-only; sin login, storage state ni acciones de negocio. |
| Bookings V2 | Correcciones integradas; E2E Runtime no acreditado. | Reserva simple y dual, gap, cancelación/reprogramación, idempotencia y conciliación con read-back. |
| TPV / caja | CI offline disponible; ciclo Runtime no acreditado. | Apertura, venta, cobro registrado, devolución, movimientos, Ticket X, arqueo por medio, segundo conteo y Cierre Z manual con read-back. |
| Fiscal / SIF / Veri*Factu | Singleton fiscal ausente; firmador externo incompleto. | Identidad real del emisor y declaración responsable SIF, firmador operativo, pruebas normativas y aceptación fiscal separada. |
| SharePoint | Código presente; permisos y escritura real no acreditados. | Permiso Graph site-specific, upload, metadatos, read-back y checksum en el tenant autorizado. |
| Hardware | No comprobado. | Impresora, cajón y terminal físico probados en el entorno previsto. |
| Aceptación operativa | Pendiente. | Aprobación explícita del propietario tras cerrar los gates aplicables. |

## Reglas de decisión

- CI PASS acredita únicamente los checks ejecutados en el SHA indicado.
- El smoke público no acredita identidad, backend autenticado, CMS ni persistencia.
- El modo Test de Wix no demuestra por sí solo aislamiento de writers manuales ni de efectos externos.
- No declarar Runtime PASS con mocks, análisis estático, lint o CI offline.
- No borrar ni sobrescribir ledgers, movimientos contabilizados o cierres finalizados; corregir mediante eventos trazables append-only.
- No habilitar cargos reales, firma fiscal productiva ni remisiones AEAT por el mero hecho de completar el código.

**GO comercial** solo tras evidencia de los gates aplicables y aprobación expresa del propietario.
