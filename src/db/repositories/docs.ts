import { db } from '@/db/db';
import { createRepository } from './base';
import { makeDoc } from '@/domain/factories';
import type { Doc, DocFolder, ID } from '@/domain/types';

const base = createRepository<Doc>(db.docs);
const folderBase = createRepository<DocFolder>(db.folders);

export const docsRepo = {
  ...base,

  /** Pinned first, then most recently edited. */
  async listSorted(): Promise<Doc[]> {
    const all = await db.docs.toArray();
    return all.sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt,
    );
  },

  byFolder(folderId: ID | null): Promise<Doc[]> {
    if (folderId === null) return db.docs.filter((d) => d.folderId === null).toArray();
    return db.docs.where('folderId').equals(folderId).toArray();
  },

  async duplicate(id: ID): Promise<Doc | undefined> {
    const src = await db.docs.get(id);
    if (!src) return undefined;
    const copy = makeDoc({
      ...src,
      id: undefined as unknown as string,
      title: `${src.title} (copy)`,
      pinned: false,
    });
    // makeDoc regenerates id/timestamps; strip the spread-in ones explicitly.
    const clean = { ...copy, id: makeDoc().id, createdAt: Date.now(), updatedAt: Date.now() };
    await db.docs.put(clean);
    return clean;
  },
};

export const foldersRepo = {
  ...folderBase,

  async listOrdered(): Promise<DocFolder[]> {
    const all = await db.folders.toArray();
    return all.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  },

  /** Deleting a folder never deletes documents — they move back to "All". */
  async removeAndDetach(id: ID): Promise<void> {
    const docs = await db.docs.where('folderId').equals(id).toArray();
    await db.transaction('rw', db.docs, db.folders, async () => {
      await db.docs.bulkPut(docs.map((d) => ({ ...d, folderId: null, updatedAt: Date.now() })));
      await db.folders.delete(id);
    });
  },
};
