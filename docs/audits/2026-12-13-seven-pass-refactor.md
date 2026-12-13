# Refactorización transversal — siete pasadas

Fecha: 2026-12-13  
Repositorio: `nachoortegazgz/marianmadridz`  
Base revisada: `main` / `3d34c92f3ce346cc76acf79d0c095c9fdebfba80`  
PR de consolidación: #1311  
HEAD validado: `72e0c76b5932900f6bf935c753cef8423f4ccdfe`

## Alcance y método

Se ejecutaron siete pasadas de revisión/análisis/corrección sobre las capas 0–2 y la superficie TPV. Los cambios se aplicaron sobre una rama lineal basada en el HEAD actual de `main`, reconciliando las modificaciones de la PR #1305 y preservando los cambios posteriores ya integrados en `main`. No se hizo merge commit ni se modificó `main`.

## Registro de las siete pasadas

1. **Fechas, horas y objetos — Capa 0**
   - Validación estricta de fecha calendario y componentes horarios.
   - Las horas locales Europe/Madrid se resuelven sin depender de la zona horaria del host.
   - Se rechazan huecos DST de primavera y horas duplicadas DST de otoño.
   - Las entradas con offset deben representar la misma hora de pared en Europe/Madrid; se preserva el tratamiento de instantes UTC `Z` ya existente.
   - `_cloneDeep` crea propiedades propias con `Object.defineProperty`, evitando que claves especiales activen setters heredados.
2. **Lectura de maestros — Capa fiscal**
   - `_getServicioCatalogo` devuelve `null` únicamente ante un ID inválido/ausente.
   - Un fallo DAL/CMS no se confunde con un catálogo inexistente: se propaga como `CATALOG_LOOKUP_FAILED`, conservando `cause` y `traceId`.
3. **Auditoría y persistencia — Capa 0**
   - Los datos de auditoría primitivos o no clonables dejan de convertirse silenciosamente en objetos sustitutivos.
   - Los errores de persistencia se registran y propagan con código estable, en vez de aparentar éxito.
4. **Reservas y compensación — Capa 1**
   - La saga conserva el error original y añade el estado de recuperación.
   - Registra las compensaciones parciales o completas fallidas, con código y fase, sin exponer mensajes internos en la respuesta pública.
5. **Importes — Capa 2**
   - `_readPositiveAmount` rechaza valores ausentes, no finitos, no positivos o no representables con precisión de céntimos.
   - Los adaptadores de caja y cobro convierten el error interno conocido en la respuesta pública `INVALID_AMOUNT`.
6. **TPV y renderizado**
   - Clientes, catálogo, líneas de venta, pagos y devoluciones se construyen con nodos DOM y `textContent`, evitando interpolar datos externos en `innerHTML`.
   - La limpieza de sinks de modal/plantillas compartidas permanece parcial y no se marca como resuelta.
7. **Regresión, runners y CI**
   - Se añadieron pruebas contractuales para fechas, clonado, importes, auditoría, catálogo, saga y renderizado.
   - La regresión de catálogo se incluyó explícitamente en Layer 2.
   - Se endureció el workflow offline para ejecutar gates por capas, suite completa, contratos SDK y ESLint.

## Commits de la rama

- `eb051db8ff71d8f96eb77e2edb98b56f0c6e38d1` — error de lectura del catálogo fiscal.
- `fe4116331302aff5ef354fe847bea458b6b04444` — reconciliación de cambios de capas 0–2 sobre el HEAD actual de `main`.
- `72e0c76b5932900f6bf935c753cef8423f4ccdfe` — ajuste del contrato de offset para respetar la hora de pared Europe/Madrid.

## Evidencia CI sobre HEAD `72e0c76b5932900f6bf935c753cef8423f4ccdfe`

Workflow: Backend offline quality gates, run 49132868385.

| Gate | Resultado |
|---|---:|
| Sincronización package/lockfile y sintaxis de runners | PASS |
| Dependencias críticas e instalación | PASS |
| Compatibilidad CommonJS VeriFactu | PASS |
| Layer 1 | 53 suites · 687 tests · 0 fallos |
| Layer 2 | 34 suites · 425 tests · 0 fallos |
| Suite offline completa | 156 suites · 1.440 tests · 0 fallos |
| Tests P0 modificados | PASS |
| Wix eCommerce cart SDK | PASS |
| Wix eCommerce transactions SDK | PASS |
| Wix TPV SDK | PASS |
| ESLint y npx ESLint | PASS |
| Secret scanning | PASS |
| Documentation quality | PASS |

La auditoría npm aparece como omitida por la configuración del workflow; no se presenta como ejecutada.

## Límites y deuda restante

- En la fecha de esta primera auditoría, C4.3 seguía parcial en modales TPV. La ronda posterior los cerró en `#htmlTPV.txt`; véase `docs/audits/2026-12-13-modal-debt-duplication-cleanup.md`.
- La auditoría npm no se ejecutó en este workflow.
- No se ejecutaron Wix Preview/Runtime, operaciones CMS, pagos, reservas reales, SharePoint/Graph, Power Automate ni AEAT.
- No se modificaron datos históricos, producción ni permisos externos.
- No se borraron helpers o lógica de dominio sin demostrar que carecían de consumidores. La eliminación adicional de código legado requiere una pasada de referencias/contratos específica, para evitar retirar compatibilidad histórica.
- No se altera el contrato de datos atómicos originales: la integración no transforma ni clasifica los datos antes de almacenarlos.

## Estado

Código y pruebas consolidados en PR #1311. La PR permanece abierta para revisión; `main` no se ha modificado.
