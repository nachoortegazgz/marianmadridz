import hashlib
import hmac
import unittest
from unittest.mock import patch
from services.aeat_gateway.security import canonical_request, verify_hmac, validate_test_endpoint, fernet_from_secret, protect_issuer_identity, reveal_issuer_identity, protect_response_summary, reveal_response_summary
from services.aeat_gateway.worker import _tls_context

class GatewaySecurityTests(unittest.TestCase):
    def test_hmac_signature_and_body_binding(self):
        secret = b"x" * 32
        body = b'{"environment":"TEST_EXTERNAL"}'
        ts, nonce = "1800000000", "0123456789abcdefghij"
        signature = hmac.new(secret, canonical_request("POST", "/v1/jobs", ts, nonce, body), hashlib.sha256).hexdigest()
        self.assertTrue(verify_hmac(secret, "POST", "/v1/jobs", ts, nonce, body, signature, now=1800000000))
        self.assertFalse(verify_hmac(secret, "POST", "/v1/jobs", ts, nonce, body+b"x", signature, now=1800000000))
        self.assertFalse(verify_hmac(secret, "POST", "/v1/jobs", ts, nonce, body, signature, now=1800000400))

    def test_generated_secret_derives_a_compatible_fernet_key(self):
        cipher = fernet_from_secret("generated-render-secret-value-with-more-than-32-bytes")
        token = cipher.encrypt(b"ledger-payload")
        self.assertEqual(cipher.decrypt(token), b"ledger-payload")

    def test_aeat_csv_is_encrypted_at_rest_and_revealed_to_authenticated_caller(self):
        cipher = fernet_from_secret(b"render-generated-secret-material-32-bytes-minimum")
        stored = protect_response_summary({
            "status": "PARTIAL", "csv": "CSV-PRIVATE-16",
            "records": [{"lineNumber": 1, "status": "Incorrecto", "errorCode": 2000,
                         "errorDescription": "private description"}],
        }, cipher)
        self.assertNotIn("csv", stored)
        self.assertIn("csvEncrypted", stored)
        self.assertNotIn("CSV-PRIVATE-16", str(stored))
        self.assertNotIn("errorDescription", stored["records"][0])
        revealed = reveal_response_summary(stored, cipher)
        self.assertEqual(revealed["csv"], "CSV-PRIVATE-16")
        self.assertEqual(revealed["records"], [
            {"lineNumber": 1, "status": "Incorrecto", "errorCode": 2000}
        ])

    def test_issuer_identity_is_encrypted_and_fingerprinted_without_plaintext_storage(self):
        secret = b"render-generated-secret-material-32-bytes-minimum"
        cipher = fernet_from_secret(secret)
        encrypted, fingerprint = protect_issuer_identity(secret, cipher, "Marian Madrid", "B00000001")
        encrypted_again, fingerprint_again = protect_issuer_identity(secret, cipher, "Marian Madrid", "B00000001")
        self.assertNotEqual(encrypted, encrypted_again)
        self.assertEqual(fingerprint, fingerprint_again)
        self.assertEqual(reveal_issuer_identity(cipher, encrypted),
                         {"issuerName": "Marian Madrid", "issuerTaxId": "B00000001"})
        self.assertNotEqual(fingerprint,
            protect_issuer_identity(b"different-secret-material-32-bytes", fernet_from_secret(b"different-secret-material-32-bytes"),
                                    "Marian Madrid", "B00000001")[1])

    @patch.dict("os.environ", {"AEAT_CLIENT_CERT_FILE": "/missing/aeat.crt", "AEAT_CLIENT_KEY_FILE": "/missing/aeat.key"})
    def test_missing_client_certificate_is_not_usable(self):
        with self.assertRaisesRegex(RuntimeError, "AEAT_TEST_CLIENT_CERTIFICATE_NOT_CONFIGURED"):
            _tls_context()

    def test_test_endpoint_is_fixed_allowlist(self):
        self.assertTrue(validate_test_endpoint("https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP"))
        self.assertFalse(validate_test_endpoint("https://www1.agenciatributaria.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP"))
        self.assertFalse(validate_test_endpoint("http://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP"))

if __name__ == "__main__":
    unittest.main()
