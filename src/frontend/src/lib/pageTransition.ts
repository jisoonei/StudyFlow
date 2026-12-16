/** F2-05-4: short, interruptible entrance of committed page content only. */
export const PAGE_ENTRY_DURATION = 200;
export const PAGE_ENTRY_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
export function pageEntryFrames(page: string, supportsTranslate: boolean): Keyframe[] {
  const fadeOnly = page === "room" || page === "study-tips" || !supportsTranslate;
  return fadeOnly
    ? [{ opacity: 0.88 }, { opacity: 1 }]
    : [{ opacity: 0.88, translate: "0 5px" }, { opacity: 1, translate: "0 0" }];
}

/** No wrappers, retained exit trees, timers, or persistent transforms.
 * The caller cancels on route change/unmount/reduced motion. */
export function startPageEntry(main: HTMLElement, page: string): () => void {
  const active: Animation[] = [];
  const supportsTranslate = typeof CSS !== "undefined" && CSS.supports("translate", "0 5px");
  for (const root of Array.from(main.children)) {
    if (root.tagName === "FOOTER" || typeof root.animate !== "function") continue;
    try {
      const animation = root.animate(pageEntryFrames(page, supportsTranslate), {
        duration: PAGE_ENTRY_DURATION, easing: PAGE_ENTRY_EASING, fill: "none",
      });
      active.push(animation);
    } catch {
      // Progressive enhancement: unsupported animations must not block navigation.
    }
  }
  return () => {
    for (const animation of active.splice(0)) animation.cancel();
  };
}
