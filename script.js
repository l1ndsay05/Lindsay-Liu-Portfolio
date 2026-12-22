/* ============================================================
   Lindsay Liu — portfolio
   ============================================================ */

// Play projects. Drop images in Assets/play (or images/) and set `src`.
// Projects fill rows in this order, PLAY_PER_ROW at a time.
// The tile's width follows the image's own aspect ratio once it loads;
// `ratio` is only used as a placeholder shape until then.
const PLAY = [
  { title: "Heat-Reactive Painting", src: "images/play/heat-reactive-painting.gif", ratio: 1.78, id: "play-heat" },
  { title: "Brand Identity Design", src: "images/play/brand-identity.jpg", ratio: 1.43, id: "play-brand" },
  { title: "Speculative Design", src: "images/play/speculative-design.gif", ratio: 1.88, href: "https://l1ndsay05.github.io/attention-machine/", id: "play-spec" },
  { title: "Cushman & Wakefield", src: "images/play/cushwake.png", ratio: 1.78, id: "play-cw" },
  { title: "NYU IMA Floor Wayfinding", src: "images/floorplan.png", ratio: 1.73, id: "play-ima", outlined: true, sticker: "images/itp-nyu-logo.jpeg" },
  { title: "What Causes Lightning?", src: "images/play/lightning.gif", ratio: 1.92, href: "https://inside-the-thundercloud.lovable.app/", id: "play-lightning" },
  { title: "NYU SPS Visual Communications", src: "images/play/nyu-sps.png", ratio: 1.78 },
  { title: "Linocut Print", src: "images/portrait.jpg", ratio: 0.71, id: "play-linocut" },
  { title: "Thermochromic Ink & Copper Wire Exploration", src: "images/play/thermochromic-copper.gif", ratio: 1.78 },
  { title: "NYU Schack Institute of Real Estate", src: "images/play/nyu-schack.png", ratio: 1.44 },
  { title: "When Our Hearts Meet: Conceptual Prototype", src: "images/play/when-our-hearts-meet.png", ratio: 1.78 },
  { title: "Digital Collage", src: "images/play/collage.jpg", ratio: 0.7, id: "play-collage" },
  { title: "Acrylic Painting", src: "images/play/acrylic-painting.jpg", ratio: 0.8, id: "play-acrylic" },
  { title: "Velostat Pressure Sensor", src: "images/play/velostat-sensor.gif", ratio: 1.78, id: "play-velostat" },
  { title: "Kodak Gold on Olympus MJU", src: "images/play/kodak-gold-1.jpg", ratio: 1.5 },
  { title: "Kodak Gold on Olympus MJU", src: "images/play/kodak-gold-2.jpg", ratio: 1.51 },
];
const PLAY_PER_ROW = 2;

const TAGLINES = {
  work: "Product designer focused on turning complex systems into intuitive experiences",
  play: "", // its line sits beside the cow playground (.play-top in index.html)
  about: "",
};

/* ---------- Play grid (rows of 2, widths from aspect ratio) ---------- */
const PLAY_GAP = 10;      // px between projects in a row
let playFigs = [];

function buildPlay() {
  playFigs = PLAY.map((item) => {
    const fig = document.createElement("figure");
    fig.className = "play-item";
    if (item.id) fig.id = item.id;
    fig.style.margin = "0";
    fig.style.setProperty("--ar", item.ratio);
    fig._ar = item.ratio;
    const media = document.createElement("div");
    media.className = "play-media" + (item.outlined ? " play-media--outlined" : "");
    if (item.src) {
      const img = new Image();
      img.alt = item.title;
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("load", () => {
        if (img.naturalWidth && img.naturalHeight) {
          fig._ar = img.naturalWidth / img.naturalHeight;
          fig.style.setProperty("--ar", fig._ar.toFixed(4));
          queuePlayLayout();
        }
      });
      img.src = item.src;
      media.appendChild(img);
      if (item.sticker) {
        const st = new Image();
        st.className = "play-sticker";
        st.alt = "";
        st.src = item.sticker;
        media.appendChild(st);
      }
    }
    const cap = document.createElement("figcaption");
    cap.className = "play-caption";
    cap.textContent = item.title;
    if (item.href) {
      // linked projects open in a new tab, with the same outbound arrow as the footer links
      const link = document.createElement("a");
      link.className = "play-link";
      link.href = item.href;
      link.target = "_blank";
      link.rel = "noopener";
      cap.insertAdjacentHTML("beforeend", ARROW);
      link.append(media, cap);
      fig.appendChild(link);
    } else {
      fig.append(media, cap);
    }
    return fig;
  });
  layoutPlay();
}

// Justified rows: every image keeps its own shape and each row fills the column width.
function layoutPlay() {
  const body = $("#playBody");
  const W = body.clientWidth || document.documentElement.clientWidth * 0.85;
  const rowH = (figs) => (W - PLAY_GAP * (figs.length - 1)) / figs.reduce((t, f) => t + f._ar, 0);
  const rows = [];
  for (let i = 0; i < playFigs.length; i += PLAY_PER_ROW) rows.push(playFigs.slice(i, i + PLAY_PER_ROW));
  const full = rows.filter((r) => r.length === PLAY_PER_ROW);
  const target = full.reduce((t, r) => t + rowH(r), 0) / full.length;

  body.textContent = "";
  rows.forEach((r, i) => {
    const el = document.createElement("div");
    el.className = "play-row";
    const last = r.length < PLAY_PER_ROW;
    if (last) {
      // a short final row matches the average row height instead of stretching
      el.classList.add("play-row--last");
      r.forEach((f) => f.style.setProperty("--w", `${(target * f._ar).toFixed(1)}px`));
    } else {
      r.forEach((f) => f.style.removeProperty("--w"));
    }
    el.append(...r);
    body.appendChild(el);
  });
}
let playLayoutRaf = 0;
function queuePlayLayout() {
  if (!playLayoutRaf) playLayoutRaf = requestAnimationFrame(() => { playLayoutRaf = 0; layoutPlay(); });
}
let playW = 0;
addEventListener("resize", () => {
  const w = document.documentElement.clientWidth;
  if (w !== playW) { playW = w; queuePlayLayout(); }
});
buildPlay();

function onResize() {
  placeIndicator(current, false);
}

/* ---------- Tabs with bouncing indicator ---------- */
const tabs = $$(".tab");
const indicator = $("#tabIndicator");
const tagline = $("#tagline");
let current = null;
let indicatorAnim = null;

// measured against the nav, so Work / Play (in their own group) and About line up the same way
function tabRect(name) {
  const btn = $(`.tab[data-tab="${name}"]`);
  const nav = $("#tabs").getBoundingClientRect();
  const r = btn.getBoundingClientRect();
  return { x: r.left - nav.left, w: r.width };
}

function placeIndicator(name, animate) {
  if (!name) return;
  const to = tabRect(name);
  const from = indicator._pos || to;
  indicator._pos = to;
  if (indicatorAnim) indicatorAnim.cancel();
  indicator.style.width = to.w + "px";
  indicator.style.transform = `translateX(${to.x}px)`;
  if (!animate || reduceMotion || from.x === to.x) return;

  const d = to.x - from.x;
  // each segment gets its own ease so the hop, overshoot and rebound all read clearly
  const k = (x, w, y = 0, sx = 1, sy = 1, offset) => ({
    width: w + "px",
    transform: `translateX(${x}px) translateY(${y}px) scale(${sx}, ${sy})`,
    offset,
    easing: "cubic-bezier(0.45, 0, 0.55, 1)",
  });
  // hop up, overshoot past the target, squash on landing, settle with a little rebound
  indicatorAnim = indicator.animate(
    [
      k(from.x, from.w, 0, 1, 1, 0),
      k(from.x + d * 0.08, from.w, -2, 0.94, 1.08, 0.12),
      k(from.x + d * 0.6, (from.w + to.w) / 2 + 14, -4, 1.08, 1, 0.42),
      k(to.x + d * 0.1, to.w, 0, 1.12, 0.84, 0.64),
      k(to.x - d * 0.035, to.w, -3, 0.96, 1.06, 0.8),
      k(to.x + d * 0.01, to.w, 0, 1.02, 0.98, 0.92),
      k(to.x, to.w, 0, 1, 1, 1),
    ],
    { duration: 760, easing: "linear" }
  );
}

function swapTagline(name, animate) {
  const text = TAGLINES[name];
  if (tagline.textContent === text) return;
  if (!animate || reduceMotion) { tagline.textContent = text; return; }
  tagline.classList.add("is-swapping");
  setTimeout(() => {
    tagline.textContent = text;
    tagline.classList.remove("is-swapping");
  }, 220);
}

function setTab(name, { animate = true, updateHash = true } = {}) {
  if (!(name in TAGLINES)) name = "work";
  const prev = current;
  current = name;

  tabs.forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
  });
  placeIndicator(name, animate && prev !== null);

  if (prev === name) return;

  swapTagline(name, animate && prev !== null);
  // the name and the Currently / Prev. line only show on Work
  $$(".hero-name, .hero-status, .hero-logo").forEach((el) => (el.hidden = name !== "work"));
  $(".hero").hidden = name === "play";
  if (typeof brandFlight === "function") brandFlight();

  // further down the page, jump back up so the new section starts under its name and subheading
  if (prev !== null && window.scrollY > 40) window.scrollTo(0, 0);

  $$(".panel").forEach((p) => {
    const on = p.id === `panel-${name}`;
    p.hidden = !on;
    p.classList.remove("is-entering");
    if (on && animate && prev !== null) {
      p.offsetWidth;
      p.classList.add("is-entering");
    }
  });

  if (updateHash) history.replaceState(null, "", name === "work" ? location.pathname : `#${name}`);
}

tabs.forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));
$("#tabs").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  const i = tabs.findIndex((t) => t.dataset.tab === current);
  const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
  next.focus();
  setTab(next.dataset.tab);
});

/* ---------- Brand link ---------- */
$("#brand").addEventListener("click", (e) => {
  e.preventDefault();
  setTab("work");
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
});

addEventListener("hashchange", () => setTab(location.hash.slice(1) || "work", { updateHash: false }));

/* ---------- Header logo: the big home logo flies up into it ----------
   While the big logo on Projects is in view, the small header logo stays hidden. Scrolling down,
   a copy of the big logo (same eyes) lifts off and shrinks into the header logo's spot, then hands
   over to it; scrolling back up reverses the flight. Play / About have no big logo, so the header
   logo just shows. */
const brandFlight = (() => {
  const hero = $(".hero-logo"), brand = $("#brand"), bar = $("#topbar");
  if (!hero || !brand) return () => {};
  const fly = document.createElement("img");
  fly.className = "logo-flyer";
  fly.alt = "";
  fly.setAttribute("aria-hidden", "true");
  document.body.appendChild(fly);
  // ease in-out with a little "back" bounce: it dips back before lifting off and overshoots before settling
  const BOUNCE = 1.2 * 1.525;
  const ease = (u) => (u < 0.5
    ? (Math.pow(2 * u, 2) * ((BOUNCE + 1) * 2 * u - BOUNCE)) / 2
    : (Math.pow(2 * u - 2, 2) * ((BOUNCE + 1) * (u * 2 - 2) + BOUNCE) + 2) / 2);
  const SLOW = 1 / 0.8; // flight speed 0.8x: it takes 1.25x as much scrolling
  // the two bounces (the dip before lift-off and the overshoot before landing) run at 0.8x again:
  // their stretch of the flight takes 1.25x as much scrolling, the glide in between keeps its pace
  const B = BOUNCE / (2 * (BOUNCE + 1)); // share of the curve each bounce takes up
  const BOUNCE_SLOW = 1 / 0.8;
  const SPAN = 2 * B * BOUNCE_SLOW + (1 - 2 * B); // total length, in units of the old flight
  const toCurve = (p) => { // scroll progress -> position on the bounce curve
    const x = p * SPAN, wb = B * BOUNCE_SLOW;
    if (x < wb) return x / BOUNCE_SLOW;
    if (x < wb + 1 - 2 * B) return B + (x - wb);
    return 1 - B + (x - wb - (1 - 2 * B)) / BOUNCE_SLOW;
  };
  const GROW = 0.2; // the logo swells to 1.2x during each bounce
  const swell = (u) => (u < B ? Math.sin((Math.PI * u) / B) : u > 1 - B ? Math.sin((Math.PI * (u - 1 + B)) / B) : 0);
  // Path, fixed on screen: from where the big logo rests at the top of the page it arches over to a point
  // just below the header logo, then rises straight up into place. Beyond the ends (the bounces) it
  // carries on along the same line: back past the start on the way in, up past the header logo on landing.
  const RISE = 70; // px of straight climb at the end
  function flightPath(x0, y0, x2, y2, e) {
    const x1 = x2, y1 = Math.max(y2 + RISE, Math.min(y0, y2 + RISE)); // bottom of the climb
    const cx = x1, cy = y0;                                   // arch: leaves sideways, arrives heading up
    const bez = (t) => [(1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1];
    // split the travel by length so the speed stays even from the arch into the climb
    let arc = 0, prev = [x0, y0];
    for (let i = 1; i <= 24; i++) { const q = bez(i / 24); arc += Math.hypot(q[0] - prev[0], q[1] - prev[1]); prev = q; }
    const total = arc + (y1 - y2), split = total ? arc / total : 0;
    if (e <= 0) { const d = Math.hypot(cx - x0, cy - y0) || 1; const back = -e * total; return [x0 - ((cx - x0) / d) * back, y0 - ((cy - y0) / d) * back]; }
    if (e < split) return bez(e / split);
    return [x2, y1 - (e - split) * total]; // straight up (past y2 while overshooting)
  }
  const smooth = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  let raf = 0;
  function update() {
    raf = 0;
    if (hero.hidden || !hero.offsetWidth) { // Play / About: no big logo
      brand.classList.remove("is-tucked"); hero.style.visibility = ""; fly.style.display = "none";
      return;
    }
    const size = hero.offsetWidth;
    const r = hero.getBoundingClientRect();
    const hx = r.left + r.width / 2, hy = r.top + r.height / 2; // big logo centre right now
    const headerBottom = bar.getBoundingClientRect().bottom;
    // flight starts as soon as the page scrolls and ends when the big logo's centre reaches the header line
    const start = Math.max(hy + scrollY, headerBottom + 1), end = headerBottom;
    const p = Math.min(1, Math.max(0, (start - hy) / ((start - end) * SLOW * SPAN)));
    if (p <= 0) { // big logo in place
      brand.classList.add("is-tucked"); hero.style.visibility = ""; fly.style.display = "none";
      return;
    }
    if (p >= 1 || reduceMotion) { // landed: the header logo takes over
      brand.classList.toggle("is-tucked", p < 1); hero.style.visibility = p < 1 ? "" : "hidden"; fly.style.display = "none";
      return;
    }
    const b = brand.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const u = toCurve(p), e = ease(u);
    const s = ((size + (35 - size) * smooth(u)) / size) * (1 + GROW * swell(u));
    const [x, y] = flightPath(hx, hy + scrollY, bx, by, e);
    brand.classList.add("is-tucked");
    hero.style.visibility = "hidden";
    fly.src = e > 0.9 ? brand.querySelector("img").src : hero.src; // keeps the big logo's eyes until the hand-over
    fly.style.display = "block";
    fly.style.width = fly.style.height = size + "px";
    fly.style.transform = `translate(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px) scale(${s.toFixed(4)}) rotate(-18.58deg)`;
  }
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  return queue;
})();

/* ---------- Init ---------- */
setTab(location.hash.slice(1) || "work", { animate: false, updateHash: false });
onResize();
addEventListener("resize", onResize);
document.fonts && document.fonts.ready.then(() => placeIndicator(current, false));
brandFlight();
addEventListener("load", brandFlight);
