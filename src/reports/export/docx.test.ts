import { describe, expect, it } from 'vitest';
import { blocksToDocxBuffer } from './docx';
import { htmlToBlocks } from './html';
import { readDocumentXml, readZipEntries } from '@/test/zip';

const META = { title: 'C++ notes', subtitle: 'Week 1' };

async function xmlFor(html: string): Promise<string> {
  return readDocumentXml(await blocksToDocxBuffer(META, htmlToBlocks(html)));
}

describe('docx export', () => {
  it('produces a real OOXML package, not a renamed file', async () => {
    const bytes = await blocksToDocxBuffer(META, htmlToBlocks('<p>hello</p>'));

    // ZIP local-file-header magic.
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const entries = readZipEntries(bytes);
    expect(entries.has('[Content_Types].xml')).toBe(true);
    expect(entries.has('word/document.xml')).toBe(true);
    expect(entries.has('word/styles.xml')).toBe(true);
    expect(entries.get('[Content_Types].xml')!.toString('utf8')).toContain(
      'wordprocessingml.document.main+xml',
    );
  });

  it('writes the title and subtitle into the document', async () => {
    const xml = await xmlFor('<p>body</p>');
    expect(xml).toContain('C++ notes');
    expect(xml).toContain('Week 1');
  });

  it('maps headings to Word heading styles', async () => {
    const xml = await xmlFor('<h1>One</h1><h2>Two</h2><h3>Three</h3>');
    expect(xml).toContain('w:val="Heading1"');
    expect(xml).toContain('w:val="Heading2"');
    expect(xml).toContain('w:val="Heading3"');
    expect(xml).toContain('One');
  });

  it('preserves bold, italic, underline and strike', async () => {
    const xml = await xmlFor('<p><strong>b</strong><em>i</em><u>u</u><s>s</s></p>');
    expect(xml).toContain('<w:b/>');
    expect(xml).toContain('<w:i/>');
    expect(xml).toContain('<w:u ');
    expect(xml).toContain('<w:strike/>');
  });

  it('emits bullet and numbered lists with real numbering', async () => {
    const xml = await xmlFor('<ul><li>alpha</li></ul><ol><li>one</li><li>two</li></ol>');
    expect(xml).toContain('<w:numPr>');
    expect(xml).toContain('alpha');
    expect(xml).toContain('one');
    expect(xml).toContain('two');
  });

  it('renders checklist items with a checkbox glyph', async () => {
    const xml = await xmlFor(
      '<ul data-type="taskList"><li data-checked="true"><p>done</p></li><li data-checked="false"><p>todo</p></li></ul>',
    );
    expect(xml).toContain('☑');
    expect(xml).toContain('☐');
  });

  it('renders a table with header shading', async () => {
    const xml = await xmlFor('<table><tr><th>Topic</th><th>Count</th></tr><tr><td>Loops</td><td>4</td></tr></table>');
    expect(xml).toContain('<w:tbl>');
    expect(xml).toContain('<w:tr>');
    expect(xml).toContain('Loops');
    expect(xml).toContain('w:tblHeader');
  });

  it('renders code blocks in a monospace font', async () => {
    const xml = await xmlFor('<pre><code>int main() { return 0; }</code></pre>');
    expect(xml).toContain('Consolas');
    expect(xml).toContain('int main() { return 0; }');
  });

  it('renders links as real hyperlinks', async () => {
    const xml = await xmlFor('<p><a href="https://codeforces.com">CF</a></p>');
    expect(xml).toContain('w:hyperlink');
    expect(xml).toContain('CF');
  });

  it('escapes XML-hostile characters instead of corrupting the file', async () => {
    const bytes = await blocksToDocxBuffer(META, htmlToBlocks('<p>a &lt; b &amp;&amp; c &gt; d</p>'));
    const xml = readDocumentXml(bytes);
    expect(xml).toContain('&lt;');
    expect(xml).toContain('&amp;');
    // The raw, unescaped sequence must not appear inside a text run.
    expect(xml).not.toContain('<w:t>a < b');
  });

  it('produces a valid package for an empty document', async () => {
    const bytes = await blocksToDocxBuffer(META, []);
    expect(readZipEntries(bytes).has('word/document.xml')).toBe(true);
  });
});
