// Run with: node --test lib/funnel.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_DRAFT, buildingArea, clearDraft, isSample, lastMonth, loadDraft, nextStep, parseArea, resolveStep, saveDraft, stepHref } from "./funnel.ts";

const biz = (id, name, created_at = "2026-01-01T00:00:00Z") => ({ id, name, created_at });
const act = { id: "a" };

test("a step that needs a building falls back to the start without its id", () => {
  assert.equal(resolveStep(null, null), "building");
  assert.equal(resolveStep("nonsense", "b1"), "building");
  assert.equal(resolveStep("business", null), "business");
  assert.equal(resolveStep("bill", null), "building");
  assert.equal(resolveStep("done", ""), "building");
  assert.equal(resolveStep("bill", "b1"), "bill");
  assert.equal(resolveStep("done", "b1"), "done");
});

test("step links carry the building id only where it is used, and round-trip through resolveStep", () => {
  assert.equal(stepHref("building", "b1"), "/onboarding");
  assert.equal(stepHref("business", "b1"), "/onboarding?step=business");
  assert.equal(stepHref("bill", "b 1"), "/onboarding?step=bill&b=b+1");
  const q = new URL(stepHref("done", "b1"), "http://x").searchParams;
  assert.equal(resolveStep(q.get("step"), q.get("b")), "done");
});

test("seeded demo and sample buildings are recognised by their label", () => {
  assert.ok(isSample({ name: "Kerr Street Café (demo)" }));
  assert.ok(isSample({ name: "Kerr Street Bakery (sample)" }));
  assert.ok(!isSample({ name: "Demo Kitchens Ltd" }));
  assert.ok(!isSample({ name: "Sample & Sons (Oakville)" }));
});

test("an account with only sample buildings is sent to add its own", () => {
  assert.deepEqual(nextStep([]), { kind: "add_building", href: "/onboarding" });
  assert.equal(nextStep([{ b: biz("d", "Café (demo)"), acts: [act] }]).kind, "add_building");
});

test("a real building with no bills resumes at the bill step, newest first", () => {
  const rows = [
    { b: biz("d", "Café (demo)"), acts: [act] },
    { b: biz("old", "Old shop", "2026-02-01T00:00:00Z"), acts: [] },
    { b: biz("new", "New shop", "2026-03-01T00:00:00Z"), acts: [] },
    { b: biz("full", "Full shop", "2026-04-01T00:00:00Z"), acts: [act] },
  ];
  const next = nextStep(rows);
  assert.equal(next.kind, "add_bill");
  assert.equal(next.business.id, "new");
  assert.equal(next.href, "/onboarding?step=bill&b=new");
});

test("an account whose own buildings all have bills is done", () => {
  assert.deepEqual(nextStep([{ b: biz("d", "Café (demo)"), acts: [] }, { b: biz("mine", "My shop"), acts: [act] }]), { kind: "ready" });
});

test("floor area must be a positive number", () => {
  assert.equal(parseArea("420"), 420);
  assert.equal(parseArea(" 12.5 "), 12.5);
  for (const bad of ["", "  ", "0", "-3", "abc", "Infinity"]) assert.equal(parseArea(bad), null, bad);
});

test("picked building area is footprint times floors, never times zero", () => {
  assert.equal(buildingArea({ area_m2: 100.4, floors: 3 }), 301);
  assert.equal(buildingArea({ area_m2: 100.4, floors: 0 }), 100);
});

test("last month handles year ends and leap years", () => {
  assert.deepEqual(lastMonth(new Date(2026, 11, 5)), ["2026-11-01", "2026-11-30"]);
  assert.deepEqual(lastMonth(new Date(2027, 0, 15)), ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(lastMonth(new Date(2028, 2, 31)), ["2028-02-01", "2028-02-29"]);
});

test("the draft survives a round trip and ignores anything unreadable", () => {
  const map = new Map();
  const store = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
  assert.deepEqual(loadDraft(store), EMPTY_DRAFT);

  const draft = { building: { id: "42", area_m2: 180, floors: 2, use: "retail", co2_t: 12, lng: -79.68, lat: 43.44 }, name: "Kerr Street Bakery", area: "360", type: "restaurant" };
  saveDraft(store, draft);
  assert.deepEqual(loadDraft(store), draft);

  map.set([...map.keys()][0], JSON.stringify({ building: { id: 7 }, name: 3, area: "50" }));
  assert.deepEqual(loadDraft(store), { building: null, name: "", area: "50", type: "office" });

  map.set([...map.keys()][0], "{not json");
  assert.deepEqual(loadDraft(store), EMPTY_DRAFT);

  clearDraft(store);
  assert.equal(map.size, 0);

  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } };
  assert.deepEqual(loadDraft(broken), EMPTY_DRAFT);
  saveDraft(broken, draft);
  clearDraft(broken);
});
