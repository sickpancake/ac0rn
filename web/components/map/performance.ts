import type { Map as LibreMap } from "maplibre-gl";

export function softwareRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  if (!gl) return false;
  const renderer = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe/i.test(gl.getParameter(renderer?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
}

export function monitorFrameRate(map: LibreMap, options: {
  debug: boolean;
  shouldTest: () => boolean;
  onSlow: () => void;
  onUpdate: (fps: number | null, fallback: number | null) => void;
}) {
  let last: number | null = null;
  let windowMs = 0;
  let windowFrames = 0;
  let testedMs = 0;
  let testedFrames = 0;
  let fps: number | null = null;
  let fallback: number | null = null;

  function report() {
    if (options.debug) options.onUpdate(fps, fallback);
  }

  function render() {
    if (document.hidden) return;
    const time = performance.now();
    const previous = last;
    last = time;
    if (previous === null) return;
    const elapsed = time - previous;
    windowMs += elapsed;
    windowFrames++;
    if (testedMs < 2_000 && options.shouldTest()) {
      // A held drag can pause rendering until the pointer moves again.
      testedMs += Math.min(elapsed, 250);
      testedFrames++;
      if (testedMs >= 2_000) {
        const observed = testedFrames * 1_000 / testedMs;
        if (observed < 30) {
          fallback = observed;
          fps = observed;
          if (!options.debug) stop();
          options.onSlow();
          report();
          return;
        }
        if (!options.debug) stop();
      }
    }
    if (options.debug && windowMs >= 500) {
      fps = windowFrames * 1_000 / windowMs;
      windowMs = 0;
      windowFrames = 0;
      report();
    }
  }

  function stop() {
    map.off("render", render);
    last = null;
    windowMs = 0;
    windowFrames = 0;
  }

  const begin = (event: { originalEvent?: unknown }) => {
    if (event.originalEvent && (options.debug || (testedMs < 2_000 && options.shouldTest()))) {
      map.on("render", render);
    }
  };
  const resetClock = () => { last = null; };

  map.on("movestart", begin);
  map.on("moveend", stop);
  document.addEventListener("visibilitychange", resetClock);
  if (options.debug) map.on("idle", report);
  return () => {
    stop();
    map.off("movestart", begin);
    map.off("moveend", stop);
    document.removeEventListener("visibilitychange", resetClock);
    if (options.debug) map.off("idle", report);
  };
}
