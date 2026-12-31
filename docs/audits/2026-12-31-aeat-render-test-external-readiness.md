# Auditoría Render — gateway AEAT TEST_EXTERNAL

**Fecha:** 2026-12-31  
**Workspace confirmado:** Nacho's workspace  
**Alcance:** inspección y preparación de TEST_EXTERNAL. No producción, no remisiones reales, no despliegues ni escrituras fiscales.

## Resultado de inspección del workspace

Inventario de solo lectura:

- Servicios Render: un único Web Service, `nacho-prueba-repository` (`srv-d30ojfmmcj7s73eabe7g`), conectado a otro repositorio (`nachoortegazgz/nacho-prueba-repository`), región Oregon, plan Free, rama main. No es el gateway AEAT y no se reutiliza.
- Deploys de ese servicio: último estado observado `update_failed`; el deploy inicial `build_failed`. No se modificó ni reinició.
- Variables de entorno del servicio existente: no hay claves configuradas.
- Postgres: ninguna instancia.
- Key Value: ninguna instancia.
- Blueprints aprobados: ninguno.
- Proyecto existente: `landingpagevasnava`; su entorno no se reutiliza para AEAT.

No se encontró infraestructura AEAT desplegada en este workspace. No se leyeron valores secretos.

## Blueprint TEST_EXTERNAL preparado

Se creó únicamente el objeto Blueprint (metadatos y planificación), sin aplicar recursos:

- Nombre: `MM AEAT TEST_EXTERNAL isolated`
- Blueprint: `exs-dcr651rl550s73e8lc8g`
- Repositorio: `https://github.com/nachoortegazgz/marianmadridz`
- Rama: `main`
- Archivo: `render.yaml`
- `autoSync=false`
- `existingResources=create_new` (no adopta recursos existentes)

La planificación terminó en `failed` con `need_payment_info` en los tres recursos definidos: Postgres, API y worker. No se creó base de datos, servicio web ni worker; no se aceptó coste ni se desplegó código.

## Configuración de seguridad inspeccionada

El `render.yaml` del repositorio define:

- Postgres dedicado en Frankfurt, con lista de IP externa vacía.
- API y worker separados en Frankfurt, ambos con auto-deploy desactivado.
- `AEAT_GATEWAY_ENVIRONMENT=TEST_EXTERNAL`.
- `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- Secreto HMAC y clave Fernet generados por Render, no incluidos en Git.
- Certificado y clave PEM referenciados como Secret Files exclusivamente en el worker.
- `DATABASE_URL` conectado al Postgres dedicado mediante referencia de Blueprint.

El código del gateway:
- Rechaza el arranque si el entorno no es exactamente `TEST_EXTERNAL`.
- Fija el endpoint SOAP de pruebas AEAT en código; no acepta endpoint arbitrario.
- La API devuelve 503 para remisiones mientras `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- El worker no reclama trabajos ni abre transporte TLS mientras ese flag permanezca falso.
- El worker exige certificado y clave cliente PEM antes de iniciar el transporte.

No se ha cargado certificado, no se han configurado secretos en Render ni Wix y no se ha invocado AEAT.

## Bloqueos de preparación

1. **Facturación de Render:** resolver `need_payment_info` desde la cuenta de Render. Antes de aprobar, revisar coste y recursos del plan propuesto.
2. **Certificado AEAT de pruebas:** cargar certificado cliente y clave privada de pruebas como Secret Files del worker, nunca en Git ni en el servicio API. Mantener la contraseña como secreto separado si procede.
3. **Secretos Wix:** después de que exista URL HTTPS del API, configurar en Wix Secrets Manager `MM_AEAT_GATEWAY_URL` y `MM_AEAT_GATEWAY_HMAC_SECRET`; no incluirlos en el repositorio.
4. **CMS Wix:** verificar las colecciones `AeatFiscalLedger` y `AeatFiscalOutbox`, índices ACTIVE, ACL efectiva y hooks desplegados en el entorno de pruebas aislado. La documentación previa advierte que no debe inferirse aislamiento por el mero hecho de que exista una definición de colección.
5. **Runtime y pruebas:** ejecutar health check, auth HMAC/replay, persistencia cifrada, worker/mTLS, XML/XSD, idempotencia, timeout ambiguo y reconciliación ConsultaLR con fixtures sintéticos. Solo después, una prueba oficial TEST_EXTERNAL explícitamente controlada.

## Límites y decisión

- No se ha habilitado producción.
- No se ha cambiado `AEAT_TPV_FISCAL_WRITES_ENABLED`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED` ni `PRODUCTION_APPROVED`.
- No se han ejecutado remisiones reales ni solicitudes a AEAT TEST_EXTERNAL.
- No se han creado registros fiscales ni comerciales.
- No se han desplegado recursos Render.

**Estado: PREPARACIÓN PARCIAL — BLOQUEADA POR FACTURACIÓN RENDER Y CERTIFICADO DE PRUEBAS. Release fiscal: NO-GO.**

Este informe registra el estado observado y no certifica el cumplimiento fiscal ni la operatividad E2E.
