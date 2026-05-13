import assert from "node:assert/strict";
import test from "node:test";
import { formatPhoneNumber } from "../lib/utils";

test("formatPhoneNumber strips formatting but keeps leading plus", () => {
  assert.equal(formatPhoneNumber("+1 (415) 555-0100"), "+14155550100");
});
