import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFileSync(join(root, path), "utf8");

const cajas = read("src/backend/cajas.web.js");
const eventLog = read("src/backend/eventLog.js");
const tpvRepository = read("src/backend/tpv/tpvRepository.js");
const data = read("src/backend/data.js");

test("FISCAL-CHAIN-01 EventLog uses the canonical chain payload; only explicit presencial history keeps its legacy verifier", () => {
  assert.match(cajas, /function _buildInternalFiscalChainPayload\(/);
  assert.match(cajas, /channelType === CHANNEL_TYPE\.PRESENCIAL/);
  assert.match(cajas, /const hashPayload = isOnlineEventLogMovement[\s\S]*?buildEventLogFiscalChainPayload\(normalizedMovement, generatedAt\)[\s\S]*?: _buildInternalFiscalChainPayload\(normalizedMovement, generatedAt\)/);
  assert.match(eventLog, /buildEventLogFiscalChainPayload\(movement, generatedAt\)/);
  assert.doesNotMatch(eventLog, /function _buildInternalFiscalChainPayload\(/);
  assert.match(eventLog, /hashChain\(previousRecordHash, fiscalChainPayload\)/);
  assert.doesNotMatch(cajas, /computeAeatAltaHash|buildAeatAltaHashInput|_computeSignature|_generateVerificationQR/);
  assert.doesNotMatch(eventLog, /computeAeatAltaHash|buildAeatAltaHashInput/);
});

test("FISCAL-CHAIN-02 preserve legacy aeatPayload mapping while EventLog stores the canonical payloadFiscal snapshot", () => {
  assert.doesNotMatch(cajas, /aeatPayload:\s*fiscalChainPayload/);
  assert.match(data, /nestedFields\.aeatPayload\s*=\s*item\.aeatPayload/);
  assert.match(data, /delete item\.aeatPayload/);
  assert.match(eventLog, /payloadFiscal:\s*fiscalPayload/);
});

test("FISCAL-CHAIN-03 official AEAT hash helper remains isolated from internal ledger writers", () => {
  assert.doesNotMatch(cajas, /from ["']backend\/aeatHash["']/);
  assert.doesNotMatch(eventLog, /from ["']backend\/aeatHash["']/);
});

test("FISCAL-CHAIN-04 TPV ledger digest is named separately from the AEAT Huella", () => {
  assert.match(tpvRepository, /const internalLedgerHashPayload = stableSerialize\(/);
  assert.match(tpvRepository, /This is the TPV internal ledger-chain digest, not the AEAT Huella/);
  assert.match(tpvRepository, /const internalLedgerHash = createHash\("sha256"\)[\s\S]*?hash: internalLedgerHash/);
});
