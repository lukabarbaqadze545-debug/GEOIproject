/**
 * HTML → neutral block model.
 *
 * The notebook stores TipTap HTML. Rather than teaching each exporter to read
 * HTML, we parse once into a small intermediate representation that DOCX,
 * Markdown and plain text all consume. That is also what makes export testable
 * without loading the (large) docx library.
 */

export type Align = 'left' | 'center' | 'right' | 'justify';

export interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  link?: string;
  /** A hard line break inside a paragraph; `text` is empty. */
  lineBreak?: boolean;
}

export interface TableCellBlock {
  inlines: Inline[];
  header: boolean;
}

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; inlines: Inline[]; align?: Align }
  | { type: 'paragraph'; inlines: Inline[]; align?: Align }
  | {
      type: 'listItem';
      ordered: boolean;
      level: number;
      inlines: Inline[];
      /** null for plain bullets, boolean for checklist items. */
      checked: boolean | null;
    }
  | { type: 'quote'; inlines: Inline[] }
  | { type: 'code'; text: string; language: string | null }
  | { type: 'hr' }
  | { type: 'table'; rows: { cells: TableCellBlock[] }[] };

type Marks = Omit<Inline, 'text' | 'lineBreak'>;

const MARK_TAGS: Record<string, keyof Marks> = {
  STRONG: 'bold',
  B: 'bold',
  EM: 'italic',
  I: 'italic',
  U: 'underline',
  INS: 'underline',
  S: 'strike',
  STRIKE: 'strike',
  DEL: 'strike',
  CODE: 'code',
};

function parseAlign(el: Element): Align | undefined {
  const style = el.getAttribute('style') ?? '';
  const match = /text-align:\s*(left|center|right|justify)/.exec(style);
  if (match) return match[1] as Align;
  const attr = el.getAttribute('data-text-align');
  if (attr === 'left' || attr === 'center' || attr === 'right' || attr === 'justify') return attr;
  return undefined;
}

/** Collapses runs of whitespace the way HTML rendering does. */
function normalise(text: string): string {
  return text.replace(/\s+/g, ' ');
}

function collectInlines(node: Node, marks: Marks, out: Inline[]): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3 /* TEXT_NODE */) {
      const text = normalise(child.textContent ?? '');
      if (text) out.push({ text, ...marks });
      continue;
    }
    if (child.nodeType !== 1 /* ELEMENT_NODE */) continue;

    const el = child as Element;
    const tag = el.tagName.toUpperCase();

    if (tag === 'BR') {
      out.push({ text: '', lineBreak: true });
      continue;
    }
    if (tag === 'A') {
      const href = el.getAttribute('href') ?? '';
      collectInlines(el, { ...marks, link: href || undefined }, out);
      continue;
    }
    const mark = MARK_TAGS[tag];
    collectInlines(el, mark ? { ...marks, [mark]: true } : marks, out);
  }
}

export function inlinesOf(el: Element): Inline[] {
  const out: Inline[] = [];
  collectInlines(el, {}, out);
  // Trim leading/trailing whitespace-only runs.
  while (out.length && !out[0]!.lineBreak && !out[0]!.text.trim()) out.shift();
  while (out.length && !out[out.length - 1]!.lineBreak && !out[out.length - 1]!.text.trim()) out.pop();
  return out;
}

/** True when a TipTap `<ul>` is actually a checklist. */
function isTaskList(el: Element): boolean {
  return el.getAttribute('data-type') === 'taskList';
}

function parseList(el: Element, ordered: boolean, level: number, out: Block[]): void {
  const task = isTaskList(el);
  for (const li of Array.from(el.children)) {
    if (li.tagName.toUpperCase() !== 'LI') continue;

    let checked: boolean | null = null;
    if (task || li.hasAttribute('data-checked')) {
      const attr = li.getAttribute('data-checked');
      checked = attr === 'true' || attr === '';
      if (attr === null) {
        // TipTap renders the checkbox as an input inside the item.
        const input = li.querySelector('input[type="checkbox"]');
        checked = input ? input.hasAttribute('checked') : false;
      }
    }

    // The item's own text is everything except nested lists.
    const nested: Element[] = [];
    const own = li.cloneNode(true) as Element;
    for (const candidate of Array.from(own.querySelectorAll('ul, ol'))) {
      candidate.remove();
    }
    for (const candidate of Array.from(li.children)) {
      const t = candidate.tagName.toUpperCase();
      if (t === 'UL' || t === 'OL') nested.push(candidate);
    }

    out.push({ type: 'listItem', ordered, level, inlines: inlinesOf(own), checked });

    for (const child of nested) {
      parseList(child, child.tagName.toUpperCase() === 'OL', level + 1, out);
    }
  }
}

function parseTable(el: Element): Block {
  const rows: { cells: TableCellBlock[] }[] = [];
  for (const tr of Array.from(el.querySelectorAll('tr'))) {
    const cells: TableCellBlock[] = [];
    for (const cell of Array.from(tr.children)) {
      const tag = cell.tagName.toUpperCase();
      if (tag !== 'TD' && tag !== 'TH') continue;
      cells.push({ inlines: inlinesOf(cell), header: tag === 'TH' });
    }
    if (cells.length) rows.push({ cells });
  }
  return { type: 'table', rows };
}

function parseElement(el: Element, out: Block[]): void {
  const tag = el.tagName.toUpperCase();

  switch (tag) {
    case 'H1':
    case 'H2':
    case 'H3':
    case 'H4':
    case 'H5':
    case 'H6': {
      const level = Number(tag[1]) as 1 | 2 | 3 | 4 | 5 | 6;
      out.push({ type: 'heading', level, inlines: inlinesOf(el), align: parseAlign(el) });
      return;
    }
    case 'P': {
      const inlines = inlinesOf(el);
      // An empty paragraph is still a blank line the writer intended.
      out.push({ type: 'paragraph', inlines, align: parseAlign(el) });
      return;
    }
    case 'UL':
      parseList(el, false, 0, out);
      return;
    case 'OL':
      parseList(el, true, 0, out);
      return;
    case 'BLOCKQUOTE': {
      // Each paragraph inside the quote becomes its own quote line.
      const paragraphs = Array.from(el.querySelectorAll(':scope > p'));
      if (paragraphs.length) {
        for (const p of paragraphs) out.push({ type: 'quote', inlines: inlinesOf(p) });
      } else {
        out.push({ type: 'quote', inlines: inlinesOf(el) });
      }
      return;
    }
    case 'PRE': {
      const code = el.querySelector('code');
      const language =
        code?.getAttribute('class')?.replace(/^language-/, '') ??
        el.getAttribute('data-language') ??
        null;
      out.push({
        type: 'code',
        text: (code ?? el).textContent ?? '',
        language: language && language !== 'null' ? language : null,
      });
      return;
    }
    case 'HR':
      out.push({ type: 'hr' });
      return;
    case 'TABLE':
      out.push(parseTable(el));
      return;
    case 'DIV':
    case 'SECTION':
    case 'ARTICLE':
      for (const child of Array.from(el.children)) parseElement(child, out);
      return;
    default: {
      const inlines = inlinesOf(el);
      if (inlines.length) out.push({ type: 'paragraph', inlines });
    }
  }
}

/** Parses a document/editor HTML fragment into blocks. */
export function htmlToBlocks(html: string): Block[] {
  if (typeof DOMParser === 'undefined') return plainTextToBlocks(html);
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const out: Block[] = [];
  for (const child of Array.from(doc.body.children)) parseElement(child, out);
  return out;
}

/** Fallback for non-DOM environments: treat each line as a paragraph. */
export function plainTextToBlocks(text: string): Block[] {
  return text
    .split(/\n{1,}/)
    .map((line) => ({ type: 'paragraph', inlines: line ? [{ text: line }] : [] }) as Block);
}

/** Converts already-parsed blocks back to readable plain text. */
export function inlinesToText(inlines: Inline[]): string {
  return inlines.map((i) => (i.lineBreak ? '\n' : i.text)).join('');
}

export function blocksToPlainText(blocks: Block[]): string {
  const lines: string[] = [];
  let orderedCounter: number[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        lines.push('', inlinesToText(block.inlines).toUpperCase(), '');
        orderedCounter = [];
        break;
      case 'paragraph':
        lines.push(inlinesToText(block.inlines));
        orderedCounter = [];
        break;
      case 'listItem': {
        const indent = '  '.repeat(block.level);
        let marker: string;
        if (block.checked !== null) {
          marker = block.checked ? '[x]' : '[ ]';
        } else if (block.ordered) {
          orderedCounter[block.level] = (orderedCounter[block.level] ?? 0) + 1;
          orderedCounter = orderedCounter.slice(0, block.level + 1);
          marker = `${orderedCounter[block.level]}.`;
        } else {
          marker = '•';
        }
        lines.push(`${indent}${marker} ${inlinesToText(block.inlines)}`);
        break;
      }
      case 'quote':
        lines.push(`> ${inlinesToText(block.inlines)}`);
        break;
      case 'code':
        lines.push('', block.text.replace(/\n$/, ''), '');
        break;
      case 'hr':
        lines.push('', '────────────', '');
        break;
      case 'table':
        for (const row of block.rows) {
          lines.push(row.cells.map((c) => inlinesToText(c.inlines)).join('\t'));
        }
        lines.push('');
        break;
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Extracts readable text straight from HTML (used for search and word count). */
export function htmlToPlainText(html: string): string {
  return blocksToPlainText(htmlToBlocks(html));
}

/** Word count that ignores markup and punctuation-only tokens. */
export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu);
  return matches ? matches.length : 0;
}
