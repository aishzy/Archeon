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
}

const Bands = memo(function Bands({ className, animated, variant = "hero" }: BandsProps) {
  return (
    <div
      className={`arch-photo-bg ${animated ? "arch-photo-bg-animated" : ""} ${
        variant === "final" ? "arch-photo-bg-final" : ""
      } ${className ?? ""}`}
      aria-hidden="true"
    >
      <picture>
        <source media="(max-width: 760px)" srcSet="/background-hero-sm.jpg" />
        <img src="/background-hero.jpg" alt="" draggable={false} />
      </picture>
    </div>
  );
});

export default Bands;
