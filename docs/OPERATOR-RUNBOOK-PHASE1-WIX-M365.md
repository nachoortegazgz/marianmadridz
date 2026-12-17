> **AVISO DE SUSPENSIÓN — 2026-12-17:** este runbook conserva pasos históricos de QA sintético y provisión de `_QA_SINTETICO`. No ejecutar sus pasos que abran ventanas QA, aprovisionen carpetas, preparen rutas `synthetic-qa` o habiliten el writer. El destino objetivo es la biblioteca original `MarianMadrid_RegistroFiscal`, sin árbol QA; la única especificación vigente de la capa externa y sus flujos PA-01..PA-05 es [el plan de implementación, sección 12](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Las barreras `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true` y `RELEASE: NO-GO` permanecen activas. Este runbook se conserva como evidencia histórica de procedimientos previos; no es una autorización de ejecución.

---

# Guion del operador humano — Fase 1 Wix Draft + M365

## Corte E3.3 — verificación previa del operador (2026-12-14; documentación alineada tras PR #1385)

**HEAD de main al iniciar la limpieza posterior a E3.3:** b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7 (PR #1385). PR #1384 integrada mediante squash; merge SHA 817ec37c8d4bf2cb886e02fb8366d71aed33ac52.  
**Sitio objetivo:** Marian Madrid, Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e; estado Wix confirmado: Draft, no publicado.  
**Auditoría Wix READ-ONLY:** [inventario de páginas, Lightboxes, secretos y colecciones](audits/2026-12-14-WIX-READONLY-PREFLIGHT-E3-3.md). La auditoría y los merges no sincronizan código en Editor, no ejecutan Graph y no publican el sitio.  
**Limpieza posterior:** [auditoría de código y deuda E3](audits/2026-12-14-POST-E3-CLEANUP-AUDIT.md).

El código de ZONA MARIAN confirma el ID de componente real **#htmlAdmin** (fallback de Velo en src/pages/ZONA MARIAN.gn7mx.js). No inferir el ID desde el nombre del archivo #htmlAdmin.txt.

### Separación obligatoria de credenciales y configuración

#### GitHub Repository Secrets / variables de Actions — Playwright Preview

- **TPV Preview read-only:** secreto WIX_TPV_STORAGE_STATE_JSON. WIX_PREVIEW_URL es el destino de workflow_dispatch/env, con valor aprobado https://www.marianmadrid.es/tpv?rc=test-site; no es una credencial.
- **Booking Preview:** secreto preferido WIX_BOOKING_STORAGE_STATE_JSON. Los workflows aceptan también el nombre heredado WIX_BOOKING_MEMBER_STORAGE_STATE_JSON como fallback. Ambos se inyectan en el proceso como WIX_BOOKING_STORAGE_STATE_JSON.
- **Identidad QA TPV para el runner e2e:** WIX_QA_CUSTOMER_NAME, WIX_QA_CUSTOMER_EMAIL, WIX_QA_CUSTOMER_PHONE y WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES. Solo para pruebas sintéticas con escritura expresamente autorizada; no son necesarios para el workflow TPV read-only.
- **Identidad QA Booking sandbox-write:** WIX_BOOKING_TEST_NAME, WIX_BOOKING_TEST_EMAIL y WIX_BOOKING_TEST_PHONE. El workflow requiere además las entradas manuales confirm_sandbox_writes=true y confirm_notifications_guarded=true; por defecto ambas son false.
- **Confirmaciones TPV de escritura:** WIX_TPV_E2E_ALLOW_WRITES=YES, WIX_TPV_QA_SITE_CONFIRMED=YES, WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES, WIX_TPV_AUTOMATIONS_GUARDED=YES, WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES y WIX_TPV_FICTITIOUS_TRANSACTIONS=YES, además de WIX_TPV_OPENING_CASH explícito. No activar estas declaraciones para ejecutar este preflight.
- Los workflows Playwright preparan PLAYWRIGHT_MODULE_ROOT en $RUNNER_TEMP/playwright/node_modules. scripts/playwright-auth.mjs también admite --module-root PATH para sesiones manuales; los runners Booking consumen la variable PLAYWRIGHT_MODULE_ROOT. No almacenar storage state en el repositorio ni en Wix Secrets Manager.

No confundir las variables de entorno que consume un proceso con los nombres del secreto de Actions. Los valores nunca deben aparecer en informes, terminal, commits ni artefactos.

#### Wix Secrets Manager — Graph backend

Nombres esperados:
- MM_GRAPH_TENANT_ID
- MM_GRAPH_CLIENT_ID
- MM_GRAPH_CLIENT_SECRET
- MM_GRAPH_SITE_ID
- MM_GRAPH_DRIVE_ID
- MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY

En el inventario de Wix del 2026-12-14 aparecen los cinco primeros por nombre. MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY no aparece y debe permanecer ausente/desactivado. MM_GRAPH_FOLDER_PATH también aparece como legado; no sustituye el routing explícito del código. No consultar valores secretos.


**Estado:** procedimiento preparado; no ejecutado.  
**Objetivo:** sincronizar el código revisado en Wix Draft/Preview y verificar la preparación M365 sin habilitar entrega externa ni escrituras fiscales.

## 0. Precondiciones y límites

> El anexo teórico `docs/architecture/CAPA-EXTERNA-ANEXO-DETALLES-IMPLEMENTACION.md` añadido recientemente no es fuente ejecutable: sus dominios y algunas rutas difieren del contrato de `rawSharePointRouting.js` y de los esquemas versionados. No ejecutar su limpieza de colecciones ni su secuencia de activación de flags.
>
> Wix ofrece `siteWindow.viewMode()` para distinguir Preview/Site en frontend, pero no es una señal de autorización backend. `siteWindow.env()` distingue rendering backend/browser y la documentación advierte que Preview no usa SSR; tampoco acredita el contexto de una llamada a WebMethod. No aceptar un parámetro enviado por el navegador como prueba de `synthetic-qa`.

- Repositorio: nachoortegazgz/marianmadridz; partir del main aprobado y anotar su SHA.
- Sitio Wix: Marian Madrid Peluquería y Estética, Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e.
- Sitio SharePoint único: MarianMadridCumplimiento; biblioteca única: MarianMadrid_RegistroFiscal.
- Tenant: f1524d4e-8509-4e25-b280-dc69d338c1f5.
- App ID: 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef.
- Site ID Graph: marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba.
- Drive ID: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- No utilizar el sitio QA revocado ni la biblioteca Documents.
- No activar MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY, EXTERNAL_INTEGRATION_READ_ONLY, RAW_SOURCE_CAPTURE_MODE, jobs/cron ni gates AEAT. No ejecutar escrituras reales, cargos ni remisiones.
- La creación de raíces SharePoint y la concesión de permisos son mutaciones administrativas: ejecutarlas solo con aprobación explícita del propietario y administrador M365 autorizado. El preflight de este guion es GET-only.

## 1. Sincronización Wix Classic (Draft)

**Contrato confirmado por la propietaria del proyecto:** el código Velo del repositorio GitHub se sincroniza automáticamente con Wix Editor Classic tras cada actualización de GitHub. La excepción son los cinco archivos HTML de widgets, que requieren actualización manual en sus HtmlComponents.

1. Mantener main como fuente de verdad. Tras cada merge, registrar el SHA completo y confirmar que Wix Editor refleja el código Velo actualizado; no ejecutar un segundo mecanismo CLI/Git de sincronización.
2. Actualizar manualmente, sin reformatear ni modificar, el contenido de estos cinco archivos en sus HtmlComponents:
   - #html1.txt
   - #html2.txt
   - #htmlAdmin.txt
   - #htmlTPV.txt
   - #htmlWidgetCustomService.txt
3. Resolver cada HtmlComponent por su página/ID real en el Editor. Guardar y comprobar los cinco componentes, incluidos bridge/version/nonce donde corresponda.
4. Verificar en Wix Editor las restricciones nativas de acceso de TPV y ZONA MARIAN para Propietaria/Staff. El inventario de páginas por API no acredita sus reglas de acceso.
5. Mantener el sitio en Draft. No pulsar Publish. Registrar SHA Velo y versión/fecha de actualización de cada widget por separado.

## 2. Wix Secrets Manager — seis nombres de configuración Graph

En el sitio correcto, crear/verificar los nombres siguientes. Introducir los valores directamente en Wix Secrets Manager; nunca pegarlos en chat, código, documentación ni logs. No leer ni imprimir el Client Secret.

| Nombre | Valor esperado |
|---|---|
| MM_GRAPH_TENANT_ID | f1524d4e-8509-4e25-b280-dc69d338c1f5 |
| MM_GRAPH_CLIENT_ID | 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef |
| MM_GRAPH_CLIENT_SECRET | Secreto vigente del registro de aplicación autorizado; cargarlo directamente. |
| MM_GRAPH_SITE_ID | marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba |
| MM_GRAPH_DRIVE_ID | b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B |
| MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY | Debe permanecer ausente o desactivada; no crear ni activar en esta fase. |

- MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY: debe permanecer ausente o desactivada.
- La presencia del nombre no demuestra que el valor sea correcto ni que Runtime pueda leerlo. Registrar solo presencia/ausencia y resultado sanitizado de la comprobación.

## 3. Microsoft 365 / Graph PowerShell

### 3.1 Preflight de permisos (GET-only, identidad administrativa app-only)

**Importante:** Microsoft Graph no admite permisos delegados para listar permisos del sitio con Get-MgSitePermission. El preflight requiere un principal administrativo separado con permiso de aplicación Sites.FullControl.All y consentimiento de administrador. No usar la app Wix objetivo (que debe conservar Sites.Selected: write) como identidad administrativa. Usar certificado, no copiar secretos a este guion.

Si el tenant ya dispone de una aplicación de administración autorizada con Sites.FullControl.All y certificado disponible en el equipo, completar los dos valores locales siguientes. Si no existe esa identidad, detenerse y solicitar al administrador M365 que ejecute el preflight; no crear una app de privilegio alto sin autorización.

```powershell
Import-Module Microsoft.Graph.Authentication
Import-Module Microsoft.Graph.Sites
Import-Module Microsoft.Graph.Files

$tenantId = "f1524d4e-8509-4e25-b280-dc69d338c1f5"
$siteId = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba"
$driveId = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B"
$appId = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef" # aplicación Wix objetivo
$appName = "MarianMadrid-WixIntegration"
$adminAppId = "<ADMIN_APP_ID_WITH_SITES_FULLCONTROL_ALL>"
$certificateThumbprint = "<LOCAL_CERTIFICATE_THUMBPRINT>"

Connect-MgGraph -TenantId $tenantId -ClientId $adminAppId -CertificateThumbprint $certificateThumbprint -NoWelcome

$permissions = Get-MgSitePermission -SiteId $siteId -All
$matching = @($permissions | Where-Object {
    $ids = @(
        $_.GrantedToIdentities | ForEach-Object { $_.Application.Id }
        $_.GrantedToIdentitiesV2 | ForEach-Object { $_.Application.Id }
        $_.GrantedTo.Application.Id
    ) | Where-Object { $_ }
    $ids -contains $appId
})

$matching | Select-Object Id, Roles
if ($matching.Count -gt 1) {
    throw "Hay grants duplicados para la aplicación; detenerse y reconciliar manualmente."
}
if ($matching.Count -eq 1) {
    if (@($matching[0].Roles) -notcontains "write") {
        throw "El grant existente no contiene write; no crear un grant duplicado."
    }
    Write-Host "Grant existente localizado; comprobar que el alcance aprobado es exactamente Sites.Selected: write."
} else {
    Write-Host "No existe grant para la app Wix en este sitio; la creación requiere aprobación expresa."
}
```

### 3.2 Crear el grant Sites.Selected: write (MUTACIÓN — aprobación obligatoria)

Ejecutar solo si el preflight app-only encontró cero grants, el administrador confirmó tenant/app/sitio y el propietario autorizó expresamente la mutación. Se mantiene la misma identidad administrativa app-only del paso 3.1. No conceder owner, manage, fullcontrol ni permisos tenant-wide a la app Wix objetivo.

```powershell
$params = @{
    roles = @("write")
    grantedToIdentities = @(
        @{
            application = @{
                id = $appId
                displayName = $appName
            }
        }
    )
}

$grant = New-MgSitePermission -SiteId $siteId -BodyParameter $params
$grant | Select-Object Id, Roles

# Verificación posterior obligatoria con la misma identidad app-only
$verified = Get-MgSitePermission -SiteId $siteId -All
$verified | Where-Object {
    $ids = @(
        $_.GrantedToIdentities | ForEach-Object { $_.Application.Id }
        $_.GrantedToIdentitiesV2 | ForEach-Object { $_.Application.Id }
        $_.GrantedTo.Application.Id
    ) | Where-Object { $_ }
    $ids -contains $appId
} | Select-Object Id, Roles
```

**Alternativa delegada:** el endpoint de creación también admite un usuario delegado con Sites.FullControl.All, pero ese usuario debe tener rol administrador de SharePoint (o superior) y ser miembro del sitio objetivo. Get-MgSitePermission sigue sin admitir delegated; por tanto, la verificación posterior debe volver a ejecutarse con la identidad administrativa app-only del paso 3.1. No mezclar ambos contextos en la misma sesión.

Si no hay identidad administrativa app-only con certificado y Sites.FullControl.All ya aprobada, no ejecutar el grant ni intentar compensarlo con Sites.ReadWrite.All o con la app Wix objetivo.

### 3.3 Verificar y, solo con aprobación, crear las raíces 05 y 07

La lectura física del 2026-12-14 encontró ausentes las raíces 05_Paquetes_Gestoria_Trimestral y 07_Laboral_RD8_2019. El mapa aprobado contiene ocho raíces; no crear una novena. Primero comprobar el root y todas sus páginas:

```powershell
$root = Invoke-MgGraphRequest -Method GET -Uri "https://graph.microsoft.com/v1.0/drives/$driveId/root"
$uri = "https://graph.microsoft.com/v1.0/drives/$driveId/items/$($root.id)/children?%24select=id,name,folder"
$children = @()
while ($uri) {
    $page = Invoke-MgGraphRequest -Method GET -Uri $uri
    $children += @($page.value)
    $uri = $page.'@odata.nextLink'
}
$children | Select-Object id, name, folder
```

Para crear únicamente una raíz ausente, después de aprobación expresa y tras confirmar que no existe un elemento con ese nombre:

```powershell
$requiredRoots = @("05_Paquetes_Gestoria_Trimestral", "07_Laboral_RD8_2019")
foreach ($name in $requiredRoots) {
    $matches = @($children | Where-Object { $_.name -ceq $name })
    if ($matches.Count -gt 1) {
        throw "Hay duplicados para $name; detenerse."
    }
    if ($matches.Count -eq 1) {
        if (-not $matches[0].folder) { throw "$name existe pero no es carpeta." }
        Write-Host "Ya existe: $name"
        continue
    }

    # MUTACIÓN: requiere autorización expresa para crear esta raíz de negocio.
    $body = @{
        name = $name
        folder = @{}
        "@microsoft.graph.conflictBehavior" = "fail"
    }
    New-MgDriveItemChild -DriveId $driveId -DriveItemId $root.id -BodyParameter $body
}
```

Volver a ejecutar el bloque GET-only y guardar evidencia sanitizada de que ambas raíces existen una sola vez. No crear carpetas de año/mes ni subárboles QA en este paso.

### 3.4 Verificación del árbol RAW QA sin escrituras

Usar la aplicación administrativa app-only separada (certificado local y permiso Sites.FullControl.All). La aplicación Wix objetivo se conserva con Sites.Selected: write.

```powershell
$appId = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef"
& .\scripts\m365\Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly -AdminAppId $adminAppId -CertificateThumbprint $certificateThumbprint -ApplicationClientId $appId -Months @('2026/12','2027/01')
```

VerifyOnly es GET-only. Verifica las rutas RAW sintéticas completas bajo 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad, respetando los subárboles de rawSharePointRouting.js. La raíz 05_Paquetes_Gestoria_Trimestral queda excluida del allowlist RAW. Meses por defecto: mes actual y siguiente; se pueden fijar con -Months @('2026/12','2027/01'). Si informa rutas ausentes, solo después de comprobar el grant y la biblioteca canónica se puede ejecutar sin -VerifyOnly con autorización administrativa específica. La provisión crea exclusivamente subcarpetas QA bajo raíces existentes; nunca archivos de negocio ni ACL.

## 4. Ventana de captura RAW sintética — TTL 15 minutos

El símbolo real del repositorio es `openRawSyntheticCaptureWindow` en `src/backend/exports/rawCaptureWindow.web.js`; no existe un export llamado `openRawSyntheticQaWindow`. El TTL contractual es `RAW_CAPTURE_WINDOW_TTL_MS = 15 * 60 * 1000`.

**Estado actual: BLOQUEADA.** La función exige `RAW_SOURCE_CAPTURE_MODE = "qa_synthetic_local"`, mientras que el invariante vigente de este proyecto es `RAW_SOURCE_CAPTURE_MODE = "disabled"`. No cambiarlo ni invocar una apertura hasta una autorización separada, explícita y documentada. También exige `EXTERNAL_INTEGRATION_READ_ONLY = true`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`, secreto `RAW_SYNTHETIC_CAPTURE_WINDOW`, colaborador Staff, `requireMarianManager` e identidad de operador verificada.

Cuando exista esa autorización independiente:

1. Verificar los gates reales y el SHA de Velo instalado; no aceptar señales Preview/Live enviadas por el navegador.
2. Invocar el WebMethod con `{ confirmSyntheticQaWindow: true }`; no enviar `environment`, `viewMode` ni `isPreview`.
3. Comprobar el resultado `SUCCESS`, el registro `RAW_SOURCE_CAPTURE_WINDOW` en `ControlOperativo` y su `expiresAt`.
4. Ejecutar únicamente el round-trip sintético previamente aprobado dentro de los 15 minutos.
5. Dejar expirar la ventana; no prolongarla mediante aperturas repetidas. Verificar que la autorización expirada ya no permite capturar.

Un `NOT_OPENED` no se corrige relajando flags, roles, secretos o validaciones. La ventana no habilita por sí misma entrega Graph ni cambia `EXTERNAL_INTEGRATION_READ_ONLY`.

## 5. Runner TPV autenticado de Wix Preview

El runner de escritura es `scripts/wix-published-site-tpv-e2e.mjs`; la URL se valida con `scripts/published-site-url-guard.mjs`. Para Preview, el destino exacto aprobado por el contrato es:

- `WIX_TPV_TARGET=preview`
- `WIX_PREVIEW_URL=https://www.marianmadrid.es/tpv?rc=test-site`
- Ruta de página `/tpv`.
- Secreto GitHub Actions `WIX_TPV_STORAGE_STATE_JSON`: storage state de una identidad QA autorizada. El workflow lo materializa como fichero temporal; el runner consume `WIX_STORAGE_STATE_PATH`. Nunca imprimir, versionar ni adjuntar el JSON.

El modo por defecto es `WIX_TPV_E2E_MODE=read-only`. No abre caja, registra ventas, cobra, reembolsa ni emite Ticket X/Z. Los modos `session-open` y `e2e` solo se admiten en Preview y requieren, de forma acumulativa, estas siete variables de autorización/fondo:

- `WIX_TPV_E2E_ALLOW_WRITES=YES`
- `WIX_TPV_QA_SITE_CONFIRMED=YES`
- `WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES`
- `WIX_TPV_AUTOMATIONS_GUARDED=YES`
- `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`
- `WIX_TPV_FICTITIOUS_TRANSACTIONS=YES`
- `WIX_TPV_OPENING_CASH` explícito, no negativo y con hasta dos decimales.

Para el modo `e2e`, el runner exige además identidad cliente QA ficticia mediante los secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE` y `WIX_TPV_TEST_CUSTOMER_CONFIRMED=YES`. No escribir esos datos en documentación, logs ni informes.

Los valores `YES` son declaraciones de comprobaciones efectivamente realizadas, no interruptores para sortear gates. No ejecutar escrituras en PR, Published/LIVE ni con clientes, medios de pago, automatizaciones o notificaciones reales. El runner debe seguir registrando `externalPaymentsInvoked=false`.

## 6. Checklist administrativo M365 — pendiente del administrador

- [ ] Activar y comprobar MFA para `admin@marianmadrid.es` y `marian@marianmadrid.es`.
- [ ] Crear/verificar una cuenta de emergencia **Break Glass**, con credenciales custodiadas fuera del flujo diario, alertas y procedimiento de prueba controlado.
- [ ] Crear y validar el rol SharePoint `Wix_AppendOnly_SinBorrado`: partir de Colaborar y retirar **Eliminar elementos**, **Eliminar versiones** y **Editar elementos**; verificar permisos efectivos por identidad y carpeta. No interpretar la pertenencia a un grupo como prueba de ACL.
- [ ] Activar versionado principal en `MarianMadrid_RegistroFiscal` con umbral mínimo de 500 versiones y obtener read-back.
- [ ] Resolver por escrito la decisión Purview: comprobar la licencia/funciones reales de Business Premium o add-on apropiado y su disponibilidad para retención bloqueada; si no se contrata, documentar expresamente el límite: no afirmar WORM/immutabilidad frente a administradores globales.
- [ ] Crear/verificar la columna `MM_EventKey` con tipo adecuado, obligatoriedad cuando corresponda, índice y unicidad; probar colisión/replay antes de producción.
- [ ] Resolver el resultado Graph `Integrantes: roles []`. Es ambiguo y no acredita ni lectura ni escritura; obtener ACL efectiva por grupo, usuario, herencia, carpeta y principal de aplicación.
- [ ] Inventariar PA-01..PA-05: propietario, trigger, conexiones, referencias, permisos, destino, política de reintentos, concurrencia, idempotencia y escritor efectivo. Debe existir un solo escritor autorizado por ruta/dominio; prohibir escritores paralelos entre Power Automate, Wix, cron, Graph y procesos manuales.
- [ ] Pre-provisionar/verificar las rutas RAW bajo _QA_SINTETICO exclusivamente en las raíces 06/07/08, siguiendo exactamente rawSharePointRouting.js y syntheticQaPath(). La raíz 05 es solo para paquetes trimestrales y queda fuera del allowlist RAW. Ejecutar primero Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly -AdminAppId $adminAppId -CertificateThumbprint $thumbprint -ApplicationClientId $appId; VerifyOnly es GET-only.

**Contrato físico RAW:** sharePointGraph.js antepone _QA_SINTETICO inmediatamente después de la raíz permitida. Las rutas resultantes son 06/07/08 + subárbol RAW + dominio + AAAA/MM según rawSharePointRouting.js. El script de provisión crea solo subcarpetas bajo raíces existentes; nunca crea raíces de negocio, escribe archivos ni modifica ACL. La comprobación de grant app-only usa una aplicación administrativa separada con Sites.FullControl.All; la app Wix objetivo conserva exclusivamente Sites.Selected: write. No usar la biblioteca predeterminada Documentos compartidos en lugar de MarianMadrid_RegistroFiscal.

## 7. Cutover controlado — Draft → QA → Live

### Draft
- Revisar y fusionar código mediante PR y CI; sincronizar el SHA exacto con Wix Editor y registrar los IDs de componentes.
- Mantener Draft. No publicar por el hecho de que CI esté verde.

### QA / Preview
- Confirmar sitio QA exacto, storage state QA, ausencia de notificaciones a clientes, automatizaciones aisladas, pagos ficticios y read-back de CMS.
- Ejecutar primero los smokes read-only. Las escrituras sintéticas requieren aprobación separada, ventana temporal autorizada y aislamiento demostrado.
- Antes de limpiar datos QA, inventariar colecciones transaccionales y registros marcados con `testRunId`/`PRUEBA-`; exportar snapshot, contar, validar el allowlist exacto de IDs y obtener aprobación del operador.
- La limpieza, si se autoriza, será selectiva y limitada a registros transaccionales de QA identificados. **Preservar siempre** `ServiciosCatalogo`, `MapaStaff` y `CONFIG_SISTEMA`. No usar borrado masivo de colecciones ni tocar ledgers, cierres, facturas, auditoría, `ControlOperativo`, claims, outbox, recibos o históricos append-only.

### Live
- No pasar a Live hasta que Runtime, M365, hardware, aceptación fiscal y aprobación formal estén documentados y `RELEASE` cambie de NO-GO por decisión explícita.
- No trasladar registros sintéticos de QA a Live. Publicar el SHA aprobado y repetir preflight read-only en el destino.
- Encender, si se autoriza, una sola capacidad/flag cada vez, con responsable, ventana, rollback y read-back. Captura RAW, entrega Graph/Power Automate, crons, AEAT y fichaje conservan sus gates independientes; no activar en bloque ni inferir autorización de una publicación.

**Estado de este corte:** no se ejecutó limpieza de CMS, provisión SharePoint, apertura de ventana RAW, escritura de Preview, activación de flags ni publicación. Se mantienen los invariantes de seguridad y `RELEASE: NO-GO`.

## 8. Orden de smokes en Wix Preview

Usar exclusivamente identidades de prueba y datos sintéticos aislados. Mantener las notificaciones/cobros reales deshabilitados.

1. **Reservas SIMPLE:** disponibilidad → reserva → confirmación → read-back; comprobar que no se emiten notificaciones externas.
2. **Reservas DUAL:** disponibilidad de ambas fases, gap, persistencia correlacionada y read-back de F1/F2; comprobar idempotencia y ausencia de duplicados.
3. **Rechazo de MEMBER no staff en TPV:** iniciar sesión con un SiteMember que no sea colaborador Bookings Staff; invocar bootstrap/WebMethods TPV y comprobar rechazo backend FORBIDDEN/no autorización. No basta con ocultar la página.
4. **TPV completo con staff autorizado:** apertura de sesión, venta, pago, devolución simulada, movimientos, arqueo doble y cierre Z con usuario de dirección. No usar terminal ni medios de pago reales.
5. **Round-trip RAW sintético en _QA_SINTETICO:** NO EJECUTAR hasta que exista señal backend verificable Preview/Live, contrato fuente aprobado, whitelist PII, grant/ACL, secretos, árbol físico, Runtime SHA acreditado y autorización específica. Entonces comprobar reserva append-only, checksum, read-back y recibo inmutable. La bandera sigue desactivada hasta ese momento.

## Criterios de parada

Detener el procedimiento ante un grant duplicado/ambiguo, raíz existente con tipo incorrecto, 403/404 inesperado, SHA Runtime no coincidente, identidad no reconocida, notificación/cargo real, datos personales no previstos o cualquier intento de activar Graph delivery. No corregirlo mediante elevación de permisos, bypass de autorización o habilitación de flags.

## Referencias oficiales

- [New-MgSitePermission — Microsoft Learn](https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.sites/new-mgsitepermission?view=graph-powershell-1.0)
- [Create a new folder in a drive — Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children?view=graph-rest-1.0)
- [Wix siteWindow.viewMode()](https://dev.wix.com/docs/sdk/frontend-modules/window/view-mode)
- [Wix siteWindow.env()](https://dev.wix.com/docs/sdk/frontend-modules/window/rendering/env)


## 9. Estado de acceso a Power Automate y SharePoint — 2026-12-17

La integración SharePoint conectada permite lectura delegada de sitio, bibliotecas, carpetas y metadatos de permisos. No expone administración de Power Automate ni ejecución/lectura de flujos; por tanto, PA-01…PA-05 no se han inspeccionado ni modificado desde esta sesión. No asumir que los flujos existentes están activos, correctos o deshabilitados: revisar su propietario, conexiones, triggers, acciones, concurrencia, reintentos, idempotencia y escritor final en Power Automate.

La lectura de ACL sobre las ocho raíces identifica grupos concretos: Propietarios=owner en todas; Integrantes=write en 01–04/06 y read en 08; Visitantes=read en 01–04/06; 05/07 no devuelven entradas explícitas para Integrantes/Visitantes. La conexión Primary (marian@) devuelve `existingAccess/read` en las ocho raíces; la conexión ADMIN (admin@) devuelve una entrada `owner` sin principal expandido en las ocho. Esta divergencia debe reconciliarse con la política de acceso aprobada antes de modificar ACL.


### Inventario de Power Automate (solo lectura)

Ejecutar `scripts/m365/Export-PowerAutomateInventory.ps1` desde Windows PowerShell 5.1 con la cuenta administrativa y MFA. El script se limita al entorno `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5` y produce un JSON sanitizado con flujos, roles de propietario y conexiones. No exporta definiciones ni secretos, ni modifica flujos/conexiones/permisos. Después revisar manualmente trigger y acciones en Power Automate; el JSON no demuestra ejecución ni idempotencia. Ver [M365-POWERAUTOMATE-READONLY-INVENTORY.md](M365-POWERAUTOMATE-READONLY-INVENTORY.md).


## 10. Cierre operativo M365 Fase 3 — provisión final

Este procedimiento sustituye instrucciones anteriores de provisión RAW QA que no coincidan con los scripts actuales. Ejecutar los dos scripts siguientes desde PowerShell 7.4 o superior, en el equipo administrativo con los módulos indicados. No se requiere editar paneles de SharePoint manualmente.

### 10.1 Provisión de rutas

```powershell
$ErrorActionPreference = 'Stop'
Import-Module Microsoft.Graph.Authentication

$adminAppId = $env:M365_ADMIN_APP_ID
$thumbprint = $env:M365_ADMIN_CERT_THUMBPRINT
if ([string]::IsNullOrWhiteSpace($adminAppId) -or
    [string]::IsNullOrWhiteSpace($thumbprint)) {
    throw 'Configura M365_ADMIN_APP_ID y M365_ADMIN_CERT_THUMBPRINT en el equipo.'
}

& .\scripts\m365\Provision-MarianaMadridRawQaTree.ps1 `
  -Mode VerifyOnly `
  -AdminAppId $adminAppId `
  -CertificateThumbprint $thumbprint `
  -ApplicationClientId '7f2fe5bf-b5b2-483a-bafd-d3479e11ffef' `
  -Months @('2026/12','2027/01') `
  -ReportPath .\artifacts\m365-raw-qa-verify.json

```

Si la verificación informa rutas ausentes y el administrador confirma el grant app-only y el destino canónico, ejecutar explícitamente el mismo comando con `-Mode Apply` (sin `-VerifyOnly`) y después repetir `-Mode VerifyOnly`. El modo por defecto y `-Mode VerifyOnly` son GET-only; solo `-Mode Apply` crea carpetas o renombra los cuatro alias QA aprobados. Nunca elimina ni mueve elementos históricos desconocidos.

### 10.2 Rol append-only

```powershell
$ErrorActionPreference = 'Stop'
Import-Module PnP.PowerShell

$siteUrl = 'https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento'
$pnpClientId = $env:M365_PNP_CLIENT_ID
if ([string]::IsNullOrWhiteSpace($pnpClientId)) {
    throw 'Configura M365_PNP_CLIENT_ID para autenticación interactiva PnP.'
}

& .\scripts\m365\Define-SharePointRoles.ps1 `
  -SiteUrl $siteUrl `
  -ClientId $pnpClientId

# Solo después de revisar el plan y confirmar el grupo y las dos carpetas:
& .\scripts\m365\Define-SharePointRoles.ps1 `
  -SiteUrl $siteUrl `
  -ClientId $pnpClientId `
  -Apply
```

El script clona el rol `Contribute` mediante el objeto PnP y excluye `DeleteListItems`, `DeleteVersions` y `EditListItems`; verifica `AddListItems` y el read-back de las asignaciones. Aplica al grupo SharePoint `Integrantes` únicamente en `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`, retirando `Contribute` y `Write` de ese grupo en esas dos carpetas. No usa `-ClearExisting` ni altera otros grupos. La máscara numérica no se usa como sustituto de los flags CSOM: PnP expone exclusiones tipadas `PermissionKind`.

### 10.3 Contrato de diez rutas lógicas

El router vigente `src/backend/exports/rawSharePointRouting.js` define diez dominios lógicos: `bookings`, `orders`, `payments`, `tpv`, `cash`, `invoices`, `refunds`, `inventory`, `labor` y `documents`. No son diez carpetas raíz independientes. Se enrutan sobre ocho raíces físicas existentes: ocho dominios operativos bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`, inventario bajo `06_Inventario_y_Stock` y laboral bajo `07_Laboral_RD8_2019`. El prefijo `_QA_SINTETICO` se inserta tras cada raíz física. El test T5 comprueba los diez dominios y sus rutas exactas para `2026/12`.

Los nombres `03_TPV_Ventas`, `04_Pagos`, `06_Cierres_Z`, `07_Facturas_AEAT`, `08_Devoluciones`, `09_Auditoria_Sistema` y `10_Documentos_Adjuntos` no constituyen el mapa actual del router. No crear diez carpetas con esos nombres ni mover/borrar esos elementos históricos por inferencia: el contrato vigente usa `03_Pagos_Transacciones`, `04_TPV`, `05_Caja_Movimientos`, `06_Devoluciones_Reembolsos`, `07_Facturas` y `08_Documentos`, además de los destinos separados de inventario y laboral.

### 10.4 Validación T5 y criterio de cierre

Después de completar ambos scripts y guardar los informes de read-back, ejecutar el test offline:
```powershell
node --test src/backend/tests/rawSourceT5.roundtrip.offline.test.mjs
```

El round-trip físico no se ejecuta por el mero hecho de que los tests offline pasen: permanece sujeto a los gates RAW sintéticos independientes descritos en este runbook. No activar captura RAW, Graph delivery, escrituras de negocio, TPV ni AEAT. `RELEASE: NO-GO` se mantiene hasta una aprobación separada.
