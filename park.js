/* ============================================================
   Park map (Play): a hand-drawn park where cows sewn from cloth row,
   paint, walk the dog, picnic and chat. Drag any cow scene to move it.
   Ported from the Framer ParkMap component: no background, no project
   labels; the cows can be dragged instead.
   ============================================================ */
(() => {
  const host = document.getElementById("park");
  if (!host) return;

  /* ---------- tiny SVG-string builder (stands in for JSX) ---------- */
  const KEEP_CAMEL = new Set(["viewBox", "preserveAspectRatio", "patternUnits", "patternTransform", "baseFrequency", "numOctaves", "stdDeviation", "xChannelSelector", "yChannelSelector", "in2"]);
  const kebab = (k) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
  const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const flat = (c) => (Array.isArray(c) ? c.map(flat).join("") : c == null || c === false ? "" : String(c));
  function h(tag, props, ...children) {
    let a = "";
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === "style") {
        const css = Object.entries(v).filter(([, x]) => x != null).map(([p, x]) => kebab(p) + ":" + x).join(";");
        if (css) a += ` style="${esc(css)}"`;
      } else {
        const name = k === "className" ? "class" : KEEP_CAMEL.has(k) ? k : kebab(k);
        a += ` ${name}="${esc(v)}"`;
      }
    }
    return `<${tag}${a}>${flat(children)}</${tag}>`;
  }

  const uid = "pk";

  /* ---------- scenes (one per former project slot) ---------- */
  const SLOTS = [
    { kind: "boat", c: [34, 52], label: "Cow rowing a boat" },
    { kind: "easel", c: [84, 70], label: "Cow painting at an easel" },
    { kind: "dog", c: [58, 84], label: "Cow walking a dog" },
    { kind: "picnic", c: [19, 76], label: "Cows having a picnic" },
    { kind: "bench", c: [72, 36], label: "Cows chatting on a bench" },
  ];
  const SCENE_SCALE = 1.6;

  /* ---------- geometry helpers ---------- */
  const U = 6.4;
  const CX = Math.cos(Math.PI / 6);
  const iso = (x, y, z = 0) => [(x - y) * CX * U, (x + y) * 0.5 * U - z * U];
  const f = (n) => Math.round(n * 10) / 10;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const poly = (pts, close = true) => "M" + pts.map((p) => f(p[0]) + " " + f(p[1])).join("L") + (close ? "Z" : "");
  function smooth(pts, close = true) {
    const n = pts.length;
    const g = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    const last = close ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + (close ? "Z" : "");
  }
  function blob(cx, cy, rx, ry, r, n = 18, irr = 0.16) {
    const p1 = r() * 6.28, p2 = r() * 6.28;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 1 + irr * (0.6 * Math.sin(2 * a + p1) + 0.4 * Math.sin(3 * a + p2)) + (r() - 0.5) * 0.06;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    return pts;
  }
  function inPoly(p, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const bbox = (pts) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    return [a, b, c, d];
  };
  const proj = (pts, z = 0) => pts.map(([x, y]) => iso(x, y, z));
  const circ = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
  const roughCirc = (x, y, r, rnd, n = 14) => {
    const pts = [];
    const ph = rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + 0.07 * Math.sin(5 * a + ph) + (rnd() - 0.5) * 0.12);
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    return smooth(pts);
  };
  const isoEll = (x, y, z, r) => {
    const [cx, cy] = iso(x, y, z);
    const rx = r * Math.SQRT2 * CX * U, ry = r * Math.SQRT2 * 0.5 * U;
    return { cx, cy, rx, ry, d: `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(rx * 2)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-rx * 2)} 0Z` };
  };
  // coloured-pencil zigzag shading inside a region
  function scribble(r, inside, box, count, ang, len, gap = 1.5, passes = 3, spread = 0.45) {
    let d = "";
    let made = 0, tries = 0;
    while (made < count && tries < count * 8) {
      tries++;
      const p = [box[0] + r() * (box[2] - box[0]), box[1] + r() * (box[3] - box[1])];
      if (!inside(p)) continue;
      made++;
      const a = ang + (r() - 0.5) * spread;
      const L = len * (0.6 + r() * 0.7);
      const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
      let x = p[0], y = p[1];
      d += `M${f(x)} ${f(y)}`;
      for (let k = 0; k < passes; k++) {
        const s = k % 2 ? -1 : 1;
        x += dx * L * s + nx * gap;
        y += dy * L * s + ny * gap;
        d += `L${f(x)} ${f(y)}`;
      }
    }
    return d;
  }

  /* ---------- colour ---------- */
  const hex = (hx) => {
    const m = (hx || "#000").replace("#", "");
    const v = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
  };
  const mix = (a, b, t) => {
    const A = hex(a), B2 = hex(b);
    return "#" + A.map((v, i) => Math.round(v + (B2[i] - v) * t).toString(16).padStart(2, "0")).join("");
  };
  const palette = (base) => ({
    b: base,
    l: mix(base, "#FFFFFF", 0.42),
    ll: mix(base, "#FFFFFF", 0.75),
    lll: mix(base, "#FFFFFF", 0.88),
    d: mix(base, "#0B1640", 0.32),
    dd: mix(base, "#0B1640", 0.6),
  });
  const C = {
    ground: "#A3C26F", groundLt: "#B8D287", groundDk: "#8DB060",
    soil: "#C99A6E", soilDk: "#9D7148", tuft: "#5E8A3E",
    pale: "#C2D69A", lime: "#C9D97A", mid: "#6FA358", leaf: "#4F8C4C", dark: "#2C6B4E", olive: "#8DAA4A", teal: "#3E7D6C",
    pink: "#EFA7BF", pinkDk: "#D9789C", coral: "#D9785F", orange: "#E9794A",
    trunk: "#5A4638", water: "#7DB7D9", waterLt: "#ACD3E8", wood: "#D9B583", woodDk: "#A9814F",
    white: "#FFFFFF", cream: "#FBF4E6", out: "#2A2230", muzzle: "#F4AFBB",
    flowers: ["#FFFFFF", "#F6CF45", "#E9604A", "#F1A0BE", "#A58FE0", "#F09A3E"],
  };

  /* ---------- characters: cows and dogs sewn from cloth ---------- */
  const FAB = "#FBF8F1";
  const FUZZ = "#DDB0BE";
  const ST = "#1F1A1D";
  const STITCH = "2.6 0.8";
  const rr = (x, y, w, hh, r) => ({
    d: `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + hh - r}Q${x + w} ${y + hh} ${x + w - r} ${y + hh}H${x + r}Q${x} ${y + hh} ${x} ${y + hh - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`,
  });
  const ell = (cx, cy, rx, ry) => ({ d: `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z` });

  function patch(shapes, limbs, extra, front) {
    const limbD = (a, b) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2 + (b[0] > a[0] ? -1 : 1)} ${(a[1] + b[1]) / 2 + 1} ${b[0]} ${b[1]}`;
    return [
      // cloth backing with a frayed, slightly pink edge
      h("g", { filter: `url(#fray${uid})` },
        shapes.map((s) => h("path", { d: s.d, fill: FUZZ, stroke: FUZZ, strokeWidth: 7.5, strokeLinejoin: "round", opacity: 0.75 })),
        limbs.map((l) => h("path", { d: limbD(l.a, l.b), stroke: FUZZ, strokeWidth: 12, strokeLinecap: "round", fill: "none", opacity: 0.75 })),
        shapes.map((s) => h("path", { d: s.d, fill: FAB, stroke: FAB, strokeWidth: 6, strokeLinejoin: "round" })),
        limbs.map((l) => h("path", { d: limbD(l.a, l.b), stroke: FAB, strokeWidth: 10.6, strokeLinecap: "round", fill: "none" }))),
      // stitched drawing on top
      shapes.map((s) => h("path", { d: s.d, fill: FAB, stroke: ST, strokeWidth: 0.95, strokeDasharray: STITCH, strokeLinejoin: "round" })),
      extra,
      limbs.map((l) => h("g", null,
        h("path", { d: limbD(l.a, l.b), stroke: ST, strokeWidth: 5, strokeLinecap: "round", fill: "none", strokeDasharray: STITCH }),
        h("path", { d: limbD(l.a, l.b), stroke: FAB, strokeWidth: 3.1, strokeLinecap: "round", fill: "none" }))),
      front,
    ];
  }

  // an upright cow doing human things
  function cow(x, y, o) {
    const s = o.s || 1;
    const dy = o.pose === "sit" ? 7 : 0;
    const shL = [-9, -33 + dy], shR = [9, -33 + dy];
    const aL = o.armL || [-4, 12], aR = o.armR || [4, 12];
    const hL = [shL[0] + aL[0], shL[1] + aL[1]], hR = [shR[0] + aR[0], shR[1] + aR[1]];
    const legs = o.pose === "sit" ? [rr(-8, -10, 6, 10, 2), rr(2, -10, 6, 10, 2)] : [rr(-7.5, -16, 5.6, 16, 2), rr(1.9, -16, 5.6, 16, 2)];
    const body = rr(-11, -37 + dy, 22, 25, 8);
    const ears = [{ d: `M-9 ${-50 + dy}Q-17 ${-53 + dy} -18 ${-48 + dy}Q-14 ${-45 + dy} -9 ${-46 + dy}Z` }, { d: `M9 ${-50 + dy}Q17 ${-53 + dy} 18 ${-48 + dy}Q14 ${-45 + dy} 9 ${-46 + dy}Z` }];
    const horns = [{ d: `M-6 ${-55 + dy}Q-8 ${-60 + dy} -11 ${-60 + dy}Q-9 ${-57 + dy} -8.5 ${-54 + dy}Z` }, { d: `M6 ${-55 + dy}Q8 ${-60 + dy} 11 ${-60 + dy}Q9 ${-57 + dy} 8.5 ${-54 + dy}Z` }];
    const head = rr(-9.5, -56 + dy, 19, 17, 7);
    const muzzle = ell(0, -41 + dy, 9, 5.2);
    const stitch = { stroke: ST, strokeWidth: 0.95, strokeDasharray: STITCH };
    const hat = o.hat === "cap"
      ? [h("path", { d: `M-9 ${-51 + dy}Q0 ${-62 + dy} 9 ${-51 + dy}Z`, fill: o.hatColor, ...stitch }), h("path", { d: `M6 ${-51.5 + dy}h8`, stroke: o.hatColor, strokeWidth: 2.6, strokeLinecap: "round" })]
      : o.hat === "beret"
      ? [h("ellipse", { cx: 1.5, cy: -55 + dy, rx: 10, ry: 3.8, fill: o.hatColor, ...stitch, transform: `rotate(-8 1.5 ${-55 + dy})` }), h("path", { d: `M2 ${-58.8 + dy}v-2.4`, stroke: ST, strokeWidth: 1.2, strokeLinecap: "round" })]
      : o.hat === "sun"
      ? [h("ellipse", { cx: 0, cy: -53 + dy, rx: 14, ry: 3.4, fill: o.hatColor, ...stitch }), h("path", { d: `M-7 ${-53 + dy}Q0 ${-63 + dy} 7 ${-53 + dy}Z`, fill: o.hatColor, ...stitch })]
      : [];
    const sew = (d, w = 0.95) => h("path", { d, fill: "none", stroke: ST, strokeWidth: w, strokeDasharray: STITCH, strokeLinecap: "round" });
    const extra = [
      // a stitched patch-spot and belly line
      sew(`M-8 ${-33 + dy}q4 -2 6 1q1 4 -3 5q-4 0 -3 -6`),
      sew(`M3 ${-22 + dy}q5 -1 6 2q0 4 -5 3`),
      o.scarf ? h("rect", { x: -9, y: -39 + dy, width: 18, height: 4.4, rx: 2.2, fill: o.scarf, stroke: ST, strokeWidth: 0.9, strokeDasharray: STITCH }) : null,
      o.scarf ? h("path", { d: `M3 ${-35.5 + dy}l2 8l3 -1l-2 -7Z`, fill: o.scarf, stroke: ST, strokeWidth: 0.8, strokeDasharray: STITCH }) : null,
      o.badge ? h("path", { d: `M-5 ${-37 + dy}L0 ${-27 + dy}L5 ${-37 + dy}`, stroke: o.badge, strokeWidth: 1.2, fill: "none" }) : null,
      o.badge ? h("rect", { x: -3.6, y: -28 + dy, width: 7.2, height: 8, rx: 1, fill: o.badge, stroke: ST, strokeWidth: 0.8, strokeDasharray: "1.6 1" }) : null,
    ];
    const front = [
      o.holdL ? h("g", { transform: `translate(${hL[0]} ${hL[1]})` }, o.holdL) : null,
      o.holdR ? h("g", { transform: `translate(${hR[0]} ${hR[1]})` }, o.holdR) : null,
      // head drawn last so it sits on top of the arms
      h("g", null,
        [...ears, ...horns, head].map((sh) => h("path", { d: sh.d, fill: FAB, ...stitch, strokeLinejoin: "round" })),
        sew(`M-9 ${-52 + dy}q5 -1 6 3q0 3 -5 3`),
        h("path", { d: muzzle.d, fill: FAB, ...stitch }),
        h("path", { d: `M-3.6 ${-41.5 + dy}v1.6M3.6 ${-41.5 + dy}v1.6`, stroke: ST, strokeWidth: 1.3, strokeLinecap: "round" }),
        h("path", { d: `M-6 ${-48.4 + dy}h3.4M2.6 ${-48.4 + dy}h3.4`, stroke: ST, strokeWidth: 1.5, strokeLinecap: "round" }),
        hat),
    ];
    const tail = { d: `M10 ${-18 + dy}q6 0 6 8q0 1.5 -1.2 1.5q-1.2 0 -1.2 -1.5q0 -5 -3.6 -6Z` };
    return h("g", { transform: `translate(${f(x)} ${f(y)}) scale(${o.flip ? -s : s} ${s})` },
      h("g", { className: o.anim || null },
        patch([tail, ...legs, body, ...ears, ...horns, head], [{ a: shL, b: hL }, { a: shR, b: hR }], extra, front)));
  }

  function dog(x, y, s, flip, collar) {
    const shapes = [
      { d: "M-8 -9q-5 -2 -6 -8q1.5 -1 2.4 0q0.6 4 4.6 5.6Z" },
      rr(-7, -8, 3.4, 8, 1.4), rr(-2.4, -8, 3.4, 8, 1.4), rr(2.6, -8, 3.4, 8, 1.4), rr(6, -8, 3.4, 8, 1.4),
      ell(0, -8.5, 9.5, 4.8),
      ell(9, -12.5, 4.6, 4.4),
      { d: "M12 -13.5h4.2q1.2 2 -1 3h-3.4Z" },
      { d: "M6.6 -15.8q-3 0.6 -2 5.4q1.6 0 2.4 -1.6Z" },
    ];
    const extra = [
      h("path", { d: "M9.4 -13.2h1.8", stroke: ST, strokeWidth: 1.3, strokeLinecap: "round" }),
      h("circle", { cx: 15.6, cy: -12.2, r: 0.9, fill: ST }),
      collar ? h("path", { d: "M5.6 -9.6q3 1.8 6.4 0", stroke: collar, strokeWidth: 1.8, fill: "none", strokeLinecap: "round" }) : null,
    ];
    return h("g", { transform: `translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})` }, patch(shapes, [], extra, []));
  }

  /* ---------- scene builder ---------- */
  function buildScene(seed, B) {
    const r = rng(seed);
    const items = []; // { depth, layer, node, sway? }
    const path = (d, fill, stroke, w, extra = {}) =>
      h("path", { d, fill: fill || "none", stroke: stroke || "none", strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round", ...extra });
    const G_ = (...nodes) => h("g", null, nodes);
    // layers: 0 watercolour wash, 3 pencil, 4 crisp ground details, 1 standing (depth sorted)
    const wash = (...n) => items.push({ depth: 0, layer: 0, node: G_(...n) });
    const pencil = (...n) => items.push({ depth: 0, layer: 3, node: G_(...n) });
    const detail = (...n) => items.push({ depth: 0, layer: 4, node: G_(...n) });
    const stand = (depth, nodes, sway) => items.push({ depth, layer: 1, node: G_(...nodes), sway });
    const pat = (n) => `url(#${n}${uid})`;

    const used = SLOTS;
    const pondPlan = blob(35, 51, 14.5, 10.5, r, 22, 0.14);
    const meadows = [blob(92, 80, 6, 5, r, 18, 0.25), blob(93, 44, 5, 6, r, 16, 0.25), blob(8, 42, 5, 7, r, 16, 0.25), blob(42, 76, 6, 4.5, r, 16, 0.3), blob(66, 58, 5, 4, r, 16, 0.3)];
    const nearScene = (p, d = 9) => used.some((s) => s.kind !== "boat" && Math.hypot(p[0] - s.c[0], p[1] - s.c[1]) < d);

    const trees = [
      { x: 52, y: 4, h: 15, R: 24, col: C.dark, kind: "cone" },
      { x: 64, y: 6, h: 11, R: 22, col: C.pink, kind: "blossom" },
      { x: 98, y: 16, h: 13, R: 26, col: C.pale, kind: "cloud" },
      { x: 7, y: 12, h: 14, R: 30, col: C.lime, kind: "cloud" },
      { x: 4, y: 54, h: 11, R: 22, col: C.coral, kind: "line" },
      { x: 97, y: 56, h: 12, R: 22, col: C.olive, kind: "cloud" },
      { x: 40, y: 7, h: 16, R: 30, col: C.mid, kind: "pixel" },
      { x: 90, y: 7, h: 13, R: 18, col: C.teal, kind: "cone" },
      { x: 2, y: 34, h: 10, R: 18, col: C.dark, kind: "cone" },
      { x: 14, y: 97, h: 9, R: 17, col: C.pink, kind: "blossom" },
      { x: 58, y: 26, h: 10, R: 18, col: C.leaf, kind: "cloud" },
      { x: 44, y: 34, h: 10, R: 18, col: C.olive, kind: "cone" },
      { x: 4, y: 84, h: 9, R: 17, col: C.teal, kind: "cone" },
      { x: 86, y: 26, h: 9, R: 16, col: C.pink, kind: "blossom" },
      // a grove fills the corner where the kite scene used to be
      { x: 15, y: 19, h: 16, R: 34, col: C.dark, kind: "pixel" },
      { x: 28, y: 12, h: 18, R: 34, col: C.leaf, kind: "cloud" },
      { x: 32, y: 27, h: 12, R: 26, col: C.pink, kind: "blossom" },
      { x: 19, y: 33, h: 12, R: 24, col: C.teal, kind: "cone" },
      { x: 36, y: 15, h: 13, R: 26, col: C.pale, kind: "cloud" },
    ];

    /* organic ground outline */
    const content = [
      ...used.flatMap((s) => [[s.c[0] + 8, s.c[1] + 8], [s.c[0] - 8, s.c[1] + 8], [s.c[0] + 8, s.c[1] - 8]]),
      ...pondPlan, ...meadows.flat(), ...trees.map((t) => [t.x, t.y]), [50, 100], [100, 80], [20, 96],
    ];
    const GC = [52, 52];
    const N = 96;
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    let rad = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      let req = 0;
      for (const p of content) {
        const dx = p[0] - GC[0], dy = p[1] - GC[1];
        let da = Math.abs(Math.atan2(dy, dx) - a);
        if (da > Math.PI) da = Math.PI * 2 - da;
        if (da < 0.3) req = Math.max(req, Math.hypot(dx, dy) * Math.cos(da) + 6);
      }
      const base = 50 * (1 + 0.09 * Math.sin(2 * a + ph[0]) + 0.06 * Math.sin(3 * a + ph[1]) + 0.04 * Math.sin(5 * a + ph[2]));
      rad.push(Math.max(base, req));
    }
    for (let pass = 0; pass < 4; pass++) rad = rad.map((v, i) => Math.max(v, (rad[(i + N - 1) % N] + 2 * v + rad[(i + 1) % N]) / 4));
    for (let pass = 0; pass < 3; pass++) rad = rad.map((v, i) => (rad[(i + N - 1) % N] + 2 * v + rad[(i + 1) % N]) / 4 + 0.4);
    const G = rad.map((v, i) => {
      const a = (i / N) * Math.PI * 2;
      return [GC[0] + Math.cos(a) * v, GC[1] + Math.sin(a) * v];
    });
    const inGround = (p) => inPoly(p, G);
    const GS = proj(G);

    // earth edge, washes of grass
    {
      const T = -2.2;
      let face = "", strata = "";
      for (let i = 0; i < N; i++) {
        const a = G[i], b = G[(i + 1) % N];
        let nx = b[1] - a[1], ny = -(b[0] - a[0]);
        const mx = (a[0] + b[0]) / 2 - GC[0], my = (a[1] + b[1]) / 2 - GC[1];
        if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
        if (nx + ny <= 0) continue;
        face += poly([iso(a[0], a[1], 0), iso(b[0], b[1], 0), iso(b[0], b[1], T), iso(a[0], a[1], T)]);
        const u = iso(a[0], a[1], T * 0.55), v = iso(b[0], b[1], T * 0.55);
        strata += `M${f(u[0])} ${f(u[1])}L${f(v[0])} ${f(v[1])}`;
      }
      wash(path(face, C.soil, C.soil, 0.8));
      pencil(path(strata, undefined, C.soilDk, 1, { strokeDasharray: "4 5" }));
    }
    wash(path(poly(GS), C.ground));
    for (let i = 0; i < 12; i++) {
      const b = blob(4 + r() * 94, 4 + r() * 94, 8 + r() * 13, 6 + r() * 10, r, 16, 0.35).filter(inGround);
      if (b.length > 6) wash(path(smooth(proj(b)), i % 3 === 0 ? C.lime : i % 2 ? C.groundLt : C.groundDk, undefined, 0, { opacity: 0.7 }));
    }
    // pond water
    wash(path(smooth(proj(pondPlan)), C.water));
    wash(path(smooth(proj(blob(36, 50.5, 8, 5.6, r, 14, 0.3))), C.waterLt, undefined, 0, { opacity: 0.85 }));
    // meadows
    for (const m of meadows) wash(path(smooth(proj(m)), C.lime, undefined, 0, { opacity: 0.9 }));

    // coloured-pencil hatching over the lawn
    {
      const inside = (q) => inPoly(q, GS) && !inPoly(q, proj(pondPlan));
      const bb = bbox(GS);
      pencil(
        path(scribble(r, inside, bb, 520, -0.95, 10, 1.6, 3), undefined, "#6F9447", 0.8, { opacity: 0.38 }),
        path(scribble(r, inside, bb, 260, -0.6, 8, 1.4, 3), undefined, "#D6E59A", 0.9, { opacity: 0.55 }),
        path(scribble(r, (q) => inPoly(q, proj(pondPlan)), bbox(proj(pondPlan)), 60, -0.15, 9, 1.4, 3, 0.2), undefined, "#4E8CB8", 0.8, { opacity: 0.45 }),
        path(poly(GS), undefined, "#5F7E3D", 1.1, { opacity: 0.7 }),
        path(poly(GS.map(([x, y], i) => [x + Math.sin(i * 1.7) * 1.4, y + Math.cos(i * 2.3) * 1.2])), undefined, "#5F7E3D", 0.6, { opacity: 0.5 }),
        path(smooth(proj(pondPlan)), undefined, "#3F79A6", 1, { opacity: 0.7 }),
      );
    }
    detail(path(poly(GS), pat("half")));

    /* pond details */
    {
      let rd = "";
      for (let i = 0; i < 12; i++) {
        const p = [24 + r() * 20, 45 + r() * 14];
        if (!inPoly(p, pondPlan)) continue;
        const [x, y] = iso(p[0], p[1]), l = 4 + r() * 7;
        rd += `M${f(x - l)} ${f(y)}q${f(l / 2)} -1.4 ${f(l)} 0t${f(l)} 0`;
      }
      let reeds = "";
      for (let i = 0; i < 90; i++) {
        const j = Math.floor(r() * pondPlan.length);
        const a = pondPlan[j], b = pondPlan[(j + 1) % pondPlan.length], t = r();
        const [x, y] = iso(a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 1.6, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 1.6);
        reeds += `M${f(x)} ${f(y)}q${f((r() - 0.5) * 3)} -4 ${f((r() - 0.5) * 4)} ${f(-5 - r() * 6)}`;
      }
      let pads = "", lil = "";
      for (let i = 0; i < 12; i++) {
        const p = [24 + r() * 8, 44 + r() * 8];
        if (inPoly(p, pondPlan)) { const e = isoEll(p[0], p[1], 0, 0.6); pads += e.d; if (r() < 0.4) lil += circ(e.cx, e.cy - 1, 1.3); }
      }
      detail(path(rd, undefined, C.white, 1.1, { opacity: 0.85 }), path(reeds, undefined, C.leaf, 1, { opacity: 0.9 }), path(pads, C.mid, C.leaf, 0.5), path(lil, C.pink));
    }

    /* grass tufts and big flower blooms */
    {
      let tufts = "";
      for (let i = 0, made = 0; i < 1600 && made < 140; i++) {
        const p = [-6 + r() * 112, -6 + r() * 112];
        if (!inGround(p) || inPoly(p, pondPlan) || nearScene(p, 7)) continue;
        made++;
        const [x, y] = iso(p[0], p[1]);
        for (let j = -2; j <= 2; j++) tufts += `M${f(x)} ${f(y)}q${f(j * 0.6)} -2 ${f(j * 1.4)} ${f(-3 - r() * 2.5)}`;
      }
      detail(path(tufts, undefined, C.tuft, 0.9, { opacity: 0.7 }));
      const fl = [];
      meadows.forEach((m, mi) => {
        const cx = m.reduce((a, p) => a + p[0], 0) / m.length, cy = m.reduce((a, p) => a + p[1], 0) / m.length;
        for (let i = 0; i < 260 && fl.length < (mi + 1) * 34; i++) {
          const p = [cx - 8 + r() * 16, cy - 8 + r() * 16];
          if (!inPoly(p, m)) continue;
          const n = Math.sin(p[0] * 0.4) + Math.cos(p[1] * 0.45);
          const ci = Math.abs(Math.floor((n + 2) * 1.5 + (r() < 0.25 ? r() * 3 : 0))) % C.flowers.length;
          const [x, y] = iso(p[0], p[1]);
          fl.push({ x, y: y - 5 - r() * 5, s: 3 + r() * 2, c: C.flowers[ci], spike: r() < 0.18 });
        }
      });
      fl.sort((a, b) => a.y - b.y);
      const byC = {};
      let centers = "", stems = "", leaves = "";
      for (const b of fl) {
        stems += `M${f(b.x)} ${f(b.y + b.s * 2.4)}L${f(b.x)} ${f(b.y)}`;
        leaves += `M${f(b.x)} ${f(b.y + b.s * 1.9)}q${f(-b.s)} ${f(-b.s * 0.3)} ${f(-b.s * 1.3)} ${f(-b.s * 1.1)}`;
        if (b.spike) {
          for (let j = 0; j < 6; j++) byC[b.c] = (byC[b.c] || "") + circ(b.x + (j % 2 ? 0.6 : -0.6), b.y - j * b.s * 0.7, b.s * (0.55 - j * 0.05));
        } else {
          for (let j = 0; j < 5; j++) {
            const a = (j / 5) * Math.PI * 2 - Math.PI / 2;
            byC[b.c] = (byC[b.c] || "") + circ(b.x + Math.cos(a) * b.s * 0.62, b.y + Math.sin(a) * b.s * 0.62, b.s * 0.48);
          }
          centers += circ(b.x, b.y, b.s * 0.32);
        }
      }
      detail(
        path(stems, undefined, C.leaf, 0.8),
        path(leaves, undefined, C.leaf, 0.9),
        ...Object.entries(byC).map(([c, d]) => path(d, c, "rgba(40,30,60,0.22)", 0.4)),
        path(centers, "#EDB21F", "#B98410", 0.3),
      );
    }

    /* shrubs */
    for (let i = 0, made = 0; i < 1400 && made < 38; i++) {
      const p = [-4 + r() * 108, -4 + r() * 108];
      if (!inGround(p) || inPoly(p, pondPlan) || nearScene(p, 11) || Math.hypot(p[0] - 34, p[1] - 52) < 15) continue;
      made++;
      const [sx, sy] = iso(p[0], p[1]);
      const R = 5 + r() * 6;
      const col = made % 7 === 0 ? C.orange : [C.mid, C.leaf, C.olive, C.pale, C.dark][Math.floor(r() * 5)];
      let d = "";
      const cs = [];
      for (let j = 0; j < 4; j++) { const c = [sx + (r() - 0.5) * R * 1.2, sy - R * 0.55 + (r() - 0.5) * R * 0.4, R * (0.45 + r() * 0.3)]; cs.push(c); d += roughCirc(c[0], c[1], c[2], r, 11); }
      const ins = (q) => cs.some(([x, y, rr2]) => Math.hypot(q[0] - x, q[1] - y) < rr2 * 0.95);
      const fls = [];
      const fc = C.flowers[Math.floor(r() * C.flowers.length)];
      if (col !== C.orange && r() < 0.5) for (let j = 0; j < 6; j++) fls.push(circ(sx + (r() - 0.5) * R * 1.6, sy - R * (0.2 + r() * 0.9), 1.4 + r()));
      stand(p[0] + p[1], [
        path(d, col, undefined, 0, { opacity: 0.92 }),
        path(d, pat("speck")),
        path(scribble(r, ins, [sx - R * 1.4, sy - R * 1.6, sx + R * 1.4, sy + R * 0.3], R * 1.4, -1.0, R * 0.35, 1.2), undefined, mix(col, "#000000", 0.25), 0.7, { opacity: 0.6 }),
        path(fls.join(""), fc, "rgba(0,0,0,0.12)", 0.4),
      ]);
    }

    /* trees with watercolour glazes and pencil shading */
    const treeNode = (t0) => {
      const t = { ...t0, R: t0.R * 1.65 };
      const base = iso(t.x, t.y, 0);
      const top = iso(t.x, t.y, t.h);
      const out = [];
      const shade = mix(t.col, "#10200A", 0.3);
      out.push(path(isoEll(t.x + 0.6, t.y - 0.4, 0, t.R / 14).d, "rgba(40,70,20,0.2)"));
      const w0 = Math.max(1.6, t.R * 0.08);
      const trunkTop = t.kind === "cone" ? top[1] + t.R * 0.4 : top[1] + t.R * 0.15;
      const trunkCol = t.kind === "pixel" || t.kind === "cone" ? C.dark : t.kind === "line" ? t.col : C.trunk;
      const trunk = `M${f(base[0] - w0)} ${f(base[1])}Q${f(base[0] - w0 * 0.4)} ${f((base[1] + trunkTop) / 2)} ${f(top[0] - w0 * 0.35)} ${f(trunkTop)}L${f(top[0] + w0 * 0.35)} ${f(trunkTop)}Q${f(base[0] + w0 * 0.4)} ${f((base[1] + trunkTop) / 2)} ${f(base[0] + w0)} ${f(base[1])}Z`;
      let branches = "";
      for (let j = 0; j < 5; j++) {
        const yy = base[1] - (base[1] - trunkTop) * (0.45 + r() * 0.5);
        const s = j % 2 ? 1 : -1;
        const bx = base[0] + (top[0] - base[0]) * 0.5;
        branches += `M${f(bx)} ${f(yy)}q${f(s * t.R * 0.2)} ${f(-t.R * 0.1)} ${f(s * t.R * (0.3 + r() * 0.3))} ${f(-t.R * (0.25 + r() * 0.3))}`;
      }
      if (t.kind === "cloud" || t.kind === "pixel") {
        out.push(path(trunk, trunkCol));
        let cd = "";
        const circles = [];
        for (let j = 0; j < 8; j++) {
          const a = r() * 6.28, d = r() * t.R * 0.5;
          circles.push([top[0] + Math.cos(a) * d, top[1] + Math.sin(a) * d * 0.85 - t.R * 0.1, t.R * (0.4 + r() * 0.24)]);
        }
        for (const c of circles) cd += roughCirc(c[0], c[1], c[2], r);
        const ins = (q) => circles.some(([x, y, rr2]) => Math.hypot(q[0] - x, q[1] - y) < rr2 * 0.95);
        const bb = [top[0] - t.R * 1.2, top[1] - t.R * 1.3, top[0] + t.R * 1.2, top[1] + t.R * 1.1];
        if (t.kind === "pixel") {
          out.push(path(cd, t.col, undefined, 0, { opacity: 0.35 }));
          out.push(path(cd, pat("cross")));
          out.push(path(branches, undefined, C.dark, 1.6));
        } else {
          out.push(path(cd, t.col, undefined, 0, { opacity: 0.95 }));
          // a darker watercolour glaze pooled on the shaded side
          let glaze = "";
          for (let j = 0; j < 3; j++) glaze += roughCirc(top[0] + t.R * (0.15 + r() * 0.3), top[1] + t.R * (0.1 + r() * 0.3), t.R * (0.3 + r() * 0.15), r, 12);
          out.push(path(glaze, shade, undefined, 0, { opacity: 0.22 }));
          out.push(path(cd, pat("speck")));
          out.push(path(scribble(r, ins, bb, t.R * t.R * 0.035, -0.9, t.R * 0.22, 1.5), undefined, shade, 0.8, { opacity: 0.5 }));
          let wl = "";
          for (let j = 0; j < 4; j++) {
            const c = circles[j];
            wl += smooth(blob(c[0] + (r() - 0.5) * c[2] * 0.6, c[1] + (r() - 0.5) * c[2] * 0.6, c[2] * 0.32, c[2] * 0.24, r, 12, 0.35));
          }
          out.push(path(wl, undefined, C.white, 1, { opacity: 0.85 }));
        }
      } else if (t.kind === "cone") {
        const H = t.R * 2.4;
        const apex = [top[0], top[1] - H * 0.55];
        const pts = [];
        const steps = 9;
        for (let j = 0; j <= steps; j++) {
          const tt = j / steps;
          pts.push([apex[0] + t.R * 0.62 * Math.pow(tt, 0.85) * (1 + (j % 2 ? 0.12 : -0.04) + (r() - 0.5) * 0.06), apex[1] + tt * H]);
        }
        for (let j = steps; j >= 0; j--) {
          const tt = j / steps;
          pts.push([apex[0] - t.R * 0.62 * Math.pow(tt, 0.85) * (1 + (j % 2 ? 0.12 : -0.04) + (r() - 0.5) * 0.06), apex[1] + tt * H]);
        }
        out.push(path(`M${f(base[0])} ${f(base[1])}L${f(apex[0])} ${f(apex[1] + H)}`, undefined, trunkCol, w0 * 1.3));
        out.push(path(smooth(pts), t.col));
        out.push(path(smooth(pts), pat("speck")));
        const ins = (q) => inPoly(q, pts) && q[0] > apex[0] - 2;
        out.push(path(scribble(r, ins, bbox(pts), t.R * 2.2, -1.2, t.R * 0.2, 1.3), undefined, shade, 0.8, { opacity: 0.5 }));
        let ch = "";
        for (let j = 1; j < 5; j++) {
          const yy = apex[1] + H * (j / 5.2), w = t.R * 0.62 * Math.pow(j / 5.2, 0.85) * 0.55;
          ch += `M${f(apex[0] - w)} ${f(yy + w * 0.5)}L${f(apex[0])} ${f(yy)}L${f(apex[0] + w)} ${f(yy + w * 0.5)}`;
        }
        out.push(path(ch, undefined, C.white, 1, { opacity: 0.6 }));
      } else if (t.kind === "blossom") {
        out.push(path(trunk, C.trunk));
        out.push(path(branches, undefined, C.trunk, 1.3));
        let haze = "", d1 = "", d2 = "", d3 = "";
        for (let j = 0; j < 7; j++) {
          const a = r() * 6.28, d = r() * t.R * 0.55;
          const cx = top[0] + Math.cos(a) * d, cy = top[1] + Math.sin(a) * d * 0.8 - t.R * 0.15;
          haze += roughCirc(cx, cy, t.R * 0.34, r, 11);
          for (let q = 0; q < 16; q++) {
            const aa = r() * 6.28, dd = Math.sqrt(r()) * t.R * 0.36;
            const s = circ(cx + Math.cos(aa) * dd, cy + Math.sin(aa) * dd, 1.3 + r() * 1.3);
            const pick = r();
            if (pick < 0.5) d1 += s;
            else if (pick < 0.85) d2 += s;
            else d3 += s;
          }
        }
        out.push(path(haze, C.pink, undefined, 0, { opacity: 0.4 }));
        out.push(path(d1, C.pink), path(d2, C.pinkDk), path(d3, C.white));
      } else if (t.kind === "line") {
        out.push(path(`M${f(base[0])} ${f(base[1])}L${f(top[0])} ${f(trunkTop)}` + branches, undefined, t.col, 1.3));
        const pts = [];
        const n = 40;
        const p1 = r() * 6;
        for (let j = 0; j < n; j++) {
          const a = (j / n) * Math.PI * 2;
          const rr2 = t.R * (0.62 + 0.08 * Math.sin(3 * a + p1) + 0.06 * Math.sin(9 * a) + (r() - 0.5) * 0.08);
          pts.push([top[0] + Math.cos(a) * rr2, top[1] - t.R * 0.15 + Math.sin(a) * rr2 * 0.92]);
        }
        out.push(path(smooth(pts), t.col, undefined, 0, { opacity: 0.16 }));
        out.push(path(scribble(r, (q) => inPoly(q, pts), bbox(pts), t.R * 1.6, -0.9, t.R * 0.2, 1.5), undefined, t.col, 0.7, { opacity: 0.4 }));
        out.push(path(smooth(pts), undefined, t.col, 1.3));
      }
      return out;
    };
    for (const t of trees) stand(t.x + t.y, treeNode(t), iso(t.x, t.y, 0));


    /* cow scenes */
    const O = C.out;
    const scenes = [];
    used.forEach((s) => {
      let [sx, sy] = iso(s.c[0], s.c[1]);
      if (s.kind === "boat") sx += 32;
      const nodes = [];
      let top = sy - 62;
      let hitR = 52;
      if (s.kind === "boat") {
        // a cow rowing across the pond
        const ripple = `M${f(sx - 52)} ${f(sy + 8)}q12 -4 24 0M${f(sx + 30)} ${f(sy + 10)}q12 -4 24 0M${f(sx - 30)} ${f(sy + 16)}q14 -4 28 0`;
        nodes.push(path(ripple, undefined, C.white, 1.6, { opacity: 0.9 }));
        const oar = (side) => h("g", { className: "pk-oar", style: { transformOrigin: side < 0 ? "70% 30%" : "30% 30%" } },
          h("path", { d: `M${f(sx + side * 12)} ${f(sy - 22)}L${f(sx + side * 44)} ${f(sy + 6)}`, stroke: O, strokeWidth: 3.6, strokeLinecap: "round" }),
          h("path", { d: `M${f(sx + side * 12)} ${f(sy - 22)}L${f(sx + side * 44)} ${f(sy + 6)}`, stroke: C.wood, strokeWidth: 2, strokeLinecap: "round" }),
          h("ellipse", { cx: sx + side * 47, cy: sy + 8.5, rx: 6, ry: 2.6, fill: C.wood, stroke: O, strokeWidth: 1.3, transform: `rotate(${side * 40} ${sx + side * 47} ${sy + 8.5})` }));
        nodes.push(h("g", { className: "pk-boat" },
          h("path", { d: `M${f(sx - 36)} ${f(sy - 6)}Q${f(sx)} ${f(sy - 15)} ${f(sx + 36)} ${f(sy - 6)}Q${f(sx)} ${f(sy - 1)} ${f(sx - 36)} ${f(sy - 6)}Z`, fill: "#8A5A34", stroke: O, strokeWidth: 1.4 }),
          oar(-1),
          oar(1),
          cow(sx, sy - 2, { pose: "sit", armL: [-4, 9], armR: [4, 9], hat: "cap", hatColor: B.b, scarf: B.l }),
          h("path", { d: `M${f(sx - 38)} ${f(sy - 7)}Q${f(sx - 40)} ${f(sy + 6)} ${f(sx - 24)} ${f(sy + 9)}L${f(sx + 24)} ${f(sy + 9)}Q${f(sx + 40)} ${f(sy + 6)} ${f(sx + 38)} ${f(sy - 7)}Q${f(sx)} ${f(sy - 1)} ${f(sx - 38)} ${f(sy - 7)}Z`, fill: B.b, stroke: O, strokeWidth: 1.6, strokeLinejoin: "round" }),
          h("path", { d: `M${f(sx - 34)} ${f(sy + 1)}Q${f(sx)} ${f(sy + 6)} ${f(sx + 34)} ${f(sy + 1)}`, stroke: C.white, strokeWidth: 2, fill: "none" }),
          h("path", { d: `M${f(sx - 30)} ${f(sy - 3)}Q${f(sx)} ${f(sy + 2)} ${f(sx + 30)} ${f(sy - 3)}`, stroke: B.d, strokeWidth: 1, fill: "none", opacity: 0.6 })));
        top = sy - 60;
        hitR = 60;
      } else if (s.kind === "bench") {
        // two cows chatting on a bench, wearing conference badges
        nodes.push(
          path(`M${f(sx - 30)} ${f(sy)}v-10M${f(sx + 30)} ${f(sy)}v-10M${f(sx - 26)} ${f(sy - 10)}v-18M${f(sx + 26)} ${f(sy - 10)}v-18`, undefined, O, 2.2),
          h("rect", { x: sx - 32, y: sy - 30, width: 64, height: 4, rx: 1.5, fill: C.wood, stroke: O, strokeWidth: 1.2 }),
          h("rect", { x: sx - 32, y: sy - 23, width: 64, height: 4, rx: 1.5, fill: C.wood, stroke: O, strokeWidth: 1.2 }));
        nodes.push(cow(sx - 16, sy, { pose: "sit", armL: [-3, 10], armR: [7, 6], badge: B.b, anim: "pk-nod" }));
        nodes.push(cow(sx + 16, sy, { pose: "sit", flip: true, armL: [-3, 10], armR: [6, -2], badge: B.b,
          holdR: h("g", null, h("rect", { x: -1, y: -9, width: 6, height: 10, rx: 1.2, fill: B.dd, stroke: O, strokeWidth: 0.9 }), h("rect", { x: 0.2, y: -7.8, width: 3.6, height: 6.6, fill: B.l })) }));
        nodes.push(h("rect", { x: sx - 34, y: sy - 12, width: 68, height: 4.2, rx: 1.5, fill: C.wood, stroke: O, strokeWidth: 1.2 }));
        const bub = (bx, by) => [
          path(`M${f(bx - 10)} ${f(by - 10)}h20a4 4 0 0 1 4 4v5a4 4 0 0 1 -4 4h-12l-4 4v-4h-4a4 4 0 0 1 -4 -4v-5a4 4 0 0 1 4 -4Z`, C.white, B.b, 1.4),
          path(circ(bx - 4.5, by - 3.5, 1.2) + circ(bx + 0.5, by - 3.5, 1.2) + circ(bx + 5.5, by - 3.5, 1.2), B.b),
        ];
        nodes.push(h("g", { className: "pk-float" }, bub(sx - 30, sy - 66)));
        nodes.push(h("g", { className: "pk-float", style: { animationDelay: "-1.4s" } }, bub(sx + 30, sy - 72)));
        top = sy - 78;
        hitR = 54;
      } else if (s.kind === "dog") {
        // a cow walking her dog past a little signpost
        nodes.push(path(`M${f(sx + 26)} ${f(sy + 2)}v-38`, undefined, O, 2.2));
        nodes.push(path(`M${f(sx + 26)} ${f(sy - 34)}h16l4 4l-4 4h-16Z`, B.b, O, 1.3));
        nodes.push(path(`M${f(sx + 26)} ${f(sy - 24)}h-15l-4 4l4 4h15Z`, B.l, O, 1.3));
        nodes.push(path(`M${f(sx + 30)} ${f(sy - 30)}h8M${f(sx + 22)} ${f(sy - 20)}h-8`, undefined, C.white, 1.4));
        const handX = sx - 6 - 13, handY = sy - 33 + 9;
        nodes.push(h("g", { className: "pk-walk" }, cow(sx - 6, sy, { armL: [-13, 9], armR: [4, 12], scarf: B.b, hat: "sun", hatColor: B.ll })));
        nodes.push(h("g", { className: "pk-walk", style: { animationDelay: "-0.3s" } }, dog(sx - 46, sy + 4, 1.2, true, B.b)));
        nodes.push(path(`M${f(handX)} ${f(handY)}Q${f(sx - 36)} ${f(sy - 4)} ${f(sx - 57)} ${f(sy - 6)}`, undefined, B.b, 1.4));
        top = sy - 64;
      } else if (s.kind === "picnic") {
        // cows sharing coffee on a gingham blanket
        const [cx, cy] = s.c;
        const bl = [iso(cx - 6, cy - 5), iso(cx + 6, cy - 5), iso(cx + 6, cy + 5), iso(cx - 6, cy + 5)];
        nodes.push(path(poly(bl), C.white, O, 1.4));
        let gh = "";
        for (let i = -5; i <= 5; i += 2) { const a = iso(cx + i, cy - 5), b = iso(cx + i, cy + 5); gh += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }
        for (let i = -4; i <= 4; i += 2) { const a = iso(cx - 6, cy + i), b = iso(cx + 6, cy + i); gh += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }
        nodes.push(path(gh, undefined, B.b, 4.2, { opacity: 0.55, strokeLinecap: "butt" }));
        // basket and thermos
        const [bx, by] = iso(cx + 3, cy - 3);
        nodes.push(h("rect", { x: bx - 9, y: by - 9, width: 18, height: 10, rx: 2, fill: C.wood, stroke: O, strokeWidth: 1.3 }));
        nodes.push(path(`M${f(bx - 7)} ${f(by - 9)}q7 -10 14 0`, undefined, O, 1.4));
        nodes.push(path(`M${f(bx - 9)} ${f(by - 5)}h18`, undefined, C.woodDk, 1));
        nodes.push(h("rect", { x: bx + 12, y: by - 14, width: 6, height: 13, rx: 1.6, fill: B.b, stroke: O, strokeWidth: 1.2 }));
        nodes.push(h("rect", { x: bx + 11.4, y: by - 16, width: 7.2, height: 3, rx: 1, fill: B.dd }));
        const mug = h("g", null,
          h("rect", { x: -3, y: -8, width: 6.4, height: 7, rx: 1.2, fill: C.white, stroke: O, strokeWidth: 1.1 }),
          h("path", { d: "M3.4 -6.5q3 0 3 2.5t-3 2.5", stroke: O, strokeWidth: 1.1, fill: "none" }),
          h("rect", { x: -3, y: -6, width: 6.4, height: 2, fill: B.b }),
          h("path", { className: "pk-steam", d: "M-1 -10c-2 -3 2 -4 0 -7M2 -10c-2 -3 2 -4 0 -7", stroke: "#A9B3C2", strokeWidth: 1, fill: "none", strokeLinecap: "round" }));
        const [c1x, c1y] = iso(cx - 3, cy + 0.5);
        const [c2x, c2y] = iso(cx + 2.5, cy + 3.5);
        nodes.push(cow(c1x - 12, c1y, { pose: "sit", armL: [-4, 10], armR: [6, -6], holdR: mug, anim: "pk-nod" }));
        nodes.push(cow(c2x + 14, c2y, { pose: "sit", flip: true, armL: [-4, 10], armR: [7, 2], holdR: mug, scarf: B.b }));
        top = Math.min(c1y, c2y) - 62;
        hitR = 56;
      } else if (s.kind === "easel") {
        // a cow in a beret painting the park
        nodes.push(path(`M${f(sx - 30)} ${f(sy + 2)}L${f(sx - 18)} ${f(sy - 52)}M${f(sx - 6)} ${f(sy + 2)}L${f(sx - 18)} ${f(sy - 52)}M${f(sx - 18)} ${f(sy - 40)}L${f(sx - 14)} ${f(sy + 2)}`, undefined, C.woodDk, 2.4));
        nodes.push(h("rect", { x: sx - 36, y: sy - 52, width: 36, height: 28, rx: 1, fill: C.white, stroke: O, strokeWidth: 1.4 }));
        nodes.push(h("rect", { x: sx - 34, y: sy - 50, width: 32, height: 13, fill: B.ll }));
        nodes.push(path(`M${f(sx - 34)} ${f(sy - 34)}Q${f(sx - 22)} ${f(sy - 44)} ${f(sx - 10)} ${f(sy - 38)}Q${f(sx - 4)} ${f(sy - 36)} ${f(sx - 2)} ${f(sy - 37)}V${f(sy - 26)}H${f(sx - 34)}Z`, C.mid));
        nodes.push(path(circ(sx - 9, sy - 45, 3), "#F6CF45"));
        nodes.push(path(`M${f(sx - 28)} ${f(sy - 31)}l2 -6l2 6Z`, B.b, O, 0.6));
        nodes.push(h("rect", { x: sx - 38, y: sy - 25, width: 40, height: 3, rx: 1, fill: C.woodDk, stroke: O, strokeWidth: 1 }));
        const brush = h("g", null, h("path", { d: "M0 0L-7 -6", stroke: C.woodDk, strokeWidth: 1.6, strokeLinecap: "round" }), h("path", { d: "M-7 -6l-2 -2", stroke: B.b, strokeWidth: 2.4, strokeLinecap: "round" }));
        const pal = h("g", null,
          h("path", { d: "M-2 -4q8 -4 12 1q3 5 -3 6q-3 0 -4 2q-2 3 -6 1q-4 -3 1 -10Z", fill: C.wood, stroke: O, strokeWidth: 1.1 }),
          h("circle", { cx: 2, cy: -3, r: 1.3, fill: B.b }), h("circle", { cx: 6, cy: -2, r: 1.3, fill: "#E9604A" }), h("circle", { cx: 7, cy: 2, r: 1.3, fill: "#F6CF45" }), h("circle", { cx: 0, cy: 1, r: 1.3, fill: C.mid }));
        nodes.push(h("g", { className: "pk-paint" }, cow(sx + 16, sy + 2, { flip: true, armL: [-5, 10], armR: [7, -6], hat: "beret", hatColor: B.b, holdR: brush, holdL: pal })));
        top = sy - 66;
      }
      const K = s.kind === "boat" ? 1.7 : SCENE_SCALE;
      const hy = (top + sy) / 2 + 6;
      const hitC = [sx, sy - (sy - hy) * K];
      scenes.push({
        node: h("g", { transform: `translate(${f(sx)} ${f(sy)}) scale(${K}) translate(${f(-sx)} ${f(-sy)})` }, nodes),
        depth: s.c[0] + s.c[1],
        hit: circ(hitC[0], hitC[1], hitR * K * 0.8),
        center: hitC,
        label: s.label,
      });
    });

    return { items, scenes };
  }

  /* ---------- render ---------- */
  const B = palette("#2D89F9");
  const scene = buildScene(11, B);
  const layer = (n) => scene.items.filter((i) => i.layer === n);
  const VB = { x: -518, y: -84, w: 1036, h: 720 }; // cropped to the island's edges, so it lines up with the project images

  const wrap = (it, i) => {
    let node = it.node;
    if (it.sway) {
      const d = 3.8 + ((i * 37) % 23) / 10;
      node = h("g", { className: "pk-sway", style: { transformOrigin: `${it.sway[0]}px ${it.sway[1]}px`, animationDuration: `${d}s`, animationDelay: `-${(i * 1.7) % 5}s` } }, node);
    }
    return node;
  };

  // standing things (trees, shrubs) and the cow scenes, sorted back to front
  const merged = [
    ...layer(1).map((it, idx) => ({ depth: it.depth, html: h("g", { "data-depth": it.depth }, wrap(it, idx)) })),
    ...scene.scenes.map((s, i) => ({
      depth: s.depth,
      html: h("g", { className: "pk-scene", "data-depth": s.depth, "data-i": i, transform: "translate(0 0)", tabindex: 0, role: "button",
          "aria-roledescription": "draggable", "aria-label": `${s.label}. Drag, or use the arrow keys, to move it.` },
        h("g", { className: "pk-lift" }, s.node, h("path", { d: s.hit, fill: "transparent", className: "pk-hit" }))),
    })),
  ].sort((a, b) => a.depth - b.depth);

  host.innerHTML = h("svg", { viewBox: `${VB.x} ${VB.y} ${VB.w} ${VB.h}`, preserveAspectRatio: "xMidYMid meet", className: "park-svg", role: "group", "aria-label": "A hand-drawn park with cows you can drag around" },
    h("defs", null,
      `<filter id="wash${uid}" x="-4%" y="-4%" width="108%" height="108%">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="3" result="n1"/>
        <feDisplacementMap in="SourceGraphic" in2="n1" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation="0.5" result="d2"/>
        <feGaussianBlur in="d2" stdDeviation="3" result="b"/>
        <feComposite in="d2" in2="b" operator="out" result="edge"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="4" seed="8" result="n2"/>
        <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.7 0 0 0 1.25" result="grain"/>
        <feComposite in="d2" in2="grain" operator="in" result="g"/>
        <feMerge><feMergeNode in="g"/><feMergeNode in="edge"/></feMerge>
      </filter>
      <filter id="pencil${uid}" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1.7 0 0 0 1.75" result="g"/>
        <feComposite in="d" in2="g" operator="in"/>
      </filter>
      <filter id="fray${uid}" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="6" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feDropShadow in="d" dx="0.6" dy="1.4" stdDeviation="1" flood-color="#2A2A1A" flood-opacity="0.22"/>
      </filter>
      <pattern id="half${uid}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <circle cx="2.25" cy="2.25" r=".7" fill="#1F3A12" opacity=".14"/>
      </pattern>
      <pattern id="cross${uid}" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M2.5 .6v3.8M.6 2.5h3.8" stroke="#2C6B4E" stroke-width="1.3"/>
      </pattern>
      <pattern id="speck${uid}" width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".9" fill="#FFFFFF" opacity=".35"/>
        <circle cx="6.5" cy="6.5" r=".7" fill="#000000" opacity=".1"/>
      </pattern>`),
    h("g", { filter: `url(#wash${uid})` }, layer(0).map((it, i) => wrap(it, 20000 + i))),
    h("g", { filter: `url(#pencil${uid})`, style: { mixBlendMode: "multiply" } }, layer(3).map((it, i) => wrap(it, 21000 + i))),
    layer(4).map((it, i) => wrap(it, 22000 + i)),
    h("g", { className: "pk-stand" }, merged.map((m) => m.html)))
    // small arrow under the park, down to the projects
    + h("button", { className: "park-down", type: "button", "aria-label": "Scroll down to the projects" },
      h("svg", { viewBox: "0 0 12 8", width: 15.6, height: 10.4, "aria-hidden": "true" },
        h("path", { d: "M1.5 1.5 6 6l4.5-4.5", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" })));
  host.querySelector(".park-down").addEventListener("click", () => {
    const grid = document.getElementById("playBody");
    if (grid) scrollTo({ top: grid.getBoundingClientRect().top + scrollY - 90, behavior: reduceMotion ? "auto" : "smooth" });
  });

  /* ---------- drag the cows ---------- */
  const svg = host.querySelector("svg");
  const stage = host.querySelector(".pk-stand");
  const U_PER_DEPTH = 0.5 * U; // screen y per unit of plan depth (x + y)
  const pos = scene.scenes.map(() => [0, 0]);
  const toSvg = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  };
  // keep each scene's middle inside the picture
  const clamp = (i, dx, dy) => {
    const [cx, cy] = scene.scenes[i].center, m = 40;
    return [
      Math.max(VB.x + m - cx, Math.min(VB.x + VB.w - m - cx, dx)),
      Math.max(VB.y + m - cy, Math.min(VB.y + VB.h - m - cy, dy)),
    ];
  };
  const place = (g, i, dx, dy) => {
    [dx, dy] = clamp(i, dx, dy);
    pos[i] = [dx, dy];
    g.setAttribute("transform", `translate(${f(dx)} ${f(dy)})`);
  };
  // after a move, slot the scene back among the trees by how far down the park it now sits
  const resort = (g, i) => {
    const depth = scene.scenes[i].depth + pos[i][1] / U_PER_DEPTH;
    g.dataset.depth = depth;
    const after = [...stage.children].find((el) => el !== g && +el.dataset.depth > depth);
    stage.insertBefore(g, after || null);
  };

  stage.querySelectorAll(".pk-scene").forEach((g) => {
    const i = +g.dataset.i;
    let start = null;
    g.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      stage.appendChild(g); // on top while it's held (before capture: moving the node would drop it)
      g.setPointerCapture(e.pointerId);
      const [x, y] = toSvg(e);
      start = { x, y, dx: pos[i][0], dy: pos[i][1] };
      g.classList.add("is-dragging");
    });
    g.addEventListener("pointermove", (e) => {
      if (!start) return;
      const [x, y] = toSvg(e);
      place(g, i, start.dx + x - start.x, start.dy + y - start.y);
    });
    const end = () => {
      if (!start) return;
      start = null;
      g.classList.remove("is-dragging");
      resort(g, i);
    };
    g.addEventListener("pointerup", end);
    g.addEventListener("pointercancel", end);
    g.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 40 : 12;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      place(g, i, pos[i][0] + d[0], pos[i][1] + d[1]);
      resort(g, i);
      g.focus();
    });
  });
})();
