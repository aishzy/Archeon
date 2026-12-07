interface PageDotProps {
  active?: boolean;
}

export function PageDot({ active = false }: PageDotProps) {
  return <span aria-hidden="true" className={`page-dot ${active ? "page-dot-active" : ""}`} />;
}
