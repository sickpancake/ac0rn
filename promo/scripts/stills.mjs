// Draws single frames for checking: node scripts/stills.mjs 1.5 5 12.9 ...  -> out/stills/t_<seconds>.png
import { chromium } from "./playwright.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out/stills");
mkdirSync(out, { recursive: true });
const times = process.argv.slice(2).map(Number);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
page.on("console", (m) => m.type() === "error" && console.log("CONSOLE", m.text()));
await page.goto(pathToFileURL(path.join(root, "index.html")).href + "?render");
await page.evaluate(() => window.ready);
for (const t of times) {
  const t0 = Date.now();
  await page.evaluate((t) => window.seek(t), t);
  await page.screenshot({ path: path.join(out, `t_${t.toFixed(2).padStart(5, "0")}.png`) });
  console.log(t, Date.now() - t0, "ms");
}
await browser.close();
