import os
import unittest
from unittest.mock import patch
from services.aeat_gateway import worker


class AeatTransportDisabledTests(unittest.TestCase):
    @patch("services.aeat_gateway.worker.claim_job")
    @patch("services.aeat_gateway.worker._tls_context")
    @patch("services.aeat_gateway.worker.initialize")
    @patch("services.aeat_gateway.worker.signal.signal")
    @patch("services.aeat_gateway.worker.time.sleep")
    def test_disabled_worker_initializes_storage_but_never_claims_or_sends(
        self, sleep, signal, initialize, tls_context, claim_job
    ):
        def stop_worker(_seconds):
            worker._SHUTTING_DOWN = True

        worker._SHUTTING_DOWN = False
        sleep.side_effect = stop_worker
        with patch.dict(os.environ, {"AEAT_EXTERNAL_COMMUNICATIONS_ENABLED": "false"}, clear=True):
            worker.run_forever()
        initialize.assert_called_once_with()
        claim_job.assert_not_called()
        tls_context.assert_not_called()
        sleep.assert_called_once_with(30)
        worker._SHUTTING_DOWN = False


if __name__ == "__main__":
    unittest.main()
