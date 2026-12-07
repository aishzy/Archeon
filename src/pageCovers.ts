/** Cover treatments rendered with layered gradients from the app palette. */
export interface PageCover {
  id: string;
  label: string;
}

export const PAGE_COVERS: PageCover[] = [
  { id: "aurora", label: "Aurora" },
  { id: "tide", label: "Tide" },
  { id: "dusk", label: "Dusk" },
  { id: "mist", label: "Mist" },
  { id: "ember", label: "Ember" },
  { id: "graphite", label: "Graphite" },
];
