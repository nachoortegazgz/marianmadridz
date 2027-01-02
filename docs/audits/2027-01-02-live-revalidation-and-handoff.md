# Addendum de consolidación post-PR #2412 — 2027-01-02 · main 2ce94c3

El HEAD vigente de `main` es `2ce94c30db118e473c544adf7d3c82037ea12246`, tras PR #2412. El contenido live de esta auditoría se obtuvo en lectura el 2027-01-02; PR #2408, #2410 y #2412 son cambios documentales y no modificaron Wix, CMS, SharePoint ni configuración.

## CI verificada
- PR #2408: head `c676c6ba04c5fe3e1ee08f63d9994bba48cf003f`; Backend 53217274287, platform-guards 53217274273 y Documentation 53217274276 SUCCESS.
- Post-merge #2408: `main@3c36fbb...`; Backend 53217432712 y Documentation 53217432617 SUCCESS.
- PR #2410: head `64a34fdd094e474a9d6749a2a41009300b5dea31`; Backend 53217667974, platform-guards 53217668020 y Documentation 53217667816 SUCCESS.
- Post-merge #2410: `main@54e09f4...`; Backend 53217832970 y Documentation 53217832943 SUCCESS.
- Post-merge #2412, HEAD `main@2ce94c30db118e473c544adf7d3c82037ea12246`: Backend 53218199559 SUCCESS y Documentation 53218199495 SUCCESS; Markdown local links SUCCESS.
- Wix platform guards pasó en PR #2408 y #2410. No se disparó en los pushes posteriores porque los merges fueron solo documentales y el workflow restringe los paths de push. No afirmar un status platform-guards en el HEAD actual.

PR #2409, #2411 y #2413 se cerraron sin merge por solapamiento/divergencia; la evidencia útil se conservó en #2408, #2410 y #2412. No hay cambios funcionales derivados de esta consolidación.

**Runtime no cambia:** Wix sigue Draft; no se ejecutó batería Preview autenticada ni revisión visual, no se hicieron escrituras CMS/Bookings/TPV, no se publicaron páginas ni se ejecutaron writers Graph o remisiones AEAT. RELEASE sigue **NO-GO**.

---

# Revalidación live y handoff operativo — 2027-01-02

## 1. Alcance y método

Corte de solo lectura realizado con GitHub, Wix Site Context/Members API y Microsoft SharePoint conectado como `marian@`. La evidencia identifica por separado código, CI, configuración/tenant y Runtime. No se usaron mutadores CMS/económicos, creación de carpetas, cambios ACL, publicación ni writers externos.

## 2. GitHub y código

El commit `6f9a0bc...` es un follow-up documental sobre identidad TPV. El documento `docs/ops/2027-01-02-staff-identity-tpv-close.md` registra que la implementación y sus tests contractuales ya están en main y que no hubo cambios de código en esa intervención. Su addendum nombra `0edc1c8...` como HEAD padre; esta auditoría y el `STATE-NOW` actualizado prevalecen para el HEAD actual `6f9a0bc...`.


### Baseline

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `main`.
- HEAD: `6f9a0bc973da68f214271c4159624fa914ba399f`.
- PR abiertas: 0.
- PR #2405 y #2406 integradas; #2406 creó el HEAD predecesor. El commit documental `6f9a0bc973da68f214271c4159624fa914ba399f` es el HEAD actual.

### CI

| SHA / contexto | Run | Resultado |
|---|---:|---|
| PR #2405 head `279288d30dc0839a772b437b61e3b85e6e05a522` — Backend | 53215733262 | SUCCESS |
| PR #2405 head — Wix platform guards | 53215733240 | SUCCESS |
| PR #2405 head — Documentation | 53215733252 | SUCCESS |
| PR #2406 head `65e8eaed0482fa7e857b378964b61d39d38886f8` — Backend | 53215981346 | SUCCESS |
| PR #2406 head — Wix platform guards | 53215981347 | SUCCESS |
| PR #2406 head — Documentation | 53215981377 | SUCCESS |
| main HEAD `0edc1c8...` — Backend post-merge | 53216140662 | SUCCESS |
| main HEAD — Documentation post-merge | 53216140700 | SUCCESS |
| main HEAD `6f9a0bc...` — Backend post-merge | 53216914545 | SUCCESS |
| main HEAD `6f9a0bc...` — Documentation post-merge | 53216914441 | SUCCESS |

El workflow `wix-platform-guards.yml` sí pasó en la PR #2406, pero su trigger push limita paths a `src/**`, `tests/audit/**`, el checker de Markdown y el propio workflow. El merge #2406 fue solo documental, por lo que no se generó un run platform-guards en push. En el HEAD actual `6f9a0bc...`, el endpoint de commit statuses expone únicamente `Markdown local links=success`. No declarar que los tres contextos estén publicados como statuses en el HEAD de main.

### A1 — navegación Preview TPV

PR #2400 está integrada. La corrección reintenta navegación directa a TPV después de la carrera de hidratación/fallback «Más...». Hay test unitario para aparición tardía de TPV. El workflow read-only autenticado de Wix Preview no se ejecutó en este corte; Runtime queda NOT RUN.

### A2 — CajaActual / Estado Cero

Código actual de `src/backend/tpv/tpvRepository.js` inspeccionado:

- `initializeTpvCaja()` adquiere `withCajaActualProjectionLock`.
- Lee el singleton fijo y, si ya existe, valida integridad y no lo sustituye.
- Si falta, usa `new Date()` y `buildCanonicalTpvCajaBootstrap()`.
- Tras insertar, consulta de nuevo el singleton; no devuelve éxito sin read-back.
- `docs/ESQUEMA_CMS.md` declara CajaActual revisión física 24, 87 campos y documenta importes/contadores cero, `cashRegisterStatus=CERRADA`, marca temporal dinámica compartida y estructuras iniciales vacías.

Esto verifica el contrato en código/documentación, no el estado de la colección live. No se ejecutó inicialización, reset ni escritura. El bootstrap canónico no clasifica automáticamente el registro como PRUEBA; no usarlo como mecanismo de sustitución de un singleton operativo compartido.

### A3 — TPV-09 / conciliación

El test `src/backend/tests/tpv-09-persistent-sequential.integration.test.mjs` existe en main y cubre:

1. Apertura mediante `abrirSesionCaja` con fondo inicial cero en el fixture local.
2. Tres llamadas secuenciales a `registrarCobroVentaPendiente`.
3. Read-back de venta, pagos y movimientos tras cada parcial.
4. Rechazo del cierre prematuro mientras hay saldo pendiente.
5. Cierre Z final y read-back de un único cierre con caja cerrada.

Es integración offline con dobles locales Wix CMS/eCommerce. No es Runtime Wix ni acredita persistencia en tenant. Issues #1918 y #522 siguen abiertas; no se ha cerrado la conciliación Runtime de pagos offline ni la discrepancia histórica de flags Bookings V2/CMS.

### Interfaz TPV

PR #2405 integrada, CSS-only en `#htmlTPV.txt`; layout de portátil desde 1100×640 CSS px y variante compacta 640–699 px. No modifica markup, IDs, handlers, protocolo ni lógica comercial. CI contractual SUCCESS; inspección visual real en Wix Preview pendiente.

## 3. Wix

GetSiteContext actual:

- MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Draft**.
- Wix Editor clásico, Velo activo, EUR, Europe/Madrid.
- Apps: Bookings, Forms & Payments, Gift Cards, Invoices V1, Members Area, Payments, Stores Catalog V3, Blog y SEO.

Members API por email encontró el miembro QA esperado y devolvió estado `APPROVED`. No se registran aquí datos personales ni contacto.

La consulta Members no devuelve asignaciones de roles personalizados TPV. La búsqueda de documentación Wix realizada encontró APIs de roles de grupos y de colaboradores de cuenta/sitio, no un endpoint confirmado para consultar estos dos roles personalizados de miembro. Por tanto:

- Roles TPV efectivos del miembro QA: **NO VERIFICADOS**.
- ACL nativa de `/tpv` y `/zona-marian`: **NO VERIFICADA**.
- Sincronización byte a byte de los cinco HTML con los componentes Editor: **NO EXPUESTA EN CONECTOR**.
- Página «Mis reservas» F1-only: issue #2236 OPEN.
- Privacidad anónima Members FullData/PublicData: issue #2254 OPEN (P0).
- Superficie pública/legal: no se volvió a inspeccionar en este corte; la corrección sigue pendiente según la evidencia previa, sin cambios efectuados.

## 4. SharePoint — cuenta marian@

### Biblioteca y particiones

Biblioteca `MarianMadrid_RegistroFiscal` localizada en el sitio `MarianMadridCumplimiento`.

Ruta inspeccionada: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`.

| Partición | Estado de lectura |
|---|---|
| 2026/12 | Existe; ChildCount 3 |
| 2027/01 | Existe; ChildCount 0 |
| 2027/02–12 | Las doce particiones 01–12 están presentes bajo 2027 |

La carpeta 2027/01 coincide con el FolderId indicado en el contexto. No se crearon carpetas ni archivos.

### ACL de carpetas

Read-back de permisos en 2026/12 y 2027/01, 02, 03, 04 y 06:

- Propietarios: `owner`.
- Integrantes: `read`.
- Marian: `write`.
- Admin Marian: `write`.
- Contable: `read`.
- También se devuelve una entrada de enlace `existingAccess/read` cuya identidad no está resuelta por el conector.

Esto confirma el rol efectivo mostrado para Integrantes en las seis carpetas examinadas. El contenido de `inheritedFrom` no permite concluir por sí solo si la herencia está rota o configurada.

### Listas de integración

Las cuatro listas existen y la lectura de elementos devuelve:

| Lista | Elementos |
|---|---:|
| MM_IntegrationEvents | 1 |
| MM_IntegrationReconciliation | 2 |
| MM_IntegrationDeadLetter | 1 |
| MM_IntegrationHealth | 2 |

Los elementos inspeccionados son SIMULACRO/QA, con IDs y rutas sintéticas. No acreditan una entrega, conciliación o health check real.

### Límites del conector

El conector de permisos expone archivos/carpetas, no ACL de listas. No se pudo verificar:

- ACL/herencia de las cuatro listas.
- Índices únicos y definición de columnas.
- Configuración de `Wix_AppendOnly_SinBorrado`.
- Límite de versiones 500.
- Tareas que requieran PowerShell 7 o privilegios globales Entra ID.

No se modificaron ACL, listas, índices, versionado ni archivos.

## 5. Seguridad, dinero y AEAT

En `src/backend/internalConfig.js` de main se verificó:

- `AEAT_ENVIRONMENT_CONFIG.ENVIRONMENT_MODE = TEST_EXTERNAL`.
- `DEFAULT_ENVIRONMENT = TEST_EXTERNAL`.
- `ALLOWED_ENVIRONMENTS = ["TEST_EXTERNAL"]`.
- `PRODUCTION_APPROVED = false`.
- `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED = false`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.

Los módulos oficiales AEAT/SIF/QR no se modificaron. No se ejecutaron cobros/capturas, reservas, devoluciones, cierres sobre tenant, CMS writes, reset de CajaActual, notificaciones, automatizaciones, jobs, SharePoint Graph writers ni remisiones fiscales.

## 6. Backlog vivo reconsultado

| Issue | Estado |
|---|---|
| #2236 Mis reservas F1-only | OPEN |
| #2254 privacidad Members | OPEN · P0 |
| #520 automatizaciones | OPEN · P0 |
| #1210 ciclo F2 Cart V2 | OPEN · P0 |
| #1204 expiración/pago tardío Cart V2 | OPEN · P0 |
| #1918 pagos offline/atribución | OPEN |
| #525 CAS/serialización CajaActual | OPEN · P0 |
| #290 claims webhooks | OPEN · P0 |
| #416 compensaciones/caja | OPEN · P0 |
| #523 conciliación CitasF2 | OPEN · P0 |
| #522 flags pago Bookings V2/CMS | OPEN · P1 |
| #1616 roles TPV Runtime | OPEN |
| #2255 sincronización Editor/GitHub | OPEN |

## 7. Asignación y siguiente acción

### Operador — Wix Editor / PC

1. Ejecutar `wix-preview-readonly-battery.yml` con `expected_site_state=draft` y sesión autenticada.
2. Validar navegación TPV, ACL/roles QA y responsive en 1366×768 y 1100×640; registrar capturas.
3. Comparar hashes/contenido de los cinco HTML de main con `q39h6`, `q5vps`, `xnfr4`, `yl5th` y `gn7mx`; no pegar ni publicar sin revisar el diff.
4. Completar auditoría de superficie pública/legal con datos empresariales confirmados.
5. Ejecutar comandos PowerShell 7 para versionado/ACL/herencia solo con el perfil y privilegios correctos.

### admin@ — Entra ID

Revisar Security Defaults, Break Glass y appRoleAssignments/Sites.Selected desde Entra ID. No se hizo ninguna operación con privilegios globales en esta sesión.

### Bloqueos de seguridad

No ejecutar `wix-preview-controlled-tpv-write-e2e.yml`, resetear CajaActual, alterar #523/#290/#525 ni publicar Wix. El Preview/Test Site comparte CMS con LIVE; las restricciones del usuario prohíben estos mutadores. La autorización previa de sincronización SharePoint general no convierte una prueba de canario ni un ciclo horario en E2E aceptado.

**Veredicto: RELEASE NO-GO.** El siguiente paso crítico único es la batería read-only autenticada en Wix Preview, seguida de evidencia visual y ACL/roles; solo entonces se repriorizan los E2E bloqueados.
