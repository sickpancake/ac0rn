// Run with: node --test lib/bill-photo.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { readBillText } from "./bill-photo.ts";

test("a hydro bill gives electricity, the kWh used and the billing period", () => {
  const r = readBillText("Oakville Hydro\nBilling period: Jan 1, 2025 to Jan 31, 2025\nElectricity used 4,200 kWh\nRate 7.4 ¢/kWh\nTotal $612.40");
  assert.deepEqual(r, { category: "electricity", quantity: 4200, unit: "kWh", start: "2025-01-01", end: "2025-01-31" });
});

test("a gas bill gives natural gas in m3, however the cubed sign was read", () => {
  const r = readBillText("Enbridge Gas\nService 2025-02-01 - 2025-02-28\nGas used this period 610 m³\nGas supply charge 12.5 ¢/m³");
  assert.deepEqual(r, { category: "natural_gas", quantity: 610, unit: "m3", start: "2025-02-01", end: "2025-02-28" });
  assert.equal(readBillText("Enbridge  1,204.5 m 3 natural gas").quantity, 1204.5);
});

test("the largest amount wins and prices are not amounts", () => {
  const r = readBillText("Hydro. On-peak 300 kWh, off-peak 900 kWh, total 1,850 kWh at $0.12/kWh, 31 January 2025");
  assert.equal(r.quantity, 1850);
  assert.equal(r.start, undefined);
});

test("text with nothing useful gives nothing", () => {
  assert.deepEqual(readBillText("Thank you for your payment"), {});
  assert.deepEqual(readBillText("Your hydro statement"), { category: "electricity" });
});
