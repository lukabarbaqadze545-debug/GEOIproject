/**
 * Document editor screen.
 *
 * Autosaves 800ms after typing stops and on navigation/tab-hide. The word
 * count and last-edited stamp come from the same save, so what you see is what
 * is stored.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Select } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useDoc, useFolders } from '@/state/queries';
import { docsRepo } from '@/db/repositories';
import { RichEditor } from './Editor';
import { htmlToMarkdown } from '@/reports/export/markdown';
import { htmlToPlainText } from '@/reports/export/html';
import { downloadBlob, downloadText, safeFileName } from '@/lib/download';
import { useSettings } from '@/state/SettingsProvider';
import { timeAgo } from '@/lib/date';
import type { Doc } from '@/domain/types';

export function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const stored = useDoc(id);
  const folders = useFolders();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();

  const [local, setLocal] = useState<Doc | null>(null);
  const [saved, setSaved] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pending = useRef<Partial<Doc> | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setLocal(stored ?? null);
    setSaved(true);
  }, [stored?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const doc = local ?? stored ?? null;

  const flush = useCallback(() => {
    if (!doc || !pending.current) return;
    const patch = pending.current;
    pending.current = null;
    void docsRepo.update(doc.id, patch).then(() => setSaved(true));
  }, [doc]);

  const queueSave = useCallback(
    (patch: Partial<Doc>) => {
      setLocal((current) => (current ? { ...current, ...patch } : current));
      pending.current = { ...(pending.current ?? {}), ...patch };
      setSaved(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 800);
    },
    [flush],
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(timer.current);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  if (stored === null) {
    return (
      <Card>
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-dim">ეს დოკუმენტი აღარ არსებობს.</p>
          <Button className="mt-4" variant="secondary" onClick={() => navigate('/notebook')}>
            რვეულში დაბრუნება
          </Button>
        </div>
      </Card>
    );
  }

  if (!doc) {
    return (
      <Card>
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-dim">იტვირთება…</p>
        </div>
      </Card>
    );
  }

  const exportDocx = async () => {
    setExporting(true);
    setMenuOpen(false);
    try {
      flush();
      const { htmlToDocxBlob } = await import('@/reports/export/docx');
      const blob = await htmlToDocxBlob(
        { title: doc.title, creator: settings.displayName || 'GEOI Training OS' },
        doc.html,
      );
      downloadBlob(blob, `${safeFileName(doc.title, 'document')}.docx`);
      toast('Word დოკუმენტი გატანილია', { tone: 'success' });
    } catch (error) {
      toast('ექსპორტი ვერ მოხერხდა', { tone: 'error', detail: String(error) });
    } finally {
      setExporting(false);
    }
  };

  const exportMarkdown = () => {
    flush();
    setMenuOpen(false);
    downloadText(
      `# ${doc.title}\n\n${htmlToMarkdown(doc.html)}\n`,
      `${safeFileName(doc.title, 'document')}.md`,
      'text/markdown;charset=utf-8',
    );
    toast('Markdown გატანილია', { tone: 'success' });
  };

  const exportText = () => {
    flush();
    setMenuOpen(false);
    downloadText(`${doc.title}\n\n${htmlToPlainText(doc.html)}\n`, `${safeFileName(doc.title, 'document')}.txt`);
    toast('ტექსტური ფაილი გატანილია', { tone: 'success' });
  };

  const duplicate = async () => {
    flush();
    setMenuOpen(false);
    const copy = await docsRepo.duplicate(doc.id);
    if (copy) {
      toast('დუბლიკატი შეიქმნა');
      navigate(`/notebook/${copy.id}`);
    }
  };

  const remove = async () => {
    setMenuOpen(false);
    const ok = await confirm({
      title: 'წავშალოთ ეს დოკუმენტი?',
      message: (
        <>
          <span className="font-medium text-text">{doc.title}</span> ({doc.wordCount} words) will be
          deleted permanently.
        </>
      ),
      confirmLabel: 'წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    // Cancel any queued write so it cannot resurrect the record.
    window.clearTimeout(timer.current);
    pending.current = null;
    await docsRepo.remove(doc.id);
    toast('დოკუმენტი წაიშალა');
    navigate('/notebook');
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" icon="chevronLeft" onClick={() => navigate('/notebook')}>
          რვეული
        </Button>

        <span className="nums ml-auto flex items-center gap-2 text-xs text-dim">
          <span>{doc.wordCount} words</span>
          <span aria-hidden="true">·</span>
          <span>{saved ? `saved ${timeAgo(doc.updatedAt)}` : 'saving…'}</span>
        </span>

        <Select
          value={doc.folderId ?? ''}
          onChange={(e) => queueSave({ folderId: e.target.value || null })}
          className="!h-8 w-auto min-w-32 text-xs"
          aria-label="საქაღალდე"
        >
          <option value="">საქაღალდის გარეშე</option>
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </Select>

        <div className="relative">
          <Button
            variant="secondary"
            size="sm"
            icon="download"
            iconRight="chevronDown"
            onClick={() => setMenuOpen((v) => !v)}
            disabled={exporting}
          >
            ექსპორტი
          </Button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden="true" />
              <div className="animate-in absolute right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl border border-border bg-bg-elevated py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => void exportDocx()}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface-2"
                >
                  <Icon name="report" size={15} className="text-dim" />
                  Word (.docx)
                </button>
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface-2"
                >
                  <Icon name="code" size={15} className="text-dim" />
                  Markdown (.md)
                </button>
                <button
                  type="button"
                  onClick={exportText}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface-2"
                >
                  <Icon name="edit" size={15} className="text-dim" />
                  Plain text (.txt)
                </button>
                <div className="my-1 h-px bg-border" />
                <button
                  type="button"
                  onClick={() => void duplicate()}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-surface-2"
                >
                  <Icon name="copy" size={15} className="text-dim" />
                  დუბლიკატი
                </button>
                <button
                  type="button"
                  onClick={() => void remove()}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-negative hover:bg-surface-2"
                >
                  <Icon name="trash" size={15} />
                  წაშლა
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-4 pt-4 pb-3 sm:px-6">
          <input
            value={doc.title}
            onChange={(e) => queueSave({ title: e.target.value })}
            placeholder="უსათაურო დოკუმენტი"
            className="w-full bg-transparent text-2xl font-semibold tracking-tight text-text placeholder:text-dim focus:outline-none"
            aria-label="დოკუმენტის სათაური"
          />
        </div>

        <RichEditor
          documentId={doc.id}
          html={doc.html}
          placeholder="დაწერე ჩანაწერები აქ. სათაურებისთვის, სიებისთვის, კოდისა და ცხრილებისთვის გამოიყენე ხელსაწყოთა პანელი."
          onChange={({ html, text, words }) => queueSave({ html, text, wordCount: words })}
        />
      </Card>
    </div>
  );
}
