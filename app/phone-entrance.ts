export const PHONE_LAYOUT = "(width < 720px), (pointer: coarse) and (orientation: landscape) and (max-height: 500px)";

// This inline script runs before the app is painted. Without it the page is fully visible.
export const entranceBootstrap = `(() => {
  const nav = performance.getEntriesByType("navigation")[0]?.type ??
    ["navigate", "reload", "back_forward"][performance.navigation?.type];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!matchMedia("${PHONE_LAYOUT}").matches || motion.matches || location.hash ||
      nav === "back_forward" || scrollY > 0) return;
  try {
    if (sessionStorage.getItem("catala-entrance-seen") && nav !== "reload") return;
    sessionStorage.setItem("catala-entrance-seen", "1");
  } catch {}
  const marker = document.currentScript;
  const controller = new AbortController();
  marker.entrance = controller;
  const finish = () => controller.abort();
  const timer = setTimeout(finish, 6500);
  controller.signal.addEventListener("abort", () => {
    clearTimeout(timer);
    delete marker.dataset.pending;
    delete marker.entrance;
  }, { once: true });
  const options = { capture: true, passive: true, signal: controller.signal };
  const interact = () => controller.abort("interaction");
  for (const event of ["pointerdown", "touchstart", "wheel", "keydown"]) {
    window.addEventListener(event, interact, options);
  }
  window.addEventListener("pagehide", finish, options);
  motion.addEventListener("change", finish, options);
  marker.dataset.pending = "";
})();`;

export function startPhoneEntrance() {
  const marker = document.getElementById("phone-entrance") as (HTMLScriptElement & { entrance?: AbortController }) | null;
  const controller = marker?.entrance;
  if (!controller) return;

  let started = false;
  const frame = requestAnimationFrame(() => {
    if (controller.signal.aborted) return;
    started = true;
    void drawEntrance(marker, controller);
  });
  return () => {
    cancelAnimationFrame(frame);
    if (started) controller.abort();
  };
}

async function drawEntrance(marker: HTMLElement, controller: AbortController) {
  const mark = document.querySelector<HTMLElement>(".brand-symbol");
  const title = document.querySelector<HTMLElement>(".brand-row h1");
  const sketch = mark?.querySelector(".brand-sketch");
  const print = mark?.querySelector(".brand-mark");
  if (!mark || !title || !sketch || !print || window.scrollY > 0) {
    controller.abort();
    return;
  }
  const animations: Animation[] = [];
  const sections = document.querySelectorAll<HTMLElement>(".search-form, .content, .bottom-nav");
  // Address-bar and keyboard height changes can happen without changing the layout.
  const width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth !== width) controller.abort();
  }, { signal: controller.signal });
  const play = (element: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) => {
    const animation = element.animate(frames, { fill: "both", ...timing });
    animations.push(animation);
    return animation;
  };
  controller.signal.addEventListener("abort", () => {
    // Keep a tap responsive even halfway through the drawing or the page reveal.
    if (controller.signal.reason === "interaction") {
      for (const element of [mark, title, ...sections]) {
        const { opacity, transform, translate } = getComputedStyle(element);
        if (opacity !== "1" || transform !== "none" || translate !== "none") {
          element.animate([{ opacity, transform, translate }, { opacity: 1, transform: "none", translate: "none" }],
            { duration: 220, easing: "ease-in-out" });
        }
      }
    }
    for (const animation of animations) animation.cancel();
  }, { once: true });

  try {
    // Both elements move from the middle of the screen to their actual header positions.
    const markScale = 2.4;
    const titleScale = 1.45;
    const markHeight = mark.offsetHeight * markScale;
    const titleHeight = title.offsetHeight * titleScale;
    const gap = 24;
    const top = (window.innerHeight - markHeight - titleHeight - gap) / 2;
    const shadeDelay = 95;
    const shadeDuration = 645;
    const blendDuration = 160;
    const shadeEnd = shadeDelay + shadeDuration;
    const moveStart = shadeEnd + 65;
    const moveDuration = 640;
    const landed = moveStart + moveDuration;
    function settle(element: HTMLElement, centerY: number, scale: number) {
      const box = element.getBoundingClientRect();
      const x = window.innerWidth / 2 - box.left - box.width / 2;
      const y = centerY - box.top - box.height / 2;
      const pose = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      play(element, [
        { transform: pose, opacity: 0 },
        { transform: pose, opacity: 1, offset: 0.08 },
        { transform: pose, opacity: 1, offset: moveStart / landed, easing: "cubic-bezier(.43, 0, .28, 1)" },
        { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
      ], { duration: landed });
    }
    settle(mark, top + markHeight / 2, markScale);
    settle(title, top + markHeight + gap + titleHeight / 2, titleScale);
    // Let the title arc around the book while the centered stack becomes a row.
    play(title, [
      { translate: "0px", easing: "ease-in-out" },
      { translate: "66px", offset: 0.38, easing: "ease-in-out" },
      { translate: "0px" },
    ], { delay: moveStart, duration: moveDuration });

    sketch.querySelectorAll(".book-stroke").forEach((path, index) => {
      play(path, [{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }],
        { delay: 38 + index * 85, duration: 365, easing: "linear" });
    });
    // Clip the live heading directly so WebKit repaints the reveal on every frame.
    play(title, [
      { clipPath: "inset(-3px 100% -3px -3px)" },
      { clipPath: "inset(-3px -3px -3px -3px)" },
    ], { delay: 106, duration: 630, fill: "backwards" });
    const shade = sketch.querySelector(".pencil-shading");
    if (shade) play(shade, [{ transform: "translateY(0px)" }, { transform: "translateY(56px)" }],
      { delay: shadeDelay, duration: shadeDuration, easing: "linear" });
    const blend = { delay: shadeEnd, duration: blendDuration, easing: "ease-in-out" };
    const printed = play(print, [{ opacity: 0 }, { opacity: 1 }], blend);
    play(sketch, [{ opacity: 1 }, { opacity: 0 }], blend);

    // Start the reveal as the brand clears the search field. All layers share a timeline.
    sections.forEach((element, index) => {
      play(element, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
        { delay: landed - 75 + index * 75, duration: 425, easing: "cubic-bezier(.36, 0, .40, 1)" });
    });
    const hideSketch = printed.finished.then(() => {
      if (!controller.signal.aborted) marker.dataset.pending = "printed";
    });
    await Promise.all([hideSketch, ...animations.map(animation => animation.finished)]);
  } catch {
    // Interaction, navigation, or an unsupported animation falls through to the live page.
  } finally {
    controller.abort();
  }
}
