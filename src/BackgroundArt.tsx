/**
 * Ambient background built from the reference 3D artwork: glossy reflective
 * curves with blue, white, and rainbow light streaks on a near-black canvas.
 * Served as an optimized JPEG (large + small variants) with a dark vignette
 * overlay for text readability, plus an optional slow drift that respects
 * reduced-motion preferences (disabled in CSS).
 */
import { memo } from "react";

interface BandsProps {
  className?: string;
  animated?: boolean;
  /** Overlay strength: "hero" keeps the artwork vibrant, "final" adds more fade. */
  variant?: "hero" | "final";
  /** Which artwork to use — matches the current UI theme. Defaults to dark. */
  theme?: "light" | "dark";
}

const Bands = memo(function Bands({
  className,
  animated,
  variant = "hero",
  theme = "dark",
}: BandsProps) {
  const dark = theme === "dark";
  return (
    <div
      className={`arch-photo-bg ${dark ? "" : "arch-photo-bg-light"} ${
        animated ? "arch-photo-bg-animated" : ""
      } ${variant === "final" ? "arch-photo-bg-final" : ""} ${className ?? ""}`}
      aria-hidden="true"
    >
      <picture>
        <source
          media="(max-width: 760px)"
          srcSet={dark ? "/background-hero-sm.jpg" : "/background-hero-light-sm.jpg"}
        />
        <img
          src={dark ? "/background-hero.jpg" : "/background-hero-light.jpg"}
          alt=""
          draggable={false}
        />
      </picture>
    </div>
  );
});

export default Bands;
