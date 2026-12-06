# Instrucciones maestras — Marian Madrid

La directriz operativa vigente está centralizada en [docs/PROJECT-DIRECTIVES.md](docs/PROJECT-DIRECTIVES.md). Este archivo es solo un punto de entrada para herramientas que todavía cargan `ROL_IA.md`.

Antes de trabajar:
1. Leer [docs/STATE-NOW.md](docs/STATE-NOW.md).
2. Aplicar [docs/PROJECT-DIRECTIVES.md](docs/PROJECT-DIRECTIVES.md).
3. Aplicar [docs/QA-TESTING-POLICY.md](docs/QA-TESTING-POLICY.md).
4. Consultar el contrato del módulo afectado y la documentación oficial Wix/BOE/AEAT correspondiente.

Reglas esenciales: el propietario es SSOT de alcance y prioridades; una sola lógica de dominio; marcador explícito `PRUEBA-AAAAMMDD-0000XXX`; autorización en controles nativos Wix/backend, nunca en HTML; **excepción TPV:** visibilidad de página gobernada por Wix; WebMethods TPV v3 con `Permissions.Anyone` y sin guard backend de identidad, token, rol, siteId o `MapaStaff`. `auth.getTokenInfo()` solo aporta atribución opcional. La invocación directa de WebMethods fuera de la página es técnicamente posible y está aceptada expresamente por el propietario; no reintroducir RBAC ni guards; idempotencia, locks y ledgers append-only; cero efectos externos no autorizados; no inventar APIs ni métricas; distinguir CI offline de Wix Runtime; entregar diagnóstico, parche completo, impacto E2E y verificación literal.

No copiar aquí reglas alternativas ni snapshots de estado. Si existe contradicción, PROJECT-DIRECTIVES y la política QA vigente prevalecen en su dominio.
