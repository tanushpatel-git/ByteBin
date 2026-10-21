"use client";

import { useEffect, useRef, useState } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#%&";

/**
 * Scrambles a line of text.
 *
 * The loader caption is written letter by letter, so the words arrive in a
 * jumble and settle in place. The visitor can read it, the machine is busy.
 */
export function useScramble(text: string, active: boolean, interval = 55): string {
  const [scrambled, setScrambled] = useState(text);
  const frame = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!active) return;

    const characters = text.split("");
    const settled = characters.map(() => false);

    const tick = () => {
      let pending = 0;
      for (let index = 0; index < characters.length; index += 1) {
        if (settled[index]) continue;
        pending += 1;
        // The last few letters fall into place first, so the line reads
        // roughly from the end.
        if (pending <= 2 || Math.random() < 0.22) {
          settled[index] = true;
          characters[index] = text[index];
        } else {
          characters[index] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      setScrambled(characters.join(""));
      if (settled.every(Boolean)) {
        setScrambled(text);
        if (frame.current) clearInterval(frame.current);
        frame.current = null;
      }
    };

    frame.current = setInterval(tick, interval);
    return () => {
      if (frame.current) clearInterval(frame.current);
      frame.current = null;
    };
  }, [active, interval, text]);

  return active ? scrambled : text;
}
