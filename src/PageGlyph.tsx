import { FileText, Star } from "lucide-react";

interface PageGlyphProps {
  icon?: string;
  favorite?: boolean;
  size?: number;
}

export function PageGlyph({ icon, favorite, size = 14 }: PageGlyphProps) {
  if (icon) return <span className="page-icon" aria-hidden="true">{icon}</span>;
  if (favorite) return <Star size={Math.max(12, size - 1)} fill="currentColor" aria-hidden="true" />;
  return <FileText size={size} strokeWidth={1.7} aria-hidden="true" />;
}
