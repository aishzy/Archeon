/**
 * Archeon HTML → Markdown converter.
 *
 * Walks a page's Tiptap-generated HTML and emits readable Markdown. Internal
 * `page://{id}` links export as Obsidian-style `[[Title]]` wikilinks so
 * exports round-trip through Archeon's Markdown import. Blocks with no
 * Markdown equivalent are exported as fenced HTML comments rather than
 * being dropped silently.
 */

export interface ExportOptions {
  /** Resolves a page id to its current title for wikilink export. */
  titleForId: (id: string) => string | undefined;
}

interface BlockContext {
  options: ExportOptions;
  /** Markdown lines for the current top-level block. */
  lines: string[];
}

function escapeMarkdownText(text: string) {
  return text.replace(/([*_`~[\]])/g, "\\$1");
}

function escapeYamlValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function encodeUrl(url: string) {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\s/g, "%20");
}

/** True when the node's children are only text and inline marks. */
function hasOnlyInlineContent(node: Element): boolean {
  return Array.from(node.children).every((child) => INLINE_TAGS.has(child.tagName));
}

const INLINE_TAGS = new Set(["STRONG", "B", "EM", "I", "S", "DEL", "CODE", "A", "TIME", "SMALL", "SPAN", "BR", "U", "MARK"]);

function inlineMarkdown(node: Node, context: BlockContext): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeMarkdownText(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const element = node as Element;
  const children = () => Array.from(element.childNodes).map((child) => inlineMarkdown(child, context)).join("");
  switch (element.tagName) {
    case "STRONG":
    case "B":
      return `**${children()}**`;
    case "EM":
    case "I":
      return `*${children()}*`;
    case "S":
    case "DEL":
      return `~~${children()}~~`;
    case "U":
      return `++${children()}++`;
    case "MARK":
      return `==${children()}==`;
    case "CODE":
      return `\`${element.textContent ?? ""}\``;
    case "TIME": {
      const date = element.getAttribute("datetime") ?? element.getAttribute("data-date") ?? element.textContent ?? "";
      return date.trim() ? `{{date:${date.trim()}}}` : "";
    }
    case "A": {
      const href = element.getAttribute("href") ?? "";
      const label = (element.textContent ?? "").trim() || href;
      if (href.startsWith("page://")) {
        const id = href.slice("page://".length);
        const title = context.options.titleForId(id);
        return title ? `[[${title}|${label}]]` : `[[${label}]]`;
      }
      if (href.startsWith("wiki://")) {
        const name = decodeURIComponent(href.slice("wiki://".length));
        return name ? `[[${name}]]` : label;
      }
      if (!href) return label;
      return `[${label}](${encodeUrl(href)})`;
    }
    case "BR":
      return "\n";
    default:
      return children();
  }
}

function taskListMarkdown(list: Element, context: BlockContext): string[] {
  const lines: string[] = [];
  for (const item of Array.from(list.children)) {
    if (item.tagName !== "LI") continue;
    const checked = item.getAttribute("data-checked") === "true";
    const marker = `- [${checked ? "x" : " "}] `;
    const content = item.querySelector("div");
    const source = content ?? item;
    const paragraphs = Array.from(source.querySelectorAll(":scope > p"));
    if (paragraphs.length === 0) {
      lines.push(`${marker}${inlineMarkdown(source, context).replace(/\n/g, " ").trim()}`);
      continue;
    }
    lines.push(`${marker}${paragraphs.map((p) => inlineMarkdown(p, context).trim()).join("\n")}`);
  }
  return lines;
}

function tableMarkdown(table: Element, context: BlockContext): string[] {
  const rowMarkup = (row: Element) =>
    `| ${Array.from(row.children)
      .map((cell) => inlineMarkdown(cell, context).replace(/\n/g, " ").trim() || " ")
      .join(" | ")} |`;
  const rows = Array.from(table.querySelectorAll("tr"));
  if (rows.length === 0) return [];
  const lines = [rowMarkup(rows[0])];
  const columnCount = rows[0].children.length;
  lines.push(`| ${Array.from({ length: columnCount }, () => "---").join(" | ")} |`);
  for (const row of rows.slice(1)) lines.push(rowMarkup(row));
  return lines;
}

function codeBlockMarkdown(pre: Element): string[] {
  const code = pre.querySelector("code");
  const language = code?.getAttribute("data-language") ?? "";
  const body = (code?.textContent ?? pre.textContent ?? "").replace(/\n$/, "");
  return ["```" + language, body, "```"];
}

/**
 * Toggle/details blocks serialize as a fenced raw-HTML region because
 * standard Markdown has no collapsible-block equivalent. The importer
 * recognizes the same structure and restores the block.
 */
function escapeHtmlText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function detailsMarkdown(details: Element, context: BlockContext): string[] {
  const summary = details.querySelector("summary");
  const summaryText = summary ? (summary.textContent ?? "").trim() : "";
  const content = details.querySelector('[data-type="detailsContent"], details > div');
  const innerBlocks: string[] = [];
  const source = content ?? details;
  for (const child of Array.from(source.children)) {
    if (child.tagName === "SUMMARY") continue;
    const lines = blockMarkdown(child, context);
    if (lines.length > 0) innerBlocks.push(lines.join("\n"));
  }
  const level = summary?.getAttribute("data-level") ?? "";
  const levelAttr = level ? ` data-level="${escapeHtmlText(level)}"` : "";
  const lines = ["<!-- archeon:toggle -->"];
  lines.push(`<details${levelAttr}>`);
  lines.push(`<summary${levelAttr}>${escapeHtmlText(summaryText)}</summary>`);
  // Blank lines keep inner paragraph blocks separate on reimport.
  if (innerBlocks.length > 0) lines.push("", innerBlocks.join("\n\n"), "");
  lines.push("</details>");
  lines.push("<!-- /archeon:toggle -->");
  return lines;
}

/** Image blocks keep src/alt/width as a raw HTML img (data URLs included). */
function imageBlockMarkdown(img: Element): string[] {
  const src = img.getAttribute("src") ?? "";
  const alt = img.getAttribute("alt") ?? "";
  const width = img.getAttribute("width") ?? "100";
  return [`<img src="${escapeHtmlText(src)}" alt="${escapeHtmlText(alt)}" width="${escapeHtmlText(width)}" data-block-image="true">`];
}

function calloutMarkdown(callout: Element, context: BlockContext): string[] {
  const variant = callout.getAttribute("data-variant") ?? "info";
  const lines = ["> [!" + variant + "]"];
  for (const paragraph of Array.from(callout.querySelectorAll(":scope > p"))) {
    lines.push(...inlineMarkdown(paragraph, context).trim().split("\n").map((line) => `> ${line}`.trimEnd()));
  }
  return lines;
}

function blockMarkdown(node: Element, context: BlockContext): string[] {
  switch (node.tagName) {
    case "H1":
      return [`# ${inlineMarkdown(node, context).trim()}`];
    case "H2":
      return [`## ${inlineMarkdown(node, context).trim()}`];
    case "H3":
    case "H4":
    case "H5":
    case "H6": {
      const level = Number(node.tagName[1]);
      return [`${"#".repeat(Math.min(level, 3))} ${inlineMarkdown(node, context).trim()}`];
    }
    case "P":
      return [inlineMarkdown(node, context).trim()];
    case "UL":
      if (node.getAttribute("data-type") === "taskList") return taskListMarkdown(node, context);
      return Array.from(node.children).filter((child) => child.tagName === "LI")
        .map((li) => `- ${inlineMarkdown(li, context).replace(/\n/g, " ").trim()}`);
    case "OL":
      return Array.from(node.children).filter((child) => child.tagName === "LI")
        .map((li, index) => `${index + 1}. ${inlineMarkdown(li, context).replace(/\n/g, " ").trim()}`);
    case "BLOCKQUOTE": {
      const paragraphs = Array.from(node.querySelectorAll("p"));
      if (paragraphs.length === 0) return [`> ${inlineMarkdown(node, context).trim()}`];
      return paragraphs.map((p) => `> ${inlineMarkdown(p, context).trim()}`);
    }
    case "PRE":
      return codeBlockMarkdown(node);
    case "TABLE":
      return tableMarkdown(node, context);
    case "HR":
      return ["---"];
    case "IMG":
      return imageBlockMarkdown(node);
    case "TIME": {
      const date = inlineMarkdown(node, context).trim();
      return [date];
    }
    case "DIV":
      if (node.getAttribute("data-callout") === "true") return calloutMarkdown(node, context);
      if (node.getAttribute("data-type") === "details") return detailsMarkdown(node, context);
      if (node.getAttribute("data-toc") === "true") return ["<!-- archeon:table-of-contents -->"];
      break;
    case "DETAILS":
      return detailsMarkdown(node, context);
  }
  // Unsupported block: keep it verbatim inside an HTML comment so nothing
  // is silently discarded on export.
  const lines = ["<!-- archeon: unsupported block -->"];
  if (hasOnlyInlineContent(node)) lines.push(inlineMarkdown(node, context).trim());
  else lines.push(node.outerHTML);
  lines.push("<!-- /archeon: unsupported block -->");
  return lines;
}

/** Builds YAML frontmatter from a page's stored properties. Always includes a title field. */
export function buildFrontmatter(fields: Array<[key: string, value: string | undefined]>, pageTitle: string): string {
  const entries = fields.filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "");
  const lines = [`title: "${escapeYamlValue(pageTitle)}"`, ...entries.map(([key, value]) => `${key}: "${escapeYamlValue(String(value))}"`)];
  return `---\n${lines.join("\n")}\n---`;
}

export function htmlToMarkdown(html: string, options: ExportOptions): string {
  const document = new DOMParser().parseFromString(html, "text/html");
  const context: BlockContext = { options, lines: [] };
  const blocks: string[] = [];
  for (const node of Array.from(document.body.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").trim();
      if (text) blocks.push(text);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const lines = blockMarkdown(node as Element, context);
    if (lines.length > 0) blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n") + (blocks.length > 0 ? "\n" : "");
}

/**
 * Derives a safe filename from a page title: collapses whitespace and
 * path/separator characters, trims length, and falls back to "untitled".
 */
export function safePageFilename(title: string): string {
  const cleaned = (title || "Untitled")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .replace(/[-_\s]+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 80);
  return (cleaned || "untitled") + ".md";
}
