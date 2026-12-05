# Instrucciones maestras — Marian Madrid

La directriz operativa vigente está centralizada en [docs/PROJECT-DIRECTIVES.md](docs/PROJECT-DIRECTIVES.md). Este archivo es solo un punto de entrada para herramientas que todavía cargan `ROL_IA.md`.

Antes de trabajar:
1. Leer [docs/STATE-NOW.md](docs/STATE-NOW.md).
2. Aplicar [docs/PROJECT-DIRECTIVES.md](docs/PROJECT-DIRECTIVES.md).
3. Aplicar [docs/QA-TESTING-POLICY.md](docs/QA-TESTING-POLICY.md).
4. Consultar el contrato del módulo afectado y la documentación oficial Wix/BOE/AEAT correspondiente.

Reglas esenciales: el propietario es SSOT de alcance y prioridades; una sola lógica de dominio; marcador explícito `PRUEBA-AAAAMMDD-0000XXX`; autorización en controles nativos Wix/backend, nunca en HTML; **excepción TPV:** página visible a cualquier rol asignado mediante Wix; WebMethods TPV v3 con `Permissions.Anyone` + guard backend de token activo USER/MEMBER/siteId; sin RBAC duplicado por rol/MapaStaff. La visibilidad nativa de página no se transmite al WebMethod; documentar el límite de invocación directa por MEMBER sin rol; idempotencia, locks y ledgers append-only; cero efectos externos no autorizados; no inventar APIs ni métricas; distinguir CI offline de Wix Runtime; entregar diagnóstico, parche completo, impacto E2E y verificación literal.

No copiar aquí reglas alternativas ni snapshots de estado. Si existe contradicción, PROJECT-DIRECTIVES y la política QA vigente prevalecen en su dominio.
