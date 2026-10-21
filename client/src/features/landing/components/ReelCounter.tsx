"use client";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** One digit, on its own column, rolling up as the number changes. */
function Digit({ value }: { value: number }) {
  return (
    <span className="reel-digit" aria-hidden="true">
      <span className="reel-digit__track" style={{ transform: `translateY(${-value * 10}%)` }}>
        {DIGITS.map((digit) => (
          <span key={digit} className="reel-digit__cell">
            {digit}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * The counter.
 *
 * It counts the reels that are really ready, not a made up percentage. Every
 * digit is a column that rolls, so the number reads as a machine working.
 */
export default function ReelCounter({ value, total }: { value: number; total: number }) {
  const shown = String(Math.min(value, total)).padStart(2, "0");

  return (
    <div className="reel-counter">
      <span className="reel-counter__digits" aria-hidden="true">
        {shown.split("").map((digit, index) => (
          <Digit key={index} value={Number(digit)} />
        ))}
      </span>
      <span className="reel-counter__total" aria-hidden="true">
        / {String(total).padStart(2, "0")}
      </span>
      <span className="sr-only">
        {value} of {total} reels ready
      </span>
    </div>
  );
}
