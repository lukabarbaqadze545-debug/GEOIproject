/**
 * Minimal ZIP reader for tests.
 *
 * A .docx is a ZIP of XML parts. Rather than trusting that the export "looks
 * like" a Word file, the tests open the archive and read the real OOXML, which
 * is the only way to prove we are not shipping a renamed file.
 */
import { inflateRawSync } from 'node:zlib';

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;

export function readZipEntries(bytes: Uint8Array): Map<string, Buffer> {
  const buf = Buffer.from(bytes);
  const entries = new Map<string, Buffer>();

  // The end-of-central-directory record is at the tail, after an optional comment.
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error('Not a ZIP archive: no end-of-central-directory record.');

  const count = buf.readUInt16LE(eocd + 10);
  let pointer = buf.readUInt32LE(eocd + 16);

  for (let i = 0; i < count; i += 1) {
    if (buf.readUInt32LE(pointer) !== CEN_SIG) throw new Error('Corrupt central directory.');
    const method = buf.readUInt16LE(pointer + 10);
    const compressedSize = buf.readUInt32LE(pointer + 20);
    const nameLength = buf.readUInt16LE(pointer + 28);
    const extraLength = buf.readUInt16LE(pointer + 30);
    const commentLength = buf.readUInt16LE(pointer + 32);
    const localOffset = buf.readUInt32LE(pointer + 42);
    const name = buf.toString('utf8', pointer + 46, pointer + 46 + nameLength);

    const localNameLength = buf.readUInt16LE(localOffset + 26);
    const localExtraLength = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buf.subarray(dataStart, dataStart + compressedSize);

    entries.set(name, method === 0 ? Buffer.from(raw) : inflateRawSync(raw));
    pointer += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

/** Convenience: the main document part as a UTF-8 XML string. */
export function readDocumentXml(bytes: Uint8Array): string {
  const entries = readZipEntries(bytes);
  const doc = entries.get('word/document.xml');
  if (!doc) throw new Error('Archive has no word/document.xml part.');
  return doc.toString('utf8');
}
