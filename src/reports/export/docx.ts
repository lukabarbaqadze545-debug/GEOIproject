/**
 * Real .docx generation.
 *
 * This builds an actual OOXML package via the `docx` library — the output
 * opens in Word, Google Docs and LibreOffice as a genuine document, not a
 * renamed HTML file. Headings, bold/italic/underline, ordered and unordered
 * lists, checklists, code blocks, quotes, links, horizontal rules and tables
 * all survive the trip.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
  type IParagraphOptions,
  type ISectionOptions,
} from 'docx';
import type { Align, Block, Inline } from './html';
import { htmlToBlocks } from './html';

const MONO = 'Consolas';
const BODY_FONT = 'Calibri';
const ACCENT = '0F766E';
const MUTED = '5B6672';
const CODE_BG = 'F1F5F9';
const ORDERED_REF = 'geoi-ordered';

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
] as const;

function alignmentOf(align?: Align): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    case 'left':
      return AlignmentType.LEFT;
    default:
      return undefined;
  }
}

function runsOf(inlines: Inline[]): (TextRun | ExternalHyperlink)[] {
  const runs: (TextRun | ExternalHyperlink)[] = [];
  for (const inline of inlines) {
    if (inline.lineBreak) {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }
    if (!inline.text) continue;

    const run = new TextRun({
      text: inline.text,
      bold: inline.bold,
      italics: inline.italic,
      strike: inline.strike,
      underline: inline.underline ? { type: UnderlineType.SINGLE } : undefined,
      font: inline.code ? MONO : undefined,
      shading: inline.code
        ? { type: ShadingType.CLEAR, color: 'auto', fill: CODE_BG }
        : undefined,
      color: inline.link ? '1D4ED8' : undefined,
    });

    if (inline.link) {
      runs.push(
        new ExternalHyperlink({
          link: inline.link,
          children: [
            new TextRun({
              text: inline.text,
              bold: inline.bold,
              italics: inline.italic,
              underline: { type: UnderlineType.SINGLE },
              color: '1D4ED8',
            }),
          ],
        }),
      );
    } else {
      runs.push(run);
    }
  }
  return runs;
}

function paragraph(inlines: Inline[], options: IParagraphOptions = {}): Paragraph {
  const children = runsOf(inlines);
  return new Paragraph({
    children: children.length ? children : [new TextRun('')],
    spacing: { after: 120, line: 300 },
    ...options,
  });
}

function codeBlock(text: string): Paragraph[] {
  const lines = text.replace(/\n$/, '').split('\n');
  return lines.map(
    (line, i) =>
      new Paragraph({
        children: [new TextRun({ text: line || ' ', font: MONO, size: 19 })],
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: CODE_BG },
        spacing: { before: i === 0 ? 120 : 0, after: i === lines.length - 1 ? 160 : 0, line: 260 },
        indent: { left: 240 },
      }),
  );
}

function tableOf(block: Extract<Block, { type: 'table' }>): Table | Paragraph {
  if (!block.rows.length) return new Paragraph({ children: [] });
  const width = Math.max(...block.rows.map((r) => r.cells.length));
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D6DEE6' };

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: block.rows.map(
      (row) =>
        new TableRow({
          tableHeader: row.cells.every((c) => c.header),
          children: Array.from({ length: width }, (_, i) => {
            const cell = row.cells[i];
            const isHeader = cell?.header ?? false;
            return new TableCell({
              width: { size: Math.floor(100 / width), type: WidthType.PERCENTAGE },
              shading: isHeader
                ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' }
                : undefined,
              margins: { top: 60, bottom: 60, left: 100, right: 100 },
              children: [
                paragraph(
                  (cell?.inlines ?? []).map((inline) =>
                    isHeader ? { ...inline, bold: true } : inline,
                  ),
                  { spacing: { after: 0 } },
                ),
              ],
            });
          }),
        }),
    ),
  });
}

/** Converts the neutral block model into docx children. */
export function blocksToDocxChildren(blocks: Block[]): (Paragraph | Table)[] {
  const children: (Paragraph | Table)[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        children.push(
          paragraph(block.inlines, {
            heading: HEADINGS[block.level - 1],
            alignment: alignmentOf(block.align),
            spacing: { before: block.level <= 2 ? 280 : 200, after: 120 },
          }),
        );
        break;

      case 'paragraph':
        children.push(paragraph(block.inlines, { alignment: alignmentOf(block.align) }));
        break;

      case 'listItem': {
        if (block.checked !== null) {
          // Word has no native checkbox list; a box glyph is the honest render.
          children.push(
            paragraph([{ text: block.checked ? '☑  ' : '☐  ' }, ...block.inlines], {
              indent: { left: 360 + block.level * 360 },
              spacing: { after: 60 },
            }),
          );
        } else if (block.ordered) {
          children.push(
            paragraph(block.inlines, {
              numbering: { reference: ORDERED_REF, level: Math.min(block.level, 4) },
              spacing: { after: 60 },
            }),
          );
        } else {
          children.push(
            paragraph(block.inlines, {
              bullet: { level: Math.min(block.level, 4) },
              spacing: { after: 60 },
            }),
          );
        }
        break;
      }

      case 'quote':
        children.push(
          paragraph(
            block.inlines.map((i) => ({ ...i, italic: true })),
            {
              indent: { left: 360 },
              border: { left: { style: BorderStyle.SINGLE, size: 12, color: ACCENT, space: 12 } },
              spacing: { before: 120, after: 120 },
            },
          ),
        );
        break;

      case 'code':
        children.push(...codeBlock(block.text));
        break;

      case 'hr':
        children.push(
          new Paragraph({
            children: [],
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 8 } },
            spacing: { before: 200, after: 200 },
          }),
        );
        break;

      case 'table':
        children.push(tableOf(block));
        // Word merges adjacent tables without a paragraph between them.
        children.push(new Paragraph({ children: [], spacing: { after: 120 } }));
        break;
    }
  }

  return children;
}

export interface DocxMeta {
  title: string;
  subtitle?: string;
  creator?: string;
}

function titleBlock(meta: DocxMeta): Paragraph[] {
  const out = [
    new Paragraph({
      children: [new TextRun({ text: meta.title, bold: true, size: 44, color: '0B1220' })],
      spacing: { after: meta.subtitle ? 60 : 240 },
    }),
  ];
  if (meta.subtitle) {
    out.push(
      new Paragraph({
        children: [new TextRun({ text: meta.subtitle, size: 20, color: MUTED })],
        spacing: { after: 240 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'E2E8F0', space: 10 } },
      }),
    );
  }
  return out;
}

function buildDocument(meta: DocxMeta, children: (Paragraph | Table)[]): Document {
  const section: ISectionOptions = {
    properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
    children: [...titleBlock(meta), ...children],
  };

  return new Document({
    creator: meta.creator || 'GEOI Training OS',
    title: meta.title,
    description: meta.subtitle ?? '',
    styles: {
      default: {
        document: { run: { font: BODY_FONT, size: 22, color: '111827' } },
        heading1: { run: { font: BODY_FONT, size: 32, bold: true, color: '0B1220' } },
        heading2: { run: { font: BODY_FONT, size: 26, bold: true, color: '0F172A' } },
        heading3: { run: { font: BODY_FONT, size: 23, bold: true, color: '1E293B' } },
        heading4: { run: { font: BODY_FONT, size: 22, bold: true, color: '334155' } },
      },
    },
    numbering: {
      config: [
        {
          reference: ORDERED_REF,
          levels: Array.from({ length: 5 }, (_, level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: `%${level + 1}.`,
            alignment: AlignmentType.START,
            style: { paragraph: { indent: { left: 360 * (level + 1) + 360, hanging: 360 } } },
          })),
        },
      ],
    },
    sections: [section],
  });
}

/** Builds a .docx Blob from the neutral block model. */
export async function blocksToDocxBlob(meta: DocxMeta, blocks: Block[]): Promise<Blob> {
  return Packer.toBlob(buildDocument(meta, blocksToDocxChildren(blocks)));
}

/** Builds a .docx Blob straight from editor HTML. */
export async function htmlToDocxBlob(meta: DocxMeta, html: string): Promise<Blob> {
  return blocksToDocxBlob(meta, htmlToBlocks(html));
}

/** Node-side variant used by tests: returns the raw zip bytes. */
export async function blocksToDocxBuffer(meta: DocxMeta, blocks: Block[]): Promise<Uint8Array> {
  const buffer = await Packer.toBuffer(buildDocument(meta, blocksToDocxChildren(blocks)));
  return new Uint8Array(buffer);
}
