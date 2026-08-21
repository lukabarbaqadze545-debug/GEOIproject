/** Neutral blocks → Markdown. Used for `.md` export of documents. */
import type { Block, Inline } from './html';
import { htmlToBlocks } from './html';

function escapeMd(text: string): string {
  return text.replace(/([\\`*_{}[\]()#+\-.!|])/g, '\\$1');
}

function inlineToMd(inline: Inline): string {
  if (inline.lineBreak) return '  \n';
  let text = inline.code ? inline.text : escapeMd(inline.text);
  if (inline.code) text = `\`${text}\``;
  if (inline.bold) text = `**${text}**`;
  if (inline.italic) text = `*${text}*`;
  if (inline.strike) text = `~~${text}~~`;
  // Markdown has no underline; HTML inline tag is the standard fallback.
  if (inline.underline) text = `<u>${text}</u>`;
  if (inline.link) text = `[${text}](${inline.link})`;
  return text;
}

export function inlinesToMd(inlines: Inline[]): string {
  return inlines.map(inlineToMd).join('');
}

export function blocksToMarkdown(blocks: Block[]): string {
  const out: string[] = [];
  const counters: number[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
        out.push(`${'#'.repeat(block.level)} ${inlinesToMd(block.inlines)}`);
        counters.length = 0;
        break;
      case 'paragraph': {
        const text = inlinesToMd(block.inlines);
        out.push(text);
        counters.length = 0;
        break;
      }
      case 'listItem': {
        const indent = '  '.repeat(block.level);
        let marker: string;
        if (block.checked !== null) {
          marker = block.checked ? '- [x]' : '- [ ]';
        } else if (block.ordered) {
          counters[block.level] = (counters[block.level] ?? 0) + 1;
          counters.length = block.level + 1;
          marker = `${counters[block.level]}.`;
        } else {
          marker = '-';
        }
        // Consecutive list items must not be separated by a blank line.
        const line = `${indent}${marker} ${inlinesToMd(block.inlines)}`;
        const prev = out[out.length - 1];
        if (prev !== undefined && prev.startsWith !== undefined && /^\s*(-|\d+\.)/.test(prev)) {
          out[out.length - 1] = `${prev}\n${line}`;
        } else {
          out.push(line);
        }
        break;
      }
      case 'quote':
        out.push(
          inlinesToMd(block.inlines)
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n'),
        );
        break;
      case 'code':
        out.push(`\`\`\`${block.language ?? ''}\n${block.text.replace(/\n$/, '')}\n\`\`\``);
        break;
      case 'hr':
        out.push('---');
        break;
      case 'table': {
        if (!block.rows.length) break;
        const rows = block.rows.map((r) => r.cells.map((c) => inlinesToMd(c.inlines)));
        const width = Math.max(...rows.map((r) => r.length));
        const pad = (r: string[]): string[] =>
          Array.from({ length: width }, (_, i) => r[i] ?? '');
        const header = pad(rows[0]!);
        const body = rows.slice(1).map(pad);
        out.push(
          [
            `| ${header.join(' | ')} |`,
            `| ${header.map(() => '---').join(' | ')} |`,
            ...body.map((r) => `| ${r.join(' | ')} |`),
          ].join('\n'),
        );
        break;
      }
    }
  }

  return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function htmlToMarkdown(html: string): string {
  return blocksToMarkdown(htmlToBlocks(html));
}
