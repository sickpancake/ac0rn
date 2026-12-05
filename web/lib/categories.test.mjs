// Run with: node --test lib/categories.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, CATEGORY_KEYS, UNIT_STEP, toBaseQuantity, unitChoices } from "./categories.ts";

test("every category offers its base unit, then a next unit up", () => {
  for (const c of CATEGORY_KEYS) {
    const [base, up] = unitChoices(c);
    assert.equal(base, CATEGORIES[c].unit);
    assert.ok(up && up !== base, `${c} has no next unit up`);
    assert.equal(toBaseQuantity(c, 3, base), 3);
    assert.equal(toBaseQuantity(c, 3, up), 3 * UNIT_STEP);
  }
});

test("amounts in the next unit up are saved as base units, without float noise", () => {
  assert.equal(toBaseQuantity("electricity", 12.5, "MWh"), 12500);
  assert.equal(toBaseQuantity("natural_gas", 1.1, "1,000 m3"), 1100);
  assert.equal(toBaseQuantity("waste", 0.45, "t"), 450);
  assert.equal(toBaseQuantity("diesel", 2, "kL"), 2000);
  assert.equal(toBaseQuantity("purchased_goods", 18, "1,000 CAD"), 18000);
});

test("unit spelling is forgiving, but a unit the category does not take is refused", () => {
  assert.equal(toBaseQuantity("electricity", 2, " mwh "), 2000);
  assert.equal(toBaseQuantity("natural_gas", 2, "1000 m³"), 2000);
  assert.equal(toBaseQuantity("natural_gas", 610, "M3"), 610);
  assert.equal(toBaseQuantity("electricity", 1, "GWh"), null);
  assert.equal(toBaseQuantity("electricity", 1, "t"), null);
});
