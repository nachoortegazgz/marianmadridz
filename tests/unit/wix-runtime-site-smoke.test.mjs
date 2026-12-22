import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deriveSmokeOutcome,
  hasUnreplacedLegalPlaceholder,
} from "../../scripts/wix-runtime-site-smoke.mjs";

function report(legalPlaceholderFailures = []) {
  return {
    pageCount: 1,
    pageErrors: [],
    navigationFailures: [],
    resourceFailures: [],
    bookingFailures: [],
    bookingWidgetChecks: [],
    legalPlaceholderFailures,
  };
}

test("runtime site smoke passes when visible page text has no legal placeholders", () => {
  assert.equal(hasUnreplacedLegalPlaceholder("Aviso legal. Contacto: info comercial."), false);
  assert.equal(deriveSmokeOutcome(report()).result, "PASS_SITE_SMOKE");
});

test("runtime site smoke fails and records only a safe code for unfilled legal templates", () => {
  for (const text of [
    "Aviso legal [Número de Identificación Fiscal]",
    "Contacto [Incluir email de contacto]",
  ]) {
    assert.equal(hasUnreplacedLegalPlaceholder(text), true);
    const failures = [{ route: "/aviso-legal", code: "UNREPLACED_LEGAL_PLACEHOLDER" }];
    assert.equal(deriveSmokeOutcome(report(failures)).result, "FAIL_SITE_SMOKE");
    assert.deepEqual(failures, [{
      route: "/aviso-legal",
      code: "UNREPLACED_LEGAL_PLACEHOLDER",
    }]);
  }
});
