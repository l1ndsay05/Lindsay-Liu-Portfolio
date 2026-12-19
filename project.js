/* ============================================================
   Project pages: "On this page" follows the section you're reading
   ============================================================ */
(() => {
  const links = $$(".pj-toc a");
  const sections = links.map((a) => document.getElementById(a.getAttribute("href").slice(1)));

  function update() {
    raf = 0;
    // the current section is the last one whose top has passed 40% of the screen
    const line = innerHeight * 0.4;
    let i = 0;
    sections.forEach((s, k) => { if (s && s.getBoundingClientRect().top <= line) i = k; });
    // at the very bottom, light up the last item even if it's short
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) i = sections.length - 1;
    links.forEach((a, k) => {
      a.classList.toggle("is-current", k === i);
      if (k === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  let raf = 0;
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener("resize", update);
  update();

  links.forEach((a, k) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      sections[k].scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", a.getAttribute("href"));
    })
  );
})();

/* ============================================================
   Flip book: click the right page (or →) to turn forward, the left page (or ←) to go back
   ============================================================ */
(() => {
  const fig = $("#flipbook");
  if (!fig) return;
  const stage = $(".fb-stage", fig), book = $(".fb-book", fig);
  const leaves = $$(".fb-leaf", fig);
  const [prev, next] = $$(".fb-btn", fig);
  const n = leaves.length;
  let at = 0; // pages turned so far; the last page never turns, so 0..n-1

  function render() {
    leaves.forEach((leaf, i) => {
      const flipped = i < at;
      leaf.classList.toggle("is-flipped", flipped);
      // turned pages stack on the left (latest on top), the rest on the right (next on top)
      leaf.style.zIndex = flipped ? i + 1 : n - i;
    });
    book.classList.toggle("is-closed", at === 0);
    prev.disabled = at === 0;
    next.disabled = at === n - 1;
  }
  const go = (d) => { const to = Math.max(0, Math.min(n - 1, at + d)); if (to !== at) { at = to; render(); } };

  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  stage.addEventListener("click", (e) => {
    const r = book.getBoundingClientRect();
    go(e.clientX < r.left + r.width / 2 ? -1 : 1);
  });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });
  render();
})();

/* ============================================================
   Diagrams: clicking one opens it over the page instead of in a new tab
   ============================================================ */
(() => {
  const links = $$(".pj-sheet").filter((a) => /\.(jpe?g|png|webp)$/i.test(a.getAttribute("href")));
  if (!links.length) return;
  const box = document.createElement("dialog");
  box.className = "pj-zoom";
  box.innerHTML = '<button class="pj-zoom-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button><div class="pj-zoom-scroll"><img alt="" /></div>';
  document.body.append(box);
  const scroller = $(".pj-zoom-scroll", box), img = $("img", box);

  links.forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return; // still lets people open a new tab on purpose
      e.preventDefault();
      const small = $("img", a);
      img.src = a.href;
      img.alt = small.alt;
      box.setAttribute("aria-label", small.alt);
      box.classList.remove("is-actual");
      box.showModal();
    })
  );
  $(".pj-zoom-close", box).addEventListener("click", () => box.close());
  scroller.addEventListener("click", (e) => {
    if (e.target !== img) return box.close(); // clicked around the picture
    // switch between fitted and actual size, keeping the clicked spot in view
    const r = img.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    if (box.classList.toggle("is-actual")) {
      scroller.scrollLeft = img.offsetLeft + fx * img.offsetWidth - innerWidth / 2;
      scroller.scrollTop = img.offsetTop + fy * img.offsetHeight - innerHeight / 2;
    }
  });
})();

/* ============================================================
   Walkthroughs: while the video is on a point, show that point's card and an arrow to it
   ============================================================ */
$$(".pj-walk").forEach((walk) => {
  const video = $("video", walk), steps = $$("li", walk);
  const small = matchMedia("(max-width: 760px)");
  const points = steps.map((li) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "pj-arrow");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<path class="halo line" pathLength="1"/><path class="halo tip"/><path class="line" pathLength="1"/><path class="tip"/>';
    walk.append(svg);
    const d = li.dataset;
    return { li, svg, from: +d.from, to: +d.to, x: +d.x, y: +d.y };
  });

  function layout() {
    const edge = 5, w = video.offsetWidth - 2 * edge, h = video.offsetHeight - 2 * edge; // inside the phone's black frame
    points.forEach(({ li, svg, x, y }) => {
      const right = x > 195, tx = video.offsetLeft + edge + (x / 390) * w, ty = video.offsetTop + edge + (y / 844) * h;
      let line, angle = right ? Math.PI : 0; // the direction the line is travelling when it lands
      if (small.matches) {
        // the card is under the phone: come up beside it, then turn in
        li.style.marginTop = "";
        const gx = right ? video.offsetLeft + video.offsetWidth + 14 : video.offsetLeft - 14, r = right ? -14 : 14;
        line = `M${gx} ${li.offsetTop} V${ty + 14} Q${gx} ${ty} ${gx + r} ${ty} H${tx}`;
      } else {
        // the card sits a little above (or, near the top, below) the spot, so the arrow curves in
        const ch = li.offsetHeight, middle = ty - video.offsetTop + (y < 180 ? 60 : -50);
        const top = Math.max(0, Math.min(video.offsetHeight - ch, middle - ch / 2));
        li.style.marginTop = top + "px";
        const cy = video.offsetTop + top + ch / 2, cx = right ? li.offsetLeft : li.offsetLeft + li.offsetWidth, bx = cx + (tx - cx) * 0.4, by = cy + (ty - cy) * 0.05;
        line = `M${cx} ${cy} Q${bx} ${by} ${tx} ${ty}`;
        angle = Math.atan2(ty - by, tx - bx);
      }
      // a right-angled head, evenly either side of the line so neither barb sits on it
      const barb = (turn) => `${tx - 11 * Math.cos(angle + turn)} ${ty - 11 * Math.sin(angle + turn)}`;
      const tip = `M${barb(Math.PI / 4)} L${tx} ${ty} L${barb(-Math.PI / 4)}`;
      $$(".line", svg).forEach((el) => el.setAttribute("d", line));
      $$(".tip", svg).forEach((el) => el.setAttribute("d", tip));
    });
  }

  let raf = 0, inView = false;
  function tick() {
    const t = video.currentTime;
    points.forEach(({ li, svg, from, to }) => {
      const on = t >= from && t < to;
      li.classList.toggle("is-in", on);
      svg.classList.toggle("is-in", on);
    });
    raf = inView ? requestAnimationFrame(tick) : 0;
  }
  function start() {
    if (!inView || raf || video.paused) return;
    walk.classList.add("is-synced");
    layout();
    raf = requestAnimationFrame(tick);
  }
  video.addEventListener("playing", start);
  new ResizeObserver(() => { if (walk.classList.contains("is-synced")) layout(); }).observe(walk);
  new IntersectionObserver(([e]) => {
    const was = inView;
    inView = e.isIntersecting;
    if (inView && !was) { // begin at the first point each time you arrive
      video.currentTime = 0;
      start();
      video.play().catch(() => {}); // if it was paused, "playing" calls start()
    }
  }, { threshold: 0.35 }).observe(walk);
});
