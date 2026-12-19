/* Experience overlays: clicking an experience image opens its <dialog>.
   Its slides run by themselves: each one slides in from the right, holds for
   1.4 seconds, then slides off to the left as the next comes in, looping. */
(() => {
  const HOLD = 1400;  // ms each image stays still
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll(".exp-modal").forEach((modal) => {
    const box = modal.querySelector(".exp-slides");
    const track = box.querySelector(".exp-track");
    const slides = [...track.children];
    const n = slides.length;
    const dotsWrap = box.querySelector(".exp-dots");
    let i = 0, timer = null;

    // a copy of the first slide at the end, so the loop keeps moving right-to-left
    if (n > 1) {
      const clone = slides[0].cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
    }

    const dots = slides.map((_, k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", `Image ${k + 1} of ${n}`);
      b.addEventListener("click", () => { jump(k); schedule(); });
      dotsWrap.appendChild(b);
      return b;
    });
    if (n < 2) dotsWrap.hidden = true;

    function paint() {
      track.style.transform = `translateX(${-i * 100}%)`;
      dots.forEach((d, k) => d.setAttribute("aria-current", k === i % n ? "true" : "false"));
    }
    function jump(k) {            // no animation
      track.classList.remove("is-moving");
      i = k; paint();
    }
    function advance() {
      if (reduce) { jump((i + 1) % n); schedule(); return; }
      track.classList.add("is-moving");
      i += 1; paint();
    }
    track.addEventListener("transitionend", (e) => {
      if (e.target !== track) return;
      if (i >= n) jump(0);        // reached the copy of slide 1: snap back unseen
      schedule();
    });
    function schedule() {
      clearTimeout(timer);
      if (n > 1 && modal.open) timer = setTimeout(advance, HOLD);
    }

    // no close button in the design: Esc or a click on the dimmed backdrop (outside the card) closes it
    modal.addEventListener("click", (e) => {
      if (e.target !== modal) return;   // clicks on the card's own contents never close it
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut();
    });
    // zoom the card out, then close (Esc goes through here too)
    function shut() {
      if (!modal.open || modal.classList.contains("is-closing")) return;
      clearTimeout(timer);
      if (reduce) { modal.close(); return; }
      modal.classList.add("is-closing");
      const done = (e) => {
        if (e.target !== modal || e.animationName !== "modal-zoom-out") return;
        modal.removeEventListener("animationend", done);
        modal.classList.remove("is-closing");
        modal.close();
      };
      modal.addEventListener("animationend", done);
    }
    modal.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
    modal.addEventListener("close", () => { clearTimeout(timer); document.documentElement.style.overflow = ""; });

    modal._open = () => {
      jump(0);
      document.documentElement.style.overflow = "hidden";
      modal.showModal();
      schedule();
    };
  });

  document.querySelectorAll(".exp-open[data-modal]").forEach((btn) => {
    // images are lazy; start fetching them once the visitor shows interest
    const warm = () => {
      const m = document.getElementById(btn.dataset.modal);
      m && m.querySelectorAll("img[loading=lazy]").forEach((im) => (im.loading = "eager"));
    };
    btn.addEventListener("pointerenter", warm, { once: true });
    btn.addEventListener("focus", warm, { once: true });
    btn.addEventListener("click", () => {
      const m = document.getElementById(btn.dataset.modal);
      m && m._open && m._open();
    });
  });
})();
