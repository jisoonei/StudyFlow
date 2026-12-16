export function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Both the hand and the book use the same clock. Compensate for the
// otter's travel until the spine has left its original slot.
export function passBook(
  look: HTMLElement,
  rack: HTMLElement,
  original: HTMLElement,
  book: HTMLElement,
) {
  if (reduceMotion()) return;
  const hand = look.getBoundingClientRect();
  const shelf = rack.getBoundingClientRect();
  const palmX = hand.left + hand.width * 0.23;
  const palmY = hand.top + hand.height * 0.62 + book.offsetHeight * 0.04;
  const dx =
    shelf.left + original.offsetLeft + original.offsetWidth / 2 - palmX;
  const dy = shelf.bottom - 4 - palmY;
  const reach = Math.min(-10, shelf.right + 10 - palmX);
  const timing = { duration: 1360, easing: "linear" };
  const ease = "cubic-bezier(.38,0,.23,1)";
  look.animate(
    [
      { offset: 0, translate: "0 0", easing: ease },
      { offset: 0.16, translate: "-5px 3px", easing: ease },
      { offset: 0.46, translate: `${reach}px 0`, easing: ease },
      { offset: 0.62, translate: `${reach}px 0`, easing: ease },
      { offset: 0.91, translate: "2px -2px", easing: "ease-out" },
      { offset: 1, translate: "0 0" },
    ],
    timing,
  );
  const angle = original.style.getPropertyValue("--angle");
  const pose = (offset: number, x: number, y: number, a: string) => ({
    offset,
    easing: ease,
    transform: `translate(-50%,-96%) translate(${x}px,${y}px) rotate(${a})`,
  });
  book.animate(
    [
      pose(0, dx, dy, angle),
      pose(0.16, dx + 5, dy - 3, angle),
      pose(0.46, dx - reach, dy - 7, "-2deg"),
      pose(0.62, -hand.width * 0.025, 1, "-6deg"),
      pose(0.7, 0, 0, "-9deg"),
      pose(1, 0, 0, "-9deg"),
    ],
    timing,
  );
  look
    .querySelector(".desk-peek")
    ?.animate(
      [
        { opacity: 1 },
        { offset: 0.19, opacity: 1 },
        { offset: 0.23, opacity: 0 },
        { opacity: 0 },
      ],
      timing,
    );
  look
    .querySelector(".desk-reach")
    ?.animate(
      [
        { opacity: 0 },
        { offset: 0.19, opacity: 0 },
        { offset: 0.23, opacity: 1 },
        { offset: 0.62, opacity: 1 },
        { offset: 0.67, opacity: 0 },
        { opacity: 0 },
      ],
      timing,
    );
  look
    .querySelector(".desk-offer")
    ?.animate(
      [
        { opacity: 0 },
        { offset: 0.62, opacity: 0 },
        { offset: 0.67, opacity: 1 },
        { opacity: 1 },
      ],
      timing,
    );
}
