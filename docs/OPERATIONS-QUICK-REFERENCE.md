# Guía operativa rápida — Marian Madrid

**Revisión documental:** 2026-12-13. El estado operativo se mantiene exclusivamente en [STATE-NOW](STATE-NOW.md); revalidar antes de cualquier actuación.

## Entrada y autoridad

- Rol y protocolo del agente: [AGENTE](../AGENTE.md).
- Política de documentación: [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md).
- Contexto y jerarquía de autoridad: [AI-CONTEXT](AI-CONTEXT.md).
- Wix es autoridad de sus dominios nativos; CMS gobierna entidades propias; GitHub gobierna código versionado; SharePoint custodia copias/evidencias.
- Power Automate es un diseño de orquestación documentado; no inferir que está configurado o activado por tener conexiones autenticadas.

## Barreras esenciales

- No inferir despliegue Wix desde GitHub ni Runtime PASS desde CI offline.
- No ejecutar cargos, pagos, refunds, reservas persistentes, cierres, cron, notificaciones ni remisiones AEAT sin gates y autorización específica.
- No escribir SharePoint sin ACL efectiva, zona QA aislada y read-back verificable.
- No reutilizar el exportador trimestral agregado como capturador raw-source.
- No reintentar escrituras inciertas a ciegas; consultar destino y reconciliar.
- Mantener ledgers y cierres finalizados append-only.

## Prioridades de referencia

1. Revisar [STATE-NOW](STATE-NOW.md) y [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).
2. Para Wix→SharePoint raw-source, seguir el ADR y los contratos/planes enlazados en [INDEX](INDEX.md).
3. Para pruebas, seguir [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y los gates de [RELEASE-READINESS](RELEASE-READINESS.md).
4. Antes de cambiar código, inspeccionar productor, consumidor, persistencia, tests y workflows del SHA actual.

Esta guía no replica inventarios, métricas ni listas de tareas; enlaza sus fuentes únicas.