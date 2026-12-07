export type CollectionPropertyType = "title" | "text" | "select" | "checkbox" | "date";

export interface CollectionProperty {
  id: string;
  name: string;
  type: CollectionPropertyType;
  /** Present only for "select" properties; each option is a plain string label. */
  options?: string[];
}

export interface CollectionRow {
  id: string;
  /** property id -> raw value (string, boolean, or ISO yyyy-mm-dd string) */
  values: Record<string, string | boolean>;
}

export type CollectionViewMode = "table" | "board";

export interface CollectionSort {
  propertyId: string;
  direction: "asc" | "desc";
}

export interface CollectionFilter {
  /** property id -> substring (text/title) or exact option (select) */
  propertyId: string;
  value: string;
}

export interface Collection {
  properties: CollectionProperty[];
  rows: CollectionRow[];
  view: CollectionViewMode;
  sort: CollectionSort | null;
  filter: CollectionFilter | null;
}

/** A mutable editing shape used when adding the first property option. */
export function cloneCollection(collection: Collection): Collection {
  return {
    properties: collection.properties.map((property) => ({ ...property, options: property.options ? [...property.options] : undefined })),
    rows: collection.rows.map((row) => ({ ...row, values: { ...row.values } })),
    view: collection.view,
    sort: collection.sort ? { ...collection.sort } : null,
    filter: collection.filter ? { ...collection.filter } : null,
  };
}
