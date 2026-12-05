/* Ac0rn promo film. One clock: seek(t) works out every element, the map and the planet from the time alone,
   so frames can be drawn in any order. No timers, no CSS animations, no randomness. */
(() => {
  const W = 1920, H = 1080, DUR = 48, FPS = 60;
  const RENDER = /[?&]render/.test(location.search);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  const E = {
    lin: (t) => t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    out4: (t) => 1 - Math.pow(1 - t, 4),
    expo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    in: (t) => t * t * t,
    io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  };

  /* ---------------- a small keyframe engine ---------------- */
  // target (element or plain object) -> { prop: { init, segs: [{t0, t1, from, to, ease}] } }
  const targets = new Map();
  const DEFAULTS = { o: 1, s: 1 };
  const V = {}; // plain numbers the canvases and counters read
  function prop(target, name) {
    let T = targets.get(target);
    if (!T) targets.set(target, (T = {}));
    return (T[name] ??= { init: DEFAULTS[name] ?? 0, segs: [] });
  }
  function valueAt(p, t) {
    for (let i = p.segs.length - 1; i >= 0; i--) {
      const s = p.segs[i];
      if (t >= s.t0) return t >= s.t1 ? s.to : lerp(s.from, s.to, s.ease((t - s.t0) / (s.t1 - s.t0)));
    }
    return p.init;
  }
  const list = (x) => (typeof x === "string" ? $$(x) : Array.isArray(x) ? x.flatMap(list) : [x]);
  function set(x, props) {
    for (const el of list(x)) for (const k in props) prop(el, k).init = props[k];
  }
  function to(x, t0, dur, props, ease = E.expo, stagger = 0) {
    list(x).forEach((el, i) => {
      const a = t0 + i * stagger;
      for (const k in props) {
        const p = prop(el, k);
        p.segs.push({ t0: a, t1: a + dur, from: valueAt(p, a), to: props[k], ease });
        p.segs.sort((m, n) => m.t0 - n.t0);
      }
    });
  }
  const TRANSFORM = ["x", "y", "yp", "s", "r", "rx", "ry"];
  function apply(t) {
    for (const [target, T] of targets) {
      if (!(target instanceof Element)) {
        for (const k in T) target[k] = valueAt(T[k], t);
        continue;
      }
      const v = {};
      for (const k in T) v[k] = valueAt(T[k], t);
      const st = target.style;
      if (TRANSFORM.some((k) => k in v)) {
        st.transform =
          `translate3d(${(v.x ?? 0).toFixed(2)}px,${(v.y ?? 0).toFixed(2)}px,0)` +
          (v.yp ? ` translateY(${v.yp.toFixed(2)}%)` : "") +
          (v.rx ? ` rotateX(${v.rx.toFixed(3)}deg)` : "") +
          (v.ry ? ` rotateY(${v.ry.toFixed(3)}deg)` : "") +
          (v.r ? ` rotate(${v.r.toFixed(3)}deg)` : "") +
          (v.s !== undefined && v.s !== 1 ? ` scale(${v.s.toFixed(4)})` : "");
      }
      if ("o" in v) st.opacity = v.o.toFixed(3);
      if ("blur" in v) st.filter = v.blur > 0.05 ? `blur(${v.blur.toFixed(2)}px)` : "";
      for (const k in v) if (k.startsWith("--")) st.setProperty(k, v[k].toFixed(4));
    }
  }

  // scenes: shown only inside their window, which is what makes a cut a cut
  const scenes = [];
  const scene = (sel, t0, t1) => scenes.push({ el: $(sel), t0, t1 });

  // sound cues: the timeline says when things happen, scripts/sound.py turns them into audio
  const CUES = [];
  const cue = (name, t, extra = {}) => CUES.push({ name, t: +t.toFixed(3), ...extra });

  /* ---------------- helpers for the recurring moves ---------------- */
  function words(el) {
    const parts = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    return parts.map((w, i) => {
      const m = document.createElement("span");
      m.className = "wm";
      const inner = document.createElement("span");
      inner.className = "wi";
      inner.textContent = w;
      m.appendChild(inner);
      el.appendChild(m);
      if (i < parts.length - 1) el.appendChild(document.createTextNode(" "));
      return inner;
    });
  }
  // the landing's one text move: words rise out of a mask and un-blur, staggered
  function reveal(el, t0, { stagger = 0.065, dur = 0.95 } = {}) {
    const ws = words(typeof el === "string" ? $(el) : el);
    set(ws, { yp: 112, blur: 9, o: 0 });
    to(ws, t0, dur, { yp: 0, blur: 0, o: 1 }, E.expo, stagger);
    return t0 + ws.length * stagger;
  }
  function show(x, t0, { y = 28, dur = 0.85, blur = 8, s, stagger = 0 } = {}) {
    set(x, { o: 0, y, blur, ...(s ? { s } : {}) });
    to(x, t0, dur, { o: 1, y: 0, blur: 0, ...(s ? { s: 1 } : {}) }, E.expo, stagger);
  }
  function hide(x, t0, { y = -26, dur = 0.36, blur = 12 } = {}) {
    to(x, t0, dur, { o: 0, y, blur }, E.in);
  }
  const fmt = (n) => Math.round(n).toLocaleString("en-CA");
  const counters = [];
  function count(sel, key, t0, dur, to_, digits = 0, ease = E.out4) {
    V[key] = 0;
    set(V, { [key]: 0 });
    to(V, t0, dur, { [key]: to_ }, ease);
    counters.push({ el: typeof sel === "string" ? $(sel) : sel, key, digits });
  }

  /* ================= the timeline ================= */
  const T = { s1: 0, s2: 4, s3: 10, s4: 16, s5: 22, s5b: 26.5, s6: 29.5, s7: 36, s8: 40, end: DUR };

  // ---- HUD
  set("#frame i", { "--p": 0 });
  to("#frame i", 0.1, 1.5, { "--p": 1 }, E.expo, 0.08);
  show("#frame .plus", 0.25, { y: 0, blur: 0, dur: 0.6, stagger: 0.08 });
  show(["#cTL", "#cTR", "#cBR"], 0.55, { y: 10, blur: 4, stagger: 0.12 });
  show("#ruler", 0.9, { y: 0, blur: 0 });
  const ruler = $("#ruler");
  const TICKS = 41;
  for (let i = 0; i < TICKS; i++) {
    const tick = document.createElement("i");
    tick.style.top = `${(i / (TICKS - 1)) * 100}%`;
    if (i % 5 === 0) tick.className = "long";
    ruler.appendChild(tick);
  }
  const ticks = $$("#ruler i");
  // bottom-left note changes with the scene
  const NOTES = [
    [T.s1, T.s2, "71,624 buildings", "Town of Oakville open data"],
    [T.s2, T.s3, "The map", "Buildings © Town of Oakville (Open Government Licence)"],
    [T.s3, T.s4, "Step 1 of 3", "Sample data: Kerr Street Café (demo)"],
    [T.s4, T.s5, "Step 2 of 3", "Sample data: Kerr Street Café (demo)"],
    [T.s5, T.s5b, "Your number", "Sample data: Kerr Street Café (demo)"],
    [T.s5b, T.s6, "Methodology", "Every factor has a source and a year"],
    [T.s6, T.s7, "Step 3 of 3", "Sample data: Kerr Street Café (demo)"],
    [T.s7, T.s8, "The dashboard", "Sample data: Kerr Street Café (demo)"],
    [T.s8, T.end, "71,624 buildings", "Town of Oakville open data"],
  ];
  for (const [a, b, head, line] of NOTES) {
    const slot = document.createElement("p");
    slot.className = "slot";
    slot.innerHTML = `<b>${head}</b>${line}`;
    $("#cBL").appendChild(slot);
    set(slot, { o: 0, y: 10, blur: 4 });
    to(slot, a + (a === 0 ? 0.9 : 0.12), 0.6, { o: 1, y: 0, blur: 0 });
    if (b < T.end) to(slot, b - 0.3, 0.3, { o: 0, y: -8, blur: 4 }, E.in);
  }
  cue("boom", 0);

  // ---- S1 · the claim
  scene("#s1", T.s1, T.s2);
  set("#s1 .cam", { s: 1 });
  to("#s1 .cam", 0, 4, { s: 1.035 }, E.lin);
  show("#s1 .label", 0.35, { y: 0, blur: 4 });
  set("#s1 .rule", { "--p": 0 });
  to("#s1 .rule", 0.35, 1.3, { "--p": 1 });
  const s1l = $$("#s1 .h .ln");
  reveal(s1l[0], 0.55);
  reveal(s1l[1], 1.1);
  show("#s1 .sub", 1.95, { y: 18 });
  cue("rise", 0.55); cue("rise", 1.1); cue("tick", 1.95);
  hide("#s1 .cam", 3.58, { y: -34, blur: 16, dur: 0.4 });
  cue("whoosh", 3.62, { dur: 0.42 });

  // ---- the map, S2 to S4
  scene("#mapWrap", T.s2, T.s5);
  set(V, { zoom: 0.5, pitch: 0, bearing: 2.8, reveal: 0, rise: 0, sel: 0, ring: 0, dimOthers: 0, mblur: 0, ay: 560, cur: 0, curO: 0, curS: 1, planet: 0 });
  to(V, T.s2, 2.3, { reveal: 3700 }, E.out);
  to(V, T.s2, 6, { zoom: 0.84 }, E.sine);
  to(V, T.s2, 6, { bearing: 3.16 }, E.sine);
  to(V, 5.5, 2.2, { pitch: 1.0 }, E.io);
  to(V, 5.6, 2.8, { rise: 3700 }, E.out);
  cue("impact", T.s2); cue("shimmer", T.s2 + 0.05, { dur: 2.1 });

  scene("#s2", T.s2, T.s3);
  scene("#mapUi", T.s2, T.s3 + 0.4);
  show("#toggle", 4.5, { y: -14 });
  show("#legend", 4.65, { y: 14 });
  set("#toggle .thumb", { x: 112 });
  to("#toggle .thumb", 5.5, 0.5, { x: 0 });
  cue("click", 5.5); cue("whoosh", 5.55, { dur: 1.6, soft: 1 });
  hide(["#toggle", "#legend"], 9.75, { y: 0, dur: 0.35, blur: 8 });

  show("#st1 .num", 4.3, { y: 40, blur: 14 });
  count("#n1", "n1", 4.3, 1.75, 71624);
  show("#st1 .cap", 4.65, { y: 16 });
  show("#st1 .note", 4.85, { y: 16 });
  cue("count", 4.3, { dur: 1.75 });
  hide("#st1", 6.72, { dur: 0.32 });
  show("#st2 .num", 7.08, { y: 40, blur: 14 });
  count("#n2", "n2", 7.08, 1.3, 572);
  show("#st2 .cap", 7.35, { y: 16 });
  show("#st2 .note", 7.55, { y: 16 });
  cue("whoosh", 6.75, { dur: 0.3, soft: 1 }); cue("count", 7.08, { dur: 1.3 });
  hide("#st2", 9.62, { dur: 0.34 });
  cue("whoosh", 9.6, { dur: 0.5 });

  // ---- S3 · pick your building
  scene("#s3", T.s3, T.s4);
  to(V, T.s3, 2.4, { zoom: 2.15 }, E.io);
  to(V, 12.4, 9.6, { zoom: 2.75 }, E.lin);
  to(V, T.s3, 2.4, { bearing: 3.56 }, E.io);
  to(V, 12.4, 9.6, { bearing: 3.92 }, E.lin);
  to(V, T.s3, 2.4, { pitch: 0.9 }, E.io);
  to(V, T.s3, 2.4, { ay: 640 }, E.io);
  cue("impact", T.s3, { soft: 1 }); cue("riser", T.s3, { dur: 2.3 });
  show("#step1 .n", 10.25, { y: 40, blur: 12 });
  reveal("#step1 h3", 10.4);
  show("#step1 p", 10.75, { y: 18 });
  cue("rise", 10.4);
  to(V, 11.3, 0.3, { curO: 1 }, E.out);
  to(V, 11.3, 1.25, { cur: 1 }, E.io);
  to(V, 12.6, 0.1, { curS: 0.8 }, E.out);
  to(V, 12.7, 0.3, { curS: 1 }, E.out);
  cue("click", 12.6);
  to(V, 12.6, 0.8, { sel: 1 });
  to(V, 12.6, 1.2, { ring: 1 }, E.out);
  to(V, 12.6, 0.7, { dimOthers: 1 }, E.out);
  set("#pin .stem", { "--p": 0 });
  to("#pin .stem", 12.75, 0.55, { "--p": 1 });
  show("#card", 12.9, { y: 26, s: 0.86, dur: 0.8, blur: 10 });
  cue("pop", 12.9);
  to(V, 13.5, 0.9, { cur: 2 }, E.io);
  to(V, 13.9, 0.5, { curO: 0 }, E.in);
  hide(["#step1", "#card"], 15.6);
  to("#pin .stem", 15.6, 0.3, { "--p": 0 }, E.in);
  cue("whoosh", 15.62, { dur: 0.42 });

  // ---- S4 · add your bills
  scene("#s4", T.s4, T.s5);
  to(V, 15.7, 0.8, { mblur: 26 }, E.io);
  set("#mapDim", { o: 0 });
  to("#mapDim", 15.7, 0.8, { o: 0.62 }, E.io);
  to(V, 15.7, 0.8, { sel: 0.35 }, E.io);
  cue("impact", T.s4, { soft: 1 });
  show("#step2 .n", 16.2, { y: 40, blur: 12 });
  reveal("#step2 h3", 16.35);
  show("#step2 p", 16.7, { y: 18 });
  cue("rise", 16.35);
  show("#bills", 16.1, { y: 70, s: 0.965, dur: 1.0, blur: 14 });
  cue("pop", 16.12);
  const segA = $("#segA"), segB = $("#segB");
  const qty = $("#qty");
  const TYPED = "3700";
  const typeAt = [16.95, 17.08, 17.22, 17.36];
  typeAt.forEach((t) => cue("tick", t));
  set("#qtyBox", { "--f": 0 });
  to("#qtyBox", 16.8, 0.3, { "--f": 1 });
  to("#qtyBox", 17.8, 0.3, { "--f": 0 });
  set("#saveBtn", { s: 1, o: 0.55 });
  to("#saveBtn", 17.0, 0.25, { o: 1 });
  to("#saveBtn", 17.75, 0.09, { s: 0.93 }, E.out);
  to("#saveBtn", 17.84, 0.3, { s: 1 }, E.out);
  cue("click", 17.75);
  const rows = $$("#rows .row:not(.head)");
  set(rows, { o: 0, y: 18, blur: 6 });
  to(rows[0], 17.88, 0.6, { o: 1, y: 0, blur: 0 });
  cue("blip", 17.88, { n: 0 });
  // switch to "Upload CSV": the form gives way to the drop zone, the rest of the year streams in
  set("#billSeg .thumb", { x: 0, "--w": 0 });
  to("#billSeg .thumb", 18.35, 0.45, { x: 1, "--w": 1 });
  cue("click", 18.35);
  to("#billForm", 18.35, 0.3, { o: 0, y: -10, blur: 8 }, E.in);
  show("#drop", 18.55, { y: 14, dur: 0.6 });
  show("#file", 18.75, { y: 26, s: 0.8, dur: 0.6 });
  cue("pop", 18.75);
  set("#drop", { "--p": 0 });
  to("#drop", 18.85, 1.7, { "--p": 1 }, E.io);
  rows.slice(1).forEach((r, i) => {
    const t = 19.0 + i * 0.16;
    to(r, t, 0.55, { o: 1, y: 0, blur: 0 });
    cue("blip", t, { n: i + 1 });
  });
  V.rowsN = 0; V.rowsT = 0;
  set(V, { rowsN: 0, rowsT: 0 });
  to(V, 17.88, 0.01, { rowsN: 1, rowsT: 0.27 }, E.lin);
  to(V, 19.0, 1.9, { rowsN: 73, rowsT: 46 }, E.io);
  cue("count", 19.0, { dur: 1.9 });
  hide(["#step2", "#bills"], 21.58);
  cue("whoosh", 21.6, { dur: 0.42 });

  // ---- S5 · the number
  scene("#s5", T.s5, T.s5b);
  set("#s5 .cam", { s: 1 });
  to("#s5 .cam", T.s5, 4.5, { s: 1.03 }, E.lin);
  show("#big", 22.04, { y: 0, s: 1.12, dur: 1.2, blur: 18 });
  count("#n46", "n46", 22.1, 1.4, 46, 1);
  cue("count", 22.1, { dur: 1.4, big: 1 }); cue("impact", 23.5);
  show("#bigcap", 23.3, { y: 18 });
  hide("#bigcap", 24.15, { dur: 0.3 });
  to("#big", 24.25, 0.95, { y: -118, s: 0.52 }, E.io);
  cue("whoosh", 24.25, { dur: 0.7, soft: 1 });
  const bars = $$("#scopebar i"), cols = $$(".scol");
  set(bars, { "--p": 0 });
  [24.65, 24.9, 25.15].forEach((t, i) => {
    to(bars[i], t, 0.8, { "--p": 1 });
    show(cols[i], t + 0.05, { y: 20, dur: 0.7 });
    cue("blip", t, { n: i * 2 });
  });
  count("#sc1", "sc1", 24.7, 0.9, 11.5, 1);
  count("#sc2", "sc2", 24.95, 0.9, 3.3, 2);
  count("#sc3", "sc3", 25.2, 0.9, 31.3, 1);
  hide("#s5 .cam", 26.1, { y: -34, blur: 16, dur: 0.38 });
  cue("whoosh", 26.12, { dur: 0.4 });

  // ---- S5b · how the number is made
  scene("#s5b", T.s5b, T.s6);
  set("#s5b .cam", { s: 1 });
  to("#s5b .cam", T.s5b, 3, { s: 1.03 }, E.lin);
  const s5l = $$("#s5b .h .ln");
  reveal(s5l[0], 26.55); reveal(s5l[1], 26.85); reveal(s5l[2], 27.35);
  cue("impact", T.s5b, { soft: 1 }); cue("rise", 26.55); cue("rise", 26.85); cue("rise", 27.35);
  show("#factors .label", 27.4, { y: 0, blur: 4 });
  set("#factors .rule", { "--p": 0 });
  to("#factors .rule", 27.4, 1.1, { "--p": 1 });
  show("#factors .frow", 27.55, { y: 20, stagger: 0.13, dur: 0.7 });
  [27.55, 27.68, 27.81].forEach((t, i) => cue("blip", t, { n: i }));
  hide("#s5b .cam", 29.1, { y: -34, blur: 16, dur: 0.38 });
  cue("riser", 28.3, { dur: 1.2 }); cue("whoosh", 29.12, { dur: 0.4 });

  // ---- S6 · cut what pays first
  scene("#s6", T.s6, T.s7);
  set("#s6 .cam", { s: 1 });
  to("#s6 .cam", T.s6, 6.5, { s: 1.025 }, E.lin);
  show("#s6 .label", 29.55, { y: 0, blur: 4 });
  set("#s6 .rule", { "--p": 0 });
  to("#s6 .rule", 29.55, 1.2, { "--p": 1 });
  reveal("#s6h .ln", 29.62);
  cue("impact", T.s6); cue("rise", 29.62);
  const cuts = $$(".cut");
  cuts.forEach((c, i) => {
    const t = 30.0 + i * 0.16;
    show(c, t, { y: 90, s: 0.94, dur: 1.0, blur: 12 });
    cue("pop", t, { n: i });
    const a = $(".a", c);
    count(a, `cut${i}`, t + 0.15, 1.0, +a.dataset.to);
  });
  cue("count", 30.15, { dur: 1.2 });
  to("#cuts", 32.3, 0.7, { s: 0.5, y: -120, o: 0, blur: 10 }, E.io);
  cue("whoosh", 32.3, { dur: 0.6, soft: 1 });
  show("#total .num", 32.45, { y: 50, s: 1.1, dur: 1.1, blur: 16 });
  count("#nTot", "nTot", 32.5, 1.0, 1216);
  cue("count", 32.5, { dur: 1.0, big: 1 }); cue("impact", 33.5);
  show("#total .cap", 33.4, { y: 18 });
  show("#total .note", 33.65, { y: 18 });
  hide("#s6 .cam", 35.6, { y: -34, blur: 16, dur: 0.38 });
  cue("whoosh", 35.62, { dur: 0.4 });

  // ---- S7 · three steps, over the real dashboard
  scene("#s7", T.s7, T.s8);
  set("#screen", { ry: -24, rx: 7, r: 2.2, x: 220, o: 0, blur: 12 });
  to("#screen", T.s7, 1.3, { x: 0, o: 1, blur: 0 });
  to("#screen", T.s7 + 1.3, 2.7, { x: -40 }, E.lin);
  set("#dash", { y: -40 });
  to("#dash", T.s7, 4, { y: -1560 }, E.sine);
  const s7l = $$("#s7 .h .ln");
  reveal(s7l[0], 36.15); reveal(s7l[1], 36.45);
  show("#s7 .list span", 36.95, { y: 16, stagger: 0.12, dur: 0.7 });
  cue("impact", T.s7, { soft: 1 }); cue("rise", 36.15); cue("rise", 36.45);
  [36.95, 37.07, 37.19].forEach((t, i) => cue("blip", t, { n: i * 2 }));
  hide(["#s7 .h", "#s7 .list"], 39.58);
  to("#screen", 39.5, 0.5, { o: 0, blur: 14 }, E.in);
  cue("riser", 38.6, { dur: 1.4 }); cue("whoosh", 39.55, { dur: 0.45 });

  // ---- S8 · end card
  scene("#s8", T.s8, T.end + 1);
  to(V, T.s8, 2.6, { planet: 1 }, E.expo);
  set("#lockup", { s: 1 });
  to("#lockup", T.s8, 8, { s: 1.03 }, E.lin);
  set("#mNut", { o: 0 }); set("#mCap", { o: 0 });
  // svg paths take the transform as an attribute, so they are driven through V instead
  set(V, { nutS: 0.5, nutO: 0, capY: -34, capO: 0 });
  to(V, 40.2, 0.8, { nutS: 1, nutO: 1 });
  to(V, 40.42, 0.75, { capY: 0, capO: 1 });
  $("#word").textContent = "Ac0rn";
  const letters = (() => {
    const el = $("#word");
    const out = [];
    const txt = el.textContent;
    el.textContent = "";
    for (const ch of txt) {
      const m = document.createElement("span"); m.className = "wm";
      const inner = document.createElement("span"); inner.className = "wi"; inner.textContent = ch;
      m.appendChild(inner); el.appendChild(m); out.push(inner);
    }
    return out;
  })();
  set(letters, { yp: 112, blur: 10, o: 0 });
  to(letters, 40.4, 1.0, { yp: 0, blur: 0, o: 1 }, E.expo, 0.07);
  cue("impact", T.s8, { final: 1 }); cue("pop", 40.6); cue("rise", 40.4);
  reveal("#endH .ln", 41.6);
  show("#endSub", 42.0, { y: 18 });
  show("#cta .pill", 42.4, { y: 22, stagger: 0.12 });
  cue("rise", 41.6); cue("pop", 42.4); cue("pop", 42.52, { n: 2 });
  // last half second: everything settles to black
  set("#stage", { o: 1 });
  to("#stage", 47.25, 0.7, { o: 0 }, E.io);

  /* ================= the map ================= */
  const B = window.BUILDINGS;
  const NB = B.length;
  const bcx = new Float32Array(NB), bcy = new Float32Array(NB), bd = new Float32Array(NB), brad = new Float32Array(NB);
  const bshade = new Uint8Array(NB);
  const GREYS = [0x2b, 0x4a, 0x7a, 0xb3, 0xf2]; // web/components/map/map-style.ts COLORS
  const STOPS = [0, 10, 30, 100, 300]; // BUILDING_SCALE, t CO2e a year
  let SEL = 0, selBest = 1e9;
  for (let i = 0; i < NB; i++) {
    const p = B[i].p, n = p.length / 2;
    let x = 0, y = 0;
    for (let j = 0; j < n; j++) { x += p[2 * j]; y += p[2 * j + 1]; }
    x /= n; y /= n;
    let r = 0;
    for (let j = 0; j < n; j++) r = Math.max(r, Math.hypot(p[2 * j] - x, p[2 * j + 1] - y));
    bcx[i] = x; bcy[i] = y; brad[i] = r; bd[i] = Math.hypot(x, y);
    let s = 0;
    for (let k = 1; k < STOPS.length; k++) if (B[i].c >= STOPS[k]) s = k;
    bshade[i] = s;
    // the demo café has no footprint of its own, so the film picks the real building nearest its pin
    const d = Math.hypot(x - 47, y + 43);
    if (d < selBest) { selBest = d; SEL = i; }
  }
  const mapC = $("#map"), mctx = mapC.getContext("2d", { alpha: false });
  const AX = 1250, HX = 1.45; // screen anchor of the map centre; height exaggeration
  const vis = [], dep = new Float32Array(NB), fa = new Float32Array(NB);
  const sxs = new Float32Array(4096), sys = new Float32Array(4096);
  const GREY = Array.from({ length: 256 }, (_, g) => `rgb(${g},${g},${g})`);
  let cam = null;
  function project(x, y, z) {
    const dx = x - cam.cx, dy = y - cam.cy;
    const rx = dx * cam.cs - dy * cam.sn, ry = dx * cam.sn + dy * cam.cs;
    return [AX + rx * cam.zoom, cam.ay - ry * cam.zoom * cam.cp - z * cam.zoom * cam.sp];
  }
  function drawMap() {
    const zoom = V.zoom, pitch = V.pitch;
    cam = { cx: bcx[SEL] * smooth(clamp((zoom - 0.84) / 1.6)), cy: bcy[SEL] * smooth(clamp((zoom - 0.84) / 1.6)), zoom, ay: V.ay, cs: Math.cos(V.bearing), sn: Math.sin(V.bearing), cp: Math.cos(pitch), sp: Math.sin(pitch) };
    const ctx = mctx;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const fog = pitch / 1.0;
    // ring on the ground where the click landed
    if (V.ring > 0 && V.ring < 1) {
      const [gx, gy] = project(bcx[SEL], bcy[SEL], 0);
      ctx.save();
      ctx.translate(gx, gy); ctx.scale(1, cam.cp);
      ctx.strokeStyle = `rgba(255,255,255,${(0.8 * (1 - V.ring)).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, (14 + 90 * V.ring) * zoom, 0, 6.2832); ctx.stroke();
      ctx.restore();
    }
    vis.length = 0;
    for (let i = 0; i < NB; i++) {
      const a = clamp((V.reveal - bd[i]) / 420);
      if (a <= 0) continue;
      const dx = bcx[i] - cam.cx, dy = bcy[i] - cam.cy;
      const rx = dx * cam.cs - dy * cam.sn, ry = dx * cam.sn + dy * cam.cs;
      const sx = AX + rx * zoom, sy = cam.ay - ry * zoom * cam.cp;
      const m = brad[i] * zoom + 90 * zoom + 20;
      if (sx < -m || sx > W + m || sy < -m || sy > H + m + 160) continue;
      dep[i] = ry; fa[i] = smooth(a);
      vis.push(i);
    }
    vis.sort((a, b) => dep[b] - dep[a]);
    const flat = cam.sp < 0.02;
    ctx.lineJoin = "round";
    for (let q = 0; q < vis.length; q++) {
      const i = vis[q], p = B[i].p, n = p.length / 2;
      const isSel = i === SEL;
      const up = smooth(clamp((V.rise - bd[i]) / 520));
      const hz = (B[i].h * HX * up + (isSel ? V.sel * 9 : 0)) * zoom * cam.sp;
      let area = 0;
      for (let j = 0; j < n; j++) {
        const dx = p[2 * j] - cam.cx, dy = p[2 * j + 1] - cam.cy;
        sxs[j] = AX + (dx * cam.cs - dy * cam.sn) * zoom;
        sys[j] = cam.ay - (dx * cam.sn + dy * cam.cs) * zoom * cam.cp;
      }
      for (let j = 0; j < n; j++) { const k = (j + 1) % n; area += sxs[j] * sys[k] - sxs[k] * sys[j]; }
      const cw = area > 0;
      let g = GREYS[bshade[i]];
      if (isSel) g = lerp(g, 255, V.sel); else g *= 1 - 0.4 * V.dimOthers;
      // far buildings fall back into the black, like the hero's horizon
      const f = 1 - fog * 0.72 * smooth(clamp((560 - sys[0]) / 620));
      g *= fa[i] * f;
      if (hz > 0.6) {
        for (let side = 0; side < 2; side++) {
          ctx.beginPath();
          let any = false;
          for (let j = 0; j < n; j++) {
            const k = (j + 1) % n;
            const ex = sxs[k] - sxs[j], ey = sys[k] - sys[j];
            if (cw ? ex >= 0 : ex <= 0) continue; // back face
            const left = (cw ? ey : -ey) < 0;
            if ((side === 0) !== left) continue;
            ctx.moveTo(sxs[j], sys[j]); ctx.lineTo(sxs[k], sys[k]);
            ctx.lineTo(sxs[k], sys[k] - hz); ctx.lineTo(sxs[j], sys[j] - hz);
            ctx.closePath();
            any = true;
          }
          if (any) { ctx.fillStyle = GREY[(g * (side === 0 ? 0.62 : 0.4)) | 0]; ctx.fill(); }
        }
      }
      ctx.beginPath();
      ctx.moveTo(sxs[0], sys[0] - hz);
      for (let j = 1; j < n; j++) ctx.lineTo(sxs[j], sys[j] - hz);
      ctx.closePath();
      ctx.fillStyle = GREY[g | 0];
      ctx.fill();
      if (flat || zoom > 1.6) { ctx.strokeStyle = flat ? "rgba(0,0,0,0.8)" : "rgba(0,0,0,0.28)"; ctx.lineWidth = 1; ctx.stroke(); }
    }
    mapC.style.filter = V.mblur > 0.1 ? `blur(${V.mblur.toFixed(2)}px)` : "";
  }

  /* ================= the dithered planet ================= */
  const plC = $("#planet"), pctx = plC.getContext("2d");
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  function drawPlanet(t) {
    pctx.clearRect(0, 0, W, H);
    const k = V.planet;
    if (k <= 0.001) return;
    const cell = 4, R = 1700, capH = 205 * k;
    const cy = H - capH + R;
    pctx.fillStyle = "rgba(255,255,255,0.74)";
    const y0 = Math.floor((H - capH) / cell) * cell;
    for (let y = y0; y < H; y += cell) {
      const gy = y / cell;
      const half = Math.sqrt(Math.max(0, R * R - (y - cy) * (y - cy)));
      const xa = Math.max(0, Math.floor((960 - half) / cell) * cell), xb = Math.min(W, 960 + half);
      for (let x = xa; x < xb; x += cell) {
        const dx = x - 960, dy = y - cy;
        const edge = R - Math.sqrt(dx * dx + dy * dy);
        if (edge < 0) continue;
        // bright limb, darker body, with two slow bands of drift so the texture breathes
        let I = 0.1 + 0.92 * Math.exp(-edge / 54);
        I += 0.13 * Math.sin(x * 0.0085 + t * 0.5) * Math.sin(y * 0.021 - t * 0.33 + x * 0.003);
        I += 0.07 * Math.sin(x * 0.023 - t * 0.7 + y * 0.01);
        if (I * k > (BAYER[((x / cell) & 7) + ((gy & 7) << 3)] + 0.5) / 64) pctx.fillRect(x, y, cell - 1.5, cell - 1.5);
      }
    }
  }

  /* ================= per-frame bits the engine cannot express as a style ================= */
  const el = {
    stage: $("#stage"), cursor: $("#cursor"), pin: $("#pin"), qty: $("#qty"), caret: $("#caret"),
    rowsN: $("#rowsN"), rowsT: $("#rowsT"), rowsW: $("#rowsW"), segThumb: $("#billSeg .thumb"),
    nut: $("#mNut"), cap: $("#mCap"),
  };
  let planetDrawn = false;
  function frame(t) {
    for (const s of scenes) s.el.style.display = t >= s.t0 && t < s.t1 ? "block" : "none";
    apply(t);
    for (const c of counters) {
      const v = V[c.key];
      c.el.textContent = c.digits ? v.toFixed(c.digits) : fmt(v);
    }
    const lit = (t / DUR) * (TICKS - 1);
    ticks.forEach((tk, i) => tk.classList.toggle("on", i <= lit));

    if (t >= T.s2 && t < T.s5) drawMap();
    if (t >= T.s3 && t < T.s4 && cam) {
      const [px, py] = project(bcx[SEL], bcy[SEL], (B[SEL].h * HX + V.sel * 9));
      el.pin.style.transform = `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0)`;
      // cursor: in from the lower right, onto the building, then away
      const c = V.cur;
      const tx = px + 8, ty = py + 26 * 1;
      let cx, cy;
      if (c <= 1) { cx = lerp(1640, tx, c); cy = lerp(1010, ty, c) - Math.sin(c * Math.PI) * 60; }
      else { cx = lerp(tx, tx + 330, c - 1); cy = lerp(ty, ty + 190, c - 1); }
      el.cursor.style.transform = `translate3d(${cx.toFixed(2)}px,${cy.toFixed(2)}px,0) scale(${V.curS.toFixed(3)})`;
      el.cursor.style.opacity = V.curO.toFixed(3);
    }
    if (t >= T.s4 && t < T.s5) {
      let n = 0;
      for (const at of typeAt) if (t >= at) n++;
      el.qty.textContent = TYPED.slice(0, n);
      el.caret.style.opacity = t > 16.8 && t < 17.8 && (n < 4 ? true : Math.floor((t - 17.36) * 2.2) % 2 === 0) ? 1 : 0;
      el.rowsN.textContent = Math.round(V.rowsN);
      el.rowsW.textContent = Math.round(V.rowsN) === 1 ? "row" : "rows";
      el.rowsT.textContent = V.rowsT.toFixed(1);
      // the segmented control's thumb slides and resizes between the two labels
      const k = +el.segThumb.style.getPropertyValue("--w") || 0;
      el.segThumb.style.width = `${lerp(segA.offsetWidth, segB.offsetWidth, k)}px`;
      el.segThumb.style.transform = `translate3d(${(segA.offsetWidth * k).toFixed(2)}px,0,0)`;
      segA.style.color = k < 0.5 ? "#000" : "rgba(255,255,255,.6)";
      segB.style.color = k < 0.5 ? "rgba(255,255,255,.6)" : "#000";
    }
    if (t >= T.s8 - 0.1) {
      drawPlanet(t);
      el.nut.setAttribute("transform", `translate(0 22) scale(${V.nutS.toFixed(4)}) translate(0 -22)`);
      el.nut.style.opacity = V.nutO.toFixed(3);
      el.cap.setAttribute("transform", `translate(0 ${V.capY.toFixed(3)})`);
      el.cap.style.opacity = V.capO.toFixed(3);
      planetDrawn = true;
    } else if (planetDrawn) {
      pctx.clearRect(0, 0, W, H);
      planetDrawn = false;
    }
  }

  /* ================= clock ================= */
  window.FILM = { DUR, FPS, W, H, CUES };
  window.seek = (t) => frame(clamp(t, 0, DUR));
  window.ready = document.fonts.ready.then(async () => {
    // an embedded font does not load until something uses it; ask for every weight before frame 0
    await Promise.all(["300 40px 'Host Grotesk'", "400 40px 'Host Grotesk'", "500 40px 'Host Grotesk'", "700 40px 'Host Grotesk'", "400 16px 'Geist Mono'"].map((f) => document.fonts.load(f)));
    const img = $("#dash");
    if (!img.complete) await new Promise((r) => { img.onload = img.onerror = r; });
    seek(0);
    return true;
  });

  if (!RENDER) {
    const stage = el.stage;
    const fit = () => {
      const k = Math.min(innerWidth / W, innerHeight / H);
      stage.style.transformOrigin = "0 0";
      stage.style.left = `${(innerWidth - W * k) / 2}px`;
      stage.style.top = `${(innerHeight - H * k) / 2}px`;
      stage.style.scale = k;
    };
    addEventListener("resize", fit); fit();
    const audio = new Audio("out/audio.m4a");
    audio.loop = true;
    let t0 = performance.now(), sound = false;
    const q = new URLSearchParams(location.search);
    const still = q.get("t");
    window.ready.then(() => {
      if (still !== null) return seek(+still);
      const loop = () => {
        seek(sound ? audio.currentTime : ((performance.now() - t0) / 1000) % DUR);
        requestAnimationFrame(loop);
      };
      loop();
    });
    const toggle = () => {
      sound = !sound;
      if (sound) { audio.currentTime = 0; audio.play().catch(() => { sound = false; }); }
      else { audio.pause(); t0 = performance.now(); }
    };
    addEventListener("click", toggle);
    addEventListener("keydown", (e) => { if (e.code === "Space") toggle(); });
  }
})();
