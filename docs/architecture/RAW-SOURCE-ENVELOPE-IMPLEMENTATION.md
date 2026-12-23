# Raw-source envelope v1 — contrato aislado

> **RETIRADO — 2026-12-23:** el envelope RAW v1 y el contrato `rawPayload` no forman parte de la arquitectura vigente. No existe writer RAW autorizado ni debe recrearse. `rawPayload` se eliminó de los artefactos Graph; solo se permite la proyección QA sintética allowlisted descrita en el contrato QA CMS. Este documento queda como evidencia histórica.


**Estado:** integrado en main mediante PR #1223 (squash `6b070b8a58b1c72272fcf3acf8f7b0646286f95d`). CI de PR superado. No conectado a Wix Runtime, CMS, outbox, Graph, Power Automate ni SharePoint.

## Decisión

El sobre transporta la identidad del evento y el payload original. No normaliza, calcula importes, clasifica, recorta, convierte estados, clona ni calcula hashes. `rawPayload` se conserva por referencia; el freeze del sobre es superficial deliberadamente y no modifica el objeto de origen.

## Contrato y validación

- `sourceDomain` se limita al inventario vigente: bookings, orders, payments, tpv, cash, invoices, refunds, inventory, labor y documents.
- `environment`: development, synthetic-qa o production.
- `rawPayload` debe ser un objeto JSON plano (no array, instancia de clase, valor no JSON ni referencia circular).
- Los campos opcionales se validan por tipo y las fechas por formato RFC 3339; no se convierten ni se inventan.
- La clave técnica length-prefixed incluye sistema, dominio, eventId y revisión; no reemplaza el ID nativo.
- JSON Schema Draft 2020-12 usa URN estable: `urn:marianmadrid:raw-source-envelope:1.0.0`.
- La suite contractual está registrada en Layer 2 y la suite completa automática.

## Validación observada

- PR #1223: Backend offline quality gates SUCCESS [run 49060389024](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49060389024): Layer 1, Layer 2, suite offline completa, validadores SDK Cart V2/eCommerce Transactions/TPV y ESLint SUCCESS.
- Secret scanning/Gitleaks SUCCESS [run 49060389051](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49060389051).
- Document quality SUCCESS [run 49060389104](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49060389104).
- `npm audit` y subida de informe fueron omitidos por configuración del workflow para `pull_request`; no se infiere ausencia de advisories.
- La validación es offline/contractual. No acredita ejecución Wix Runtime, webhooks registrados, escritura SharePoint, hash/read-back, ni pagos.

## Contratos de productores — 2026-12-13

La fase de descubrimiento/diseño de reservas, pedidos y pagos está documentada en [RAW-SOURCE-PRODUCER-CONTRACTS-READINESS](RAW-SOURCE-PRODUCER-CONTRACTS-READINESS.md). Distingue eventos Velo decodificados, REST webhooks JWT, snapshots GET y proyecciones; incorpora Wix Cashier Payment Event como productor de pagos cuya suscripción/delivery aún no está verificada. No se fabrican fixtures ni schemas internos sin capturas auténticas.

## Enrutamiento físico lógico — mapa aprobado de ocho raíces

El resolvedor puro y su matriz de rutas están documentados en [RAW-SOURCE-EIGHT-ROOT-MAP](RAW-SOURCE-EIGHT-ROOT-MAP.md) y [RAW-SOURCE-MONTHLY-ROUTING](RAW-SOURCE-MONTHLY-ROUTING.md). La raíz `05_Paquetes_Gestoria_Trimestral` queda reservada a derivados; inventario y jornada laboral tienen subárboles separados, y no existe una novena raíz raw. Esto sigue siendo un mapa lógico: no provisiona SharePoint ni habilita un writer. La lectura GET-only encontró seis raíces físicas; 05 y 07 siguen sin provisionar. La operación disponible de creación no permite fijar el `driveId` exacto, por lo que no se usa.

## Límites deliberados y siguientes gates

No se conectan productores, handlers, writers ni transportes. No se calcula SHA-256 hasta definir bytes exactos en la frontera de transporte y comprobar read-back. No se declara cobertura por dominio ni E2E completado. No se deben fabricar payloads definitivos de eventos aún no obtenidos de cada productor.

Siguiente secuencia P0:
1. Obtener y versionar fixtures representativos de productores reales/sintéticos por dominio, conservando el evento recibido íntegro.
2. Verificar identidad nativa, revisión, entrega/reintentos e idempotencia de cada productor.
3. Definir bytes exactos para hashing y read-back antes de implementar el transport writer.
4. Mantener el writer bloqueado hasta aprobar ubicación física, ACL nominal/app-only, retención, segregación laboral y entorno QA.
5. Conectar captura append-only dentro del claim del evento solo después de cerrar esos gates; si la persistencia raw falla, liberar/reintentar y no ejecutar side effects de dominio.

`EXTERNAL_INTEGRATION_READ_ONLY=true` permanece intacto. Producción y escrituras SharePoint siguen **NO-GO**.
