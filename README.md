# Marian Madrid

Repositorio técnico del sitio [marianmadrid.es](https://www.marianmadrid.es/).

- **Plataforma:** Wix Editor clásico, Velo y JavaScript SDK V2.
- **Repositorio:** `nachoortegazgz/marianmadridz`.
- **Código versionado:** rama `main`; el SHA debe comprobarse antes de cada cambio.
- **Idioma documental:** español. Se conservan literalmente nombres de APIs, campos y comandos.

## Inicio

1. Lee [AGENTE](AGENTE.md).
2. Comprueba [STATE-NOW](docs/STATE-NOW.md).
3. Consulta [AI-CONTEXT](docs/AI-CONTEXT.md) para localizar el contrato del dominio.
4. Abre únicamente el contrato, runbook y pruebas relacionados con la tarea.

## Estado

**RELEASE: NO-GO.** La aceptación Runtime, persistencia/read-back y conciliación no se deducen de CI ni de que el sitio figure como Published. El estado, los SHA, las PR y las evidencias vigentes están exclusivamente en [STATE-NOW](docs/STATE-NOW.md).

## Desarrollo local

Requisitos y comandos: [SETUP](SETUP.md).

```bash
npm ci
npm test
npm run lint
npm run test:layer1
npm run test:layer2
```

## Arquitectura

- Wix Apps: dominios nativos.
- Wix CMS: entidades propias.
- GitHub: código versionado.
- SharePoint: custodia documental; no es autoridad transaccional.

## Documentación

[Índice](docs/INDEX.md) · [Estado actual](docs/STATE-NOW.md) · [Contrato operativo](docs/AI-OPERATING-CONTRACT.md) · [Canon de arquitectura](docs/PROJECT-CANON.md).

No duplicar aquí decisiones, inventarios, cronologías ni procedimientos. Mantener cada dato en su fuente canónica.
