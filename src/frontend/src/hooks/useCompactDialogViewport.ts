import { useEffect, useState, type CSSProperties } from "react";
import "./compact-dialog.css";

/** Opt-in visual viewport positioning for keyboard-sensitive dialogs. */
export function useCompactDialogViewport(open: boolean, gutter = 16) {
  const [style, setStyle] = useState<CSSProperties>();
  useEffect(() => {
    if (!open) { setStyle(undefined); return; }
    const vv = window.visualViewport;
    let frame = 0;
    const update = () => {
      if (!window.matchMedia("(max-width: 767px)").matches || !vv) {
        setStyle(undefined);
        return;
      }
      const active = document.activeElement;
      const fields = active instanceof HTMLElement ? active.closest<HTMLElement>(".sf-compact-dialog .sf-profile-fields") : null;
      const keyboard = !!fields && (window.innerHeight - vv.height > 100 || vv.height < 500);
      setStyle({
        top: vv.offsetTop + vv.height / 2,
        left: vv.offsetLeft + vv.width / 2,
        width: Math.min(420, Math.max(0, vv.width - gutter * 2)),
        maxHeight: Math.max(0, Math.min(720, keyboard ? vv.height - 32 : vv.height * 0.75)),
      });
      cancelAnimationFrame(frame);
      if (keyboard && fields && active instanceof HTMLElement) {
        frame = requestAnimationFrame(() => {
          if (!fields.isConnected || document.activeElement !== active) return;
          const box = fields.getBoundingClientRect();
          const field = active.getBoundingClientRect();
          if (field.bottom > box.bottom - 8) fields.scrollTop += field.bottom - box.bottom + 8;
          else if (field.top < box.top + 8) fields.scrollTop -= box.top + 8 - field.top;
        });
      }
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open, gutter]);
  return style;
}
