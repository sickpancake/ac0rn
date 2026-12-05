// Renders the film to PNG frames, in parallel, then encodes them with ffmpeg and adds the soundtrack.
//   node scripts/render.mjs            full render -> out/ac0rn-promo.mp4
//   node scripts/render.mjs --fps 30   lighter render
// Needs Playwright (Chromium) and ffmpeg. The soundtrack comes from scripts/sound.py (run it first).
import { chromium } from "./playwright.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const fps = +arg("fps", 60);
const workers = +arg("workers", Math.max(1, Math.min(6, os.cpus().length)));
const out = path.join(root, "out");
const frames = path.join(out, "frames");
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

const url = pathToFileURL(path.join(root, "index.html")).href + "?render";
const browser = await chromium.launch();
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => { console.error("page error:", e.message); process.exitCode = 1; });
  await page.goto(url);
  await page.evaluate(() => window.ready);
  return page;
};
const first = await open();
const film = await first.evaluate(() => window.FILM);
writeFileSync(path.join(out, "cues.json"), JSON.stringify({ duration: film.DUR, cues: film.CUES }, null, 1));
if (process.argv.includes("--cues")) { await browser.close(); process.exit(0); }

const total = Math.round(film.DUR * fps);
let next = 0, done = 0;
const t0 = Date.now();
async function work(page) {
  for (;;) {
    const i = next++;
    if (i >= total) return;
    await page.evaluate((t) => window.seek(t), i / fps);
    await page.screenshot({ path: path.join(frames, `f_${String(i).padStart(5, "0")}.png`) });
    if (++done % 120 === 0) console.log(`${done}/${total} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
}
const pages = [first, ...(await Promise.all(Array.from({ length: workers - 1 }, open)))];
await Promise.all(pages.map(work));
await browser.close();
console.log(`frames done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);

const audio = path.join(out, "audio.wav");
const hasAudio = existsSync(audio);
const args = [
  "-y", "-framerate", String(fps), "-i", path.join(frames, "f_%05d.png"),
  ...(hasAudio ? ["-i", audio] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]),
  "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
  "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", arg("crf", "17"),
  "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart",
  path.join(out, "ac0rn-promo.mp4"),
];
const r = spawnSync("ffmpeg", args, { stdio: ["ignore", "ignore", "inherit"] });
if (r.status !== 0) process.exit(r.status ?? 1);
if (hasAudio) spawnSync("ffmpeg", ["-y", "-i", audio, "-c:a", "aac", "-b:a", "256k", path.join(out, "audio.m4a")], { stdio: "ignore" });
console.log("wrote", path.join(out, "ac0rn-promo.mp4"), hasAudio ? "" : "(silent: run scripts/sound.py first)");
