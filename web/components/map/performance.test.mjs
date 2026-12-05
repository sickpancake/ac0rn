import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { monitorFrameRate } from "./performance.ts";

test("adaptive 2D uses interaction render frames and excludes time between gestures", (t) => {
  const documentStub = new EventTarget();
  globalThis.document = documentStub;
  t.after(() => { delete globalThis.document; });
  let now = 0;
  t.mock.method(performance, "now", () => now);

  for (const frameMs of [20, 40]) {
    const map = new EventEmitter();
    let switched = 0;
    const dispose = monitorFrameRate(map, {
      debug: false,
      shouldTest: () => true,
      onSlow: () => { switched++; },
      onUpdate: () => assert.fail("Debug reporting was disabled"),
    });
    const renderFor = (duration) => {
      map.emit("render");
      for (let elapsed = frameMs; elapsed <= duration; elapsed += frameMs) {
        now += frameMs;
        map.emit("render");
      }
    };

    map.emit("movestart", {});
    assert.equal(map.listenerCount("render"), 0);
    map.emit("moveend");

    map.emit("movestart", { originalEvent: {} });
    renderFor(1_000);
    now += 5_000;
    map.emit("render");
    assert.equal(switched, 0);
    map.emit("moveend");
    now += 5_000;
    assert.equal(switched, 0);

    map.emit("movestart", { originalEvent: {} });
    renderFor(1_000);
    assert.equal(switched, frameMs === 40 ? 1 : 0);
    assert.equal(map.listenerCount("render"), 0);

    dispose();
    assert.equal(map.listenerCount("render"), 0);
  }
});
