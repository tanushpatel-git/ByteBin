"use client";

import { useEffect, useState } from "react";

/**
 * Tracks the mobile navigation state and closes it on Escape.
 */
export function useMobileNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return { open, setOpen, toggle: () => setOpen((value) => !value), close: () => setOpen(false) };
}
