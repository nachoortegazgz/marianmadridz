# Consolidación vigente de código, decisiones y backlog — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base verificada:** `main`  
**HEAD inspeccionado:** `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`  
**Commit:** `docs: refresh STATE-NOW after frontend production cleanup`  
**Alcance:** revalidación GitHub, código integrado, componentes HTML, decisiones de negocio, PR/issues y deuda demostrable.  
**No ejecutado:** Wix Runtime/E2E, publicación, escrituras CMS, pagos, SharePoint/Graph, jobs ni cambios de permisos.

## 1. Baseline Git y CI comprobado

- `main` apunta a `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`.
- En el SHA funcional anterior `b86aa43`: Wix platform guards SUCCESS (`52483828438`), Documentation quality SUCCESS (`52483828265`) y Backend offline quality gates SUCCESS (`52483828257`). En el HEAD documental `783d076`, Backend quality gates IN_PROGRESS (`52484281149`) y Markdown local links SUCCESS (`52484281172`).
- PR #2205 (retirada de objetos `__test__`), PR #2206 (retirada de `LOCAL_FIXTURE` runtime AEAT), PR #2211 (gobierno development-first) y PR #2213 (retirada de depuración local frontend) están integradas en main.
- API de ramas: `main.protected=false`; no se ha cambiado protección ni reglas de rama.
- Hay dos PR abiertas: #2176 y #2218. #2218 es documental, basada en `783d076`, Documentation quality SUCCESS, pero está un commit detrás de `main@f8fd057` y `mergeable_state=dirty`; esta rama r4 reconstruye su contenido desde el HEAD actual. PR documentales #2207, #2210 y #2212 se cerraron sin merge por quedar supersedidas; #2214 integró la consolidación anterior.
- La búsqueda devuelve 30 issues abiertas; no se cierran por CI offline ni por código parcial cuando el criterio exige Runtime, tenant, seguridad, conciliación o autorización. #2211 y #2213 se integraron con sus checks exactos SUCCESS.

## 2. Avances de código ya presentes en main

| Área | Cambio integrado / evidencia |
|---|---|
| CitasF2 | #2151: retención y compatibilidad histórica; no se introduce una nueva fuente de expiración fuera del contrato integrado. |
| TPV Bizum y cierres Z | #2154/#2185: corrección de proyección Bizum; cierre Z se lee de `MovimientosCaja`; `HistoricoCierresZ` es histórico de solo lectura; `payloadFiscal` sirve de selector y se excluye de la proyección; laboral fuera del sync predeterminado. |
| Lecturas y trazas | #2155: paginación de trazas; #2173: lector físico de campos de `MovimientosCaja` y fixture alineada con `TPV_LEDGER_SOURCE`. |
| Administración | #2180: CSV real del libro de facturas y allowlist del bridge administrativo. |
| SharePoint | #2182: writer deshabilitado por defecto y fail-closed antes de lock/query/upload/cursor. #2195 añade pruebas contractuales sobre fuente de cierres Z y exclusión del histórico. |
| Marcadores QA | #2204: generación de marcadores aislada en `scripts/qaRecordMarker.js`; runtime solo acepta marcadores explícitos. `QA_RECORD_MARKERS_ENABLED=false`. |
| Superficie de test Runtime | #2205: retirados objetos agregados `__test__` de `eventLog.js` y `fiscalAggregator.web.js`; pruebas importan helpers por namespace; comentario huérfano retirado de `security.js`. Lectura directa de los módulos fuente/tests afectados confirma que no quedan objetos `__test__`. |
| Runtime fiscal | #2206: retirado `LOCAL_FIXTURE/PRUEBA_ONLY` del builder backend `aeatRecordBuilder.js`; solo admite `TEST_EXTERNAL`. El XML golden PRUEBA se conserva como fixture estático de CI, no como generador runtime. No habilita producción fiscal, firma, relay, jobs ni remisiones AEAT. |
| Widgets frontend | #2213: eliminado modo standalone de depuración local de `#html2.txt`, helper `getQueryParam` sin otros consumidores y logs `console.info/debug` de `#html1`, `#html2` y `#htmlWidgetCustomService`; se conserva el handshake nonce/bridge obligatorio y warnings operativos. Tests de contrato actualizados. |
| Widgets HTML | Los cinco archivos `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt` están en main y contienen la capa CSS `mm-avenir-light-presentation`, Avenir Light y transformación a mayúsculas. En `#html1` se ajustaron simetría/proporciones y responsive conservando su estilo y lógica. |

### Limpieza de deuda demostrada

- Eliminados marcadores automáticos de QA del runtime operativo; el generador queda en tooling.
- Eliminados objetos `__test__` del backend operativo y referencias de pruebas actualizadas.
- Retirados JSDoc y mensajes de tests huérfanos asociados a una ruta de recuperación TPV retirada en #2168.
- Normalizado el lector físico de movimientos y su fixture.
- Retirado el modo de fixture local del builder AEAT runtime; fixture XML estático validado por XSD.
- Retirado bypass standalone de confirmación que omitía handshake y logs de depuración con posible exposición de datos de reserva; warnings de fallos operativos se conservan.
- Se preservan hooks CMS, validadores, ledger append-only, controles de autorización, historial y helpers con consumidores. No hay evidencia suficiente para purga adicional por similitud de nombre.
- Esta PR de consolidación no elimina más código funcional: solo se borraría código adicional tras demostrar ausencia de callers, consumidores, referencias en Wix Editor y valor probatorio.

## 3. Widgets HTML — estado real

Los cinco ficheros están presentes en GitHub main y la lectura directa confirma Avenir Light, mayúsculas y el identificador de presentación común. El trabajo visual de `#html1` mantiene el estilo y se limita a proporciones/simetría y responsive.

**Pendiente:** sincronización manual de los cinco embeds con Wix Editor clásico y comprobación visual en Runtime/Preview. La retirada del bypass local en #2213 no acredita sincronización ni validación visual. El contenido en Git no demuestra que Wix esté usando esos bytes.

## 4. Decisiones de negocio vigentes

1. **Reservas duales:** F1 es visible, comercializable y pagada; F2 es auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
2. **Precio y depósito:** hasta 100 EUR inclusive, pago presencial por defecto; por encima de 100 EUR, depósito online del 30% y saldo restante en TPV. Es política de negocio; la configuración efectiva actual de cada servicio Bookings no se declara revalidada por esta intervención.
3. **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. No convertir pagos mixtos en batch atómico.
4. **Caja:** referencia de apertura 300 EUR. No inicializar `CajaActual` ni `CAJA_PRINCIPAL` sin recuento físico y confirmación del efectivo real. Última lectura documentada: `CajaActual=0`; requiere nueva lectura antes de operar.
5. **Cierre Z:** `tpvCierres.web.js` es el único responsable. Fuente de lectura: `MovimientosCaja`; `HistoricoCierresZ` es histórico de solo lectura. Ante discrepancia prevalece el segundo recuento.
6. **Autorización TPV:** roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en servidor, sin duplicar guards ni confiar en el navegador. Runtime autenticado aún pendiente.
7. **QA y CMS:** Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras. Marcador nuevo explícito `PRUEBA-AAAAMMDD-XXXXXXX`; compatibilidad de lectura histórica `QA-`. No autogenerar marcadores ni crear colecciones/bibliotecas paralelas.
8. **SharePoint/M365:** SharePoint es custodia documental, no autoridad transaccional. Writer Graph desactivado por defecto; Power Automate se limita a alertas/conciliación aprobadas. No activar writers, ACL, secrets o uploads por inferencia.
9. **Fiscal:** Veri*Factu fuera del MVP; `TEST_EXTERNAL` solamente. Producción fiscal bloqueada. #2206 retira LOCAL_FIXTURE del runtime; no se modifica código oficial AEAT ni se habilitan remisiones.
10. **Ejecución de desarrollo:** #2211 establece AVANZAR POR DEFECTO y permite mutaciones de datos sintéticos solo en entornos realmente aislados. Test Site `?rc=test-site` comparte CMS LIVE, por lo que no se considera aislado para escrituras/borrados de datos compartidos.
11. **Efectos externos:** no activar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, publicación o despliegue sin autorización/gates específicos.

### Contradicción de configuración Bookings

La documentación de estado contiene una lectura anterior que afirma depósitos del 30% en siete servicios; en conversaciones previas también consta que la configuración de depósitos no se aplicó por requerir autorización. Este corte no ha leído Wix Bookings. Por tanto, se conserva la decisión comercial (30%) y se marca la configuración de tenant como **NO REVALIDADA**. No cambiar servicios ni afirmar que el depósito está activo hasta lectura read-only actual.

## 5. PR abierta y decisión de integración

### #2176 — recuperación programada de ventas TPV

- Estado: OPEN, no Draft.
- Head: `acbc70593b5b685b86483206b084a1a966d35689`.
- Base declarada por la PR: `d2245b9b9e305c946e9818a233304cff414f4db1`, anterior a main actual.
- GitHub: `mergeable=true`, `mergeable_state=unstable`.
- Checks del head actual: Backend quality gates FAILURE (run `52483452690`) y platform-guards SUCCESS (`52483452860`).
- Introduce `reconcilePendingTpvSales`, un cron horario en `jobs.config` (minuto 14), identidad `systemActorId` y escrituras de recuperación sobre ventas TPV pendientes, incluso con `closePending`.
- No está integrado ni se ha ejecutado. El fallo Backend actual debe diagnosticarse; actualizar con main y repetir todos los checks sobre el SHA final antes de cualquier integración. La autorización específica para job/cron y escrituras financieras sigue siendo necesaria.
- **Decisión:** mantener sin merge. La autorización general para integrar PRs no anula la restricción específica previa de no integrar/activar jobs y escrituras financieras automáticas sin autorización específica del propietario.

## 6. Issues abiertas — inventario revalidado

30 issues devueltas por GitHub en el corte:
`#210, #525, #1902, #522, #1931, #1640, #173, #441, #1204, #520, #1616, #291, #1918, #261, #1210, #1212, #416, #415, #237, #224, #972, #209, #1792, #523, #188, #290, #211, #164, #159, #162`.

- #525: implementación de serialización/CAS integrada en #528 según el propio issue; falta concurrencia/read-back/recuperación Runtime.
- #210: branch protection; sigue sin protección y requiere acción de propietario/admin.
- #520: contención/auditoría de automatizaciones Wix; no iniciar E2E que pueda producir efectos externos.
- #1931: actualización selectiva de SDK pendiente; no hacer upgrade masivo.
- #1640: índice de release NO-GO; no sustituye los issues técnicos.
- #209: fuera del MVP fiscal; mantener bloqueado.
- #441, #1204, #1210, #1212, #1616 y #523 mantienen aceptación Runtime/tenant pendiente.
- #164, #159 y #162 tienen correcciones de código integradas según sus cuerpos, pero permanecen abiertas por verificación/aceptación residual; no cerrarlas solo por presencia del código.
- Las demás conservan su criterio individual; no cerrar hasta demostrarlo en su nivel de aceptación.

## 7. Aceptación y bloqueos

- RELEASE: **NO-GO**.
- Wix Editor: sincronización de embeds no demostrada.
- Wix Runtime/tenant: autorización TPV, CajaActual, F1/F2, checkout, persistencia/read-back y conciliación comercial no aceptados.
- Hardware TPV (datáfono externo, impresora 80 mm, cajón): no validado.
- Branch protection: no configurada.
- SharePoint/Graph upload/read-back: no validado y writer bloqueado.
- Jobs automáticos de recuperación TPV: no integrados ni ejecutados.
- No se ejecutaron cobros, notificaciones, automatizaciones, jobs, escrituras CMS/SharePoint, cambios ACL/secrets, remisiones AEAT ni publicación.

## 8. Resultado de esta consolidación

- Revalidado HEAD, PRs, issues, CI y archivos canónicos.
- Actualización documental preparada en rama aislada; no se edita main directamente.
- No se cierra ninguna issue cuyo criterio no está probado.
- No se fusiona #2176 por la restricción específica vigente.
- No se declara proyecto terminado ni RELEASE GO.


## 10. Rebase documental al HEAD vigente — 2026-12-29

- Main avanzó de `783d076` a `f8fd057f5f592b2a27b38fe50ebd452c338f97ea` durante la consolidación. En ese SHA: Backend offline SUCCESS (`52485062535`) y Documentation quality SUCCESS (`52485062555`); Wix platform guards SUCCESS en el último SHA con código `b86aa43` (`52483828438`).
- PR #2218 conserva el trabajo amplio de reconciliación documental, pero su base `783d076` quedó detrás de main y GitHub informa `dirty`. Esta rama copia sus 12 archivos de alcance sobre una rama nueva desde `f8fd057`, para conservar el archivo histórico y la limpieza de canon/directrices sin integrar snapshots obsoletos.
- PR #2176 sigue bloqueada: el import `reconcilePendingTpvSaleInternal` no existe en `tpvVentas.web.js`; el bypass `systemActorId` que la rama vuelve a introducir fue retirado previamente en #2168. No se debe restaurar ese bypass dentro del core interactivo sin un diseño interno separado, revisión de seguridad y pruebas de autorización.
