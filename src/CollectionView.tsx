import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, Filter, KanbanSquare, Plus, Table2, Trash2, X } from "lucide-react";
import type { Collection, CollectionRow, CollectionProperty } from "./collectionTypes";

interface CollectionViewProps {
  collection: Collection;
  onChange: (next: Collection) => void;
}

type SortConfig = Collection["sort"];
type FilterConfig = Collection["filter"];

function propertyValue(row: CollectionRow, propertyId: string): string {
  const value = row.values[propertyId];
  if (typeof value === "boolean") return value ? "checked" : "";
  return value ?? "";
}

function applySort(rows: CollectionRow[], properties: CollectionProperty[], sort: SortConfig): CollectionRow[] {
  if (!sort) return rows;
  const property = properties.find((item) => item.id === sort.propertyId);
  const factor = sort.direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = propertyValue(a, sort.propertyId);
    const bv = propertyValue(b, sort.propertyId);
    if (property?.type === "checkbox") return factor * (Number(Boolean(a.values[sort.propertyId])) - Number(Boolean(b.values[sort.propertyId])));
    return factor * av.localeCompare(bv, undefined, { sensitivity: "base", numeric: true });
  });
}

function applyFilter(rows: CollectionRow[], filter: FilterConfig): CollectionRow[] {
  if (!filter || !filter.value.trim()) return rows;
  const needle = filter.value.trim().toLowerCase();
  return rows.filter((row) => propertyValue(row, filter.propertyId).toLowerCase().includes(needle));
}

function statusTone(status: string): string {
  switch (status) {
    case "Done": return "collection-chip-done";
    case "In progress": return "collection-chip-progress";
    case "Not started": return "collection-chip-idle";
    default: return "collection-chip-idle";
  }
}

const nextStatusCycle = ["Not started", "In progress", "Done"];

function BoardCardCell({
  property,
  row,
  onEdit,
}: {
  property: CollectionProperty | undefined;
  row: CollectionRow;
  onEdit: (rowId: string, propertyId: string, value: string) => void;
}) {
  if (!property) return null;
  if (property.type === "select") {
    const value = propertyValue(row, property.id);
    return (
      <button
        type="button"
        className={`collection-chip ${statusTone(value)}`}
        onClick={() => {
          const options = property.options ?? nextStatusCycle;
          const index = options.indexOf(value);
          onEdit(row.id, property.id, options[(index + 1) % Math.max(options.length, 1)] ?? value);
        }}
        title="Click to cycle the status"
      >
        {value || "—"}
      </button>
    );
  }
  if (property.type === "checkbox") {
    return <input type="checkbox" checked={Boolean(row.values[property.id])} onChange={(event) => onEdit(row.id, property.id, String(event.target.checked))} aria-label={property.name} />;
  }
  return null;
}

export default function CollectionView({ collection, onChange }: CollectionViewProps) {
  const [editing, setEditing] = useState<{ rowId: string; propertyId: string } | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const draftRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (editing && draftRef.current) {
      draftRef.current.focus();
      draftRef.current.select();
    }
  }, [editing]);

  const filterProperty = collection.properties.find((property) => property.id === collection.filter?.propertyId) ?? null;

  const visibleRows = useMemo(
    () => applyFilter(applySort(collection.rows, collection.properties, collection.sort), collection.filter),
    [collection.rows, collection.properties, collection.sort, collection.filter],
  );

  const commitEdit = () => {
    if (editing) {
      onChange({
        ...collection,
        rows: collection.rows.map((row) => (row.id === editing.rowId ? { ...row, values: { ...row.values, [editing.propertyId]: editDraft } } : row)),
      });
    }
    setEditing(null);
  };

  const editCell = (rowId: string, propertyId: string) => {
    const row = collection.rows.find((item) => item.id === rowId);
    setEditDraft(propertyValue(row ?? { id: rowId, values: {} }, propertyId));
    setEditing({ rowId, propertyId });
  };

  const boardProperty = collection.properties.find((property) => property.type === "select") ?? collection.properties[0];

  const boardGroups = useMemo(() => {
    if (!boardProperty) return [];
    const groups: { key: string; rows: CollectionRow[] }[] = [];
    for (const row of visibleRows) {
      const key = propertyValue(row, boardProperty.id) || "Uncategorized";
      const group = groups.find((item) => item.key === key);
      if (group) group.rows.push(row);
      else groups.push({ key, rows: [row] });
    }
    groups.sort((a, b) => nextStatusCycle.indexOf(a.key) - nextStatusCycle.indexOf(b.key));
    return groups;
  }, [visibleRows, boardProperty]);

  return (
    <section className="collection-section" aria-label="Structured collection">
      <div className="collection-controls">
        <div className="collection-view-toggle" role="tablist" aria-label="Collection view">
          <button
            type="button"
            role="tab"
            aria-selected={collection.view === "table"}
            className={collection.view === "table" ? "collection-view-button collection-view-active" : "collection-view-button"}
            onClick={() => onChange({ ...collection, view: "table" })}
          ><Table2 size={13} /> Table</button>
          <button
            type="button"
            role="tab"
            aria-selected={collection.view === "board"}
            className={collection.view === "board" ? "collection-view-button collection-view-active" : "collection-view-button"}
            onClick={() => onChange({ ...collection, view: "board" })}
          ><KanbanSquare size={13} /> Board</button>
        </div>

        <div className="collection-tools">
          <div className="collection-tool-wrap">
            <button
              type="button"
              className={`collection-tool-button ${collection.sort ? "collection-tool-active" : ""}`}
              onClick={() => { setSortMenuOpen((open) => !open); setFilterMenuOpen(false); }}
              aria-expanded={sortMenuOpen}
              aria-haspopup="menu"
              title="Sort rows"
            >{collection.sort
              ? (collection.sort.direction === "asc" ? <ArrowUpAZ size={13} /> : <ArrowDownAZ size={13} />)
              : <ArrowUpAZ size={13} />}<span>Sort</span></button>
            {sortMenuOpen && (
              <div className="popover collection-menu" role="menu" aria-label="Sort options">
                {collection.properties.map((property) => (
                  <div key={property.id} className="collection-sort-row">
                    <span>{property.name}</span>
                    <span className="collection-sort-actions">
                      <button
                        type="button"
                        onClick={() => { onChange({ ...collection, sort: { propertyId: property.id, direction: "asc" } }); setSortMenuOpen(false); }}
                        className={collection.sort?.propertyId === property.id && collection.sort.direction === "asc" ? "collection-sort-option collection-sort-selected" : "collection-sort-option"}
                        aria-label={`Sort by ${property.name} ascending`}
                      >Asc</button>
                      <button
                        type="button"
                        onClick={() => { onChange({ ...collection, sort: { propertyId: property.id, direction: "desc" } }); setSortMenuOpen(false); }}
                        className={collection.sort?.propertyId === property.id && collection.sort.direction === "desc" ? "collection-sort-option collection-sort-selected" : "collection-sort-option"}
                        aria-label={`Sort by ${property.name} descending`}
                      >Desc</button>
                    </span>
                  </div>
                ))}
                {collection.sort && (
                  <button type="button" className="collection-menu-clear" onClick={() => { onChange({ ...collection, sort: null }); setSortMenuOpen(false); }}>Clear sort</button>
                )}
              </div>
            )}
          </div>

          <div className="collection-tool-wrap">
            <button
              type="button"
              className={`collection-tool-button ${collection.filter && collection.filter.value ? "collection-tool-active" : ""}`}
              onClick={() => { setFilterMenuOpen((open) => !open); setSortMenuOpen(false); }}
              aria-expanded={filterMenuOpen}
              aria-haspopup="menu"
              title="Filter rows"
            ><Filter size={13} /><span>Filter</span></button>
            {filterMenuOpen && (
              <div className="popover collection-menu collection-filter-menu" role="menu" aria-label="Filter options">
                {collection.properties.map((property) => (
                  <label key={property.id} className="collection-filter-row">
                    <span>{property.name}</span>
                    <input
                      type="text"
                      placeholder="contains…"
                      defaultValue={collection.filter?.propertyId === property.id ? collection.filter.value : ""}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          onChange({ ...collection, filter: { propertyId: property.id, value: (event.target as HTMLInputElement).value } });
                          setFilterMenuOpen(false);
                        }
                        if (event.key === "Escape") {
                          onChange({ ...collection, filter: null });
                          setFilterMenuOpen(false);
                        }
                      }}
                      onBlur={(event) => {
                        if (event.target.value.trim()) {
                          onChange({ ...collection, filter: { propertyId: property.id, value: event.target.value } });
                        }
                      }}
                    />
                  </label>
                ))}
                {collection.filter && (
                  <button type="button" className="collection-menu-clear" onClick={() => { onChange({ ...collection, filter: null }); setFilterMenuOpen(false); }}>Clear filter</button>
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="collection-add-button"
          onClick={() => onChange({ ...collection, rows: [...collection.rows, { id: crypto.randomUUID(), values: {} }] })}
        ><Plus size={13} /><span>New row</span></button>
      </div>

      {filterProperty && collection.filter?.value && (
        <div className="collection-active-filter">
          <Filter size={11} />
          <span>{filterProperty.name}: “{collection.filter.value}”</span>
          <button type="button" onClick={() => onChange({ ...collection, filter: null })} aria-label="Clear filter"><X size={11} /></button>
        </div>
      )}

      {collection.rows.length === 0 ? (
        <div className="collection-empty">
          <KanbanSquare size={18} />
          <p>No items yet. Add your first row to start tracking.</p>
          <button type="button" className="collection-add-button" onClick={() => onChange({ ...collection, rows: [...collection.rows, { id: crypto.randomUUID(), values: {} }] })}>
            <Plus size={13} /><span>Add a row</span>
          </button>
        </div>
      ) : collection.view === "table" ? (
        <div className="collection-table-wrap" role="region" aria-label="Table view" tabIndex={0}>
          <table className="collection-table">
            <thead>
              <tr>
                {collection.properties.map((property) => (
                  <th key={property.id} scope="col">{property.name}</th>
                ))}
                <th scope="col" className="collection-row-actions-head"><span className="sr-only">Row actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  {collection.properties.map((property) => {
                    const isEditing = editing?.rowId === row.id && editing.propertyId === property.id;
                    if (isEditing) {
                      return (
                        <td key={property.id} className="collection-cell-editing">
                          <textarea
                            ref={draftRef}
                            value={editDraft}
                            onChange={(event) => setEditDraft(event.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); commitEdit(); }
                              if (event.key === "Escape") setEditing(null);
                            }}
                            rows={1}
                            aria-label={`Edit ${property.name}`}
                          />
                        </td>
                      );
                    }
                    if (property.type === "checkbox") {
                      return (
                        <td key={property.id}>
                          <input
                            type="checkbox"
                            checked={Boolean(row.values[property.id])}
                            onChange={(event) => onChange({ ...collection, rows: collection.rows.map((item) => (item.id === row.id ? { ...item, values: { ...item.values, [property.id]: event.target.checked } } : item)) })}
                            aria-label={`${property.name} for ${propertyValue(row, "title") || "untitled row"}`}
                          />
                        </td>
                      );
                    }
                    if (property.type === "select") {
                      const value = propertyValue(row, property.id);
                      return (
                        <td key={property.id}>
                          <select
                            value={value}
                            onChange={(event) => onChange({ ...collection, rows: collection.rows.map((item) => (item.id === row.id ? { ...item, values: { ...item.values, [property.id]: event.target.value } } : item)) })}
                            aria-label={`${property.name} for ${propertyValue(row, "title") || "untitled row"}`}
                            className={`collection-select ${statusTone(value)}`}
                          >
                            <option value="">—</option>
                            {(property.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </td>
                      );
                    }
                    return (
                      <td key={property.id} onDoubleClick={() => editCell(row.id, property.id)} title="Double-click to edit">
                        <span className={property.type === "title" ? "collection-title-value" : undefined}>{propertyValue(row, property.id) || "—"}</span>
                      </td>
                    );
                  })}
                  <td className="collection-row-actions">
                    <button
                      type="button"
                      className="collection-row-delete"
                      onClick={() => onChange({ ...collection, rows: collection.rows.filter((item) => item.id !== row.id) })}
                      aria-label={`Delete row ${propertyValue(row, "title") || "untitled"}`}
                      title="Delete row"
                    ><Trash2 size={12} /></button>
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr><td colSpan={collection.properties.length + 1} className="collection-no-match">No rows match the filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="collection-board" role="region" aria-label="Board view">
          {boardGroups.map((group) => (
            <div key={group.key} className="collection-board-column">
              <div className="collection-board-column-head">
                <span className={`collection-chip ${statusTone(group.key)}`}>{group.key}</span>
                <span className="collection-board-count">{group.rows.length}</span>
              </div>
              {group.rows.map((row) => (
                <div key={row.id} className="collection-card" onDoubleClick={() => editCell(row.id, "title")}>
                  {editing?.rowId === row.id && editing.propertyId === "title" ? (
                    <textarea
                      ref={draftRef}
                      value={editDraft}
                      onChange={(event) => setEditDraft(event.target.value)}
                      onBlur={commitEdit}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); commitEdit(); }
                        if (event.key === "Escape") setEditing(null);
                      }}
                      rows={1}
                      aria-label="Edit row name"
                    />
                  ) : (
                    <>
                      <p className="collection-card-title">{propertyValue(row, "title") || "Untitled"}</p>
                      {boardProperty && boardProperty.type === "select" && (
                        <div className="collection-card-property">
                          <span className="collection-card-label">{boardProperty.name}</span>
                          <select
                            value={propertyValue(row, boardProperty.id)}
                            onChange={(event) => onChange({ ...collection, rows: collection.rows.map((item) => (item.id === row.id ? { ...item, values: { ...item.values, [boardProperty.id]: event.target.value } } : item)) })}
                            aria-label={`${boardProperty.name} for ${propertyValue(row, "title") || "untitled row"}`}
                            className={`collection-select ${statusTone(propertyValue(row, boardProperty.id))}`}
                          >
                            <option value="">—</option>
                            {(boardProperty.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </div>
                      )}
                      {collection.properties
                        .filter((property) => property.id !== "title" && property.id !== boardProperty?.id)
                        .map((property) => (
                          <div key={property.id} className="collection-card-property">
                            <span className="collection-card-label">{property.name}</span>
                            <BoardCardCell property={property} row={row} onEdit={(rowId, propertyId, value) => onChange({ ...collection, rows: collection.rows.map((item) => (item.id === rowId ? { ...item, values: { ...item.values, [propertyId]: value } } : item)) })} />
                          </div>
                        ))}
                      <button type="button" className="collection-row-delete collection-card-delete" onClick={() => onChange({ ...collection, rows: collection.rows.filter((item) => item.id !== row.id) })} aria-label={`Delete card ${propertyValue(row, "title") || "untitled"}`}><Trash2 size={12} /></button>
                    </>
                  )}
                </div>
              ))}
              {group.rows.length === 0 && <p className="collection-board-empty">Nothing here.</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
