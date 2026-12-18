import os
import unittest
from unittest.mock import patch
from services.aeat_gateway.worker import run_forever


class AeatTransportDisabledTests(unittest.TestCase):
    @patch("services.aeat_gateway.worker.initialize")
    def test_worker_exits_before_initializing_or_claiming_jobs(self, initialize):
        with patch.dict(os.environ, {
            "AEAT_EXTERNAL_COMMUNICATIONS_ENABLED": "false",
            "AEAT_GATEWAY_ENVIRONMENT": "TEST_EXTERNAL",
        }):
            with self.assertRaisesRegex(RuntimeError, "AEAT_EXTERNAL_COMMUNICATIONS_DISABLED"):
                run_forever()
        initialize.assert_not_called()


if __name__ == "__main__":
    unittest.main()
