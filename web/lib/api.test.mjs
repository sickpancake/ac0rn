import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { extname } from "node:path";
import { test } from "node:test";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@clerk/nextjs") {
      return nextResolve("data:text/javascript,export const getToken = async () => globalThis.testSessionToken;", context);
    }
    const localModule = specifier.startsWith("./") && !extname(specifier);
    return nextResolve(localModule ? `${specifier}.ts` : specifier, context);
  },
});

test("signed-in saves reach the API or fail without touching browser storage", async (t) => {
  const apiEnv = "NEXT_PUBLIC_API_URL";
  const clerkEnv = "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY";
  const saved = [process.env[apiEnv], process.env[clerkEnv]];
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    [apiEnv, clerkEnv].forEach((key, i) => {
      if (saved[i] === undefined) delete process.env[key];
      else process.env[key] = saved[i];
    });
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
    delete globalThis.testSessionToken;
  });
  const storage = new Map();
  const writes = t.mock.method(storage, "set");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "cloud-building" }));
  const building = { name: "Test building", business_type: "office", floor_area_m2: 120 };

  delete process.env[apiEnv];
  delete process.env[clerkEnv];
  const demo = await import("./api.ts?demo");
  assert.equal(demo.usingMock, true);
  const local = await demo.api.createBusiness(building);
  assert.equal(writes.mock.callCount(), 1);

  process.env[clerkEnv] = "pk_test_fixture";
  const missingUrl = await import("./api.ts?missing-url");
  assert.equal(missingUrl.clerkDevelopment, true);
  assert.equal(missingUrl.usingMock, false);
  await assert.rejects(missingUrl.api.createBusiness(building), { status: 503 });
  process.env[apiEnv] = "https://api.example/";
  process.env[clerkEnv] = "pk_live_fixture";
  const account = await import("./api.ts?account");
  assert.equal(account.clerkDevelopment, false);
  await assert.rejects(account.api.businesses(), { status: 401 });
  assert.equal(fetch.mock.callCount(), 0);

  globalThis.testSessionToken = "test-token";
  assert.equal((await account.api.createBusiness(building)).id, "cloud-building");
  const [url, init] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://api.example/api/businesses");
  assert.equal(init.headers.get("Authorization"), "Bearer test-token");
  assert.equal(init.cache, "no-store");
  const { browserBuildings } = await import("./mock.ts");
  assert.deepEqual(browserBuildings().map(({ id }) => id), [local.id]);
  await account.recoverBrowserBuilding(browserBuildings()[0], async () => "test-recovery-session");
  assert.equal(fetch.mock.calls[1].arguments[0], `https://api.example/api/businesses/import/${local.id}`);
  assert.equal(fetch.mock.calls[1].arguments[1].method, "PUT");
  assert.equal(fetch.mock.calls[1].arguments[1].headers.get("Authorization"), "Bearer test-recovery-session");
  assert.equal(writes.mock.callCount(), 1);
});
