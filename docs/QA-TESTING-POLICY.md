# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-11 · **Autoridad:** instrucciones vigentes del propietario.  
**Estado único:** [STATE-NOW](STATE-NOW.md) · **Runbook Preview:** [PREVIEW-SANDBOX-AUTHENTICATED-TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).

## 1. Clasificación y lógica única

- Todo dato operativo del proyecto es QA/sintético conforme a la designación del propietario.
- La fecha nunca clasifica datos. No usar año, fecha de operación, timestamp, dominio, Published, entorno ni flags del cliente para decidir si un registro es QA o real.
- Los registros sintéticos usan marcadores explícitos `PRUEBA-` o `QA-`. La fecha incluida en el marcador aporta unicidad/trazabilidad; no es una frontera temporal.
- Pruebas y operativa comparten la misma lógica de dominio. No crear ramas que alteren validaciones, permisos, estados, persistencia, idempotencia o auditoría.
- Fixtures/adaptadores sustituyen dependencias externas no disponibles o efectos irreversibles, nunca el resultado de la lógica que se prueba.
- No usar datos de clientas reales ni identidades alternativas para suplir la identidad QA autorizada.

## 2. Capas de prueba

### CI/offline
Unitarias, contratos, integración simulada, lint y análisis estático. Cubrir errores, reintentos, concurrencia, idempotencia, recuperación y ausencia de escrituras indebidas. La falta de PSP, hardware, SharePoint write o credenciales AEAT no debe bloquear la lógica offline; sustituir solo la dependencia externa.

### Smoke público LIVE
Solo navegación HTTPS anónima/read-only. No login, cookies, storage state, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas. Verifica disponibilidad pública, no identidad, backend autenticado, persistencia ni conciliación.

### Wix Editor Preview — TPV autenticado read-only
- Workflow: `.github/workflows/wix-preview-sandbox-tpv.yml`, manual mediante `workflow_dispatch`.
- Destino: `WIX_TPV_TARGET=preview`.
- URL permitida: `https://www.marianmadrid.es/tpv?rc=test-site`; el validador rechaza rutas, hosts o parámetros distintos.
- Datos: Wix Preview Sandbox, según configuración confirmada por el propietario.
- Autenticación: secreto privado `WIX_TPV_STORAGE_STATE_JSON`; nunca versionar ni imprimir el storage state.
- Modo del workflow: `WIX_TPV_E2E_MODE=read-only`. No abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z. El workflow elimina el archivo temporal de sesión y conserva un informe anonimizado de retención limitada.
- El workflow no se ejecuta en eventos `pull_request`; requiere lanzamiento manual.

### Escrituras E2E
El workflow anterior no habilita escrituras. Los modos de escritura del runner local deben limitarse a Preview y solo tras autorización expresa, confirmación de datos sintéticos, guardas reales de automatizaciones/notificaciones/AEAT y aislamiento del PSP. Los flags no prueban por sí mismos que esas condiciones se hayan cumplido. No ejecutar escrituras contra LIVE.

## 3. Persistencia SharePoint — destino QA canónico

El único destino documental del proyecto es el sitio
`https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`,
biblioteca `MarianMadrid_RegistroFiscal`. La biblioteca `Documentos` y el sitio
`marianmadrid-QA-Sintetico-Integraciones` están revocados y no se pueden usar,
aunque sigan existiendo en el tenant.

El árbol sintético se crea como subcarpetas técnicas bajo las raíces funcionales;
`_QA_SINTETICO` nunca es una raíz de biblioteca ni una biblioteca/sitio separado.
Las rutas corresponden al contrato implementado en
`src/backend/exports/sharePointGraph.js`:

| Uso | Ruta relativa a la raíz de `MarianMadrid_RegistroFiscal` |
|---|---|
| C3 sintético derivado | `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO` |
| RAW inventario | `06_Inventario_y_Stock/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}` |
| RAW laboral | `07_Laboral_RD8_2019/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}` |
| RAW operativo y auditoría | `08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{dominio}/{AAAA}/{MM}` (ocho dominios allowlisted) |

La función `syntheticQaPath()` inserta `_QA_SINTETICO` inmediatamente después
de la raíz funcional (primer segmento). No mover históricos ni crear una novena
raíz. La raíz 05 sigue reservada a derivados; nunca se almacena allí un envelope
RAW. El inventario y la jornada laboral conservan sus raíces específicas.

El árbol contiene cuatro carpetas raíz `_QA_SINTETICO` y once destinos terminales para el periodo sintético seleccionado: un destino C3, ocho dominios operativos, inventario y jornada laboral. El provisionador acepta `-Year` y `-Month` (por defecto 2026/12) para crear también los segmentos mensuales; no basta con crear las cuatro carpetas raíz. El provisionador `scripts/m365/Provision-MarianaMadridRawQaTree.ps1` debe
validar explícitamente Site ID y Drive ID canónicos antes de crear carpetas por
Graph `/drives/{driveId}/items/{parentId}/children`. No usar acciones de creación
que resuelvan la biblioteca predeterminada del sitio: podrían escribir en
`Documentos`. La creación de carpetas no acredita ACL únicas. Antes de E2E se
requiere comprobar permisos efectivos, aislamiento de herencia y grant app-only
`Sites.Selected` sobre el sitio canónico. Si no puede verificarse el alcance,
no habilitar escrituras.

## 4. Persistencia y seguridad

- Toda escritura pasa por DAL, hooks y writers canónicos; no saltarse contratos mediante REST/CMS directo.
- No asumir transacciones multi-documento de Wix Data. Usar idempotencia, locks con liberación en error, outbox/compensación y read-back.
- Los ledgers, movimientos contabilizados y cierres finalizados son append-only. Rectificar mediante nuevos eventos; no borrar ni reescribir históricos.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, documentación, capturas o artefactos.
- No reutilizar sesiones, singleton o fixtures de otro `testRunId` sin reconciliación.

## 5. Evidencia y etiquetado

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, pruebas y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. El workflow configurado no se considera ejecutado por existir. Ninguna de estas capas acredita conformidad fiscal ni GO comercial.
