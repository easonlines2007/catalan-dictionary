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
  for (const event of ["pointerdown", "touchstart", "wheel", "keydown", "pagehide"]) {
    window.addEventListener(event, finish, options);
  }
  motion.addEventListener("change", finish, options);
  marker.dataset.pending = "";
})();`;

const ease = "cubic-bezier(.22, 1, .36, 1)";

export function startPhoneEntrance() {
  const marker = document.getElementById("phone-entrance") as (HTMLScriptElement & { entrance?: AbortController }) | null;
  const controller = marker?.entrance;
  if (!controller) return;

  let started = false;
  const frame = requestAnimationFrame(() => {
    if (controller.signal.aborted) return;
    started = true;
    void drawEntrance(controller);
  });
  return () => {
    cancelAnimationFrame(frame);
    if (started) controller.abort();
  };
}

async function drawEntrance(controller: AbortController) {
  const mark = document.querySelector<HTMLElement>(".brand-symbol");
  const title = document.querySelector<HTMLElement>(".brand-row h1");
  const sketch = mark?.querySelector(".brand-sketch");
  const print = mark?.querySelector(".brand-mark");
  if (!mark || !title || !sketch || !print || window.scrollY > 0) {
    controller.abort();
    return;
  }
  const animations: Animation[] = [];
  // Mobile browsers dispatch an initial resize when applying the viewport meta tag.
  const width = window.innerWidth;
  const height = window.innerHeight;
  window.addEventListener("resize", () => {
    if (window.innerWidth !== width || window.innerHeight !== height) controller.abort();
  }, { signal: controller.signal });
  const play = (element: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) => {
    animations.push(element.animate(frames, { fill: "both", ...timing }));
  };
  controller.signal.addEventListener("abort", () => {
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
    const shadeDelay = 140;
    const shadeDuration = 760;
    const blendDuration = 200;
    const shadeEnd = shadeDelay + shadeDuration;
    const moveStart = shadeEnd + blendDuration;
    const landed = moveStart + 360;
    function settle(element: HTMLElement, centerY: number, scale: number) {
      const box = element.getBoundingClientRect();
      const x = window.innerWidth / 2 - box.left - box.width / 2;
      const y = centerY - box.top - box.height / 2;
      const pose = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      play(element, [
        { transform: pose, opacity: 0 },
        { transform: pose, opacity: 1, offset: 0.08 },
        { transform: pose, opacity: 1, offset: moveStart / landed, easing: ease },
        { transform: "none", opacity: 1 },
      ], { duration: landed });
    }
    settle(mark, top + markHeight / 2, markScale);
    settle(title, top + markHeight + gap + titleHeight / 2, titleScale);

    const drawStrokes = (selector: string, duration: number, spacing: number) => {
      sketch.querySelectorAll(selector).forEach((path, index) => {
        play(path, [{ strokeDashoffset: "1" }, { strokeDashoffset: "0" }],
          { delay: 55 + index * spacing, duration, easing: "linear" });
      });
    };
    drawStrokes(".book-stroke", 390, 95);
    drawStrokes(".name-stroke", 200, 100);
    const shade = sketch.querySelector(".pencil-shading");
    if (shade) play(shade, [{ transform: "translateY(0px)" }, { transform: "translateY(56px)" }],
      { delay: shadeDelay, duration: shadeDuration, easing: "linear" });
    const ink = sketch.querySelector(".finished-ink");
    if (ink) play(ink, [{ opacity: 0 }, { opacity: 1 }], { delay: shadeEnd, duration: 120 });
    const blend = { delay: shadeEnd, duration: blendDuration, easing: "ease-in-out" };
    play(print, [{ opacity: 0 }, { opacity: 1 }], blend);
    play(sketch, [{ opacity: 1 }, { opacity: 0 }], blend);

    await Promise.all(animations.map(animation => animation.finished));
    if (controller.signal.aborted) return;
    // The title and mark have landed before any text underneath them can appear.
    document.querySelectorAll(".search-form, .content, .bottom-nav").forEach((element, index) => {
      play(element, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
        { duration: 370, delay: index * 20, easing: ease });
    });
    await Promise.all(animations.map(animation => animation.finished));
  } catch {
    // Interaction, navigation, or an unsupported animation falls through to the live page.
  } finally {
    controller.abort();
  }
}
