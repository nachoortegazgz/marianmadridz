# Cambio de diseño — mapa raw de ocho raíces — 2026-12-13

## Motivo
El resolvedor anterior dirigía ocho dominios a una novena raíz 09_Eventos_Operativos_Raw, incompatible con la estructura de ocho carpetas de la biblioteca de cumplimiento y con la instrucción del propietario. La raíz física observada contiene seis carpetas; las raíces 05 y 07 no están todavía provisionadas.

## Decisión aplicada al diseño y al código
- Mantener exactamente las ocho raíces documentadas en SHAREPOINT-REAL-ARCHITECTURE.md.
- No crear ni referenciar 09_Eventos_Operativos_Raw.
- Ubicar eventos operativos raw bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw, inventariados por dominio y mes.
- Mantener inventario raw bajo 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw.
- Mantener jornada laboral bajo 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw, con ACL separada como gate previo.
- Reservar 05_Paquetes_Gestoria_Trimestral para derivados profesionales. Ningún raw envelope se almacena allí.
- Conservar intactas las carpetas y documentos históricos.

## Cambios de código
- rawSharePointRouting.js: diez dominios allowlisted con rutas dentro de las ocho raíces; cálculo AAAA/MM basado solo en occurredAt y zona de fuente.
- rawSharePointRouting.test.mjs: asserts de las diez rutas, prohibición de raíz 09, calendario fuente, fracciones ISO, validación de timestamps y ruta laboral separada.
- El resolvedor sigue siendo puro, sin I/O. No es writer ni crea carpetas.

## Integridad del dato
El mapa no autoriza transformaciones. El contrato raw envelope v1 conserva el objeto rawPayload; el futuro writer deberá copiar documentos byte a byte, calcular SHA-256 preenvío y verificar read-back. IDs Graph y estado de entrega van a manifiesto/ledger técnico separado. Correcciones se agregan como nuevos eventos relacionados; no se sobrescribe una fuente.

## Estado de SharePoint y limitación operativa
La consulta live identificó:
- Site ID: marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba.
- Drive ID MarianMadrid_RegistroFiscal: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- List ID: e5041520-5d71-46fa-9553-cb2c74faaf01.
- Seis carpetas raíz físicas: 01, 02, 03, 04, 06, 08. No se encontraron 05 ni 07.

No se creó estructura física. La única acción disponible de creación de carpetas es path-based y no permite fijar el drive ID exacto; usarla puede volver a escribir en Documentos, por lo que queda expresamente excluida. No se usó. No se modificaron ACL, secretos, Wix, Power Automate ni datos de negocio.

## Gates que siguen abiertos
1. Provisión exacta de carpetas usando el drive ID correcto, sin tocar Documentos.
2. ACL efectiva: gestor lectura raw/escritura derivados; app create/read-back; aislamiento laboral.
3. Versionado, auditoría, retención y protección de eliminación.
4. Capturador/outbox raw independiente de C3, con idempotencia, create-only y ledger de entrega.
5. Fixtures reales/sintéticos por dominio y tests de round-trip sin transformación.
6. E2E sintético Wix Runtime → Graph app-only → SharePoint → read-back SHA-256.
7. Aprobación de gestoría y revisión legal/privacidad.

Estado: diseño y resolvedor integrados en main mediante PR #1226 (squash `c08dc8befe1082a9e96f878c36a53d2ec8fea0b7`). SharePoint sin cambios; writer raw no implementado; EXTERNAL_INTEGRATION_READ_ONLY=true; producción NO-GO.


## Integración en main

PR #1226 fusionada por squash en `c08dc8befe1082a9e96f878c36a53d2ec8fea0b7`. CI del PR: Layer 1, Layer 2, suite offline completa, validadores SDK Cart V2/eCommerce Transactions/TPV, ESLint, Gitleaks y calidad documental SUCCESS. `npm audit` fue omitido por configuración de workflow PR. Validación post-merge de push a main iniciada; no se declara terminada hasta observar conclusión final.


## Latest addendum — current eight-root access matrix (2026-12-13)

Both connected profiles enumerate all eight approved root folders in MarianMadrid_RegistroFiscal. Direct reads show:
- Primary profile: 01, 02, 03, 04, 06 and 08 succeed; 05_Paquetes_Gestoria_Trimestral and 07_Laboral_RD8_2019 return 404 itemNotFound.
- Admin profile: all eight succeed.
- Permission listing on 05 and 07 exposes Owners and tenant owner/app principal only; gestor membership is not proven.

The folders exist; earlier six-root snapshots are superseded. No folders or ACLs were created/changed. Do not treat library-root enumeration as proof of direct access to restricted child folders.
