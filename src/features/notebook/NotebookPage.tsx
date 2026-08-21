/**
 * Notebook index.
 *
 * Documents are free-form: weekly notes, algorithm write-ups, C++ reference,
 * contest analysis. Folders are optional — most people never need them, so
 * they stay out of the way until created.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, EmptyState, Field, Input } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useDocs, useFolders } from '@/state/queries';
import { docsRepo, foldersRepo } from '@/db/repositories';
import { makeDoc, makeFolder } from '@/domain/factories';
import { timeAgo } from '@/lib/date';
import type { Doc } from '@/domain/types';

const STARTERS: { title: string; html: string }[] = [
  {
    title: 'C++ notes',
    html: '<h1>C++ notes</h1><p>Things I want to stop looking up.</p><h2>Types and limits</h2><ul><li><code>int</code> — up to about 2·10<sup>9</sup></li><li><code>long long</code> — up to about 9·10<sup>18</sup></li></ul><h2>Fast input/output</h2><pre><code>ios::sync_with_stdio(false);\ncin.tie(nullptr);</code></pre>',
  },
  {
    title: 'Algorithm explanations',
    html: '<h1>Algorithm explanations</h1><p>Written in my own words. If I cannot explain it here, I do not know it.</p><h2>Binary search</h2><p></p>',
  },
  {
    title: 'Contest analysis',
    html: '<h1>Contest analysis</h1><h2>What went wrong</h2><ul><li></li></ul><h2>What to do differently</h2><ul><li></li></ul>',
  },
];

export function NotebookPage() {
  const docs = useDocs();
  const folders = useFolders();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState<string | 'all' | 'none'>('all');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderName, setFolderName] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return docs.filter((doc) => {
      if (folderId === 'none' && doc.folderId !== null) return false;
      if (folderId !== 'all' && folderId !== 'none' && doc.folderId !== folderId) return false;
      if (needle) {
        return (
          doc.title.toLowerCase().includes(needle) ||
          doc.text.toLowerCase().includes(needle) ||
          doc.tags.some((tag) => tag.toLowerCase().includes(needle))
        );
      }
      return true;
    });
  }, [docs, query, folderId]);

  const create = async (starter?: { title: string; html: string }) => {
    const doc = makeDoc({
      title: starter?.title ?? 'Untitled document',
      html: starter?.html ?? '<p></p>',
      folderId: folderId !== 'all' && folderId !== 'none' ? folderId : null,
    });
    await docsRepo.put(doc);
    navigate(`/notebook/${doc.id}`);
  };

  const duplicate = async (doc: Doc) => {
    const copy = await docsRepo.duplicate(doc.id);
    if (copy) toast('Document duplicated', { detail: copy.title });
  };

  const remove = async (doc: Doc) => {
    const ok = await confirm({
      title: 'Delete this document?',
      message: (
        <>
          <span className="font-medium text-text">{doc.title}</span> ({doc.wordCount} words) will be
          deleted permanently. Export it first if you might want it later.
        </>
      ),
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    await docsRepo.remove(doc.id);
    toast('Document deleted');
  };

  const addFolder = async () => {
    if (!folderName.trim()) return;
    const order = folders.reduce((max, f) => Math.max(max, f.order), 0) + 10;
    await foldersRepo.put(makeFolder({ name: folderName.trim(), order }));
    setFolderName('');
    setCreatingFolder(false);
    toast('Folder created');
  };

  const removeFolder = async (id: string, name: string) => {
    const ok = await confirm({
      title: `Delete the folder "${name}"?`,
      message: 'The documents inside it are kept and moved back to All documents.',
      confirmLabel: 'Delete folder',
      tone: 'danger',
    });
    if (!ok) return;
    await foldersRepo.removeAndDetach(id);
    if (folderId === id) setFolderId('all');
    toast('Folder deleted', { detail: 'Its documents were kept.' });
  };

  return (
    <>
      <PageHeader
        title="Notebook"
        description="Your own reference. Everything here exports to Word, Markdown or plain text."
        actions={
          <>
            <Button variant="ghost" icon="folder" onClick={() => setCreatingFolder(true)}>
              New folder
            </Button>
            <Button variant="primary" icon="plus" onClick={() => void create()}>
              New document
            </Button>
          </>
        }
        toolbar={
          <div className="space-y-3">
            <div className="relative">
              <Icon name="search" size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-dim" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search documents…"
                className="pl-9"
              />
            </div>

            {(folders.length > 0 || docs.some((d) => d.folderId)) && (
              <div className="scroll-x no-scrollbar -mx-1 flex gap-1.5 px-1 pb-1">
                {[
                  { id: 'all' as const, name: `All (${docs.length})` },
                  { id: 'none' as const, name: `Unfiled (${docs.filter((d) => !d.folderId).length})` },
                  ...folders.map((f) => ({
                    id: f.id,
                    name: `${f.name} (${docs.filter((d) => d.folderId === f.id).length})`,
                  })),
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFolderId(option.id)}
                    className={clsx(
                      'shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                      folderId === option.id
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface-2 text-muted hover:text-text',
                    )}
                  >
                    {option.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        }
      />

      {docs.length === 0 ? (
        <Card>
          <EmptyState
            icon="book"
            title="No documents yet"
            description="Write algorithm explanations in your own words, keep a C++ reference, or draft contest analysis. Start blank or from one of these."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="primary" icon="plus" onClick={() => void create()}>
                  Blank document
                </Button>
                {STARTERS.map((starter) => (
                  <Button key={starter.title} variant="secondary" onClick={() => void create(starter)}>
                    {starter.title}
                  </Button>
                ))}
              </div>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon="search"
            title="No documents match"
            description="Try a different search or folder."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setFolderId('all');
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <Card key={doc.id} className="group flex flex-col">
              <button
                type="button"
                onClick={() => navigate(`/notebook/${doc.id}`)}
                className="flex-1 p-4 text-left"
              >
                <div className="flex items-start gap-2">
                  <Icon name="book" size={16} className="mt-0.5 shrink-0 text-dim" />
                  <span className="min-w-0 flex-1 text-sm font-medium text-text">{doc.title}</span>
                  {doc.pinned && <Icon name="pin" size={13} className="shrink-0 text-accent" />}
                </div>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-dim">
                  {doc.text.trim() || 'Empty document'}
                </p>
                <p className="nums mt-3 flex items-center gap-2 text-[11px] text-dim">
                  <span>{doc.wordCount} words</span>
                  <span aria-hidden="true">·</span>
                  <span>{timeAgo(doc.updatedAt)}</span>
                  {doc.folderId && (
                    <Badge tone="neutral">
                      {folders.find((f) => f.id === doc.folderId)?.name ?? 'Folder'}
                    </Badge>
                  )}
                </p>
              </button>

              <div className="flex items-center gap-0.5 border-t border-border px-2 py-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <Button
                  size="sm"
                  variant="ghost"
                  icon={doc.pinned ? 'pin' : 'bookmark'}
                  iconOnly
                  aria-label={doc.pinned ? 'Unpin' : 'Pin'}
                  onClick={() => void docsRepo.update(doc.id, { pinned: !doc.pinned })}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="copy"
                  iconOnly
                  aria-label="Duplicate"
                  onClick={() => void duplicate(doc)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  iconOnly
                  aria-label="Delete"
                  className="ml-auto text-dim hover:text-negative"
                  onClick={() => void remove(doc)}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      {folders.length > 0 && (
        <Card className="mt-4 p-4">
          <p className="mb-2.5 text-[11px] font-semibold tracking-wider text-dim uppercase">Folders</p>
          <div className="flex flex-wrap gap-2">
            {folders.map((folder) => (
              <span
                key={folder.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 py-1 pr-1 pl-2.5 text-xs"
              >
                <Icon name="folder" size={12} className="text-dim" />
                {folder.name}
                <button
                  type="button"
                  aria-label={`Delete folder ${folder.name}`}
                  onClick={() => void removeFolder(folder.id, folder.name)}
                  className="rounded p-1 text-dim hover:text-negative"
                >
                  <Icon name="x" size={11} />
                </button>
              </span>
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={creatingFolder}
        onClose={() => setCreatingFolder(false)}
        title="New folder"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreatingFolder(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void addFolder()} disabled={!folderName.trim()}>
              Create
            </Button>
          </>
        }
      >
        <Field label="Folder name">
          <Input
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="e.g. Algorithms"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') void addFolder();
            }}
          />
        </Field>
      </Modal>
    </>
  );
}
