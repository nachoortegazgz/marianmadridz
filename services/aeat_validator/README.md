# AEAT XML validator — isolated library boundary

This module validates exact XML payloads against the committed official AEAT TikeV1.0 XSD bundle.

## Supported schema keys

- `REG_FACTU` — `SuministroLR.xsd`, root `RegFactuSistemaFacturacion`.
- `CONSULTA` — `ConsultaLR.xsd`, root `ConsultaFactuSistemaFacturacion`.
- `REGISTRO_ALTA` / `REGISTRO_ANULACION` — global elements in `SuministroInformacion.xsd`.
- `REGISTRO_EVENTO` — `EventosSIF.xsd`, NO VERI*FACTU.
- `RESPUESTA_SUMINISTRO` — `RespuestaSuministro.xsd`, respuesta de remisión AEAT.
- `RESPUESTA_CONSULTA` — `RespuestaConsultaLR.xsd`, respuesta de consulta AEAT.

## Security

- XSD files are read only from `docs/integraciones/aeat-artifacts/2026-12-08/official/`.
- SHA-256 of every artifact and the aggregate schema bundle are verified before compilation.
- `lxml==5.4.0`; XML parser uses `no_network=True`, `load_dtd=False`, `resolve_entities=False`, `huge_tree=False`, `recover=False`.
- The W3C XMLDSig import is resolved to the pinned local file. All other unknown remote schema imports are rejected.
- DTD/entity payloads are rejected. Validation errors contain only line/column and libxml2 error codes/types; they do not echo XML values.
- No XML, tax identifiers, certificates or payloads are logged or transmitted by this module.

## Interface

`validate_xml(xml, schema_key, schema_version, schema_digest_sha256)` returns a validation attestation with exact payload SHA-256, schema bundle digest, root, namespace, record count (for remittance), validator version and sanitized errors. The result shape is compatible with the backend hand-off contracts.

## Not a deployed service

This is a local library only. Before exposing it to Wix or the XAdES signer, deploy it behind an authenticated gateway with request authentication, size/rate limits, replay protection, audit correlation and private network policy. It does not perform SOAP, mTLS, signing, AEAT remittance, fiscal decisions or acceptance-state transitions.
