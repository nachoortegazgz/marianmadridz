# Raw-source envelope v1 — contrato aislado

**Estado:** corrección en rama; pendiente CI y revisión antes de integrar. No conectado a Wix Runtime, CMS, outbox, Graph, Power Automate ni SharePoint.

## Decisión

El sobre transporta la identidad del evento y el payload original. No normaliza, calcula importes, clasifica, recorta, convierte estados, clona ni calcula hashes. rawPayload se conserva por referencia; el freeze del sobre es superficial deliberadamente y no modifica el objeto de origen.

## Contrato y validación

- sourceDomain se limita al inventario vigente: bookings, orders, payments, tpv, cash, invoices, refunds, inventory, labor y documents.
- environment: development, synthetic-qa o production.
- rawPayload debe ser un objeto JSON plano (no array, instancia de clase, valor no JSON ni referencia circular).
- Los campos opcionales se validan por tipo; no se convierten ni se inventan.
- La clave técnica length-prefixed incluye sistema, dominio, eventId y revisión; no reemplaza el ID nativo.
- JSON Schema Draft 2020-12 usa URN estable: urn:marianmadrid:raw-source-envelope:1.0.0.
- Pruebas registradas en Layer 2 y en la suite completa automática.

## Límites deliberados

No se conectan productores, handlers, writers ni transportes. No se calcula SHA-256 hasta definir bytes canónicos exactos en la frontera de transporte y comprobar read-back. No se declara cobertura por dominio ni E2E completado. No se deben fabricar payloads definitivos de eventos aún no obtenidos de cada productor.

## Validación requerida

CI debe ejecutar la prueba contractual nueva en Layer 2 y suite completa, además de Layer 1/2, ESLint, secret scanning y los validadores SDK existentes. Runtime, SharePoint y pagos siguen fuera de alcance.
