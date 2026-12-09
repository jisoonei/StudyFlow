import { useEffect, useState, type CSSProperties } from "react";
import "./compact-dialog.css";

/** Opt-in visual viewport positioning for keyboard-sensitive dialogs. */
export function useCompactDialogViewport(open: boolean) {
  const [style, setStyle] = useState<CSSProperties>();
  useEffect(() => {
    if (!open) { setStyle(undefined); return; }
    const vv = window.visualViewport;
    const update = () => {
      if (!window.matchMedia("(max-width: 767px)").matches || !vv) {
        setStyle(undefined);
        return;
      }
      setStyle({
        top: vv.offsetTop + vv.height / 2,
        left: vv.offsetLeft + vv.width / 2,
        width: Math.min(420, Math.max(0, vv.width - 32)),
        maxHeight: Math.max(0, vv.height - 32),
      });
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);
  return style;
}
