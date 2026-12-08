/**
 * Markdown → Archeon HTML converter.
 *
 * Imports a Markdown document as Tiptap editor HTML. The mapping covers the
 * syntax the editor supports (headings, lists, checklists, quotes, code
 * fences, dividers, GFM tables, inline marks) plus Archeon-specific
 * conventions: `[[wikilinks]]`, `> [!info]` callouts, and `{{date:…}}` dates.
 *
 * Unsupported Markdown constructs are not discarded: whenever a construct
 * has no native equivalent it degrades to the closest supported block so the
 * text stays visible and editable.
 */

export interface WikiLink {
  /** Raw inner text of the [[...]], e.g. "Field Notes" or "Field Notes|display". */
  source: string;
}

export interface MarkdownParseResult {
  /** Editor-ready HTML body. */
  html: string;
  /** YAML frontmatter fields, in document order. */
  frontmatter: Record<string, string>;
  /** Every [[wikilink]] found in the document (before resolution). */
  wikiLinks: WikiLink[];
}

const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const HR_RE = /^(?:\*{3,}|-{3,}|_{3,})\s*$/;
const FENCE_RE = /^```(\w*)\s*$/;
const BULLET_ITEM_RE = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED_ITEM_RE = /^(\s*)\d+[.)]\s+(.*)$/;
const TASK_ITEM_RE = /^(\s*)([-*+]|\d+[.)])\s+\[([ xX])\]\s+(.*)$/;
const QUOTE_RE = /^>\s?(.*)$/;
const TABLE_ROW_RE = /^\|(.+)\|\s*$/;
const TABLE_DELIMITER_RE = /^\|(\s*:?-{3,}:?\s*\|)+$/;
const CALLOUT_RE = /^\[!(info|note|warning)\]\s*(.*)$/;

function escapeText(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(value: string) {
  return escapeText(value).replace(/"/g, "&quot;");
}

function renderInline(raw: string, wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  // Temporarily protect code spans, wikilinks and links from inline-mark processing.
  const protectedSpans: string[] = [];
  const protect = (value: string) => {
    protectedSpans.push(value);
    return `\u0000${protectedSpans.length - 1}\u0000`;
  };

  let text = raw;
  text = text.replace(/`([^`]+)`/g, (_, code: string) => protect(`<code>${escapeText(code)}</code>`));
  text = text.replace(/\[\[([^\[\]]+)\]\]/g, (_, inner: string) => {
    const [rawTitle, rawLabel] = inner.split("|");
    const title = (rawTitle ?? "").trim();
    const label = rawLabel?.trim() || title;
    wikiCollector.push({ source: inner });
    const targetId = title ? wikiTargets.get(title.toLowerCase()) : undefined;
    const safeLabel = escapeText(label);
    const safeTitle = escapeAttr(title);
    if (targetId) return protect(`<a href="page://${targetId}">${safeLabel}</a>`);
    // Unresolved: keep visible, searchable, and distinct from a plain link.
    return protect(`<a href="wiki://${encodeURIComponent(title)}" title="Link target not found in this workspace" class="wiki-link-unresolved">${safeLabel}${title && title !== label ? `<small> (${safeTitle})</small>` : ""}</a>`);
  });
  // Images must run before links so ![alt](src) is not half-converted to a
  // link. Raw <img> tags (Archeon export keeps width/attrs) pass through.
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt: string, src: string) =>
    protect(`<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" data-block-image="true">`),
  );
  text = text.replace(/<img\s[^>]*>/gi, (tag: string) => protect(tag));
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    const safeHref = escapeAttr(href);
    // Relative links have nothing to resolve against in a local workspace, so
    // they import as visible text (label + path) instead of a dead link.
    if (!/^(https?:\/\/|page:|mailto:|#|wiki:)/.test(href)) {
      return protect(`${escapeText(label)} (${escapeText(href)})`);
    }
    const isInternal = href.startsWith("page://");
    return protect(`<a href="${safeHref}"${isInternal ? "" : ' rel="noopener noreferrer" target="_blank"'}>${renderInline(label, [], wikiTargets)}</a>`);
  });
  // Bold must be matched before italic.
  text = text.replace(/\*\*([^*]+)\*\*/g, (_, value: string) => protect(`<strong>${renderInline(value, [], wikiTargets)}</strong>`));
  text = text.replace(/__([^_]+)__/g, (_, value: string) => protect(`<strong>${renderInline(value, [], wikiTargets)}</strong>`));
  text = text.replace(/\*([^*]+)\*/g, (_, value: string) => protect(`<em>${renderInline(value, [], wikiTargets)}</em>`));
  text = text.replace(/_([^_]+)_/g, (_, value: string) => protect(`<em>${renderInline(value, [], wikiTargets)}</em>`));
  text = text.replace(/~~([^~]+)~~/g, (_, value: string) => protect(`<s>${renderInline(value, [], wikiTargets)}</s>`));
  text = text.replace(/\+\+([^+]+)\+\+/g, (_, value: string) => protect(`<u>${renderInline(value, [], wikiTargets)}</u>`));
  text = text.replace(/==([^=]+)==/g, (_, value: string) => protect(`<mark>${renderInline(value, [], wikiTargets)}</mark>`));
  text = text.replace(/{{date:([^}]+)}}/g, (_, value: string) => {
    const date = value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return protect(escapeText(`{{date:${value}}}`));
    return protect(`<time data-page-date="true" datetime="${date}"></time>`);
  });

  text = escapeText(text);
  // Restore protected spans (escapeText already escaped their raw text
  // content, so restoring is lossless).
  text = text.replace(/\u0000(\d+)\u0000/g, (_, index: string) => {
    const span = protectedSpans[Number(index)];
    return span ?? "";
  });
  return text;
}

function renderListItemBody(raw: string, wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  return renderInline(raw, wikiCollector, wikiTargets);
}

function renderTaskItem(checked: boolean, raw: string, wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  return `<li data-type="taskItem" data-checked="${checked ? "true" : "false"}"><label><input type="checkbox"${checked ? ' checked="checked"' : ""}><span></span></label><div><p>${renderInline(raw, wikiCollector, wikiTargets)}</p></div></li>`;
}

function renderCodeBlock(lines: string[], language: string): string {
  const body = lines.length ? escapeText(lines.join("\n")) : "";
  return `<pre><code${language ? ` data-language="${escapeAttr(language)}"` : ""}>${body}</code></pre>`;
}

function renderTable(rows: string[][]): string {
  const cell = (value: string, tag: string) => `<${tag}>${value}</${tag}>`;
  const [header, ...bodyRows] = rows;
  const headerRow = `<tr>${header.map((value) => cell(value, "th")).join("")}</tr>`;
  const bodyMarkup = bodyRows.map((row) => `<tr>${row.map((value) => cell(value, "td")).join("")}</tr>`).join("");
  return `<table><tbody>${headerRow}${bodyMarkup}</tbody></table>`;
}

/** Splits a table row on unescaped pipes and unescapes inline pipe escapes. */
function splitTableRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  for (let index = 1; index < line.length - 1; index += 1) {
    const character = line[index];
    if (character === "\\" && line[index + 1] === "|") {
      current += "|";
      index += 1;
    } else if (character === "|") {
      cells.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  cells.push(current.trim());
  return cells;
}

function renderHeading(level: number, raw: string, wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  // The editor supports heading levels 1–3; deeper levels import as the
  // closest supported level instead of disappearing.
  const clampedLevel = Math.min(level, 3);
  const markup = renderInline(raw, wikiCollector, wikiTargets);
  return level > 3
    ? `<h${clampedLevel} data-import-heading="${level}">${markup}</h${clampedLevel}>`
    : `<h${clampedLevel}>${markup}</h${clampedLevel}>`;
}

export function parseMarkdown(markdown: string, wikiTargets: ReadonlyMap<string, string> = new Map()): MarkdownParseResult {
  const frontmatter: Record<string, string> = {};
  const wikiCollector: WikiLink[] = [];
  const html: string[] = [];
  let remaining = markdown.replace(/\r\n?/g, "\n");

  const frontmatterMatch = /^---\n([\s\S]*?)\n---\n/.exec(remaining);
  if (frontmatterMatch) {
    for (const line of frontmatterMatch[1].split("\n")) {
      const field = /^([A-Za-z][\w -]*):\s*(.*)$/.exec(line);
      if (field) {
        // Strip one layer of surrounding quotes (single or double), per YAML.
        let value = field[2].trim();
        if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
          value = value.slice(1, -1).replace(/\\(["\\])/g, "$1");
        }
        frontmatter[field[1].trim().toLowerCase()] = value;
      }
    }
    remaining = remaining.slice(frontmatterMatch[0].length);
  }

  const lines = remaining.split("\n");
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const stripped = line.trim();

    // Blank line
    if (!stripped) {
      index += 1;
      continue;
    }

    // Archeon table of contents marker
    if (stripped === "<!-- archeon:table-of-contents -->") {
      html.push('<div data-toc="true"></div>');
      index += 1;
      continue;
    }

    // Archeon toggle block: raw <details>…</details> between markers.
    if (stripped === "<!-- archeon:toggle -->") {
      index += 1;
      const raw: string[] = [];
      while (index < lines.length && lines[index].trim() !== "<!-- /archeon:toggle -->") {
        raw.push(lines[index]);
        index += 1;
      }
      index += 1; // closing marker
      html.push(parseToggleBlock(raw, wikiCollector, wikiTargets));
      continue;
    }

    // Standalone raw <img> line (Archeon image export)
    const rawImage = /^<img\s[^>]*>$/i.exec(stripped);
    if (rawImage) {
      html.push(stripped);
      index += 1;
      continue;
    }

    // Fenced code block
    const fence = FENCE_RE.exec(stripped);
    if (fence) {
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !FENCE_RE.test(lines[index].trim())) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1; // closing fence
      html.push(renderCodeBlock(code, fence[1]));
      continue;
    }

    // Divider
    if (HR_RE.test(stripped) && stripped[0] !== "[") {
      html.push("<hr>");
      index += 1;
      continue;
    }

    // Heading
    const heading = HEADING_RE.exec(stripped);
    if (heading) {
      html.push(renderHeading(heading[1].length, heading[2], wikiCollector, wikiTargets));
      index += 1;
      continue;
    }

    // Blockquote (possibly a callout)
    if (QUOTE_RE.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && QUOTE_RE.test(lines[index])) {
        quoted.push(QUOTE_RE.exec(lines[index])![1]);
        index += 1;
      }
      const callout = CALLOUT_RE.exec(quoted[0] ?? "");
      const variant = callout?.[1];
      if (variant) {
        const lead = callout![2];
        const rest = lead ? [lead, ...quoted.slice(1)] : quoted.slice(1);
        html.push(renderCallout(variant, rest.join("\n"), wikiCollector, wikiTargets));
      } else {
        const content = quoted.join("\n").trim();
        if (content) html.push(`<blockquote><p>${renderInline(content, wikiCollector, wikiTargets)}</p></blockquote>`);
      }
      continue;
    }

    // Table
    if (TABLE_ROW_RE.test(line) && index + 1 < lines.length && TABLE_DELIMITER_RE.test(lines[index + 1].trim())) {
      const rows: string[][] = [splitTableRow(line)];
      index += 2;
      while (index < lines.length && TABLE_ROW_RE.test(lines[index])) {
        const rowCells = splitTableRow(lines[index]);
        if (rowCells.length !== rows[0].length) break;
        rows.push(rowCells);
        index += 1;
      }
      html.push(renderTable(rows.map((row) => row.map((cell) => renderInline(cell, wikiCollector, wikiTargets)))));
      continue;
    }

    // Lists (bulleted, ordered, task)
    const taskMatch = TASK_ITEM_RE.exec(line);
    if (taskMatch) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = TASK_ITEM_RE.exec(lines[index]);
        if (!item) break;
        items.push(renderTaskItem(item[3].toLowerCase() === "x", item[4], wikiCollector, wikiTargets));
        index += 1;
      }
      html.push(`<ul data-type="taskList">${items.join("")}</ul>`);
      continue;
    }
    const bulletMatch = BULLET_ITEM_RE.exec(line);
    if (bulletMatch) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = BULLET_ITEM_RE.exec(lines[index]);
        if (!item) break;
        items.push(`<li><p>${renderListItemBody(item[2], wikiCollector, wikiTargets)}</p></li>`);
        index += 1;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    const orderedMatch = ORDERED_ITEM_RE.exec(line);
    if (orderedMatch) {
      const ordered: string[] = [];
      while (index < lines.length) {
        const item = ORDERED_ITEM_RE.exec(lines[index]);
        if (!item) break;
        ordered.push(`<li><p>${renderListItemBody(item[2], wikiCollector, wikiTargets)}</p></li>`);
        index += 1;
      }
      html.push(`<ol>${ordered.join("")}</ol>`);
      continue;
    }

    // Paragraph
    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !HEADING_RE.test(lines[index].trim()) && !FENCE_RE.test(lines[index].trim()) && !QUOTE_RE.test(lines[index]) && !BULLET_ITEM_RE.test(lines[index]) && !ORDERED_ITEM_RE.test(lines[index]) && !HR_RE.test(lines[index].trim()) && !TASK_ITEM_RE.test(lines[index]) && !TABLE_ROW_RE.test(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    const content = paragraph.join("\n").trim();
    if (content) html.push(`<p>${renderInline(content, wikiCollector, wikiTargets)}</p>`);
  }

  const body = html.join("");
  return {
    html: body,
    frontmatter,
    wikiLinks: wikiCollector,
  };
}

function renderCallout(variant: string, content: string, wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  const lines = content.split("\n").map((line) => line.trim()).filter(Boolean);
  const body = lines.length
    ? lines.map((line) => `<p>${renderInline(line, wikiCollector, wikiTargets)}</p>`).join("")
    : "<p></p>";
  return `<div data-callout="true" data-variant="${escapeAttr(variant)}">${body}</div>`;
}

/**
 * Restores an exported toggle block. The export writes the raw
 * <details><summary>…</summary>…</details> HTML between Archeon markers;
 * the summary's data-level survives for toggle headings.
 */
function parseToggleBlock(raw: string[], wikiCollector: WikiLink[], wikiTargets: ReadonlyMap<string, string>): string {
  const text = raw.join("\n");
  const levelMatch = /<summary[^>]*\sdata-level="([^"]*)"/.exec(text);
  const level = levelMatch?.[1] ?? "";
  const summaryMatch = /<summary[^>]*>([\s\S]*?)<\/summary>/.exec(text);
  // Summary text is raw-escaped HTML: undo the escaping, then run it through
  // inline rendering so wiki/inline-mark syntax (if present) resolves.
  const summaryText = summaryMatch ? summaryMatch[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/<[^>]+>/g, "").trim() : "";
  const summaryHtml = renderInline(summaryText, wikiCollector, wikiTargets);
  const levelAttr = level ? ` data-level="${escapeAttr(level)}"` : "";

  const afterSummary = summaryMatch ? text.slice(summaryMatch.index + summaryMatch[0].length) : "";
  const contentMatch = /<div[^>]*data-type="detailsContent"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/details>|$)/.exec(afterSummary);
  const contentRaw = contentMatch ? contentMatch[1] : afterSummary.replace(/<\/details>\s*$/, "");
  const inner = parseMarkdown(contentRaw, wikiTargets);
  wikiCollector.push(...inner.wikiLinks);

  return `<details${levelAttr}><summary${levelAttr}>${summaryHtml}</summary><div data-type="detailsContent">${inner.html}</div></details>`;
}
