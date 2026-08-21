import { describe, expect, it } from 'vitest';
import { blocksToPlainText, countWords, htmlToBlocks, htmlToPlainText, inlinesToText } from './html';
import { htmlToMarkdown } from './markdown';

describe('htmlToBlocks', () => {
  it('parses headings and paragraphs', () => {
    const blocks = htmlToBlocks('<h1>Sorting</h1><p>Use <strong>std::sort</strong>.</p>');
    expect(blocks[0]).toMatchObject({ type: 'heading', level: 1 });
    expect(inlinesToText(blocks[0]!.type === 'heading' ? blocks[0].inlines : [])).toBe('Sorting');
    const para = blocks[1];
    expect(para?.type).toBe('paragraph');
    if (para?.type === 'paragraph') {
      expect(para.inlines.find((i) => i.bold)?.text).toBe('std::sort');
    }
  });

  it('captures every inline mark', () => {
    const blocks = htmlToBlocks(
      '<p><strong>b</strong><em>i</em><u>u</u><s>s</s><code>c</code><a href="https://x.dev">l</a></p>',
    );
    const inlines = blocks[0]!.type === 'paragraph' ? blocks[0].inlines : [];
    expect(inlines.find((i) => i.text === 'b')?.bold).toBe(true);
    expect(inlines.find((i) => i.text === 'i')?.italic).toBe(true);
    expect(inlines.find((i) => i.text === 'u')?.underline).toBe(true);
    expect(inlines.find((i) => i.text === 's')?.strike).toBe(true);
    expect(inlines.find((i) => i.text === 'c')?.code).toBe(true);
    expect(inlines.find((i) => i.text === 'l')?.link).toBe('https://x.dev');
  });

  it('handles nested marks', () => {
    const blocks = htmlToBlocks('<p><strong><em>both</em></strong></p>');
    const inline = (blocks[0]!.type === 'paragraph' ? blocks[0].inlines : [])[0];
    expect(inline).toMatchObject({ text: 'both', bold: true, italic: true });
  });

  it('parses bullet and ordered lists with nesting', () => {
    const blocks = htmlToBlocks('<ul><li>one<ul><li>deep</li></ul></li><li>two</li></ul><ol><li>first</li></ol>');
    const items = blocks.filter((b) => b.type === 'listItem');
    expect(items).toHaveLength(4);
    expect(items[0]).toMatchObject({ ordered: false, level: 0, checked: null });
    expect(items[1]).toMatchObject({ level: 1 });
    expect(inlinesToText(items[1]!.type === 'listItem' ? items[1].inlines : [])).toBe('deep');
    // The parent item must not swallow the nested item's text.
    expect(inlinesToText(items[0]!.type === 'listItem' ? items[0].inlines : [])).toBe('one');
    expect(items[3]).toMatchObject({ ordered: true });
  });

  it('parses TipTap checklists with their checked state', () => {
    const blocks = htmlToBlocks(
      '<ul data-type="taskList"><li data-checked="true"><p>done</p></li><li data-checked="false"><p>todo</p></li></ul>',
    );
    const items = blocks.filter((b) => b.type === 'listItem');
    expect(items[0]).toMatchObject({ checked: true });
    expect(items[1]).toMatchObject({ checked: false });
  });

  it('parses code blocks with a language', () => {
    const blocks = htmlToBlocks('<pre><code class="language-cpp">int main() {}</code></pre>');
    expect(blocks[0]).toMatchObject({ type: 'code', language: 'cpp', text: 'int main() {}' });
  });

  it('parses quotes, rules and tables', () => {
    const blocks = htmlToBlocks(
      '<blockquote><p>quoted</p></blockquote><hr><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table>',
    );
    expect(blocks[0]!.type).toBe('quote');
    expect(blocks[1]!.type).toBe('hr');
    const table = blocks[2];
    expect(table?.type).toBe('table');
    if (table?.type === 'table') {
      expect(table.rows).toHaveLength(2);
      expect(table.rows[0]!.cells[0]!.header).toBe(true);
      expect(inlinesToText(table.rows[1]!.cells[1]!.inlines)).toBe('2');
    }
  });

  it('keeps line breaks inside a paragraph', () => {
    const blocks = htmlToBlocks('<p>one<br>two</p>');
    const inlines = blocks[0]!.type === 'paragraph' ? blocks[0].inlines : [];
    expect(inlines.some((i) => i.lineBreak)).toBe(true);
    expect(inlinesToText(inlines)).toBe('one\ntwo');
  });

  it('preserves empty paragraphs as intentional blank lines', () => {
    const blocks = htmlToBlocks('<p>a</p><p></p><p>b</p>');
    expect(blocks).toHaveLength(3);
    expect(blocks[1]).toMatchObject({ type: 'paragraph', inlines: [] });
  });

  it('reads text alignment', () => {
    const blocks = htmlToBlocks('<p style="text-align: center">middle</p>');
    expect(blocks[0]).toMatchObject({ align: 'center' });
  });

  it('returns nothing for empty input', () => {
    expect(htmlToBlocks('')).toEqual([]);
  });
});

describe('plain text conversion', () => {
  it('renders lists with markers', () => {
    const text = htmlToPlainText('<ul><li>alpha</li><li>beta</li></ul><ol><li>one</li><li>two</li></ol>');
    expect(text).toContain('• alpha');
    expect(text).toContain('1. one');
    expect(text).toContain('2. two');
  });

  it('renders checklists as boxes', () => {
    const text = htmlToPlainText('<ul data-type="taskList"><li data-checked="true"><p>done</p></li></ul>');
    expect(text).toContain('[x] done');
  });

  it('collapses excess blank lines', () => {
    expect(blocksToPlainText(htmlToBlocks('<p>a</p><p></p><p></p><p>b</p>'))).toBe('a\n\nb');
  });
});

describe('countWords', () => {
  it('counts words, not punctuation', () => {
    expect(countWords('Sorting is O(n log n)!')).toBe(6);
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
  });

  it('handles non-Latin scripts', () => {
    expect(countWords('ალგორითმი მუშაობს')).toBe(2);
  });

  it('counts hyphenated words once', () => {
    expect(countWords('brute-force search')).toBe(2);
  });
});

describe('htmlToMarkdown', () => {
  it('round-trips common structures', () => {
    const md = htmlToMarkdown(
      '<h2>Notes</h2><p>Use <strong>fast</strong> I/O.</p><ul><li>one</li><li>two</li></ul><pre><code class="language-cpp">int x;</code></pre>',
    );
    expect(md).toContain('## Notes');
    expect(md).toContain('**fast**');
    expect(md).toContain('- one\n- two');
    expect(md).toContain('```cpp\nint x;\n```');
  });

  it('emits a markdown table with a header separator', () => {
    const md = htmlToMarkdown('<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>');
    expect(md).toContain('| A | B |');
    expect(md).toContain('| --- | --- |');
    expect(md).toContain('| 1 | 2 |');
  });

  it('renders checklists as markdown task items', () => {
    const md = htmlToMarkdown('<ul data-type="taskList"><li data-checked="true"><p>done</p></li></ul>');
    expect(md).toContain('- [x] done');
  });

  it('links keep their href', () => {
    expect(htmlToMarkdown('<p><a href="https://codeforces.com">CF</a></p>')).toContain('[CF](https://codeforces.com)');
  });
});
