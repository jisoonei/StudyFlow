"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      style={
        {
          // Sonner expects complete CSS colors, not bare OKLCH component tuples.
          fontFamily: "inherit",
          "--normal-bg": "var(--sf-a1-card, #FCFAFF)",
          "--normal-text": "#49345F",
          "--normal-border": "#E6DAF5",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
