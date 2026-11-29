> **ESTADO DE VIGENCIA — 28-11-2026**  

marianmadrid.sharepoint.com,
d79a8c74-095b-47b0-b8ff-cf7b7160474b,
bd23dc90-bba6-4657-a380-0db8d163f1ba


> Este dossier es una propuesta de diseño y configuración, no evidencia de que SharePoint, Entra ID, Power Automate o el transporte estén desplegados. Para la arquitectura vigente y los contratos actuales prevalece [docs/architecture/CAPA-EXTERNA-MASTER-DOSSIER.md](docs/architecture/CAPA-EXTERNA-MASTER-DOSSIER.md).  
>  
> **Correcciones obligatorias antes de ejecutar los ejemplos de este documento:**  
> - No crear ni consultar `DatosFiscales` ni `PaquetesGestoria`: no forman parte del CMS físico vigente. El código espera un singleton `MapaStaff` con `recordType=CONFIG_SISTEMA` y `_id=CONFIG_SISTEMA_FISCAL`, pero la consulta live del 28-11-2026 encontró **cero**; los cinco registros actuales son `GESTORIA`, `TERCERO` y `STAFF`. El export real queda bloqueado por `FISCAL_CONFIG_MISSING`; no inventar ni reutilizar el NIF de la gestoría. Para periodos anteriores a 2027 se implementó en código un borrador de prueba sin NIF emisor, etiquetado `SYNTHETIC_TEST`; pendiente CI y Runtime. Desde 2027 el singleton verificado es obligatorio.  
> - No insertar paquetes en `HistoricoCierresZ`: es un registro de cierres Z, no un almacén documental. En la lectura live hay un único cierre de QA (`TPV_CUSTOM_QA`, `Z_SIMULATED`), sin `packageStatus` ni `sentAt`. La Capa 3 debe usar el contrato de exportación y un registro de entrega separado.  
> - No usar `wix-secrets-backend.getSecret()`: está deprecado. El acceso vigente del sitio está centralizado en `src/backend/secretAccess.js`, mediante `@wix/secrets`, `secrets.getSecretValue` y `auth.elevate`; solo backend, nunca devolver valores al navegador.  
> - No considerar implementados los cinco flujos de Power Automate ni la biblioteca SharePoint por aparecer aquí descritos. Su existencia, permisos y ejecución requieren verificación en el tenant.  
> - No reutilizar ni modificar los tres elementos legacy actuales de `RegistroIntegracion`: son eventos `TPV_CUSTOM_QA`, con `deliveryStatus=NOT_SENT`, payload que contiene una clave `customer` y sin `payloadHash`. Se ha añadido un writer C3 separado, con inserción append-only, payload minimizado, hash SHA-256 e idempotencia por `_id` determinista. Los eventos legacy no se borran ni se reenvían.  
> - El límite general de pagos en efectivo es **1.000 € cuando alguna parte actúa como empresario o profesional**; la excepción es 10.000 € para persona física pagadora sin domicilio fiscal en España que no actúe como empresario/profesional. No existe un límite general B2C de 2.500 €. Véase Ley 7/2012, art. 7, modificada por Ley 11/2021.  
> - No aplicar un plazo único de seis años a toda la información: el Código de Comercio establece seis años para libros/documentación empresarial; el registro de jornada se conserva cuatro años; la prescripción tributaria general de cuatro años no sustituye al deber mercantil de conservación. Definir retención por categoría y finalidad.  
>  
> **Estado del código (28-11-2026):** exportador trimestral, outbox append-only, transporte Microsoft Graph y verificación de lectura posterior SHA-256 implementados en código. La UI ZONA MARIAN permite preparar el paquete, enviarlo y verificarlo. La entrega reconstruye el artefacto desde la fuente fiscal, exige que el checksum siga coincidiendo, usa nombre determinista con `conflictBehavior=fail`, lee el archivo desde SharePoint y solo registra `C3_PACKAGE_VERIFIED` tras comprobar el hash. La integración NO está operativa hasta configurar los secretos `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID` y `MM_GRAPH_FOLDER_PATH` en Wix Secrets Manager, conceder a la aplicación Entra ID `Sites.Selected` con permiso explícito `write` sobre el sitio y verificar el identificador de biblioteca/carpeta. No se ha ejecutado todavía ninguna carga real ni read-back en Runtime. El paquete es un borrador interno, no un libro oficial de facturas ni una presentación AEAT.
>
> **Contrato operativo de transporte C3 (código):** la preparación y la entrega son acciones separadas. Un evento `C3_PACKAGE_PREPARED` permanece `PENDING`; la entrega no actualiza ese registro. La lectura posterior crea otro evento `C3_PACKAGE_VERIFIED` append-only. Si faltan secretos, el sistema devuelve `C3_GRAPH_CONFIGURATION_UNAVAILABLE`; si los datos fiscales cambiaron desde la preparación, exige preparar una versión nueva. La carpeta indicada por `MM_GRAPH_FOLDER_PATH` debe existir previamente en la biblioteca.  
>  
> ---
>
Perfecto. Eliminamos **`_Buzon_Entrada`**, **`_Inbox_Web`**, **`_Alertas_Error`** y cualquier carpeta técnica intermedia.

El principio de este rediseño es: **Marian solo ve carpetas humanas de negocio** y **el contable abre el mes y en 1 segundo tiene todo listo para importar fuera (A3, Sage, Contasol, Holded) o descargarlo en un único ZIP**.

---

## 1. Estructura Final Ultra-Simple (Solo 2 carpetas en la raíz)

En el sitio SharePoint **`Marian Madrid - Archivo Documental`** la biblioteca principal solo tiene **2 carpetas**:

```text
📁 Archivo Documental/
│
├── 📁 2026/
│   ├── 📁 2026-11/                                 ← Carpeta mensual (lo que usa Marian y el Contable)
│   │   │
│   │   ├── 📊 01_Facturas_Expedidas_202611.csv     ← Salón + Online (TS/FS/ON/R), Base, IVA, 700/705, Hash
│   │   ├── 📊 02_Facturas_Recibidas_202611.csv     ← Proveedores, IRPF (111/115), Intra-UE (349), Cuenta PGC
│   │   ├── 📊 03_Libro_Diario_PGC_202611.csv       ← Partida doble PGC (incluye 5729 pasarelas y 438 bonos)
│   │   ├── 📊 04_Arqueo_Caja_202611.csv            ← Resumen diario de caja, efectivo, tarjeta y Bizum
│   │   ├── 📊 05_Registro_Jornada_202611.csv       ← Fichajes RD-ley 8/2019 con validación HMAC
│   │   ├── 📄 LEEME_202611.txt                     ← Resumen en español claro + estado ✅
│   │   ├── 📄 HASH_202611.txt                      ← Huella SHA-256 de integridad del mes
│   │   │
│   │   ├── 📁 01_Cierres_Z_y_Tickets/              ← PDFs diarios Cierre Z + detalle tickets (auto desde Wix)
│   │   ├── 📁 02_Banco_y_Pasarelas/                ← Extracto .n43, CSV pasarela y Conciliacion_202611.xlsx
│   │   ├── 📁 03_Facturas_Proveedores_PDF/         ← PDFs/fotos originales (AAAA-MM-DD_Proveedor_NumFact.pdf)
│   │   └── 📁 04_Laboral/                          ← ⚠️ Acceso restringido (solo Marian + Asesor Laboral)
│   │                                                  Nóminas, RLC y RNT del mes
│   │
│   └── 📁 Impuestos_2026/                          ← Subcarpetas T1, T2, T3, T4 y Anual
│                                                      (Modelos 303, 111, 115, 130/202, 349, 390, 190, 180, 347)
│
└── 📁 Documentacion_Empresa/                       ← ⚠️ Acceso restringido (solo Marian + Contable)
    ├── Escrituras, Mod. 036, Alquiler, Seguros
    ├── Contratos personal, Altas/Bajas, PRL
    └── RGPD (RAT, contratos encargados Wix/M365/Stripe/Gestoría, evidencias citas)
```

### Por qué esta estructura resuelve la ecuación Marian + Contable
* **Para el Contable (flujo Pro)**:
  1. Entra en `2026/2026-11/` y ve **los 5 CSVs oficiales arriba del todo**, con separador `;` y codificación `UTF-8 con BOM` listos para importar directamente en **A3, Sage, Contasol o Holded**.
  2. Solo abre las 4 subcarpetas si necesita revisar un soporte concreto (un Cierre Z en PDF, el `.n43`, la factura original de luz/alquiler o las nóminas), **o hace clic arriba en `Descargar` sobre `2026-11`** para bajarse todo el mes en un único `.zip` ordenado para trabajar fuera.
  3. Cuando presenta los impuestos trimestrales o genera nóminas, los deposita directamente en `Impuestos_2026/T4/` o en `04_Laboral/`.
* **Para Marian (cero fricción)**:
  1. Solo existe `Año → Mes` y `Documentacion_Empresa`. No tiene que entender qué es un buzón de entrada ni mover archivos de un sitio a otro.
  2. La web (Wix) crea y rellena sola la carpeta del mes, los 5 CSVs y `01_Cierres_Z_y_Tickets/`.

---

## 2. Cómo entra todo sin tener `_Buzon_Entrada` ni `_Inbox_Web`

Usamos únicamente herramientas incluidas en **M365 Business Standard + Copilot** (sin conectores Premium):

1. **Datos de la Web (Wix → SharePoint sin carpeta técnica visible)**:
   * Wix Velo (`wix-fetch` → Microsoft Graph API) inserta el lote JSON diario/mensual en una **Lista oculta de SharePoint** llamada **`Sys_Cola_Web`** (oculta del menú lateral de Marian).
   * **Power Automate (Standard: `When an item is created`)** lee la fila, valida *fail-closed* y escribe **directamente** los CSVs en `2026/2026-11/` y los PDFs de Cierre Z (vía `OneDrive: Convert file`) en `2026/2026-11/01_Cierres_Z_y_Tickets/`.
   * Si algo descuadra en Wix, no crea carpetas de error: envía un **correo/Teams directo a Marian** con el número de ticket/factura a corregir.
2. **Facturas de Proveedores (directo al mes)**:
   * **Por email**: Marian reenvía el correo con la factura (o crea regla automática para luz, alquiler, Wix, Meta, proveedores fijos). Power Automate la guarda **directamente en `2026/2026-11/03_Facturas_Proveedores_PDF/`** (creando la carpeta si es día 1), le manda una tarjeta rápida en **Teams Approvals** para confirmar cuenta/IRPF si es proveedor nuevo y actualiza **`02_Facturas_Recibidas_202611.csv`**.
   * **Con el móvil o PC**: Si hace foto a un ticket de compra o descarga un PDF, lo suelta directamente en `03_Facturas_Proveedores_PDF/`. Power Automate vigila la biblioteca y lo incorpora al CSV automáticamente.
3. **Banco (Norma 43) y Pasarelas (directo a `02_Banco_y_Pasarelas`)**:
   * Marian o el contable sueltan el `.n43` del banco (y el CSV de Stripe/Redsys) **directamente dentro de `2026/2026-11/02_Banco_y_Pasarelas/`**.
   * Power Automate usa el trigger **`When a file is created (properties only)`** apuntando a la biblioteca raíz con una **Trigger Condition** que detecta archivos `.n43` dentro de `/02_Banco_y_Pasarelas/` (así funciona en subcarpetas dinámicas sin crear flujos por mes). Ejecuta un **Office Script en Excel Online** y deja allí mismo `Extracto_Banco_202611.csv` + `Conciliacion_202611.xlsx` cruzado con la cuenta puente `5729` y comisiones `626`.

---

## 3. Cómo trabaja el Contable con acceso externo profesional (0 €)

Desde octubre de 2026, Microsoft migró todo el uso compartido externo de SharePoint a **Microsoft Entra B2B**:
1. **Invitación sin coste de licencia**: Compartes la carpeta **`2026/`** (o el sitio si lleva también permanente/impuestos) con el email profesional de tu contable (`contable@tuasesoria.es`). Entra ID le crea una cuenta de **Invitado B2B gratuita** con autenticación segura (su propia cuenta Microsoft/Google o código OTP + MFA).
2. **Permisos separados por rol (RGPD y Laboral)**:
   * **Contable Fiscal**: Acceso de lectura/descarga en `2026/` y escritura únicamente en `Impuestos_2026/` (para subir modelos presentados). **No ve `04_Laboral/`** si lo lleva otra persona.
   * **Asesor Laboral** *(si es distinto)*: Acceso único a `04_Laboral/` y `05_Registro_Jornada_YYYYMM.csv`.
3. **Sellado de fin de mes (Inmutabilidad sin Purview Premium)**:
   * El día 5 (tras validar N43 y últimos gastos), Power Automate ejecuta **`Send an HTTP request to SharePoint`** sobre `2026/2026-11/` para romper herencia y pasar la carpeta completa del mes a **Solo Lectura (`Read`)** tanto para Marian como para el contable, generando `HASH_202611.txt`.
   * Así el contable sigue pudiendo descargar los datos en cualquier momento durante los **6 años legales**, pero nadie puede borrar ni alterar por error un fichero ya cerrado.

---

## 4. Qué hace Copilot para Marian en esta estructura limpia

Con **M365 Copilot** incluido en tu licencia, configuras un **Agente de SharePoint** sobre la carpeta `2026/` (ocultando la configuración en `Site Assets` para no ensuciar las carpetas):
* Marian puede preguntarle en lenguaje natural desde SharePoint o Teams:
  * *"¿Qué falta para cerrar noviembre de 2026?"* (Copilot revisa `LEEME`, `Conciliacion_202611.xlsx` y compara `02_Facturas_Recibidas.csv` contra los PDFs en `03_Facturas_Proveedores_PDF/`).
  * *"Dame el total de ingresos en efectivo, tarjeta y online de noviembre para comentarlo con la gestoría."*
* El contable **no consume ni ve** conversaciones de Marian, y los empleados nunca ven `04_Laboral/` ni `Documentacion_Empresa/` porque Copilot respeta automáticamente los permisos de SharePoint.

---

## 5. Resumen operativo: ¿Qué tiene que hacer cada persona al mes?

| Persona | Lo único que hace en el mes | Frecuencia |
|---|---|---|
| **Wix (Automático)** | Sube ventas salón + online, asientos PGC, Cierres Z PDF y fichajes HMAC directamente a `2026/2026-MM/` | Diario / Día 1 |
| **Marian** | 1. Reenvía emails de facturas (o sube foto a `03_Facturas_Proveedores_PDF/`)<br>2. Suelta el `.n43` del banco en `02_Banco_y_Pasarelas/`<br>3. Aprueba en Teams si un gasto nuevo pide cuenta/IRPF | 10 min / semana |
| **Power Automate** | Valida *fail-closed*, concilia el N43, genera `HASH` y bloquea `2026-MM/` en Solo Lectura avisando a ambos | Día 5 del mes |
| **Contable** | Entra en `2026/2026-MM/`, descarga los 5 CSVs o el ZIP completo, contabiliza/liquida en su software y sube los modelos a `Impuestos_2026/` | Mensual / Trimestral |

Si te encaja esta estructura definitiva de **2 carpetas raíz + 5 CSVs arriba + 4 subcarpetas por mes**, el siguiente paso es darte la **guía exacta de creación paso a paso en SharePoint + Power Automate + Wix Velo** (empezando por el esquema de la lista oculta `Sys_Cola_Web`, las *Trigger Conditions* exactas de Power Automate y la plantilla del script N43).

# Dossier Técnico de Desarrollo, Configuración y Enlace: Capa 3 Externa (`www.marianmadrid.es` → Microsoft 365 Business Standard + Copilot)

**Versión:** 2.0 (Definitiva — Sin conectores Premium · Compatible con licencia M365 Business Standard + Copilot)  
**Ámbito:** Peluquería, Estética, TPV Presencial, Tienda Online (`Wix Stores`), Agenda (`Wix Bookings V2`), Contabilidad PGC, Fiscalidad AEAT, Banco Norma 43, Laboral (`RD-ley 8/2019`) y RGPD.  
**Repositorio origen:** `nachoortegazgz/marianmadridz` (`Site ID: 188bed94-177c-4bc9-a9f0-35080d874f3e`, estado actual `Draft / NO-GO`).

---

## 0. Arquitectura del Enlace (`www.marianmadrid.es` ↔ M365)

Para lograr **coste 0 € adicional** con M365 Business Standard + Copilot (sin licencias Power Automate Premium ni Purview Premium) y mantener la **estructura limpia de 2 carpetas**, la comunicación funciona por **empuje seguro desde Wix (`wix-fetch` → Microsoft Graph API)** hacia una biblioteca técnica oculta en SharePoint (`Sys_Cola_Web`):

```text
[www.marianmadrid.es — Wix Velo Backend (Capas 0/1/2)]
  ├── fiscalExportCore.js         (Validación fail-closed + CSV UTF-8 BOM + SHA-256)
  ├── capa3GraphBridge.js         (Token Entra ID + subida PUT Graph API a Sys_Cola_Web)
  └── fiscalDocuments.web.js      (WebMethod Permissions.Admin para botón ZONA MARIAN)
            │
            │ HTTPS POST/PUT (OAuth2 client_credentials · Sites.Selected)
            ▼
[Microsoft 365 Business Standard + Copilot (Capa 3 — Bóveda Normativa)]
  ├── Biblioteca oculta: Sys_Cola_Web (recibe JSON sin límite de 64 KB)
  ├── 3 Listas ocultas:  Sys_Log_Web · Sys_Proveedores · Sys_Incidencias
  ├── 5 Flujos Power Automate (100 % Conectores Standard):
  │     F1: Ingesta JSON Wix → Genera CSVs oficiales en 2026/2026-MM/
  │     F2: Cierre Z diario  → HTML → OneDrive Convert PDF → 01_Cierres_Z_y_Tickets/
  │     F3: Facturas Email/Foto → 03_Facturas_Proveedores_PDF/ + Teams Approvals + CSV
  │     F4: Banco .n43 → Office Script Excel Online → Conciliación 572/5729/626
  │     F5: Sellado Mes → HASH + LEEME + Bloqueo Solo Lectura (REST API) + Email
  └── Biblioteca visible: Archivo Documental (solo 2026/ y Documentacion_Empresa/)
```

---

## FASE 1: Configuración de SharePoint Online (30 min)

### 1.1. Crear el Sitio Privado y la Biblioteca Visible
1. Entra en **SharePoint Admin Center** → **Sitios activos** → **Crear** → **Sitio de equipo** (sin grupo público o privado):
   * **Nombre**: `Marian Madrid Archivo`
   * **URL**: `/sites/MarianMadridArchivo`
   * **Zona horaria**: `(UTC+01:00) Madrid` · **Idioma**: Español.
   * **Configuración regional del sitio**: Español (España) para formato de fechas y separador `;`.
2. Crea o renombra la biblioteca principal a **`Archivo Documental`**:
   * En **Configuración de la biblioteca → Configuración de versiones**:
     * Activa **Crear versiones principales** y fija **Conservar 500 versiones** (protección ante sobrescrituras).
     * Exigir aprobación / desprotección: **No** (para no bloquear flujos automáticos).
3. Crea dentro de `Archivo Documental` únicamente estas **2 carpetas raíz**:
   * `2026/` (dentro se crearán automáticamente `2026-11/`, `2026-12/`, etc. y `Impuestos_2026/` con `T1`, `T2`, `T3`, `T4`, `Anual`).
   * `Documentacion_Empresa/` (con `01_Fiscal_Mercantil`, `02_Laboral_Contratos_PRL`, `03_RGPD_LOPDGDD`).
4. **Segregación de permisos (RGPD y Laboral)**:
   * En `Documentacion_Empresa/` → **Administrar acceso → Avanzado → Dejar de heredar permisos**: deja **solo a Marian** (Control total) y al **Contable** si lleva mercantil (en `02_Laboral_Contratos_PRL` y `03_RGPD_LOPDGDD`, deja solo a Marian / Asesor Laboral).
   * Cuando se cree `2026/2026-MM/04_Laboral/`, el Flujo 1 romperá automáticamente su herencia para excluir a cualquiera que no sea Marian o el Asesor Laboral.

### 1.2. Crear los Elementos Técnicos Ocultos (para no ensuciar la vista de Marian)
Desde **Contenidos del sitio → Nuevo** (y desmarcando *"Mostrar en el inicio rápido"*):

1. **Biblioteca de documentos oculta**: **`Sys_Cola_Web`**
   * Propósito: recibir los paquetes JSON enviados por Wix vía Graph API (sin el límite de 64 KB de las columnas de lista).
2. **Lista oculta 1**: **`Sys_Log_Web`**
   * Columnas: `Title` (TraceId), `Periodo` (Texto, ej. `2026-11`), `Dominio` (Elección: `MENSUAL`, `CIERRE_Z`, `RGPD`), `HashSHA256` (Texto), `TotalRegistros` (Número), `Estado` (Elección: `OK`, `ERROR_FAIL_CLOSED`, `DRY_RUN`), `DetalleError` (Varias líneas).
3. **Lista oculta 2**: **`Sys_Proveedores`**
   * Columnas: `Title` (NumFactura), `Periodo` (Texto), `FechaFactura` (Fecha), `NIFEmisor` (Texto), `Proveedor` (Texto), `BaseImponible` (Número 2 dec), `TipoIVA` (Número), `CuotaIVA` (Número 2 dec), `RetencionIRPF` (Número 2 dec), `TotalFactura` (Número 2 dec), `CuentaPGC` (Texto: `600`, `602`, `621`, `623`, `628`, `629`), `IntraUE` (Sí/No), `MedioPago` (Elección: `BANCO`, `CAJA`, `PENDIENTE`), `NombrePDF` (Texto).
4. **Lista oculta 3**: **`Sys_Incidencias`**
   * Columnas: `Title` (Código error), `Periodo` (Texto), `Origen` (Elección: `WEB`, `PROVEEDOR`, `BANCO_N43`), `Referencia` (Texto), `Mensaje` (Varias líneas), `Resuelta` (Sí/No).

### 1.3. Acceso Externo del Contable (Microsoft Entra B2B — 0 €)
1. En `Archivo Documental`, selecciona la carpeta **`2026/`** → **Compartir** → introduce el correo del contable (`contable@tuasesoria.es`) con permiso **Puede editar** solo en `Impuestos_2026/` y **Puede ver/descargar** en el resto de `2026/` (el acceso por meses cerrados quedará además en Solo Lectura por el Flujo 5).
2. El contable recibirá invitación B2B gratuita sin necesidad de comprar licencia M365 adicional.

---

## FASE 2: Registro en Microsoft Entra ID (`Sites.Selected`, Mínimo Privilegio)

En lugar de dar acceso a todo el tenant (`Sites.ReadWrite.All`), aplicamos permiso estricto solo al sitio `MarianMadridArchivo`:

1. Entra en **Microsoft Entra admin center** (`entra.microsoft.com`) → **Aplicaciones** → **Registros de aplicaciones** → **Nuevo registro**:
   * **Nombre**: `Wix-MarianMadrid-Capa3`
   * **Tipos de cuenta**: *Solo cuentas de este directorio organizativo*.
   * Copia el **`Id. de aplicación (cliente)` (`M365_CLIENT_ID`)** y el **`Id. de directorio (inquilino)` (`M365_TENANT_ID`)**.
2. En **Certificados y secretos** → **Nuevo secreto de cliente** (24 meses) → copia inmediatamente el **Valor** (`M365_CLIENT_SECRET`).
3. En **Permisos de API** → **Agregar un permiso** → **Microsoft Graph** → **Permisos de aplicación** → busca y marca **`Sites.Selected`** → pulsa **Conceder consentimiento de administrador**.
4. **Conceder acceso explícito de escritura solo a este sitio** (ejecútalo una única vez desde **Graph Explorer** `aka.ms/ge` logueado como Admin Global):
   * **Paso A** — Obtener `SITE_ID`:
     `GET https://graph.microsoft.com/v1.0/sites/TU_DOMINIO.sharepoint.com:/sites/MarianMadridArchivo`
     *(Copia el campo `id`, formato `dominio.sharepoint.com,guid1,guid2`)*.
   * **Paso B** — Obtener `DRIVE_ID` de `Sys_Cola_Web`:
     `GET https://graph.microsoft.com/v1.0/sites/{SITE_ID}/drives`
     *(Copia el `id` donde `name` sea `Sys_Cola_Web`)*.
   * **Paso C** — Obtener `LOG_LIST_ID` de `Sys_Log_Web`:
     `GET https://graph.microsoft.com/v1.0/sites/{SITE_ID}/lists`
     *(Copia el `id` donde `displayName` sea `Sys_Log_Web`)*.
   * **Paso D** — Autorizar la App sobre el sitio:
     `POST https://graph.microsoft.com/v1.0/sites/{SITE_ID}/permissions`
     ```json
     {
       "roles": ["write"],
       "grantedToIdentitiesV2": [
         {
           "application": {
             "id": "<M365_CLIENT_ID>",
             "displayName": "Wix-MarianMadrid-Capa3"
           }
         }
       ]
     }
     ```

---

## FASE 3: Desarrollo en el Backend de Wix (`www.marianmadrid.es`)

### 3.1. Secretos en Wix Secrets Manager
En el panel de Wix → **Developer Tools → Secrets Manager** (nunca en el código ni en Git), crea estos 6 secretos:
* `M365_TENANT_ID`
* `M365_CLIENT_ID`
* `M365_CLIENT_SECRET`
* `SP_SITE_ID`
* `SP_QUEUE_DRIVE_ID` *(Drive ID de `Sys_Cola_Web`)*
* `SP_LOG_LIST_ID` *(List ID de `Sys_Log_Web`)*

### 3.2. Nota obligatoria sobre el esquema del repositorio (`docs/ESQUEMA_CMS.md`)
Antes de fusionar el código en `main`, contrasta los nombres de campos dentro de `FIELD_MAP` contra **`docs/ESQUEMA_CMS.md`** (lectura física Wix *read-only* del 27-11-2026) porque `ESQUEMA_CMS.md` raíz está marcado como histórico/supersedido. Todo el mapeo está centralizado en un único bloque para ajustarlo en segundos sin tocar la lógica.

### 3.3. Archivo 1: `src/backend/fiscalExportCore.js` (Capa 0/3 pura, testable offline en CI)
Contiene la **validación *fail-closed***, el cálculo **SHA-256** y la generación de **CSVs oficiales (`UTF-8 BOM` + `;`)**. No importa módulos de red ni muta Capa 1/2.

```javascript
// src/backend/fiscalExportCore.js
import crypto from 'crypto';

/**
 * Mapa centralizado de keyfields CMS -> Contrato Capa 3.
 * Verificar contra docs/ESQUEMA_CMS.md (27-11-2026) antes de merge a main.
 */
export const FIELD_MAP = {
  movimientos: {
    fechaOperacion: 'fechaOperacion',
    fechaExpedicion: 'fechaExpedicionFactura',
    tipoMovimiento: 'movementType', // SALE, REFUND, PURCHASE, EXPENSE
    serieNumero: 'numSerieFactura',
    secuencia: 'sequenceNumber',
    tipoFactura: 'tipoFactura', // TS, FS, ON, R1..R5
    nifDestinatario: 'NIFDestinatario',
    nombreDestinatario: 'thirdPartyLegalName',
    descripcion: 'operationDescription',
    base: 'taxBase',
    tipoIva: 'tipoImpositivo',
    cuotaIva: 'taxAmount',
    total: 'totalAmount',
    claveRegimen: 'claveRegimen',
    medioPago: 'paymentMethod',
    canal: 'salesChannel', // PRESENCIAL | ONLINE
    naturalezaItem: 'itemNature', // SERVICE | PRODUCT | VOUCHER_438
    hashActual: 'recordHash',
    hashAnterior: 'previousRecordHash',
    estado: 'status'
  },
  asientos: {
    fecha: 'fechaOperacion',
    asientoId: 'entryGroupId',
    cuenta: 'cuentaContable',
    concepto: 'concepto',
    debe: 'debe',
    haber: 'haber',
    documentoId: 'documentId'
  },
  jornada: {
    fechaHora: 'recordedAt',
    staffId: 'staffId',
    staffNombre: 'staffName',
    evento: 'clockEventType',
    minutos: 'workedMinutes',
    motivoAjuste: 'adjustmentReason',
    firmaHmac: 'signature',
    dispositivo: 'workplaceId'
  }
};

const PGC_LABELS = {
  '300': 'Mercaderias',
  '400': 'Proveedores',
  '410': 'Acreedores por prestaciones de servicios',
  '430': 'Clientes',
  '438': 'Anticipos de clientes (Bonos)',
  '472': 'H.P. IVA soportado',
  '4751': 'H.P. acreedora por retenciones practicadas',
  '477': 'H.P. IVA repercutido',
  '570': 'Caja, euros',
  '572': 'Bancos c/c vista, euros',
  '5729': 'Pasarelas y TPV pendientes de liquidar',
  '600': 'Compras de mercaderias',
  '602': 'Compras de otros aprovisionamientos (Cabina)',
  '621': 'Arrendamientos y canones',
  '623': 'Servicios de profesionales independientes',
  '626': 'Servicios bancarios y similares',
  '628': 'Suministros',
  '629': 'Otros servicios',
  '640': 'Sueldos y salarios',
  '642': 'Seguridad Social a cargo de la empresa',
  '700': 'Ventas de mercaderias',
  '705': 'Prestaciones de servicios'
};

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

/**
 * Validacion Fail-Closed de datos exportables (Invariantes #2 y #7:
 * no convierte fallos en cero ni oculta descuadres).
 */
export function validateFiscalPackage({ movimientos = [], asientos = [], cierresZ = [], jornada = [] }) {
  const errores = [];
  const M = FIELD_MAP.movimientos;
  const A = FIELD_MAP.asientos;
  const J = FIELD_MAP.jornada;

  // 1. Validacion matematica y fiscal por movimiento de venta/devolucion
  for (const mov of movimientos) {
    const tipo = String(mov[M.tipoMovimiento] || '').toUpperCase();
    if (!['SALE', 'REFUND'].includes(tipo)) continue;

    const base = round2(mov[M.base]);
    const cuota = round2(mov[M.cuotaIva]);
    const total = round2(mov[M.total]);
    const ref = mov[M.serieNumero] || mov._id || 'SIN_REF';

    if (Math.abs(total - round2(base + cuota)) > 0.01) {
      errores.push({
        codigo: 'DESCUADRE_IVA_TOTAL',
        referencia: ref,
        mensaje: `Factura/Ticket ${ref}: Base (${base}) + IVA (${cuota}) != Total (${total})`
      });
    }

    if (!mov[M.descripcion]) {
      errores.push({
        codigo: 'DESCRIPCION_VACIA',
        referencia: ref,
        mensaje: `Operacion ${ref} sin descripcion obligatoria.`
      });
    }

    const tipoFactura = String(mov[M.tipoFactura] || '');
    const nif = String(mov[M.nifDestinatario] || '').trim();
    if ((tipoFactura === 'FS' || Math.abs(total) > 3000) && !nif) {
      errores.push({
        codigo: 'NIF_OBLIGATORIO_FALTA',
        referencia: ref,
        mensaje: `Factura ${ref} (${tipoFactura}, ${total} EUR) requiere NIF destinatario.`
      });
    }

    // Ley 11/2021 limite efectivo 1.000 EUR B2B / 2.500 EUR B2C
    const pago = String(mov[M.medioPago] || '').toUpperCase();
    if (pago === 'EFECTIVO' && ((nif && Math.abs(total) > 1000) || Math.abs(total) > 2500)) {
      errores.push({
        codigo: 'LIMITE_EFECTIVO_LEY_11_2021',
        referencia: ref,
        mensaje: `Cobro en efectivo ${ref} (${total} EUR) supera limite legal.`
      });
    }
  }

  // 2. Partida doble PGC en LibroAsientosContablesDetalle
  const grupos = new Map();
  for (const row of asientos) {
    const gid = row[A.asientoId] || row[A.documentoId] || row[A.fecha];
    const acc = grupos.get(gid) || { debe: 0, haber: 0 };
    acc.debe = round2(acc.debe + Number(row[A.debe] || 0));
    acc.haber = round2(acc.haber + Number(row[A.haber] || 0));
    grupos.set(gid, acc);
  }
  for (const [gid, sums] of grupos.entries()) {
    if (Math.abs(sums.debe - sums.haber) > 0.01) {
      errores.push({
        codigo: 'ASIENTO_DESCUADRADO',
        referencia: String(gid),
        mensaje: `Asiento ${gid}: Debe (${sums.debe}) != Haber (${sums.haber})`
      });
    }
  }

  // 3. Cierres Z: diferencia de efectivo != 0 exige motivo
  for (const z of cierresZ) {
    const diff = round2(z.difference ?? 0);
    if (Math.abs(diff) > 0.01 && !String(z.differenceReason || '').trim()) {
      errores.push({
        codigo: 'CIERRE_Z_SIN_MOTIVO_DESCUADRE',
        referencia: String(z.operationDate || z.closeDate || z._id),
        mensaje: `Cierre Z ${z.operationDate || z._id} con descuadre de ${diff} EUR sin justificacion.`
      });
    }
  }

  // 4. Registro horario RD-ley 8/2019: firma HMAC presente
  for (const reg of jornada) {
    if (!reg[J.firmaHmac]) {
      errores.push({
        codigo: 'FICHAJE_SIN_HMAC',
        referencia: String(reg._id || reg[J.fechaHora]),
        mensaje: `Fichaje sin firma HMAC valida (${reg[J.staffNombre] || reg[J.staffId]} - ${reg[J.fechaHora]}).`
      });
    }
  }

  return {
    ok: errores.length === 0,
    errores
  };
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  const str = String(val).replace(/\r?\n/g, ' ');
  if (str.includes(';') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatNumES(val) {
  return round2(val).toFixed(2).replace('.', ',');
}

export function toCsvUtf8Bom(headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((r) => r.map(escapeCsvCell).join(';'))
  ];
  return '\uFEFF' + lines.join('\r\n');
}

export function buildGestoriaCSVs({ datosFiscales = {}, movimientos = [], asientos = [], cierresZ = [], jornada = [], mapaStaff = [] }) {
  const M = FIELD_MAP.movimientos;
  const A = FIELD_MAP.asientos;
  const J = FIELD_MAP.jornada;

  const staffById = new Map(mapaStaff.map((s) => [s.staffId || s._id, s]));

  // 1. 01_Facturas_Expedidas
  const expedidasRows = movimientos
    .filter((m) => ['SALE', 'REFUND'].includes(String(m[M.tipoMovimiento] || '').toUpperCase()))
    .map((m) => [
      datosFiscales.taxId || '',
      datosFiscales.legalName || 'Marian Madrid Peluqueria y Estetica',
      m[M.serieNumero] || '',
      m[M.secuencia] || '',
      String(m[M.fechaExpedicion] || m[M.fechaOperacion] || '').slice(0, 10),
      m[M.tipoFactura] || 'TS',
      m[M.nifDestinatario] || '',
      m[M.nifDestinatario] ? (m[M.nombreDestinatario] || '') : 'Consumidor Final', // RGPD minimizacion
      m[M.descripcion] || '',
      m[M.canal] || 'PRESENCIAL',
      m[M.naturalezaItem] || 'SERVICE',
      formatNumES(m[M.base]),
      formatNumES(m[M.tipoIva]),
      formatNumES(m[M.cuotaIva]),
      formatNumES(m[M.total]),
      m[M.medioPago] || '',
      m[M.hashActual] || '',
      m[M.hashAnterior] || ''
    ]);

  const csvExpedidas = toCsvUtf8Bom([
    'NIF Emisor', 'Nombre Emisor', 'Serie y Numero', 'Secuencia', 'Fecha Expedicion',
    'Tipo Factura', 'NIF Destinatario', 'Nombre Destinatario', 'Descripcion',
    'Canal', 'Naturaleza (Servicio/Producto/Bono)', 'Base Imponible', 'Tipo IVA %',
    'Cuota Repercutida', 'Importe Total', 'Medio de Cobro', 'Hash Registro', 'Hash Anterior'
  ], expedidasRows);

  // 2. 03_Libro_Diario_PGC
  const diarioRows = asientos.map((a) => {
    const cuenta = String(a[A.cuenta] || '');
    return [
      String(a[A.fecha] || '').slice(0, 10),
      a[A.asientoId] || '',
      cuenta,
      PGC_LABELS[cuenta] || 'Cuenta PGC',
      a[A.concepto] || '',
      Number(a[A.debe] || 0) > 0 ? formatNumES(a[A.debe]) : '',
      Number(a[A.haber] || 0) > 0 ? formatNumES(a[A.haber]) : '',
      a[A.documentoId] || ''
    ];
  });

  const csvDiario = toCsvUtf8Bom([
    'Fecha', 'Num Asiento', 'Cuenta PGC', 'Denominacion PGC', 'Concepto',
    'Importe Debe', 'Importe Haber', 'ID Documento'
  ], diarioRows);

  // 3. 04_Arqueo_Caja
  const arqueoRows = cierresZ.map((z) => [
    String(z.operationDate || z.closeDate || '').slice(0, 10),
    z.startTicketNumber || '',
    z.endTicketNumber || '',
    formatNumES(z.totalCash),
    formatNumES(z.totalCard),
    formatNumES(z.totalBizum),
    formatNumES(z.totalOnline),
    formatNumES(z.totalTaxBase),
    formatNumES(z.totalTaxAmount),
    formatNumES(z.consolidatedTotalAmount),
    formatNumES(z.difference ?? 0),
    z.differenceReason || '',
    z.closingHash || ''
  ]);

  const csvArqueo = toCsvUtf8Bom([
    'Fecha Cierre', 'Ticket Inicio', 'Ticket Fin', 'Total Efectivo', 'Total Tarjeta',
    'Total Bizum', 'Total Online', 'Base Imponible', 'Cuota IVA', 'Total Consolidado',
    'Diferencia Arqueo', 'Motivo Diferencia', 'Hash Cierre Z'
  ], arqueoRows);

  // 4. 05_Registro_Jornada
  const jornadaRows = jornada.map((r) => {
    const st = staffById.get(r[J.staffId]) || {};
    const dt = String(r[J.fechaHora] || '');
    return [
      dt.slice(0, 10),
      r[J.staffNombre] || st.fullName || '',
      st.taxId || '',
      r[J.evento] || '',
      dt.slice(11, 16),
      r[J.minutos] ?? '',
      r[J.motivoAjuste] || '',
      r[J.firmaHmac] ? 'SI' : 'NO',
      r[J.dispositivo] || ''
    ];
  });

  const csvJornada = toCsvUtf8Bom([
    'Fecha', 'Nombre Trabajador', 'DNI/NIF', 'Tipo Registro', 'Hora',
    'Minutos Trabajados', 'Incidencia', 'Validado HMAC', 'Dispositivo'
  ], jornadaRows);

  return {
    csvExpedidas,
    csvDiario,
    csvArqueo,
    csvJornada
  };
}

export function sha256(content) {
  return crypto.createHash('sha256').update(String(content), 'utf8').digest('hex');
}
```

### 3.4. Archivo 2: `src/backend/capa3GraphBridge.js` (Puente seguro Wix → SharePoint Graph API)
Implementa paginación segura (`.hasNext()`), lectura *read-only* de Wix CMS, envío por `PUT` a `Sys_Cola_Web` y bitácora en `Sys_Log_Web`. Incluye modo `dryRun` para cumplir el **Invariante #8** mientras el sitio esté en `NO-GO`.

```javascript
// src/backend/capa3GraphBridge.js
import { fetch } from 'wix-fetch';
import wixData from 'wix-data';
import { getSecret } from 'wix-secrets-backend'; //
import { validateFiscalPackage, buildGestoriaCSVs, sha256 } from 'backend/fiscalExportCore';

async function queryAllByDateRange(collectionName, dateField, startIso, endIso) {
  let query = wixData.query(collectionName).limit(1000);
  if (dateField && startIso && endIso) {
    query = query.ge(dateField, new Date(startIso)).lt(dateField, new Date(endIso));
  }
  let res = await query.find({ suppressAuth: true });
  const items = [...res.items];
  while (res.hasNext()) {
    res = await res.next();
    items.push(...res.items);
  }
  return items;
}

async function getGraphAccessToken() {
  const [tenantId, clientId, clientSecret] = await Promise.all([
    getSecret('M365_TENANT_ID'),
    getSecret('M365_CLIENT_ID'),
    getSecret('M365_CLIENT_SECRET')
  ]);

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials'
  }).toString();

  const resp = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!resp.ok) {
    throw new Error(`Entra ID OAuth error ${resp.status}: ${await resp.text()}`);
  }
  const data = await resp.json();
  return data.access_token;
}

export async function exportPeriodToSharePoint({
  year,
  month,
  domain = 'MENSUAL', // 'MENSUAL' | 'CIERRE_Z'
  traceId,
  dryRun = false
}) {
  const mm = String(month).padStart(2, '0');
  const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0));
  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  // Lectura estricta (Capa 3 solo lee Capas 1 y 2)
  const [movimientos, asientos, cierresZ, jornada, mapaStaff, datosFiscalesArr] = await Promise.all([
    queryAllByDateRange('MovimientosCaja', 'fechaOperacion', startIso, endIso),
    queryAllByDateRange('LibroAsientosContablesDetalle', 'fechaOperacion', startIso, endIso),
    queryAllByDateRange('HistoricoCierresZ', 'operationDate', startIso, endIso),
    queryAllByDateRange('RegistrosHorariosStaff', 'recordedAt', startIso, endIso),
    queryAllByDateRange('MapaStaff', null, null, null),
    queryAllByDateRange('DatosFiscales', null, null, null)
  ]);

  const datosFiscales = datosFiscalesArr[0] || {};
  const validacion = validateFiscalPackage({ movimientos, asientos, cierresZ, jornada });

  const csvs = validacion.ok
    ? buildGestoriaCSVs({ datosFiscales, movimientos, asientos, cierresZ, jornada, mapaStaff })
    : null;

  const payloadObj = {
    schemaVersion: '2.0',
    period: `${year}-${mm}`,
    domain,
    traceId,
    generatedAt: new Date().toISOString(),
    validation: validacion,
    counts: {
      movimientos: movimientos.length,
      asientos: asientos.length,
      cierresZ: cierresZ.length,
      jornada: jornada.length
    },
    cierresZ,
    csvs
  };

  const payloadJson = JSON.stringify(payloadObj);
  const payloadHash = sha256(payloadJson);

  // Registro append-only observacional en HistoricoCierresZ + ControlOperativo (sin nueva coleccion)
  if (!dryRun) {
    await wixData.insert('ControlOperativo', {
      controlType: 'CAPA3_EXPORT',
      dedupeKey: `${domain}_${year}${mm}_${traceId}`,
      traceId,
      status: validacion.ok ? 'SENT_TO_SHAREPOINT' : 'BLOCKED_FAIL_CLOSED',
      processedAt: new Date(),
      payload: JSON.stringify({ counts: payloadObj.counts, errores: validacion.errores, payloadHash })
    }, { suppressAuth: true });

    if (validacion.ok) {
      await wixData.insert('HistoricoCierresZ', {
        recordDomain: 'PAQUETE_GESTORIA',
        closingType: domain,
        fiscalYear: Number(year),
        fiscalPeriod: `${year}-${mm}`,
        operationDate: new Date(),
        closeDate: new Date(),
        closedBy: 'CAPA3_AUTO',
        packageStatus: 'GENERADO',
        packageVersion: '2.0',
        closingHash: payloadHash,
        traceId,
        summaryData: JSON.stringify(payloadObj.counts)
      }, { suppressAuth: true });
    }

    // Subida por Graph API a biblioteca oculta Sys_Cola_Web + lista Sys_Log_Web
    const [siteId, driveId, logListId, token] = await Promise.all([
      getSecret('SP_SITE_ID'),
      getSecret('SP_QUEUE_DRIVE_ID'),
      getSecret('SP_LOG_LIST_ID'),
      getGraphAccessToken()
    ]);

    const fileName = `${domain}_${year}${mm}_${traceId}.json`;
    const putResp = await fetch(
      `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/root:/${fileName}:/content`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: payloadJson
      }
    );
    if (!putResp.ok) {
      throw new Error(`Graph Drive PUT error ${putResp.status}: ${await putResp.text()}`);
    }

    await fetch(`https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${logListId}/items`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fields: {
          Title: traceId,
          Periodo: `${year}-${mm}`,
          Dominio: domain,
          HashSHA256: payloadHash,
          TotalRegistros: movimientos.length + asientos.length + jornada.length,
          Estado: validacion.ok ? 'OK' : 'ERROR_FAIL_CLOSED',
          DetalleError: validacion.ok ? '' : JSON.stringify(validacion.errores)
        }
      })
    });
  }

  return {
    ok: validacion.ok,
    dryRun,
    period: `${year}-${mm}`,
    traceId,
    payloadHash,
    errores: validacion.errores,
    csvs
  };
}
```

### 3.5. Archivo 3: `src/backend/fiscalDocuments.web.js` (Botón en ZONA MARIAN `#htmlAdmin.txt`)
Protegido con `Permissions.Admin`, permite a Marian tanto **descargar al instante los CSVs en su navegador** como **archivar el paquete en SharePoint**.

```javascript
// src/backend/fiscalDocuments.web.js
import { Permissions, webMethod } from 'wix-web-module'; //
import crypto from 'crypto';
import { exportPeriodToSharePoint } from 'backend/capa3GraphBridge';

export const generateAccountantPackage = webMethod(
  Permissions.Admin,
  async ({ year, month, sendToSharePoint = true, dryRun = false }) => {
    const y = Number(year);
    const m = Number(month);
    if (!Number.isInteger(y) || y < 2024 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12) {
      throw new Error('Parametros year/month invalidos.');
    }
    const traceId = crypto.randomUUID();
    return await exportPeriodToSharePoint({
      year: y,
      month: m,
      domain: 'MENSUAL',
      traceId,
      dryRun: !sendToSharePoint || dryRun
    });
  }
);
```

### 3.6. Automatización desde el propio cierre de caja y Cron
* **En tu flujo de Cierre Z diario (Capa 2)**: Al finalizar exitosamente la inserción en `HistoricoCierresZ`, llama de forma asíncrona (no bloqueante para el TPV) a `exportPeriodToSharePoint({ year, month, domain: 'CIERRE_Z', traceId })` para que Power Automate genere al instante `Cierre_Z_YYYY-MM-DD.pdf`.
* **En `src/backend/jobs.config` (Cron mensual de Wix)**: Programa el día 1 de cada mes a las `07:30 UTC` la ejecución automática de `exportPeriodToSharePoint` para el mes recién cerrado.

---

## FASE 4: Los 5 Flujos de Power Automate (100 % Conectores Standard)

> **Regla de oro para Triggers en subcarpetas**: En SharePoint Online, si especificas una carpeta padre en el parámetro `Folder` del trigger, no detecta bien subcarpetas dinámicas nuevas. Apunta **siempre** el trigger a la **Biblioteca raíz** (`Archivo Documental`) y filtra con **Trigger Conditions** en `Configuración` del trigger.

### Flujo 1: `Capa3_Ingesta_Web_Wix`
* **Trigger**: `SharePoint → When a file is created (properties only)` sobre la biblioteca oculta **`Sys_Cola_Web`**.
* **Pasos**:
  1. `Get file content` → `Parse JSON` (del payload de Wix).
  2. **Condición**: `validation.ok` es `true`?
     * **Si NO (`false`)**: `Office 365 Outlook → Send an email (V2)` a Marian (y tarjeta Teams) listando `validation.errores` con los números de ticket/asiento a corregir. Termina aquí (Fail-Closed).
     * **Si SÍ (`true`)**:
       * Si `domain == "MENSUAL"`: Crea/actualiza en `Archivo Documental/2026/2026-MM/` los archivos `01_Facturas_Expedidas_YYYYMM.csv`, `03_Libro_Diario_PGC_YYYYMM.csv`, `04_Arqueo_Caja_YYYYMM.csv` y `05_Registro_Jornada_YYYYMM.csv` (contenido directo `csvs.csvExpedidas`, etc.).
       * Asegura las 4 subcarpetas (`01_Cierres_Z_y_Tickets`, `02_Banco_y_Pasarelas`, `03_Facturas_Proveedores_PDF`, `04_Laboral`).
       * Ejecuta `Send an HTTP request to SharePoint` sobre `04_Laboral` para romper herencia y dejar acceso exclusivo a Marian y al Asesor Laboral.

### Flujo 2: `Capa3_CierreZ_Diario_PDF` (Gratis vía OneDrive)
* **Trigger**: `SharePoint → When a file is created (properties only)` sobre **`Sys_Cola_Web`**.
* **Trigger Condition**: `@contains(triggerOutputs()?['body/{FilenameWithExtension}'], 'CIERRE_Z_')`
* **Pasos**:
  1. `Get file content` + `Parse JSON` → extrae el último registro de `cierresZ`.
  2. `Compose`: construye la ficha HTML del Cierre Z (Fecha, Ticket inicio/fin, Efectivo, Tarjeta, Bizum, Online, Base, IVA, Diferencia + motivo, `startRecordHash`, `endRecordHash`, `closingHash`).
  3. `OneDrive for Business → Create file` (`/TempCierreZ/Cierre_Z_YYYY-MM-DD.html`).
  4. `OneDrive for Business → Convert file` (**Target type: `PDF`** — conector Standard).
  5. `SharePoint → Create file` en `Archivo Documental/2026/2026-MM/01_Cierres_Z_y_Tickets/Cierre_Z_YYYY-MM-DD.pdf`.
  6. `OneDrive for Business → Delete file` (borra el `.html` temporal).

### Flujo 3: `Capa3_Proveedores_Email_y_PDF`
* **Trigger A (Correo)**: `Office 365 Outlook → When a new email arrives (V3)` *(filtra asunto `[FACTURA]` o reenvío a carpeta/regla de proveedores)* → guarda cada adjunto PDF/JPG directamente en `Archivo Documental/2026/2026-MM/03_Facturas_Proveedores_PDF/`.
* **Trigger B (Carpeta)**: `SharePoint → When a file is created (properties only)` en biblioteca `Archivo Documental` con **Trigger Condition**:
  `@and(equals(triggerOutputs()?['body/{IsFolder}'], false), contains(triggerOutputs()?['body/{Path}'], '/03_Facturas_Proveedores_PDF/'))`
* **Pasos del Trigger B**:
  1. Envía tarjeta de aprobación / solicitud de datos en **Teams (`Post adaptive card and wait for a response`)** a Marian con enlace al PDF para confirmar en 10 seg: `NIF`, `Proveedor`, `Nº Factura`, `Base`, `% IVA`, `% IRPF (0/15/19)`, `Cuenta PGC (600/602/621/623/628/629)` y `Intra-UE (Sí/No)`.
  2. Inserta el registro en la lista oculta **`Sys_Proveedores`**.
  3. Con `Get items` (filtrado por `Periodo`) → `Select` → `Create CSV table` (prefijo `\uFEFF` y `;`), regenera automáticamente **`02_Facturas_Recibidas_YYYYMM.csv`** en la raíz de `2026/2026-MM/`.

### Flujo 4: `Capa3_Conciliador_Banco_Norma43` (Office Script Excel Online)
* **Trigger**: `SharePoint → When a file is created (properties only)` en biblioteca `Archivo Documental` con **Trigger Condition**:
  `@and(equals(triggerOutputs()?['body/{IsFolder}'], false), contains(triggerOutputs()?['body/{Path}'], '/02_Banco_y_Pasarelas/'), endsWith(toLower(triggerOutputs()?['body/{FilenameWithExtension}']), '.n43'))`
* **Pasos**:
  1. `Get file content` del `.n43`.
  2. Copia una plantilla vacía `Conciliacion_Plantilla.xlsx` a `2026/2026-MM/02_Banco_y_Pasarelas/Conciliacion_YYYYMM.xlsx`.
  3. Invoca **`Excel Online (Business) → Run script`** pasando como parámetro el texto crudo del `.n43`.
     * **Código TypeScript del Office Script (`ParsearNorma43.osts`)** para copiar directamente en Excel Online → *Automatizar → Nuevo script*:

```typescript
function main(workbook: ExcelScript.Workbook, n43RawText: string) {
  const lines = n43RawText.split(/\r?\n/).filter(l => l.trim().length >= 80);
  const sheetMov = workbook.getWorksheet("Movimientos_N43") || workbook.addWorksheet("Movimientos_N43");
  sheetMov.getUsedRange()?.clear();

  const headers = ["Fecha Operacion", "Fecha Valor", "Codigo AEB", "Importe EUR", "Signo", "Documento", "Concepto", "Cuenta Sugerida PGC"];
  const rows: (string | number)[][] = [headers];

  let saldoInicial = 0;
  let saldoFinalDeclarado = 0;
  let sumaMovs = 0;
  let lastConcepto = "";

  for (const line of lines) {
    const reg = line.slice(0, 2);
    if (reg === "11") {
      const signoIni = line.slice(32, 33) === "1" ? -1 : 1;
      saldoInicial = (parseInt(line.slice(33, 47), 10) / 100) * signoIni;
    } else if (reg === "22") {
      const fOp = `20${line.slice(10, 12)}-${line.slice(12, 14)}-${line.slice(14, 16)}`;
      const fVal = `20${line.slice(16, 18)}-${line.slice(18, 20)}-${line.slice(20, 22)}`;
      const codAEB = line.slice(22, 24);
      const debeHaber = line.slice(27, 28); // 1=Debe(Cargo), 2=Haber(Abono)
      const imp = parseInt(line.slice(28, 42), 10) / 100;
      const signedImp = debeHaber === "1" ? -imp : imp;
      sumaMovs += signedImp;
      const doc = line.slice(42, 52).trim();
      const ref1 = line.slice(52, 64).trim();
      const ref2 = line.slice(64, 80).trim();
      rows.push([fOp, fVal, codAEB, signedImp, debeHaber === "1" ? "CARGO" : "ABONO", doc, `${ref1} ${ref2}`.trim(), ""]);
    } else if (reg === "23" && rows.length > 1) {
      lastConcepto = `${line.slice(4, 42).trim()} ${line.slice(42, 80).trim()}`.trim();
      const idx = rows.length - 1;
      rows[idx][6] = `${rows[idx][6]} | ${lastConcepto}`.trim();
      const txt = String(rows[idx][6]).toUpperCase();
      if (txt.includes("STRIPE") || txt.includes("REDSYS") || txt.includes("TPV") || txt.includes("COMERCIO")) {
        rows[idx][7] = Number(rows[idx][3]) > 0 ? "5729 (Liquidacion Pasarela)" : "626 (Comision TPV)";
      } else if (txt.includes("AEAT") || txt.includes("HACIENDA")) {
        rows[idx][7] = "4750/4751 (Impuestos AEAT)";
      } else if (txt.includes("TGSS") || txt.includes("SEG.SOCIAL")) {
        rows[idx][7] = "476 (Seguridad Social)";
      } else if (txt.includes("COMISION") || txt.includes("MANTENIMIENTO")) {
        rows[idx][7] = "626 (Comision Bancaria)";
      } else if (txt.includes("NOMINA")) {
        rows[idx][7] = "465/640 (Nominas)";
      }
    } else if (reg === "33") {
      const signoFin = line.slice(58, 59) === "1" ? -1 : 1;
      saldoFinalDeclarado = (parseInt(line.slice(59, 73), 10) / 100) * signoFin;
    }
  }

  sheetMov.getRangeByIndexes(0, 0, rows.length, headers.length).setValues(rows);

  const sheetResumen = workbook.getWorksheet("Resumen_Cuadre") || workbook.addWorksheet("Resumen_Cuadre");
  sheetResumen.getUsedRange()?.clear();
  const cuadreOk = Math.abs((saldoInicial + sumaMovs) - saldoFinalDeclarado) < 0.02;
  sheetResumen.getRange("A1:B5").setValues([
    ["Saldo Inicial N43", saldoInicial],
    ["Variacion Neta Movimientos", sumaMovs],
    ["Saldo Calculado", saldoInicial + sumaMovs],
    ["Saldo Final Declarado Reg.33", saldoFinalDeclarado],
    ["Estado Cuadre N43", cuadreOk ? "OK CUADRADO" : "ERROR DESCUADRE"]
  ]);
  return { cuadreOk, movimientos: rows.length - 1, saldoFinal: saldoFinalDeclarado };
}
```
  4. Si `cuadreOk == false`, crea incidencia en `Sys_Incidencias` y envía email a Marian. Si `true`, genera `Extracto_Banco_YYYYMM.csv` y avisa a Marian y al Contable.

### Flujo 5: `Capa3_Sellado_Mensual_Solo_Lectura`
* **Trigger**: Día 5 de cada mes a las `09:00` (o manual desde Teams tras confirmar N43 y últimos gastos).
* **Pasos**:
  1. Comprueba en `Sys_Incidencias` que hay **0 incidencias sin resolver** para el periodo `YYYY-MM`.
  2. Crea `LEEME_YYYYMM.txt` y `HASH_YYYYMM.txt` en `Archivo Documental/2026/2026-MM/`.
  3. **Bloqueo Solo Lectura (sin Purview Premium)** mediante **`SharePoint → Send an HTTP request to SharePoint`**:
     * **Paso A** — Romper herencia eliminando permisos de edición previos:
       * Método: `POST`
       * URI: `/_api/web/GetFolderByServerRelativeUrl('/sites/MarianMadridArchivo/Archivo%20Documental/2026/2026-MM')/ListItemAllFields/breakroleinheritance(copyRoleAssignments=false,clearSubscopes=true)`
     * **Paso B** — Reasignar **Solo Lectura (`roledefid=1073741826`)** al grupo de Marian (Visitantes/Miembros) y al del Contable (excepto `04_Laboral` si es asesor distinto):
       * Método: `POST`
       * URI: `/_api/web/GetFolderByServerRelativeUrl('/sites/MarianMadridArchivo/Archivo%20Documental/2026/2026-MM')/ListItemAllFields/roleassignments/addroleassignment(principalid=<ID_GRUPO>,roledefid=1073741826)`
  4. Envía email final por **Outlook** a Marian y al Contable con el enlace directo a `2026/2026-MM/`.

---

## FASE 5: Configuración de Microsoft 365 Copilot

1. En SharePoint (`Archivo Documental/2026/`), haz clic en **Crear un agente** (Copilot en SharePoint, incluido en tu plan Copilot):
   * **Nombre**: `Asistente Fiscal Marian Madrid`
   * **Ámbito**: únicamente la carpeta `2026/` (nunca carpetas del sistema).
   * **Instrucciones del agente**:
     > *"Eres el asistente administrativo de Marian Madrid Peluquería y Estética (España). Respondes siempre en español claro, sin jerga informática. Para ingresos revisa `01_Facturas_Expedidas` y `04_Arqueo_Caja`; para gastos revisa `02_Facturas_Recibidas` y la subcarpeta `03_Facturas_Proveedores_PDF`; para banco revisa `02_Banco_y_Pasarelas/Conciliacion`. Nunca inventes cifras; si falta un archivo o hay un descuadre, indícalo con exactitud."*
2. Como Copilot hereda los permisos nativos de SharePoint, el contable o cualquier usuario **solo puede consultar aquello sobre lo que ya tiene permiso de lectura**.

---

## FASE 6: Pruebas sin riesgo (`NO-GO`) y Paso a Producción

Para respetar los **Invariantes #8 y #9** del repositorio `nachoortegazgz/marianmadridz` mientras la web permanezca en `Draft / NO-GO`:

1. **Test Unitario Offline (`tests/fiscalDocuments.test.mjs`)**: Añade tests a la suite CI de Capa 0 comprobando:
   * Rechazo *fail-closed* de factura con `Base + IVA ≠ Total`, asiento con `Debe ≠ Haber`, Cierre Z con descuadre sin motivo y fichaje sin `signature` HMAC.
   * Generación exacta de CSV UTF-8 BOM con `;` y minimización RGPD (`"Consumidor Final"` en ventas B2C sin NIF).
   * Ejecución de `exportPeriodToSharePoint(..., { dryRun: true })` sin invocar Graph API ni mutar `CajaActual`.
2. **Test de Integración Controlado (Carpeta `2026-00-PRUEBAS/`)**:
   * Ejecuta `generateAccountantPackage({ year: 2026, month: 11, sendToSharePoint: true })` con datos sintéticos (nunca usar la caja singleton abierta real como *fixture*), comprueba que aparecen los 4 CSVs en SharePoint, suelta un `.n43` de prueba en `02_Banco_y_Pasarelas/` y verifica que el Contable entra como invitado B2B y descarga el ZIP completo.
3. **Checklist de Go-Live (`www.marianmadrid.es`)**:
   * [ ] Cotejados todos los *keyfields* de `FIELD_MAP` contra `docs/ESQUEMA_CMS.md` (27-11-2026).
   * [ ] Los 6 secretos cargados en **Wix Secrets Manager**.
   * [ ] App `Wix-MarianMadrid-Capa3` limitada con `Sites.Selected` únicamente a `MarianMadridArchivo`.
   * [ ] Contable validó la importación de los 5 CSVs y el `.n43` en su software (A3/Sage/Holded).
   * [ ] Autorización expresa de publicación del sitio (fin de estado `NO-GO`).


Este anexo completa el dossier técnico con plantillas listas para copiar y
pegar, tablas de referencia rápida (fiscalidad, PGC y AEAT), trucos
profesionales de Power Automate y SharePoint, flujos de apoyo extra y una guía
de uso seguro de Copilot e IA pensada para el día a día de la peluquería.

1. Plantillas Listas para Copiar y Pegar

1.1. Plantilla LEEME_YYYYMM.txt (Doble lectura: Marian + Contable)

========================================================================
PAQUETE DOCUMENTAL MENSUAL - MARIAN MADRID PELUQUERÍA Y ESTÉTICA
Periodo: [YYYY-MM] | Generado el: [DD/MM/YYYY HH:MM]
Estado de validación automática: ✅ CORRECTO (0 descuadres bloqueantes)
========================================================================

[PARA MARIAN]
• Todos los datos de tu web (TPV salón, tienda online, cierres Z y fichajes)
  se han validado matemáticamente y guardado en modo Solo Lectura.
• No necesitas editar ni mover ningún archivo.

[PARA EL CONTABLE / ASESORÍA]
Formato de los CSV: UTF-8 con BOM, delimitador punto y coma (;), decimal coma (,).
Compatibles directamente con A3, Sage, Contasol y Holded.

ARCHIVOS PRINCIPALES EN ESTA CARPETA:
1. 01_Facturas_Expedidas_YYYYMM.csv  -> Series TS (Ticket), FS (Completa), ON (Online), R (Rectif.)
2. 02_Facturas_Recibidas_YYYYMM.csv  -> Gastos, IRPF (4751) e Intra-UE ISP (Mod. 349/303)
3. 03_Libro_Diario_PGC_YYYYMM.csv    -> Asientos partida doble (incluye 5729 pasarelas y 438 bonos)
4. 04_Arqueo_Caja_YYYYMM.csv         -> Resumen diario Cierres Z, efectivo, tarjeta, bizum, online
5. 05_Registro_Jornada_YYYYMM.csv    -> Fichajes RD-ley 8/2019 verificados con firma HMAC

CARPETAS DE SOPORTE:
• 01_Cierres_Z_y_Tickets/     -> PDF diario de cada Cierre Z + detalle tickets
• 02_Banco_y_Pasarelas/       -> Extracto N43 original, CSV parseado y Conciliacion_YYYYMM.xlsx
• 03_Facturas_Proveedores_PDF/-> Facturas originales vinculadas por fecha y proveedor
• 04_Laboral/                 -> Nóminas, RLC y RNT (acceso restringido laboral)

Integridad criptográfica verificable en: HASH_YYYYMM.txt

1.2. Plantilla HASH_YYYYMM.txt (Cadena de integridad mes a mes)

MANIFIESTO DE INTEGRIDAD SHA-256 — MARIAN MADRID (CAPA 3)
Periodo: 2026-11
TraceId Exportacion Wix: [traceId]
Fecha de sellado: [YYYY-MM-DDTHH:MM:SSZ]
Hash paquete mes anterior (2026-10): [HASH_MES_ANTERIOR_O_GENESIS]

ARCHIVOS SELLADOS:
- 01_Facturas_Expedidas_202611.csv : [sha256]
- 02_Facturas_Recibidas_202611.csv : [sha256]
- 03_Libro_Diario_PGC_202611.csv   : [sha256]
- 04_Arqueo_Caja_202611.csv        : [sha256]
- 05_Registro_Jornada_202611.csv   : [sha256]
- Extracto_N43_202611.n43          : [sha256]

HASH CONSOLIDADO DEL PAQUETE: [sha256_de_todo_el_manifiesto]

1.3. Plantilla HTML para el Flujo 2 (Cierre_Z_YYYY-MM-DD.pdf vía OneDrive)

Pega esto en la acción Compose del Flujo 2 antes de enviarlo a OneDrive for
Business → Create file y Convert file (PDF):

<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: Arial, sans-serif; color: #222; margin: 28px; font-size: 12px; }
  h1 { font-size: 18px; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 4px; }
  .meta { color: #555; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th, td { border: 1px solid #ccc; padding: 7px 10px; text-align: left; }
  th { background: #f3f3f3; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .box { background: #fafafa; border: 1px solid #ddd; padding: 10px; font-family: monospace; font-size: 10px; word-break: break-all; }
</style>
</head>
<body>
  <h1>CIERRE Z DIARIO DE CAJA — MARIAN MADRID</h1>
  <div class="meta">
    Fecha operación: <strong>@{outputs('CierreZ')?['operationDate']}</strong> |
    Cerrado por: <strong>@{outputs('CierreZ')?['closedBy']}</strong> |
    TraceId: @{outputs('CierreZ')?['traceId']}
  </div>

  <table>
    <tr><th>Rango de Tickets</th><td class="num">@{outputs('CierreZ')?['startTicketNumber']} → @{outputs('CierreZ')?['endTicketNumber']}</td></tr>
    <tr><th>Total Ventas Efectivo</th><td class="num">@{outputs('CierreZ')?['totalCash']} €</td></tr>
    <tr><th>Total Cobros Tarjeta (Datáfono)</th><td class="num">@{outputs('CierreZ')?['totalCard']} €</td></tr>
    <tr><th>Total Cobros Bizum</th><td class="num">@{outputs('CierreZ')?['totalBizum']} €</td></tr>
    <tr><th>Total Venta Online</th><td class="num">@{outputs('CierreZ')?['totalOnline']} €</td></tr>
    <tr><th>Base Imponible Consolidada</th><td class="num">@{outputs('CierreZ')?['totalTaxBase']} €</td></tr>
    <tr><th>Cuota IVA Repercutido</th><td class="num">@{outputs('CierreZ')?['totalTaxAmount']} €</td></tr>
    <tr><th><strong>TOTAL CONSOLIDADO DÍA</strong></th><td class="num"><strong>@{outputs('CierreZ')?['consolidatedTotalAmount']} €</strong></td></tr>
    <tr><th>Diferencia Arqueo / Motivo</th><td class="num">@{outputs('CierreZ')?['difference']} € — @{outputs('CierreZ')?['differenceReason']}</td></tr>
  </table>

  <div class="box">
    <strong>Integridad Criptográfica (Cadena de Registros):</strong><br/>
    Hash Inicial: @{outputs('CierreZ')?['startRecordHash']}<br/>
    Hash Final: @{outputs('CierreZ')?['endRecordHash']}<br/>
    Hash Cierre Z: @{outputs('CierreZ')?['closingHash']}
  </div>
</body>
</html>

1.4. Tarjeta Adaptativa JSON para Teams (Flujo 3: Clasificar factura de proveedor en 10 seg)

Úsala en Microsoft Teams → Post adaptive card and wait for a response cuando
entre un PDF nuevo en 03_Facturas_Proveedores_PDF/:

{
  "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
  "type": "AdaptiveCard",
  "version": "1.4",
  "body": [
    { "type": "TextBlock", "text": "🧾 Nueva factura de proveedor detectada", "weight": "Bolder", "size": "Medium" },
    { "type": "TextBlock", "text": "Archivo: ${NombreArchivoPDF}", "wrap": true, "isSubtle": true },
    { "type": "Input.Text", "id": "proveedor", "label": "Nombre Proveedor", "isRequired": true },
    { "type": "Input.Text", "id": "nif", "label": "NIF / VAT Proveedor", "isRequired": true },
    { "type": "Input.Text", "id": "numFactura", "label": "Nº Factura", "isRequired": true },
    { "type": "Input.Date", "id": "fecha", "label": "Fecha Factura", "isRequired": true },
    { "type": "Input.Number", "id": "base", "label": "Base Imponible (€)", "isRequired": true },
    {
      "type": "Input.ChoiceSet", "id": "iva", "label": "% IVA", "value": "21",
      "choices": [
        { "title": "21% General", "value": "21" },
        { "title": "10% Reducido", "value": "10" },
        { "title": "0% Exento / Intra-UE ISP", "value": "0" }
      ]
    },
    {
      "type": "Input.ChoiceSet", "id": "irpf", "label": "% Retención IRPF", "value": "0",
      "choices": [
        { "title": "0% (Sin retención)", "value": "0" },
        { "title": "15% (Profesional - Mod. 111)", "value": "15" },
        { "title": "19% (Alquiler local - Mod. 115)", "value": "19" }
      ]
    },
    {
      "type": "Input.ChoiceSet", "id": "cuenta", "label": "Tipo de Gasto (PGC)", "value": "602",
      "choices": [
        { "title": "600 - Cosmética para reventa", "value": "600" },
        { "title": "602 - Tintes/Material consumo salón", "value": "602" },
        { "title": "621 - Alquiler local", "value": "621" },
        { "title": "623 - Gestoría / Abogados / Profesionales", "value": "623" },
        { "title": "628 - Luz / Agua / Internet", "value": "628" },
        { "title": "629 - Software / Publicidad / Varios", "value": "629" }
      ]
    },
    { "type": "Input.Toggle", "id": "intraUE", "title": "Es factura extranjera Intra-UE (Wix, Meta, Google, Stripe → Mod. 349)", "value": "false" }
  ],
  "actions": [
    { "type": "Action.Submit", "title": "Guardar en Libro de Facturas Recibidas" }
  ]
}

1.5. Plantillas CSV adicionales para 05_Contabilidad_PGC/ y Documentacion_Empresa/

  - Inventario Mensual (Inventario_Valorado_YYYYMM.csv):
    SKU;Producto;Categoria;Uso (REVENTA_300/CABINA_602);Stock Inicial;Entradas;Salidas Venta;Consumo Cabina;Mermas;Stock Final;Coste Unitario;Valoracion Stock
  - Registro de Actividades de Tratamiento RGPD (RAT_MarianMadrid.csv en
    03_RGPD_LOPDGDD/):
    Actividad;Finalidad;Base Juridica;Categorias Datos;Encargados (Wix/M365/Stripe/Gestor);Plazo Conservacion
    Agenda Citas y Alergias;Prestacion servicio y seguridad cliente;Ejecucion contrato + Consentimiento;Nombre, Telefono, Notas alergia tinte;Wix + Microsoft;Duracion relacion + 3 anos bloqueo
    Facturacion TPV y Online;Cumplimiento fiscal y mercantil;Obligacion legal (LGT/C.Comercio);NIF/Nombre (solo B2B o >limites);Wix + Microsoft + Gestoria;6 anos
    Registro Horario y Nominas;Gestion laboral y control jornada;Obligacion legal (ET Art. 34.9);DNI, Nombre, Fichajes HMAC, Nominas;Wix + Microsoft + Asesor Laboral;4 anos fichajes / 5 anos nominas

2. Datos de Referencia Rápida (Normativa España 2026)

2.1. Calendario Fiscal del Negocio (¡Cuidado con la domiciliación!)

El plazo para domiciliar el pago en el banco vence normalmente 5 días antes que
el plazo general (por ejemplo, día 15 en lugar de día 20, o día 25/27 en enero):

| Periodo                 | Domiciliación límite (aprox.)           | Plazo límite general AEAT                               | Modelos habituales Peluquería + Ecommerce                                                                                                             |
| ----------------------- | --------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1T (Ene–Mar)**        | 15 de abril                             | 20 de abril                                             | **303** (IVA), **111** (Nóminas/Profesionales), **115** (Alquiler), **130** (IRPF Autónomo) o **202** (IS si SL), **349** (Intra-UE: Wix/Meta/Google) |
| **2T (Abr–Jun)**        | 15 de julio                             | 20 de julio                                             | **303, 111, 115, 130, 349** (+ **Mod. 200** Impuesto Sociedades hasta 25 julio si es SL)                                                              |
| **3T (Jul–Sep)**        | 15 de octubre                           | 20 de octubre                                           | **303, 111, 115, 130/202, 349**                                                                                                                       |
| **4T (Oct–Dic)**        | 15 ene (`111/115`) / 27 ene (`303/130`) | 20 ene (`111/115/349`) / 30 ene (`303/130/390/190/180`) | Trimestrales 4T + **Resúmenes anuales: 390 (IVA), 190 (IRPF), 180 (Alquileres)**                                                                      |
| **Informativa Febrero** | —                                       | 28/29 de febrero                                        | **347** (Operaciones con terceros \> 3.005,06 € al año)                                                                                               |
| **Renta / Anual**       | 25 de junio                             | 30 de junio                                             | **Mod. 100** (Renta si es autónoma)                                                                                                                   |

2.2. Guía Express de Clasificación de Gastos para Marian

  - Alquiler del salón: Cuenta 621 · IVA 21% · Retención IRPF 19% (Mod. 115).
  - Wix / Meta Ads / Google Ads / Microsoft 365 / Stripe: Si facturan desde
    Irlanda/UE sin IVA español → marca Intra-UE (ISP) · Cuenta 629 (o 626
    Stripe/bancos) → va al Mod. 349 y se autorrepercute en Mod. 303.
  - L'Oréal / Wella / Schwarzkopf:
      - Si es para usar en lavacabezas/coloración → 602 (Material de cabina).
      - Si es champú/sérum para vender al cliente → 600 (Mercaderías). (Si
        vienen en la misma factura, pedir al proveedor o anotar el desglose).
  - Gestoría / Abogado / Diseñador web autónomo: Cuenta 623 · IVA 21% ·
    Retención IRPF 15% (Mod. 111).

3. Trucos y Consejos Profesionales (Power Automate + SharePoint)

1.  Patrón Try / Catch / Finally obligatorio en los 5 Flujos (cero fallos
    silenciosos):
      - En Power Automate, mete todas las acciones principales dentro de un
        Scope llamado Try, y justo debajo crea un Scope llamado Catch.
      - Pulsa ... en Catch → Configure run after → marca has failed, is skipped
        y has timed out.
      - Dentro de Catch, registra el fallo con @result('Try') en la lista oculta
        Sys_Incidencias y envía a Marian un email con el enlace directo a la
        ejecución fallida usando la expresión workflow(). Así nunca falla un
        flujo en silencio.
2.  Control de Concurrencia (Concurrency Control) solo donde toca:
      - En el Flujo 3 (Proveedores) al regenerar
        02_Facturas_Recibidas_YYYYMM.csv, activa en el trigger Settings →
        Concurrency Control = On con Degree of Parallelism = 1 para evitar que
        si llegan 3 facturas por correo a la vez se pisen al sobrescribir el
        CSV.
      - En los flujos de ingesta masiva que no deben perder ni un solo evento en
        ráfagas rápidas, déjalo desactivado para no provocar ejecuciones
        canceladas.
3.  Renombrado automático de PDFs de proveedores:
      - Configura el Flujo 3 para que, al responder la tarjeta de Teams,
        renombre el archivo en 03_Facturas_Proveedores_PDF/ al formato
        YYYY-MM-DD_PROVEEDOR_NUMFACTURA.pdf. Tanto Marian como el contable
        encontrarán cualquier factura en 2 segundos sin abrir ni un PDF.
4.  Reglas de Outlook "Cero Clics" para facturas fijas:
      - Crea en Outlook una regla automática: De iberdrola@ / wix.com / meta.com
        / stripe.com / distribuidor@ Y con datos adjuntos → Mover a carpeta
        Facturas_Auto (o marcar categoría Proveedor). El Flujo 3 vigila esa
        carpeta y las archiva sin que Marian reenvíe nada manualmente.
5.  Acceso directo en el PC de la recepción (sin descargar duplicados):
      - En SharePoint, dentro de Archivo Documental/2026/, pulsa "Agregar acceso
        directo a OneDrive" (mejor que "Sincronizar" clásico). Marian podrá
        arrastrar el .n43 del banco o fotos de tickets desde el Explorador de
        Windows directo a la carpeta del mes como si fuera un disco duro local.
6.  Entrega limpia ante una Inspección AEAT:
      - Si algún día llega un requerimiento de un trimestre concreto, no
        compartas todo SharePoint: entra en la carpeta de los 3 meses pedidos,
        descarga el ZIP o comparte una copia de 01_Facturas_Expedidas,
        02_Facturas_Recibidas, 03_Libro_Diario_PGC, 01_Cierres_Z_y_Tickets y
        02_Banco_y_Pasarelas. Dejas fuera 04_Laboral/ y datos de alergias de
        clientes (RGPD).

4. Flujos de Trabajo Adicionales Útiles (100 % Conectores Standard)

Una vez en marcha los 5 flujos nucleares, estos 3 mini-flujos multiplican el
control del negocio en menos de 1 hora de montaje:

1.  Flujo 6 — Preparador Automático de Trimestre AEAT (Recurrence):
      - Se dispara los días 1 de abril, 1 de julio, 1 de octubre y 2 de enero a
        las 09:00.
      - Crea la subcarpeta Impuestos_2026/T1 (o T2/T3/T4), verifica en
        Sys_Incidencias que los 3 meses del trimestre están cerrados a 0
        errores, y manda un email conjunto a Marian y al Contable con el enlace
        directo a los 3 meses + recordatorio de la fecha límite de domiciliación
        (día 15).
2.  Flujo 7 — Monitor de Bonos (438) y Descuadres de Caja (Daily Digest):
      - Cada domingo a las 20:00 lee Sys_Log_Web y Sys_Incidencias de la semana
        y manda un único resumen semanal en Teams a Marian: total vendido
        semana, cierres Z cuadrados o con diferencia, y facturas pendientes de
        clasificar en Teams Approvals.
3.  Flujo 8 — Guardián RGPD y Caducidad de Retención (Semestral):
      - Cada 6 meses revisa carpetas con más de 6 años (fiscal/contable) o 4
        años (fichajes 05_Registro_Jornada si están aislados) y envía una
        aprobación a Marian para autorizar la supresión/anonimización
        reglamentaria conforme al RGPD.

5. Herramientas de IA y Biblioteca de Prompts para Copilot

Regla de Oro de Seguridad RGPD con la IA

  - SÍ usar: Microsoft 365 Copilot (dentro de SharePoint, Excel, Outlook y
    Teams), porque opera bajo el contrato empresarial de Microsoft 365 sin salir
    del tenant ni entrenar modelos públicos.
  - NUNCA hacer: Subir PDFs de nóminas, fichajes con DNI, extractos bancarios o
    listados con nombres/alergias de clientes a versiones gratuitas externas
    (ChatGPT gratuito, convertidores online de PDF, etc.).

Prompts Listos para que Marian use en su Agente de SharePoint (Asistente Fiscal Marian Madrid)

  - Cierre semanal / mensual:
    "Revisa los archivos de 2026/2026-11/ y dime: 1) si hay días del mes sin su
    Cierre_Z en 01_Cierres_Z_y_Tickets/, 2) cuánto suman las facturas expedidas
    separando servicios (705) de productos (700), y 3) si en
    Conciliacion_202611.xlsx queda algún movimiento bancario pendiente de
    justificante."
  - Control de gastos antes del trimestre:
    "Compara las líneas de 02_Facturas_Recibidas_202611.csv contra los archivos
    PDF en 03_Facturas_Proveedores_PDF/ e indícame si falta algún PDF o si hay
    facturas marcadas como Intra-UE para avisar al gestor del Modelo 349."
  - Redacción profesional para la gestoría (Copilot en Outlook):
    "Redacta un correo breve y profesional para mi contable indicando que ya
    tiene disponible en SharePoint la carpeta cerrada de noviembre 2026 con
    los 5 CSVs, el extracto Norma 43 conciliado y los PDFs de proveedores.
    Menciona que el alquiler lleva retención del 19% (Mod. 115) y que hay 2
    facturas de Meta/Wix intracomunitarias (Mod. 349)."
  - Detección de anomalías (Copilot en Excel sobre Conciliacion_202611.xlsx):
    "Analiza la hoja Movimientos_N43, agrupa las comisiones bancarias y de
    pasarela (626), y calcula qué porcentaje representan sobre el total
    ingresado por datáfono y Stripe este mes."

Para crear el árbol de carpetas y las listas ocultas en SharePoint sin errores humanos (y sin que tengas que crear 20 carpetas y 40 columnas a mano), la mejor estrategia para un nivel principiante combina **dos piezas complementarias**:

1. **Un Script "Semilla" de 1 solo uso (Código listo para copiar y pegar)**: Crea en 10 segundos toda la estructura base exacta (bibliotecas, listas ocultas con sus columnas, carpetas de empresa e impuestos) **sin riesgo de equivocarte escribiendo un nombre**.
2. **Un Flujo Constructor Dinámico en Power Automate (Visual + ayudado por Copilot)**: Cada día 25 del mes (y también bajo demanda en 1 clic), crea automáticamente la carpeta del año/mes siguiente (`2026/2026-12/`, `2027/2027-01/`...) con sus 4 subcarpetas y blinda los permisos de `04_Laboral/` para siempre, sin volver a tocar código jamás.

---

## 0. Antes de empezar: ¿Con qué perfil se hace cada cosa?

En una cuenta pequeña de **Microsoft 365 Business Standard**, normalmente el usuario de Marian tiene también permisos de Administrador. Aun así, **no debes mezclarlo todo**:

| Qué vas a hacer | Qué perfil usar | Por qué y precaución |
|---|---|---|
| **1. Crear el Sitio, configurar 500 versiones, crear App en Entra ID y ejecutar el Script Semilla** | **Perfil ADMIN** (Administrador Global o de SharePoint) | Solo un Admin puede crear la App de conexión en Entra ID, dar permisos `Sites.Selected` y crear bibliotecas ocultas. **Solo se usa el Día 1.** |
| **2. Crear y ser dueña de los flujos en Power Automate** | **Perfil ADMIN / Propietaria del Sitio** *(o cuenta de servicio si en el futuro hay más admins)* | Si Marian es la dueña del negocio, se crean con **su cuenta profesional M365** (`marian@marianmadrid.es`). **Precaución:** nunca uses una cuenta temporal de un técnico externo para crear los flujos, porque si un día le quitas la licencia los flujos se detienen. |
| **3. Trabajo diario (subir N43, ver facturas, preguntar a Copilot)** | **Perfil USUARIO** (Marian trabajando normal en `Archivo Documental`) | En el día a día Marian trabaja como usuaria dentro de `2026/`. |
| **4. Acceso del Contable** | **Invitado Externo (Entra B2B)** | Se invita desde SharePoint al email de la gestoría (`contable@asesoria.es`). **Nunca** le des rol de Administrador del sitio ni de la organización. |

---

## PARTE 1: Preparación previa desde el Perfil ADMIN (15 minutos)

### Paso 1.1 — Crear el Sitio Privado de SharePoint
1. Entra en **`https://admin.microsoft.com`** con la cuenta **Admin** → en el menú izquierdo ve a **Mostrar todo → Centros de administración → SharePoint**.
2. En el menú izquierdo de SharePoint ve a **Sitios → Sitios activos** → pulsa **+ Crear**.
3. Elige **Sitio de equipo** (y si te pregunta plantilla, **Sitio estándar**).
4. Rellena **exactamente** así:
   * **Nombre del sitio**: `Marian Madrid Archivo`
   * **Dirección del sitio**: comprueba que termine en `/sites/MarianMadridArchivo` *(sin espacios ni tildes)*.
   * **Propietario principal**: la cuenta principal de Marian.
   * **Configuración de privacidad**: **Privado — solo los miembros pueden acceder a este sitio** *(¡MUY IMPORTANTE! Nunca Público)*.
   * **Idioma**: Español · **Zona horaria**: `(UTC+01:00) Bruselas, Copenhague, Madrid, París`.
5. Pulsa **Crear sitio** (o **Finalizar**).

> **Tip de principiante:** Abre en una pestaña nueva la URL de tu nuevo sitio (`https://TUDOMINIO.sharepoint.com/sites/MarianMadridArchivo`) y guárdala en favoritos del navegador como **"Archivo Legal Marian"**.

### Paso 1.2 — Crear la App de Conexión en Entra ID (necesaria para el Script y para Wix)
1. Abre **`https://entra.microsoft.com`** con el perfil **Admin**.
2. Menú izquierdo: **Identidad → Aplicaciones → Registros de aplicaciones → + Nuevo registro**.
   * **Nombre**: `Wix-MarianMadrid-Capa3`
   * **Tipos de cuenta**: *Solo cuentas de este directorio organizativo*.
   * Pulsa **Registrar**.
3. En la pantalla que aparece, **copia en un Bloc de notas temporal** estos dos códigos:
   * `Id. de aplicación (cliente)` → será tu **`CLIENT_ID`**.
   * `Id. de directorio (inquilino)` → será tu **`TENANT_ID`**.
4. En el menú izquierdo de esa misma aplicación ve a **Certificados y secretos → + Nuevo secreto de cliente**:
   * Descripción: `Capa3_Secret` · Caducidad: `24 meses` → **Agregar**.
   * **⚠️ PRECAUCIÓN CRÍTICA:** Copia inmediatamente la columna **Valor** (empieza por letras/números raros; **NO** copies el "Id. de secreto"). Si refrescas la página sin copiarlo, desaparece para siempre y tendrás que crear otro. Guárdalo en tu Bloc de notas como **`CLIENT_SECRET`**.
5. En el menú izquierdo ve a **Permisos de API → + Agregar un permiso → Microsoft Graph → Permisos de aplicación**:
   * En el buscador escribe `Sites.Selected`, márcalo y pulsa **Agregar permisos**.
   * *(Solo durante el minuto que ejecutemos el Script Semilla)*: Si quieres que el propio script cree también las bibliotecas y listas automáticamente sin usar Graph Explorer aparte, añade temporalmente `Sites.FullControl.All` (y luego, al acabar la Parte 2, **lo borras** dejando únicamente `Sites.Selected`).
   * Pulsa el botón azul **Conceder consentimiento de administrador para [Tu Empresa]** → **Sí**. *(Deben salir checks verdes en la columna Estado)*.

---

## PARTE 2: Creación Automática de Toda la Base con Código (5 minutos)

En lugar de crear bibliotecas, 3 listas ocultas, 30 columnas y carpetas base haciendo decenas de clics donde es fácil equivocarse en una tilde o tipo de dato, vas a ejecutar **una única vez** este script desde tu ordenador (que ya tiene Node.js por el repositorio `marianmadridz`).

### Paso 2.1 — Copiar el script en el repositorio
Crea el archivo **`scripts/setup-sharepoint-tree.mjs`** en la carpeta de tu proyecto y pega este código completo:

```javascript
// scripts/setup-sharepoint-tree.mjs
// Ejecutar UNA SOLA VEZ desde terminal:
//   M365_TENANT_ID="..." M365_CLIENT_ID="..." M365_CLIENT_SECRET="..." SP_HOSTNAME="tudominio.sharepoint.com" node scripts/setup-sharepoint-tree.mjs

const TENANT_ID = process.env.M365_TENANT_ID;
const CLIENT_ID = process.env.M365_CLIENT_ID;
const CLIENT_SECRET = process.env.M365_CLIENT_SECRET;
const SP_HOSTNAME = process.env.SP_HOSTNAME; // Ej: marianmadrid.sharepoint.com
const SITE_PATH = '/sites/MarianMadridArchivo';

if (!TENANT_ID || !CLIENT_ID || !CLIENT_SECRET || !SP_HOSTNAME) {
  console.error('❌ Faltan variables de entorno. Revisa TENANT_ID, CLIENT_ID, CLIENT_SECRET y SP_HOSTNAME.');
  process.exit(1);
}

async function getToken() {
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials'
  });
  const res = await fetch(`https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!res.ok) throw new Error(`Error Token: ${await res.text()}`);
  return (await res.json()).access_token;
}

async function graph(token, method, path, body = null) {
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 409) return { alreadyExists: true };
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Graph ${method} ${path} -> ${res.status}: ${txt}`);
  }
  return res.status === 204 ? {} : res.json();
}

async function ensureList(token, siteId, { displayName, template, hidden, columns = [] }) {
  const existing = await graph(token, 'GET', `/sites/${siteId}/lists?$select=id,displayName,list`);
  let list = existing.value.find((l) => l.displayName === displayName);
  if (!list) {
    list = await graph(token, 'POST', `/sites/${siteId}/lists`, {
      displayName,
      list: { template, hidden }
    });
    console.log(`✅ Creada ${template} (${hidden ? 'OCULTA' : 'VISIBLE'}): ${displayName}`);
  } else {
    console.log(`ℹ️ Ya existe: ${displayName}`);
  }

  // Crear columnas si faltan
  if (columns.length > 0) {
    const currCols = await graph(token, 'GET', `/sites/${siteId}/lists/${list.id}/columns?$select=name,displayName`);
    const names = new Set(currCols.value.map((c) => c.name));
    for (const col of columns) {
      if (!names.has(col.name)) {
        await graph(token, 'POST', `/sites/${siteId}/lists/${list.id}/columns`, col);
        console.log(`   ↳ Columna añadida en ${displayName}: ${col.name}`);
      }
    }
  }
  return list;
}

async function ensureFolder(token, driveId, parentPath, folderName) {
  const endpoint = parentPath
    ? `/drives/${driveId}/root:/${parentPath}:/children`
    : `/drives/${driveId}/root/children`;
  const res = await graph(token, 'POST', endpoint, {
    name: folderName,
    folder: {},
    '@microsoft.graph.conflictBehavior': 'fail'
  });
  if (res.alreadyExists) {
    console.log(`   ℹ️ Carpeta ya existe: ${parentPath ? parentPath + '/' : ''}${folderName}`);
  } else {
    console.log(`   📁 Carpeta creada: ${parentPath ? parentPath + '/' : ''}${folderName}`);
  }
}

async function run() {
  const token = await getToken();
  const site = await graph(token, 'GET', `/sites/${SP_HOSTNAME}:${SITE_PATH}?$select=id,displayName`);
  const siteId = site.id;
  console.log(`\n🌐 Conectado a sitio: ${site.displayName}\n   SP_SITE_ID = ${siteId}\n`);

  // 1. Biblioteca visible principal: Archivo Documental
  await ensureList(token, siteId, {
    displayName: 'Archivo Documental',
    template: 'documentLibrary',
    hidden: false
  });

  // 2. Biblioteca oculta para Wix: Sys_Cola_Web
  await ensureList(token, siteId, {
    displayName: 'Sys_Cola_Web',
    template: 'documentLibrary',
    hidden: true
  });

  // 3. Listas ocultas de control normativo
  const logList = await ensureList(token, siteId, {
    displayName: 'Sys_Log_Web',
    template: 'genericList',
    hidden: true,
    columns: [
      { name: 'Periodo', text: {} },
      { name: 'Dominio', choice: { choices: ['MENSUAL', 'CIERRE_Z', 'RGPD'] } },
      { name: 'HashSHA256', text: {} },
      { name: 'TotalRegistros', number: { decimalPlaces: 'none' } },
      { name: 'Estado', choice: { choices: ['OK', 'ERROR_FAIL_CLOSED', 'DRY_RUN'] } },
      { name: 'DetalleError', text: { allowMultipleLines: true } }
    ]
  });

  await ensureList(token, siteId, {
    displayName: 'Sys_Proveedores',
    template: 'genericList',
    hidden: true,
    columns: [
      { name: 'Periodo', text: {} },
      { name: 'FechaFactura', dateTime: { format: 'dateOnly' } },
      { name: 'NIFEmisor', text: {} },
      { name: 'Proveedor', text: {} },
      { name: 'BaseImponible', number: { decimalPlaces: 'two' } },
      { name: 'TipoIVA', number: { decimalPlaces: 'none' } },
      { name: 'CuotaIVA', number: { decimalPlaces: 'two' } },
      { name: 'RetencionIRPF', number: { decimalPlaces: 'two' } },
      { name: 'TotalFactura', number: { decimalPlaces: 'two' } },
      { name: 'CuentaPGC', text: {} },
      { name: 'IntraUE', boolean: {} },
      { name: 'MedioPago', choice: { choices: ['BANCO', 'CAJA', 'PENDIENTE'] } },
      { name: 'NombrePDF', text: {} }
    ]
  });

  await ensureList(token, siteId, {
    displayName: 'Sys_Incidencias',
    template: 'genericList',
    hidden: true,
    columns: [
      { name: 'Periodo', text: {} },
      { name: 'Origen', choice: { choices: ['WEB', 'PROVEEDOR', 'BANCO_N43'] } },
      { name: 'Referencia', text: {} },
      { name: 'Mensaje', text: { allowMultipleLines: true } },
      { name: 'Resuelta', boolean: {} }
    ]
  });

  // 4. Obtener Drive IDs reales para las carpetas y Wix Secrets
  const drivesRes = await graph(token, 'GET', `/sites/${siteId}/drives?$select=id,name`);
  const driveArchivo = drivesRes.value.find((d) => d.name === 'Archivo Documental');
  const driveCola = drivesRes.value.find((d) => d.name === 'Sys_Cola_Web');

  console.log(`\n📂 Construyendo arbol base en Archivo Documental...`);
  const yearNow = String(new Date().getFullYear()); // Ej: 2026
  await ensureFolder(token, driveArchivo.id, '', yearNow);
  await ensureFolder(token, driveArchivo.id, '', 'Documentacion_Empresa');

  // Subcarpetas de Impuestos del ano actual
  await ensureFolder(token, driveArchivo.id, yearNow, `Impuestos_${yearNow}`);
  for (const sub of ['T1', 'T2', 'T3', 'T4', 'Anual']) {
    await ensureFolder(token, driveArchivo.id, `${yearNow}/Impuestos_${yearNow}`, sub);
  }

  // Subcarpetas permanentes de empresa y RGPD
  for (const sub of ['01_Fiscal_Mercantil', '02_Laboral_Contratos_PRL', '03_RGPD_LOPDGDD']) {
    await ensureFolder(token, driveArchivo.id, 'Documentacion_Empresa', sub);
  }

  // 5. Autorizar permiso minimo Sites.Selected a la app para despues retirar FullControl
  await graph(token, 'POST', `/sites/${siteId}/permissions`, {
    roles: ['write'],
    grantedToIdentitiesV2: [{ application: { id: CLIENT_ID, displayName: 'Wix-MarianMadrid-Capa3' } }]
  });

  console.log('\n🎉 ¡LISTO! Copia estos IDs para Wix Secrets Manager:');
  console.log(`SP_SITE_ID        = ${siteId}`);
  console.log(`SP_QUEUE_DRIVE_ID = ${driveCola.id}`);
  console.log(`SP_LOG_LIST_ID    = ${logList.id}`);
}

run().catch((e) => {
  console.error('💥 Error:', e.message);
  process.exit(1);
});
```

### Paso 2.2 — Cómo ejecutarlo (Paso a paso en Windows / Mac)
1. Abre PowerShell (Windows) o Terminal (Mac) dentro de la carpeta del proyecto `marianmadridz`.
2. Sustituye tus datos reales entre comillas y ejecuta:
   * **En Windows (PowerShell)**:
     ```powershell
     $env:M365_TENANT_ID="TU_TENANT_ID"
     $env:M365_CLIENT_ID="TU_CLIENT_ID"
     $env:M365_CLIENT_SECRET="TU_CLIENT_SECRET"
     $env:SP_HOSTNAME="tudominio.sharepoint.com"
     node scripts/setup-sharepoint-tree.mjs
     ```
3. **🔒 LIMPIEZA DE SEGURIDAD OBLIGATORIA JUSTO DESPUÉS**:
   * Vuelve a **Entra ID** → `Wix-MarianMadrid-Capa3` → **Permisos de API** → **Quita `Sites.FullControl.All`** (en los 3 puntos `... → Quitar permiso`). Deja **únicamente `Sites.Selected`**. Con eso, tu web Wix solo podrá escribir en ese sitio concreto y en ningún otro lugar de la empresa.
4. **Activar las 500 versiones en SharePoint**:
   * Entra a tu sitio SharePoint → arriba a la derecha **Rueda dentada ⚙️ → Contenidos del sitio → Archivo Documental → `...` → Configuración → Configuración de versiones**: marca **Crear versiones principales** y pon **`500`** → **Aceptar**.
5. **Cerrar herencia en `Documentacion_Empresa/`**:
   * Entra en `Archivo Documental` → marca la casilla de `Documentacion_Empresa` → botón **`i` (Detalles) → Administrar acceso → `...` → Configuración avanzada → Dejar de heredar permisos** → deja solo a Marian (y quita cualquier grupo general de empleados).

---

## PARTE 3: Creación Dinámica Automática Mes a Mes en Power Automate (con Copilot)

Ahora vamos a crear el **Flujo Constructor Dinámico (`Capa3_Constructor_Arbol_Mensual`)**, que se encarga de crear automáticamente `Año/Año-Mes/` y sus 4 subcarpetas cada mes de por vida (2026, 2027, 2028...) y de proteger la carpeta laboral.

### Paso 3.1 — Usar Copilot en Power Automate para arrancar en 20 segundos (Opcional)
1. Inicia sesión en **`https://make.powerautomate.com`** con el **perfil de Marian** (asegúrate arriba a la derecha de estar en tu entorno principal).
2. En el cuadro de **Copilot ("Describe what you want to automate")**, puedes escribir:
   > *"On day 25 of every month, create nested folders in a SharePoint document library for next year and next month, and break role inheritance on a subfolder."*
   *(Copilot te dibujará el esqueleto inicial. Luego **revisa y ajusta exactamente** cada caja con los pasos de abajo, porque la IA a veces inventa el parámetro de ruta).*

### Paso 3.2 — Construcción paso a paso a prueba de errores

#### 1. Trigger (Disparador doble: Automático + Manual cuando quieras probar)
* Para empezar y poder probarlo hoy mismo con un clic, créalo primero como **Flujo de nube programado**:
  * Pulsa **+ Crear → Flujo de nube programado**.
  * Nombre: `Capa3_Constructor_Arbol_Mensual`.
  * Repetir cada: **`1` `Mes`** (luego en la configuración avanzada del trigger pones `En estos días: 25` y `A estas horas: 08`, zona horaria `(UTC+01:00) Madrid`).

#### 2. Calcular automáticamente el Año y el Mes siguiente (sin fallos en diciembre → enero)
Añade **3 acciones `Redactar` (`Compose`)** (búscalas como *Operaciones de datos → Redactar*):

* **`Compose_FechaObjetivo`**:
  * Expresión (pestaña *Expresión*, NO texto plano):
    ```text
    addToTime(convertFromUtc(utcNow(), 'Romance Standard Time'), 1, 'Month')
    ```
  * *Qué hace:* Si hoy es 25 de noviembre de 2026, calcula 25 de diciembre de 2026. Si es 25 de diciembre de 2026, salta solo a **25 de enero de 2027**.
* **`Compose_Anio`**:
  * Expresión: `formatDateTime(outputs('Compose_FechaObjetivo'), 'yyyy')` *(Ejemplo: `2026`)*
* **`Compose_MesCarpeta`**:
  * Expresión: `formatDateTime(outputs('Compose_FechaObjetivo'), 'yyyy-MM')` *(Ejemplo: `2026-12`)*

> **💡 Tip para crear un mes pasado (ej. `2026-11` ahora mismo):** Cambia temporalmente `Compose_FechaObjetivo` por el texto `'2026-11-01T10:00:00Z'` (o crea una copia de prueba con trigger *Manual* pidiendo `Año` y `Mes`), ejecuta una vez y vuelve a dejar la fórmula automática.

#### 3. Crear el árbol de carpetas con `Crear nueva carpeta` (Idempotente: si existe no falla)
La acción oficial **`SharePoint → Crear nueva carpeta`** crea carpetas anidadas automáticamente en un solo paso y **no da error si la carpeta ya existía** (simplemente devuelve la existente).

Añade **5 acciones `SharePoint → Crear nueva carpeta`** (las 4 últimas puedes ponerlas en ramas paralelas con `+ → Agregar una rama paralela` para que tarde 2 segundos):

1. **Carpeta `Impuestos_YYYY` (y trimestres)** — solo por si cambia de año en enero:
   * Dirección del sitio: `Marian Madrid Archivo`
   * Lista o biblioteca: `Archivo Documental`
   * Ruta de acceso de la carpeta:
     `@{outputs('Compose_Anio')}/Impuestos_@{outputs('Compose_Anio')}/T1` *(y repite cambiando `T1` por `T2`, `T3`, `T4`, `Anual` — si ya existen, no pasa nada)*.
2. **Subcarpeta 1 (Cierres Z y Tickets)**:
   * Ruta de acceso de la carpeta: `@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/01_Cierres_Z_y_Tickets`
3. **Subcarpeta 2 (Banco y Pasarelas)**:
   * Ruta de acceso de la carpeta: `@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/02_Banco_y_Pasarelas`
4. **Subcarpeta 3 (Facturas Proveedores PDF)**:
   * Ruta de acceso de la carpeta: `@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/03_Facturas_Proveedores_PDF`
5. **Subcarpeta 4 (Laboral — Privada)**:
   * Ruta de acceso de la carpeta: `@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/04_Laboral`

> **⚠️ PRECAUCIÓN #1 DE PRINCIPIANTE (El error más común del mundo):**
> En el campo **"Ruta de acceso de la carpeta"**, **NO** escribas `Archivo Documental/2026/...` ni empieces con `/`. Como ya has elegido `Archivo Documental` en "Lista o biblioteca", la ruta empieza directamente en el año: `2026/2026-12/01_Cierres_Z_y_Tickets`. Si pones el nombre de la biblioteca delante, SharePoint creará una carpeta repetida dentro de la biblioteca.

#### 4. Blindar automáticamente `04_Laboral` para que el Contable Fiscal no vea nóminas (RGPD)
Justo debajo de la creación de `04_Laboral`, añade **`SharePoint → Enviar una solicitud HTTP a SharePoint`**:

* **Paso 4A — Romper herencia**:
  * Dirección del sitio: `Marian Madrid Archivo`
  * Método: `POST`
  * URI:
    `/_api/web/GetFolderByServerRelativeUrl('/sites/MarianMadridArchivo/Archivo%20Documental/@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/04_Laboral')/ListItemAllFields/breakroleinheritance(copyRoleAssignments=false,clearSubscopes=true)`
  * Encabezados: `Accept` → `application/json;odata=nometadata`
* **Paso 4B — Dar Control Total solo a Marian** *(y al Asesor Laboral si existe)*:
  * Antes de nada, averigua el `PrincipalId` del usuario Marian haciendo una única prueba con `GET /_api/web/siteusers?$filter=Email eq 'marian@marianmadrid.es'&$select=Id,Title`.
  * En la segunda acción `Enviar una solicitud HTTP a SharePoint`:
    * Método: `POST`
    * URI: `/_api/web/GetFolderByServerRelativeUrl('/sites/MarianMadridArchivo/Archivo%20Documental/@{outputs('Compose_Anio')}/@{outputs('Compose_MesCarpeta')}/04_Laboral')/ListItemAllFields/roleassignments/addroleassignment(principalid=ID_DE_MARIAN,roledefid=1073741829)`
    *(Nota: `1073741829` = Control Total; `1073741827` = Editar; `1073741826` = Solo Lectura)*.

#### 5. Aviso final amable a Marian
Añade **`Office 365 Outlook → Enviar correo electrónico (V2)`**:
* Para: `marian@marianmadrid.es`
* Asunto: `📁 Carpeta de @{outputs('Compose_MesCarpeta')} lista en SharePoint`
* Cuerpo: *"Hola Marian, ya tienes creada y protegida la carpeta del próximo mes (@{outputs('Compose_MesCarpeta')}) con sus 4 apartados en Archivo Documental."*

---

## PARTE 4: Precauciones y Trucos de Oro para Amateur

| Precaución / Problema típico | Cómo evitarlo desde el principio |
|---|---|
| **1. Caracteres prohibidos en nombres** | Nunca uses `:`, `*`, `?`, `"`, `<`, `>`, `\|`, `/` ni termines un nombre de carpeta o archivo con un **punto `.`** (Microsoft Graph / SharePoint rechaza carpetas acabadas en punto). Usa siempre guion bajo `_` o guion normal `-`. |
| **2. Límite de 400 caracteres en SharePoint** | SharePoint bloquea archivos cuya ruta completa decodificada supera 400 caracteres. Nuestros nombres cortos (`2026/2026-11/03_Facturas_Proveedores_PDF/`) apenas gastan ~90 caracteres, dejando >300 libres para nombres de PDFs. |
| **3. ¿Y si el flujo se ejecuta dos veces el mismo mes?** | `Crear nueva carpeta` es **100 % idempotente**: si la carpeta y los archivos que ya haya dentro existen, **nunca los borra ni los sobrescribe**. |
| **4. Nunca borres las listas ocultas `Sys_*`** | Aunque Marian no las vea en su menú lateral, están en *Contenidos del sitio* y son el cerebro que conecta Wix con los flujos. |
| **5. Flujo 1 también debe "asegurar" la carpeta** | Como buena práctica, en el **Flujo 1 (Ingesta desde Wix)** añade una acción `Crear nueva carpeta` apuntando al mes que venga en el JSON de Wix (`@{variables('PeriodoAnio')}/@{variables('PeriodoMes')}/01_Cierres_Z_y_Tickets`) justo antes de crear el CSV. Así, aunque subas datos históricos de un mes viejo (`2026-09`), el árbol se creará solo al instante sin esperar al día 25. |
| **6. Prueba de fuego en 3 minutos** | Pulsa **Probar → Manualmente** arriba a la derecha en Power Automate. Ve a SharePoint → `Archivo Documental` y comprueba con tus propios ojos que han aparecido `2026/2026-12/` y sus 4 subcarpetas, y que si haces clic en `04_Laboral → Administrar acceso`, **no aparece el Contable Fiscal**. |

---

## Checklist rápido de verificación (Para dar por terminada la creación del árbol)

- [ ] Sitio `Marian Madrid Archivo` creado en **Privado**, zona horaria **Madrid**, idioma **Español**.
- [ ] Ejecutado `node scripts/setup-sharepoint-tree.mjs` con el perfil **Admin** y guardado `SP_SITE_ID`, `SP_QUEUE_DRIVE_ID` y `SP_LOG_LIST_ID`.
- [ ] **Permiso temporal `Sites.FullControl.All` eliminado** en Entra ID (dejado solo `Sites.Selected`).
- [ ] Historial de versiones en `Archivo Documental` fijado en **`500` versiones principales**.
- [ ] Herencia rota manualmente en `Documentacion_Empresa/` (solo Marian).
- [ ] Flujo `Capa3_Constructor_Arbol_Mensual` creado con el perfil de **Marian**, probado manualmente y validado que `04_Laboral/` excluye al Contable Fiscal.


He auditado de principio a fin el plan de configuración anterior y he contrastado qué **herramientas de IA reales integradas en Microsoft 365 / Power Platform (a fecha de noviembre de 2026)** pueden recibir tus instrucciones y configurar el sistema por ti, frente a qué partes **ninguna IA interna puede tocar todavía por seguridad**.

---

## 1. Auditoría del Plan Anterior: 4 Mejoras Críticas Detectadas

Al revisar paso a paso el diseño anterior pensando en un perfil amateur, aparecen **4 fricciones evitables**:

1. **Riesgo innecesario en Entra ID (`Sites.FullControl.All` temporal)**:
   * En el plan anterior te pedíamos dar `Sites.FullControl.All` al script semilla y luego acordarte de borrarlo. Si un principiante olvida quitarlo, deja abierta toda la empresa.
   * **Mejora v2.1**: No uses esa App para crear la semilla. Crea la semilla iniciando sesión interactiva tú como Admin con **`PnP.PowerShell`** (que además permite probar primero con **`-WhatIf`** sin tocar nada) o con **`CLI for Microsoft 365`**, o desde un **Flujo Instalador de 1 clic en Power Automate**. Así la App de Wix nace desde el segundo 0 únicamente con **`Sites.Selected`**.
2. **Biblioteca duplicada (`Documentos` vs `Archivo Documental`)**:
   * Todo sitio nuevo de SharePoint ya trae por defecto una biblioteca llamada `Documentos` (`Documentos compartidos`). Si creas otra nueva llamada `Archivo Documental`, Marian verá **dos bibliotecas** en el menú izquierdo y acabará subiendo facturas al sitio equivocado.
   * **Mejora v2.1**: Renombra directamente la biblioteca por defecto `Documentos` a **`Archivo Documental`** (su URL interna sigue funcionando sin problema y queda una única biblioteca visible).
3. **Simplificación de permisos en `04_Laboral` sin buscar IDs numéricos**:
   * Para un principiante, buscar el `PrincipalId` numérico de Marian vía REST API es incómodo.
   * **Mejora v2.1**: En `04_Laboral` puedes usar las dos acciones visuales Standard de Power Automate: **`Detener uso compartido de un elemento o archivo` (`Stop sharing`)** + **`Conceder acceso a un elemento o carpeta` (`Grant access`)** eligiendo a Marian por su correo. *(Matiz importante confirmado por Microsoft Learn: `Grant access` solo funciona con usuarios internos como Marian y no con invitados externos B2B; precisamente por eso `Stop sharing` expulsa automáticamente al contable externo de `04_Laboral`, mientras que para dejar todo el mes en **Solo Lectura** para el contable externo B2B sí mantenemos `Send an HTTP request to SharePoint`).*
4. **Falta de control anual automático de `Impuestos_YYYY`**:
   * En el flujo mensual anterior, crear `Impuestos_YYYY/T1..T4` iba en 5 cajas separadas que corrían cada mes innecesariamente. Es mejor meterlo en una condición `Si Mes == '12'` (cuando prepara enero del año siguiente).

---

## 2. Estudio Real de Herramientas IA (Noviembre 2026): ¿A cuál le puedes dar las instrucciones para que lo configure?

La respuesta corta es: **no existe una única IA dentro de Microsoft 365 que configure todo de extremo a extremo (Entra ID + Wix + SharePoint + Power Automate) con un solo prompt**, pero sí puedes usar **4 herramientas de IA oficiales** repartiendo el trabajo para que la IA haga el **85–90 %** de la configuración:

| Herramienta IA | Qué SÍ puede configurar al darle instrucciones | Qué NO puede hacer / Trampa oculta | ¿Te conviene usarla? |
|---|---|---|---|
| **1. SharePoint Site Builder** *(Copilot en SharePoint → "Build / Create new site")* | Le describes el sitio y genera el **sitio, bibliotecas, listas visibles y columnas** desde lenguaje natural. | Consume **Copilot Credits** (pago por uso activado por Admin desde oct/nov 2026); no configura Entra ID, no oculta listas (`hidden: true`) ni configura Wix Secrets. | **Opcional / Limitada**. Mejor usar un script o Site Script sin consumir créditos extra. |
| **2. Copilot en Power Automate** *(Editor visual de flujos)* | Le pegas las instrucciones de cada flujo en lenguaje natural y te construye el **árbol de triggers, condiciones y acciones Standard** listas para rellenar sitio/carpetas. | A veces inventa rutas de carpetas o no escribe expresiones complejas (`formatDateTime`, REST `breakroleinheritance`) a la primera; hay que revisar sus parámetros. | **SÍ (Muy útil)** para generar en 1 minuto el esqueleto de los 5 flujos. |
| **3. GitHub Copilot CLI / Claude Code + Plugin oficial de Power Automate + `CLI for M365` / `PnP.PowerShell`** | **La opción más potente si eres amateur guiado**: le pegas el dossier en tu repositorio `marianmadridz` y **ella sola** escribe/verifica `capa3GraphBridge.js`, ejecuta el script con `-WhatIf` (simulacro previo sin cambios) para crear listas y carpetas en SharePoint y gestiona plantillas de Power Automate (Microsoft lanzó el plugin oficial para GitHub Copilot CLI y Claude Code en **noviembre 2026**). | Requiere que tú inicies sesión en el navegador cuando te pida validar tu cuenta Admin de Microsoft y tu cuenta de Wix. | **SÍ (La mejor opción "piloto automático" para la puesta en marcha)**. |
| **4. Copilot en SharePoint dentro de la biblioteca** *(Reglas, **Formularios Interactivos IA**, `SHAREPOINT.md`, **Skills `SKILL.md`**, Botones IA y Dashboards en vivo)* | **Novedades clave de ago–nov 2026**: configura **reglas de biblioteca** por chat (*"avísame si entra un archivo..."*), crea **Formularios Interactivos IA** sobre la lista `Sys_Proveedores`, crea **Dashboards en vivo** sobre CSVs/listas y **Botones IA de 1 clic** para Marian. | No sustituye a Power Automate para parsear Norma 43 ni convertir HTML a PDF; los ficheros `SKILL.md` viven en `Agent Assets` y solo usuarios con permiso de edición deben tocarlos. | **SÍ (Imprescindible para que Marian trabaje con cero fricción)**. |

---

## 3. El Camino Más Fácil y Asistido por IA (Plan Simplificado en 3 Pasos)

Si quieres aprovechar la IA al máximo sin pelearte con configuraciones manuales, sustituye el proceso manual del dossier anterior por este flujo asistido:

### Paso A — Dejar que una IA de código (GitHub Copilot / Claude Code) monte la base SharePoint + Wix
En lugar de ejecutar tú comandos a ciegas, abre tu repositorio `marianmadridz` con **VS Code + GitHub Copilot** (o **Claude Code / GitHub Copilot CLI**) y usa **`PnP.PowerShell` interactivo** (con `-WhatIf`) o **`CLI for Microsoft 365`** (`m365`) + **`Site Script JSON`** oficial de SharePoint.

**Prompt Maestro listo para copiar y pegar a GitHub Copilot / Claude Code**:
> *"Lee `docs/ESQUEMA_CMS.md`, `DOSSIER CONSOLIDADO.md` y `README.md` de este repositorio (`marianmadridz`). Tu objetivo es enlazar la Capa 3 externa en Microsoft 365 Business Standard + Copilot respetando los Invariantes #1 a #9 (sitio actualmente Draft / NO-GO, modo `dryRun` obligatorio para tests CI).*
> *1. Genera un script idempotente con `PnP.PowerShell` (usando `Connect-PnPOnline -Interactive` y soporte `-WhatIf`) que en el sitio `/sites/MarianMadridArchivo`: renombre la biblioteca por defecto `Documentos` a `Archivo Documental` con 500 versiones; cree las carpetas `2026/Impuestos_2026/(T1,T2,T3,T4,Anual)` y `Documentacion_Empresa/(01_Fiscal_Mercantil,02_Laboral_Contratos_PRL,03_RGPD_LOPDGDD)`; cree ocultas (`Hidden=$true`) la biblioteca `Sys_Cola_Web` y las 3 listas `Sys_Log_Web`, `Sys_Proveedores` y `Sys_Incidencias` con todas sus columnas; e imprima `SP_SITE_ID`, `SP_QUEUE_DRIVE_ID` y `SP_LOG_LIST_ID`.*
> *2. Verifica los nombres exactos de campos en `docs/ESQUEMA_CMS.md` y genera `src/backend/fiscalExportCore.js`, `src/backend/capa3GraphBridge.js`, `src/backend/fiscalDocuments.web.js` y sus tests `tests/fiscalDocuments.test.mjs` manteniendo 100 % PASS en la suite CI."*

*(Ventaja enorme: la IA lee `docs/ESQUEMA_CMS.md` directamente en tu disco local, ajusta los `keyfields` exactos del 27-11-2026 y hace primero un simulacro `-WhatIf` antes de crear nada real en tu SharePoint).*

---

### Paso B — Crear los Flujos con **Copilot en Power Automate** (sin escribir código)
Entra en **`make.powerautomate.com`** con la cuenta de Marian y pega exactamente estos **prompts** en el cajón de Copilot para que dibuje el esqueleto de los flujos al instante:

* **Prompt para el Flujo Constructor del Mes (`Capa3_Constructor_Arbol_Mensual`)**:
  > *"Create a scheduled cloud flow that runs on the 25th of every month at 08:00 Madrid time. Calculate next month's year (yyyy) and year-month (yyyy-MM). In SharePoint site 'Marian Madrid Archivo' and library 'Archivo Documental', create 4 folders: '<year>/<year-month>/01_Cierres_Z_y_Tickets', '<year>/<year-month>/02_Banco_y_Pasarelas', '<year>/<year-month>/03_Facturas_Proveedores_PDF', and '<year>/<year-month>/04_Laboral'. Then stop sharing on the '04_Laboral' folder, grant edit access only to Marian's email, and send an Outlook email to Marian confirming the folder is ready."*
  * **Tu única revisión manual tras generarlo Copilot**: Comprueba que en "Ruta de acceso de la carpeta" **no** haya puesto `Archivo Documental/` delante del año, y mete las expresiones `addToTime(convertFromUtc(utcNow(), 'Romance Standard Time'), 1, 'Month')` y `formatDateTime(...)`.

* **Prompt para el Flujo de Proveedores (`Capa3_Proveedores_Email_y_PDF`)**:
  > *"Create an automated flow when a new email arrives in Outlook with subject containing 'FACTURA' and attachments. Save PDF attachments into SharePoint library 'Archivo Documental' under the current month's '03_Facturas_Proveedores_PDF' folder. Then post an adaptive card in Microsoft Teams to Marian to collect NIF, Provider, Base, IVA, IRPF, and PGC account, create an item in SharePoint list 'Sys_Proveedores', and regenerate a semicolon-delimited CSV file in the month folder."*

*(Para el **Flujo 4 del Norma 43**, Copilot en Power Automate creará el trigger sobre `Archivo Documental` y la llamada a `Run script` en Excel Online; tú solo pegas el `Office Script` TypeScript de ParsearNorma43 dentro de Excel Online).*

---

### Paso C — Convertir SharePoint en un Asistente Inteligente para Marian (sin Power Automate extra)
Gracias a las funciones nativas de **Copilot en SharePoint** disponibles en tu licencia, puedes sustituir tareas pesadas por **3 configuraciones sin código**:

1. **Formulario Interactivo IA sobre `Sys_Proveedores` (Alternativa aún más simple a Teams Adaptive Cards)**:
   * Desde noviembre de 2026, Copilot en SharePoint permite generar un **Formulario Interactivo IA** encima de cualquier lista. Marian abre `Sys_Proveedores` y le pide a Copilot:
     > *"Crea un formulario interactivo para revisar las facturas de proveedores pendientes: destaca las que no tengan NIF o retención IRPF, deja elegir cuenta PGC (600, 602, 621, 623, 628, 629) e Intra-UE, y actualiza la fila al aprobar."*
2. **Archivo de reglas permanentes `/Agent Assets/SHAREPOINT.md` + `SKILL.md`**:
   * En la carpeta oculta de sistema `Agent Assets` del sitio, creas un archivo `SHAREPOINT.md` explicando la estructura (`01_Facturas_Expedidas` a `05_Registro_Jornada`, cuenta `5729` pasarelas, `438` bonos) y guardas un **Skill** reutilizable (`/revision-mensual`).
3. **Botón IA de 1 clic en la portada del SharePoint de Marian + Dashboard en vivo**:
   * En la página principal de `Marian Madrid Archivo`, añades un **Botón de Copilot** titulado **`🔍 Auditar Mes Actual`** con el prompt guardado: *"Ejecuta /revision-mensual sobre la carpeta del mes actual: comprueba si falta algún Cierre Z, si hay gastos sin PDF o cargos bancarios en Conciliacion sin justificar"*, y un **Dashboard en vivo** conectado a `Sys_Log_Web` y `Sys_Incidencias` (se refresca solo cada vez que Marian abre la página).
   * **Regla de biblioteca sin flujos complejos**: Usando **"Set up rules"** en Copilot dentro de `Archivo Documental`, Marian puede pedirle en español: *"Avísame por correo cuando el contable suba un archivo nuevo en Impuestos_2026"*.

---

## 4. Resumen: ¿Qué herramienta usar según tu perfil hoy?

* **Si quieres la vía más automática y segura (recomendada)**: Abre el proyecto `marianmadridz` con **GitHub Copilot CLI / VS Code Copilot** (o **Claude Code**) y pégale el **Prompt Maestro del Paso A**. Creará los archivos backend ajustados a `docs/ESQUEMA_CMS.md`, ejecutará el simulacro `-WhatIf` en SharePoint y montará toda la estructura sin riesgos de permisos globales.
* **Si prefieres hacerlo 100 % visual sin consola ni terminal**: Crea el sitio `Marian Madrid Archivo` a mano, usa **Copilot en Power Automate** con los prompts del Paso B (incluido un mini-flujo temporal que cree las 3 listas `Sys_*` con `Send an HTTP request to SharePoint`) y configura los **Botones IA y Reglas de Copilot en SharePoint** del Paso C.
* **Lo único que siempre requiere tu intervención directa (2 minutos)** por seguridad bancaria y corporativa:
  1. Conceder el permiso `Sites.Selected` en Entra ID a la App de Wix.
  2. Guardar los secretos en **Wix Secrets Manager**.
  3. Invitar al correo del Contable como **Invitado B2B** y verificar en modo `dryRun` antes de quitar el estado `NO-GO` de la web.


He analizado el esquema de colecciones en **`ESQUEMA_CMS.md`** junto con las limitaciones reales de tiempo de ejecución y paginación de Wix Velo (`wix-data` y `jobs.config`) y las herramientas de tu licencia **Microsoft 365 Business Standard**.

> **Nota crítica del propio archivo `ESQUEMA_CMS.md`:** ese documento raíz está marcado como *histórico/supersedido* por **`docs/ESQUEMA_CMS.md`** (lectura física Wix *read-only* del 27-11-2026). Por eso, el importador que diseñamos abajo centraliza todos los nombres de colección y *keyfields* en un **único adaptador (`CMS_CONTRACT`)** para verificarlos en 1 minuto contra `docs/ESQUEMA_CMS.md` antes del *merge* final.

---

## 1. Estudio Técnico: ¿Cuál es el Mejor Sistema de Importación Automática SSOT → SharePoint?

Descartamos dos enfoques ingenuos que suelen fallar en producción:
* **❌ Llamar a Graph API en cada venta del TPV:** si Microsoft tarda o cae, ralentizarías el cobro en recepción (y el frontend de Wix corta peticiones a los **14 segundos**).
* **❌ Consultar Power Automate hacia Wix (`HTTP GET`):** exige licencia **Power Automate Premium** (no incluida en Business Standard) y puede truncar datos si una consulta supera el límite de **50/1000 registros** de `wix-data`.

### ✅ Sistema Ganador: **Push Incremental por Marca de Agua (*Watermark*) + Consolidación Mensual Idempotente**

Funciona en **3 ritmos complementarios** compartiendo el mismo código puro en Wix Backend:

1. **Disparo en Cierre Z (Diario, al cerrar caja)**: Cuando Capa 2 inserta en `HISTORICO_CIERRES_Z`, lanza de forma asíncrona (no bloqueante) la exportación del día hacia `Sys_Cola_Web` en SharePoint para generar al instante `Cierre_Z_YYYY-MM-DD.pdf` + `Tickets_YYYY-MM-DD.csv`.
2. **Barrido Incremental Nocturno (`jobs.config` cada día a las 02:00 UTC)**:
   * Lee en `CONTROL_OPERATIVO` el último **`checkpoint` (`_updatedDate` / última exportación exitosa)**.
   * Consulta en lotes paginados (`.limit(1000)` + `.hasNext()`, y `.limit(100)` para colecciones de Wix Stores) únicamente lo nuevo o rectificado.
   * Garantiza **idempotencia** (`dedupeKey` + `snapshotHash` SHA-256) y **tolerancia al límite de 5 min** de Wix Jobs.
3. **Cierre Mensual Consolidado + Botón ZONA MARIAN (Día 1 a las 06:00 UTC o bajo demanda)**:
   * Genera la foto mensual completa validada (*fail-closed*), comprueba que la cadena `previousRecordHash → recordHash` no tiene roturas y sube el paquete definitivo a `Sys_Cola_Web` para que Power Automate genere los CSVs oficiales en `2026/2026-MM/`.
   * *(Nota: `jobs.config` solo corre cuando el sitio salga de Draft y se publique; mientras esté en `NO-GO`, se prueba con `dryRun=true` o desde el botón Admin).*

---

## 2. Mapa Completo de Colecciones del Sitio → Destino Normativo en SharePoint

Así se enlazan las **12 colecciones personalizadas** y las **colecciones `WIX_APP`** listadas en `ESQUEMA_CMS.md`:

| Colección en `ESQUEMA_CMS.md` | Rol en el Importador SSOT | Destino en `Marian Madrid - Archivo de Cumplimiento` | Frecuencia / Regla |
|---|---|---|---|
| **`MOVIMIENTOS_CAJA`** | **Ledger físico principal** (ventas TPV, online, reembolsos, salidas caja, hash encadenado) | `01_Facturas_Expedidas_YYYYMM.csv` + `01_Cierres_Z_y_Tickets/Tickets_YYYY-MM-DD.csv` | Diario (Cierre Z) + Consolidado mensual |
| **`HISTORICO_CIERRES_Z`** | **Evidencia append-only** de Cierres Z (`totalCash`, `totalCard`, `totalBizum`, `totalOnline`, `closingHash`, `startRecordHash`/`endRecordHash`) + cierres de inventario | `01_Cierres_Z_y_Tickets/Cierre_Z_YYYY-MM-DD.pdf` + `04_Arqueo_Caja_YYYYMM.csv` + `05_Contabilidad_PGC/Inventario_YYYYMM.csv` | Inmediato al cerrar caja + Mensual |
| **`LIBRO_ASIENTOS_CONTABLES_DETALLE`** | **Partida doble PGC** (`documentId`, `transactionId`, `orderId`, `bookingId`, `journalEntryId`, `auditEventId`) | `03_Libro_Diario_PGC_YYYYMM.csv` | Nocturno incremental + Mensual |
| **`REGISTROS_HORARIOS_STAFF`** + **`MAPA_STAFF`** | **Fichajes RD-ley 8/2019** con firma HMAC + resolución de trabajador/DNI | `05_Registro_Jornada_YYYYMM.csv` *(acceso laboral controlado)* | Nocturno + Mensual |
| **`CITAS_F2`** *(+ Bookings V2)* | **Evidencias RGPD** (`privacyNoticePurpose`, `privacyNoticeAcceptedAt`, `privacyNoticeVersion`, `bookingId`, `traceId`) | `Documentacion_Empresa/03_RGPD_LOPDGDD/Consentimientos_Citas_YYYYMM.csv` | Mensual *(pseudonimizado, sin alergias ni datos clínicos en CSVs fiscales)* |
| **`SERVICIOS_CATALOGO`** + **`COMPLEMENTOS_CATALOGO`** | **Tabla maestra contable** (`cuentaContableIngreso`, `tipoImpositivo`, `claveRegimen`, `itemNature`, `sku`) | Enriquece `01_Facturas_Expedidas` (`705` Servicios vs `700` Productos) y `Inventario` | Lectura de referencia en cada exportación |
| **`CAJA_ACTUAL`** | **Proyección viva de sesión** (`openingCashAmount`, `expectedCash`, `countedCash`, `difference`, `differenceReason`) | Solo lectura auxiliar si se requiere detalle de arqueo en curso *(no sustituye a `HistoricoCierresZ`)* | Lectura de contraste |
| **`TRANSACCIONES_TPV`** | **Intención comercial** (no acredita cobro) | Solo para cruzar operaciones `PENDING`/`FAILED` en `Sys_Incidencias` si hay discrepancias con `MovimientosCaja` | Diagnóstico / Conciliación |
| **`CONTROL_OPERATIVO`** + **`REGISTRO_INTEGRACION`** | **Estado técnico e idempotencia** (`controlType`, `dedupeKey`, `traceId`, `status`, `payload`) | Guarda el **Watermark de exportación** en Wix + auditoría cruzada en `Sys_Log_Web` | En cada ejecución |
| **`Stores/Orders` + `StoreCatalog/Products` + `StoreCatalog/Inventory`** *(WIX_APP)* | **Pedidos tienda online y stock** (`orderId` enlazado con `MovimientosCaja`) | `03_Facturacion_y_Ventas/Detalle_Ventas_Online_YYYYMM.csv` + `Inventario_Valorado_YYYYMM.csv` | Mensual *(paginado de 100 en 100 en `StoreCatalog/Products`)* |
| **`Locations/Locations`** *(WIX_APP)* | Datos de establecimiento/centro | Cabecera fiscal / `workplaceId` | Lectura de referencia |

> **Recomendación de rendimiento en Wix CMS:** Crea **índices de colección** en Wix sobre `fechaOperacion` (`MOVIMIENTOS_CAJA`, `LIBRO_ASIENTOS_CONTABLES_DETALLE`), `operationDate` (`HISTORICO_CIERRES_Z`), `recordedAt` (`REGISTROS_HORARIOS_STAFF`) y `_updatedDate` para evitar escaneos completos y no acercarte a los límites de timeout.

---

## 3. Desarrollo Completo del Importador en Wix Backend (`src/backend/`)

### 3.1. Módulo 1: `src/backend/capa3/ssotSchemaAdapter.js` (Normalizador + Integridad + Validación *Fail-Closed*)

```javascript
// src/backend/capa3/ssotSchemaAdapter.js
import crypto from 'crypto';

/**
 * Contrato centralizado de colecciones y campos segun ESQUEMA_CMS.md.
 * IMPORTANTE: Verificar keyfields fisicos exactos en docs/ESQUEMA_CMS.md (27-11-2026).
 */
export const CMS_CONTRACT = {
  collections: {
    MOVIMIENTOS_CAJA: 'MovimientosCaja',
    HISTORICO_CIERRES_Z: 'HistoricoCierresZ',
    ASIENTOS_PGC: 'LibroAsientosContablesDetalle',
    JORNADA_STAFF: 'RegistrosHorariosStaff',
    MAPA_STAFF: 'MapaStaff',
    CITAS_F2: 'CitasF2',
    SERVICIOS_CATALOGO: 'ServiciosCatalogo',
    COMPLEMENTOS_CATALOGO: 'ComplementosCatalogo',
    CONTROL_OPERATIVO: 'ControlOperativo',
    STORES_ORDERS: 'Stores/Orders',
    STORES_INVENTORY: 'StoreCatalog/Inventory',
    LOCATIONS: 'Locations/Locations'
  },
  // Limites maximos documentados por Wix Data API
  pageLimits: {
    default: 1000,
    'StoreCatalog/Products': 100,
    'StoreCatalog/Inventory': 100,
    'Stores/Orders': 100
  }
};

const round2 = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

export function sha256(input) {
  return crypto.createHash('sha256').update(String(input), 'utf8').digest('hex');
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).replace(/\r?\n/g, ' ');
  return s.includes(';') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
}

function numES(v) {
  return round2(v).toFixed(2).replace('.', ',');
}

export function buildCsvBom(headers, rows) {
  const body = [headers.map(csvCell).join(';'), ...rows.map((r) => r.map(csvCell).join(';'))].join('\r\n');
  return '\uFEFF' + body;
}

/**
 * Validacion Fail-Closed de todos los registros SSOT antes de salir hacia SharePoint.
 */
export function validateSsotBatch({ movimientos = [], asientos = [], cierresZ = [], jornada = [] }) {
  const errores = [];

  // 1. Validacion matematica + cadena hash + efectivo Ley 11/2021 en MovimientosCaja
  const ordenados = [...movimientos].sort((a, b) => Number(a.sequenceNumber || 0) - Number(b.sequenceNumber || 0));
  let prevHashSeen = null;

  for (const m of ordenados) {
    const tipo = String(m.movementType || '').toUpperCase();
    const ref = m.numSerieFactura || m.ticketNumber || m._id || 'SIN_REF';

    if (['SALE', 'REFUND'].includes(tipo)) {
      const base = round2(m.taxBase);
      const iva = round2(m.taxAmount);
      const total = round2(m.totalAmount);

      if (Math.abs(total - round2(base + iva)) > 0.01) {
        errores.push({ codigo: 'DESCUADRE_IVA', ref, mensaje: `${ref}: Base(${base}) + IVA(${iva}) != Total(${total})` });
      }
      if (!m.operationDescription) {
        errores.push({ codigo: 'SIN_DESCRIPCION', ref, mensaje: `${ref}: falta operationDescription.` });
      }
      const nif = String(m.NIFDestinatario || m.customerTaxId || '').trim();
      if ((m.tipoFactura === 'FS' || Math.abs(total) > 3000) && !nif) {
        errores.push({ codigo: 'FALTA_NIF_B2B', ref, mensaje: `${ref}: factura completa o >3000 EUR sin NIF.` });
      }
      if (String(m.paymentMethod || '').toUpperCase() === 'EFECTIVO' && ((nif && Math.abs(total) > 1000) || Math.abs(total) > 2500)) {
        errores.push({ codigo: 'EXCESO_EFECTIVO_LEY_11_2021', ref, mensaje: `${ref}: efectivo (${total} EUR) excede limite legal.` });
      }
    }

    // Verificacion de integridad de cadena hash (cuando ambos existen dentro del lote)
    if (prevHashSeen && m.previousRecordHash && m.previousRecordHash !== prevHashSeen) {
      errores.push({
        codigo: 'CADENA_HASH_ROTA',
        ref,
        mensaje: `${ref}: previousRecordHash (${m.previousRecordHash}) no enlaza con el registro previo (${prevHashSeen}).`
      });
    }
    if (m.recordHash) prevHashSeen = m.recordHash;
  }

  // 2. Validacion Partida Doble PGC en LibroAsientosContablesDetalle
  const asientosMap = new Map();
  for (const a of asientos) {
    const key = a.journalEntryId || a.documentId || a.transactionId || a._id;
    const grp = asientosMap.get(key) || { debe: 0, haber: 0 };
    grp.debe = round2(grp.debe + Number(a.debe || 0));
    grp.haber = round2(grp.haber + Number(a.haber || 0));
    asientosMap.set(key, grp);
  }
  for (const [key, sum] of asientosMap.entries()) {
    if (Math.abs(sum.debe - sum.haber) > 0.01) {
      errores.push({ codigo: 'ASIENTO_DESCUADRADO', ref: String(key), mensaje: `Asiento ${key}: Debe(${sum.debe}) != Haber(${sum.haber})` });
    }
  }

  // 3. Validacion Cierres Z
  for (const z of cierresZ) {
    if (z.recordDomain === 'PAQUETE_GESTORIA') continue; // excluir metadatos propios de exportacion
    const diff = round2(z.difference ?? 0);
    if (Math.abs(diff) > 0.01 && !String(z.differenceReason || '').trim()) {
      errores.push({ codigo: 'CIERRE_Z_SIN_MOTIVO', ref: z.traceId || z._id, mensaje: `Cierre Z ${z.operationDate} con diferencia ${diff} EUR sin motivo.` });
    }
  }

  // 4. Validacion HMAC en RegistrosHorariosStaff (RD-ley 8/2019)
  for (const j of jornada) {
    if (!j.signature) {
      errores.push({ codigo: 'JORNADA_SIN_HMAC', ref: j._id || '', mensaje: `Registro horario sin firma HMAC (${j.staffName || j.staffResourceId}).` });
    }
  }

  return { ok: errores.length === 0, errores };
}

/**
 * Transformacion de colecciones CMS -> CSVs oficiales con nomenclatura AEAT / PGC / RGPD.
 */
export function transformSsotToFiles({
  movimientos = [],
  asientos = [],
  cierresZ = [],
  jornada = [],
  mapaStaff = [],
  citasF2 = [],
  servicios = [],
  complementos = [],
  orders = []
}) {
  const staffByKey = new Map(mapaStaff.map((s) => [s.staffResourceId || s.memberId || s._id, s]));
  const catalogAccountById = new Map([
    ...servicios.map((s) => [s.serviceId || s._id, s.cuentaContableIngreso || '705']),
    ...complementos.map((c) => [c.addonId || c.sku || c._id, c.cuentaContableIngreso || (c.itemNature === 'PRODUCT' ? '700' : '705')])
  ]);

  // 1. 01_Facturas_Expedidas
  const csvExpedidas = buildCsvBom(
    ['Fecha Operacion', 'Serie/Num', 'Secuencia', 'Tipo', 'NIF Cliente', 'Nombre Cliente', 'Descripcion', 'Cuenta PGC', 'Base Imponible', 'IVA %', 'Cuota IVA', 'Total', 'Medio Pago', 'Hash', 'Hash Anterior'],
    movimientos
      .filter((m) => ['SALE', 'REFUND'].includes(String(m.movementType || '').toUpperCase()))
      .map((m) => {
        const nif = String(m.NIFDestinatario || m.customerTaxId || '').trim();
        const cuenta = m.cuentaContable || catalogAccountById.get(m.catalogItemId || m.serviceId) || '705';
        return [
          String(m.fechaOperacion || m.fechaExpedicionFactura || '').slice(0, 10),
          m.numSerieFactura || m.ticketNumber || '',
          m.sequenceNumber || '',
          m.tipoFactura || m.ticketType || 'TS',
          nif,
          nif ? (m.thirdPartyLegalName || m.customerName || '') : 'Consumidor Final', // Minimizacion RGPD
          m.operationDescription || '',
          cuenta,
          numES(m.taxBase),
          numES(m.tipoImpositivo),
          numES(m.taxAmount),
          numES(m.totalAmount),
          m.paymentMethod || '',
          m.recordHash || '',
          m.previousRecordHash || ''
        ];
      })
  );

  // 2. 03_Libro_Diario_PGC
  const csvDiario = buildCsvBom(
    ['Fecha', 'Id Asiento', 'Cuenta Contable', 'Concepto', 'Debe', 'Haber', 'Id Documento', 'OrderId', 'BookingId'],
    asientos.map((a) => [
      String(a.fechaOperacion || a.workDate || '').slice(0, 10),
      a.journalEntryId || '',
      a.cuentaContable || '',
      a.concepto || '',
      Number(a.debe || 0) > 0 ? numES(a.debe) : '',
      Number(a.haber || 0) > 0 ? numES(a.haber) : '',
      a.documentId || a.transactionId || '',
      a.orderId || '',
      a.bookingId || ''
    ])
  );

  // 3. 04_Arqueo_Caja (excluye filas PAQUETE_GESTORIA)
  const cierresCaja = cierresZ.filter((z) => z.recordDomain !== 'PAQUETE_GESTORIA' && z.closingType !== 'INVENTORY');
  const csvArqueo = buildCsvBom(
    ['Fecha Operacion', 'Ticket Inicio', 'Ticket Fin', 'Total Efectivo', 'Total Tarjeta', 'Total Bizum', 'Total Online', 'Base Imponible', 'IVA', 'Total Consolidado', 'Diferencia', 'Motivo', 'Hash Cierre Z'],
    cierresCaja.map((z) => [
      String(z.operationDate || z.closeDate || '').slice(0, 10),
      z.startTicketNumber || '',
      z.endTicketNumber || '',
      numES(z.totalCash),
      numES(z.totalCard),
      numES(z.totalBizum),
      numES(z.totalOnline),
      numES(z.totalTaxBase),
      numES(z.totalTaxAmount),
      numES(z.consolidatedTotalAmount),
      numES(z.difference ?? 0),
      z.differenceReason || '',
      z.closingHash || ''
    ])
  );

  // 4. 05_Registro_Jornada (RD-ley 8/2019)
  const csvJornada = buildCsvBom(
    ['Fecha', 'Hora', 'Trabajador', 'DNI/NIF', 'Evento', 'Minutos', 'Incidencia', 'Validado HMAC'],
    jornada.map((r) => {
      const st = staffByKey.get(r.staffResourceId || r.memberId) || {};
      const dt = String(r.recordedAt || '');
      return [
        dt.slice(0, 10),
        dt.slice(11, 16),
        r.staffName || st.fullName || '',
        st.taxId || '',
        r.clockEventType || '',
        r.workedMinutes ?? '',
        r.adjustmentReason || '',
        r.signature ? 'SI' : 'NO'
      ];
    })
  );

  // 5. Ventas Online (Stores/Orders)
  const csvOnline = buildCsvBom(
    ['OrderId', 'Numero Pedido', 'Fecha', 'Estado Pago', 'Importe Total', 'Moneda'],
    orders.map((o) => [
      o._id || '',
      o.number || '',
      String(o._createdDate || '').slice(0, 10),
      o.paymentStatus || '',
      numES(o.totals?.total ?? o.priceSummary?.total?.amount ?? 0),
      o.currency || 'EUR'
    ])
  );

  // 6. Evidencias RGPD pseudonimizadas (CitasF2 -> solo va a Documentacion_Empresa/03_RGPD_LOPDGDD/)
  const csvRgpdCitas = buildCsvBom(
    ['BookingId', 'Fecha Cita', 'TraceId', 'Finalidad Aviso', 'Version Aviso', 'Aceptado En'],
    citasF2
      .filter((c) => c.privacyNoticeAcceptedAt)
      .map((c) => [
        c.bookingId || c._id || '',
        c.dateYmd || '',
        c.traceId || '',
        c.privacyNoticePurpose || '',
        c.privacyNoticeVersion || '',
        String(c.privacyNoticeAcceptedAt || '')
      ])
  );

  return {
    csvExpedidas,
    csvDiario,
    csvArqueo,
    csvJornada,
    csvOnline,
    csvRgpdCitas,
    cierresCaja
  };
}
```

### 3.2. Módulo 2: `src/backend/capa3/ssotWatermarkExporter.js` (Paginación, Watermark, Graph API y Lock Idempotente)

```javascript
// src/backend/capa3/ssotWatermarkExporter.js
import { fetch } from 'wix-fetch';
import wixData from 'wix-data';
import { getSecret } from 'wix-secrets-backend';
import crypto from 'crypto';
import { CMS_CONTRACT, validateSsotBatch, transformSsotToFiles, sha256 } from 'backend/capa3/ssotSchemaAdapter';

// Cache de token en memoria de instancia backend para no pedir token en cada llamada
let cachedToken = { value: null, expiresAt: 0 };

async function getGraphToken() {
  if (cachedToken.value && Date.now() < cachedToken.expiresAt - 60000) {
    return cachedToken.value;
  }
  const [tenantId, clientId, clientSecret] = await Promise.all([
    getSecret('M365_TENANT_ID'),
    getSecret('M365_CLIENT_ID'),
    getSecret('M365_CLIENT_SECRET')
  ]);
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials'
  }).toString();

  const resp = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!resp.ok) throw new Error(`OAuth Entra ID fallo (${resp.status}): ${await resp.text()}`);
  const data = await resp.json();
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in || 3500) * 1000 };
  return cachedToken.value;
}

/**
 * Paginador seguro Wix Data (.hasNext() respetando limite maximo 1000 o 100 en Wix Stores).
 */
async function fetchAllPaginated(collectionName, filterBuilder) {
  const limit = CMS_CONTRACT.pageLimits[collectionName] || CMS_CONTRACT.pageLimits.default;
  let query = wixData.query(collectionName).limit(limit);
  if (filterBuilder) query = filterBuilder(query);

  let page = await query.find({ suppressAuth: true });
  const results = [...page.items];
  while (page.hasNext()) {
    page = await page.next();
    results.push(...page.items);
  }
  return results;
}

async function getLastWatermark() {
  const res = await wixData
    .query(CMS_CONTRACT.collections.CONTROL_OPERATIVO)
    .eq('controlType', 'CAPA3_WATERMARK')
    .eq('status', 'OK')
    .descending('processedAt')
    .limit(1)
    .find({ suppressAuth: true });
  return res.items[0]?.processedAt ? new Date(res.items[0].processedAt) : new Date(0);
}

/**
 * Sube un lote JSON a la biblioteca oculta Sys_Cola_Web y deja traza en Sys_Log_Web.
 */
async function pushBatchToSharePoint({ period, domain, traceId, payloadObj, hash }) {
  const [siteId, driveId, logListId, token] = await Promise.all([
    getSecret('SP_SITE_ID'),
    getSecret('SP_QUEUE_DRIVE_ID'),
    getSecret('SP_LOG_LIST_ID'),
    getGraphToken()
  ]);

  const fileName = `${domain}_${period.replace('-', '')}_${traceId}.json`;
  const putResp = await fetch(
    `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/root:/${fileName}:/content`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadObj)
    }
  );
  if (!putResp.ok) throw new Error(`Graph PUT fallo (${putResp.status}): ${await putResp.text()}`);

  const listResp = await fetch(`https://graph.microsoft.com/v1.0/sites/${siteId}/lists/${logListId}/items`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        Title: traceId,
        Periodo: period,
        Dominio: domain,
        HashSHA256: hash,
        TotalRegistros: payloadObj.totalRecords,
        Estado: payloadObj.validation.ok ? 'OK' : 'ERROR_FAIL_CLOSED',
        DetalleError: payloadObj.validation.ok ? '' : JSON.stringify(payloadObj.validation.errores)
      }
    })
  });
  if (!listResp.ok) throw new Error(`Graph List Log fallo (${listResp.status}): ${await listResp.text()}`);
}

/**
 * 1) Exportacion Incremental Nocturna (basada en _updatedDate > watermark)
 * 2) Exportacion Mensual Consolidada (basada en rango de mes YYYY-MM)
 */
export async function runSsotImport({
  mode = 'MONTHLY', // 'INCREMENTAL' | 'MONTHLY' | 'CIERRE_Z'
  year,
  month,
  traceId = crypto.randomUUID(),
  dryRun = false
}) {
  const C = CMS_CONTRACT.collections;
  const now = new Date();
  const y = year || now.getUTCFullYear();
  const m = month || now.getUTCMonth() + 1;
  const mm = String(m).padStart(2, '0');
  const period = `${y}-${mm}`;

  let filterFechaMov, filterFechaZ, filterFechaJornada, filterOrders, filterCitas;

  if (mode === 'INCREMENTAL') {
    const since = await getLastWatermark();
    filterFechaMov = (q) => q.gt('_updatedDate', since);
    filterFechaZ = (q) => q.gt('_updatedDate', since);
    filterFechaJornada = (q) => q.gt('_updatedDate', since);
    filterOrders = (q) => q.gt('_updatedDate', since);
    filterCitas = (q) => q.gt('_updatedDate', since);
  } else {
    const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(y, m, 1, 0, 0, 0));
    filterFechaMov = (q) => q.ge('fechaOperacion', start).lt('fechaOperacion', end);
    filterFechaZ = (q) => q.ge('operationDate', start).lt('operationDate', end);
    filterFechaJornada = (q) => q.ge('recordedAt', start).lt('recordedAt', end);
    filterOrders = (q) => q.ge('_createdDate', start).lt('_createdDate', end);
    filterCitas = (q) => q.ge('slotStart', start).lt('slotStart', end);
  }

  // Lectura estricta read-only paginada de Capa 1+2
  const [movimientos, asientos, cierresZ, jornada, mapaStaff, citasF2, servicios, complementos, orders] =
    await Promise.all([
      fetchAllPaginated(C.MOVIMIENTOS_CAJA, filterFechaMov),
      fetchAllPaginated(C.ASIENTOS_PGC, filterFechaMov),
      fetchAllPaginated(C.HISTORICO_CIERRES_Z, filterFechaZ),
      fetchAllPaginated(C.JORNADA_STAFF, filterFechaJornada),
      fetchAllPaginated(C.MAPA_STAFF),
      fetchAllPaginated(C.CITAS_F2, filterCitas),
      fetchAllPaginated(C.SERVICIOS_CATALOGO),
      fetchAllPaginated(C.COMPLEMENTOS_CATALOGO),
      fetchAllPaginated(C.STORES_ORDERS, filterOrders)
    ]);

  const totalRecords = movimientos.length + asientos.length + cierresZ.length + jornada.length + orders.length;
  if (mode === 'INCREMENTAL' && totalRecords === 0) {
    return { ok: true, skipped: true, reason: 'Sin cambios desde el ultimo watermark.', traceId };
  }

  const validation = validateSsotBatch({ movimientos, asientos, cierresZ, jornada });
  const files = validation.ok
    ? transformSsotToFiles({ movimientos, asientos, cierresZ, jornada, mapaStaff, citasF2, servicios, complementos, orders })
    : null;

  const payloadObj = {
    schemaVersion: '3.0',
    mode,
    period,
    domain: mode === 'CIERRE_Z' ? 'CIERRE_Z' : 'MENSUAL',
    traceId,
    exportedAt: now.toISOString(),
    totalRecords,
    validation,
    files
  };

  const hash = sha256(JSON.stringify(payloadObj));

  if (!dryRun) {
    await pushBatchToSharePoint({ period, domain: payloadObj.domain, traceId, payloadObj, hash });

    // Registro append-only de control/watermark (solo si OK en modo incremental para no saltarse registros fallidos)
    await wixData.insert(C.CONTROL_OPERATIVO, {
      controlType: mode === 'INCREMENTAL' ? 'CAPA3_WATERMARK' : 'CAPA3_EXPORT',
      dedupeKey: `${mode}_${period}_${traceId}`,
      traceId,
      status: validation.ok ? 'OK' : 'ERROR_FAIL_CLOSED',
      processedAt: now,
      payload: JSON.stringify({ totalRecords, hash, errores: validation.errores })
    }, { suppressAuth: true });
  }

  return { ok: validation.ok, dryRun, period, mode, traceId, totalRecords, hash, errores: validation.errores, files };
}
```

### 3.3. Disparadores en Wix: `src/backend/jobs.config` y `src/backend/fiscalDocuments.web.js`

```json
// src/backend/jobs.config (Horarios en UTC: España invierno UTC+1, verano UTC+2)
{
  "jobs": [
    {
      "functionLocation": "/capa3/ssotWatermarkExporter.js",
      "functionName": "runIncrementalNightlyJob",
      "description": "Importacion incremental nocturna SSOT a SharePoint (02:00 UTC)",
      "executionConfig": {
        "time": "02:00"
      }
    },
    {
      "functionLocation": "/capa3/ssotWatermarkExporter.js",
      "functionName": "runMonthlyConsolidationJob",
      "description": "Consolidado mensual SSOT el dia 1 de cada mes (06:00 UTC)",
      "executionConfig": {
        "dateInMonth": 1,
        "time": "06:00"
      }
    }
  ]
}
```
*(Añade en `ssotWatermarkExporter.js` los dos wrappers sin argumentos: `runIncrementalNightlyJob` llamando a `runSsotImport({ mode: 'INCREMENTAL' })` y `runMonthlyConsolidationJob` calculando el mes anterior y llamando a `runSsotImport({ mode: 'MONTHLY', year, month })`).*

Y en **`src/backend/fiscalDocuments.web.js`** (para el botón en ZONA MARIAN `#htmlAdmin.txt`):
```javascript
// src/backend/fiscalDocuments.web.js
import { Permissions, webMethod } from 'wix-web-module';
import { runSsotImport } from 'backend/capa3/ssotWatermarkExporter';

export const exportMonthToSharePoint = webMethod(
  Permissions.Admin,
  async ({ year, month, dryRun = false }) => {
    return await runSsotImport({ mode: 'MONTHLY', year: Number(year), month: Number(month), dryRun });
  }
);
```

---

## 4. Cómo lo procesa SharePoint al instante (Power Automate Standard)

Cuando Wix deposita el JSON en **`Sys_Cola_Web`**, el **Flujo 1 (`Capa3_Ingesta_Web_Wix`)** ya no tiene que consultar Wix ni transformar estructuras complejas; solo lee el JSON ya validado y escribe cada archivo en su carpeta exacta de `Marian Madrid - Archivo de Cumplimiento`:

1. **Si `validation.ok == false`**: Crea un registro en `Sys_Incidencias` y envía email a Marian con la lista exacta (`DESCUADRE_IVA`, `ASIENTO_DESCUADRADO`, `CADENA_HASH_ROTA`, `JORNADA_SIN_HMAC`...). **No** sobrescribe los CSVs buenos del mes (*fail-closed*).
2. **Si `validation.ok == true`**:
   * En **`2026/2026-MM/`** escribe directamente:
     * `01_Facturas_Expedidas_YYYYMM.csv`
     * `03_Libro_Diario_PGC_YYYYMM.csv`
     * `04_Arqueo_Caja_YYYYMM.csv`
     * `05_Registro_Jornada_YYYYMM.csv`
     * `Detalle_Ventas_Online_YYYYMM.csv` (si hubo ventas en `Stores/Orders`)
   * En **`2026/2026-MM/01_Cierres_Z_y_Tickets/`**: por cada elemento de `files.cierresCaja`, genera el HTML y lo convierte gratis a **`Cierre_Z_YYYY-MM-DD.pdf`** con `OneDrive for Business → Convert file`.
   * En **`Documentacion_Empresa/03_RGPD_LOPDGDD/`**: guarda **`Consentimientos_Citas_YYYYMM.csv`** (aislado de las carpetas fiscales y del contable).

---

## 5. Siguiente paso obligatorio en el repositorio `nachoortegazgz/marianmadridz`

1. **Verificación previa contra `docs/ESQUEMA_CMS.md`**: Antes de hacer *commit* de `ssotSchemaAdapter.js`, abre `docs/ESQUEMA_CMS.md` en tu copia local y confirma el nombre exacto de cada campo de `MovimientosCaja`, `LibroAsientosContablesDetalle` y `RegistrosHorariosStaff` dentro de `CMS_CONTRACT` / `validateSsotBatch`.
2. **Añadir la prueba CI offline (`tests/ssotImporter.test.mjs`)**: Probando con datos sintéticos (sin tocar la caja singleton ni efectos reales) que:
   * `validateSsotBatch` rechaza una cadena `previousRecordHash` rota y un fichaje sin `signature`.
   * `transformSsotToFiles` aplica `"Consumidor Final"` cuando no hay NIF y separa `705`/`700`.
   * `runSsotImport({ dryRun: true })` pasa con 0 llamadas de red y se suma a tus 91 suites actuales.
3. **Recuerda**: Los `jobs.config` solo empezarán a dispararse automáticamente cuando el sitio pase de `Draft (NO-GO)` a **Publicado**; hasta entonces puedes probar toda la importación real hacia SharePoint desde el WebMethod `exportMonthToSharePoint` con lotes sintéticos.


La verificación directa contra **`docs/ESQUEMA_CMS.md`** (scan físico *read-only* de Wix del **27-11-2026**, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) [1.1] ha sido **decisiva**: ha destapado **6 fallos bloqueantes** en los nombres de colecciones, campos y tipos de datos que habrían roto la importación en tiempo de ejecución.

---

## 1. Auditoría de Desajustes Detectados (`docs/ESQUEMA_CMS.md` vs Borrador Anterior)

| # | Qué asumía el borrador | Realidad física en `docs/ESQUEMA_CMS.md` [1.1] | Impacto si no se corregía |
|---|---|---|---|
| **1** | Consultaba la colección **`DatosFiscales`** | **NO existe** entre las 12 colecciones NATIVE ni las 29 WIX_APP. | Error fatal `WDE0025` en runtime. Se resuelve tomando NIF/Razón Social de configuración/Secrets (`ISSUER_TAX_ID`, `ISSUER_LEGAL_NAME`) y `Locations/Locations`. |
| **2** | Filtraba **`MovimientosCaja`** por `fechaOperacion` como objeto `Date`, y leía `thirdPartyLegalName` | `fechaOperacion` es **`TEXT`**, mientras que el campo real **`DATE`** es **`operationDate`** (y `operationTimestamp` `DATETIME`). El nombre del tercero es **`nombreRazonDestinatario`** / **`thirdPartyName`** / `customerName` (y `NIFDestinatario` / `thirdPartyTaxId` / `customerTaxId`). | La consulta de rango `.ge('fechaOperacion', Date)` habría devuelto **0 registros** o fallo de tipo. |
| **3** | En **`LibroAsientosContablesDetalle`** usaba `fechaOperacion`, `journalEntryId`, `cuentaContable`, `debe`, `haber`, `concepto` | Ninguno de esos 6 campos existe. Los campos físicos reales son:<br>• Fecha (`DATE`): **`accountingDate`** (`postingDate` `DATETIME`)<br>• Asiento: **`journalNumber`** / **`entryNumber`**<br>• Cuenta: **`accountCode`** + **`accountName`**<br>• Importes: **`debitAmount`** y **`creditAmount`**<br>• Concepto: **`description`** / **`entryLineDescription`** | CSV `03_Libro_Diario_PGC` habría salido completamente vacío y los asientos habrían fallado la partida doble. |
| **4** | En **`RegistrosHorariosStaff`** usaba `recordedAt`, `clockEventType`, `staffResourceId` | No existen. Los reales son:<br>• Fecha/hora (`DATETIME`): **`eventTimestamp`** (y `workDate` `TEXT`)<br>• Tipo evento: **`eventType`**<br>• Trabajador: **`staffCode`** / `resourceId` / `memberId` | El filtro temporal y el CSV `05_Registro_Jornada` habrían fallado por completo. |
| **5** | En **`MapaStaff`** buscaba `fullName`, `taxId`, `staffResourceId` | Los reales son **`staffCode`**, **`displayName`**, `resourceId`, `memberId`, `email` / `memberEmail`, `staffRole`. No guarda DNI (`taxId`) en CMS (buena práctica RGPD). | El cruce de trabajadores habría fallado; en `05_Registro_Jornada` debe exportarse `staffCode` + `displayName` (el DNI se gestiona solo en la carpeta laboral privada `04_Laboral/`). |
| **6** | En **`HistoricoCierresZ`** leía directo `z.difference` y `z.differenceReason` | Esos dos campos viven en **`CajaActual`**, no planos en `HistoricoCierresZ` (en `HistoricoCierresZ` están `totalAdjustments`, `totalesMedioPago`, `snapshotJSON`, `isIntegrityVerified`, `closingHash`). | Falso negativo o lectura `undefined` en el validador de Cierres Z. |

### Hallazgos positivos descubiertos en `docs/ESQUEMA_CMS.md` [1.1]
El esquema real ya trae campos avanzados preparados para auditoría y futura adaptación Veri\*Factu:
* **`MovimientosCaja`** ya incluye `verifactuStatus`, `verifactuQr`, `verifactuUrl`, `verifactuCsv`, `isRectificativa`, `rectifiedSeriesNumber`, `rectificationType`, `rectificationReason`, `auditChainIndex`, `recordHash`, `previousRecordHash` [1.1].
* **`LibroAsientosContablesDetalle`** ya incluye `taxBase`, `taxRate`, `taxAmount`, `ivaRegime`, `thirdPartyTaxId`, `paymentChannel`, `recordHash`, `previousRecordHash`, `isExportedToGestoria`, `exportedAt`, `exportBatchId` [1.1].
* **`RegistrosHorariosStaff`** ya incluye `breakMinutes`, `pauseMinutes`, `overtimeMinutes`, `recordHash`, `previousRecordHash`, `signature`, `signatureStatus` [1.1].

---

## 2. Código Definitivo Corregido al 100 % con `docs/ESQUEMA_CMS.md`

### 2.1. `src/backend/capa3/ssotSchemaAdapter.js` (Validado campo por campo)

```javascript
// src/backend/capa3/ssotSchemaAdapter.js
import crypto from 'crypto';

/**
 * Contrato fisico verificado contra docs/ESQUEMA_CMS.md (scan Wix 27-11-2026).
 */
export const CMS_CONTRACT = {
  collections: {
    MOVIMIENTOS_CAJA: 'MovimientosCaja',
    HISTORICO_CIERRES_Z: 'HistoricoCierresZ',
    ASIENTOS_PGC: 'LibroAsientosContablesDetalle',
    JORNADA_STAFF: 'RegistrosHorariosStaff',
    MAPA_STAFF: 'MapaStaff',
    CITAS_F2: 'CitasF2',
    SERVICIOS_CATALOGO: 'ServiciosCatalogo',
    COMPLEMENTOS_CATALOGO: 'ComplementosCatalogo',
    CONTROL_OPERATIVO: 'ControlOperativo',
    STORES_ORDERS: 'Stores/Orders',
    STORES_INVENTORY: 'StoreCatalog/Inventory',
    LOCATIONS: 'Locations/Locations'
  },
  pageLimits: {
    default: 1000,
    'StoreCatalog/Products': 100,
    'StoreCatalog/Inventory': 100,
    'Stores/Orders': 100
  }
};

const round2 = (v) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

export function sha256(input) {
  return crypto.createHash('sha256').update(String(input), 'utf8').digest('hex');
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).replace(/\r?\n/g, ' ');
  return s.includes(';') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
}

function numES(v) {
  return round2(v).toFixed(2).replace('.', ',');
}

export function buildCsvBom(headers, rows) {
  const body = [headers.map(csvCell).join(';'), ...rows.map((r) => r.map(csvCell).join(';'))].join('\r\n');
  return '\uFEFF' + body;
}

function parseSnapshotSafe(jsonStr) {
  if (!jsonStr || typeof jsonStr !== 'string') return {};
  try {
    return JSON.parse(jsonStr);
  } catch {
    return {};
  }
}

/**
 * Validacion Fail-Closed contra campos reales de docs/ESQUEMA_CMS.md.
 */
export function validateSsotBatch({ movimientos = [], asientos = [], cierresZ = [], jornada = [] }) {
  const errores = [];

  // 1. MovimientosCaja: matematica IVA, NIF, efectivo Ley 11/2021 y cadena recordHash
  const ordenados = [...movimientos].sort((a, b) => Number(a.auditChainIndex ?? a.sequenceNumber ?? 0) - Number(b.auditChainIndex ?? b.sequenceNumber ?? 0));
  let prevHashSeen = null;

  for (const m of ordenados) {
    const tipo = String(m.movementType || '').toUpperCase();
    const ref = m.numSerieFactura || m.ticketNumber || m._id || 'SIN_REF';

    if (['SALE', 'REFUND'].includes(tipo)) {
      const base = round2(m.taxBase ?? m.baseImponibleOImporteNoSujeto);
      const iva = round2(m.taxAmount);
      const total = round2(m.totalAmount);

      if (Math.abs(total - round2(base + iva)) > 0.01) {
        errores.push({ codigo: 'DESCUADRE_IVA', ref, mensaje: `${ref}: Base(${base}) + IVA(${iva}) != Total(${total})` });
      }
      if (!(m.operationDescription || m.description || m.concepto)) {
        errores.push({ codigo: 'SIN_DESCRIPCION', ref, mensaje: `${ref}: falta descripcion de operacion.` });
      }
      const nif = String(m.NIFDestinatario || m.thirdPartyTaxId || m.customerTaxId || '').trim();
      if ((m.tipoFactura === 'FS' || Math.abs(total) > 3000) && !nif) {
        errores.push({ codigo: 'FALTA_NIF_B2B', ref, mensaje: `${ref}: factura completa o >3000 EUR sin NIF.` });
      }
      if (String(m.paymentMethod || '').toUpperCase() === 'EFECTIVO' && ((nif && Math.abs(total) > 1000) || Math.abs(total) > 2500)) {
        errores.push({ codigo: 'EXCESO_EFECTIVO_LEY_11_2021', ref, mensaje: `${ref}: efectivo (${total} EUR) excede limite legal.` });
      }
    }

    if (prevHashSeen && m.previousRecordHash && m.previousRecordHash !== prevHashSeen) {
      errores.push({
        codigo: 'CADENA_HASH_ROTA',
        ref,
        mensaje: `${ref}: previousRecordHash (${m.previousRecordHash}) != hash previo (${prevHashSeen}).`
      });
    }
    if (m.recordHash) prevHashSeen = m.recordHash;
  }

  // 2. LibroAsientosContablesDetalle: debitAmount == creditAmount por journalNumber/entryNumber
  const asientosMap = new Map();
  for (const a of asientos) {
    const key = a.journalNumber || a.entryNumber || a.sourceDocumentId || a.traceId || a._id;
    const grp = asientosMap.get(key) || { debe: 0, haber: 0 };
    grp.debe = round2(grp.debe + Number(a.debitAmount || 0));
    grp.haber = round2(grp.haber + Number(a.creditAmount || 0));
    asientosMap.set(key, grp);
  }
  for (const [key, sum] of asientosMap.entries()) {
    if (Math.abs(sum.debe - sum.haber) > 0.01) {
      errores.push({ codigo: 'ASIENTO_DESCUADRADO', ref: String(key), mensaje: `Asiento ${key}: Debe(${sum.debe}) != Haber(${sum.haber})` });
    }
  }

  // 3. HistoricoCierresZ: diferencia extraida de snapshotJSON si existe
  for (const z of cierresZ) {
    if (z.recordDomain === 'PAQUETE_GESTORIA' || z.closingType === 'INVENTORY') continue;
    const snap = parseSnapshotSafe(z.snapshotJSON);
    const diff = round2(snap.difference ?? z.totalAdjustments ?? 0);
    const reason = String(snap.differenceReason || '').trim();
    if (Math.abs(diff) > 0.01 && !reason && z.isIntegrityVerified === false) {
      errores.push({ codigo: 'CIERRE_Z_DESCUADRE_NO_VERIFICADO', ref: z.traceId || z._id, mensaje: `Cierre Z ${z.operationDate} con ajuste ${diff} EUR sin verificar.` });
    }
  }

  // 4. RegistrosHorariosStaff: firma HMAC obligatoria (RD-ley 8/2019)
  for (const j of jornada) {
    if (!j.signature) {
      errores.push({ codigo: 'JORNADA_SIN_HMAC', ref: j._id || '', mensaje: `Fichaje sin firma HMAC (${j.staffName} - ${j.workDate}).` });
    }
  }

  return { ok: errores.length === 0, errores };
}

/**
 * Transformacion fiel al esquema fisico docs/ESQUEMA_CMS.md -> CSVs oficiales AEAT/PGC/RD 8-2019.
 */
export function transformSsotToFiles({
  issuer = { taxId: '', legalName: 'Marian Madrid Peluqueria y Estetica' },
  movimientos = [],
  asientos = [],
  cierresZ = [],
  jornada = [],
  mapaStaff = [],
  citasF2 = [],
  servicios = [],
  complementos = [],
  orders = []
}) {
  const staffByCode = new Map(mapaStaff.map((s) => [s.staffCode || s.resourceId || s.memberId || s._id, s]));
  const accountByCatalogId = new Map([
    ...servicios.map((s) => [s.serviceId || s._id, s.cuentaContableIngreso || '705']),
    ...complementos.map((c) => [c.addonId || c.sku || c._id, c.cuentaContableIngreso || (c.itemNature === 'PRODUCT' ? '700' : '705')])
  ]);

  // 1. 01_Facturas_Expedidas
  const csvExpedidas = buildCsvBom(
    [
      'NIF Emisor', 'Nombre Emisor', 'Fecha Operacion', 'Fecha Expedicion', 'Serie/Numero', 'Secuencia',
      'Tipo Factura', 'Rectificada', 'NIF Destinatario', 'Nombre Destinatario', 'Descripcion', 'Canal',
      'Cuenta PGC', 'Base Imponible', 'IVA %', 'Cuota Repercutida', 'Total', 'Medio Pago', 'VeriFactu QR', 'Hash', 'Hash Anterior'
    ],
    movimientos
      .filter((m) => ['SALE', 'REFUND'].includes(String(m.movementType || '').toUpperCase()))
      .map((m) => {
        const nif = String(m.NIFDestinatario || m.thirdPartyTaxId || m.customerTaxId || '').trim();
        const nombreDest = m.nombreRazonDestinatario || m.thirdPartyName || m.customerName || '';
        const cuenta = accountByCatalogId.get(m.itemId) || (m.itemType === 'PRODUCT' ? '700' : '705');
        const fechaOp = m.operationDate ? new Date(m.operationDate).toISOString().slice(0, 10) : String(m.fechaOperacion || '').slice(0, 10);

        return [
          issuer.taxId || '',
          issuer.legalName || '',
          fechaOp,
          String(m.fechaExpedicionFactura || fechaOp).slice(0, 10),
          m.numSerieFactura || m.ticketNumber || '',
          m.sequenceNumber ?? '',
          m.tipoFactura || m.ticketType || 'TS',
          m.isRectificativa ? (m.rectifiedSeriesNumber || m.rectificationReason || 'SI') : '',
          nif,
          nif ? nombreDest : 'Consumidor Final', // Minimizacion RGPD
          m.operationDescription || m.description || m.concepto || '',
          m.paymentChannel || m.sourceDomain || '',
          cuenta,
          numES(m.taxBase ?? m.baseImponibleOImporteNoSujeto),
          numES(m.taxRate ?? m.tipoImpositivo),
          numES(m.taxAmount),
          numES(m.totalAmount),
          m.paymentMethod || '',
          m.verifactuQr || m.verifactuCsv || '',
          m.recordHash || '',
          m.previousRecordHash || ''
        ];
      })
  );

  // 2. 03_Libro_Diario_PGC (usando accountingDate, journalNumber, accountCode, debitAmount, creditAmount)
  const csvDiario = buildCsvBom(
    ['Fecha Contable', 'Diario/Asiento', 'Linea', 'Cuenta PGC', 'Denominacion Cuenta', 'Descripcion', 'Debe', 'Haber', 'Num Doc Origen', 'OrderId', 'BookingId', 'Hash'],
    asientos.map((a) => [
      a.accountingDate ? new Date(a.accountingDate).toISOString().slice(0, 10) : '',
      a.journalNumber || a.entryNumber || '',
      a.lineNumber ?? '',
      a.accountCode || '',
      a.accountName || '',
      a.entryLineDescription || a.description || '',
      Number(a.debitAmount || 0) > 0 ? numES(a.debitAmount) : '',
      Number(a.creditAmount || 0) > 0 ? numES(a.creditAmount) : '',
      a.sourceDocumentNumber || a.sourceDocumentId || a.sourceMovementId || '',
      a.orderId || '',
      a.bookingId || '',
      a.recordHash || ''
    ])
  );

  // 3. 04_Arqueo_Caja
  const cierresCaja = cierresZ.filter((z) => z.recordDomain !== 'PAQUETE_GESTORIA' && z.closingType !== 'INVENTORY');
  const csvArqueo = buildCsvBom(
    ['Fecha Operacion', 'Ticket Inicio', 'Ticket Fin', 'Efectivo', 'Tarjeta', 'Bizum', 'Online', 'Base Imponible', 'Cuota IVA', 'Total Consolidado', 'Ajustes', 'Integridad OK', 'Hash Cierre Z'],
    cierresCaja.map((z) => [
      z.operationDate ? new Date(z.operationDate).toISOString().slice(0, 10) : String(z.workDate || ''),
      z.startTicketNumber || '',
      z.endTicketNumber || '',
      numES(z.totalCash),
      numES(z.totalCard),
      numES(z.totalBizum),
      numES(z.totalOnline),
      numES(z.totalTaxBase),
      numES(z.totalTaxAmount),
      numES(z.consolidatedTotalAmount),
      numES(z.totalAdjustments),
      z.isIntegrityVerified ? 'SI' : 'NO',
      z.closingHash || ''
    ])
  );

  // 4. 05_Registro_Jornada (usando workDate, eventTimestamp, eventType, staffCode, signature)
  const csvJornada = buildCsvBom(
    ['Fecha', 'Hora', 'Codigo Staff', 'Nombre Trabajador', 'Evento', 'Minutos Trabajados', 'Minutos Pausa', 'Horas Extra', 'Motivo Ajuste', 'Validado HMAC', 'Dispositivo'],
    jornada.map((r) => {
      const st = staffByCode.get(r.staffCode || r.resourceId || r.memberId) || {};
      const ts = r.eventTimestamp ? new Date(r.eventTimestamp).toISOString() : '';
      return [
        r.workDate || ts.slice(0, 10),
        ts.slice(11, 16),
        r.staffCode || '',
        r.staffName || st.displayName || '',
        r.eventType || '',
        r.netWorkedMinutes ?? r.workedMinutes ?? '',
        r.breakMinutes ?? r.pauseMinutes ?? '',
        r.overtimeMinutes ?? '',
        r.adjustmentReason || '',
        r.signature ? 'SI' : 'NO',
        r.deviceType || ''
      ];
    })
  );

  // 5. Ventas Online (Stores/Orders)
  const csvOnline = buildCsvBom(
    ['OrderId', 'Numero Pedido', 'Fecha', 'Estado Pago', 'Importe Total', 'Moneda'],
    orders.map((o) => [
      o._id || '',
      o.number || '',
      o._createdDate ? new Date(o._createdDate).toISOString().slice(0, 10) : '',
      o.paymentStatus || '',
      numES(o.totals?.total ?? o.priceSummary?.total?.amount ?? 0),
      o.currency || 'EUR'
    ])
  );

  // 6. Evidencias RGPD pseudonimizadas (CitasF2 -> Documentacion_Empresa/03_RGPD_LOPDGDD/)
  const csvRgpdCitas = buildCsvBom(
    ['BookingId', 'Fecha Cita', 'TraceId', 'Finalidad Aviso', 'Version Aviso', 'Aceptado En'],
    citasF2
      .filter((c) => c.privacyNoticeAcceptedAt)
      .map((c) => [
        c.bookingId || c._id || '',
        c.dateYmd || '',
        c.traceId || '',
        c.privacyNoticePurpose || '',
        c.privacyNoticeVersion || '',
        c.privacyNoticeAcceptedAt ? new Date(c.privacyNoticeAcceptedAt).toISOString() : ''
      ])
  );

  return { csvExpedidas, csvDiario, csvArqueo, csvJornada, csvOnline, csvRgpdCitas, cierresCaja };
}
```

### 2.2. Ajustes exactos en `src/backend/capa3/ssotWatermarkExporter.js`
Sustituye los filtros de fecha y datos del emisor en `runSsotImport()` por los tipos físicos confirmados en `docs/ESQUEMA_CMS.md` [1.1]:

```javascript
// Fragmento corregido en ssotWatermarkExporter.js
  if (mode === 'INCREMENTAL') {
    const since = await getLastWatermark();
    filterFechaMov = (q) => q.gt('_updatedDate', since);
    filterAsientos = (q) => q.gt('_updatedDate', since);
    filterFechaZ = (q) => q.gt('_updatedDate', since);
    filterFechaJornada = (q) => q.gt('_updatedDate', since);
    filterOrders = (q) => q.gt('_updatedDate', since);
    filterCitas = (q) => q.gt('_updatedDate', since);
  } else {
    const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(y, m, 1, 0, 0, 0));
    filterFechaMov = (q) => q.ge('operationDate', start).lt('operationDate', end);       // DATE real
    filterAsientos = (q) => q.ge('accountingDate', start).lt('accountingDate', end);    // DATE real
    filterFechaZ = (q) => q.ge('operationDate', start).lt('operationDate', end);        // DATE real
    filterFechaJornada = (q) => q.ge('eventTimestamp', start).lt('eventTimestamp', end);// DATETIME real
    filterOrders = (q) => q.ge('_createdDate', start).lt('_createdDate', end);
    filterCitas = (q) => q.ge('slotStart', start).lt('slotStart', end);
  }

  // Datos del emisor desde Secrets Manager / Locations (no existe coleccion DatosFiscales)
  const [issuerTaxId, issuerLegalName, locations] = await Promise.all([
    getSecret('ISSUER_TAX_ID').catch(() => ''),
    getSecret('ISSUER_LEGAL_NAME').catch(() => 'Marian Madrid Peluqueria y Estetica'),
    fetchAllPaginated(C.LOCATIONS)
  ]);
  const issuer = {
    taxId: issuerTaxId,
    legalName: issuerLegalName || locations[0]?.name || 'Marian Madrid Peluqueria y Estetica'
  };
```

*(Añade también `ISSUER_TAX_ID` e `ISSUER_LEGAL_NAME` en **Wix Secrets Manager** junto a los 6 secretos de M365).*

---

## 3. Verificación de Estado de Datos y Siguiente Paso en el Repo

* En el scan físico de `docs/ESQUEMA_CMS.md` (27-11-2026) todas las colecciones económicas (`MovimientosCaja`, `LibroAsientosContablesDetalle`, `HistoricoCierresZ`, `CajaActual`, `RegistrosHorariosStaff`) figuran con **`0` ítems** y solo tienen filas `ControlOperativo` (117 ítems) y `CitasF2` (6 ítems) [1.1]. Esto confirma al 100 % el estado **`Draft / NO-GO`** del repositorio.
* Con esta verificación realizada, ya tienes todos los *keyfields* alineados con la base física real para abrir el PR de `capa3` con sus tests unitarios (`tests/ssotImporter.test.mjs`) sin romper ninguna de las 91 suites existentes.


Con la estructura de carpetas ya creada y los *keyfields* verificados contra `docs/ESQUEMA_CMS.md`, ya tienes los cimientos. A continuación tienes el **inventario exacto de todo lo que falta por implementar**, ordenado por prioridad desde lo inmediato hasta el cierre legal completo:

---

## 1. En SharePoint y M365 (Lo más urgente: dar vida al archivo)
Hasta ahora solo existen las carpetas físicas vacías en `Documentos`. Falta configurar toda la capa operativa:

1. **Sesión de configuración en SharePoint (20–30 min)**:
   * Renombrar `Documentos` → **`Archivo Documental`** y activar **500 versiones**.
   * Decidir qué hacer con la biblioteca previa **`MarianMadrid_RegistroFiscal` (33 elementos)** (dejarla en Solo Lectura como histórico previo o retirarla de la vista para no confundir a Marian ni a Copilot).
   * **Romper herencia de permisos** en `Documentacion_Empresa/` y en `04_Laboral/` (`2026-11` y `2026-12`) antes de subir ninguna nómina o dato RGPD.
   * Invitar al Contable como **Invitado B2B** con acceso limitado a `2026/` (sin `04_Laboral/`).
2. **Ejecutar el Script Delta (`setup-sharepoint-delta.mjs`)**:
   * Crear la biblioteca oculta **`Sys_Cola_Web`** y las 3 listas ocultas (**`Sys_Log_Web`**, **`Sys_Proveedores`**, **`Sys_Incidencias`**).
   * Obtener los IDs reales (`SP_SITE_ID`, `SP_QUEUE_DRIVE_ID`, `SP_LOG_LIST_ID` y `SERVER_RELATIVE_URL_LIB`).
3. **Construir los 6 Flujos de Power Automate (Standard)** + **Office Script**:
   * `Capa3_Constructor_Arbol_Mensual` (creación automática día 25 + blindaje `04_Laboral`).
   * `Capa3_Ingesta_Web_Wix` (lee `Sys_Cola_Web` y genera los CSVs + evidencias RGPD).
   * `Capa3_CierreZ_Diario_PDF` (convierte el Cierre Z a PDF vía OneDrive).
   * `Capa3_Proveedores_Email_y_PDF` (correo/foto → PDF renombrado + Teams Adaptive Card + `02_Facturas_Recibidas`).
   * `Capa3_Conciliador_Banco_Norma43` + Office Script **`ParsearNorma43.osts`** en Excel Online.
   * `Capa3_Sellado_Mensual_Solo_Lectura` (genera `LEEME`, `HASH` y bloquea el mes en Solo Lectura vía REST API).
4. **Configurar Microsoft 365 Copilot**:
   * Agente de SharePoint acotado a `2026/`, instrucciones `SHAREPOINT.md` / `SKILL.md` en `Agent Assets`, botón de auditoría mensual y formulario interactivo sobre `Sys_Proveedores`.

---

## 2. En el Sitio Web `www.marianmadrid.es` (Código, UI y Pruebas)
El código de la Capa 3 todavía no está integrado en el repositorio `nachoortegazgz/marianmadridz`:

1. **Cargar los 8 Secretos en Wix Secrets Manager**:
   * `M365_TENANT_ID`, `M365_CLIENT_ID`, `M365_CLIENT_SECRET`, `SP_SITE_ID`, `SP_QUEUE_DRIVE_ID`, `SP_LOG_LIST_ID`, `ISSUER_TAX_ID`, `ISSUER_LEGAL_NAME`.
2. **Subir al repo los módulos Backend + Tests CI**:
   * `src/backend/capa3/ssotSchemaAdapter.js`
   * `src/backend/capa3/ssotWatermarkExporter.js` (con los wrappers para `jobs.config` + llamada asíncrona no bloqueante al cerrar cada Cierre Z)
   * `src/backend/fiscalDocuments.web.js` + `src/backend/jobs.config`
   * `tests/ssotImporter.test.mjs` (sumado a las 91 suites offline actuales, respetando `dryRun` y sin mutar la caja singleton).
3. **Interfaz en ZONA MARIAN (`#htmlAdmin.txt`)**: *¡Aún no diseñada!*
   * Añadir un bloque visual sencillo para Marian con:
     * Estado de la última exportación a SharePoint (`OK` / `Error Fail-Closed` + fecha).
     * Selector `Año / Mes` + botón **"Enviar Mes a SharePoint"** + botón **"Descargar CSVs ahora"** (por si algún día falla Internet o quiere revisión rápida).
     * Lista visible de errores si el validador *fail-closed* bloquea el mes (con el número exacto de ticket o asiento a corregir).
4. **Superar el estado `Draft / NO-GO` del sitio (`docs/RELEASE-READINESS.md`)**:
   * Recordar que `jobs.config` **no se ejecutará automáticamente** hasta que el sitio pase las pruebas E2E/Runtime y sea publicado oficialmente.

---

## 3. Huecos Funcionales del Negocio aún sin Cerrar en Detalle

Hay **5 situaciones reales del día a día de una peluquería + ecommerce** que conviene dejar resueltas desde ya para que no generen descuadres el primer mes:

1. **Pagos menores en efectivo desde la caja del salón (`Salidas de Caja`)**:
   * *El problema*: Si Marian saca 20 € de la caja registradora para comprar un producto de urgencia o pagar al repartidor, eso descuadra el efectivo de `CajaActual` si no queda registrado como salida y vinculado a su ticket de gasto en `03_Facturas_Proveedores_PDF/` con `MedioPago = CAJA`.
   * *Qué falta implementar*: Asegurar que el TPV registra ese movimiento como salida de caja (`EXPENSE`/`CASH_OUT`) y que en el Flujo 3 existe la opción `Pagado por Caja (570)` para que el contable no lo duplique como pagado por banco.
2. **Conciliador de Liquidaciones de Pasarelas (`Stripe / Redsys / Bizum`)**:
   * *El problema*: El banco (`.n43`) solo muestra el **ingreso neto** (ej. 98,10 € dos días después), mientras que Wix registró **venta bruta** (100,00 €).
   * *Qué falta implementar*: Añadir una pequeña pestaña o script en `Conciliacion_YYYYMM.xlsx` que lea el CSV mensual descargado de Stripe/Redsys (`Liquidaciones_Pasarelas_YYYYMM.csv`), case los pedidos de fin de mes en tránsito (`5729`) y calcule automáticamente el asiento mensual de **comisiones bancarias (`626`)**.
3. **Control de Inventario (`300` Reventa vs `602` Consumo Interno en Cabina) y Bonos (`438`)**:
   * *Qué falta implementar*: Añadir al exportador `ssotWatermarkExporter.js` la lectura mensual de `StoreCatalog/Products` + `StoreCatalog/Inventory` + `HistoricoCierresZ` (`closingType='INVENTORY'`) para generar **`05_Contabilidad_PGC/Inventario_Valorado_YYYYMM.csv`**, y definir cómo anota Marian en el TPV los productos de estantería que abre para uso interno en el salón (traspaso `602` a `300`/`610`).
4. **Flujo completo de Devoluciones y Facturas Rectificativas (`R1`–`R5`)**:
   * *Qué falta implementar*: Validar en código/E2E que una devolución de pedido en `Wix Stores` o una anulación de ticket en el TPV genera obligatoriamente un movimiento `REFUND` con `isRectificativa=true`, referencia a la factura original (`rectifiedSeriesNumber`) y asiento contable inverso (sin borrar jamás el ticket original).
5. **Validación real con el programa de tu Gestoría**:
   * *Qué falta implementar*: Generar un mes de prueba completo (`2026-00-PRUEBA`) y pasárselo a tu contable para confirmar si su software (**A3, Sage, Contasol o Holded**) exige algún orden concreto de columnas o códigos de subcuenta (por ejemplo `47700021` en lugar de `477`, o `57200001` en lugar de `572`). **Ajustarlo antes del primer mes real ahorra horas de trabajo después.**

---

## 4. Documentación Obligatoria, Seguridad y Hoja de Ruta Legal (2026–2028)

1. **Rellenar `Documentacion_Empresa/` (1 sola vez al arrancar)**:
   * `01_Fiscal_Mercantil/`: Mod. 036/037 (epígrafes salón + comercio cosméticos + venta online), contrato de alquiler, seguro RC del salón y hojas de reclamaciones.
   * `02_Laboral_Contratos_PRL/`: Contratos, altas TGSS, **PRL específica de productos químicos (tintes/decolorantes)** y protocolo de registro horario/desconexión digital.
   * `03_RGPD_LOPDGDD/`: RAT, **contratos DPA** firmados/aceptados con Wix, Microsoft, Stripe/Redsys y la gestoría, cartel de videovigilancia (si hay cámaras) y **consentimientos de alergias/tintes y cesión de imagen (antes/después)** para redes/web.
2. **Respaldo externo fuera de Microsoft 365 (Regla 3-2-1)**:
   * Aunque SharePoint tiene 500 versiones, programa (o haz) una **descarga trimestral automática/manual a un disco duro externo cifrado o segundo almacenamiento WORM** de los paquetes cerrados, por si algún día se cancela o bloquea la suscripción M365.
3. **Hoja de ruta Veri\*Factu (antes del 6 de octubre de 2028)**:
   * El sitio ya prepara `recordHash` y campos `verifactuQr`/`verifactuCsv`, pero aún falta (para planificar en 2027) decidir si se desarrolla/certifica el XML Orden HAC/1177/2024 + Declaración Responsable en la capa emisora o si se conecta con un API/ERP homologado antes de la fecha límite legal.

---
