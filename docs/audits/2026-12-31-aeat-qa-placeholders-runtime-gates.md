# AEAT TEST_EXTERNAL — placeholders QA y gates Runtime

**Corte:** 2026-12-31. **Clasificación:** QA sintético; nunca usar como identidad fiscal, certificado, credencial o dato LIVE.

## Convención
Todos los datos ficticios están marcados QA_PLACEHOLDER. Deben rechazarse en writers fiscales y rutas de remisión. No copiar a Wix CMS LIVE ni a secretos.

| Campo | Valor sintético | Uso |
|---|---|---|
| Entorno | TEST_EXTERNAL | Contratos y despliegue aislado |
| Tenant | QA_PLACEHOLDER_TENANT_MM_001 | Aislamiento sintético |
| Emisor | QA_PLACEHOLDER_EMISOR_NO_VALIDO | Validación local negativa |
| NIF emisor | QA0000000 | Formato inválido deliberado; nunca remitir |
| Cliente | QA_PLACEHOLDER_CLIENTE_001 | Fixtures |
| Venta | QA-ORDER-20261231-0001 | Correlación |
| Transacción | QA-TXN-20261231-0001 | Idempotencia |
| Ledger | QA-LEDGER-20261231-0001 | Contrato de persistencia |
| Idempotency key | QA_PLACEHOLDER_IDEMPOTENCY_0001 | Reintento |
| Serie | QA-SERIE-0001 | Fixture no fiscal |
| Fecha | 2026-12-31 | Fixture |
| Importe | 12.34 EUR | Aritmética sintética |
| IVA | 21% | Caso parametrizado |
| Certificado | QA_CERTIFICATE_NOT_PROVISIONED | Marcador de ausencia; no sustituye PEM |
| Clave privada | QA_PRIVATE_KEY_NOT_PROVISIONED | Marcador de ausencia; nunca almacenar aquí |

## Secretos y configuración
- La definición Render mantiene AEAT_GATEWAY_ENVIRONMENT=TEST_EXTERNAL y AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false.
- GATEWAY_KEY_ID=wix-test es un identificador no secreto.
- GATEWAY_HMAC_SECRET, PAYLOAD_FERNET_KEY y DATABASE_URL no reciben placeholders. Los secretos criptográficos deben generarse en el gestor de secretos y nunca versionarse ni imprimirse.
- El certificado/clave mTLS deben proceder del canal oficial de pruebas autorizado; no se inventan ni generan.

## Matriz de pruebas QA

| ID | Escenario | Resultado esperado |
|---|---|---|
| QA-001 | GET /healthz con DB lista | 200, ok=true, TEST_EXTERNAL |
| QA-002 | DB no disponible | 503 GATEWAY_NOT_READY |
| QA-003 | POST sin HMAC válido | 401 |
| QA-004 | Replay de nonce | 409 GATEWAY_NONCE_REPLAY |
| QA-005 | Comunicaciones externas false | 503 AEAT_EXTERNAL_COMMUNICATIONS_DISABLED; sin enqueue |
| QA-006 | NIF QA inválido | Rechazo de preflight; nunca encolar ni transmitir |
| QA-007 | Misma idempotency key y payload | Resultado único idempotente |
| QA-008 | Misma key con payload distinto | 409 IDEMPOTENCY_CONFLICT |
| QA-009 | Mismo ledger record con segunda key | AEAT_LEDGER_ALREADY_QUEUED |
| QA-010 | Certificado mTLS ausente | Worker no envía; no fallback TLS |
| QA-011 | DTD/XXE o XSD inválido | Rechazo local, sin red |
| QA-012 | Timeout ambiguo | OUTCOME_UNKNOWN; no reenvío ciego |
| QA-013 | Consulta de reconciliación | Solo resuelve job OUTCOME_UNKNOWN vinculado |
| QA-014 | Tenant A accede a tenant B | Denegación auditada |
| QA-015 | Secreto/PII en logs | Test falla; redacción obligatoria |

## Estado de infraestructura verificado
- Workspace Render: Nacho's workspace (tea-d30oej8gjchc73f3ps7g).
- Blueprint exs-dcr651rl550s73e8lc8g, repo nachoortegazgz/marianmadridz, branch main, render.yaml, autoSync=false.
- Blueprint status=created, sin recursos vinculados. Inventario: solo nacho-prueba-repository; cero Postgres y cero servicios AEAT.
- El último plan vuelve a fallar con need_payment_info en Postgres, API y worker.
- No se ha aprobado ni aplicado infraestructura. No existe endpoint AEAT desplegado ni health check online.
- Con comunicaciones externas false, POST /v1/jobs devuelve 503 y el worker no procesa remisiones.

## Declaraciones permitidas y prohibidas
Permitido: tests offline con fixtures sintéticos, XSD/XML, compilación, seguridad, contratos y simulaciones que no afirmen aceptación AEAT.
NO-GO/no demostrado: Runtime online, health check, persistencia Postgres Render, worker vivo, mTLS, conectividad AEAT TEST, respuesta/aceptación AEAT, reconciliación online y E2E Wix autenticado.
No etiquetar mocks como E2E. Un Runtime E2E válido requiere API y DB desplegadas en QA, secretos generados, certificado oficial TEST, Wix QA aislado y pruebas de ida/vuelta con logs redactados.

## Secuencia de desbloqueo
1. Completar billing information en Render. Revisar costes del plan; no aplicar recursos sin autorización expresa del gasto.
2. Revisar y aprobar Blueprint solo tras comprobar recursos, región, planes, red y coste.
3. Verificar health API y DB en Frankfurt; confirmar auto-deploy desactivado.
4. Cargar secretos generados y certificado/clave mTLS oficiales de pruebas como Secret Files del worker.
5. Mantener AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false hasta superar pruebas internas y obtener autorización expresa para tráfico TEST_EXTERNAL.
6. Preparar Wix QA aislado de LIVE, incluyendo Apps/Stores/Bookings; no presumir que Wix Sandbox aísla todos los efectos.
7. Ejecutar batería con timestamp, commit, entorno, IDs de job y logs redactados. Remisión oficial TEST solo con autorización específica.
8. Mantener writer fiscal y producción deshabilitados.

## Criterio de aceptación
ONLINE RUNTIME E2E PASS solo cuando se prueben API health, DB QA, HMAC/replay, persistencia/idempotencia, worker, certificado mTLS TEST, intercambio oficial autorizado, reconciliación y trazabilidad Wix QA→gateway→respuesta. Estado actual: QA PLACEHOLDERS READY / ONLINE RUNTIME BLOCKED.