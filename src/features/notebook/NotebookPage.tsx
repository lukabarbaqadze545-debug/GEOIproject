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
    title: 'C++ ჩანაწერები',
    html: '<h1>C++ ჩანაწერები</h1><p>ის, რისი ძებნაც აღარ მინდა ყოველ ჯერზე.</p><h2>ტიპები და ზღვრები</h2><ul><li><code>int</code> — დაახლოებით 2·10<sup>9</sup>-მდე</li><li><code>long long</code> — დაახლოებით 9·10<sup>18</sup>-მდე</li></ul><h2>სწრაფი შეყვანა-გამოტანა</h2><pre><code>ios::sync_with_stdio(false);\ncin.tie(nullptr);</code></pre>',
  },
  {
    title: 'ალგორითმების ახსნა',
    html: '<h1>ალგორითმების ახსნა</h1><p>დაწერილი ჩემი სიტყვებით. თუ აქ ვერ ავხსნი, ესე იგი არ ვიცი.</p><h2>ორობითი ძებნა</h2><p></p>',
  },
  {
    title: 'ტურნირის ანალიზი',
    html: '<h1>ტურნირის ანალიზი</h1><h2>რა არ გამოვიდა</h2><ul><li></li></ul><h2>რა გავაკეთო სხვანაირად</h2><ul><li></li></ul>',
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
      title: starter?.title ?? 'უსათაურო დოკუმენტი',
      html: starter?.html ?? '<p></p>',
      folderId: folderId !== 'all' && folderId !== 'none' ? folderId : null,
    });
    await docsRepo.put(doc);
    navigate(`/notebook/${doc.id}`);
  };

  const duplicate = async (doc: Doc) => {
    const copy = await docsRepo.duplicate(doc.id);
    if (copy) toast('დოკუმენტის დუბლიკატი შეიქმნა', { detail: copy.title });
  };

  const remove = async (doc: Doc) => {
    const ok = await confirm({
      title: 'წავშალოთ ეს დოკუმენტი?',
      message: (
        <>
          <span className="font-medium text-text">{doc.title}</span> ({doc.wordCount} words) will be
          deleted permanently. Export it first if you might want it later.
        </>
      ),
      confirmLabel: 'წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    await docsRepo.remove(doc.id);
    toast('დოკუმენტი წაიშალა');
  };

  const addFolder = async () => {
    if (!folderName.trim()) return;
    const order = folders.reduce((max, f) => Math.max(max, f.order), 0) + 10;
    await foldersRepo.put(makeFolder({ name: folderName.trim(), order }));
    setFolderName('');
    setCreatingFolder(false);
    toast('საქაღალდე შეიქმნა');
  };

  const removeFolder = async (id: string, name: string) => {
    const ok = await confirm({
      title: `Delete the folder "${name}"?`,
      message: 'მასში არსებული დოკუმენტები შენარჩუნდება და დაბრუნდება „ყველა დოკუმენტში“.',
      confirmLabel: 'საქაღალდის წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    await foldersRepo.removeAndDetach(id);
    if (folderId === id) setFolderId('all');
    toast('საქაღალდე წაიშალა', { detail: 'მისი დოკუმენტები შენარჩუნდა.' });
  };

  return (
    <>
      <PageHeader
        title="რვეული"
        description="შენი საკუთარი ცნობარი. აქ ყველაფერი გაიტანება Word-ში, Markdown-ში ან ტექსტად."
        actions={
          <>
            <Button variant="ghost" icon="folder" onClick={() => setCreatingFolder(true)}>
              ახალი საქაღალდე
            </Button>
            <Button variant="primary" icon="plus" onClick={() => void create()}>
              ახალი დოკუმენტი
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
                placeholder="დოკუმენტების ძებნა…"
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
            title="დოკუმენტები ჯერ არ არის"
            description="დაწერე ალგორითმების ახსნა შენი სიტყვებით, აწარმოე C++-ის ცნობარი ან გააკეთე ტურნირის ანალიზი. დაიწყე ცარიელიდან ან ერთ-ერთი შაბლონიდან."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="primary" icon="plus" onClick={() => void create()}>
                  ცარიელი დოკუმენტი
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
            title="დოკუმენტი ვერ მოიძებნა"
            description="სცადე სხვა საძიებო სიტყვა ან საქაღალდე."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setFolderId('all');
                }}
              >
                ფილტრების გასუფთავება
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
                  {doc.text.trim() || 'ცარიელი დოკუმენტი'}
                </p>
                <p className="nums mt-3 flex items-center gap-2 text-[11px] text-dim">
                  <span>{doc.wordCount} words</span>
                  <span aria-hidden="true">·</span>
                  <span>{timeAgo(doc.updatedAt)}</span>
                  {doc.folderId && (
                    <Badge tone="neutral">
                      {folders.find((f) => f.id === doc.folderId)?.name ?? 'საქაღალდე'}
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
                  aria-label={doc.pinned ? 'ჩამაგრების მოხსნა' : 'ჩამაგრება'}
                  onClick={() => void docsRepo.update(doc.id, { pinned: !doc.pinned })}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="copy"
                  iconOnly
                  aria-label="დუბლიკატი"
                  onClick={() => void duplicate(doc)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  iconOnly
                  aria-label="წაშლა"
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
          <p className="mb-2.5 text-[11px] font-semibold tracking-wider text-dim uppercase">საქაღალდეები</p>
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
        title="ახალი საქაღალდე"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreatingFolder(false)}>
              გაუქმება
            </Button>
            <Button variant="primary" onClick={() => void addFolder()} disabled={!folderName.trim()}>
              შექმნა
            </Button>
          </>
        }
      >
        <Field label="საქაღალდის სახელი">
          <Input
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="მაგ. ალგორითმები"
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
