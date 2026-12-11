# Informe de ejecución — AEAT / VERI*FACTU y Capa 3 SharePoint

**Fecha de corte:** 2026-12-09  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama de integración:** `aeat-mainline-integration-20261209`  
**PR activa:** [#1052 — integrar AEAT sobre mainline actual](https://github.com/nachoortegazgz/marianmadridz/pull/1052)  
**PR experimental sustituida:** [#1051 — cerrada sin merge](https://github.com/nachoortegazgz/marianmadridz/pull/1051)

## 1. Resumen ejecutivo

| Área | Estado | Evidencia |
|---|---|---|
| Permiso Graph de aplicación | SUCCESS | `Sites.Selected` verificado en Entra |
| Grant del sitio SharePoint | SUCCESS | grant de aplicación `write` verificado para el sitio objetivo |
| Integración AEAT sobre base actual | SUCCESS CI | PR #1052, rama basada en HEAD actual de `main` |
| Contratos backend AEAT | SUCCESS | 135 suites / 1.174 pruebas / 0 fallos |
| XSD/WSDL AEAT | SUCCESS | 6 XSD compilados offline; bundle fijado verificado |
| Fixtures sintéticos | SUCCESS | fixtures de alta/anulación/remisión contrastados con esquemas |
| Secret scanning | SUCCESS | Gitleaks sin hallazgos |
| Wix Runtime app-only | PENDING | no ejecutado desde el Runtime del sitio |
| Entrega SharePoint + read-back SHA-256 | PENDING | no existe prueba E2E desde Wix |
| Firma XAdES operativa | PENDING | adaptador externo aún sin endpoint/credencial/certificado verificados |
| QR impreso y legible | PENDING | no hay prueba de impresión física |
| Transporte / respuesta real AEAT | PENDING | no se ha enviado nada a AEAT |
| Activación fiscal / producción | NO-GO | modalidad y datos fiscales sin aprobación documentada |

**Resultado:** se ha completado la integración de código en una rama limpia y han pasado los controles CI ejecutados en esa rama. No se ha completado la integración operativa Wix→SharePoint ni el ciclo fiscal AEAT de extremo a extremo. No declarar cumplimiento regulatorio total ni certificación.

## 2. Integración GitHub y CI

La rama experimental anterior estaba divergida de `main` (120 commits por delante y 93 por detrás en la última comparación). Para evitar importar cambios ajenos, se creó la rama `aeat-mainline-integration-20261209` desde el HEAD actual de `main` y se trasladaron selectivamente los módulos AEAT, pruebas, fixtures y documentación.

Última comparación registrada:
- Base `main`: `07334b51afaaed6939841dea4c102b101423526f`
- Rama: basada en el HEAD actual de `main` y sin commits por detrás.
- PR #1052: Draft, abierta, sin merge.
- PR #1051: cerrada sin merge, sustituida por #1052.

Ejecuciones de PR #1052 sobre la nueva base:
- [Backend offline quality gates — run 48201085980](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201085980): **SUCCESS**.
  - 135 suites / 1.174 pruebas / 0 fallos.
  - Layer 1, Layer 2 y suite offline completa: SUCCESS.
  - Verificadores SDK Wix Cart, Transactions y TPV: SUCCESS.
  - ESLint: SUCCESS.
  - Auditoría npm y carga de informe: SKIPPED en este run; no se debe describir como auditoría de dependencias completada.
- [AEAT XML generation and XSD integration — run 48201085981](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201085981): **SUCCESS**.
- Revalidación AEAT del HEAD documental posterior — [run 48201492886](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201492886): **SUCCESS**.
  - Contratos backend: SUCCESS.
  - Bundle XSD/WSDL fijado: SUCCESS.
  - Seis XSD compilados offline: `SuministroInformacion.xsd`, `SuministroLR.xsd`, `RespuestaSuministro.xsd`, `ConsultaLR.xsd`, `RespuestaConsultaLR.xsd`, `EventosSIF.xsd`.
  - Fixtures sintéticos: SUCCESS.
  - SHA-256 del bundle: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
  - Resolución de esquemas de red bloqueada; DTD y entidades desactivados.
- [Gitleaks full-history scan — run 48201085993](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201085993): **SUCCESS**.

El workflow AEAT se ajustó para ejecutar también en esta rama de integración y para que los cambios en el propio workflow activen la validación. Los checks anteriores corresponden a esta rama limpia, no a la rama experimental. El código funcional validado no ha cambiado desde el commit `a67eae8408e1bb50661da4d538de6ad23935376d`; los commits posteriores solo ajustan documentación y disparadores de CI. La revalidación AEAT posterior a esos cambios terminó en **SUCCESS**: [run 48201492886](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201492886).

## 3. Cambios integrados en la rama limpia

- Serializadores AEAT XML y eventos.
- Adaptador de snapshots y Outbox AEAT.
- Cliente XAdES aislado; claves privadas y certificados no se guardan en Wix.
- Contratos backend de XML, eventos, Outbox, política, snapshots y XAdES.
- Allowlist específica para eventos y payloads AEAT en `dataAccessPolicy.js`, conservando la allowlist Capa 3.
- Nombres de secretos XAdES separados del signer legacy.
- Fixtures sintéticos, manifest y generador QA.
- Workflow de validación contra el bundle oficial XSD/WSDL fijado.
- Actualización del estado rector y del documento de compatibilidad Velo.

La corrección del Outbox usa `sourceItemId` como identificador genérico del origen; `sourceMovementId` permanece opcional y no se inventa un movimiento de facturación para eventos de sistema.

## 4. SharePoint / Microsoft Graph

Aplicación:
- `wix-marianmadrid-capa3-sync`
- Client ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`
- Permiso Application de Graph: `Sites.Selected`.

Sitio:
- `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.

La consulta de asignaciones de rol de aplicación devolvió el permiso `Sites.Selected`. La consulta de permisos del sitio devolvió un grant para la app con el rol único `write`. El grant ya existía; no se duplicó ni se añadieron permisos globales `Sites.ReadWrite.All` o `Sites.FullControl.All` a la app Wix. Revalidación administrativa de solo lectura el 2026-12-09: ambos GET devolvieron HTTP 200; una asignación de rol a Microsoft Graph y un grant `write` para el Client ID indicado en el sitio objetivo. No se modificaron permisos.

Esto verifica la configuración de permisos, no la autenticación efectiva del backend Wix. No se ha obtenido un token app-only desde Wix ni se ha probado el acceso al drive `MarianMadrid_RegistroFiscal` desde el Runtime.

## 5. Estado Wix

La consulta de contexto devolvió:
- Sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Velo habilitado.
- Estado **Draft**.
- Wix Classic Editor.

Los cinco nombres de secretos Graph estaban presentes en la inspección previa de metadatos. Sus valores no se leyeron y no se ha acreditado que el secreto guardado en Wix coincida con el secreto activo de Entra. No se ha desplegado ni publicado código en Wix como parte de esta ejecución.

El adaptador SharePoint del repositorio contempla token client-credentials, validación de sitio/biblioteca, rutas permitidas, carga sin sobrescritura, read-back y SHA-256. Pero el código en GitHub no demuestra que esa ruta esté desplegada o ejecutándose en Wix.

## 6. Revisión normativa y decisión de modalidad

La FAQ oficial de AEAT, actualizada el 27-11-2026, distingue dos modalidades:
- **VERI*FACTU:** la remisión inmediata autenticada con certificado cualificado permite prescindir de la firma electrónica explícita de los registros y del registro de eventos obligatorio.
- **NO VERI*FACTU:** exige firma XAdES Enveloped Signature de los registros de facturación y de evento, y el registro de eventos correspondiente.

Por tanto, no debe implementarse ni activarse XAdES como requisito universal sin decidir primero la modalidad. El código de la rama contempla NO VERI*FACTU y una frontera de firma externa, pero el cliente XAdES está limitado a entorno de pruebas externo y no demuestra firma real.

Fuentes oficiales:
- [AEAT — FAQ Firma](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/firma.html)
- [AEAT — FAQ Registro de eventos](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/caracteristicas-requisitos-sif-registro-eventos_.html)
- [AEAT — Información técnica y esquemas](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica/esquemas.html)

## 7. Lista de tareas y aceptación

### Completadas
- [x] Confirmar `Sites.Selected` en la app Wix.
- [x] Confirmar grant `write` limitado al sitio SharePoint objetivo.
- [x] Corregir serialización de contadores XML de eventos 03/05.
- [x] Corregir vínculo genérico del Outbox para eventos de sistema.
- [x] Añadir allowlists AEAT sin abrir payloads Capa 3.
- [x] Transplantar módulos AEAT sobre el HEAD actual de `main`.
- [x] Validar 135 suites / 1.174 pruebas.
- [x] Validar seis XSD y fixtures sintéticos.
- [x] Ejecutar Gitleaks con resultado SUCCESS.
- [x] Documentar límites y estado actual.

### Pendientes para cerrar integración técnica
- [ ] Obtener checks verdes adicionales si se actualiza la rama; revisar PR #1052 y diff antes de marcar ready.
- [ ] Probar adquisición de token app-only desde Wix Backend sin exponer secretos.
- [ ] Verificar que el drive ID pertenece al sitio y a la biblioteca esperados desde el Runtime.
- [ ] Ejecutar un paquete sintético exclusivamente en `_QA_SINTETICO/`.
- [ ] Releer bytes y comparar SHA-256.
- [ ] Confirmar `C3_PACKAGE_VERIFIED` en Wix `RegistroIntegracion`.
- [ ] Verificar que fallos Graph/SharePoint no bloquean caja, reservas ni facturación.

### Pendientes fiscales antes de producción
- [ ] Confirmar con gestoría obligado tributario, NIF, razón social, régimen y aplicabilidad normativa.
- [ ] Aprobar formalmente modalidad VERI*FACTU o NO VERI*FACTU.
- [ ] Si NO VERI*FACTU: integrar firma XAdES real, certificado, política y validación criptográfica, además del registro de eventos completo.
- [ ] Si VERI*FACTU: cerrar remisión inmediata autenticada, gestión de respuesta/reintentos y controles de disponibilidad.
- [ ] Completar QR gráfico, composición en factura, impresión y lectura física.
- [ ] Validar algoritmo hash y encadenamiento directamente contra vectores oficiales, integrado con los writers sin recalcular históricos.
- [ ] Completar mapping de validaciones/errores AEAT y correlación de respuestas.
- [ ] Ejecutar pruebas de transporte en portal externo AEAT y verificar respuestas; no enviar facturas reales.
- [ ] Revisar declaración responsable y expediente de conformidad del productor del SIF.

## 8. Decisión de despliegue

**NO-GO producción.** No publicar Wix, no activar cron, no exportar datos reales ni enviar registros reales a AEAT hasta:
1. PR #1052 revisada y fusionada tras los controles de integración;
2. prueba E2E sintética Wix→SharePoint verificada;
3. modalidad y datos fiscales aprobados;
4. pruebas externas AEAT y firma/QR correspondientes superadas;
5. validación final de gestoría.

**Conclusión:** el hito de integración de código AEAT en la base actual y los controles CI está completado con SUCCESS. El hito de permisos Capa 3 está verificado. La ejecución operativa en Wix y la conformidad fiscal externa permanecen pendientes; por ello, el proyecto queda en estado técnico avanzado pero no habilitado para producción.


## 9. Actualización normativa y alcance — 2026-12-11

### 9.1 Cambio de calendario SIF / VERI*FACTU

La redacción anterior de este informe que mencionaba los hitos de 1 de enero de 2027 y 1 de julio de 2027 queda superada por el Real Decreto-ley 43/2026, de 24 de noviembre, publicado el 25-11-2026 y en vigor desde el 26-11-2026. Su disposición final primera modifica la disposición final cuarta del RD 1007/2023 y vincula la adaptación de los obligados del artículo 3.1 al plazo de la letra b) de la disposición final cuarta del RD 238/2026.

La Orden HAC/1028/2026 fue publicada el 05-10-2026 y entró en vigor el 06-10-2026. La letra b) del RD 238/2026 establece un plazo de 24 meses desde la entrada en vigor de dicha Orden para el resto de empresarios y profesionales. El calendario resultante para la adaptación SIF del artículo 3.1 queda, por tanto, vinculado al **06-10-2028**, sujeto a confirmar el ámbito subjetivo y posibles regímenes/exclusiones aplicables al obligado concreto con su asesoría.

Fuentes oficiales:
- https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-24701
- https://www.boe.es/buscar/act.php?id=BOE-A-2026-7295
- https://www.boe.es/buscar/pdf/2026/BOE-A-2026-20587-consolidado.pdf

### 9.2 Línea separada: factura electrónica B2B (Crea y Crece)

No confundir el cumplimiento SIF/VERI*FACTU con la obligación de factura electrónica entre empresarios y profesionales regulada por RD 238/2026 y Orden HAC/1028/2026. Es un flujo distinto y requiere un backlog propio:

- Modelo semántico EN 16931 y sintaxis UBL para la solución pública.
- Emisión/interconexión por la solución pública o plataformas privadas.
- En su caso, remisión simultánea de copia electrónica fiel UBL a la solución pública.
- Recepción/recuperación de facturas y gestión de estados.
- Comunicación de rechazo y pago efectivo completo conforme al régimen aplicable.
- Identificación única de factura, acuses, errores, subsanación, reintentos y trazabilidad.

La Orden HAC/1028/2026 inicia el cómputo de los plazos del RD 238/2026 desde su entrada en vigor (06-10-2026): 12 meses para empresas con volumen de operaciones superior a 8 millones de euros y 24 meses para el resto, de acuerdo con la disposición final cuarta del RD 238/2026. Este calendario B2B es independiente del calendario SIF modificado por RDL 43/2026.

Los seis XSD/WSDL fijados en este repositorio son los artefactos del flujo SIF/VERI*FACTU; no acreditan validación UBL/EN16931 de factura electrónica B2B.

### 9.3 Estado de evidencia

A 2026-12-11, el HEAD de PR #1052 (`a63760e2c22914f5f9bf360cd76293f420e09379`) tiene SUCCESS en:
- Backend offline quality gates: run 48647654950.
- AEAT XML/XSD integration: run 48647655044.
- Secret scanning / Gitleaks: run 48647654944.

En los quality gates, la auditoría npm y la subida de su informe figuran como SKIPPED. Estos resultados no prueban ejecución Wix Runtime, conexión app-only Graph, remisión AEAT, firma real, aceptación externa ni conformidad fiscal.

El estado de producción continúa **NO-GO**. No publicar, activar cron, exportar datos reales ni enviar registros reales a AEAT por efecto de esta actualización documental.
