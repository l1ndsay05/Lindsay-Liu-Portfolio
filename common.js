/* ============================================================
   Lindsay Liu — shared by every page (links, footer, cursor)
   ============================================================ */

// Fill these in and the Resume / LinkedIn links start working everywhere.
const LINKS = {
  email: "mailto:lindsayliu@nyu.edu",
  resume: "Assets/Liu_Lindsay_Resume_Dec2026.pdf",
  linkedin: "https://www.linkedin.com/in/lindsay-liu-0a5a94236/",
  beli: "https://beliapp.co/profile/l1ndsay",
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("js");

/* ---------- Links ---------- */
const ARROW = '<svg class="ext-arrow" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 7 7 1M2.5 1H7v4.5" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Small popup in the site's pill style
let toastEl, toastTimer;
function toast(msg) {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "toast";
    toastEl.setAttribute("role", "status");
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.classList.remove("is-visible");
  void toastEl.offsetWidth;
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 1800);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers: copy through a hidden textarea
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

$$("[data-link]").forEach((a) => {
  a.insertAdjacentHTML("beforeend", ARROW);
  if (a.dataset.link === "email") {
    // copy the address instead of opening the mail app
    const address = LINKS.email.replace(/^mailto:/, "");
    a.href = LINKS.email;
    a.addEventListener("click", async (e) => {
      e.preventDefault();
      const ok = await copyText(address);
      toast(ok ? "email copied!" : address);
    });
    return;
  }
  const url = LINKS[a.dataset.link];
  if (url) {
    a.href = url;
    // resume + LinkedIn open in a new tab; email opens the mail app
    if (!url.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener"; }
  } else {
    a.addEventListener("click", (e) => e.preventDefault());
  }
});

/* ---------- Footer: blue circle that eases after the mouse ---------- */
// Figma "Footer" (181:1097): a 150px #2D89F9 circle, 50px blur and grain (images/footer/footer-blob.svg),
// resting by the left of the text. With the mouse in the footer it drifts after the cursor with a slight delay,
// and when the mouse leaves it settles at the last spot the mouse was seen.
const footerEl = $("#footer");
const fBlob = $("#footerBlob");
const BLOB_HALF = 175;   // half of the 350px image: the circle's centre
const BLOB_EASE = 0.085; // lower = more delay
const head = { x: 0, y: 0 };
const fMouse = { x: 0, y: 0, seen: false }; // last mouse position in the footer
let footerRaf = 0, fLast = 0, footerVisible = false;

function restPoint() {
  // circle centre 50px right of the text block's left edge, 113px from the top
  const content = $(".footer-content", footerEl).getBoundingClientRect();
  const fr = footerEl.getBoundingClientRect();
  return { x: content.left - fr.left + 50, y: Math.min(93, fr.height * 0.36) + 20 };
}
function placeBlob() { fBlob.style.transform = `translate(${(head.x - BLOB_HALF).toFixed(1)}px, ${(head.y - BLOB_HALF).toFixed(1)}px)`; }
function homePoint() {
  if (!fMouse.seen) return restPoint();
  // keep the last mouse position inside the footer if the window has been resized
  return { x: clamp(fMouse.x, 0, footerEl.clientWidth), y: clamp(fMouse.y, 0, footerEl.clientHeight) };
}
function resetBlob() { Object.assign(head, homePoint()); placeBlob(); }

function footerTick(now) {
  const dt = Math.min(48, now - (fLast || now)) / 16.67;
  fLast = now;
  const target = homePoint();
  if (!fMouse.seen) target.y += Math.sin(now / 1400) * 6; // a slow breath while resting
  const e = 1 - Math.pow(1 - BLOB_EASE, dt);
  head.x += (target.x - head.x) * e;
  head.y += (target.y - head.y) * e;
  placeBlob();
  footerRaf = footerVisible ? requestAnimationFrame(footerTick) : 0;
}
function startFooter() { if (!footerRaf && footerVisible && !reduceMotion) { fLast = 0; footerRaf = requestAnimationFrame(footerTick); } }

resetBlob();
addEventListener("resize", () => { if (reduceMotion || !footerRaf) resetBlob(); });
new IntersectionObserver(([en]) => {
  footerVisible = en.isIntersecting;
  if (footerVisible) startFooter();
  else if (footerRaf) { cancelAnimationFrame(footerRaf); footerRaf = 0; }
}).observe(footerEl);

if (!reduceMotion) {
  footerEl.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const fr = footerEl.getBoundingClientRect();
    fMouse.x = e.clientX - fr.left;
    fMouse.y = e.clientY - fr.top;
    fMouse.seen = true;
    startFooter();
  });
}

// Pressing the mouse swaps the cursor to the blue "me" logo
addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") document.documentElement.classList.add("is-pressing"); });
addEventListener("pointerup", () => document.documentElement.classList.remove("is-pressing"));
addEventListener("blur", () => document.documentElement.classList.remove("is-pressing"));




/* ---------- Scroll motion ---------- */
// Everything listed here rises in as it scrolls into view. Siblings that arrive together
// are staggered a little, so a row of cards comes in one after another.
const REVEAL = [
  ".section-title", ".project-card", ".divider", ".experience .h1", ".exp-card",
  ".park", ".play-item", ".about-text > *", ".about-carousel", ".scents-intro", ".scent-map",
  ".pj-section > *", ".pj-duo > *", ".footer-content > *",
].join(",");
const revealIO = "IntersectionObserver" in window && !reduceMotion
  ? new IntersectionObserver((entries) => {
      const batch = entries.filter((e) => e.isIntersecting);
      batch.forEach((e, i) => {
        e.target.style.setProperty("--rd", Math.min(i, 5) * 0.08 + "s");
        e.target.classList.add("is-in");
        revealIO.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 })
  : null;
function revealScan(root = document) {
  if (!revealIO) return;
  $$(REVEAL, root).forEach((el) => {
    if (el.classList.contains("reveal")) return;
    el.classList.add("reveal");
    revealIO.observe(el);
  });
}
// run after every page script has built its parts (Play tiles, carousel, park)
document.addEventListener("DOMContentLoaded", () => {
  revealScan();
  // anything added later (e.g. Play tiles rebuilt on resize) joins in too
  new MutationObserver(() => revealScan()).observe(document.body, { childList: true, subtree: true });
});

/* ---------- Page transitions ---------- */
// Links to another page of the site fade the current page out first; the new page fades in (CSS).
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (a.target && a.target !== "_self") return;
  if (a.hasAttribute("download") || a.dataset.link) return;
  let url;
  try { url = new URL(a.href, location.href); } catch { return; }
  if (url.origin !== location.origin || !/\.html?$|\/$/.test(url.pathname)) return;
  if (url.pathname === location.pathname) return; // same page: let in-page scrolling handle it
  if (reduceMotion) return;
  e.preventDefault();
  // a home-page project card pops first (CSS card-pop), then the page fades out
  const card = a.closest(".project-card");
  const pop = card ? 220 : 0;
  if (card) card.classList.add("is-pressed");
  setTimeout(() => document.documentElement.classList.add("is-leaving"), pop);
  setTimeout(() => { location.href = url.href; }, pop + 280);
});
// coming back with the browser's Back button shows the page again
addEventListener("pageshow", () => {
  document.documentElement.classList.remove("is-leaving");
  document.querySelectorAll(".project-card.is-pressed").forEach((c) => c.classList.remove("is-pressed"));
});

/* ---------- Logo: eyes follow the cursor ----------
   One drawing per gaze direction (images/logo/). The eyes look toward the
   pointer, look straight ahead only within 50px of its centre, rest looking right,
   and blink now and then. The whole logo also drifts up to 5px toward the pointer. */
(() => {
  const img = $(".hero-logo");
  if (!img) return;
  const DIR = "images/logo/logo_";
  // 8 directions clockwise from "right" (screen y points down)
  const SECTORS = ["right", "right_down", "down", "left_down", "left", "left_top", "top", "right_top"];
  const TILT = 18.58; // the logo is drawn rotated -18.58deg (see .hero-logo), so undo it
  [...SECTORS, "center", "closed"].forEach((n) => { new Image().src = DIR + n + ".png"; });

  let gaze = "right", blinking = false;
  const show = () => { img.src = DIR + (blinking ? "closed" : gaze) + ".png"; };
  const CENTER_R = 50; // px: looks straight ahead only with the pointer near the middle
  img.src = DIR + "right.png";
  const DRIFT = 5; // px

  let raf = 0, px = 0, py = 0;
  function update() {
    raf = 0;
    const r = img.getBoundingClientRect();
    const dx = px - (r.left + r.width / 2);
    const dy = py - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) <= CENTER_R) gaze = "center";
    else {
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI + TILT;
      gaze = SECTORS[((Math.round(deg / 45) % 8) + 8) % 8];
    }
    show();
    if (!reduceMotion) {
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 400) * DRIFT / d; // eases in, never more than 5px
      img.style.translate = `${(dx * k).toFixed(1)}px ${(dy * k).toFixed(1)}px`;
    }
  }
  addEventListener("pointermove", (e) => {
    px = e.clientX; py = e.clientY;
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { gaze = "right"; img.style.translate = ""; show(); });


  if (!reduceMotion) {
    (function blink() {
      setTimeout(() => {
        blinking = true; show();
        setTimeout(() => { blinking = false; show(); blink(); }, 140);
      }, 2500 + Math.random() * 3500);
    })();
  }
})();
