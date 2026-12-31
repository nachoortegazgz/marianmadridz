# AEAT TEST_EXTERNAL gateway

Servicio de transporte aislado para el ledger fiscal Wix. Wix conserva la SSOT fiscal en `AeatFiscalLedger` y `AeatFiscalOutbox`; el servicio externo (Render o Railway) mantiene únicamente trabajos técnicos de transporte, identificados por `ledgerRecordId`, `transactionId`, hash XML e idempotencia. No crea un segundo ledger fiscal.

**Separación del ADR raw-source #1076:** este servicio no es Capa 3 ni el transporte Wix → SharePoint. Solo remite registros SIF/VERI*FACTU a AEAT `TEST_EXTERNAL`. No exporta eventos fuente de Bookings, pedidos, pagos, caja, inventario o jornada, ni documentos originales o derivados de gestoría. Esa ingesta exige su propio inventario de writers, contratos raw por dominio, outbox técnico y pruebas de read-back SHA-256; no se reutiliza el gateway AEAT.

## Seguridad y contrato

- Arranque bloqueado salvo `AEAT_GATEWAY_ENVIRONMENT=TEST_EXTERNAL`; no existe opción para seleccionar PRODUCTION.
- Endpoint SOAP fijo: `https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP`. No se acepta endpoint por parámetro.
- HMAC-SHA256 sobre método, ruta exacta, timestamp, nonce y SHA-256 del cuerpo exacto. Ventana de 300 segundos y nonce de un solo uso persistido en Postgres.
- XML cifrado con Fernet antes de persistirse. `PAYLOAD_FERNET_KEY` es un secreto generado y custodiado por el proveedor de despliegue; API y worker derivan la misma clave Fernet de ese secreto.
- El CSV de respuesta AEAT se extrae antes de la validación XSD, se cifra con Fernet al persistirlo en Postgres y se descifra solo para polling Wix autenticado. El puente lo conserva en `aeatResponseSummary`; el hook CMS impide sustituirlo o borrarlo. Si el XML es legible pero la validación XSD falla, el CSV cifrado se conserva y se entrega igualmente para revisión/reconciliación.
- TLS valida el certificado del servidor y presenta certificado cliente desde ficheros PEM configurados como secretos del worker. Certificado y clave privada nunca se guardan en Git.
- API pública limitada a cuatro solicitudes concurrentes, con límite de cuerpo y docs deshabilitadas; endpoints: `/healthz`, `POST /v1/jobs` y `GET /v1/jobs/{id}`, estos dos últimos firmados.
- El writer Wix persiste un fragmento `RegistroAlta`/`RegistroAnulacion`, no el sobre completo de remisión. La API valida ese fragmento con el XSD de registro. El puente añade `issuerName` y `issuerTaxId` del snapshot fiscal inmutable; la API los cifra con Fernet antes de persistirlos y conserva únicamente un HMAC para idempotencia; el worker los descifra y verifica ese HMAC antes de SOAP. Comprueba el NIF contra el ID del XML. En `RegistroAlta` comprueba también el nombre; en `RegistroAnulacion` usa el nombre legal del snapshot porque el registro de anulación no contiene `NombreRazonEmisor` y no debe sustituirse por el nombre del productor SIF. Después construye la cabecera `ObligadoEmision` y valida el sobre completo con el XSD de remisión antes de SOAP. El hash idempotente sigue siendo el del fragmento fiscal inmutable y la identidad del obligado forma parte de la comprobación de idempotencia.

## Integración Wix implementada en código

- `src/backend/aeatGatewayBridge.js`: consulta el ledger y la outbox por `ledgerRecordId`, comprueba hashes y vínculo transaccional, firma HMAC con `node:crypto`, obtiene secretos mediante `backend/secretAccess.js` y actualiza la outbox usando `backend/dataAccess.js`.
- `src/backend/aeatGatewayBridge.web.js`: WebMethods para envío, consulta de estado y reconciliación ConsultaLR. Los cuatro endpoints públicos exigen `Permissions.Admin` y `requireAdmin`; la identidad autenticada se conserva para atribución. El worker interno usa un actor `WIX_SYSTEM_CRON` y no atraviesa la superficie pública.
- `syncAeatFiscalGatewayInternal` implementa el barrido interno por lotes de envío, polling y ConsultaLR. El cron no está activado: las colecciones Wix requeridas no existen en el catálogo actual y no se debe ejecutar hasta provisionarlas y validar el esquema.
- Un envío HTTP ambiguo al gateway se repite con la misma clave idempotente; el gateway devuelve el trabajo ya creado. No se repite un envío AEAT cuando el worker lo deja en `OUTCOME_UNKNOWN`.
- ConsultaLR solo se admite para el trabajo original incierto y se vincula con el XML original cifrado, su hash, NIF, número y fecha. `SinDatos` no permite reenvío automático; queda en revisión manual.

## Cola y entrega

Postgres es la cola durable. Los workers reclaman filas con `FOR UPDATE SKIP LOCKED`, lease de 90 segundos y un reloj global de envío. Se aplica una separación mínima de 60 segundos entre envíos y se amplía con `TiempoEsperaEnvio` cuando AEAT devuelve un valor mayor.

Un lease expirado en estado `SENDING` se convierte en `OUTCOME_UNKNOWN`, nunca vuelve automáticamente a `PENDING`. Una vez invocado el HTTP remoto, timeout, fallo de red/TLS, SOAP Fault, respuesta malformada o respuesta no reconocible se trata como resultado incierto. No se reenvía a ciegas.

La respuesta de remisión se valida con el XSD fijado y se mapea a `ACCEPTED`, `PARTIAL` o `REJECTED`; transporte HTTP validado y aceptación fiscal son campos distintos.

ConsultaLR se valida con el XSD oficial fijado y se correlaciona por NIF emisor, número y fecha. El período obligatorio se calcula con `FechaOperacion` del snapshot si existe y, en su defecto, con `FechaExpedicionFactura`, conforme al diseño AEAT. Si el XML original contiene huella AEAT, la respuesta debe contener exactamente la misma huella. Una coincidencia única mapea `Correcto`, `AceptadoConErrores` o `Anulado`, únicos estados definidos por el XSD de ConsultaLR. `Incorrecto` pertenece a la respuesta de remisión, no al estado de un registro consultado; los registros rechazados no constan como registrados y un `SinDatos` queda en revisión manual. Si el XML original contiene huella AEAT, la respuesta debe contener exactamente la misma huella. Conflictos, hash ausente, duplicados y estados no reconocidos permanecen sin resolver.

## Ejecución y configuración

API: `uvicorn services.aeat_gateway.app:app --host 0.0.0.0 --port 10000 --limit-concurrency 4`

Worker: `python -m services.aeat_gateway.worker`. Si el certificado cliente falta o no es válido, el proceso permanece en espera y no reclama trabajos; solo empieza a consumir la cola cuando el contexto mTLS puede cargarse.

Variables del servicio API/worker: `DATABASE_URL`, `AEAT_GATEWAY_ENVIRONMENT=TEST_EXTERNAL`, `GATEWAY_KEY_ID=wix-test`, `GATEWAY_HMAC_SECRET`, `PAYLOAD_FERNET_KEY`, `AEAT_CLIENT_CERT_FILE`, `AEAT_CLIENT_KEY_FILE` y opcionalmente `AEAT_CLIENT_KEY_PASSWORD`. El worker no reclama registros hasta tener un certificado cliente válido; la identidad del obligado se transporta por HMAC desde el snapshot fiscal Wix y se valida contra el fragmento XML.

Secretos que deben configurarse en Wix Secrets Manager después del despliegue: `MM_AEAT_GATEWAY_URL` (URL HTTPS del servicio API en `*.onrender.com` o `*.up.railway.app`) y `MM_AEAT_GATEWAY_HMAC_SECRET` (el mismo valor que el `GATEWAY_HMAC_SECRET` del proveedor). No introducirlos en el repositorio ni en el código.

Los ficheros PEM del certificado y clave privada de pruebas deben cargarse como Secret Files exclusivamente en el worker, con los nombres esperados por las rutas configuradas. Si AEAT entrega un PKCS#12, la conversión local se realiza fuera del repositorio:

```bash
openssl pkcs12 -in certificado-pruebas.p12 -clcerts -nokeys -out aeat-test-client.crt
openssl pkcs12 -in certificado-pruebas.p12 -nocerts -out aeat-test-client.key
```

La clave privada PEM debe mantenerse cifrada y su contraseña configurarse como `AEAT_CLIENT_KEY_PASSWORD`. No se incluye certificado de prueba en este repositorio.

## Estado de despliegue y gates

- `render.yaml` define un Postgres privado y dedicado en Frankfurt, una API web y un worker separados, con auto-deploy desactivado.
- Wix devolvió 42 colecciones en la consulta de solo lectura; `AeatFiscalLedger` y `AeatFiscalOutbox` no aparecen. El contrato de provisión está en `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`. No se ha modificado el CMS.
- Se creó el objeto Blueprint `exs-dcdqnqmk1f9s739jn5h0` con `autoSync=false`, pero la planificación inicial falló por `need_payment_info` en Postgres, API y worker. No se han creado servicios ni bases de datos ni aceptado costes.
- El cron de Wix permanece deliberadamente desactivado hasta que existan y se verifiquen las colecciones AEAT.
- Después de completar la facturación, hay que planificar y revisar el Blueprint; no aprobarlo sin revisar recursos, costes y secretos manuales.
- No se ha configurado certificado cliente, no se ha probado mTLS real ni se ha llamado a AEAT TEST_EXTERNAL.
- No se ha ejecutado Wix Runtime/Preview ni se han sincronizado los nuevos WebMethods/jobs con Wix.
- No se ha escrito CMS Live, publicado Wix ni habilitado PRODUCTION.

Esta entrega completa el código candidato de transporte e integración, pero no es certificación AEAT ni GO fiscal.
